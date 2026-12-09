import { Check, X } from "lucide-react";

import { useSharedConversation } from "@/hooks/useSharedConversation";

/**
 * Kin's on-screen confirmation: a discreet frosted prompt for each
 * consequential action Kin has queued. Nothing runs until the person approves
 * here; declining discards it. The real result is reported back into the
 * conversation by the shared controller. Never shown during an Exhibition.
 */
export default function KinConfirmation() {
  const { controller, exhibition } = useSharedConversation();
  const actions = controller.kinPendingActions;
  const deciding = controller.kinDecidingId;
  const action = actions[0];
  if (exhibition || !action) return null;

  const busy = deciding !== null;
  const remaining = actions.length - 1;
  const kinName = controller.kinName || "Kin";

  return (
    <aside
      data-ocid="kin.confirmation"
      aria-live="polite"
      aria-label={`${kinName} is asking for your approval`}
      className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex justify-center px-4 md:bottom-32"
    >
      <div className="sov-glass-panel pointer-events-auto flex w-full max-w-sm flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="sov-glass-pill" data-tone="warn">
            Needs your approval
          </span>
          {remaining > 0 && (
            <span className="sov-glass-muted text-xs">+{remaining} more</span>
          )}
        </div>
        <p className="text-sm leading-relaxed">
          <span className="sov-glass-muted">{kinName} would like to </span>
          <span className="font-medium">{action.summary}</span>
        </p>
        <p className="sov-glass-muted text-xs">
          Nothing happens until you approve.
        </p>
        <div className="flex gap-2 border-t pt-3 sov-glass-divider">
          <button
            type="button"
            data-ocid="kin.confirmation.decline_button"
            disabled={busy}
            onClick={() => controller.declineKinPendingAction(action)}
            className="sov-glass flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-sm transition-smooth disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <X aria-hidden="true" className="size-4" />
            Decline
          </button>
          <button
            type="button"
            data-ocid="kin.confirmation.confirm_button"
            disabled={busy}
            onClick={() => controller.approveKinPendingAction(action)}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-smooth hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Check aria-hidden="true" className="size-4" />
            {deciding === action.id ? "Working…" : "Approve"}
          </button>
        </div>
      </div>
    </aside>
  );
}
