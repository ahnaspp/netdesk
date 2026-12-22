// Helpers shared by the field and office data layers. Mock only: when
// Supabase is connected, these joins become `select` queries with relations.

import * as db from "@/lib/data/mock-data";
import { STAFF_COLUMNS, toStaff } from "@/lib/data/live/map";
import { must, supabase } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/config";
import type { Area, Attendance, GeoPoint, LatLng, Staff, TicketDetail, TicketSummary } from "@/lib/types";

export const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));
export const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;

export type StaffProfile = Staff & { areaName: string | null };

export function summarise(ticketId: string): TicketSummary {
  const t = db.tickets.find((x) => x.id === ticketId);
  if (!t) throw new Error("Ticket not found");
  const customer = t.customerId ? (db.customers.find((c) => c.id === t.customerId) ?? null) : null;
  const areaId = customer?.areaId ?? t.prospectAreaId ?? null;
  return {
    ...t,
    customer,
    area: areaId ? (db.areas.find((a) => a.id === areaId) ?? null) : null,
    issueType: db.issueTypes.find((i) => i.id === t.issueTypeId) ?? null,
    plan: db.plans.find((p) => p.id === t.planId) ?? null,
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

/**
 * Adds the items used on one visit to a ticket's totals. Quantities from
 * several visits add up, so the ticket shows what was used on the whole job.
 */
export function addTicketItems(ticketId: string, rows: { itemId: string; quantity: number }[]) {
  for (const r of rows.filter((r) => r.quantity > 0)) {
    const existing = db.ticketItems.find((i) => i.ticketId === ticketId && i.itemId === r.itemId);
    if (existing) existing.quantity = Math.round((existing.quantity + r.quantity) * 100) / 100;
    else db.ticketItems.push({ id: newId("ti"), ticketId, itemId: r.itemId, quantity: r.quantity });
  }
}

/** Optical power is always negative in dBm; staff type it without the minus sign. */
export function normaliseOpticalPower(value: number): number {
  if (!Number.isFinite(value) || value === 0) throw new Error("Enter the optical power, e.g. 18.5.");
  const v = -Math.abs(value);
  if (v < -50) throw new Error("Check the optical power. It looks too low.");
  return Math.round(v * 100) / 100;
}

export function profile(staffId: string): StaffProfile {
  const s = db.staff.find((x) => x.id === staffId)!;
  return { ...s, areaName: db.areas.find((a) => a.id === s.areaId)?.name ?? null };
}

/**
 * The signed-in user. With Supabase, from the session; with sample data, the
 * demo user for the section being viewed.
 */
export async function getCurrentUser(section: keyof typeof db.DEMO_USERS): Promise<StaffProfile> {
  if (supabaseEnabled) {
    const sb = supabase();
    const { data } = await sb.auth.getClaims();
    const row = await must(sb.from("staff").select(STAFF_COLUMNS).eq("id", data?.claims?.sub ?? "").single());
    return toStaff(row);
  }
  await delay(50);
  return profile(db.DEMO_USERS[section]);
}

// Attendance ----------------------------------------------------------------

/** Today's date as YYYY-MM-DD on this device. */
export function todayKey(): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Straight-line distance between two points in metres (haversine). */
export function distanceMetres(a: LatLng, b: LatLng): number {
  const R = 6_371_000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** A GPS reading less accurate than this is too rough to judge the range. */
const MAX_ACCURACY_M = 1000;

/**
 * Is a GPS reading within range of the area's exchange? The reading's
 * accuracy (up to 200 m) counts in the staff member's favour, so a weak
 * signal near the edge doesn't block them. Field staff aren't told the
 * distance; the admin sees the saved locations.
 */
export function checkRange(area: Area, at: GeoPoint) {
  if (!area.exchange) {
    throw new Error(`The ${area.name} exchange location isn't set. Ask your admin.`);
  }
  if (at.accuracy > MAX_ACCURACY_M) {
    throw new Error("Your location isn't clear. Move to an open spot and try again.");
  }
  const metres = distanceMetres(area.exchange, at);
  const allowance = Math.min(at.accuracy, 200);
  if (metres - allowance > area.rangeKm * 1000) {
    throw new Error("You're outside your area. Move into your area and try again.");
  }
}

/** The staff member's attendance record for today, if any. */
export const todaysAttendance = (staffId: string): Attendance | undefined =>
  db.attendance.find((a) => a.staffId === staffId && a.date === todayKey());

export type AttendanceState = "not_started" | "online" | "ended";

export function attendanceState(staffId: string): { state: AttendanceState; record: Attendance | null } {
  const rec = todaysAttendance(staffId);
  if (!rec) return { state: "not_started", record: null };
  return { state: rec.offlineAt ? "ended" : "online", record: rec };
}

/** The signed-in staff member's attendance today, for Start your day and the day bar. */
export interface MyAttendance {
  state: AttendanceState;
  record: Attendance | null;
  /** Field staff: their area (exchange). Null for office staff. */
  area: Area | null;
  /** The latest earlier day they didn't end, until the admin ends it. */
  missedOffline: string | null;
}

export function myAttendance(staffId: string, area: Area | null): MyAttendance {
  const today = todayKey();
  const missed = db.attendance
    .filter((a) => a.staffId === staffId && !a.offlineAt && a.date < today)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return { ...attendanceState(staffId), area, missedOffline: missed?.date ?? null };
}
