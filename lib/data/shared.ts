// Helpers shared by the field and office data layers. Mock only: when
// Supabase is connected, these joins become `select` queries with relations.

import * as db from "@/lib/data/mock-data";
import type { Staff, TicketDetail, TicketSummary } from "@/lib/types";

export const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));
export const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;

export type StaffProfile = Staff & { areaName: string | null };

export function summarise(ticketId: string): TicketSummary {
  const t = db.tickets.find((x) => x.id === ticketId);
  if (!t) throw new Error("Ticket not found");
  const customer = db.customers.find((c) => c.customerId === t.customerId)!;
  return {
    ...t,
    customer,
    area: db.areas.find((a) => a.id === customer.areaId) ?? null,
    issueType: db.issueTypes.find((i) => i.id === t.issueTypeId) ?? null,
    activeLog: db.workLogs.find((l) => l.ticketId === t.id && l.endTime === null) ?? null,
  };
}

export function detail(ticketId: string): TicketDetail {
  return {
    ...summarise(ticketId),
    workLogs: db.workLogs
      .filter((l) => l.ticketId === ticketId)
      .sort((a, b) => b.startTime.localeCompare(a.startTime)),
    items: db.ticketItems
      .filter((i) => i.ticketId === ticketId)
      .map((i) => ({ ...i, item: db.items.find((x) => x.id === i.itemId)! })),
  };
}

export function profile(staffId: string): StaffProfile {
  const s = db.staff.find((x) => x.id === staffId)!;
  return { ...s, areaName: db.areas.find((a) => a.id === s.areaId)?.name ?? null };
}

/** Signed-in user for a section. Later: read from the Supabase session. */
export async function getCurrentUser(section: keyof typeof db.DEMO_USERS): Promise<StaffProfile> {
  await delay(50);
  return profile(db.DEMO_USERS[section]);
}
