// These types mirror the planned Supabase tables, so mock data and real
// data have the same shape. Field names are camelCase here; the database
// will use snake_case and the data layer maps between them.

export type Role = "admin" | "office_staff" | "field_staff";
/** Complaints and installations are field jobs; enquiries are handled by the office. */
/** provision: BSNL Provision-list orders other than new connections (only from Refresh from BSNL). */
export type TicketType = "installation" | "complaint" | "enquiry" | "provision";
/** revisit: visited, needs another visit; still with the same field staff. */
export type TicketStatus = "open" | "assigned" | "in_progress" | "revisit" | "completed" | "cancelled";
export type ItemUnit = "nos" | "m";

/** A service area, named after its BSNL exchange. */
export interface Area {
  id: string;
  name: string;
  /** BSNL exchange code, e.g. MRXARC. */
  exchangeCode: string | null;
  /** Location of the exchange office. Field staff go online and offline within range of it. */
  exchange: LatLng | null;
  /** How far from the exchange field staff can go online or offline, in km. */
  rangeKm: number;
}

/** One field staff member's working day: online once, offline once. */
export interface Attendance {
  id: string;
  staffId: string;
  /** The working day, YYYY-MM-DD. */
  date: string;
  onlineAt: string;
  /** Null for office staff, whose location isn't recorded. */
  onlineLocation: GeoPoint | null;
  offlineAt: string | null;
  offlineLocation: GeoPoint | null;
  /** Who ended the day: the staff member, or an admin when they forgot. */
  offlineBy: string | null;
  /** When an admin entered the end time (offlineAt is the time they chose). */
  offlineSetAt: string | null;
}

export interface Staff {
  id: string;
  fullName: string;
  /** 10-digit mobile number, used to sign in. */
  phone: string;
  email: string | null;
  role: Role;
  areaId: string | null;
  isActive: boolean;
  /** When the account was added. Attendance counts absences from this day. */
  createdAt: string;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Customer {
  /** Internal ID, used in links. Never shown. */
  id: string;
  /** Landline ID, stored as text so leading zeros are kept. New customers may not have one yet. */
  landlineId: string | null;
  name: string;
  /** Mobile number, optional: empty string when not known. */
  phone: string;
  address: string;
  areaId: string | null;
  /** Exact spot of the house on the map. Optional. */
  location: LatLng | null;
  planId: string | null;
  /** e.g. Monthly, Half yearly. Optional. */
  planPeriod: string | null;
  email: string | null;
  /** Latest optical power reading in dBm (negative), recorded by field staff. */
  opticalPower: number | null;
  opticalPowerAt: string | null;
}

export interface Item {
  id: string;
  name: string;
  unit: ItemUnit;
  isActive: boolean;
}

export interface IssueType {
  id: string;
  name: string;
  isActive: boolean;
}

export interface Plan {
  id: string;
  name: string;
  /** ₹. Plans with the same name and different prices are separate plans. Null: not set yet. */
  cost: number | null;
  isActive: boolean;
}

export interface Ticket {
  id: string;
  /** CMP-…, INS-… or ENQ-…, numbered separately for each type. */
  ticketNo: string;
  type: TicketType;
  status: TicketStatus;
  customerId: string | null;
  /** Enquiries without an existing customer store prospect details here. */
  prospectName?: string | null;
  prospectPhone?: string | null;
  prospectAddress?: string | null;
  prospectAreaId?: string | null;
  issueTypeId: string | null;
  /** Installations: the plan being installed. */
  planId: string | null;
  description: string;
  createdBy: string;
  assignedTo: string | null;
  /** Field jobs: planned visit date as YYYY-MM-DD. */
  visitDate: string | null;
  createdAt: string;
  closedAt: string | null;
  /** Optical power in dBm measured on this job. */
  opticalPower: number | null;
  /** Set when office staff or an admin corrected the items after closing. */
  itemsEditedBy: string | null;
  itemsEditedAt: string | null;
  /** Enquiries: next follow-up date as YYYY-MM-DD while the enquiry is open. */
  followUpDate: string | null;
  /** Set when the job came from the BSNL ZSmart portal. */
  bsnl?: BsnlInfo | null;
  /** Enquiries: the installation this enquiry was converted to. */
  convertedTo: string | null;
  /** Installations: the enquiry this came from. */
  convertedFrom: string | null;
}

/** One entry in an enquiry's history. */
export interface EnquiryNote {
  id: string;
  ticketId: string;
  kind: "created" | "follow_up" | "closed" | "converted";
  note: string;
  /** For follow-ups: the next follow-up date that was set. */
  nextDate: string | null;
  by: string;
  at: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  accuracy: number;
}

export interface WorkLog {
  id: string;
  ticketId: string;
  staffId: string;
  startTime: string;
  start: GeoPoint;
  endTime: string | null;
  end: GeoPoint | null;
  outcome: "completed" | "revisit" | null;
  note: string | null;
}

/** Total quantity of an item used on a ticket, across all its visits. */
export interface TicketItem {
  id: string;
  ticketId: string;
  itemId: string;
  quantity: number;
}

export interface TicketSummary extends Ticket {
  customer: Customer | null;
  area: Area | null;
  issueType: IssueType | null;
  plan: Plan | null;
  activeLog: WorkLog | null;
}

/** A ticket joined with everything the detail screen needs. */
export interface TicketDetail extends TicketSummary {
  workLogs: WorkLog[];
  items: (TicketItem & { item: Item })[];
}

export const isFieldJob = (t: { type: TicketType }) => t.type !== "enquiry";

/** A job's BSNL ZSmart order, from "Refresh from BSNL". */
export interface BsnlInfo {
  /** ZSmart Request No., e.g. BFCNC211226010064 (also the job number). */
  orderNo: string;
  /** The ZSmart list it came from: provision or fault. */
  kind: "provision" | "fault";
  /** Fault orders: e.g. "No internet". */
  faultType: string | null;
  cfs: string | null;
  taskOrderNo: string | null;
  workorderNo: string | null;
  priority: string | null;
  /** Task type, e.g. "Outdoor New connection". */
  task: string | null;
  /** NEW (Prepare in ZSmart), PROCESSING (In Progress) or CLOSED (no longer pending). */
  status: string | null;
  orderedAt: string | null;
  deadline: string | null;
  /** Customer details as BSNL has them on the order. */
  name: string | null;
  contact: string | null;
  address: string | null;
  syncedAt: string | null;
  closedAt: string | null;
}
