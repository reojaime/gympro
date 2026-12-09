-- Altas de rutinas, días y ejercicios en una sola transacción, repetibles sin
-- duplicar y seguras con dos dispositivos a la vez.
-- Todas SECURITY INVOKER: se ejecutan con los permisos y RLS del usuario.
-- Bloquear la fila padre ("for update") pone en fila las operaciones simultáneas.

-- Rutina con su primer día: o se crean las dos cosas o ninguna.
create function public.create_routine(p_id uuid, p_name text)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('create_routine:' || v_user::text, 0));

  if exists (select 1 from public.routines r where r.id = p_id and r.user_id = v_user) then
    return p_id;
  end if;

  insert into public.routines (id, user_id, name) values (p_id, v_user, btrim(p_name));
  insert into public.routine_days (user_id, routine_id, name, position)
  values (v_user, p_id, 'Día 1', 0);
  return p_id;
end;
$$;

create function public.add_routine_day(p_routine_id uuid, p_day_id uuid)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_position integer;
  v_count integer;
begin
  perform 1 from public.routines r
  where r.id = p_routine_id and r.user_id = v_user for update;
  if not found then
    raise exception 'routine_not_found' using errcode = 'P0002';
  end if;

  -- Reintento de la misma petición. Un id usado en otra rutina falla abajo.
  if exists (select 1 from public.routine_days d
             where d.id = p_day_id and d.routine_id = p_routine_id) then
    return p_day_id;
  end if;

  select coalesce(max(d.position) + 1, 0), count(*) into v_position, v_count
  from public.routine_days d where d.routine_id = p_routine_id;

  insert into public.routine_days (id, user_id, routine_id, name, position)
  values (p_day_id, v_user, p_routine_id, 'Día ' || (v_count + 1), v_position);
  return p_day_id;
end;
$$;

create function public.add_routine_exercise(
  p_item_id uuid, p_day_id uuid, p_exercise_id uuid, p_custom boolean
)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_position integer;
begin
  perform 1 from public.routine_days d
  where d.id = p_day_id and d.user_id = v_user for update;
  if not found then
    raise exception 'day_not_found' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.routine_exercises e
             where e.id = p_item_id and e.routine_day_id = p_day_id
               and coalesce(e.exercise_id, e.custom_exercise_id) = p_exercise_id) then
    return p_item_id;
  end if;

  select coalesce(max(e.position) + 1, 0) into v_position
  from public.routine_exercises e where e.routine_day_id = p_day_id;

  insert into public.routine_exercises (
    id, user_id, routine_day_id, exercise_id, custom_exercise_id, position,
    target_sets, target_reps_min, target_reps_max
  ) values (
    p_item_id, v_user, p_day_id,
    case when p_custom then null else p_exercise_id end,
    case when p_custom then p_exercise_id end,
    v_position, 3, 8, 12
  );
  return p_item_id;
end;
$$;

revoke execute on function public.create_routine(uuid, text) from public, anon;
revoke execute on function public.add_routine_day(uuid, uuid) from public, anon;
revoke execute on function public.add_routine_exercise(uuid, uuid, uuid, boolean) from public, anon;
grant execute on function public.create_routine(uuid, text) to authenticated;
grant execute on function public.add_routine_day(uuid, uuid) to authenticated;
grant execute on function public.add_routine_exercise(uuid, uuid, uuid, boolean) to authenticated;
