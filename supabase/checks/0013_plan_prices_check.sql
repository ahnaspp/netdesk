-- Read-only preview for 0013_plan_prices.sql. Changes nothing.
-- Run it in the SQL Editor before 0013 to see the plans it will make.
-- The SQL Editor shows only the last result, so select one numbered block
-- at a time and click Run.

-- 1. The plans after 0013: each name with each price its customers pay.
select p.name as plan,
       c.plan_cost as price,
       count(*) as customers,
       case when row_number() over (partition by p.id order by count(*) desc, c.plan_cost) = 1
            then 'Existing plan' else 'New plan' end as becomes
from customers c
join plans p on p.id = c.plan_id
where c.plan_cost is not null
group by p.id, p.name, c.plan_cost
order by p.name, count(*) desc;

-- 2. Totals.
select
  (select count(*) from plans) as plans_now,
  (select count(*) from (select distinct plan_id, plan_cost from customers
                          where plan_id is not null and plan_cost is not null) x)
  + (select count(*) from plans p where not exists
       (select 1 from customers c where c.plan_id = p.id and c.plan_cost is not null)) as plans_after,
  (select count(*) from customers where plan_id is not null) as customers_with_plan,
  (select count(*) from customers where plan_id is null) as customers_without_plan;

-- 3. Customers without a plan (they show no cost until a plan is chosen).
select landline_id, name, phone, plan_cost as old_cost
from customers where plan_id is null order by name;

-- 4. Customers with a plan but no cost: they stay on the plan's usual price.
select c.landline_id, c.name, p.name as plan
from customers c join plans p on p.id = c.plan_id
where c.plan_cost is null order by c.name;

-- 5. Plans that no customer uses: they'll show "Price not set".
select p.name from plans p
where not exists (select 1 from customers c where c.plan_id = p.id and c.plan_cost is not null)
order by p.name;
