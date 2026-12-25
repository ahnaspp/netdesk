-- NetDesk: customer name and address become optional; the mobile number is
-- required. Areas get an exchange code (e.g. MRXARC).
-- Run once, after 0004_office_manages_field_staff.sql.
-- (Imported BSNL customers come with a number and mobile, but no name or
-- address; office staff fill those in later.)

alter table customers alter column name drop not null;
alter table customers alter column address drop not null;
alter table customers drop constraint if exists customers_name_check;
alter table customers drop constraint if exists customers_address_check;

create or replace function customers_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.landline_id := nullif(regexp_replace(coalesce(new.landline_id, ''), '\D', '', 'g'), '');
  new.phone := nullif(right(regexp_replace(coalesce(new.phone, ''), '\D', '', 'g'), 10), '');
  new.name := nullif(regexp_replace(trim(coalesce(new.name, '')), '\s+', ' ', 'g'), '');
  new.address := nullif(trim(coalesce(new.address, '')), '');
  if new.phone is null then raise exception 'Enter the mobile number.'; end if;
  if new.phone !~ '^[0-9]{10}$' then raise exception 'Enter a 10-digit mobile number.'; end if;
  if tg_op = 'UPDATE' and old.landline_id is not null and new.landline_id is distinct from old.landline_id then
    raise exception 'The landline ID can''t be changed.';
  end if;
  if new.landline_id is not null and exists (
    select 1 from customers where landline_id = new.landline_id and id <> new.id
  ) then raise exception 'Another customer already has this landline ID.'; end if;
  if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  return new;
end $$;

-- Areas: BSNL exchange code, e.g. MRXARC. Optional, stored in capitals, unique.
alter table areas add column if not exists exchange_code text;

create or replace function areas_code_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.exchange_code := nullif(upper(regexp_replace(coalesce(new.exchange_code, ''), '\s', '', 'g')), '');
  if new.exchange_code is not null and new.exchange_code !~ '^[A-Z0-9]{2,12}$' then
    raise exception 'Enter the exchange code using letters and numbers only.';
  end if;
  if new.exchange_code is not null and exists (
    select 1 from areas where exchange_code = new.exchange_code and id <> new.id
  ) then raise exception 'Another area already has this exchange code.'; end if;
  return new;
end $$;
drop trigger if exists areas_code_check on areas;
create trigger areas_code_check before insert or update on areas for each row execute function areas_code_check();
create unique index if not exists areas_exchange_code_key on areas (exchange_code);

-- Codes for the starting areas.
update areas set exchange_code = 'MRXARC' where lower(name) = 'areekode' and exchange_code is null;
update areas set exchange_code = 'MRXEDP' where lower(name) = 'edavannappara' and exchange_code is null;
