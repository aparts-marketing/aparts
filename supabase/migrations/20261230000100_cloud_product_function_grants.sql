-- The SQL Editor migration owner is postgres, but it does not own APARTS tables.
-- SECURITY DEFINER bypasses RLS, not ordinary PostgreSQL table privileges.
-- Grant only the access needed by create_cloud_product.
begin;
grant select on public.profiles, public.devices, public.products,
  public.photos, public.commands, storage.objects to postgres;
grant insert, update on public.devices to postgres;
grant insert on public.products, public.photos, public.commands,
  public.inventory, public.movements, public.audit_log to postgres;
grant usage, select on sequence aparts_private.product_sku to postgres;
commit;
