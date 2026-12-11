-- Ajustes de cada máquina ("Polea 8, asiento 4"): uno por persona y ejercicio.
-- Solo crea una tabla nueva; no cambia nada de lo que ya existe.
create table public.exercise_setups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id uuid references public.exercises (id) on delete cascade,
  custom_exercise_id uuid,
  setup text not null check (char_length(btrim(setup)) between 1 and 60),
  created_at timestamptz not null default now(),
  check (num_nonnulls(exercise_id, custom_exercise_id) = 1),
  foreign key (custom_exercise_id, user_id)
    references public.custom_exercises (id, user_id) on delete cascade,
  unique (user_id, exercise_id),
  unique (user_id, custom_exercise_id)
);
create index exercise_setups_exercise_idx on public.exercise_setups (exercise_id);
create index exercise_setups_custom_idx on public.exercise_setups (custom_exercise_id);

revoke all on public.exercise_setups from public, anon, authenticated;
grant select, insert, update, delete on public.exercise_setups to authenticated;
grant all on public.exercise_setups to service_role;

alter table public.exercise_setups enable row level security;
create policy owner_all on public.exercise_setups for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
