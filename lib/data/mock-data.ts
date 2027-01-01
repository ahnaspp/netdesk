import type {
  Area,
  Attendance,
  Customer,
  EnquiryNote,
  IssueType,
  Item,
  Plan,
  Staff,
  Ticket,
  TicketItem,
  WorkLog,
} from "@/lib/types";

// Sample data used until Supabase is connected. Dates are relative to "now"
// so the screens always look current.

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
/** A time on a given day: dayOffset 0 is today, -1 yesterday. */
const atHour = (dayOffset: number, h: number, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};

/** A date `offset` days from today (negative = in the past), as YYYY-MM-DD. */
const dayFromToday = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Exchange locations from Google Maps listings; confirm on site.
export const areas: Area[] = [
  { id: "area-1", name: "Areekode", exchangeCode: "MRXARC", exchange: { lat: 11.2320443, lng: 76.0536826 }, rangeKm: 5 },
  { id: "area-2", name: "Edavannappara", exchangeCode: "MRXEDP", exchange: { lat: 11.2453278, lng: 75.9677315 }, rangeKm: 5 },
  { id: "area-3", name: "Kondotty", exchangeCode: null, exchange: { lat: 11.1521671, lng: 75.9586663 }, rangeKm: 5 },
];

/** How many days of attendance history the sample data has. */
const HISTORY_DAYS = 45;

export const staff: Staff[] = [
  {
    id: "staff-admin",
    fullName: "Priya Nair",
    phone: "9800000001",
    email: "admin@example.com",
    role: "admin",
    areaId: null,
    isActive: true,
    createdAt: atHour(-HISTORY_DAYS, 9),
  },
  {
    id: "staff-office-1",
    fullName: "Rahul Menon",
    phone: "9800000002",
    email: "rahul@example.com",
    role: "office_staff",
    areaId: null,
    isActive: true,
    createdAt: atHour(-HISTORY_DAYS, 9),
  },
  {
    id: "staff-field-1",
    fullName: "Arun Kumar",
    phone: "9800000003",
    email: "arun@example.com",
    role: "field_staff",
    areaId: "area-1",
    isActive: true,
    createdAt: atHour(-HISTORY_DAYS, 9),
  },
  {
    id: "staff-field-2",
    fullName: "Vishnu Das",
    phone: "9800000004",
    email: "vishnu@example.com",
    role: "field_staff",
    areaId: "area-1",
    isActive: true,
    createdAt: atHour(-HISTORY_DAYS, 9),
  },
  {
    id: "staff-field-3",
    fullName: "Deepa Raj",
    phone: "9800000005",
    email: "deepa@example.com",
    role: "field_staff",
    areaId: "area-2",
    isActive: true,
    createdAt: atHour(-HISTORY_DAYS, 9),
  },
  {
    id: "staff-field-4",
    fullName: "Joseph Thomas",
    phone: "9800000006",
    email: "joseph@example.com",
    role: "field_staff",
    areaId: "area-3",
    isActive: true,
    createdAt: atHour(-HISTORY_DAYS, 9),
  },
];

/** Sample signed-in users while the app runs on mock data. */
export const DEMO_USERS = {
  field: "staff-field-1",
  office: "staff-office-1",
  admin: "staff-admin",
} as const;

export const plans: Plan[] = [
  { id: "plan-50", name: "Basic 50 Mbps", cost: 449, isActive: true },
  { id: "plan-100", name: "Home 100 Mbps", cost: 599, isActive: true },
  { id: "plan-100-13", name: "Home 100 Mbps", cost: 5990, isActive: true },
  { id: "plan-200", name: "Super 200 Mbps", cost: 799, isActive: true },
  { id: "plan-300", name: "Business 300 Mbps", cost: 1299, isActive: true },
];

const customer = (c: Partial<Customer> & Pick<Customer, "id" | "name" | "address" | "areaId">): Customer => ({
  landlineId: null,
  phone: "",
  location: null,
  planId: null,
  planPeriod: null,
  email: null,
  opticalPower: null,
  opticalPowerAt: null,
  ...c,
});

// Sample customers around Areekode, Edavannappara and Kondotty (Malappuram).
// Names, numbers and addresses are made up; map points are approximate.
export const customers: Customer[] = [
  customer({
    id: "c-1",
    landlineId: "04832852140",
    name: "Rajeevan P",
    phone: "9847012345",
    address: "Sreenilayam, near Govt. Higher Secondary School",
    areaId: "area-1",
    location: { lat: 11.23741, lng: 76.05318 },
    planId: "plan-100",
    opticalPower: -19.2,
    opticalPowerAt: atHour(-1, 10, 45),
  }),
  customer({
    id: "c-2",
    landlineId: "04832851377",
    name: "Al Noor Traders",
    phone: "9847023456",
    address: "Shop 4, Bus Stand Complex",
    areaId: "area-1",
    location: { lat: 11.23512, lng: 76.05087 },
    planId: "plan-300",
    opticalPower: -20.1,
    opticalPowerAt: hoursAgo(24 * 40),
  }),
  customer({
    id: "c-3",
    landlineId: "04832853921",
    name: "Fathima Nasrin",
    phone: "9847034567",
    address: "Rose Villa, Hospital Road",
    areaId: "area-1",
    location: { lat: 11.23288, lng: 76.04869 },
    planId: "plan-100",
    opticalPower: -21.4,
    opticalPowerAt: atHour(-2, 15, 10),
  }),
  customer({
    id: "c-4",
    landlineId: "04832856608",
    name: "Muhammed Ashraf",
    address: "Kunnummal House, near Juma Masjid",
    areaId: "area-1",
    location: { lat: 11.23963, lng: 76.04732 },
    planId: "plan-50",
    opticalPower: -17.8,
    opticalPowerAt: atHour(-1, 12, 50),
  }),
  customer({
    id: "c-5",
    landlineId: "04832850315",
    name: "Al Shifa Clinic",
    phone: "9847056789",
    address: "Clinic Road, near Areekode Junction",
    areaId: "area-1",
    planId: "plan-300",
  }),
  customer({
    id: "c-6",
    landlineId: "04832746201",
    name: "Sajitha K",
    phone: "9847067890",
    address: "Thottathil House, near Edavannappara Junction",
    areaId: "area-2",
    location: { lat: 11.21684, lng: 75.98912 },
    planId: "plan-50",
  }),
  customer({
    id: "c-7",
    landlineId: "04832746842",
    name: "Malabar Bakery",
    phone: "9847078901",
    address: "Main Road, opposite bus stop",
    areaId: "area-2",
    planId: "plan-300",
  }),
  customer({
    id: "c-8",
    landlineId: "04832712710",
    name: "Abdul Rasheed",
    phone: "9847089012",
    address: "Pulikkal House, Airport Road",
    areaId: "area-3",
    location: { lat: 11.14583, lng: 75.95871 },
    planId: "plan-100",
    opticalPower: -22.6,
    opticalPowerAt: hoursAgo(24 * 75),
  }),
  customer({
    id: "c-9",
    landlineId: "04832712785",
    name: "Green Valley Apartments",
    phone: "9847090123",
    address: "Block B, Green Valley Apartments",
    areaId: "area-3",
    planId: "plan-200",
  }),
  customer({
    id: "c-10",
    landlineId: "04832713356",
    name: "Shameer M",
    phone: "9847101234",
    address: "Panakkal House, Market Road",
    areaId: "area-3",
    location: { lat: 11.14862, lng: 75.96344 },
    planId: "plan-100",
  }),
  // New customers: no landline ID until their connection is set up.
  customer({
    id: "c-11",
    name: "Haseena V",
    phone: "9847112233",
    address: "Puthanpura House, Hospital Road",
    areaId: "area-1",
    location: { lat: 11.23394, lng: 76.04722 },
    planId: "plan-100",
  }),
  customer({
    id: "c-12",
    name: "Nisha P",
    phone: "9847223344",
    address: "Near Kondotty Bus Stand",
    areaId: "area-3",
  }),
];

export const items: Item[] = [
  { id: "item-ont", name: "ONT", unit: "nos", isActive: true },
  { id: "item-white-box", name: "White box", unit: "nos", isActive: true },
  { id: "item-black-box", name: "Black box", unit: "nos", isActive: true },
  { id: "item-cable", name: "Cable", unit: "m", isActive: true },
];

export const issueTypes: IssueType[] = [
  { id: "issue-ont", name: "ONT complaint", isActive: true },
  { id: "issue-replacement", name: "Replacement", isActive: true },
  { id: "issue-no-signal", name: "No signal", isActive: true },
  { id: "issue-slow", name: "Slow speed", isActive: true },
];

const ticket = (
  t: Partial<Ticket> & Pick<Ticket, "id" | "ticketNo" | "type" | "status" | "customerId" | "description" | "createdAt">,
): Ticket => ({
  issueTypeId: null,
  planId: null,
  createdBy: "staff-office-1",
  assignedTo: null,
  visitDate: null,
  closedAt: null,
  opticalPower: null,
  itemsEditedBy: null,
  itemsEditedAt: null,
  followUpDate: null,
  convertedTo: null,
  convertedFrom: null,
  ...t,
});

export const tickets: Ticket[] = [
  // Complaints
  ticket({
    id: "t-1041",
    ticketNo: "CMP-1006",
    type: "complaint",
    status: "assigned",
    customerId: "c-2",
    issueTypeId: "issue-ont",
    description: "ONT power light blinking red since morning. Shop billing system is offline.",
    assignedTo: "staff-field-1",
    visitDate: dayFromToday(0),
    createdAt: hoursAgo(5),
  }),
  ticket({
    id: "t-1044",
    ticketNo: "CMP-1007",
    type: "complaint",
    status: "revisit",
    customerId: "c-5",
    issueTypeId: "issue-slow",
    description: "Speed drops in the evening. Customer says it started after last week's rain.",
    assignedTo: "staff-field-1",
    visitDate: dayFromToday(-1),
    createdAt: hoursAgo(26),
  }),
  ticket({
    id: "t-1045",
    ticketNo: "CMP-1008",
    type: "complaint",
    status: "open",
    customerId: "c-8",
    issueTypeId: "issue-no-signal",
    description: "No internet since last night. All lights on the ONT are off.",
    visitDate: dayFromToday(0),
    createdAt: hoursAgo(0.4),
  }),
  ticket({
    id: "t-1035",
    ticketNo: "CMP-1004",
    type: "complaint",
    status: "completed",
    customerId: "c-1",
    issueTypeId: "issue-replacement",
    description: "ONT damaged by lightning. Replace unit.",
    assignedTo: "staff-field-1",
    visitDate: dayFromToday(-1),
    createdAt: atHour(-1, 8, 20),
    closedAt: atHour(-1, 11, 0),
    opticalPower: -19.2,
  }),
  ticket({
    id: "t-1029",
    ticketNo: "CMP-1003",
    type: "complaint",
    status: "completed",
    customerId: "c-3",
    issueTypeId: "issue-no-signal",
    description: "No signal. Drop cable cut near the gate.",
    assignedTo: "staff-field-1",
    visitDate: dayFromToday(-2),
    createdAt: atHour(-3, 17, 0),
    closedAt: atHour(-2, 15, 30),
    opticalPower: -21.4,
  }),
  // Installations
  ticket({
    id: "t-1043",
    ticketNo: "INS-1004",
    type: "installation",
    status: "assigned",
    customerId: "c-11",
    planId: "plan-100",
    description: "Customer prefers the router in the first-floor hall.",
    assignedTo: "staff-field-1",
    visitDate: dayFromToday(1),
    createdAt: hoursAgo(3),
    convertedFrom: "t-1039",
  }),
  ticket({
    id: "t-1042",
    ticketNo: "INS-1005",
    type: "installation",
    status: "in_progress",
    customerId: "c-7",
    planId: "plan-300",
    description: "New connection for the bakery counter.",
    assignedTo: "staff-field-3",
    visitDate: dayFromToday(0),
    createdAt: hoursAgo(4),
  }),
  ticket({
    id: "t-1037",
    ticketNo: "INS-1003",
    type: "installation",
    status: "completed",
    customerId: "c-4",
    planId: "plan-50",
    description: "New connection.",
    assignedTo: "staff-field-1",
    visitDate: dayFromToday(-1),
    createdAt: atHour(-2, 16, 0),
    closedAt: atHour(-1, 13, 5),
    opticalPower: -17.8,
  }),
  // Older, closed jobs: customer history for Al Noor Traders and Rajeevan P.
  ticket({
    id: "t-1001",
    ticketNo: "INS-1001",
    type: "installation",
    status: "completed",
    customerId: "c-2",
    planId: "plan-100",
    description: "New connection for the shop.",
    assignedTo: "staff-field-2",
    visitDate: dayFromToday(-236),
    createdAt: atHour(-238, 11, 0),
    closedAt: atHour(-236, 15, 40),
    opticalPower: -18.1,
  }),
  ticket({
    id: "t-1002",
    ticketNo: "INS-1002",
    type: "installation",
    status: "completed",
    customerId: "c-1",
    planId: "plan-50",
    description: "New connection.",
    assignedTo: "staff-field-1",
    visitDate: dayFromToday(-198),
    createdAt: atHour(-200, 10, 0),
    closedAt: atHour(-198, 12, 30),
    opticalPower: -19.0,
  }),
  ticket({
    id: "t-1010",
    ticketNo: "CMP-1001",
    type: "complaint",
    status: "completed",
    customerId: "c-2",
    issueTypeId: "issue-slow",
    description: "Speed very low during the day.",
    assignedTo: "staff-field-1",
    visitDate: dayFromToday(-121),
    createdAt: atHour(-122, 16, 10),
    closedAt: atHour(-121, 11, 20),
    opticalPower: -26.8,
  }),
  ticket({
    id: "t-1011",
    ticketNo: "CMP-1002",
    type: "complaint",
    status: "completed",
    customerId: "c-2",
    issueTypeId: "issue-no-signal",
    description: "No internet. Drop cable damaged by road work.",
    assignedTo: "staff-field-1",
    visitDate: dayFromToday(-40),
    createdAt: atHour(-40, 9, 15),
    closedAt: atHour(-40, 12, 10),
    opticalPower: -19.6,
  }),
  // Enquiries
  ticket({
    id: "t-1039",
    ticketNo: "ENQ-1001",
    type: "enquiry",
    status: "completed",
    customerId: "c-11",
    description: "Wants a new connection for her home.",
    createdAt: hoursAgo(50),
    closedAt: hoursAgo(3),
    convertedTo: "t-1043",
  }),
  ticket({
    id: "t-1040",
    ticketNo: "ENQ-1002",
    type: "enquiry",
    status: "completed",
    customerId: "c-6",
    description: "Asked about upgrading to the 200 Mbps plan.",
    createdAt: hoursAgo(6),
    closedAt: hoursAgo(6),
  }),
  ticket({
    id: "t-1046",
    ticketNo: "ENQ-1003",
    type: "enquiry",
    status: "open",
    customerId: "c-12",
    description: "New connection. Wants to know plans and installation charges.",
    createdAt: hoursAgo(28),
    followUpDate: dayFromToday(0),
  }),
  ticket({
    id: "t-1047",
    ticketNo: "ENQ-1004",
    type: "enquiry",
    status: "open",
    customerId: "c-10",
    description: "Wants a second connection for his shop.",
    createdAt: hoursAgo(5),
    followUpDate: dayFromToday(3),
  }),
  ticket({
    id: "t-1048",
    ticketNo: "ENQ-1005",
    type: "enquiry",
    status: "open",
    customerId: "c-1",
    description: "Moving house next month. Asked about shifting the connection.",
    createdAt: hoursAgo(75),
    followUpDate: dayFromToday(-1),
  }),
];

export const enquiryNotes: EnquiryNote[] = [
  { id: "en-1", ticketId: "t-1039", kind: "created", note: "Wants a new connection for her home.", nextDate: null, by: "staff-office-1", at: hoursAgo(50) },
  { id: "en-2", ticketId: "t-1039", kind: "follow_up", note: "Called back. Confirmed Home 100 Mbps.", nextDate: dayFromToday(0), by: "staff-office-1", at: hoursAgo(26) },
  { id: "en-3", ticketId: "t-1039", kind: "converted", note: "Converted to INS-1004.", nextDate: null, by: "staff-office-1", at: hoursAgo(3) },
  { id: "en-4", ticketId: "t-1040", kind: "created", note: "Asked about upgrading to the 200 Mbps plan.", nextDate: null, by: "staff-office-1", at: hoursAgo(6) },
  { id: "en-5", ticketId: "t-1040", kind: "closed", note: "Shared plan details on the call.", nextDate: null, by: "staff-office-1", at: hoursAgo(6) },
  { id: "en-6", ticketId: "t-1046", kind: "created", note: "New connection. Wants to know plans and installation charges.", nextDate: null, by: "staff-office-1", at: hoursAgo(28) },
  { id: "en-7", ticketId: "t-1046", kind: "follow_up", note: "Sent plan list on WhatsApp. Will decide by today.", nextDate: dayFromToday(0), by: "staff-office-1", at: hoursAgo(26) },
  { id: "en-8", ticketId: "t-1047", kind: "created", note: "Wants a second connection for his shop.", nextDate: null, by: "staff-office-1", at: hoursAgo(5) },
  { id: "en-9", ticketId: "t-1048", kind: "created", note: "Moving house next month. Asked about shifting the connection.", nextDate: null, by: "staff-office-1", at: hoursAgo(75) },
];

const point = (lat: number, lng: number): { lat: number; lng: number; accuracy: number } => ({
  lat,
  lng,
  accuracy: 12,
});

export const workLogs: WorkLog[] = [
  {
    id: "wl-h1",
    ticketId: "t-1001",
    staffId: "staff-field-2",
    startTime: atHour(-236, 13, 30),
    start: point(11.23515, 76.05084),
    endTime: atHour(-236, 15, 40),
    end: point(11.23511, 76.0509),
    outcome: "completed",
    note: "ONT fixed near the billing counter.",
  },
  {
    id: "wl-h2",
    ticketId: "t-1002",
    staffId: "staff-field-1",
    startTime: atHour(-198, 10, 45),
    start: point(11.23744, 76.05322),
    endTime: atHour(-198, 12, 30),
    end: point(11.23739, 76.05315),
    outcome: "completed",
    note: null,
  },
  {
    id: "wl-h3",
    ticketId: "t-1010",
    staffId: "staff-field-1",
    startTime: atHour(-121, 10, 30),
    start: point(11.23515, 76.05084),
    endTime: atHour(-121, 11, 20),
    end: point(11.23511, 76.0509),
    outcome: "completed",
    note: "Dirty connector at the white box. Cleaned and re-spliced, signal back to normal.",
  },
  {
    id: "wl-h4",
    ticketId: "t-1011",
    staffId: "staff-field-1",
    startTime: atHour(-40, 10, 40),
    start: point(11.23515, 76.05084),
    endTime: atHour(-40, 12, 10),
    end: point(11.23511, 76.0509),
    outcome: "completed",
    note: "Replaced 25 m of drop cable along the road side.",
  },
  {
    // First visit to CMP-1007: nobody home, so it's a revisit.
    id: "wl-6",
    ticketId: "t-1044",
    staffId: "staff-field-1",
    startTime: atHour(-1, 14, 20),
    start: point(11.23574, 76.05118),
    endTime: atHour(-1, 14, 35),
    end: point(11.23571, 76.05121),
    outcome: "revisit",
    note: "Customer not available.",
  },
  {
    id: "wl-2",
    ticketId: "t-1037",
    staffId: "staff-field-1",
    startTime: atHour(-1, 11, 40),
    start: point(11.23966, 76.04729),
    endTime: atHour(-1, 13, 5),
    end: point(11.23961, 76.04735),
    outcome: "completed",
    note: null,
  },
  {
    id: "wl-3",
    ticketId: "t-1035",
    staffId: "staff-field-1",
    startTime: atHour(-1, 10, 10),
    start: point(11.23744, 76.05322),
    endTime: atHour(-1, 11, 0),
    end: point(11.23739, 76.05315),
    outcome: "completed",
    note: "Replaced ONT, signal OK.",
  },
  {
    id: "wl-4",
    ticketId: "t-1029",
    staffId: "staff-field-1",
    startTime: atHour(-2, 14, 0),
    start: point(11.23291, 76.04866),
    endTime: atHour(-2, 15, 30),
    end: point(11.23285, 76.04872),
    outcome: "completed",
    note: null,
  },
  {
    id: "wl-5",
    ticketId: "t-1042",
    staffId: "staff-field-3",
    startTime: hoursAgo(1.2),
    start: point(11.21652, 75.98877),
    endTime: null,
    end: null,
    outcome: null,
    note: null,
  },
];

export const ticketItems: TicketItem[] = [
  { id: "ti-1", ticketId: "t-1029", itemId: "item-cable", quantity: 35 },
  { id: "ti-2", ticketId: "t-1029", itemId: "item-black-box", quantity: 1 },
  { id: "ti-3", ticketId: "t-1035", itemId: "item-ont", quantity: 1 },
  { id: "ti-4", ticketId: "t-1037", itemId: "item-ont", quantity: 1 },
  { id: "ti-5", ticketId: "t-1037", itemId: "item-white-box", quantity: 1 },
  { id: "ti-6", ticketId: "t-1037", itemId: "item-cable", quantity: 60 },
  { id: "ti-h1", ticketId: "t-1001", itemId: "item-ont", quantity: 1 },
  { id: "ti-h2", ticketId: "t-1001", itemId: "item-white-box", quantity: 1 },
  { id: "ti-h3", ticketId: "t-1001", itemId: "item-cable", quantity: 45 },
  { id: "ti-h4", ticketId: "t-1002", itemId: "item-ont", quantity: 1 },
  { id: "ti-h5", ticketId: "t-1002", itemId: "item-cable", quantity: 30 },
  { id: "ti-h6", ticketId: "t-1011", itemId: "item-cable", quantity: 25 },
];

const near = (lat: number, lng: number) => ({ lat, lng, accuracy: 15 });

/**
 * Worked days for one field staff member from HISTORY_DAYS ago to `to`
 * (days from today), skipping `absent` days. `byAdmin` days were left online
 * and ended by the admin the next morning, at 6 PM; `forgot` days are still open.
 */
function history(
  staffId: string,
  /** Where they start and end; null for office staff (no location). */
  at: [number, number] | null,
  absent: number[],
  byAdmin: number[] = [],
  to = -1,
  forgot: number[] = [],
): Attendance[] {
  const rows: Attendance[] = [];
  for (let d = -HISTORY_DAYS; d <= to; d++) {
    if (absent.includes(d)) continue;
    const k = Math.abs(d);
    const admin = byAdmin.includes(d);
    if (forgot.includes(d)) {
      rows.push({
        id: `att-${staffId}-${k}`,
        staffId,
        date: dayFromToday(d),
        onlineAt: atHour(d, 8, 47),
        onlineLocation: at && near(at[0] + 0.0004, at[1] - 0.0003),
        offlineAt: null,
        offlineLocation: null,
        offlineBy: null,
        offlineSetAt: null,
      });
      continue;
    }
    rows.push({
      id: `att-${staffId}-${k}`,
      staffId,
      date: dayFromToday(d),
      onlineAt: atHour(d, 8, 40 + ((k * 7) % 25)),
      onlineLocation: at && near(at[0] + 0.0004, at[1] - 0.0003),
      offlineAt: admin ? atHour(d, 18, 0) : atHour(d, 17, 50 + ((k * 11) % 40)),
      offlineLocation: admin || !at ? null : near(at[0] - 0.0005, at[1] + 0.0006),
      offlineBy: admin ? "staff-admin" : staffId,
      offlineSetAt: admin ? atHour(d + 1, 9, 30) : null,
    });
  }
  return rows;
}

// Rahul (office) hasn't started today, so the office demo opens on Start your day.
// Arun hasn't started today and forgot to go offline yesterday (so the demo
// shows "Start your day" with the reminder). Deepa is online. Joseph also
// forgot yesterday, for the admin to close.
export const attendance: Attendance[] = [
  ...history("staff-office-1", null, [-6, -18, -29], [-12]),
  ...history("staff-field-1", [11.2324, 76.0531], [-8, -15, -27, -36], [-5], -1, [-1]),
  ...history("staff-field-2", [11.2324, 76.0531], [-3, -10, -20, -21, -33]),
  ...history("staff-field-3", [11.2449, 75.9681], [-6, -13, -30], [-17]),
  {
    id: "att-deepa-0",
    staffId: "staff-field-3",
    date: dayFromToday(0),
    onlineAt: atHour(0, 8, 47),
    onlineLocation: near(11.2449, 75.9681),
    offlineAt: null,
    offlineLocation: null,
    offlineBy: null,
    offlineSetAt: null,
  },
  ...history("staff-field-4", [11.1525, 75.9583], [-4, -11, -19, -40], [-9], -2),
  {
    id: "att-joseph-1",
    staffId: "staff-field-4",
    date: dayFromToday(-1),
    onlineAt: atHour(-1, 9, 2),
    onlineLocation: near(11.1525, 75.9583),
    offlineAt: null,
    offlineLocation: null,
    offlineBy: null,
    offlineSetAt: null,
  },
];
