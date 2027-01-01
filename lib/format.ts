import type { ItemUnit, TicketStatus, TicketSummary, TicketType } from "@/lib/types";

export const typeLabel: Record<TicketType, string> = {
  installation: "Installation",
  complaint: "Complaint",
  enquiry: "Enquiry",
  provision: "Provision",
};

export const statusLabel: Record<TicketStatus, string> = {
  open: "Open",
  assigned: "To do",
  in_progress: "Onsite",
  revisit: "Revisit",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** Office staff see who owns a ticket, so their wording differs slightly. */
export const officeStatusLabel: Record<TicketStatus, string> = {
  open: "Unassigned",
  assigned: "Assigned",
  in_progress: "Onsite",
  revisit: "Revisit",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const unitLabel: Record<ItemUnit, string> = { nos: "nos", m: "m" };

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  const time = formatTime(iso);
  if (d.toDateString() === today.toDateString()) return `Today, ${time}`;
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${time}`;
}

export function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return formatDateTime(iso);
}

/** Elapsed time as H:MM:SS (or M:SS under an hour), for the live visit timer. */
export function formatElapsed(fromIso: string, now = Date.now()) {
  const total = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function formatDuration(fromIso: string, toIso: string) {
  const mins = Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000);
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} hr ${mins % 60} min`;
}

/** Shows a landline ID in readable groups, e.g. 0483 285 2140. */
export function formatLandline(id: string) {
  const digits = id.replace(/\D/g, "");
  if (digits.length === 11) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  return id;
}

export const roleLabel = { admin: "Admin", office_staff: "Office staff", field_staff: "Field staff" } as const;

export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** A date as YYYY-MM-DD in the device's own time zone. */
export function toDateKey(d: Date) {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Today plus `offset` days, as YYYY-MM-DD. */
export function dateKeyFromToday(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return toDateKey(d);
}

/** "Today", "Tomorrow", "Yesterday" or "Mon, 7 Dec" for a YYYY-MM-DD date. */
export function formatVisitDate(key: string) {
  if (key === dateKeyFromToday(0)) return "Today";
  if (key === dateKeyFromToday(1)) return "Tomorrow";
  if (key === dateKeyFromToday(-1)) return "Yesterday";
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const sameYear = y === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/** Whether a ticket nobody has visited yet is due today or overdue. */
export function visitDateState(t: { visitDate: string | null; status: string }) {
  if (!t.visitDate || (t.status !== "open" && t.status !== "assigned")) return null;
  const today = dateKeyFromToday(0);
  if (t.visitDate < today) return "overdue" as const;
  if (t.visitDate === today) return "today" as const;
  return null;
}

/** The number to call a customer on: their mobile, or their landline when no mobile is saved. */
export const contactNumber = (c: { phone: string; landlineId: string | null }) => c.phone || c.landlineId || "";

/** A customer's landline ID for display, or "No landline ID" for new customers. */
export const landlineText = (c: { landlineId: string | null }) =>
  c.landlineId ? formatLandline(c.landlineId) : "No landline ID";

/** Optical power for display, e.g. "−18.5 dBm". */
export const formatOpticalPower = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v)} dBm`;

/** Display contact details for a ticket, whether it's an existing customer or a prospect enquiry. */
export function ticketContact(t: TicketSummary) {
  if (t.customer) {
    return {
      name: customerName(t.customer.name),
      phone: t.customer.phone,
      landlineId: t.customer.landlineId,
      address: t.customer.address,
      areaId: t.customer.areaId,
      subline: landlineText(t.customer),
    };
  }
  return {
    name: t.prospectName ?? "New enquiry",
    phone: t.prospectPhone ?? "",
    landlineId: null,
    address: t.prospectAddress ?? "",
    areaId: t.prospectAreaId ?? null,
    subline: t.prospectPhone || "No phone",
  };
}

/** A customer's name, or "Name not set" (imported customers may not have one). */
export const customerName = (name: string | null | undefined) => name?.trim() || "Name not set";

/** Address and area on one line, leaving out whichever is missing. */
export const addressLine = (address: string | null | undefined, area?: string | null) =>
  [address?.trim(), area].filter(Boolean).join(", ") || "Address not set";

/** Exchange codes are stored without spaces, in capitals, e.g. "MRXARC". Empty means not set. */
export function cleanCode(code: string): string | null {
  const c = code.replace(/\s/g, "").toUpperCase();
  if (!c) return null;
  if (!/^[A-Z0-9]{2,12}$/.test(c)) throw new Error("Enter the exchange code using letters and numbers only.");
  return c;
}

/** Optical power is always negative in dBm; staff type it without the minus sign. */
export function normaliseOpticalPower(value: number): number {
  if (!Number.isFinite(value) || value === 0) throw new Error("Enter the optical power, e.g. 18.5.");
  const v = -Math.abs(value);
  if (v < -50) throw new Error("Check the optical power. It looks too low.");
  return Math.round(v * 100) / 100;
}

/** Plan periods in the customer form's list. Anything else is typed under "Other". */
export const PLAN_PERIODS = ["Monthly", "Quarterly", "Half yearly", "Annually"];

/** Customer and enquirer names are kept in capitals. */
export const nameCaps = (v: string) => v.toUpperCase();

/** "₹4,490" from a plan's price, or "" when it isn't set. */
export const rupees = (cost: number | null | undefined) =>
  cost == null ? "" : `₹${cost.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** "FIBRE BASIC NEO-FBB-COMBO · ₹449": plans with one name can have several prices. */
export const planLabel = (p: { name: string; cost: number | null }) => (p.cost == null ? p.name : `${p.name} · ${rupees(p.cost)}`);

/** Plans by name, then price. */
export const byPlanName = (a: { name: string; cost: number | null }, b: { name: string; cost: number | null }) =>
  a.name.localeCompare(b.name) || (a.cost ?? -1) - (b.cost ?? -1);

/** "₹599 · Monthly", "₹599", "Monthly" or "" from a customer's plan cost and period. */
export function planCostLine(cost: number | null | undefined, period: string | null | undefined): string {
  const money = rupees(cost);
  return [money, period?.trim()].filter(Boolean).join(" · ");
}
