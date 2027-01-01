# NetDesk database (Supabase)

| File | What it is | Run |
|---|---|---|
| `migrations/0001_init.sql` | Tables, security rules and functions | Once, first |
| `migrations/0002_grants.sql` | Lets the app use the tables (newer Supabase projects need this) | Once, after 0001 |
| `migrations/0003_enquiry_prospects.sql` | Enquiries from people who aren't customers yet | Once, after 0002 |
| `migrations/0004_office_manages_field_staff.sql` | Office staff can deactivate and reactivate field staff | Once, after 0003 |
| `migrations/0005_mobile_required_exchange_code.sql` | Customer name and address optional, mobile required; area exchange code | Once, after 0004 |
| `migrations/0006_customer_area_optional.sql` | Customer area optional; optical power on the customer form | Once, after 0005 |
| `migrations/0007_bsnl_orders.sql` | Jobs from the BSNL portal (Refresh from BSNL) | Once, after 0006 |
| `migrations/0008_provision_admin_devices.sql` | Provision tab, more BSNL order details; admins on several devices | Once, after 0007 |
| `migrations/0009_bsnl_fault_orders.sql` | BSNL fault orders as complaints | Once, after 0008 |
| `migrations/0010_customer_plan_email.sql` | Customer email, plan period and plan cost | Once, after 0009 |
| `migrations/0011_names_in_capitals.sql` | Customer and enquirer names in capitals; standard plan periods | Once, after 0010 |
| `migrations/0012_jobs_live_updates.sql` | Job screens update by themselves (live updates and a 5-minute check) | Once, after 0011 |
| `migrations/0013_plan_prices.sql` | Plans get a price; plans with one name and several prices become separate plans. Preview first with `checks/0013_plan_prices_check.sql` | Once, after 0012 |
| `seed.sql` | Areas (with exchange locations), plans, items, complaint types | Once, second |
| `first-admin.sql` | Links the first admin's sign-in to a staff record | Once, third (after editing) |

One-off data imports (like the BSNL customer list) are separate SQL files kept **outside** this repository, because they contain customer details. Run them in the SQL Editor after the migrations they need.

Later changes to the database will come as new files, `migrations/0002_….sql` and so on. Run them in order. Never re-run a file that has already been run.

## One-time setup

1. **Create the project.** On supabase.com, click **New project**.
   - Region: **South Asia (Mumbai)**.
   - Save the database password somewhere safe.
2. **Run the schema.** Go to **SQL Editor** → **New query**, paste all of `migrations/0001_init.sql`, and click **Run**. It should say "Success. No rows returned". Do the same with `migrations/0002_grants.sql`.
3. **Run the settings.** In a new query, paste `seed.sql` and click **Run**.
4. **Turn off public sign-ups**, so only admins can create accounts. Go to **Authentication** → **Sign In / Providers**:
   - Under **Email**, turn off **Allow new users to sign up**.
   - Also turn off **Confirm email**.
5. **Create the first admin's sign-in.** Go to **Authentication** → **Users** → **Add user** → **Create new user**.
   - Email: `<their mobile>@netdesk.app`, for example `9847000001@netdesk.app`.
   - Password: at least 8 characters.
   - Tick **Auto Confirm User**.
6. **Make them an admin.** Open `first-admin.sql`, put in the same mobile number (twice) and their name, then run it in the SQL Editor.

## Connect the app

1. In Supabase, open **Project Settings** → **API Keys** (or **API**). Copy:
   - the **Project URL** (on the Data API or General page, e.g. `https://abcd.supabase.co`)
   - the **Publishable key** (`sb_publishable_…`), or the legacy **anon** key
   - the **Secret key** (`sb_secret_…`), or the legacy **service_role** key. Keep this one private.
2. On your laptop, copy `.env.local.example` to `.env.local` in the project folder and fill in the three values. `.env.local` is never committed.
3. Restart `npm run dev`.
4. **Vercel:** go to the project → **Settings** → **Environment Variables**, add the same three, then **Redeploy**.

Without `.env.local`, the app runs on the built-in sample data, as before.

With `.env.local` set, **everything** uses Supabase: sign-in, staff, settings, customers, jobs and enquiries, field staff visits, and attendance.

## How it works

- Staff sign in with their **mobile number and password**. The app turns the mobile number into a hidden email (`9847000001@netdesk.app`), so no SMS service is needed.
- **Reading data:** row level security decides what each role can see.
  - **Office staff and admins** see all customers and jobs.
  - **Field staff** see only their own jobs, the customers on them, and those customers' completed history.
  - **Attendance:** each person sees their own; admins see everyone's.
- **Changing jobs, visits and attendance:** this only goes through the database functions (`start_day`, `start_work`, `finish_work`, `create_job`, `assign_job` and so on). They check every rule: area range, one start a day, no ending the day while onsite, items or "No items used", and the rest. The app can't skip these checks.
- **Settings and customers** are written directly, with triggers checking the rules, such as a unique landline ID and that a landline ID can't be changed.
- **One device per user.** After signing in, the app calls `claim_session()`, which makes that device the only signed-in one. An older device's requests return no data and can't change anything, and its app signs out with "You signed in on another device." Deactivated staff are cut off the same way.
- **"Today"** is always India time.
- **Creating staff and changing passwords** happens on the server with the secret **service role key**. That key must never be in the browser, in the repository, or pasted anywhere public.
