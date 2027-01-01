"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Plus } from "lucide-react";
import {
  deleteArea,
  listAreas,
  listIssueTypes,
  listPlans,
  listItems,
  saveArea,
  saveIssueType,
  savePlan,
  saveItem,
  type AreaRow,
} from "@/lib/data/admin";
import type { IssueType, Item, ItemUnit, LatLng, Plan } from "@/lib/types";
import { rupees } from "@/lib/format";
import { LocationField } from "@/components/LocationField";
import { PageHeader } from "@/components/PageHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { inputCls } from "@/components/StaffForm";
import { Button, Card, ErrorNote } from "@/components/ui";

type Tab = "areas" | "plans" | "items" | "issues";

const TABS: { key: Tab; label: string }[] = [
  { key: "areas", label: "Areas" },
  { key: "plans", label: "Plans" },
  { key: "items", label: "Items" },
  { key: "issues", label: "Complaint types" },
];

/** What the edit sheet is working on. id null means adding a new one. */
type Editing =
  | { kind: "areas"; id: string | null; name: string; exchangeCode: string; exchange: LatLng | null; rangeKm: string }
  | { kind: "items"; id: string | null; name: string; unit: ItemUnit; isActive: boolean }
  | { kind: "issues"; id: string | null; name: string; isActive: boolean }
  | { kind: "plans"; id: string | null; name: string; cost: string; isActive: boolean };

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("areas");
  const [areas, setAreas] = useState<AreaRow[] | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [issues, setIssues] = useState<IssueType[] | null>(null);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [a, i, t, p] = await Promise.all([listAreas(), listItems(), listIssueTypes(), listPlans()]);
    setAreas(a);
    setItems(i);
    setIssues(t);
    setPlans(p);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const open = (e: Editing) => {
    setError(null);
    setEditing(e);
  };

  const add = () =>
    open(
      tab === "areas"
        ? { kind: "areas", id: null, name: "", exchangeCode: "", exchange: null, rangeKm: "5" }
        : tab === "items"
          ? { kind: "items", id: null, name: "", unit: "nos", isActive: true }
          : tab === "plans"
            ? { kind: "plans", id: null, name: "", cost: "", isActive: true }
            : { kind: "issues", id: null, name: "", isActive: true },
    );

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setEditing(null);
      setNotice(done);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!editing) return;
    const name = editing.name.trim();
    const verb = editing.id ? "saved" : "added";
    if (editing.kind === "areas") {
      return run(
        () =>
          saveArea(editing.id, {
            name,
            exchangeCode: editing.exchangeCode,
            exchange: editing.exchange,
            rangeKm: Number(editing.rangeKm),
          }),
        `${name} ${verb}.`,
      );
    }
    if (editing.kind === "items") {
      return run(
        () => saveItem(editing.id, { name, unit: editing.unit, isActive: editing.isActive }),
        `${name} ${verb}.`,
      );
    }
    if (editing.kind === "plans") {
      return run(() => savePlan(editing.id, { name, cost: editing.cost, isActive: editing.isActive }), `${name} ${verb}.`);
    }
    return run(() => saveIssueType(editing.id, { name, isActive: editing.isActive }), `${name} ${verb}.`);
  };

  const LABELS: Record<Tab, string> = { areas: "area", plans: "plan", items: "item", issues: "complaint type" };
  const addLabel = `Add ${LABELS[tab]}`;
  const kindLabel = editing ? LABELS[editing.kind] : "";

  return (
    <>
      <PageHeader title="Settings" />
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 lg:px-6">
        <div className="grid grid-cols-4 rounded-xl bg-surface-2 p-1" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => {
                setTab(t.key);
                setNotice(null);
              }}
              className={`min-h-10 rounded-lg px-1 text-sm font-semibold lg:text-[15px] ${
                tab === t.key ? "bg-surface text-ink shadow-sm" : "text-muted"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>


        {notice && (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-xl bg-green-soft px-4 py-3 text-[15px] font-medium text-green">
            <CheckCircle2 className="size-5 shrink-0" /> {notice}
          </p>
        )}

        <Card className="mt-4 divide-y divide-line overflow-hidden">
          {tab === "areas" &&
            (areas ?? []).map((a) => (
              <ListRow
                key={a.id}
                title={a.name}
                subtitle={[
                  a.exchangeCode,
                  a.exchange
                    ? `${a.customers} customer${a.customers === 1 ? "" : "s"}, ${a.fieldStaff} field staff, ${a.rangeKm} km range`
                    : "Exchange location not set",
                ]
                  .filter(Boolean)
                  .join(" · ")}
                warn={!a.exchange}
                onClick={() =>
                  open({
                    kind: "areas",
                    id: a.id,
                    name: a.name,
                    exchangeCode: a.exchangeCode ?? "",
                    exchange: a.exchange,
                    rangeKm: String(a.rangeKm),
                  })
                }
              />
            ))}
          {tab === "items" &&
            (items ?? []).map((i) => (
              <ListRow
                key={i.id}
                title={i.name}
                subtitle={i.unit === "m" ? "Measured in meters" : "Counted in numbers"}
                hidden={!i.isActive}
                onClick={() => open({ kind: "items", id: i.id, name: i.name, unit: i.unit, isActive: i.isActive })}
              />
            ))}
          {tab === "plans" &&
            (plans ?? []).map((p) => (
              <ListRow
                key={p.id}
                title={p.name}
                subtitle={p.cost == null ? "Price not set" : rupees(p.cost)}
                warn={p.cost == null}
                hidden={!p.isActive}
                onClick={() =>
                  open({ kind: "plans", id: p.id, name: p.name, cost: p.cost == null ? "" : String(p.cost), isActive: p.isActive })
                }
              />
            ))}
          {tab === "issues" &&
            (issues ?? []).map((i) => (
              <ListRow
                key={i.id}
                title={i.name}
                hidden={!i.isActive}
                onClick={() => open({ kind: "issues", id: i.id, name: i.name, isActive: i.isActive })}
              />
            ))}
          <button
            type="button"
            onClick={add}
            className="flex w-full items-center gap-3 px-4 py-4 font-semibold text-primary active:bg-primary-soft"
          >
            <Plus className="size-5" /> {addLabel}
          </button>
        </Card>
      </div>

      <BottomSheet
        open={editing !== null}
        onClose={() => !busy && setEditing(null)}
        title={editing?.id ? `Edit ${kindLabel}` : `Add ${kindLabel}`}
      >
        {editing && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            noValidate
          >
            <label className="block">
              <span className="text-[15px] font-medium">Name</span>
              <input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                autoFocus
                className={inputCls}
                placeholder={
                  {
                    areas: "e.g. Kizhuparamba",
                    plans: "e.g. FIBRE BASIC NEO-FBB-COMBO",
                    items: "e.g. Patch cord",
                    issues: "e.g. Router not working",
                  }[editing.kind]
                }
              />
            </label>

            {editing.kind === "areas" && (
              <>
                <label className="mt-4 block">
                  <span className="text-[15px] font-medium">
                    Exchange code <span className="font-normal text-muted">(optional)</span>
                  </span>
                  <input
                    value={editing.exchangeCode}
                    onChange={(e) =>
                      setEditing({ ...editing, exchangeCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })
                    }
                    autoCapitalize="characters"
                    autoComplete="off"
                    maxLength={12}
                    className={inputCls}
                    placeholder="e.g. MRXARC"
                  />
                </label>
                <div className="mt-4">
                  <LocationField
                    label="Exchange location"
                    place="exchange"
                    optional={false}
                    value={editing.exchange}
                    onChange={(v) => setEditing({ ...editing, exchange: v })}
                  />
                </div>
                <label className="mt-4 block">
                  <span className="text-[15px] font-medium">Range (km)</span>
                  <input
                    value={editing.rangeKm}
                    onChange={(e) => setEditing({ ...editing, rangeKm: e.target.value.replace(/[^0-9.]/g, "") })}
                    inputMode="decimal"
                    className={inputCls}
                  />
                  <span className="mt-1 block text-sm text-muted">Field staff start and end their day within this range.</span>
                </label>
              </>
            )}

            {editing.kind === "plans" && (
              <label className="mt-4 block">
                <span className="text-[15px] font-medium">Price</span>
                <span className="mt-1.5 flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-4 focus-within:border-primary">
                  <span className="font-semibold text-muted" aria-hidden>
                    ₹
                  </span>
                  <input
                    inputMode="decimal"
                    value={editing.cost}
                    onChange={(e) => setEditing({ ...editing, cost: e.target.value.replace(/[^0-9.]/g, "") })}
                    placeholder="449"
                    aria-label="Price in rupees"
                    className="min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-muted/50"
                  />
                </span>
              </label>
            )}

            {editing.kind === "items" && (
              <fieldset className="mt-4">
                <legend className="text-[15px] font-medium">How it&rsquo;s measured</legend>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(
                    [
                      ["nos", "Count", "ONT, boxes"],
                      ["m", "Meters", "Cable"],
                    ] as const
                  ).map(([u, label, eg]) => (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={editing.unit === u}
                      onClick={() => setEditing({ ...editing, unit: u })}
                      className={`rounded-xl border-2 px-3 py-2.5 text-left ${
                        editing.unit === u ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
                      }`}
                    >
                      <span className="block font-semibold">{label}</span>
                      <span className="block text-sm text-muted">Like {eg}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {editing.kind !== "areas" && editing.id && (
              <label className="mt-4 flex items-start gap-3 rounded-xl border border-line px-4 py-3">
                <input
                  type="checkbox"
                  checked={editing.isActive}
                  onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                  className="mt-0.5 size-5 accent-[var(--primary)]"
                />
                <span>
                  <span className="block font-medium">In use</span>
                  <span className="block text-sm text-muted">
                    Untick to hide it from new entries.
                  </span>
                </span>
              </label>
            )}

            {error && (
              <div className="mt-4">
                <ErrorNote>{error}</ErrorNote>
              </div>
            )}

            <Button type="submit" className="mt-4 w-full" loading={busy}>
              {editing.id ? "Save" : "Add"}
            </Button>
            {editing.kind === "areas" && editing.id && (
              <Button
                type="button"
                variant="danger-ghost"
                className="mt-2 w-full"
                disabled={busy}
                onClick={() => run(() => deleteArea(editing.id!), "Area deleted.")}
              >
                Delete area
              </Button>
            )}
          </form>
        )}
      </BottomSheet>
    </>
  );
}

function ListRow({
  title,
  subtitle,
  hidden,
  warn,
  onClick,
}: {
  title: string;
  subtitle?: string;
  hidden?: boolean;
  warn?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-surface-2 lg:hover:bg-surface-2">
      <span className="min-w-0 flex-1">
        <span className={`block font-semibold ${hidden ? "text-muted" : ""}`}>{title}</span>
        {subtitle && <span className={`block text-sm ${warn ? "font-medium text-amber" : "text-muted"}`}>{subtitle}</span>}
      </span>
      {hidden && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">Not in use</span>}
      <ChevronRight className="size-5 shrink-0 text-muted/60" />
    </button>
  );
}
