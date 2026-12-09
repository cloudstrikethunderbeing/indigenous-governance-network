import { CheckCircle2, ShieldAlert } from "lucide-react";

import { PermissionCheckOutcome } from "@/backend";
import { cn } from "@/lib/utils";

/**
 * The permission-check result block. It states plainly whether a recipient may
 * receive a resource, and why, so a share is never sent on an assumption. The
 * canister is the authority; this block only reports its answer.
 */
export default function PermissionCheckResult({
  outcome,
  reason,
  className,
}: {
  outcome: PermissionCheckOutcome;
  reason: string;
  className?: string;
}) {
  const allowed = outcome === PermissionCheckOutcome.allowed;
  const Icon = allowed ? CheckCircle2 : ShieldAlert;
  return (
    <div
      data-ocid={`collective.permission_check.${outcome}`}
      className={cn(
        "flex items-start gap-3 rounded-lg border p-3",
        allowed
          ? "border-[oklch(var(--os2-live)/0.4)] bg-[oklch(var(--os2-live)/0.1)]"
          : "border-[oklch(var(--os2-gold)/0.45)] bg-[oklch(var(--os2-gold)/0.1)]",
        className,
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 size-5 shrink-0",
          allowed
            ? "text-[oklch(var(--os2-live))]"
            : "text-[oklch(var(--os2-gold))]",
        )}
        aria-hidden="true"
      />
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-medium text-[oklch(var(--os2-foreground))]">
          {allowed ? "Sharing allowed" : "Sharing not allowed"}
        </p>
        <p className="text-xs leading-relaxed text-[oklch(var(--os2-muted))]">
          {reason}
        </p>
      </div>
    </div>
  );
}
