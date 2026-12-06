import { Loader2 } from "lucide-react";

type ButtonVariant = "primary" | "secondary" | "success" | "ghost" | "danger" | "danger-ghost";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-ink active:brightness-95",
  success: "bg-green text-white dark:text-[#04170e] active:brightness-95",
  secondary: "border border-line bg-surface text-ink active:bg-surface-2",
  ghost: "text-primary active:bg-primary-soft",
  danger: "bg-red text-white dark:text-[#2b0b07] active:brightness-95",
  "danger-ghost": "text-red active:bg-red-soft",
};

export function Button({
  variant = "primary",
  loading,
  className = "",
  children,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      {loading && <Loader2 className="size-5 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <section className={`rounded-2xl border border-line bg-surface ${className}`}>{children}</section>;
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 mt-6 px-1 text-[15px] font-semibold text-muted">{children}</h2>;
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-36 animate-pulse rounded-2xl border border-line bg-surface" />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body?: string;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-full bg-surface text-muted">{icon}</div>
      <p className="text-lg font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-xs text-[15px] text-muted">{body}</p>}
    </div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-red-soft px-4 py-3 text-[15px] text-red">
      {children}
    </p>
  );
}
