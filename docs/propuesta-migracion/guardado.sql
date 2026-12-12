-- BORRADOR PARA REVISIÓN. No aplicado en ningún sitio real.
-- No está en supabase/migrations a propósito, para que nada lo ejecute solo.
--
-- Qué hace: el servidor recuerda cada operación de guardado.
--   1. Repetir una operación devuelve el mismo resultado (no se aplica dos veces).
--   2. Las operaciones que otra posterior sustituye (`prior`) quedan anuladas:
--      si llegan tarde, no se aplican.
--   3. Lo borrado no se recrea con un alta atrasada.
--   4. «force» se ignora.
--   5. Quitar un ejercicio avisa de cualquier serie que no se haya visto.
--   6. Notas y orden llevan número de revisión (`rev`): un envío que no vio el
--      último cambio ajeno no se aplica, aunque el texto vuelva a coincidir.
--      La app lee la revisión ANTES que el contenido.
--   7. Cada borrado de serie o ejercicio deja constancia con un disparador, y
--      otro impide volver a crear lo borrado. Los dos siguen funcionando con la
--      migración desactivada.
-- La función actual no se reescribe: se mueve intacta al esquema privado y la
-- nueva la llama. Solo añade; no cambia ni borra ningún dato existente.
-- Ejecutar entero en una sola transacción. Se puede volver a ejecutar después de
-- la vuelta atrás.

create table if not exists public.workout_ops (
  -- Una sola columna: así la copia de seguridad actual sabe paginar y restaurar.
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  -- null en las anuladas sin haber llegado.
  kind text,
  row_id uuid,
  hash text,
  -- Solo en notas y orden guardados.
  rev integer,
  result jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id)
    references public.workout_sessions (id, user_id) on delete cascade
);
create index if not exists workout_ops_row_idx on public.workout_ops (row_id);
create index if not exists workout_ops_session_idx on public.workout_ops (session_id, kind);

revoke all on public.workout_ops from public, anon, authenticated;
-- Sin update ni delete: lo registrado no se cambia desde la app.
grant select, insert on public.workout_ops to authenticated;
grant all on public.workout_ops to service_role;

alter table public.workout_ops enable row level security;
drop policy if exists owner_all on public.workout_ops;
create policy owner_all on public.workout_ops for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Constancia de lo borrado, venga de donde venga. Si se está borrando el
-- entrenamiento entero no hace falta: su registro se borra con él.
create or replace function private.record_deletion() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  v_session uuid;
begin
  if tg_table_name = 'workout_sets' then
    select e.session_id into v_session
    from public.session_exercises e where e.id = old.session_exercise_id;
  else
    v_session := old.session_id;
  end if;
  if exists (select 1 from public.workout_sessions s where s.id = v_session) then
    insert into public.workout_ops (user_id, session_id, kind, row_id, result)
    values (
      old.user_id, v_session,
      case tg_table_name when 'workout_sets' then 'set_delete' else 'exercise_delete' end,
      old.id, '{"result":"ok"}'::jsonb
    );
  end if;
  return old;
end;
$$;
revoke execute on function private.record_deletion() from public;
drop trigger if exists record_deletion on public.workout_sets;
create trigger record_deletion after delete on public.workout_sets
  for each row execute function private.record_deletion();
drop trigger if exists record_deletion on public.session_exercises;
create trigger record_deletion after delete on public.session_exercises
  for each row execute function private.record_deletion();

-- Lo borrado no se vuelve a crear, lo intente quien lo intente desde la app. Sin
-- sesión de usuario (restaurar una copia desde el panel) no actúa.
create or replace function private.block_recreation() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.uid()) is not null and exists (
    select 1 from public.workout_ops o
    where o.row_id = new.id and o.user_id = new.user_id
      and o.kind = case tg_table_name
        when 'workout_sets' then 'set_delete' else 'exercise_delete' end
      and o.result ->> 'result' = 'ok'
  ) then
    raise exception 'row_deleted';
  end if;
  return new;
end;
$$;
revoke execute on function private.block_recreation() from public;
drop trigger if exists block_recreation on public.workout_sets;
create trigger block_recreation before insert on public.workout_sets
  for each row execute function private.block_recreation();
drop trigger if exists block_recreation on public.session_exercises;
create trigger block_recreation before insert on public.session_exercises
  for each row execute function private.block_recreation();

-- Al activarlo (también tras una vuelta atrás) sube la revisión de notas y orden:
-- lo que saliera antes, sin registro, ya no se aplica solo.
insert into public.workout_ops (user_id, session_id, kind, rev, result)
select s.user_id, s.id, k.kind,
  1 + coalesce((
    select max(o.rev) from public.workout_ops o where o.session_id = s.id and o.kind = k.kind
  ), 0),
  '{"result":"ok"}'::jsonb
from public.workout_sessions s
cross join (values ('notes'), ('order')) as k(kind);

alter function public.apply_workout_change(uuid, jsonb) rename to apply_workout_change_core;
alter function public.apply_workout_change_core(uuid, jsonb) set schema private;

create function public.apply_workout_change(p_session_id uuid, p_change jsonb)
returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_kind text := p_change ->> 'kind';
  v_id uuid := (p_change ->> 'id')::uuid;
  v_op uuid := (p_change ->> 'op')::uuid;
  d jsonb := coalesce(p_change -> 'data', '{}'::jsonb);
  v_hash text;
  v_seen public.workout_ops;
  v_result jsonb;
  v_gone boolean := false;
  v_unseen boolean := false;
  v_rev integer := 0;
begin
  -- El mismo bloqueo que usa la función de siempre, antes de mirar el registro:
  -- dos envíos a la vez de la misma operación quedan en fila.
  perform 1 from public.workout_sessions s
  where s.id = p_session_id and s.user_id = v_user
  for update;
  if not found then
    return jsonb_build_object('result', 'conflict', 'reason', 'session_missing');
  end if;

  -- `previous` y `rev` los actualiza la app al confirmarse un cambio anterior:
  -- no cuentan.
  v_hash := md5(concat_ws('|', p_session_id, v_kind, v_id, (d - 'previous' - 'rev')::text));

  select * into v_seen from public.workout_ops o where o.user_id = v_user and o.id = v_op;
  if found then
    if v_seen.hash is not null and v_seen.hash <> v_hash then
      return jsonb_build_object('result', 'conflict', 'reason', 'changed');
    end if;
    return v_seen.result || jsonb_build_object('replayed', true);
  end if;

  insert into public.workout_ops (id, user_id, session_id, result)
  select p.x::uuid, v_user, p_session_id, '{"result":"conflict","reason":"changed"}'::jsonb
  from jsonb_array_elements_text(coalesce(p_change -> 'prior', '[]'::jsonb)) as p(x)
  where p.x::uuid <> v_op
  on conflict (id) do nothing;

  if v_kind in ('set', 'exercise') then
    v_gone := exists (
      select 1 from public.workout_ops o
      where o.session_id = p_session_id and o.user_id = v_user and o.row_id = v_id
        and o.kind = v_kind || '_delete' and o.result ->> 'result' = 'ok'
    ) and case v_kind
      when 'set' then not exists (select 1 from public.workout_sets s where s.id = v_id)
      else not exists (select 1 from public.session_exercises e where e.id = v_id)
    end;
  end if;

  if v_kind = 'exercise_delete' then
    v_unseen := exists (
      select 1
      from public.workout_sets s
      join public.session_exercises e on e.id = s.session_exercise_id
      where e.id = v_id and e.session_id = p_session_id and s.user_id = v_user
        and not (coalesce(d -> 'known_versions', '{}'::jsonb) ? s.id::text)
        and not coalesce(
          s.client_op::text in (
            select jsonb_array_elements_text(coalesce(d -> 'known_ops', '[]'::jsonb))
          ), false)
    );
  end if;

  if v_kind in ('notes', 'order') then
    select coalesce(max(o.rev), 0) into v_rev
    from public.workout_ops o
    where o.session_id = p_session_id and o.user_id = v_user and o.kind = v_kind;
    -- Sin `rev` (cola de la app actual) se compara por contenido, como hasta ahora.
    if d ? 'rev' then
      v_unseen := exists (
        select 1 from public.workout_ops o
        where o.session_id = p_session_id and o.user_id = v_user and o.kind = v_kind
          and o.rev > (d ->> 'rev')::integer
          and o.id::text not in (
            select jsonb_array_elements_text(coalesce(p_change -> 'prior', '[]'::jsonb))
          )
      );
      -- El orden tiene que nombrar exactamente los ejercicios que hay: ni le
      -- falta uno añadido en otro sitio ni conserva uno que ya se quitó.
      if v_kind = 'order' then
        v_unseen := v_unseen or exists (
          select 1 from public.session_exercises e
          where e.session_id = p_session_id and e.user_id = v_user
            and not coalesce(d -> 'ids', '[]'::jsonb) ? e.id::text
        ) or (
          select count(*) <> count(distinct i.x)
          from jsonb_array_elements_text(coalesce(d -> 'ids', '[]'::jsonb)) as i(x)
        ) or exists (
          select 1 from jsonb_array_elements_text(coalesce(d -> 'ids', '[]'::jsonb)) as i(x)
          where not exists (
            select 1 from public.session_exercises e
            where e.id::text = i.x and e.session_id = p_session_id and e.user_id = v_user
          )
        );
      end if;
    end if;
  end if;

  if v_gone then
    v_result := jsonb_build_object('result', 'conflict', 'reason', 'deleted');
  elsif v_unseen then
    v_result := jsonb_build_object('result', 'conflict', 'reason', 'changed');
  else
    v_result := private.apply_workout_change_core(p_session_id, p_change - 'force');
    if v_kind in ('notes', 'order') and v_result ->> 'result' = 'ok' then
      v_result := v_result || jsonb_build_object('rev', v_rev + 1);
    end if;
  end if;

  -- Si la función de siempre lanza un error, se deshace todo, también el registro.
  insert into public.workout_ops (id, user_id, session_id, kind, row_id, hash, rev, result)
  values (v_op, v_user, p_session_id, v_kind, v_id, v_hash, (v_result ->> 'rev')::integer, v_result);
  return v_result;
end;
$$;

revoke execute on function public.apply_workout_change(uuid, jsonb) from public, anon;
grant execute on function public.apply_workout_change(uuid, jsonb) to authenticated;
