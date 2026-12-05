// These types mirror the planned Supabase tables, so mock data and real
// data have the same shape. Field names are camelCase here; the database
// will use snake_case and the data layer maps between them.

export type Role = "admin" | "office_staff" | "field_staff";
export type TicketType = "installation" | "complaint" | "enquiry";
export type TicketStatus = "open" | "assigned" | "in_progress" | "completed" | "cancelled";
export type ItemUnit = "nos" | "m";

export interface Area {
  id: string;
  name: string;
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
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Customer {
  /** The landline ID. Stored as text so leading zeros are kept. */
  customerId: string;
  name: string;
  /** Mobile number, optional: empty string when not known. */
  phone: string;
  address: string;
  areaId: string;
  /** Exact spot of the house on the map. Optional: many customers won't have it at first. */
  location: LatLng | null;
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

export interface Ticket {
  id: string;
  ticketNo: string;
  type: TicketType;
  status: TicketStatus;
  customerId: string;
  issueTypeId: string | null;
  description: string;
  createdBy: string;
  assignedTo: string | null;
  /** Planned visit date as YYYY-MM-DD, or null (enquiries closed on the call). */
  visitDate: string | null;
  createdAt: string;
  closedAt: string | null;
  /** Null until the field staff submits the items used for this ticket. */
  itemsSubmittedAt: string | null;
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

export interface TicketItem {
  id: string;
  ticketId: string;
  itemId: string;
  quantity: number;
}

export interface TicketSummary extends Ticket {
  customer: Customer;
  area: Area | null;
  issueType: IssueType | null;
  activeLog: WorkLog | null;
}

/** A ticket joined with everything the detail screen needs. */
export interface TicketDetail extends TicketSummary {
  workLogs: WorkLog[];
  items: (TicketItem & { item: Item })[];
}

/** A completed ticket whose items have not been entered yet. */
export const needsItems = (t: Pick<Ticket, "status" | "itemsSubmittedAt" | "type">) =>
  t.status === "completed" && t.type !== "enquiry" && t.itemsSubmittedAt === null;
