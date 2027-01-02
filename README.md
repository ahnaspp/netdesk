# NetDesk – field staff app (frontend prototype)

Next.js 16 (App Router) + Tailwind CSS 4. Runs on mock data until Supabase is connected.

## Clients

Each client (for example Bfone) has their own name, logo, BSNL teams and Supabase
project, set in Vercel. See [CLIENTS.md](CLIENTS.md).

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in with any 10-digit mobile number and any password. Under "Demo only", choose whether to open the app as field staff (Arun Kumar), office staff (Rahul Menon) or admin (Priya Nair). With Supabase, the role will come from the user's profile instead.

## Try it on your phone

1. Make sure the phone and computer are on the same Wi-Fi.
2. Run `npm run dev -- -H 0.0.0.0` and open `http://<your-computer-ip>:3000` on the phone.
3. Browsers block location on plain `http://` addresses, so in development the app uses a sample location instead. Real GPS works once the app is on HTTPS (for example on Vercel), or through a tunnel such as `ngrok http 3000`.
4. To get the app-like experience, use **Add to Home screen** (Chrome on Android: menu ⋮; Safari on iPhone: Share button). It then opens full screen with its own icon.

## What's built

| Screen | Path |
|---|---|
| Login (mock) | `/login` |
| **Field staff:** My jobs: Start your day (Start day) first, then today summary, onsite now, to do sorted by visit date, completed; each card tagged Complaint or Installation, with Go to location and Contact | `/field` |
| Job page: visit date, call, directions, mark onsite; save or update the customer's map location; add optical power; Finish work with items used (for both "Job completed" and "Needs another visit"); **Previous jobs** row under Optical power opens the customer's earlier completed jobs (date, complaint type or plan, last visit note, items, optical power, technician) | `/field/tickets/[id]`, `/field/tickets/[id]/history` |
| Profile | `/field/profile` |
| **Office:** Jobs, with Complaints, Installations and Enquiries tabs, search, status chips and area filter. Numbering: CMP-, INS-, ENQ- | `/office` |
| New: choose complaint, installation or enquiry; find or add the customer (landline ID optional); plan required for installations; enquiries get a follow-up date or are closed straight away | `/office/tickets/new` |
| Job page: assign, change visit date, cancel, edit items used after closing. Enquiry page: history, add follow-up, convert to installation, close | `/office/tickets/[id]` |
| Customers: search, filter by area and map location; plan and latest optical power on each customer | `/office/customers` |
| Add customer: landline ID or mobile, area, address, optional plan and map location | `/office/customers/new` |
| Customer page: edit details, plan and map location; add a landline ID later; see their jobs; start a new one | `/office/customers/[id]` |
| Profile | `/office/profile` |
| **Admin:** Jobs, same as office plus a staff filter (no New, no convert) | `/admin` |
| Staff list with today's attendance, add staff, staff page with Jobs, Attendance (calendar, end a day) and Details tabs | `/admin/staff` |
| Customers: same as office staff | `/admin/customers` |
| Settings: areas (exchange location and range), plans, items (count or meters) and complaint types | `/admin/settings` |
| Profile | `/admin/profile` |

Phones get a bottom tab bar; screens 1024px and wider get a left sidebar.

## Project layout

```
app/                 pages (App Router)
  manifest.ts        makes "Add to Home screen" open full screen
  globals.css        Tailwind import + colour tokens (light and dark)
components/          AppShell, PageHeader, TicketCard, BottomSheet, ui.tsx …
lib/
  types.ts           types matching the planned Supabase tables
  data/mock-data.ts  sample data
  data/field.ts      data access for field screens
  data/office.ts     data access for office screens
  data/admin.ts      data access for admin screens
  data/shared.ts     joins and helpers used by both (mock only)
  geo.ts             location capture with clear error messages
  format.ts          labels, dates, landline formatting
  config.ts          app name
public/icons/        home screen icons (placeholders – replace with your logo)
```

## Connecting Supabase later

Only the files in `lib/data/` need to change.

Creating staff, setting passwords and deactivating must run on the server with the Supabase service role key (`supabase.auth.admin.*`), never in the browser. The comments in `lib/data/admin.ts` mark each place. Each function keeps its name and return type; replace the mock body with a Supabase query. Pages and components stay as they are.

Mock data lives in memory, so it resets when the page is fully reloaded. Field and office screens share it within one browser tab: a job the office assigns to Arun shows on his list if you go to `/field` through the app (sign out, then sign in as field staff), not by typing the address.

## Customer map locations

A customer's map location is optional. When one is saved, field staff get a working **Go to location** button that opens directions straight to the house; without one the button shows **No location**, because an address alone often leads to the wrong spot.

Maps use [Leaflet](https://leafletjs.com) with OpenStreetMap tiles, which are free and need no API key. Their [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) suits a small team; for heavy use, change `TILE_URL` in `components/LeafletMap.tsx` to a paid tile provider. The map opens at `DEFAULT_MAP_CENTER` in `lib/config.ts`; set it to the middle of your service area.

## Revisit

When field staff finish a visit with **Needs another visit**, the job's status becomes **Revisit** (items are optional, a note is required). It stays with the same field staff, in their To do list, and doesn't show Overdue. Marking onsite again starts the next visit (the button shows the visit number); finishing it completes the job or makes it a Revisit again. Office staff and admins have a Revisit filter, Revisit jobs count in the Jobs badge, and they can still reassign (it stays Revisit), change the visit date or cancel. Each visit and its note stays on the job.

## Attendance

Attendance uses the words **Start day** and **End day** (not online/offline, which customers use for their connection). Field staff start their day once from My jobs and end it at the end of the day. Both only work within the range of their area's exchange (set per area in Settings, 5 km by default); the phone's location is saved each time. Outside the range they're told "You're outside your area. Move into your area and try again." without the distance; a very rough GPS reading (over 1 km accuracy) asks them to move to an open spot instead. There are no breaks and no second start on the same day. Jobs show only after starting the day, but office staff can assign jobs to anyone (the picker shows Working or Off).

Ending the day is blocked while they are onsite on a job. The admin sees attendance on the staff page, Attendance tab: a month calendar with a dot for each day (worked, absent, day not ended, ended by admin, working now), Sundays in red, and the month's totals. Absent days count from the day the account was added; today isn't absent until it's over. Tap the month name to jump to any month (from the month the account was added). Tapping a day shows its card: where they started, where they marked onsite and finished each job, and where they ended, with times. **View map** shows the day's points in order on one map. The app records these points only; it doesn't track the phone continuously in between.

**Office staff** also start and end their day, once a day, with no location and no range check. Until they start (and after they end) their day, the office screens show Start your day or Day ended instead; Profile stays open so they can sign out. The Jobs list shows a "Day started" bar with End day. The admin sees their attendance on the staff page (Attendance and Details tabs), the same calendar without the map.

If someone forgets to end their day, their next Start your day screen says so and asks them to get the admin to end it. The admin opens their staff page, Attendance tab, taps that day and taps **End day**, then enters the time they really stopped: the date is that day, the time starts at 6:00 PM (later if their last job finished after 6, or now if that's earlier). It can't be before they started, before their last job finished, or in the future. The day card shows "Ended, set by …"; the app also keeps when the admin set it.

The range check runs in the browser in this prototype. With Supabase, do it again in a database function so it can't be skipped.

## Visit date

Office staff pick the visit date when creating a ticket: a chip for today or one of the next few days, or any later date from the calendar. It defaults to today and can be changed from the ticket until someone is onsite. Tickets still waiting after their visit date show **Overdue**.

## Restyling

Colours are CSS variables at the top of `app/globals.css` and are used through Tailwind classes such as `bg-primary`, `text-muted`, `border-line`. Change the hex values there to restyle the whole app.
