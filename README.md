# NetDesk – field staff app (frontend prototype)

Next.js 16 (App Router) + Tailwind CSS 4. Runs on mock data until Supabase is connected.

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
| My tickets: today summary (installations done, complaints closed, site visits done, average time onsite), onsite now, to do sorted by visit date, completed; Go to location and Contact on each card | `/field` |
| Ticket details: visit date, call, directions, mark onsite and finish work (time and location), visit history | `/field/tickets/[id]` |
| Items used (end of day entry, locked after saving) | `/field/tickets/[id]/items` |
| Items pending: completed jobs still missing items | `/field/pending` |
| Profile | `/field/profile` |
| **Office:** tickets list with search, status chips, type and area filters (cards on phone, table on desktop) | `/office` |
| New ticket: find customer by landline ID, phone or name, or add a new one; warns about open tickets; pick type, complaint type and description; assign to area staff by workload | `/office/tickets/new` |
| Ticket details: assign or reassign, close enquiry, cancel, view visits with locations and items used | `/office/tickets/[id]` |
| Customers: search by landline ID, name, phone or address; filter by area and by whether a map location is saved | `/office/customers` |
| Add customer, with an optional map location (tap the map, paste a Google Maps link or coordinates, or use your own position when at the house) | `/office/customers/new` |
| Customer page: edit details and map location, see their tickets, start a new ticket for them, delete (only if they have no tickets) | `/office/customers/[id]` |
| Profile | `/office/profile` |
| **Admin:** tickets list (opens first after sign-in) with search, status chips, and type, area and staff filters; filters stay set after opening a ticket | `/admin` |
| Staff list with search and role filters (cards on phone, table on desktop) | `/admin/staff` |
| Add staff: name, mobile, email, role, area for field staff, generated temporary password, share sign-in details | `/admin/staff/new` |
| Staff page: for field staff, a Tickets tab (onsite now, to do, completed, items not added) and a Details tab; other roles show details only | `/admin/staff/[id]` |
| Ticket details from a staff member's tickets: same actions as office staff (reassign, change visit date, cancel) | `/admin/tickets/[id]` |
| Customers: same as office staff, without the New ticket button | `/admin/customers` |
| Settings: areas, items (count or meters) and complaint types; add, rename, take out of use | `/admin/settings` |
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

Mock data lives in memory, so it resets when the page is fully reloaded. Field and office screens share it within one browser tab: a ticket the office assigns to Arun shows on his list if you go to `/field` through the app (sign out, then sign in as field staff), not by typing the address.

## Customer map locations

A customer's map location is optional. When one is saved, field staff get a working **Go to location** button that opens directions straight to the house; without one the button shows **No location**, because an address alone often leads to the wrong spot.

Maps use [Leaflet](https://leafletjs.com) with OpenStreetMap tiles, which are free and need no API key. Their [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) suits a small team; for heavy use, change `TILE_URL` in `components/LeafletMap.tsx` to a paid tile provider. The map opens at `DEFAULT_MAP_CENTER` in `lib/config.ts`; set it to the middle of your service area.

## Visit date

Office staff pick the visit date when creating a ticket: a chip for today or one of the next few days, or any later date from the calendar. It defaults to today and can be changed from the ticket until someone is onsite. Tickets still waiting after their visit date show **Overdue**.

## Restyling

Colours are CSS variables at the top of `app/globals.css` and are used through Tailwind classes such as `bg-primary`, `text-muted`, `border-line`. Change the hex values there to restyle the whole app.
