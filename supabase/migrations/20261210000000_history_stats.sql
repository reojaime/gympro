-- Historial y estadísticas (fase 5).
-- Solo añade tres funciones de lectura: no crea ni modifica tablas ni datos.
-- Todas son SECURITY INVOKER: se ejecutan con los permisos y RLS del usuario.

-- ---------------------------------------------------------------- Récords
-- Un récord es una serie de un entrenamiento TERMINADO que mejora todo lo anterior
-- del mismo ejercicio y tipo de carga: más peso (en asistidos, menos ayuda) o más
-- repeticiones con un mismo peso. La primera vez solo fija la marca. No cuentan
-- calentamientos, series sin hacer ni pesos desconocidos. Se calculan al
-- consultar, así que corregir o borrar un entrenamiento los actualiza solos.
--   previous: la marca que había antes de ese entrenamiento (kg si kind = 'weight',
--             repeticiones si kind = 'reps').
create function public.workout_records(p_exercise uuid default null)
returns table (
  session_id uuid, started_at timestamptz, session_name text,
  exercise uuid, exercise_name text, load_type text,
  kind text, weight numeric, reps integer, previous numeric
)
language sql stable security invoker set search_path = '' as $$
  with done as (
    select coalesce(e.exercise_id, e.custom_exercise_id) as exercise,
           e.load_type::text as load_type, e.exercise_name,
           w.id as session_id, w.started_at, w.name as session_name,
           coalesce(s.weight_kg, 0) as weight, s.reps,
           s.completed_at, e.position as exercise_position, s.position
    from public.workout_sets s
    join public.session_exercises e on e.id = s.session_exercise_id
    join public.workout_sessions w on w.id = e.session_id
    where s.user_id = (select auth.uid())
      and w.status = 'completed'
      and s.is_completed
      and not s.is_warmup
      and (s.weight_kg is not null or e.load_type = 'bodyweight')
      and (p_exercise is null or e.exercise_id = p_exercise or e.custom_exercise_id = p_exercise)
  ),
  ordered as (
    select d.*,
      dense_rank() over (partition by d.exercise, d.load_type
                         order by d.started_at, d.session_id) as session_no,
      -- Hasta la serie anterior, incluidas las de este mismo entrenamiento.
      max(d.weight) over so_far as max_so_far,
      min(d.weight) over so_far as min_so_far,
      max(d.reps) over so_far_weight as reps_so_far,
      -- Solo entrenamientos anteriores.
      max(d.weight) over earlier as max_earlier,
      min(d.weight) over earlier as min_earlier,
      max(d.reps) over earlier_weight as reps_earlier
    from done d
    window
      so_far as (partition by d.exercise, d.load_type
        order by d.started_at, d.session_id, d.completed_at, d.exercise_position, d.position
        rows between unbounded preceding and 1 preceding),
      so_far_weight as (partition by d.exercise, d.load_type, d.weight
        order by d.started_at, d.session_id, d.completed_at, d.exercise_position, d.position
        rows between unbounded preceding and 1 preceding),
      earlier as (partition by d.exercise, d.load_type
        order by d.started_at, d.session_id
        groups between unbounded preceding and 1 preceding),
      earlier_weight as (partition by d.exercise, d.load_type, d.weight
        order by d.started_at, d.session_id
        groups between unbounded preceding and 1 preceding)
  ),
  events as (
    select o.*,
      case
        when o.load_type = 'assisted' and o.weight < o.min_so_far then 'weight'
        when o.load_type <> 'assisted' and o.weight > o.max_so_far then 'weight'
        when o.reps > o.reps_so_far then 'reps'
      end as kind
    from ordered o
    where o.session_no > 1
  ),
  -- Si en un entrenamiento se mejoró varias veces con un peso, queda la mejor.
  per_weight as (
    select distinct on (v.session_id, v.exercise, v.load_type, v.weight) v.*
    from events v
    where v.kind is not null
    order by v.session_id, v.exercise, v.load_type, v.weight, v.reps desc, v.completed_at
  )
  select p.session_id, p.started_at, p.session_name, p.exercise,
         coalesce(x.name, c.name, p.exercise_name), p.load_type, p.kind, p.weight, p.reps,
         case
           when p.kind = 'reps' then p.reps_earlier::numeric
           when p.load_type = 'assisted' then p.min_earlier
           else p.max_earlier
         end
  from per_weight p
  left join public.exercises x on x.id = p.exercise
  left join public.custom_exercises c on c.id = p.exercise
  -- Un récord de peso superado por otro mayor el mismo día no se repite.
  where not (p.kind = 'weight' and exists (
    select 1 from events o
    where o.session_id = p.session_id and o.exercise = p.exercise and o.load_type = p.load_type
      and o.kind = 'weight'
      and case when p.load_type = 'assisted' then o.weight < p.weight else o.weight > p.weight end
  ))
$$;

-- ---------------------------------------------------------------- Marcas por ejercicio
-- Mejor número de repeticiones con cada peso, y cuándo se logró, junto con las
-- veces que se ha hecho el ejercicio. Sin p_exercise devuelve solo el peso menor y
-- el mayor de cada ejercicio (lo que se enseña en la lista de récords).
create function public.exercise_marks(p_exercise uuid default null)
returns table (
  exercise uuid, exercise_name text, load_type text, primary_muscle text,
  sessions integer, first_at timestamptz, last_at timestamptz,
  weight numeric, reps integer, achieved_at timestamptz, session_id uuid
)
language sql stable security invoker set search_path = '' as $$
  with done as (
    select coalesce(e.exercise_id, e.custom_exercise_id) as exercise,
           e.load_type::text as load_type, e.exercise_name,
           e.primary_muscle::text as primary_muscle,
           w.id as session_id, w.started_at,
           s.weight_kg, s.reps, s.is_warmup
    from public.workout_sets s
    join public.session_exercises e on e.id = s.session_exercise_id
    join public.workout_sessions w on w.id = e.session_id
    where s.user_id = (select auth.uid())
      and w.status = 'completed'
      and s.is_completed
      and (p_exercise is null or e.exercise_id = p_exercise or e.custom_exercise_id = p_exercise)
  ),
  totals as (
    select d.exercise, d.load_type,
           count(distinct d.session_id)::integer as sessions,
           min(d.started_at) as first_at, max(d.started_at) as last_at,
           (array_agg(d.exercise_name order by d.started_at desc))[1] as last_name,
           (array_agg(d.primary_muscle order by d.started_at desc))[1] as last_muscle
    from done d
    group by d.exercise, d.load_type
  ),
  bests as (
    select distinct on (d.exercise, d.load_type, coalesce(d.weight_kg, 0))
           d.exercise, d.load_type, coalesce(d.weight_kg, 0) as weight, d.reps,
           d.started_at, d.session_id
    from done d
    where not d.is_warmup and (d.weight_kg is not null or d.load_type = 'bodyweight')
    order by d.exercise, d.load_type, coalesce(d.weight_kg, 0), d.reps desc, d.started_at
  ),
  ranked as (
    select b.*,
           min(b.weight) over (partition by b.exercise, b.load_type) as lightest,
           max(b.weight) over (partition by b.exercise, b.load_type) as heaviest
    from bests b
  )
  select r.exercise, coalesce(x.name, c.name, t.last_name), r.load_type,
         coalesce(x.primary_muscle::text, c.primary_muscle::text, t.last_muscle),
         t.sessions, t.first_at, t.last_at,
         r.weight, r.reps, r.started_at, r.session_id
  from ranked r
  join totals t on t.exercise = r.exercise and t.load_type = r.load_type
  left join public.exercises x on x.id = r.exercise
  left join public.custom_exercises c on c.id = r.exercise
  where p_exercise is not null or r.weight in (r.lightest, r.heaviest)
$$;

-- ---------------------------------------------------------------- Búsqueda en el historial
-- Entrenamientos terminados, opcionalmente con un ejercicio concreto o un texto en
-- el nombre, las notas o los ejercicios (sin distinguir mayúsculas ni tildes).
-- Devuelve filas de la tabla: la aplicación filtra fechas y rutina y pagina.
create function public.history_sessions(p_search text default null, p_exercise uuid default null)
returns setof public.workout_sessions
language sql stable security invoker set search_path = '' as $$
  with wanted as (
    select translate(lower(btrim(coalesce(p_search, ''))), 'áàäâéèëêíìïîóòöôúùüûÁÉÍÓÚÜÑñç',
                     'aaaaeeeeiiiioooouuuuaeiouunnc') as text
  )
  select w.*
  from public.workout_sessions w, wanted q
  where w.user_id = (select auth.uid())
    and w.status = 'completed'
    and (p_exercise is null or exists (
      select 1 from public.session_exercises e
      join public.workout_sets s on s.session_exercise_id = e.id
      where e.session_id = w.id and s.is_completed
        and (e.exercise_id = p_exercise or e.custom_exercise_id = p_exercise)
    ))
    and (q.text = ''
      or strpos(translate(lower(w.name || ' ' || w.notes), 'áàäâéèëêíìïîóòöôúùüûÁÉÍÓÚÜÑñç',
                          'aaaaeeeeiiiioooouuuuaeiouunnc'), q.text) > 0
      or exists (
        select 1 from public.session_exercises e
        where e.session_id = w.id
          and strpos(translate(lower(e.exercise_name || ' ' || e.notes),
                               'áàäâéèëêíìïîóòöôúùüûÁÉÍÓÚÜÑñç',
                               'aaaaeeeeiiiioooouuuuaeiouunnc'), q.text) > 0
      ))
$$;

revoke execute on function public.workout_records(uuid) from public, anon;
revoke execute on function public.exercise_marks(uuid) from public, anon;
revoke execute on function public.history_sessions(text, uuid) from public, anon;
grant execute on function public.workout_records(uuid) to authenticated;
grant execute on function public.exercise_marks(uuid) to authenticated;
grant execute on function public.history_sessions(text, uuid) to authenticated;
