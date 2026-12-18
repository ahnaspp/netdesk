"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { checkSession, HOME, REASON_TEXT, signIn, type SignOutReason } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/supabase/config";
import { Eye, EyeOff } from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { Button, ErrorNote } from "@/components/ui";

// With Supabase: signs in with mobile number and password, makes this the only
// signed-in device, and opens the user's section. Already signed in: goes
// straight there. Without Supabase (sample data): any 10-digit number and
// password works, and a demo picker chooses the section.
export default function LoginPage() {
  const router = useRouter();
  const [mobile, setMobile] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoRole, setDemoRole] = useState<"field" | "office" | "admin">("field");
  // Why they were signed out, e.g. "You signed in on another device."
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseEnabled) return;
    const reason = new URLSearchParams(window.location.search).get("reason") as SignOutReason | null;
    if (reason && REASON_TEXT[reason]) {
      setNotice(REASON_TEXT[reason]);
      return;
    }
    checkSession().then(({ reason: r, role }) => {
      if (!r && role) router.replace(HOME[role]);
    });
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mobile.replace(/\D/g, "").length !== 10) return setError("Enter your 10-digit mobile number.");
    if (!password) return setError("Enter your password.");
    setLoading(true);
    if (!supabaseEnabled) {
      await new Promise((r) => setTimeout(r, 400));
      router.replace(`/${demoRole}`);
      return;
    }
    try {
      router.replace(await signIn(mobile.replace(/\D/g, ""), password));
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col px-6 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        <span className="grid size-14 place-items-center rounded-2xl bg-primary text-2xl font-bold text-primary-ink">
          {APP_NAME.slice(0, 1)}
        </span>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Sign in to {APP_NAME}</h1>

        {notice && (
          <p className="mt-6 rounded-xl bg-amber-soft px-4 py-3 text-[15px] font-medium text-amber-ink" role="status">
            {notice}
          </p>
        )}

        <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
          <label className="block">
            <span className="text-[15px] font-medium">Mobile number</span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="username"
              maxLength={10}
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
              className="mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 text-[17px] tabular-nums tracking-wide outline-none focus:border-primary"
            />
          </label>
          <label className="block">
            <span className="text-[15px] font-medium">Password</span>
            <span className="relative mt-1.5 block">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-xl border border-line bg-surface pl-4 pr-12 outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </span>
          </label>
          <div className="-mt-1 text-right">
            <button
              type="button"
              onClick={() => setForgotOpen((v) => !v)}
              className="min-h-10 text-[15px] font-semibold text-primary"
            >
              Forgot password?
            </button>
            {forgotOpen && (
              <p className="rounded-xl bg-primary-soft px-4 py-3 text-left text-[15px] text-ink">
                Contact your admin for a new password.
              </p>
            )}
          </div>
          {!supabaseEnabled && (
            <fieldset className="rounded-xl border border-dashed border-line p-3">
              <legend className="px-1 text-sm text-muted">Demo only: open the app as</legend>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ["field", "Field staff"],
                    ["office", "Office staff"],
                    ["admin", "Admin"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={demoRole === k}
                    onClick={() => setDemoRole(k)}
                    className={`min-h-11 rounded-lg text-[15px] font-semibold ${
                      demoRole === k ? "bg-primary-soft text-primary" : "text-muted"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit" className="w-full text-[17px]" loading={loading}>
            Sign in
          </Button>
        </form>
      </div>
    </main>
  );
}
