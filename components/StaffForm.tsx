"use client";

import { useEffect, useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { listAreas } from "@/lib/data/admin";
import type { StaffInput } from "@/lib/data/admin";
import { roleLabel } from "@/lib/format";
import type { Area, Role } from "@/lib/types";
import { Button, Card, ErrorNote } from "@/components/ui";

export const inputCls =
  "mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 outline-none focus:border-primary disabled:bg-surface-2 disabled:text-muted";

const ROLES: Role[] = ["field_staff", "office_staff", "admin"];

/** A readable temporary password, e.g. "kemo-4821-tavi". */
export function generatePassword() {
  const c = "bdfgkmnprstv";
  const v = "aeiou";
  const r = new Uint32Array(9);
  crypto.getRandomValues(r);
  const syl = (i: number) =>
    c[r[i] % c.length] + v[r[i + 1] % v.length] + c[r[i + 2] % c.length] + v[r[i + 3] % v.length];
  return `${syl(0)}-${1000 + (r[4] % 9000)}-${syl(5)}`;
}

export function PasswordField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* Clipboard can be blocked; the password is visible to copy by hand. */
    }
  };
  return (
    <label className="block">
      <span className="text-[15px] font-medium">Temporary password</span>
      <div className="mt-1.5 flex gap-2">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="new-password"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 font-mono outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={() => onChange(generatePassword())}
          className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-surface text-primary"
          aria-label="Make a new password"
        >
          <RefreshCw className="size-5" />
        </button>
        <button
          type="button"
          onClick={copy}
          className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-surface text-primary"
          aria-label="Copy password"
        >
          <Copy className="size-5" />
        </button>
      </div>
      <span className="mt-1.5 block text-sm text-muted">{copied ? "Copied." : "Minimum 8 characters."}</span>
    </label>
  );
}

export function StaffForm({
  initial,
  withPassword,
  lockRole,
  fieldOnly,
  submitLabel,
  onSubmit,
}: {
  initial?: StaffInput;
  withPassword?: boolean;
  /** Admins can't change their own role. */
  lockRole?: boolean;
  /** Office staff add and edit field staff only, so there's no role choice. */
  fieldOnly?: boolean;
  submitLabel: string;
  onSubmit: (input: StaffInput & { password: string }) => Promise<void>;
}) {
  const [areas, setAreas] = useState<Area[]>([]);
  const [form, setForm] = useState<StaffInput>(
    initial ?? { fullName: "", email: "", phone: "", role: "field_staff", areaId: null },
  );
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listAreas().then(setAreas);
    if (withPassword) setPassword(generatePassword());
  }, [withPassword]);

  const set = <K extends keyof StaffInput>(k: K, v: StaffInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ ...form, password });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Card className="p-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <label className="block lg:col-span-2">
            <span className="text-[15px] font-medium">Full name</span>
            <input
              value={form.fullName}
              onChange={(e) => set("fullName", e.target.value)}
              autoCapitalize="words"
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="text-[15px] font-medium">Mobile number</span>
            <input
              type="tel"
              inputMode="numeric"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </label>
          <label className="block">
            <span className="text-[15px] font-medium">Email (optional)</span>
            <input
              type="email"
              inputMode="email"
              autoCapitalize="none"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              className={inputCls}
            />
          </label>
        </div>
      </Card>

      {!fieldOnly && (
        <>
          <h2 className="mb-2 mt-6 px-1 text-[15px] font-semibold text-muted">Role</h2>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Role">
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={form.role === r}
                disabled={lockRole && form.role !== r}
                onClick={() => set("role", r)}
                className={`min-h-12 rounded-xl border-2 px-4 py-3 text-left disabled:opacity-40 ${
                  form.role === r ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
                }`}
              >
                <span className="block font-semibold">{roleLabel[r]}</span>
              </button>
            ))}
          </div>
          {lockRole && <p className="mt-2 px-1 text-sm text-muted">You can&rsquo;t change your own role.</p>}
        </>
      )}

      {form.role === "field_staff" && (
        <label className="mt-4 block">
          <span className="text-[15px] font-medium">Area</span>
          <select
            value={form.areaId ?? ""}
            onChange={(e) => set("areaId", e.target.value || null)}
            className={`${inputCls} lg:max-w-sm`}
          >
            <option value="">Choose area</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {withPassword && (
        <>
          <h2 className="mb-2 mt-6 px-1 text-[15px] font-semibold text-muted">Sign-in</h2>
          <Card className="p-4">
            <PasswordField value={password} onChange={setPassword} />
          </Card>
        </>
      )}

      {error && (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <Button type="submit" loading={saving} className="mt-6 w-full text-[17px] lg:w-auto lg:min-w-60">
        {submitLabel}
      </Button>
    </form>
  );
}
