-- Correcciones de fiabilidad de la fase 4. No borra datos.

-- ---------------------------------------------------------------- Peso obligatorio
-- Con carga externa o asistida, una serie hecha necesita su peso. La regla depende
-- del tipo de carga del ejercicio, así que no puede ser un CHECK de la tabla.
create function private.require_weight() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.is_completed and new.weight_kg is null and exists (
    select 1 from public.session_exercises e
    where e.id = new.session_exercise_id and e.load_type <> 'bodyweight'
  ) then
    raise exception 'weight_required' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.require_weight() from public;
create trigger require_weight before insert or update on public.workout_sets
  for each row execute function private.require_weight();

-- ---------------------------------------------------------------- Guardado de cambios
-- Última operación que reordenó los ejercicios: reconoce los reintentos propios.
alter table public.workout_sessions add column order_op uuid;

-- Igual que antes, salvo en dos casos:
--   exercise_delete: avisa si otro dispositivo añadió o CAMBIÓ series del ejercicio.
--   order: avisa si otro dispositivo había cambiado el orden.
create or replace function public.apply_workout_change(p_session_id uuid, p_change jsonb)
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
  v_current uuid[];
  v_previous uuid[];
  v_wanted uuid[];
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
      -- No borrar lo que este dispositivo no ha visto: series con datos que no
      -- conoce, o series conocidas que han cambiado. Sus propios envíos no cuentan.
      v_known := array(
        select x::uuid from jsonb_array_elements_text(coalesce(d -> 'known_ops', '[]')) as x
      );
      if not v_force and exists (
        select 1 from public.workout_sets s
        where s.session_exercise_id = v_id
          and not coalesce(s.client_op = any (v_known), false)
          and case
            when (d -> 'known_versions') ? s.id::text
              then s.version <> (d -> 'known_versions' ->> s.id::text)::integer
            else s.is_completed or s.reps is not null or s.weight_kg is not null
          end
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
    if v_session.order_op = v_op then
      return jsonb_build_object('result', 'ok');
    end if;
    v_wanted := array(
      select x::uuid from jsonb_array_elements_text(coalesce(d -> 'ids', '[]')) as x
    );
    v_previous := array(
      select x::uuid from jsonb_array_elements_text(coalesce(d -> 'previous', '[]')) as x
    );
    -- Se compara solo el orden relativo: que otro dispositivo haya añadido o
    -- quitado un ejercicio no es haber reordenado.
    v_current := array(
      select e.id from public.session_exercises e
      where e.session_id = p_session_id and e.id = any (v_previous) and e.id = any (v_wanted)
      order by e.position
    );
    if not v_force
       and not coalesce(v_session.order_op = any (v_prior), false)
       and v_current is distinct from array(
         select p.id from unnest(v_previous) with ordinality as p(id, n)
         where p.id = any (v_current) order by p.n
       )
       and v_current is distinct from array(
         select w.id from unnest(v_wanted) with ordinality as w(id, n)
         where w.id = any (v_current) order by w.n
       )
    then
      return jsonb_build_object('result', 'conflict', 'reason', 'changed');
    end if;
    update public.session_exercises e set position = o.n - 1
    from (
      select c.id, row_number() over (order by w.ord nulls last, c.position) as n
      from public.session_exercises c
      left join unnest(v_wanted) with ordinality as w(id, ord) on w.id = c.id
      where c.session_id = p_session_id
    ) as o
    where e.id = o.id;
    update public.workout_sessions set order_op = v_op where id = p_session_id;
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
-- Igual que antes, salvo que un peso desconocido ya no cuenta como 0 kg en las
-- marcas (solo con peso corporal «sin peso» significa sin lastre).
create or replace function public.exercise_history(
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
    where not is_warmup and (weight_kg is not null or load_type = 'bodyweight')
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
