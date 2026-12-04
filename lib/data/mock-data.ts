import type {
  Area,
  Customer,
  IssueType,
  Item,
  Staff,
  Ticket,
  TicketItem,
  WorkLog,
} from "@/lib/types";

// Sample data used until Supabase is connected. Dates are relative to "now"
// so the screens always look current.

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

/** Visit date `offset` days from today (negative = in the past), as YYYY-MM-DD. */
const visitOn = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return { visitDate: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` };
};
const noVisitDate = { visitDate: null };

export const areas: Area[] = [
  { id: "area-1", name: "Riverside" },
  { id: "area-2", name: "Market Road" },
  { id: "area-3", name: "Hill View" },
];

export const staff: Staff[] = [
  {
    id: "staff-admin",
    fullName: "Priya Nair",
    phone: "9800000001",
    email: "admin@example.com",
    role: "admin",
    areaId: null,
    isActive: true,
  },
  {
    id: "staff-office-1",
    fullName: "Rahul Menon",
    phone: "9800000002",
    email: "rahul@example.com",
    role: "office_staff",
    areaId: null,
    isActive: true,
  },
  {
    id: "staff-field-1",
    fullName: "Arun Kumar",
    phone: "9800000003",
    email: "arun@example.com",
    role: "field_staff",
    areaId: "area-1",
    isActive: true,
  },
  {
    id: "staff-field-2",
    fullName: "Vishnu Das",
    phone: "9800000004",
    email: "vishnu@example.com",
    role: "field_staff",
    areaId: "area-1",
    isActive: true,
  },
  {
    id: "staff-field-3",
    fullName: "Deepa Raj",
    phone: "9800000005",
    email: "deepa@example.com",
    role: "field_staff",
    areaId: "area-2",
    isActive: true,
  },
  {
    id: "staff-field-4",
    fullName: "Joseph Thomas",
    phone: "9800000006",
    email: "joseph@example.com",
    role: "field_staff",
    areaId: "area-3",
    isActive: true,
  },
];

/** Sample signed-in users while the app runs on mock data. */
export const DEMO_USERS = {
  field: "staff-field-1",
  office: "staff-office-1",
  admin: "staff-admin",
} as const;

export const customers: Customer[] = [
  {
    customerId: "04712345678",
    name: "Suresh Babu",
    phone: "9847012345",
    address: "TC 12/450, Riverside Lane, near Govt. School",
    areaId: "area-1",
  },
  {
    customerId: "04712349012",
    name: "Lakshmi Traders",
    phone: "9847023456",
    address: "Shop 4, Riverside Shopping Complex",
    areaId: "area-1",
  },
  {
    customerId: "04712341177",
    name: "Anitha George",
    phone: "9847034567",
    address: "Rose Villa, 3rd Cross, Riverside",
    areaId: "area-1",
  },
  {
    customerId: "04712346620",
    name: "Mohammed Rafi",
    phone: "9847045678",
    address: "House 22, Canal Bank Road, Riverside",
    areaId: "area-1",
  },
  {
    customerId: "04712340315",
    name: "St. Mary's Clinic",
    phone: "9847056789",
    address: "Clinic Road, Riverside Junction",
    areaId: "area-1",
  },
  {
    customerId: "04712358801",
    name: "Fathima Beevi",
    phone: "9847067890",
    address: "Green House, Market Road East",
    areaId: "area-2",
  },
  {
    customerId: "04712358842",
    name: "City Bakery",
    phone: "9847078901",
    address: "12 Market Road, opposite bus stand",
    areaId: "area-2",
  },
  {
    customerId: "04712367710",
    name: "Rajan Pillai",
    phone: "9847089012",
    address: "Sreevalsam, Hill View Colony, Lane 2",
    areaId: "area-3",
  },
  {
    customerId: "04712367785",
    name: "Hill View Apartments",
    phone: "9847090123",
    address: "Block B, Hill View Apartments",
    areaId: "area-3",
  },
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

export const tickets: Ticket[] = [
  {
    id: "t-1041",
    ...visitOn(0),
    ticketNo: "TK-1041",
    type: "complaint",
    status: "in_progress",
    customerId: "04712349012",
    issueTypeId: "issue-ont",
    description: "ONT power light blinking red since morning. Shop billing system is offline.",
    createdBy: "staff-office-1",
    assignedTo: "staff-field-1",
    createdAt: hoursAgo(5),
    closedAt: null,
    itemsSubmittedAt: null,
  },
  {
    id: "t-1043",
    ...visitOn(1),
    ticketNo: "TK-1043",
    type: "installation",
    status: "assigned",
    customerId: "04712341177",
    issueTypeId: null,
    description: "New fibre connection, 100 Mbps plan. Customer prefers the router in the first-floor hall.",
    createdBy: "staff-office-1",
    assignedTo: "staff-field-1",
    createdAt: hoursAgo(3),
    closedAt: null,
    itemsSubmittedAt: null,
  },
  {
    id: "t-1044",
    ...visitOn(-1),
    ticketNo: "TK-1044",
    type: "complaint",
    status: "assigned",
    customerId: "04712340315",
    issueTypeId: "issue-slow",
    description: "Speed drops in the evening. Customer says it started after last week's rain.",
    createdBy: "staff-office-1",
    assignedTo: "staff-field-1",
    createdAt: hoursAgo(1),
    closedAt: null,
    itemsSubmittedAt: null,
  },
  {
    id: "t-1037",
    ...visitOn(0),
    ticketNo: "TK-1037",
    type: "installation",
    status: "completed",
    customerId: "04712346620",
    issueTypeId: null,
    description: "New connection, 50 Mbps plan.",
    createdBy: "staff-office-1",
    assignedTo: "staff-field-1",
    createdAt: hoursAgo(9),
    closedAt: hoursAgo(6),
    itemsSubmittedAt: null,
  },
  {
    id: "t-1035",
    ...visitOn(0),
    ticketNo: "TK-1035",
    type: "complaint",
    status: "completed",
    customerId: "04712345678",
    issueTypeId: "issue-replacement",
    description: "ONT damaged by lightning. Replace unit.",
    createdBy: "staff-office-1",
    assignedTo: "staff-field-1",
    createdAt: hoursAgo(10),
    closedAt: hoursAgo(7.5),
    itemsSubmittedAt: null,
  },
  {
    id: "t-1029",
    ...visitOn(-1),
    ticketNo: "TK-1029",
    type: "complaint",
    status: "completed",
    customerId: "04712341177",
    issueTypeId: "issue-no-signal",
    description: "No signal. Drop cable cut near the gate.",
    createdBy: "staff-office-1",
    assignedTo: "staff-field-1",
    createdAt: hoursAgo(30),
    closedAt: hoursAgo(27),
    itemsSubmittedAt: hoursAgo(20),
  },
  {
    id: "t-1045",
    ...visitOn(0),
    ticketNo: "TK-1045",
    type: "complaint",
    status: "open",
    customerId: "04712367710",
    issueTypeId: "issue-no-signal",
    description: "No internet since last night. All lights on the ONT are off.",
    createdBy: "staff-office-1",
    assignedTo: null,
    createdAt: hoursAgo(0.4),
    closedAt: null,
    itemsSubmittedAt: null,
  },
  {
    id: "t-1042",
    ...visitOn(0),
    ticketNo: "TK-1042",
    type: "installation",
    status: "in_progress",
    customerId: "04712358842",
    issueTypeId: null,
    description: "New connection for the bakery counter, 50 Mbps plan.",
    createdBy: "staff-office-1",
    assignedTo: "staff-field-3",
    createdAt: hoursAgo(4),
    closedAt: null,
    itemsSubmittedAt: null,
  },
  {
    id: "t-1040",
    ...noVisitDate,
    ticketNo: "TK-1040",
    type: "enquiry",
    status: "completed",
    customerId: "04712358801",
    issueTypeId: null,
    description: "Asked about upgrading to the 200 Mbps plan. Shared plan details on call.",
    createdBy: "staff-office-1",
    assignedTo: null,
    createdAt: hoursAgo(6),
    closedAt: hoursAgo(6),
    itemsSubmittedAt: null,
  },
];

const point = (lat: number, lng: number): { lat: number; lng: number; accuracy: number } => ({
  lat,
  lng,
  accuracy: 12,
});

export const workLogs: WorkLog[] = [
  {
    id: "wl-1",
    ticketId: "t-1041",
    staffId: "staff-field-1",
    startTime: hoursAgo(0.7),
    start: point(8.5241, 76.9366),
    endTime: null,
    end: null,
    outcome: null,
    note: null,
  },
  {
    id: "wl-2",
    ticketId: "t-1037",
    staffId: "staff-field-1",
    startTime: hoursAgo(7.4),
    start: point(8.5232, 76.9381),
    endTime: hoursAgo(6),
    end: point(8.5233, 76.938),
    outcome: "completed",
    note: null,
  },
  {
    id: "wl-3",
    ticketId: "t-1035",
    staffId: "staff-field-1",
    startTime: hoursAgo(8.3),
    start: point(8.5251, 76.9349),
    endTime: hoursAgo(7.5),
    end: point(8.5251, 76.935),
    outcome: "completed",
    note: "Replaced ONT, signal OK.",
  },
  {
    id: "wl-4",
    ticketId: "t-1029",
    staffId: "staff-field-1",
    startTime: hoursAgo(28.5),
    start: point(8.5262, 76.9372),
    endTime: hoursAgo(27),
    end: point(8.5262, 76.9371),
    outcome: "completed",
    note: null,
  },
  {
    id: "wl-5",
    ticketId: "t-1042",
    staffId: "staff-field-3",
    startTime: hoursAgo(1.2),
    start: point(8.5102, 76.9512),
    endTime: null,
    end: null,
    outcome: null,
    note: null,
  },
];

export const ticketItems: TicketItem[] = [
  { id: "ti-1", ticketId: "t-1029", itemId: "item-cable", quantity: 35 },
  { id: "ti-2", ticketId: "t-1029", itemId: "item-black-box", quantity: 1 },
];
