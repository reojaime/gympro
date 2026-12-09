-- Registro de entrenamientos (fase 4).
-- Solo añade columnas con valor por defecto, funciones y triggers: no borra datos.
-- Todas las funciones públicas son SECURITY INVOKER: permisos y RLS del usuario.

alter table public.workout_sets add column is_warmup boolean not null default false;

-- Identificador de la última operación aplicada: así un reintento no se aplica dos
-- veces y se distingue de un cambio hecho desde otro dispositivo.
alter table public.workout_sets add column client_op uuid;
alter table public.session_exercises add column client_op uuid;
alter table public.workout_sessions add column client_op uuid;

-- Reordenar ejercicios no cambia su versión: no debe provocar conflictos.
create function private.bump_session_exercise_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if (to_jsonb(new) - '{position,updated_at,version}'::text[])
     is distinct from (to_jsonb(old) - '{position,updated_at,version}'::text[]) then
    new.version := old.version + 1;
  else
    new.version := old.version;
  end if;
  return new;
end;
$$;
drop trigger bump_version on public.session_exercises;
create trigger bump_version before update on public.session_exercises
  for each row execute function private.bump_session_exercise_version();

-- Un entrenamiento terminado o cancelado no vuelve a cambiar de estado.
create function private.guard_session_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status in ('completed', 'cancelled') and new.status is distinct from old.status then
    raise exception 'invalid_transition';
  end if;
  return new;
end;
$$;
create trigger guard_status before update of status on public.workout_sessions
  for each row execute function private.guard_session_status();

revoke execute on function private.bump_session_exercise_version() from public;
revoke execute on function private.guard_session_status() from public;

-- ---------------------------------------------------------------- Empezar
-- Igual que antes, y además: entrenamiento libre (día null), no empieza un día
-- vacío y avisa claramente si ya hay una sesión abierta.
create or replace function public.start_workout(p_session_id uuid, p_routine_day_id uuid)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_routine_id uuid;
  v_name text := 'Entrenamiento libre';
  v_item record;
  v_session_exercise_id uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('start_workout:' || v_user::text, 0));

  if exists (select 1 from public.workout_sessions s
             where s.id = p_session_id and s.user_id = v_user) then
    return p_session_id;
  end if;

  if p_routine_day_id is not null then
    select r.id, r.name || ' · ' || d.name into v_routine_id, v_name
    from public.routine_days d
    join public.routines r on r.id = d.routine_id and r.user_id = d.user_id
    where d.id = p_routine_day_id and d.user_id = v_user and not r.is_archived;

    if not found then
      raise exception 'routine_day_not_found' using errcode = 'P0002';
    end if;

    if not exists (select 1 from public.routine_exercises re
                   where re.routine_day_id = p_routine_day_id and re.user_id = v_user) then
      raise exception 'routine_day_empty';
    end if;
  end if;

  if exists (select 1 from public.workout_sessions s
             where s.user_id = v_user and s.status in ('active', 'paused')) then
    raise exception 'workout_already_open';
  end if;

  insert into public.workout_sessions (id, user_id, routine_id, name)
  values (p_session_id, v_user, v_routine_id, v_name);

  for v_item in
    select re.*,
           coalesce(e.name, c.name) as ex_name,
           coalesce(e.primary_muscle, c.primary_muscle) as ex_primary,
           coalesce(e.secondary_muscles, c.secondary_muscles) as ex_secondary,
           coalesce(e.equipment, c.equipment) as ex_equipment,
           coalesce(e.load_type, c.load_type) as ex_load_type
    from public.routine_exercises re
    left join public.exercises e on e.id = re.exercise_id
    left join public.custom_exercises c on c.id = re.custom_exercise_id
    where re.routine_day_id = p_routine_day_id and re.user_id = v_user
    order by re.position
  loop
    insert into public.session_exercises (
      user_id, session_id, exercise_id, custom_exercise_id, position,
      exercise_name, primary_muscle, secondary_muscles, equipment, load_type,
      target_sets, target_reps_min, target_reps_max, target_weight_kg,
      target_rir, target_rpe, rest_seconds, notes
    ) values (
      v_user, p_session_id, v_item.exercise_id, v_item.custom_exercise_id, v_item.position,
      v_item.ex_name, v_item.ex_primary, v_item.ex_secondary, v_item.ex_equipment,
      v_item.ex_load_type, v_item.target_sets, v_item.target_reps_min, v_item.target_reps_max,
      v_item.target_weight_kg, v_item.target_rir, v_item.target_rpe, v_item.rest_seconds,
      v_item.notes
    ) returning id into v_session_exercise_id;

    insert into public.workout_sets (user_id, session_exercise_id, position, weight_kg)
    select v_user, v_session_exercise_id, n, v_item.target_weight_kg
    from generate_series(0, v_item.target_sets - 1) as n;
  end loop;

  return p_session_id;
end;
$$;

-- ---------------------------------------------------------------- Estado
-- Pausar, reanudar, finalizar o cancelar. El bloqueo de la fila pone en fila las
-- peticiones simultáneas; repetir la misma no hace nada.
create function public.set_workout_status(p_session_id uuid, p_status text)
returns text
language plpgsql security invoker set search_path = '' as $$
declare
  v_session public.workout_sessions;
begin
  select * into v_session from public.workout_sessions s
  where s.id = p_session_id and s.user_id = (select auth.uid())
  for update;
  if not found then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;

  if v_session.status = p_status then
    return p_status;
  end if;
  if v_session.status not in ('active', 'paused')
     or p_status is null
     or p_status not in ('active', 'paused', 'completed', 'cancelled') then
    raise exception 'invalid_transition';
  end if;

  if p_status = 'paused' then
    update public.workout_sessions set status = 'paused', paused_at = now()
    where id = p_session_id;
  else
    update public.workout_sessions set
      status = p_status,
      paused_seconds = paused_seconds
        + greatest(0, extract(epoch from now() - paused_at))::integer,
      paused_at = null,
      ended_at = case when p_status = 'active' then null else now() end
    where id = p_session_id;
  end if;
  return p_status;
end;
$$;

-- ---------------------------------------------------------------- Guardado
-- Aplica un cambio hecho en un dispositivo. Devuelve {"result":"ok","version":n}
-- o {"result":"conflict","reason":...} sin modificar nada.
--   kind:  set | set_delete | exercise | exercise_delete | order | notes
--   base:  versión sobre la que se hizo el cambio (0 = fila nueva)
--   op:    identificador del cambio; se reutiliza al reintentar
--   prior: identificadores enviados antes para esa fila sin respuesta
--   force: la persona ha elegido conservar su versión
--   history: corrección de un entrenamiento ya terminado
create function public.apply_workout_change(p_session_id uuid, p_change jsonb)
returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_session public.workout_sessions;
  v_set public.workout_sets;
  v_exercise public.session_exercises;
  v_kind text := p_change ->> 'kind';
  v_id uuid := (p_change ->> 'id')::uuid;
  v_op uuid := (p_change ->> 'op')::uuid;
  v_base integer := coalesce((p_change ->> 'base')::integer, 0);
  v_force boolean := coalesce((p_change ->> 'force')::boolean, false);
  v_history boolean := coalesce((p_change ->> 'history')::boolean, false);
  v_prior uuid[];
  v_known uuid[];
  d jsonb := coalesce(p_change -> 'data', '{}'::jsonb);
  v_exists boolean;
  v_version integer;
  v_parent uuid;
begin
  -- Bloquear la sesión pone en fila todo lo que la toca, incluido finalizarla.
  select * into v_session from public.workout_sessions s
  where s.id = p_session_id and s.user_id = v_user
  for update;
  if not found then
    return jsonb_build_object('result', 'conflict', 'reason', 'session_missing');
  end if;
  if v_session.status = 'cancelled' then
    return jsonb_build_object('result', 'conflict', 'reason', 'session_cancelled');
  end if;
  if v_session.status = 'completed' and not v_history and not v_force then
    return jsonb_build_object('result', 'conflict', 'reason', 'session_closed');
  end if;

  v_prior := array(
    select x::uuid from jsonb_array_elements_text(coalesce(p_change -> 'prior', '[]')) as x
  );

  if v_kind in ('set', 'set_delete') then
    select s.* into v_set
    from public.workout_sets s
    join public.session_exercises e on e.id = s.session_exercise_id
    where s.id = v_id and s.user_id = v_user and e.session_id = p_session_id;
    v_exists := found;

    if v_exists then
      if v_set.client_op = v_op then
        return jsonb_build_object('result', 'ok', 'version', v_set.version);
      end if;
      if not v_force and v_set.version <> v_base
         and not coalesce(v_set.client_op = any (v_prior), false) then
        return jsonb_build_object('result', 'conflict', 'reason', 'changed');
      end if;
    elsif v_kind = 'set_delete' then
      return jsonb_build_object('result', 'ok');
    elsif v_base > 0 and not v_force then
      return jsonb_build_object('result', 'conflict', 'reason', 'deleted');
    end if;

    if v_kind = 'set_delete' then
      delete from public.workout_sets where id = v_id;
      return jsonb_build_object('result', 'ok');
    end if;

    if v_exists then
      update public.workout_sets set
        weight_kg = (d ->> 'weight_kg')::numeric,
        reps = (d ->> 'reps')::integer,
        rir = (d ->> 'rir')::numeric,
        rpe = (d ->> 'rpe')::numeric,
        is_warmup = coalesce((d ->> 'is_warmup')::boolean, false),
        is_completed = coalesce((d ->> 'is_completed')::boolean, false),
        completed_at = (d ->> 'completed_at')::timestamptz,
        rest_ends_at = (d ->> 'rest_ends_at')::timestamptz,
        client_op = v_op
      where id = v_id
      returning version into v_version;
    else
      v_parent := (d ->> 'session_exercise_id')::uuid;
      if not exists (select 1 from public.session_exercises e
                     where e.id = v_parent and e.session_id = p_session_id and e.user_id = v_user) then
        return jsonb_build_object('result', 'conflict', 'reason', 'deleted');
      end if;
      insert into public.workout_sets (
        id, user_id, session_exercise_id, position, weight_kg, reps, rir, rpe,
        is_warmup, is_completed, completed_at, rest_ends_at, client_op
      )
      select v_id, v_user, v_parent, coalesce(max(s.position) + 1, 0),
        (d ->> 'weight_kg')::numeric, (d ->> 'reps')::integer,
        (d ->> 'rir')::numeric, (d ->> 'rpe')::numeric,
        coalesce((d ->> 'is_warmup')::boolean, false),
        coalesce((d ->> 'is_completed')::boolean, false),
        (d ->> 'completed_at')::timestamptz, (d ->> 'rest_ends_at')::timestamptz, v_op
      from public.workout_sets s
      where s.session_exercise_id = v_parent
      returning version into v_version;
    end if;
    return jsonb_build_object('result', 'ok', 'version', v_version);
  end if;

  if v_kind in ('exercise', 'exercise_delete') then
    select * into v_exercise from public.session_exercises e
    where e.id = v_id and e.session_id = p_session_id and e.user_id = v_user;
    v_exists := found;

    if v_exists then
      if v_exercise.client_op = v_op then
        return jsonb_build_object('result', 'ok', 'version', v_exercise.version);
      end if;
      if not v_force and v_exercise.version <> v_base
         and not coalesce(v_exercise.client_op = any (v_prior), false) then
        return jsonb_build_object('result', 'conflict', 'reason', 'changed');
      end if;
    elsif v_kind = 'exercise_delete' then
      return jsonb_build_object('result', 'ok');
    elsif v_base > 0 and not v_force then
      return jsonb_build_object('result', 'conflict', 'reason', 'deleted');
    end if;

    if v_kind = 'exercise_delete' then
      -- No borrar series hechas que este dispositivo no ha llegado a ver.
      v_known := array(
        select x::uuid from jsonb_array_elements_text(coalesce(d -> 'known_sets', '[]')) as x
      );
      if not v_force and exists (
        select 1 from public.workout_sets s
        where s.session_exercise_id = v_id and s.is_completed and not s.id = any (v_known)
      ) then
        return jsonb_build_object('result', 'conflict', 'reason', 'changed');
      end if;
      delete from public.session_exercises where id = v_id;
      return jsonb_build_object('result', 'ok');
    end if;

    if v_exists then
      update public.session_exercises set
        target_sets = (d ->> 'target_sets')::integer,
        target_reps_min = (d ->> 'target_reps_min')::integer,
        target_reps_max = (d ->> 'target_reps_max')::integer,
        target_weight_kg = (d ->> 'target_weight_kg')::numeric,
        target_rir = (d ->> 'target_rir')::numeric,
        target_rpe = (d ->> 'target_rpe')::numeric,
        rest_seconds = coalesce((d ->> 'rest_seconds')::integer, 90),
        notes = coalesce(d ->> 'notes', ''),
        client_op = v_op
      where id = v_id
      returning version into v_version;
    else
      insert into public.session_exercises (
        id, user_id, session_id, exercise_id, custom_exercise_id, position,
        exercise_name, primary_muscle, secondary_muscles, equipment, load_type,
        target_sets, target_reps_min, target_reps_max, target_weight_kg,
        target_rir, target_rpe, rest_seconds, notes, client_op
      )
      select v_id, v_user, p_session_id,
        case when x.custom then null else x.id end,
        case when x.custom then x.id end,
        (select coalesce(max(e.position) + 1, 0) from public.session_exercises e
         where e.session_id = p_session_id),
        x.name, x.primary_muscle, x.secondary_muscles, x.equipment, x.load_type,
        (d ->> 'target_sets')::integer, (d ->> 'target_reps_min')::integer,
        (d ->> 'target_reps_max')::integer, (d ->> 'target_weight_kg')::numeric,
        (d ->> 'target_rir')::numeric, (d ->> 'target_rpe')::numeric,
        coalesce((d ->> 'rest_seconds')::integer, 90), coalesce(d ->> 'notes', ''), v_op
      from (
        select id, false as custom, name, primary_muscle, secondary_muscles, equipment, load_type
        from public.exercises
        union all
        select id, true, name, primary_muscle, secondary_muscles, equipment, load_type
        from public.custom_exercises where user_id = v_user
      ) as x
      where x.id = (d ->> 'exercise_id')::uuid
      returning version into v_version;
      if not found then
        raise exception 'exercise_not_found' using errcode = 'P0002';
      end if;
    end if;
    return jsonb_build_object('result', 'ok', 'version', v_version);
  end if;

  if v_kind = 'order' then
    update public.session_exercises e set position = o.n - 1
    from (
      select c.id, row_number() over (order by w.ord nulls last, c.position) as n
      from public.session_exercises c
      left join jsonb_array_elements_text(d -> 'ids') with ordinality as w(id, ord)
        on w.id::uuid = c.id
      where c.session_id = p_session_id
    ) as o
    where e.id = o.id;
    return jsonb_build_object('result', 'ok');
  end if;

  if v_kind = 'notes' then
    if v_session.client_op = v_op or v_session.notes = coalesce(d ->> 'notes', '') then
      return jsonb_build_object('result', 'ok');
    end if;
    if not v_force and v_session.notes <> coalesce(d ->> 'previous', '')
       and not coalesce(v_session.client_op = any (v_prior), false) then
      return jsonb_build_object('result', 'conflict', 'reason', 'changed');
    end if;
    update public.workout_sessions set notes = coalesce(d ->> 'notes', ''), client_op = v_op
    where id = p_session_id;
    return jsonb_build_object('result', 'ok');
  end if;

  raise exception 'unknown_change';
end;
$$;

-- ---------------------------------------------------------------- Memoria por ejercicio
-- Historial propio de unos ejercicios (comunes o personalizados), sin depender de
-- rutinas ni nombres. Solo sesiones completadas y series completadas.
--   bests:    por cada peso, el máximo de repeticiones y cuándo se logró (sin calentamientos)
--   sessions: las 10 últimas veces de cada ejercicio, con sus series y notas
create function public.exercise_history(
  p_exercise_ids uuid[],
  p_exclude_session uuid default null,
  p_before timestamptz default null
)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  with done as (
    select coalesce(e.exercise_id, e.custom_exercise_id) as exercise,
           e.load_type, w.id as session_id, w.started_at, w.name,
           w.notes as session_notes, e.notes as exercise_notes,
           e.position as exercise_position, s.position,
           s.weight_kg, s.reps, s.rir, s.rpe, s.is_warmup
    from public.session_exercises e
    join public.workout_sessions w on w.id = e.session_id
    join public.workout_sets s on s.session_exercise_id = e.id
    where e.user_id = (select auth.uid())
      and (e.exercise_id = any (p_exercise_ids) or e.custom_exercise_id = any (p_exercise_ids))
      and w.status = 'completed'
      and s.is_completed
      and w.id is distinct from p_exclude_session
      and (p_before is null or w.started_at < p_before)
  ),
  bests as (
    select distinct on (exercise, load_type, coalesce(weight_kg, 0))
           exercise, load_type, coalesce(weight_kg, 0) as weight, reps, started_at
    from done
    where not is_warmup
    order by exercise, load_type, coalesce(weight_kg, 0), reps desc, started_at
  ),
  sessions as (
    select exercise, load_type, session_id, started_at, name, session_notes,
           string_agg(distinct nullif(exercise_notes, ''), E'\n') as notes,
           jsonb_agg(
             jsonb_build_object('weight', weight_kg, 'reps', reps, 'rir', rir, 'rpe', rpe,
                                'warmup', is_warmup)
             order by exercise_position, position
           ) as sets,
           row_number() over (
             partition by exercise, load_type order by started_at desc, session_id
           ) as n
    from done
    group by exercise, load_type, session_id, started_at, name, session_notes
    having bool_or(not is_warmup)
  )
  select jsonb_build_object(
    'bests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'exercise', exercise, 'load_type', load_type, 'weight', weight, 'reps', reps,
        'at', started_at))
      from bests), '[]'::jsonb),
    'sessions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'exercise', exercise, 'load_type', load_type, 'session_id', session_id,
        'at', started_at, 'name', name, 'session_notes', session_notes,
        'notes', coalesce(notes, ''), 'sets', sets) order by started_at desc)
      from sessions where n <= 10), '[]'::jsonb)
  );
$$;

revoke execute on function public.set_workout_status(uuid, text) from public, anon;
revoke execute on function public.apply_workout_change(uuid, jsonb) from public, anon;
revoke execute on function public.exercise_history(uuid[], uuid, timestamptz) from public, anon;
grant execute on function public.set_workout_status(uuid, text) to authenticated;
grant execute on function public.apply_workout_change(uuid, jsonb) to authenticated;
grant execute on function public.exercise_history(uuid[], uuid, timestamptz) to authenticated;
