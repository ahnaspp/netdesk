-- NetDesk: a customer's area becomes optional (customers without an exchange
-- in the BSNL data have none), and office staff can enter optical power when
-- adding or editing a customer. Run once, after 0005_mobile_required_exchange_code.sql.

alter table customers alter column area_id drop not null;

-- Optical power entered on the customer form: always negative dBm, one decimal.
-- The reading time is set whenever the value changes.
create or replace function customers_power_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.optical_power is not null then
    if new.optical_power = 0 then raise exception 'Enter the optical power, e.g. 18.5.'; end if;
    new.optical_power := round(-abs(new.optical_power), 1);
    if new.optical_power < -50 then raise exception 'Check the optical power. It looks too low.'; end if;
  end if;
  if new.optical_power is null then
    new.optical_power_at := null;
  elsif tg_op = 'INSERT' then
    new.optical_power_at := coalesce(new.optical_power_at, now());
  elsif new.optical_power is distinct from old.optical_power then
    new.optical_power_at := now();
  end if;
  return new;
end $$;
drop trigger if exists customers_power_check on customers;
create trigger customers_power_check before insert or update on customers
  for each row execute function customers_power_check();
