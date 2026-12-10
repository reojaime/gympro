-- Solo lectura. Resume el esquema para comparar el remoto con las migraciones locales.
with t as (
  select oid, relname, relrowsecurity from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r'
), items(kind, line) as (
  select 'columns', t.relname || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod)
         || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '')
  from t join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
  left join pg_attrdef d on d.adrelid = t.oid and d.adnum = a.attnum
  union all
  select 'constraints', t.relname || ' ' || pg_get_constraintdef(c.oid)
  from t join pg_constraint c on c.conrelid = t.oid where c.contype <> 'n'
  union all
  select 'indexes', indexdef from pg_indexes where schemaname = 'public'
  union all
  select 'policies', concat_ws(' ', tablename, policyname, cmd, roles::text, qual, with_check)
  from pg_policies where schemaname = 'public'
  union all
  select 'rls', relname || ' ' || relrowsecurity from t
  union all
  select 'grants', t.relname || ' ' || r || ' ' || p
  from t, unnest(array['anon', 'authenticated']) r,
       unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p
  where has_table_privilege(r, t.oid, p)
  union all
  select 'functions', n.nspname || '.' || p.proname || ' ' || p.prosecdef || ' '
         || coalesce(p.proconfig::text, '') || ' ' || regexp_replace(p.prosrc, '\s+', '', 'g')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' or (n.nspname = 'public' and p.proname in ('start_workout', 'delete_my_account'))
  union all
  select 'triggers', c.relname || ' ' || g.tgname
  from pg_trigger g join pg_class c on c.oid = g.tgrelid
  where not g.tgisinternal and (c.relnamespace = 'public'::regnamespace or g.tgname = 'on_auth_user_created')
)
select kind, count(*)::int as items, md5(string_agg(line, E'\n' order by line collate "C")) as hash
from items group by kind order by kind;
