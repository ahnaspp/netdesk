-- NetDesk: customers get Email, Plan period and Plan cost (all optional).
-- Run once, after 0009_bsnl_fault_orders.sql.

alter table customers
  add column if not exists email text,
  add column if not exists plan_period text,          -- e.g. Monthly, Half yearly, 13 months
  add column if not exists plan_cost numeric(10, 2);  -- ₹, e.g. 599 (BSNL FMC)

create or replace function customers_extra_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.email := nullif(lower(trim(coalesce(new.email, ''))), '');
  if new.email is not null and new.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Check the email address.';
  end if;
  new.plan_period := nullif(trim(coalesce(new.plan_period, '')), '');
  if new.plan_cost is not null and new.plan_cost < 0 then
    raise exception 'Plan cost can''t be negative.';
  end if;
  return new;
end $$;
drop trigger if exists customers_extra_check on customers;
create trigger customers_extra_check before insert or update on customers
  for each row execute function customers_extra_check();
