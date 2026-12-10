-- Importar una rutina completa (generada por una IA o escrita en un CSV) en una sola
-- transacción: entra entera o no entra. SECURITY INVOKER: se aplican los permisos y RLS
-- del usuario; el propietario es siempre auth.uid() y nada del contenido lo cambia.
-- El identificador lo genera la app al preparar la vista previa: repetir la petición
-- (doble pulsación, reintento, respuesta perdida) devuelve false sin crear nada.
create function public.import_routine(p_routine jsonb)
returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_routine uuid;
  v_days jsonb := p_routine -> 'days';
  v_new jsonb := coalesce(p_routine -> 'new_exercises', '[]'::jsonb);
  v_ids jsonb := '{}'::jsonb;
  v_exercise jsonb;
  v_day record;
  v_item record;
  v_day_id uuid;
  v_id uuid;
  v_custom boolean;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  v_routine := (p_routine ->> 'routine_id')::uuid;
  if v_routine is null
     or octet_length(p_routine::text) > 1000000
     or jsonb_typeof(v_days) is distinct from 'array'
     or jsonb_typeof(v_new) is distinct from 'array' then
    raise exception 'invalid_import' using errcode = '22023';
  end if;
  if jsonb_array_length(v_days) not between 1 and 14 or jsonb_array_length(v_new) > 100 then
    raise exception 'invalid_import' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('create_routine:' || v_user::text, 0));
  if exists (select 1 from public.routines r where r.id = v_routine and r.user_id = v_user) then
    return false;
  end if;

  -- Ejercicios propios que la persona ha pedido crear. Si ya tiene uno con ese nombre y
  -- ese tipo de carga (aunque esté archivado) se reutiliza: no se duplica su historial.
  for v_exercise in select value from jsonb_array_elements(v_new) loop
    select c.id into v_id from public.custom_exercises c
    where c.user_id = v_user
      and lower(btrim(c.name)) = lower(btrim(v_exercise ->> 'name'))
      and c.load_type = v_exercise ->> 'load_type'
    order by c.is_archived, c.created_at
    limit 1;

    if v_id is null then
      insert into public.custom_exercises (id, user_id, name, primary_muscle, equipment, load_type)
      values (
        (v_exercise ->> 'id')::uuid, v_user, btrim(v_exercise ->> 'name'),
        v_exercise ->> 'primary_muscle', v_exercise ->> 'equipment', v_exercise ->> 'load_type'
      )
      returning id into v_id;
    else
      update public.custom_exercises set is_archived = false where id = v_id and is_archived;
    end if;
    v_ids := v_ids || jsonb_build_object(v_exercise ->> 'id', v_id);
  end loop;

  insert into public.routines (id, user_id, name, notes)
  values (v_routine, v_user, btrim(p_routine ->> 'name'), coalesce(p_routine ->> 'notes', ''));

  for v_day in
    select value, ordinality - 1 as n from jsonb_array_elements(v_days) with ordinality
  loop
    if jsonb_typeof(v_day.value -> 'exercises') is distinct from 'array' then
      raise exception 'invalid_import' using errcode = '22023';
    end if;
    if jsonb_array_length(v_day.value -> 'exercises') > 40 then
      raise exception 'invalid_import' using errcode = '22023';
    end if;

    insert into public.routine_days (user_id, routine_id, name, position)
    values (v_user, v_routine, btrim(v_day.value ->> 'name'), v_day.n)
    returning id into v_day_id;

    for v_item in
      select value, ordinality - 1 as n
      from jsonb_array_elements(v_day.value -> 'exercises') with ordinality
    loop
      v_id := coalesce(v_ids ->> (v_item.value ->> 'exercise_id'), v_item.value ->> 'exercise_id')::uuid;
      v_custom := coalesce((v_item.value ->> 'custom')::boolean, false);
      -- La clave compuesta impide usar el ejercicio propio de otra persona.
      insert into public.routine_exercises (
        user_id, routine_day_id, exercise_id, custom_exercise_id, position,
        target_sets, target_reps_min, target_reps_max,
        target_weight_kg, target_rir, target_rpe, rest_seconds, notes
      ) values (
        v_user, v_day_id,
        case when v_custom then null else v_id end,
        case when v_custom then v_id end,
        v_item.n,
        (v_item.value ->> 'target_sets')::integer,
        (v_item.value ->> 'target_reps_min')::integer,
        (v_item.value ->> 'target_reps_max')::integer,
        (v_item.value ->> 'target_weight_kg')::numeric,
        (v_item.value ->> 'target_rir')::numeric,
        (v_item.value ->> 'target_rpe')::numeric,
        coalesce((v_item.value ->> 'rest_seconds')::integer, 90),
        coalesce(v_item.value ->> 'notes', '')
      );
    end loop;
  end loop;

  return true;
end;
$$;

revoke execute on function public.import_routine(jsonb) from public, anon;
grant execute on function public.import_routine(jsonb) to authenticated;
