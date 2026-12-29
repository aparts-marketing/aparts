-- In Supabase SQL Editor replace OWNER_UID with the confirmed user's UUID.
do $$
declare
  owner_uid uuid := 'OWNER_UID';
begin
  lock table public.profiles in share row exclusive mode;
  if exists (select from public.profiles where role = 'owner' and id <> owner_uid) then
    raise exception 'An owner already exists';
  end if;
  if not exists (select from auth.users where id = owner_uid and email_confirmed_at is not null and deleted_at is null) then
    raise exception 'Select a confirmed account';
  end if;
  insert into public.profiles(id, role, active, display_name)
    values (owner_uid, 'owner', true, 'Shop Owner')
    on conflict (id) do nothing;
  if not exists (select from public.profiles where id = owner_uid and role = 'owner' and active) then
    raise exception 'Review the existing profile before changing its access';
  end if;
end $$;
select display_name, role, active from public.profiles where role = 'owner';
