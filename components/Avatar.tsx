import { initials } from "@/lib/format";

export function Avatar({ name, muted, small }: { name: string; muted?: boolean; small?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${small ? "size-9 text-sm" : "size-12"} ${
        muted ? "bg-surface-2 text-muted" : "bg-primary-soft text-primary"
      }`}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
