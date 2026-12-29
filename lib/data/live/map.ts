// Converts database rows (snake_case) into the app's types (camelCase).

import type { StaffProfile } from "@/lib/data/shared";
import type { Area, Customer, EnquiryNote, IssueType, Item, Plan, Ticket, TicketSummary, WorkLog } from "@/lib/types";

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
    exchangeCode: r.exchange_code ?? null,
    exchange: r.exchange_lat === null ? null : { lat: r.exchange_lat, lng: r.exchange_lng },
    rangeKm: Number(r.range_km),
  };
}

export const toPlan = (r: Row): Plan => ({ id: r.id, name: r.name, isActive: r.is_active });
export const toItem = (r: Row): Item => ({ id: r.id, name: r.name, unit: r.unit, isActive: r.is_active });
export const toIssueType = (r: Row): IssueType => ({ id: r.id, name: r.name, isActive: r.is_active });


export function toCustomer(r: Row): Customer {
  return {
    id: r.id,
    landlineId: r.landline_id,
    name: r.name ?? "",
    phone: r.phone ?? "",
    address: r.address ?? "",
    areaId: r.area_id,
    location: r.lat === null || r.lat === undefined ? null : { lat: r.lat, lng: r.lng },
    planId: r.plan_id,
    planPeriod: r.plan_period ?? null,
    planCost: r.plan_cost === null || r.plan_cost === undefined ? null : Number(r.plan_cost),
    email: r.email ?? null,
    opticalPower: r.optical_power === null ? null : Number(r.optical_power),
    opticalPowerAt: r.optical_power_at,
  };
}

export function toTicket(r: Row): Ticket {
  return {
    id: r.id,
    ticketNo: r.job_no,
    type: r.type,
    status: r.status,
    customerId: r.customer_id,
    prospectName: r.prospect_name ?? null,
    prospectPhone: r.prospect_phone ?? null,
    prospectAddress: r.prospect_address ?? null,
    prospectAreaId: r.prospect_area_id ?? null,
    issueTypeId: r.issue_type_id,
    planId: r.plan_id,
    description: r.description ?? "",
    createdBy: r.created_by,
    assignedTo: r.assigned_to,
    visitDate: r.visit_date,
    createdAt: r.created_at,
    closedAt: r.closed_at,
    opticalPower: r.optical_power === null ? null : Number(r.optical_power),
    itemsEditedBy: r.items_edited_by,
    itemsEditedAt: r.items_edited_at,
    followUpDate: r.follow_up_date,
    bsnl: r.bsnl_order_no
      ? {
          orderNo: r.bsnl_order_no,
          kind: r.bsnl_kind === "fault" ? "fault" : "provision",
          faultType: r.bsnl_fault_type,
          cfs: r.bsnl_cfs,
          taskOrderNo: r.bsnl_task_order_no,
          workorderNo: r.bsnl_workorder_no,
          priority: r.bsnl_priority,
          task: r.bsnl_task,
          status: r.bsnl_status,
          orderedAt: r.bsnl_ordered_at,
          deadline: r.bsnl_deadline,
          name: r.bsnl_name,
          contact: r.bsnl_contact,
          address: r.bsnl_address,
          syncedAt: r.bsnl_synced_at,
          closedAt: r.bsnl_closed_at,
        }
      : null,
    convertedTo: r.converted_to,
    convertedFrom: r.converted_from,
  };
}

export function toWorkLog(r: Row): WorkLog {
  return {
    id: r.id,
    ticketId: r.job_id,
    staffId: r.staff_id,
    startTime: r.start_time,
    start: { lat: r.start_lat, lng: r.start_lng, accuracy: r.start_accuracy ?? 0 },
    endTime: r.end_time,
    end: r.end_lat === null || r.end_lat === undefined ? null : { lat: r.end_lat, lng: r.end_lng, accuracy: r.end_accuracy ?? 0 },
    outcome: r.outcome,
    note: r.note,
  };
}

export function toNote(r: Row): EnquiryNote {
  return { id: r.id, ticketId: r.job_id, kind: r.kind, note: r.note, nextDate: r.next_date, by: r.by, at: r.at };
}

/** Columns for a job with what lists and cards need. */
export const JOB_SELECT = `*,
  customer:customers(*, area:areas(*)),
  prospect_area:areas!jobs_prospect_area_id_fkey(*),
  issue_type:issue_types(*),
  plan:plans(*),
  assignee:staff!jobs_assigned_to_fkey(${STAFF_COLUMNS}),
  work_logs(*)`;

export function toSummary(r: Row): TicketSummary {
  const open = (r.work_logs ?? []).find((w: Row) => w.end_time === null);
  return {
    ...toTicket(r),
    customer: r.customer ? toCustomer(r.customer) : null,
    area: r.customer?.area ? toArea(r.customer.area) : r.prospect_area ? toArea(r.prospect_area) : null,
    issueType: r.issue_type ? toIssueType(r.issue_type) : null,
    plan: r.plan ? toPlan(r.plan) : null,
    activeLog: open ? toWorkLog(open) : null,
  };
}
