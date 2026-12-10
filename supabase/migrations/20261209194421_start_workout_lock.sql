-- start_workout() idempotente también con peticiones simultáneas (doble toque,
-- reintento mientras la primera sigue en curso).
-- Antes: dos llamadas podían pasar la comprobación "ya existe" a la vez y una
-- fallaba. Ahora un bloqueo por usuario las pone en fila: la segunda ve la sesión
-- ya creada y la devuelve. El bloqueo se libera al terminar la transacción.
-- "create or replace" conserva los permisos existentes.
create or replace function public.start_workout(p_session_id uuid, p_routine_day_id uuid)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_routine_id uuid;
  v_name text;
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

  select r.id, r.name || ' · ' || d.name into v_routine_id, v_name
  from public.routine_days d
  join public.routines r on r.id = d.routine_id and r.user_id = d.user_id
  where d.id = p_routine_day_id and d.user_id = v_user and not r.is_archived;

  if not found then
    raise exception 'routine_day_not_found' using errcode = 'P0002';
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
