-- APARTS Phase 46. Run this SELECT in the Supabase SQL Editor.
-- Checks selected schema features and effective grants, not migration history.
with expected(module, signature) as (
  values
    ('create_product', 'create_cloud_product(uuid,uuid,timestamptz,text,text,integer,integer,text)'),
    ('cloud_catalog', 'change_cloud_product(uuid,uuid,timestamptz,uuid,integer,integer,text,jsonb)'),
    ('catalog_details', 'save_cloud_catalog(uuid,uuid,timestamptz,uuid,integer,integer,jsonb)'),
    ('catalog_details', 'cloud_stock_history(uuid,integer)'),
    ('stock_management', 'post_cloud_stock(uuid,uuid,timestamptz,uuid,integer,text,jsonb)'),
    ('stock_management', 'cloud_stock_feed(boolean,integer)'),
    ('purchasing', 'post_cloud_purchase(uuid,uuid,text,jsonb)'),
    ('cloud_sales', 'post_cloud_sale(uuid,uuid,text,jsonb)'),
    ('customer_accounts', 'cloud_customer_book(uuid,integer,boolean)'),
    ('customer_accounts', 'post_cloud_customer(uuid,uuid,text,jsonb)'),
    ('cloud_reports', 'cloud_report(date,date)'),
    ('cloud_reports', 'cloud_events(date,date,boolean,text,timestamptz,uuid)'),
    ('offline_sync', 'verify_sync_device(uuid,text,uuid)'),
    ('offline_sync', 'sync_cloud_command(uuid,text,uuid,uuid,timestamptz,text,jsonb)'),
    ('backup', 'owner_archive()')
), functions as (
  select e.*, p.oid, p.prosecdef, p.proowner, p.proconfig
  from expected e left join pg_proc p on p.oid = to_regprocedure('public.' || e.signature)
), inventory as (
  select name, c.oid, c.relrowsecurity
  from unnest(string_to_array(
    'profiles devices commands conflicts audit_log migration_runs categories field_defs products field_values photos costs inventory parties accounts purchases price_history purchase_lines freight receipts movements sales sale_lines returns return_lines damage_cases damage_actions payments ledger allocations', ' ')) as t(name)
  left join pg_class c on c.oid = to_regclass('public.' || name) and c.relkind='r'
), checks(label, ok) as (
  select '01 Tables and access policies', bool_and(
    i.oid is not null and i.relrowsecurity
    and has_table_privilege('authenticated', i.oid, 'SELECT')
    and not has_table_privilege('anon', i.oid, 'SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege('authenticated', i.oid, 'INSERT,UPDATE,DELETE')
    and exists(select from pg_policy where polrelid=i.oid and polname='owner_read')
    and (exists(select from pg_policy where polrelid=i.oid and polname='staff_read')
      = (name in ('categories','field_defs','products','field_values','photos','inventory')))
  ) from inventory i
  union all select '02 Active owner', exists(select from public.profiles where active and role='owner')
  union all select '03 Private photos',
    exists(select from storage.buckets where id='aparts-products' and public is false)
    and (select count(*)=2 from pg_policy where polrelid='storage.objects'::regclass
         and polname in ('aparts_product_upload','aparts_product_read'))
  union all select '04 Product insert grant', exists(
    select from functions where module='create_product'
      and has_table_privilege(proowner,'public.products','INSERT'))
  union all select '05 Deferred photo check', exists(
    select from pg_proc where oid=to_regprocedure('aparts_private.require_photo()')
    and prosecdef and not has_function_privilege('authenticated',oid,'EXECUTE'))
  union all select module || ' / ' || split_part(signature,'(',1),
    oid is not null and prosecdef
    and 'search_path=""'=any(proconfig)
    and has_function_privilege('authenticated',oid,'EXECUTE')
    and not has_function_privilege('anon',oid,'EXECUTE')
  from functions
)
select label as check_name, case when ok then 'OK' else 'REVIEW' end as result
from checks order by ok is true, label;
