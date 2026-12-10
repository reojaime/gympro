-- Corrige workout_records(): si en un entrenamiento se batía el récord de peso y
-- después, con ese mismo peso, el de repeticiones, solo quedaba el segundo.
-- Único cambio respecto a 20261210000636: per_weight distingue también el tipo (kind).
-- No crea ni modifica tablas ni datos.
--
--   previous: la marca que había antes de ese entrenamiento (kg si kind = 'weight',
--             repeticiones si kind = 'reps'). NULL si no hay con qué comparar:
--             repeticiones con un peso que nunca se había usado.
create or replace function public.workout_records(p_exercise uuid default null)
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
  -- Si en un entrenamiento se mejoró varias veces con un peso, queda la mejor de cada tipo.
  per_weight as (
    select distinct on (v.session_id, v.exercise, v.load_type, v.weight, v.kind) v.*
    from events v
    where v.kind is not null
    order by v.session_id, v.exercise, v.load_type, v.weight, v.kind, v.reps desc, v.completed_at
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

revoke execute on function public.workout_records(uuid) from public, anon;
grant execute on function public.workout_records(uuid) to authenticated;
