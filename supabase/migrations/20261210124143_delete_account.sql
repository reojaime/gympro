-- Eliminar la propia cuenta. Borrar el usuario arrastra en cascada todos sus datos.
--
-- SECURITY DEFINER es imprescindible: un usuario no puede borrar filas de auth.users.
-- Por eso la función privilegiada vive en el esquema privado (no expuesto por la API),
-- solo puede borrar a quien la llama y exige haber escrito la contraseña en los
-- últimos 5 minutos: una sesión robada o antigua no basta. La API llama a la
-- función pública, que no tiene privilegios propios.

create function private.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if not exists (
    select 1
    from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) as entry
    where entry ->> 'method' = 'password'
      and (entry ->> 'timestamp')::numeric > extract(epoch from now()) - 300
  ) then
    raise exception 'reauthentication_required';
  end if;
  delete from auth.users where id = v_user;
end;
$$;

create function public.delete_my_account() returns void
language sql security invoker set search_path = '' as $$
  select private.delete_account();
$$;

revoke execute on function private.delete_account() from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.delete_account() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
