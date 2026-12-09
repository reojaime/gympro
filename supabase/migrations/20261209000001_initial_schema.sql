-- GYMPRO · esquema inicial
-- Convenciones:
--  * Toda tabla privada tiene user_id y RLS por propietario.
--  * Las relaciones entre tablas privadas usan claves compuestas (id, user_id):
--    aunque RLS fallase, no se puede colgar un registro de un padre ajeno.
--  * Los pesos se guardan siempre en kg. Según load_type:
--      external   = carga total levantada
--      bodyweight = lastre añadido (null o 0 = solo peso corporal)
--      assisted   = ayuda recibida (más ayuda = menos esfuerzo; no suma volumen)
--  * Las referencias "ON DELETE NO ACTION" se comprueban al final de la sentencia,
--    por lo que permiten borrar una cuenta completa en cascada, pero impiden
--    borrar suelto un ejercicio que todavía se usa (hay que archivarlo).

create schema private;
revoke all on schema private from public;

-- ---------------------------------------------------------------- Tipos
create domain public.muscle_group as text check (value in (
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs',
  'quadriceps', 'hamstrings', 'glutes', 'calves', 'full_body', 'other'
));

create domain public.equipment_type as text check (value in (
  'barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other'
));

create domain public.load_type as text check (value in ('external', 'bodyweight', 'assisted'));

-- ---------------------------------------------------------------- Funciones de trigger
create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Versión para detectar conflictos entre dispositivos: el cliente actualiza con
-- "where version = <la que leyó>"; si afecta a 0 filas, otro dispositivo cambió el dato.
create function private.bump_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- Perfil
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- SECURITY DEFINER imprescindible: quien crea usuarios (Auth) no escribe en public.
-- No copia metadatos editables por el usuario.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Cuentas que existieran antes de aplicar esta migración.
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;

-- ---------------------------------------------------------------- Ejercicios
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  primary_muscle public.muscle_group not null,
  secondary_muscles public.muscle_group[] not null default '{}'
    check (cardinality(secondary_muscles) <= 8),
  equipment public.equipment_type not null,
  load_type public.load_type not null default 'external',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.custom_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  primary_muscle public.muscle_group not null,
  secondary_muscles public.muscle_group[] not null default '{}'
    check (cardinality(secondary_muscles) <= 8),
  equipment public.equipment_type not null,
  load_type public.load_type not null default 'external',
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index custom_exercises_user_idx on public.custom_exercises (user_id);

create table public.exercise_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id uuid references public.exercises (id) on delete cascade,
  custom_exercise_id uuid,
  created_at timestamptz not null default now(),
  check (num_nonnulls(exercise_id, custom_exercise_id) = 1),
  foreign key (custom_exercise_id, user_id)
    references public.custom_exercises (id, user_id) on delete cascade,
  unique (user_id, exercise_id),
  unique (user_id, custom_exercise_id)
);
create index exercise_favorites_exercise_idx on public.exercise_favorites (exercise_id);
create index exercise_favorites_custom_idx on public.exercise_favorites (custom_exercise_id);

-- ---------------------------------------------------------------- Rutinas
create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  notes text not null default '' check (char_length(notes) <= 2000),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index routines_user_idx on public.routines (user_id);

create table public.routine_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  routine_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  position integer not null check (position between 0 and 999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (routine_id, user_id)
    references public.routines (id, user_id) on delete cascade,
  -- Diferida: permite reordenar dentro de una transacción.
  unique (routine_id, position) deferrable initially deferred
);
create index routine_days_user_idx on public.routine_days (user_id);

create table public.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  routine_day_id uuid not null,
  exercise_id uuid references public.exercises (id),
  custom_exercise_id uuid,
  position integer not null check (position between 0 and 999),
  target_sets integer not null check (target_sets between 1 and 20),
  target_reps_min integer not null check (target_reps_min between 1 and 1000),
  target_reps_max integer not null check (target_reps_max between 1 and 1000),
  target_weight_kg numeric(7, 3) check (target_weight_kg between 0 and 1000),
  target_rir numeric(3, 1) check (target_rir between 0 and 10),
  target_rpe numeric(3, 1) check (target_rpe between 1 and 10),
  rest_seconds integer not null default 90 check (rest_seconds between 0 and 3600),
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(exercise_id, custom_exercise_id) = 1),
  check (target_reps_max >= target_reps_min),
  foreign key (routine_day_id, user_id)
    references public.routine_days (id, user_id) on delete cascade,
  foreign key (custom_exercise_id, user_id)
    references public.custom_exercises (id, user_id),
  unique (routine_day_id, position) deferrable initially deferred
);
create index routine_exercises_user_idx on public.routine_exercises (user_id);
create index routine_exercises_exercise_idx on public.routine_exercises (exercise_id);
create index routine_exercises_custom_idx on public.routine_exercises (custom_exercise_id);

-- ---------------------------------------------------------------- Entrenamientos
create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  routine_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 170),
  status text not null default 'active'
    check (status in ('active', 'paused', 'completed', 'cancelled')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  paused_at timestamptz,
  paused_seconds integer not null default 0 check (paused_seconds >= 0),
  notes text not null default '' check (char_length(notes) <= 2000),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- Borrar una rutina solo la desvincula; el historial se conserva.
  foreign key (routine_id, user_id)
    references public.routines (id, user_id) on delete set null (routine_id),
  check (
    (status = 'active' and ended_at is null and paused_at is null)
    or (status = 'paused' and ended_at is null and paused_at is not null)
    or (status in ('completed', 'cancelled') and ended_at is not null and paused_at is null)
  ),
  check (ended_at is null or ended_at >= started_at),
  check (paused_at is null or paused_at >= started_at)
);
-- Una sola sesión abierta por usuario, garantizado por la base de datos.
create unique index workout_sessions_one_open_idx
  on public.workout_sessions (user_id) where status in ('active', 'paused');
create index workout_sessions_history_idx on public.workout_sessions (user_id, started_at desc);
create index workout_sessions_routine_idx on public.workout_sessions (routine_id);

create table public.session_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  exercise_id uuid references public.exercises (id),
  custom_exercise_id uuid,
  position integer not null check (position between 0 and 999),
  -- Copia histórica: no cambia al editar la rutina o el ejercicio.
  exercise_name text not null check (char_length(btrim(exercise_name)) between 1 and 80),
  primary_muscle public.muscle_group not null,
  secondary_muscles public.muscle_group[] not null default '{}'
    check (cardinality(secondary_muscles) <= 8),
  equipment public.equipment_type not null,
  load_type public.load_type not null,
  target_sets integer check (target_sets between 1 and 20),
  target_reps_min integer check (target_reps_min between 1 and 1000),
  target_reps_max integer check (target_reps_max between 1 and 1000),
  target_weight_kg numeric(7, 3) check (target_weight_kg between 0 and 1000),
  target_rir numeric(3, 1) check (target_rir between 0 and 10),
  target_rpe numeric(3, 1) check (target_rpe between 1 and 10),
  rest_seconds integer not null default 90 check (rest_seconds between 0 and 3600),
  notes text not null default '' check (char_length(notes) <= 2000),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check (num_nonnulls(exercise_id, custom_exercise_id) = 1),
  check (target_reps_max >= target_reps_min),
  foreign key (session_id, user_id)
    references public.workout_sessions (id, user_id) on delete cascade,
  foreign key (custom_exercise_id, user_id)
    references public.custom_exercises (id, user_id),
  unique (session_id, position) deferrable initially deferred
);
create index session_exercises_by_exercise_idx
  on public.session_exercises (user_id, exercise_id, session_id);
create index session_exercises_by_custom_idx
  on public.session_exercises (user_id, custom_exercise_id, session_id);

create table public.workout_sets (
  -- El cliente genera el UUID una vez y lo reutiliza en los reintentos.
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_exercise_id uuid not null,
  position integer not null check (position between 0 and 999),
  weight_kg numeric(7, 3) check (weight_kg between 0 and 1000),
  reps integer check (reps between 0 and 1000),
  rir numeric(3, 1) check (rir between 0 and 10),
  rpe numeric(3, 1) check (rpe between 1 and 10),
  is_completed boolean not null default false,
  completed_at timestamptz,
  -- Fin del descanso como instante absoluto: sobrevive a cerrar la aplicación.
  rest_ends_at timestamptz,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (not is_completed and completed_at is null)
    or (is_completed and completed_at is not null and reps is not null and reps >= 1)
  ),
  foreign key (session_exercise_id, user_id)
    references public.session_exercises (id, user_id) on delete cascade,
  unique (session_exercise_id, position) deferrable initially deferred
);
create index workout_sets_user_idx on public.workout_sets (user_id);

-- ---------------------------------------------------------------- Triggers
create trigger set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.exercises
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.custom_exercises
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.routines
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.routine_days
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.routine_exercises
  for each row execute function private.set_updated_at();
create trigger bump_version before update on public.workout_sessions
  for each row execute function private.bump_version();
create trigger bump_version before update on public.session_exercises
  for each row execute function private.bump_version();
create trigger bump_version before update on public.workout_sets
  for each row execute function private.bump_version();

revoke execute on function private.set_updated_at() from public;
revoke execute on function private.bump_version() from public;
revoke execute on function private.handle_new_user() from public;

-- ---------------------------------------------------------------- Permisos
-- Supabase puede conceder todo por defecto a anon/authenticated: se retira y se
-- concede solo lo necesario.
revoke all on
  public.profiles, public.exercises, public.custom_exercises, public.exercise_favorites,
  public.routines, public.routine_days, public.routine_exercises,
  public.workout_sessions, public.session_exercises, public.workout_sets
from public, anon, authenticated;

grant select on public.exercises to authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, weight_unit) on public.profiles to authenticated;
grant select, insert, delete on public.exercise_favorites to authenticated;
grant select, insert, update, delete on
  public.custom_exercises, public.routines, public.routine_days, public.routine_exercises,
  public.workout_sessions, public.session_exercises, public.workout_sets
to authenticated;

grant all on
  public.profiles, public.exercises, public.custom_exercises, public.exercise_favorites,
  public.routines, public.routine_days, public.routine_exercises,
  public.workout_sessions, public.session_exercises, public.workout_sets
to service_role;

-- ---------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.custom_exercises enable row level security;
alter table public.exercise_favorites enable row level security;
alter table public.routines enable row level security;
alter table public.routine_days enable row level security;
alter table public.routine_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.session_exercises enable row level security;
alter table public.workout_sets enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy exercises_read on public.exercises
  for select to authenticated using (true);

create policy owner_all on public.custom_exercises for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_all on public.exercise_favorites for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_all on public.routines for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_all on public.routine_days for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_all on public.routine_exercises for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_all on public.workout_sessions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_all on public.session_exercises for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_all on public.workout_sets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- Inicio atómico de sesión
-- SECURITY INVOKER: se ejecuta con los permisos y RLS del usuario.
-- Repetir la llamada con el mismo p_session_id no duplica nada.
create function public.start_workout(p_session_id uuid, p_routine_day_id uuid)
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

revoke execute on function public.start_workout(uuid, uuid) from public, anon;
grant execute on function public.start_workout(uuid, uuid) to authenticated;
