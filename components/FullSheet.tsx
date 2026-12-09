"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/**
 * A full-screen panel on phones (a centred dialog on desktop) for longer
 * forms such as Finish work: header, scrolling body and a fixed footer.
 */
export function FullSheet({
  open,
  onClose,
  title,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 lg:flex lg:items-center lg:justify-center lg:bg-black/40 lg:p-8"
      onClick={(e) => e.target === e.currentTarget && closeRef.current()}
    >
      <div
        role="dialog"
        aria-modal
        aria-label={title}
        className="flex h-full w-full flex-col bg-bg [animation:sheet-up_220ms_cubic-bezier(.2,.8,.2,1)] lg:h-auto lg:max-h-full lg:max-w-lg lg:rounded-3xl lg:shadow-2xl lg:[animation:fade-in_150ms_ease-out]"
      >
        <div className="flex items-center gap-1 border-b border-line bg-surface px-2 pt-safe lg:rounded-t-3xl">
          <button
            type="button"
            onClick={() => closeRef.current()}
            className="grid size-11 place-items-center rounded-full text-muted active:bg-surface-2"
            aria-label="Close"
          >
            <X className="size-6" />
          </button>
          <h2 className="py-3.5 text-[17px] font-semibold">{title}</h2>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        <div className="border-t border-line bg-surface px-4 py-3 pb-safe lg:rounded-b-3xl">{footer}</div>
      </div>
    </div>
  );
}
