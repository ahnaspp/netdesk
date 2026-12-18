// Converts database rows (snake_case) into the app's types (camelCase).

import type { StaffProfile } from "@/lib/data/shared";
import type { Area, IssueType, Item, Plan } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const STAFF_COLUMNS = "id, full_name, phone, email, role, area_id, is_active, created_at, areas(name)";

export function toStaff(r: Row): StaffProfile {
  return {
    id: r.id,
    fullName: r.full_name,
    phone: r.phone,
    email: r.email,
    role: r.role,
    areaId: r.area_id,
    isActive: r.is_active,
    createdAt: r.created_at,
    areaName: r.areas?.name ?? null,
  };
}

export function toArea(r: Row): Area {
  return {
    id: r.id,
    name: r.name,
    exchange: r.exchange_lat === null ? null : { lat: r.exchange_lat, lng: r.exchange_lng },
    rangeKm: Number(r.range_km),
  };
}

export const toPlan = (r: Row): Plan => ({ id: r.id, name: r.name, isActive: r.is_active });
export const toItem = (r: Row): Item => ({ id: r.id, name: r.name, unit: r.unit, isActive: r.is_active });
export const toIssueType = (r: Row): IssueType => ({ id: r.id, name: r.name, isActive: r.is_active });
