"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { Button, ErrorNote } from "@/components/ui";

// Mock login: any 10-digit mobile number and password works; pick which demo
// role to open. Later this calls
//   supabase.auth.signInWithPassword({ phone: "+91" + mobile, password })
// and redirects by the role stored in the user's profile, so the demo picker
// goes away. No SMS is sent: staff accounts are created already confirmed.
export default function LoginPage() {
  const router = useRouter();
  const [mobile, setMobile] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoRole, setDemoRole] = useState<"field" | "office" | "admin">("field");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mobile.replace(/\D/g, "").length !== 10) return setError("Enter your 10-digit mobile number.");
    if (!password) return setError("Enter your password.");
    setLoading(true);
    await new Promise((r) => setTimeout(r, 400));
    router.replace(`/${demoRole}`);
  };

  return (
    <main className="flex min-h-dvh flex-col px-6 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        <span className="grid size-14 place-items-center rounded-2xl bg-primary text-2xl font-bold text-primary-ink">
          {APP_NAME.slice(0, 1)}
        </span>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Sign in to {APP_NAME}</h1>
        <p className="mt-2 text-[15px] text-muted">Use your mobile number and the password from your admin.</p>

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
            <button type="button" onClick={() => setForgotOpen((v) => !v)} className="min-h-10 text-[15px] font-semibold text-primary">
              Forgot password?
            </button>
            {forgotOpen && (
              <p className="rounded-xl bg-primary-soft px-4 py-3 text-left text-[15px] text-ink">
                Ask your admin to set a new password for you. They can share it with you on WhatsApp or SMS.
              </p>
            )}
          </div>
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
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit" className="w-full text-[17px]" loading={loading}>
            Sign in
          </Button>
        </form>
      </div>
    </main>
  );
}
