-- NetDesk: customer and enquirer names are kept in capital letters, and plan
-- periods use the standard names (Monthly, Quarterly, Half yearly, Annually;
-- anything else is kept as typed). Run once, after 0010_customer_plan_email.sql.

create or replace function customers_extra_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.name := nullif(upper(trim(regexp_replace(coalesce(new.name, ''), '\s+', ' ', 'g'))), '');
  new.email := nullif(lower(trim(coalesce(new.email, ''))), '');
  if new.email is not null and new.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Check the email address.';
  end if;
  new.plan_period := nullif(trim(regexp_replace(coalesce(new.plan_period, ''), '\s+', ' ', 'g')), '');
  new.plan_period := case upper(new.plan_period)
    when 'MONTHLY' then 'Monthly'
    when 'QUARTERLY' then 'Quarterly'
    when 'HALF YEARLY' then 'Half yearly'
    when 'HALFYEARLY' then 'Half yearly'
    when 'ANNUALLY' then 'Annually'
    when 'YEARLY' then 'Annually'
    else new.plan_period
  end;
  if new.plan_cost is not null and new.plan_cost < 0 then
    raise exception 'Plan cost can''t be negative.';
  end if;
  return new;
end $$;

-- Enquirers ("New person" enquiries) before they become customers.
create or replace function jobs_prospect_name_caps() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.prospect_name := nullif(upper(trim(regexp_replace(coalesce(new.prospect_name, ''), '\s+', ' ', 'g'))), '');
  return new;
end $$;
drop trigger if exists jobs_prospect_name_caps on jobs;
create trigger jobs_prospect_name_caps before insert or update of prospect_name on jobs
  for each row execute function jobs_prospect_name_caps();

-- Names already saved.
update customers set name = upper(name) where name is distinct from upper(name);
update customers set plan_period = plan_period where plan_period is not null;
update jobs set prospect_name = upper(prospect_name) where prospect_name is distinct from upper(prospect_name);
