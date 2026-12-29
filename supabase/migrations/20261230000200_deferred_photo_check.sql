-- A deferred check can run after the product RPC has returned to the
-- authenticated role. FOR UPDATE requires privileges the browser must not get.
begin;
alter function aparts_private.require_photo() security definer;
alter function aparts_private.require_photo() set search_path = '';
revoke all on function aparts_private.require_photo() from public, anon, authenticated;
commit;
