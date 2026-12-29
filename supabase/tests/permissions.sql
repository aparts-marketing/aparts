-- Run on an isolated local database after the migration.
begin;
insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002'),
 ('00000000-0000-4000-8000-000000000003');
insert into public.profiles(id, role, active, display_name) values
 ('00000000-0000-4000-8000-000000000001','owner',true,'Test Owner'),
 ('00000000-0000-4000-8000-000000000002','admin',true,'Test Staff'),
 ('00000000-0000-4000-8000-000000000003','owner',false,'Inactive');

do $$
declare
  actor uuid := '00000000-0000-4000-8000-000000000001';
  device uuid; cmd uuid := gen_random_uuid(); product uuid; category uuid;
  party uuid; supplier uuid; carrier uuid; purchase uuid; line uuid;
  debt uuid; credit uuid; other_credit uuid;
begin
  insert into devices(actor_id,label) values(actor,'Phone') returning id into device;
  insert into commands(id,actor_id,device_id,operation,payload_fingerprint,device_time,result)
    values(cmd,actor,device,'demo','test',now(),'{}');
  insert into categories(name) values('Demo') returning id into category;
  begin
    update categories set parent_id = id where id = category;
    raise exception 'Cycle allowed';
  exception when check_violation then null; end;
  insert into products(sku,name,name_key,category_id) values('TEST','Test','test',category) returning id into product;
  insert into photos(product_id,object_key,position,verified_at) values(product,'test/example',0,now());
  set constraints all immediate;
  begin
    delete from photos where product_id = product;
    raise exception 'Last photo removed';
  exception when check_violation then null; end;
  insert into costs(product_id,quality) values(product,'unknown');
  insert into parties(name) values('Transport') returning id into party;
  insert into accounts(party_id,kind) values(party,'supplier') returning id into supplier;
  insert into accounts(party_id,kind) values(party,'carrier') returning id into carrier;
  insert into purchases(supplier_id,bill_ref,bill_date,items_total,status)
    values(supplier,'Test',current_date,65000,'posted') returning id into purchase;
  insert into purchase_lines(purchase_id,product_id,billed_qty,unit_cost,freight_share)
    values(purchase,product,10,6500,0) returning id into line;
  begin
    insert into receipts(line_id,qty,received_at,command_id) values(line,11,now(),cmd);
    raise exception 'Over-receipt allowed';
  exception when check_violation then null; end;
  insert into ledger(account_id,effective_date,kind,delta,source_ref,command_id)
    values(supplier,current_date,'bill',65000,'p',cmd) returning id into debt;
  insert into ledger(account_id,effective_date,kind,delta,source_ref,command_id)
    values(supplier,current_date,'paid',-10000,'s',cmd) returning id into credit;
  insert into ledger(account_id,effective_date,kind,delta,source_ref,command_id)
    values(carrier,current_date,'paid',-5000,'c',cmd) returning id into other_credit;
  begin
    insert into allocations(credit_id,debt_id,amount,command_id) values(other_credit,debt,5000,cmd);
    raise exception 'Mixed accounts allowed';
  exception when check_violation then null; end;
  begin
    insert into allocations(credit_id,debt_id,amount,command_id) values(credit,debt,10001,cmd);
    raise exception 'Excess allocation allowed';
  exception when check_violation then null; end;
  insert into allocations(credit_id,debt_id,amount,command_id) values(credit,debt,10000,cmd);
end $$;

set local role anon;
do $$ begin
  perform * from public.products;
  raise exception 'Anonymous access';
exception when insufficient_privilege then null; end $$;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
do $$ begin
  if (select count(*) from public.costs) <> 1 or (select count(*) from public.ledger) <> 3
    then raise exception 'Owner cannot read finances'; end if;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$ begin
  if (select count(*) from public.products) <> 1 or (select count(*) from public.profiles) <> 1
    or exists(select from public.costs) or exists(select from public.ledger) or exists(select from public.purchases)
    then raise exception 'Incorrect staff visibility'; end if;
  begin
    update public.profiles set role = 'owner';
    raise exception 'Staff changed role';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
do $$ begin
  if exists(select from public.products) or exists(select from public.profiles) or exists(select from public.costs)
    then raise exception 'Inactive account has access'; end if;
end $$;
rollback;
