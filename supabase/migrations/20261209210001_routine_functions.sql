-- Operaciones de rutinas que deben hacerse enteras o no hacerse.
-- Todas SECURITY INVOKER: se ejecutan con los permisos y RLS del usuario.

-- Guarda el orden de los días de una rutina. p_ids: todos sus días, ya ordenados.
create function public.reorder_routine_days(p_routine_id uuid, p_ids uuid[])
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_total integer;
  v_matched integer;
begin
  select count(*), count(*) filter (where d.id = any (p_ids))
    into v_total, v_matched
  from public.routine_days d
  where d.routine_id = p_routine_id;

  -- Si la lista no coincide (otro dispositivo cambió algo), no se toca nada.
  if v_total = 0 or v_total <> v_matched or v_total <> cardinality(p_ids) then
    raise exception 'order_mismatch' using errcode = 'P0001';
  end if;

  -- La restricción de posición única es diferida: se comprueba al terminar.
  update public.routine_days d
  set position = o.ord - 1
  from unnest(p_ids) with ordinality as o (id, ord)
  where d.id = o.id and d.routine_id = p_routine_id;
end;
$$;

-- Guarda el orden de los ejercicios de un día.
create function public.reorder_routine_exercises(p_day_id uuid, p_ids uuid[])
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_total integer;
  v_matched integer;
begin
  select count(*), count(*) filter (where e.id = any (p_ids))
    into v_total, v_matched
  from public.routine_exercises e
  where e.routine_day_id = p_day_id;

  if v_total = 0 or v_total <> v_matched or v_total <> cardinality(p_ids) then
    raise exception 'order_mismatch' using errcode = 'P0001';
  end if;

  update public.routine_exercises e
  set position = o.ord - 1
  from unnest(p_ids) with ordinality as o (id, ord)
  where e.id = o.id and e.routine_day_id = p_day_id;
end;
$$;

-- Copia una rutina con sus días y ejercicios. Repetir la llamada con el mismo
-- p_new_id (doble toque, reintento) no crea otra copia.
create function public.duplicate_routine(p_routine_id uuid, p_new_id uuid)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_day record;
  v_new_day uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('duplicate_routine:' || v_user::text, 0));

  if exists (select 1 from public.routines r where r.id = p_new_id and r.user_id = v_user) then
    return p_new_id;
  end if;

  insert into public.routines (id, user_id, name, notes)
  select p_new_id, v_user, left(r.name, 72) || ' (copia)', r.notes
  from public.routines r
  where r.id = p_routine_id and r.user_id = v_user;

  if not found then
    raise exception 'routine_not_found' using errcode = 'P0002';
  end if;

  for v_day in
    select d.id, d.name, d.position from public.routine_days d
    where d.routine_id = p_routine_id and d.user_id = v_user
    order by d.position
  loop
    insert into public.routine_days (user_id, routine_id, name, position)
    values (v_user, p_new_id, v_day.name, v_day.position)
    returning id into v_new_day;

    insert into public.routine_exercises (
      user_id, routine_day_id, exercise_id, custom_exercise_id, position, target_sets,
      target_reps_min, target_reps_max, target_weight_kg, target_rir, target_rpe,
      rest_seconds, notes
    )
    select v_user, v_new_day, e.exercise_id, e.custom_exercise_id, e.position, e.target_sets,
      e.target_reps_min, e.target_reps_max, e.target_weight_kg, e.target_rir, e.target_rpe,
      e.rest_seconds, e.notes
    from public.routine_exercises e
    where e.routine_day_id = v_day.id and e.user_id = v_user;
  end loop;

  return p_new_id;
end;
$$;

revoke execute on function public.reorder_routine_days(uuid, uuid[]) from public, anon;
revoke execute on function public.reorder_routine_exercises(uuid, uuid[]) from public, anon;
revoke execute on function public.duplicate_routine(uuid, uuid) from public, anon;
grant execute on function public.reorder_routine_days(uuid, uuid[]) to authenticated;
grant execute on function public.reorder_routine_exercises(uuid, uuid[]) to authenticated;
grant execute on function public.duplicate_routine(uuid, uuid) to authenticated;
