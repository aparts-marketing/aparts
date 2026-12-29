-- APARTS single-shop schema. Run as the migration owner on Supabase PostgreSQL 15+.
begin;
create schema aparts_private;
revoke all on schema aparts_private from public, anon, authenticated;
grant usage on schema aparts_private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id),
  created_at timestamptz not null default now(),
  role text not null check (role in ('owner','admin')),
  active boolean not null default false,
  display_name text not null check (btrim(display_name) <> '')
);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  actor_id uuid not null references public.profiles(id),
  label text not null,
  last_seen timestamptz not null default now(),
  revoked_at timestamptz,
  unique (id, actor_id)
);

create table public.commands (
  id uuid primary key,
  created_at timestamptz not null default now(),
  actor_id uuid not null references public.profiles(id),
  device_id uuid not null,
  operation text not null,
  payload_fingerprint text not null,
  device_time timestamptz not null,
  result jsonb not null,
  foreign key (device_id, actor_id) references public.devices(id, actor_id)
);

create table public.conflicts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  operation_id uuid not null,
  actor_id uuid not null references public.profiles(id),
  cause text not null,
  details jsonb not null,
  state text not null,
  resolution text,
  resolved_by uuid references public.profiles(id),
  unique (operation_id, cause)
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  actor_id uuid not null references public.profiles(id),
  command_id uuid references public.commands(id),
  entity text not null,
  entity_id uuid not null,
  before_data jsonb,
  after_data jsonb,
  reason text
);

create table public.migration_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  cutoff date not null,
  imported_by uuid not null references public.profiles(id),
  batch_ref text not null unique,
  checked_at timestamptz
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  parent_id uuid references public.categories(id),
  name text not null check (btrim(name) <> ''),
  archived boolean not null default false
);

create unique index categories_sibling_name on public.categories
  (parent_id, lower(regexp_replace(btrim(name), '[[:space:]]+', ' ', 'g'))) nulls not distinct;

create table public.field_defs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  category_id uuid not null references public.categories(id),
  label text not null,
  kind text not null check (kind in ('text','textarea','number','decimal','dropdown','multiselect','boolean','measurement')),
  options jsonb not null default '[]' check (jsonb_typeof(options) = 'array'),
  archived boolean not null default false,
  unique (category_id, label)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  sku text not null unique check (btrim(sku) <> ''),
  name text not null check (btrim(name) <> ''),
  name_key text not null unique check (btrim(name_key) <> ''),
  category_id uuid references public.categories(id),
  wholesale bigint check (wholesale >= 0),
  retail bigint check (retail >= 0),
  warranty_months integer check (warranty_months >= 0),
  archived boolean not null default false,
  version integer not null default 1 check (version > 0)
);

create table public.field_values (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id uuid not null references public.products(id),
  field_id uuid not null references public.field_defs(id),
  value jsonb not null,
  unique (product_id, field_id)
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id uuid not null references public.products(id),
  object_key text not null unique check (btrim(object_key) <> ''),
  position integer not null check (position >= 0),
  verified_at timestamptz,
  unique (product_id, position)
);

create table public.costs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id uuid not null references public.products(id),
  avg_unit numeric(20,6) check (avg_unit >= 0),
  last_unit numeric(20,6) check (last_unit >= 0),
  quality text not null check (quality in ('known','estimated','unknown')),
  unique (product_id)
);

create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id uuid not null references public.products(id),
  mode text not null,
  qty integer,
  low_limit integer check (low_limit >= 0),
  level text check (level in ('Very Low','Low','Medium','High','Out of Stock')),
  version integer not null default 1 check (version > 0),
  unique (product_id),
  check ((mode = 'counted' and level is null) or (mode = 'manual' and qty is null and low_limit is null))
);

create table public.parties (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (btrim(name) <> ''),
  phone text,
  location text,
  archived boolean not null default false
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  party_id uuid not null references public.parties(id),
  kind text not null check (kind in ('customer','supplier','carrier')),
  unique (party_id, kind)
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  supplier_id uuid not null references public.accounts(id),
  bill_ref text not null,
  bill_date date not null,
  items_total bigint not null check (items_total >= 0),
  status text not null,
  unique (supplier_id, bill_ref, bill_date)
);

create table public.price_history (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id uuid not null references public.products(id),
  kind text not null,
  old_value numeric(20,6) check (old_value >= 0),
  new_value numeric(20,6) check (new_value >= 0),
  actor_id uuid not null references public.profiles(id),
  purchase_id uuid references public.purchases(id)
);

create table public.purchase_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  purchase_id uuid not null references public.purchases(id),
  product_id uuid not null references public.products(id),
  billed_qty integer not null check (billed_qty > 0),
  unit_cost bigint not null check (unit_cost >= 0),
  freight_share bigint not null check (freight_share >= 0)
);

create table public.freight (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  purchase_id uuid not null references public.purchases(id),
  payee_id uuid not null references public.accounts(id),
  amount bigint not null check (amount >= 0)
);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  line_id uuid not null references public.purchase_lines(id),
  qty integer not null check (qty > 0),
  received_at timestamptz not null,
  command_id uuid not null references public.commands(id),
  unique (line_id, command_id)
);

create table public.movements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id uuid not null references public.products(id),
  command_id uuid not null references public.commands(id),
  sequence integer not null check (sequence >= 0),
  kind text not null,
  delta integer,
  new_level text check (new_level in ('Very Low','Low','Medium','High','Out of Stock')),
  reason text not null check (btrim(reason) <> ''),
  source_ref text not null,
  check (num_nonnulls(delta, new_level) = 1),
  unique (command_id, sequence)
);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  number text not null unique,
  customer_id uuid references public.accounts(id),
  channel text not null check (channel in ('retail','wholesale')),
  status text not null,
  sold_at timestamptz not null,
  discount bigint not null check (discount >= 0),
  rounding bigint not null,
  net bigint not null check (net >= 0),
  snapshot jsonb not null,
  revises_id uuid references public.sales(id),
  command_id uuid not null references public.commands(id),
  unique (command_id),
  check (channel <> 'wholesale' or customer_id is not null)
);

create table public.sale_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  sale_id uuid not null references public.sales(id),
  product_id uuid not null references public.products(id),
  item_name text not null,
  qty integer not null check (qty > 0),
  rate bigint not null check (rate >= 0),
  item_discount bigint not null check (item_discount >= 0),
  bill_share bigint not null check (bill_share >= 0),
  net bigint not null check (net >= 0 and net = rate * qty - item_discount - bill_share),
  cost_snapshot numeric(20,6) check (cost_snapshot >= 0),
  quality text not null check (quality in ('known','estimated','unknown')),
  warning_accepted boolean not null default false
);

create table public.returns (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  sale_id uuid references public.sales(id),
  account_id uuid references public.accounts(id),
  reason text not null,
  resolution text not null,
  amount bigint not null check (amount >= 0),
  replacement_id uuid references public.sales(id),
  command_id uuid not null references public.commands(id),
  manual_review boolean not null default false,
  check (sale_id is not null or manual_review),
  unique (command_id)
);

create table public.return_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  return_id uuid not null references public.returns(id),
  sale_line_id uuid references public.sale_lines(id),
  product_id uuid not null references public.products(id),
  qty integer not null check (qty > 0),
  net bigint not null check (net >= 0),
  condition text not null
);

create table public.damage_cases (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id uuid not null references public.products(id),
  return_line_id uuid references public.return_lines(id),
  qty integer not null check (qty > 0),
  reason text not null,
  state text not null,
  supplier_id uuid references public.accounts(id)
);

create table public.damage_actions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  case_id uuid not null references public.damage_cases(id),
  action text not null check (action in ('repair','scrap','send_back')),
  qty integer not null check (qty > 0),
  command_id uuid not null references public.commands(id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  account_id uuid references public.accounts(id),
  sale_id uuid references public.sales(id),
  return_id uuid references public.returns(id),
  direction text not null check (direction in ('in','out')),
  method text not null check (method in ('cash','upi')),
  amount bigint not null check (amount > 0),
  paid_at timestamptz not null,
  command_id uuid not null references public.commands(id),
  check (num_nonnulls(account_id, sale_id, return_id) > 0)
);

create table public.ledger (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  account_id uuid not null references public.accounts(id),
  effective_date date not null,
  kind text not null,
  delta bigint not null check (delta <> 0),
  source_ref text not null,
  command_id uuid not null references public.commands(id),
  reverses_id uuid references public.ledger(id),
  unique (reverses_id),
  unique (account_id, kind, source_ref)
);

create table public.allocations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  credit_id uuid not null references public.ledger(id),
  debt_id uuid not null references public.ledger(id),
  amount bigint not null check (amount > 0),
  command_id uuid not null references public.commands(id),
  unique (credit_id, debt_id),
  check (credit_id <> debt_id)
);

create index on public.devices (actor_id);
create index on public.commands (actor_id);
create index on public.conflicts (actor_id);
create index on public.conflicts (resolved_by);
create index on public.audit_log (actor_id);
create index on public.audit_log (command_id);
create index on public.migration_runs (imported_by);
create index on public.products (category_id);
create index on public.field_values (field_id);
create index on public.price_history (product_id);
create index on public.price_history (actor_id);
create index on public.price_history (purchase_id);
create index on public.purchase_lines (purchase_id);
create index on public.purchase_lines (product_id);
create index on public.freight (purchase_id);
create index on public.freight (payee_id);
create index on public.receipts (command_id);
create index on public.sales (customer_id);
create index on public.sales (revises_id);
create index on public.sale_lines (sale_id);
create index on public.sale_lines (product_id);
create index on public.returns (sale_id);
create index on public.returns (account_id);
create index on public.returns (replacement_id);
create index on public.return_lines (return_id);
create index on public.return_lines (sale_line_id);
create index on public.return_lines (product_id);
create index on public.damage_cases (product_id);
create index on public.damage_cases (return_line_id);
create index on public.damage_cases (supplier_id);
create index on public.damage_actions (case_id);
create index on public.damage_actions (command_id);
create index on public.payments (account_id);
create index on public.payments (sale_id);
create index on public.payments (return_id);
create index on public.payments (command_id);
create index on public.ledger (command_id);
create index on public.allocations (debt_id);
create index on public.allocations (command_id);
create index on public.movements (product_id, created_at);
create index on public.ledger (account_id, effective_date, id);
create index on public.commands (device_id);
create index on public.audit_log (entity, entity_id, created_at);

-- Check the final state so products and their photos can be inserted together.
create function aparts_private.require_photo() returns trigger
language plpgsql set search_path = '' as $$
declare target uuid;
begin
  if tg_table_name = 'products' then target := new.id;
  else target := old.product_id;
  end if;
  perform 1 from public.products where id = target for update;
  if found and not exists (select from public.photos where product_id = target and verified_at is not null) then
    raise check_violation using message = 'A verified photo is required';
  end if;
  return null;
end $$;
create constraint trigger first_photo after insert on public.products
  deferrable initially deferred for each row execute function aparts_private.require_photo();
create constraint trigger last_photo after update or delete on public.photos
  deferrable initially deferred for each row execute function aparts_private.require_photo();

create function aparts_private.prevent_cycle() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(29001);
  if exists (
    with recursive ancestors(id) as (
      select new.parent_id union
      select c.parent_id from public.categories c join ancestors a on c.id = a.id
    ) select from ancestors where id = new.id
  ) then raise check_violation using message = 'Category cycle';
  end if;
  return new;
end $$;
create trigger category_tree after insert or update of parent_id on public.categories
  for each row execute function aparts_private.prevent_cycle();

create function aparts_private.validate_field() returns trigger
language plpgsql set search_path = '' as $$
declare field_kind text;
begin
  select f.kind into field_kind from public.field_defs f
    join public.products p on p.category_id = f.category_id
    where f.id = new.field_id and p.id = new.product_id;
  if not found or jsonb_typeof(new.value) <> (case
    when field_kind in ('number','decimal') then 'number'
    when field_kind = 'boolean' then 'boolean'
    when field_kind = 'multiselect' then 'array'
    when field_kind = 'measurement' then 'object'
    else 'string' end)
  then raise check_violation using message = 'Incompatible product field';
  end if;
  return new;
end $$;
create trigger field_type before insert or update on public.field_values
  for each row execute function aparts_private.validate_field();

-- Serialize competing inserts on the corresponding source record.
create function aparts_private.check_quantity() returns trigger
language plpgsql set search_path = '' as $$
declare remaining bigint;
begin
  if tg_table_name = 'receipts' then
    select billed_qty into remaining from public.purchase_lines where id = new.line_id for update;
    remaining := remaining - (select coalesce(sum(qty),0) from public.receipts where line_id = new.line_id);
  elsif tg_table_name = 'damage_actions' then
    select qty into remaining from public.damage_cases where id = new.case_id for update;
    remaining := remaining - (select coalesce(sum(qty),0) from public.damage_actions where case_id = new.case_id);
  else
    if new.sale_line_id is null and exists (
      select from public.returns where id = new.return_id and sale_id is null and manual_review
    ) then return new; end if;
    select l.qty into remaining from public.sale_lines l join public.returns r on r.sale_id = l.sale_id
      where r.id = new.return_id and l.id = new.sale_line_id and l.product_id = new.product_id for update of l;
    remaining := remaining - (select coalesce(sum(qty),0) from public.return_lines where sale_line_id = new.sale_line_id);
  end if;
  if remaining is null or new.qty > remaining then
    raise check_violation using message = 'Invalid source or excess quantity';
  end if;
  return new;
end $$;

create function aparts_private.validate_allocation() returns trigger
language plpgsql set search_path = '' as $$
declare credit public.ledger; debt public.ledger;
begin
  perform id from public.ledger where id in (new.credit_id,new.debt_id) order by id for update;
  select * into strict credit from public.ledger where id = new.credit_id;
  select * into strict debt from public.ledger where id = new.debt_id;
  if credit.account_id <> debt.account_id or
     new.amount + (select coalesce(sum(amount),0) from public.allocations where credit_id = credit.id) > -credit.delta or
     new.amount + (select coalesce(sum(amount),0) from public.allocations where debt_id = debt.id) > debt.delta
  then raise check_violation using message = 'Invalid settlement allocation';
  end if;
  return new;
end $$;
create trigger settlement before insert on public.allocations
  for each row execute function aparts_private.validate_allocation();

create function aparts_private.validate_account() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'purchases' then
    if exists (select from public.accounts where id = new.supplier_id and kind = 'supplier') then return new; end if;
  elsif tg_table_name = 'freight' then
    if exists (select from public.accounts a join public.purchases p on p.id = new.purchase_id
      where a.id = new.payee_id and (a.kind = 'carrier' or a.id = p.supplier_id)) then return new; end if;
  elsif tg_table_name = 'sales' then
    if new.customer_id is null or exists (
      select from public.accounts a join public.parties p on p.id = a.party_id
      where a.id = new.customer_id and a.kind = 'customer' and
        (new.channel = 'retail' or (btrim(p.phone) <> '' and btrim(p.location) <> ''))
    ) then return new; end if;
  end if;
  raise check_violation using message = 'Invalid account or missing wholesale details';
end $$;

create function aparts_private.reject_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise check_violation using message = 'Posted history is append-only';
end $$;

do $$
declare t text;
begin
  foreach t in array array['receipts','damage_actions','return_lines'] loop
    execute format('create trigger quantity_limit before insert on public.%I for each row execute function aparts_private.check_quantity()', t);
  end loop;
  foreach t in array array['purchases','freight','sales'] loop
    execute format('create trigger account_role before insert or update on public.%I for each row execute function aparts_private.validate_account()', t);
  end loop;
  foreach t in array array['price_history','audit_log','receipts','damage_actions','return_lines','movements','payments','allocations','sale_lines'] loop
    execute format('create trigger immutable before update or delete on public.%I for each row execute function aparts_private.reject_change()', t);
  end loop;
end $$;

-- Read the active role from the protected profile, never user-editable JWT metadata.
create function aparts_private.active_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and active
$$;
revoke execute on all functions in schema aparts_private from public, anon, authenticated;
grant execute on function aparts_private.active_role() to authenticated;

-- Restrict the policy loop to APARTS tables even in an existing project.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','devices','commands','conflicts','audit_log','migration_runs',
    'categories','field_defs','products','field_values','photos','costs','inventory',
    'parties','accounts','purchases','price_history','purchase_lines','freight',
    'receipts','movements','sales','sale_lines','returns','return_lines',
    'damage_cases','damage_actions','payments','ledger','allocations'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy owner_read on public.%I for select to authenticated using ((select aparts_private.active_role()) = ''owner'')', t);
    if t in ('categories','field_defs','products','field_values','photos','inventory') then
      execute format('create policy staff_read on public.%I for select to authenticated using ((select aparts_private.active_role()) = ''admin'')', t);
    end if;
  end loop;
end $$;
create policy own_active_profile on public.profiles for select to authenticated
  using (id = (select auth.uid()) and active);
commit;
