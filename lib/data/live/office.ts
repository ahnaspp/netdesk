// Office and admin data with Supabase: customers, jobs and enquiries, and
// office staff attendance. Same functions and results as the sample-data
// versions in lib/data/office.ts, which call these when Supabase is set up.
// Rules are checked by the database functions; messages come back as they are.

import type {
  CustomerInput,
  CustomerRow,
  FieldStaffOption,
  NewTicketInput,
  OfficeTicket,
  OfficeTicketDetail,
} from "@/lib/data/office";
import type { MyAttendance } from "@/lib/data/shared";
import {
  JOB_SELECT,
  STAFF_COLUMNS,
  toArea,
  toCustomer,
  toIssueType,
  toItem,
  toNote,
  toPlan,
  toStaff,
  toSummary,
  toTicket,
  toWorkLog,
} from "@/lib/data/live/map";
import { byPlanName, normaliseOpticalPower, toDateKey } from "@/lib/format";
import type { BsnlImportResult, BsnlOrder } from "@/lib/bsnl";
import { must, mustAll, supabase } from "@/lib/supabase/client";
import type { Area, Attendance, Customer, IssueType, Item, Plan, Ticket } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const OPEN = ["open", "assigned", "in_progress", "revisit"];
const digits = (s: string) => s.replace(/\D/g, "");

const toOfficeTicket = (r: Row): OfficeTicket => ({ ...toSummary(r), assignee: r.assignee ? toStaff(r.assignee) : null });

// Customers -----------------------------------------------------------------

const CUSTOMER_SELECT = "*, area:areas(name), plan:plans(name, cost), jobs(status)";

function toCustomerRow(r: Row): CustomerRow {
  const jobs: Row[] = r.jobs ?? [];
  return {
    ...toCustomer(r),
    areaName: r.area?.name ?? "",
    planName: r.plan?.name ?? null,
    // The customer's cost is their plan's price (customers.plan_cost is an old backup).
    planCost: r.plan?.cost === null || r.plan?.cost === undefined ? null : Number(r.plan.cost),
    openTickets: jobs.filter((j) => OPEN.includes(j.status)).length,
    totalTickets: jobs.length,
  };
}

export async function searchCustomers(query: string): Promise<CustomerRow[]> {
  const q = query.trim().replace(/[,()%*\\]/g, " ").trim();
  if (q.length < 2) return [];
  const qd = digits(q);
  const filters = [`name.ilike.%${q}%`];
  if (qd.length >= 3) filters.push(`landline_id.ilike.%${qd}%`, `phone.ilike.%${qd}%`);
  const rows = await must(supabase().from("customers").select(CUSTOMER_SELECT).or(filters.join(",")).order("name").limit(8));
  return rows.map(toCustomerRow);
}

export async function listCustomers(): Promise<CustomerRow[]> {
  const rows = await mustAll((from, to) =>
    supabase()
      .from("customers")
      .select(CUSTOMER_SELECT)
      .order("name", { nullsFirst: false })
      .order("landline_id", { nullsFirst: false })
      .order("id")
      .range(from, to),
  );
  return rows.map(toCustomerRow);
}

export async function getCustomer(id: string): Promise<(CustomerRow & { tickets: OfficeTicket[] }) | null> {
  const sb = supabase();
  const [c, jobs] = await Promise.all([
    must(sb.from("customers").select(CUSTOMER_SELECT).eq("id", id).maybeSingle()),
    must(sb.from("jobs").select(JOB_SELECT).eq("customer_id", id).order("created_at", { ascending: false })),
  ]);
  if (!c) return null;
  return { ...toCustomerRow(c), tickets: jobs.map(toOfficeTicket) };
}

const customerValues = (input: CustomerInput) => ({
  landline_id: digits(input.landlineId ?? "") || null,
  name: input.name.trim().replace(/\s+/g, " ").toUpperCase() || null,
  phone: digits(input.phone ?? "").slice(-10) || null,
  address: input.address.trim() || null,
  area_id: input.areaId || null,
  lat: input.location?.lat ?? null,
  lng: input.location?.lng ?? null,
  plan_id: input.planId || null,
  plan_period: input.planPeriod?.trim() || null,
  email: input.email?.trim().toLowerCase() || null,
  // The database records when the reading changed.
  optical_power: input.opticalPower == null ? null : Math.round(normaliseOpticalPower(input.opticalPower) * 10) / 10,
});

function checkCustomer(v: ReturnType<typeof customerValues>) {
  if (!v.phone) throw new Error("Enter the mobile number.");
  if (v.phone.length !== 10) throw new Error("Enter a 10-digit mobile number.");
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  const v = customerValues(input);
  checkCustomer(v);
  return toCustomer(await must(supabase().from("customers").insert(v).select().single()));
}

export async function updateCustomer(id: string, input: CustomerInput): Promise<void> {
  const v = customerValues(input);
  checkCustomer(v);
  await must(supabase().from("customers").update(v).eq("id", id));
}

export async function deleteCustomer(id: string): Promise<void> {
  await must(supabase().from("customers").delete().eq("id", id));
}

export async function getOpenTicketsForCustomer(customerId: string): Promise<OfficeTicket[]> {
  const rows = await must(supabase().from("jobs").select(JOB_SELECT).eq("customer_id", customerId).in("status", OPEN));
  return rows.map(toOfficeTicket);
}

// Lookups -------------------------------------------------------------------

export async function getAreas(): Promise<Area[]> {
  return (await must(supabase().from("areas").select("*").order("name"))).map(toArea);
}

export async function getIssueTypes(): Promise<IssueType[]> {
  return (await must(supabase().from("issue_types").select("*").eq("is_active", true).order("name"))).map(toIssueType);
}

export async function getPlans(): Promise<Plan[]> {
  return (await must(supabase().from("plans").select("*").eq("is_active", true))).map(toPlan).sort(byPlanName);
}

export async function getItems(): Promise<Item[]> {
  return (await must(supabase().from("items").select("*").eq("is_active", true).order("name"))).map(toItem);
}

export async function getFieldStaff(areaId?: string): Promise<FieldStaffOption[]> {
  const sb = supabase();
  const [options, staff] = await Promise.all([
    must(sb.rpc("field_staff_options")),
    must(sb.from("staff").select(STAFF_COLUMNS).eq("role", "field_staff").eq("is_active", true)),
  ]);
  return (options as Row[])
    .map((o) => {
      const s = staff.find((x) => x.id === o.id);
      return {
        ...(s ? toStaff(s) : toStaff({ id: o.id, full_name: o.full_name, area_id: o.area_id, role: "field_staff", is_active: true })),
        openTickets: o.open_jobs,
        workingNow: o.working_now,
        online: o.working,
      };
    })
    .sort((a, b) => Number(b.areaId === areaId) - Number(a.areaId === areaId) || a.openTickets - b.openTickets);
}

// Jobs ----------------------------------------------------------------------

export async function listTickets(): Promise<OfficeTicket[]> {
  const rows = await mustAll((from, to) =>
    supabase().from("jobs").select(JOB_SELECT).order("created_at", { ascending: false }).order("id").range(from, to),
  );
  return rows.map(toOfficeTicket);
}

/** Just these jobs (after a live update). Jobs this person can't see aren't returned. */
export async function listTicketsByIds(ids: string[]): Promise<OfficeTicket[]> {
  if (!ids.length) return [];
  const rows = await must(supabase().from("jobs").select(JOB_SELECT).in("id", ids));
  return rows.map(toOfficeTicket);
}

/** Jobs menu count: unassigned or revisit complaints and installations (not provision), plus enquiries due for follow-up. */
export async function getAttentionCount(today: string): Promise<number> {
  const sb = supabase();
  const [a, b] = await Promise.all([
    sb.from("jobs").select("id", { count: "exact", head: true }).in("type", ["complaint", "installation"]).in("status", ["open", "revisit"]),
    sb
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("type", "enquiry")
      .eq("status", "open")
      .not("follow_up_date", "is", null)
      .lte("follow_up_date", today),
  ]);
  if (a.error) throw new Error(a.error.message);
  if (b.error) throw new Error(b.error.message);
  return (a.count ?? 0) + (b.count ?? 0);
}

export async function getOfficeTicket(id: string): Promise<OfficeTicketDetail | null> {
  const sb = supabase();
  const r = await must(
    sb
      .from("jobs")
      .select(
        `${JOB_SELECT},
        creator:staff!jobs_created_by_fkey(full_name),
        editor:staff!jobs_items_edited_by_fkey(full_name),
        job_items(*, item:items(*)),
        enquiry_notes(*, author:staff(full_name))`,
      )
      .eq("id", id)
      .maybeSingle(),
  );
  if (!r) return null;
  const linkedId = r.converted_to ?? r.converted_from;
  const linked = linkedId ? await must(sb.from("jobs").select("id, job_no").eq("id", linkedId).maybeSingle()) : null;
  return {
    ...toOfficeTicket(r),
    workLogs: (r.work_logs as Row[]).map(toWorkLog).sort((a, b) => b.startTime.localeCompare(a.startTime)),
    items: (r.job_items as Row[]).map((i) => ({
      id: i.id,
      ticketId: i.job_id,
      itemId: i.item_id,
      quantity: Number(i.quantity),
      item: toItem(i.item),
    })),
    createdByName: r.creator?.full_name ?? "Unknown",
    itemsEditedByName: r.editor?.full_name ?? null,
    notes: ((r.enquiry_notes ?? []) as Row[])
      .map((n) => ({ ...toNote(n), byName: n.author?.full_name ?? "Unknown" }))
      .sort((a, b) => a.at.localeCompare(b.at)),
    linked: linked ? { id: linked.id, ticketNo: linked.job_no } : null,
  };
}

export async function createTicket(input: NewTicketInput): Promise<Ticket> {
  const row = await must(
    supabase().rpc("create_job", {
      p_type: input.type,
      p_customer_id: input.customerId,
      p_description: input.description,
      p_issue_type_id: input.issueTypeId,
      p_plan_id: input.planId,
      p_assigned_to: input.assignedTo,
      p_visit_date: input.visitDate,
      p_follow_up_date: input.followUpDate,
      p_from_enquiry_id: input.fromEnquiryId,
      p_prospect_name: input.prospect?.name ?? null,
      p_prospect_phone: input.prospect?.phone ?? null,
      p_prospect_address: input.prospect?.address ?? null,
      p_prospect_area_id: input.prospect?.areaId ?? null,
    }),
  );
  return toTicket(row as Row);
}

export async function assignTicket(id: string, staffId: string): Promise<void> {
  await must(supabase().rpc("assign_job", { p_job_id: id, p_staff_id: staffId }));
}

export async function updateVisitDate(id: string, visitDate: string): Promise<void> {
  await must(supabase().rpc("update_visit_date", { p_job_id: id, p_date: visitDate }));
}

export async function addFollowUp(id: string, note: string, nextDate: string): Promise<void> {
  await must(supabase().rpc("add_follow_up", { p_job_id: id, p_note: note, p_next_date: nextDate || null }));
}

export async function closeEnquiry(id: string, note: string): Promise<void> {
  await must(supabase().rpc("close_enquiry", { p_job_id: id, p_note: note.trim() || "Closed." }));
}

export async function correctTicketItems(id: string, rows: { itemId: string; quantity: number }[]): Promise<void> {
  const items = rows.filter((r) => r.quantity > 0).map((r) => ({ item_id: r.itemId, quantity: r.quantity }));
  await must(supabase().rpc("correct_job_items", { p_job_id: id, p_items: items }));
}

export async function cancelTicket(id: string): Promise<void> {
  await must(supabase().rpc("cancel_job", { p_job_id: id }));
}

// BSNL ----------------------------------------------------------------------

export async function importBsnlOrders(
  orders: BsnlOrder[],
  complete: boolean,
  kinds: string[],
): Promise<BsnlImportResult> {
  return must(supabase().rpc("import_bsnl_orders", { p_orders: orders, p_complete: complete, p_kinds: kinds }));
}

// Attendance (office staff: no location) ------------------------------------

export function toAttendance(r: Row): Attendance {
  const point = (lat: number | null, lng: number | null, acc: number | null) =>
    lat === null || lat === undefined ? null : { lat, lng: lng!, accuracy: acc ?? 0 };
  return {
    id: r.id,
    staffId: r.staff_id,
    date: r.date,
    onlineAt: r.online_at,
    onlineLocation: point(r.online_lat, r.online_lng, r.online_accuracy),
    offlineAt: r.offline_at,
    offlineLocation: point(r.offline_lat, r.offline_lng, r.offline_accuracy),
    offlineBy: r.offline_by,
    offlineSetAt: r.offline_set_at,
  };
}

/** The signed-in user's attendance today, and any earlier day they didn't end. */
export async function myAttendanceLive(area: Area | null): Promise<MyAttendance> {
  const sb = supabase();
  const { data } = await sb.auth.getClaims();
  const rows = await must(
    sb.from("attendance").select("*").eq("staff_id", data?.claims?.sub ?? "").order("date", { ascending: false }).limit(60),
  );
  const today = toDateKey(new Date());
  const list = rows.map(toAttendance);
  const record = list.find((a) => a.date === today) ?? null;
  const missed = list.find((a) => a.date < today && !a.offlineAt);
  return {
    state: !record ? "not_started" : record.offlineAt ? "ended" : "online",
    record,
    area,
    missedOffline: missed?.date ?? null,
  };
}

export const getMyOfficeAttendance = () => myAttendanceLive(null);

export async function startOfficeDay(): Promise<void> {
  await must(supabase().rpc("start_day", {}));
}

export async function endOfficeDay(): Promise<void> {
  await must(supabase().rpc("end_day", {}));
}
