"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Plus } from "lucide-react";
import {
  deleteArea,
  listAreas,
  listIssueTypes,
  listItems,
  saveArea,
  saveIssueType,
  saveItem,
  type AreaRow,
} from "@/lib/data/admin";
import type { IssueType, Item, ItemUnit } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { inputCls } from "@/components/StaffForm";
import { Button, Card, ErrorNote } from "@/components/ui";

type Tab = "areas" | "items" | "issues";

const TABS: { key: Tab; label: string; help: string }[] = [
  { key: "areas", label: "Areas", help: "Customers and field staff belong to an area. Office staff assign tickets by area." },
  { key: "items", label: "Items", help: "What field staff choose from when they add the items used on a job." },
  { key: "issues", label: "Complaint types", help: "Office staff pick one of these when they create a complaint ticket." },
];

/** What the edit sheet is working on. id null means adding a new one. */
type Editing =
  | { kind: "areas"; id: string | null; name: string }
  | { kind: "items"; id: string | null; name: string; unit: ItemUnit; isActive: boolean }
  | { kind: "issues"; id: string | null; name: string; isActive: boolean };

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("areas");
  const [areas, setAreas] = useState<AreaRow[] | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [issues, setIssues] = useState<IssueType[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [a, i, t] = await Promise.all([listAreas(), listItems(), listIssueTypes()]);
    setAreas(a);
    setItems(i);
    setIssues(t);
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
        ? { kind: "areas", id: null, name: "" }
        : tab === "items"
          ? { kind: "items", id: null, name: "", unit: "nos", isActive: true }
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
    if (editing.kind === "areas") return run(() => saveArea(editing.id, name), `${name} ${verb}.`);
    if (editing.kind === "items") {
      return run(
        () => saveItem(editing.id, { name, unit: editing.unit, isActive: editing.isActive }),
        `${name} ${verb}.`,
      );
    }
    return run(() => saveIssueType(editing.id, { name, isActive: editing.isActive }), `${name} ${verb}.`);
  };

  const current = TABS.find((t) => t.key === tab)!;
  const addLabel = tab === "areas" ? "Add area" : tab === "items" ? "Add item" : "Add complaint type";
  const kindLabel = editing?.kind === "areas" ? "area" : editing?.kind === "items" ? "item" : "complaint type";

  return (
    <>
      <PageHeader title="Settings" subtitle="Lists used across the app" />
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 lg:px-6">
        <div className="grid grid-cols-3 rounded-xl bg-surface-2 p-1" role="tablist">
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

        <p className="mt-4 px-1 text-[15px] text-muted">{current.help}</p>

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
                subtitle={`${a.customers} customer${a.customers === 1 ? "" : "s"}, ${a.fieldStaff} field staff`}
                onClick={() => open({ kind: "areas", id: a.id, name: a.name })}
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
                placeholder={editing.kind === "areas" ? "e.g. Lake Road" : editing.kind === "items" ? "e.g. Patch cord" : "e.g. Router not working"}
              />
            </label>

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
                    Untick to hide it from new {editing.kind === "items" ? "item entries" : "tickets"}. Past tickets keep it.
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
  onClick,
}: {
  title: string;
  subtitle?: string;
  hidden?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-surface-2 lg:hover:bg-surface-2">
      <span className="min-w-0 flex-1">
        <span className={`block font-semibold ${hidden ? "text-muted" : ""}`}>{title}</span>
        {subtitle && <span className="block text-sm text-muted">{subtitle}</span>}
      </span>
      {hidden && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">Not in use</span>}
      <ChevronRight className="size-5 shrink-0 text-muted/60" />
    </button>
  );
}
