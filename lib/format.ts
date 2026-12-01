import type { ItemUnit, TicketStatus, TicketType } from "@/lib/types";

export const typeLabel: Record<TicketType, string> = {
  installation: "New installation",
  complaint: "Complaint",
  enquiry: "Enquiry",
};

export const statusLabel: Record<TicketStatus, string> = {
  open: "Open",
  assigned: "To do",
  in_progress: "Onsite",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** Office staff see who owns a ticket, so their wording differs slightly. */
export const officeStatusLabel: Record<TicketStatus, string> = {
  open: "Unassigned",
  assigned: "Assigned",
  in_progress: "Onsite",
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

/** Shows a landline ID in readable groups, e.g. 0471 234 5678. */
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

function dayLabel(d: Date) {
  const today = new Date();
  const tomorrow = new Date(Date.now() + 86_400_000);
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === tomorrow.toDateString()) return "Tomorrow";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

/** "Today, 11:00 AM – 1:00 PM" */
export function formatSlot(startIso: string, endIso: string) {
  return `${dayLabel(new Date(startIso))}, ${formatTime(startIso)} – ${formatTime(endIso)}`;
}

/** "9–11 AM" style label for a slot chip. */
export function slotHoursLabel(start: number, end: number) {
  const h = (n: number) => ((n + 11) % 12) + 1;
  const ap = (n: number) => (n < 12 ? "AM" : "PM");
  return ap(start) === ap(end) ? `${h(start)}–${h(end)} ${ap(end)}` : `${h(start)} ${ap(start)}–${h(end)} ${ap(end)}`;
}

/** Where "now" is relative to a ticket's visit slot. */
export function slotState(t: { slotStart: string | null; slotEnd: string | null; status: string }) {
  if (!t.slotStart || !t.slotEnd || (t.status !== "open" && t.status !== "assigned")) return null;
  const now = Date.now();
  if (now > new Date(t.slotEnd).getTime()) return "late" as const;
  if (now >= new Date(t.slotStart).getTime()) return "now" as const;
  return null;
}
