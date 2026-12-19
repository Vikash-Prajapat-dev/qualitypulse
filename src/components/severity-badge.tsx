import type { Severity } from "@prisma/client";

import { cn } from "@/lib/utils";

const styles: Record<Severity, string> = {
  NEAR_MISS: "bg-accent text-accent-foreground",
  NO_HARM: "bg-accent text-accent-foreground",
  MINOR: "bg-amber-100 text-amber-900",
  MODERATE: "bg-orange-100 text-orange-900",
  MAJOR: "bg-red-100 text-red-900",
  SENTINEL: "bg-red-700 text-white",
};

export function SeverityBadge({ severity, label }: { severity: Severity; label: string }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", styles[severity])}>
      {label}
    </span>
  );
}
