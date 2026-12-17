-- NetDesk starting settings. Run once, after migrations/0001_init.sql.
-- Admins can change all of these later in Settings.

insert into areas (name, exchange_lat, exchange_lng, range_km) values
  ('Areekode', 11.2320443, 76.0536826, 5),
  ('Edavannappara', 11.2453278, 75.9677315, 5),
  ('Kondotty', 11.1521671, 75.9586663, 5);

insert into plans (name) values
  ('Basic 50 Mbps'),
  ('Home 100 Mbps'),
  ('Super 200 Mbps'),
  ('Business 300 Mbps');

insert into items (name, unit) values
  ('ONT', 'nos'),
  ('White box', 'nos'),
  ('Black box', 'nos'),
  ('Cable', 'm');

insert into issue_types (name) values
  ('ONT complaint'),
  ('Replacement'),
  ('No signal'),
  ('Slow speed');
