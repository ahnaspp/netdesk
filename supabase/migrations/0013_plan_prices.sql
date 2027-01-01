-- NetDesk: each plan has a price. A plan is a name plus a price, so plans with
-- the same name and different prices are separate plans (e.g. FIBRE BASIC
-- NEO-FBB-COMBO at ₹449 and at ₹4,490). A customer's plan cost now comes from
-- their plan. Run once, after 0012_jobs_live_updates.sql.
--
-- What it does to existing data:
-- - Each plan takes the price most of its customers pay (the lower one on a tie).
-- - For every other price its customers pay, a new plan with the same name and
--   that price is added, and those customers move to it.
-- - Installations move with their customer.
-- - Plans that no customer uses get no price; set it in Settings → Plans.
-- - customers.plan_cost is kept as it was, as a backup. The app no longer uses it.

do $$ begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'customers' and column_name = 'plan_cost') then
    raise exception 'Run 0010_customer_plan_email.sql first.';
  end if;
end $$;

-- 1. The price column, and names that repeat with different prices.
alter table plans add column if not exists cost numeric(10, 2);
alter table plans drop constraint if exists plans_cost_check;
alter table plans add constraint plans_cost_check check (cost is null or cost >= 0);

drop index if exists plans_name_key;
create unique index if not exists plans_name_cost_key on plans (lower(trim(name)), coalesce(cost, -1));

create or replace function settings_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare label text;
begin
  new.name := trim(new.name);
  label := case tg_table_name when 'areas' then 'area' when 'plans' then 'plan'
                              when 'items' then 'item' else 'complaint type' end;
  if new.name = '' then raise exception 'Enter the % name.', label; end if;
  if tg_table_name = 'plans' then
    if new.cost < 0 then raise exception 'The price can''t be negative.'; end if;
    if exists (select 1 from plans
               where lower(name) = lower(new.name) and cost is not distinct from new.cost and id <> new.id) then
      raise exception 'This plan already exists at this price.';
    end if;
    return new;
  end if;
  if tg_table_name = 'areas' and exists (select 1 from areas where lower(name) = lower(new.name) and id <> new.id)
     or tg_table_name = 'items' and exists (select 1 from items where lower(name) = lower(new.name) and id <> new.id)
     or tg_table_name = 'issue_types' and exists (select 1 from issue_types where lower(name) = lower(new.name) and id <> new.id)
  then raise exception 'This % already exists.', label; end if;
  return new;
end $$;

-- 2. Split plans by price. Only plans without a price yet are split, so running
--    this file a second time changes nothing.
drop table if exists plan_split;
create temp table plan_split as
with prices as (
  select c.plan_id, c.plan_cost as cost, count(*) as n
  from customers c
  join plans p on p.id = c.plan_id and p.cost is null
  where c.plan_cost is not null
  group by c.plan_id, c.plan_cost
), ranked as (
  select *, row_number() over (partition by plan_id order by n desc, cost) as rk from prices
)
select plan_id as old_id, cost, rk, case when rk = 1 then plan_id end as new_id from ranked;

-- The most common price stays on the existing plan.
update plans p set cost = s.cost from plan_split s where s.old_id = p.id and s.rk = 1;

-- Every other price becomes a new plan with the same name.
update plan_split s set new_id = gen_random_uuid() where s.rk > 1;
insert into plans (id, name, cost, is_active)
select s.new_id, p.name, s.cost, p.is_active
from plan_split s join plans p on p.id = s.old_id
where s.rk > 1;

-- 3. Installations follow their customer, then customers move to their price.
update jobs j set plan_id = s.new_id
from customers c, plan_split s
where j.type = 'installation' and j.customer_id = c.id
  and j.plan_id = s.old_id and c.plan_id = s.old_id and c.plan_cost = s.cost and s.rk > 1;

update customers c set plan_id = s.new_id
from plan_split s
where c.plan_id = s.old_id and c.plan_cost = s.cost and s.rk > 1;

drop table plan_split;
