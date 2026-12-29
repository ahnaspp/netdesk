import { Cable, MessageCircleQuestion, Router, Wrench } from "lucide-react";
import type { TicketType } from "@/lib/types";

const map = {
  installation: { Icon: Router, cls: "bg-primary-soft text-primary" },
  complaint: { Icon: Wrench, cls: "bg-red-soft text-red" },
  enquiry: { Icon: MessageCircleQuestion, cls: "bg-surface-2 text-muted" },
  provision: { Icon: Cable, cls: "bg-orange-500/10 text-orange-700 dark:text-orange-300" },
} as const;

export function TicketTypeIcon({ type, size = "md" }: { type: TicketType; size?: "md" | "lg" }) {
  const { Icon, cls } = map[type];
  const box = size === "lg" ? "size-12 rounded-xl" : "size-10 rounded-lg";
  const icon = size === "lg" ? "size-6" : "size-5";
  return (
    <span className={`grid shrink-0 place-items-center ${box} ${cls}`} aria-hidden>
      <Icon className={icon} />
    </span>
  );
}
