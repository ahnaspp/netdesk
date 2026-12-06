"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

/**
 * Sticky app bar. With `backHref`, shows a back button like a native app.
 * Large titles are used on top-level tabs, compact ones on detail screens.
 */
export function PageHeader({
  title,
  subtitle,
  detail,
  backHref,
  right,
  wide,
}: {
  title: string;
  subtitle?: string;
  /** An optional second line under the subtitle, such as a landline ID. */
  detail?: string;
  backHref?: string;
  right?: React.ReactNode;
  /** Use the wider content width of the office screens. */
  wide?: boolean;
}) {
  const router = useRouter();
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else if (backHref) router.push(backHref);
  };

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/90 pt-safe backdrop-blur">
      <div className={`mx-auto flex min-h-14 ${wide ? "max-w-6xl" : "max-w-3xl"} items-center gap-1 ${backHref ? "px-2 lg:px-4" : "px-4 lg:px-6"}`}>
        {backHref ? (
          <button
            type="button"
            onClick={goBack}
            className="grid size-11 shrink-0 place-items-center rounded-full text-primary active:bg-primary-soft"
            aria-label="Back"
          >
            <ChevronLeft className="size-7" />
          </button>
        ) : null}
        <div className="min-w-0 flex-1 py-2">
          <h1 className={`truncate font-semibold tracking-tight ${backHref ? "text-[17px]" : "text-2xl"}`}>
            {title}
          </h1>
          {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
          {detail && <p className="truncate font-mono text-sm tabular-nums text-muted">{detail}</p>}
        </div>
        {right && <div className="-mr-2 shrink-0">{right}</div>}
      </div>
    </header>
  );
}
