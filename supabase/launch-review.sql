-- Phase 47. Read-only review of the four SKUs and category from the QA report.
-- No names, photo keys, prices, customer details or automatic cleanup decisions.
with targets(sku) as (
  values ('AP-1005'), ('AP-1006'), ('AP-1007'), ('AP-1008')
), items as (
  select t.sku, p.id, p.archived, i.low_limit, i.mode, i.qty, i.level
  from targets t
  left join public.products p on p.sku=t.sku
  left join public.inventory i on i.product_id=p.id
), categories as (
  select * from public.categories where lower(btrim(name))='tt'
), review as (
  select i.sku as item,
    case when i.id is null then 'Missing'
         when i.archived then 'Archived' else 'Active' end as status,
    case when i.id is null then null
         when i.mode='manual' then coalesce(i.level,'Unknown')
         when i.mode='counted' then coalesce(i.qty::text,'Unknown')
         else 'Check inventory' end as stock,
    i.low_limit as threshold,
    case when i.id is not null then coalesce(nullif(concat_ws(', ',
      case when exists(select from public.sale_lines where product_id=i.id) then 'Sale' end,
      case when exists(select from public.purchase_lines where product_id=i.id) then 'Purchase' end,
      case when exists(select from public.return_lines where product_id=i.id) then 'Return' end,
      case when exists(select from public.damage_cases where product_id=i.id) then 'Damage' end,
      case when exists(select from public.movements where product_id=i.id and kind<>'opening') then 'Stock change' end
    ),''),'No links found') end as history
  from items i
  union all
  select 'Category tt',
    case when count(*)=0 then 'Missing' when count(*)>1 then 'Multiple'
         when bool_and(c.archived) then 'Archived' else 'Active' end,
    null, null,
    case when count(*)>0 then concat_ws(', ',
      'Products ' || (select count(*) from public.products where category_id in (select id from categories)),
      'Subcategories ' || (select count(*) from public.categories where parent_id in (select id from categories)),
      'Fields ' || (select count(*) from public.field_defs where category_id in (select id from categories)))
    end
  from categories c
)
select * from review order by item;
