-- Phase 37. One read snapshot. No generic SQL, restore or arbitrary table API.
begin;
create or replace function public.owner_archive()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  t text;
  rows_text text;
  tables jsonb:='{}';
begin
  if auth.uid() is null or aparts_private.active_role() is distinct from 'owner' then
    raise insufficient_privilege;
  end if;
  foreach t in array array[
    'profiles','devices','commands','conflicts','audit_log','migration_runs',
    'categories','field_defs','products','field_values','photos','costs','inventory',
    'parties','accounts','purchases','price_history','purchase_lines','freight',
    'receipts','movements','sales','sale_lines','returns','return_lines',
    'damage_cases','damage_actions','payments','ledger','allocations','customer_history'
  ] loop
    -- Keep numeric and bigint columns out of the browser's JSON number conversion.
    execute format('select coalesce(jsonb_agg(r),''[]''::jsonb)::text from public.%I r',t) into rows_text;
    tables:=tables||jsonb_build_object(t,rows_text);
  end loop;
  return jsonb_build_object('actor',auth.uid(),'created',statement_timestamp(),'tables',tables,
    'sku',(select case when is_called then last_value+1 else last_value end::text from aparts_private.product_sku),
    'invoice',(select case when is_called then last_value+1 else last_value end::text from aparts_private.invoice_seq));
end $$;
revoke all on function public.owner_archive() from public,anon,authenticated;
grant execute on function public.owner_archive() to authenticated;
commit;
