"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/** Slides up from the bottom on phones; shows as a centered dialog on desktop. */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Pages pass a new onClose on every render (e.g. each keystroke in a field
  // inside the sheet). Reading it from a ref keeps the effect below tied to
  // opening only, so it doesn't run again and pull focus out of the field.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Focus the sheet once when it opens, unless a field inside already took
    // focus (autoFocus), so keyboard users start inside the sheet.
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  // Rendered at the end of <body>: a sheet opened from inside a sticky,
  // blurred header would otherwise be clipped to that header.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center" role="dialog" aria-modal aria-label={title}>
      <div className="absolute inset-0 bg-black/40 [animation:fade-in_150ms_ease-out]" onClick={() => onCloseRef.current()} />
      <div
        ref={ref}
        tabIndex={-1}
        className="relative max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-surface pb-safe shadow-2xl outline-none [animation:sheet-up_220ms_cubic-bezier(.2,.8,.2,1)] lg:max-w-md lg:rounded-3xl lg:pb-0 lg:[animation:fade-in_150ms_ease-out]"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line lg:hidden" />
        <div className="flex items-center justify-between px-5 pb-1 pt-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            className="grid size-10 place-items-center rounded-full text-muted active:bg-surface-2"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="px-5 pb-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
