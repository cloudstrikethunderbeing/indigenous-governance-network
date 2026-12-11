import { Loader2, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  type CollectiveError,
  type NationId,
  type NationMember,
  PermissionCheckOutcome,
  type ShareRecipientKind,
  type ShareResourceKind,
} from "@/backend";
import PermissionCheckResult from "@/components/os/collective/PermissionCheckResult";
import {
  useCheckSharePermission,
  useShareResource,
} from "@/hooks/useCollective";
import { useNationMembers } from "@/hooks/useSovereign";

/** The resource being shared, as the file browser knows it. */
export interface ShareTarget {
  resourceKind: ShareResourceKind;
  resourceId: bigint;
  name: string;
}

type RecipientMode = "member" | "nation";

/**
 * The share sheet for one Nation file or document. Before anything is sent the
 * canister re-checks the recipient's identity, membership, authority and the
 * resource-specific permission, and the result is shown in plain language. A
 * denied check blocks the share outright — no partial access is ever granted.
 * A cross-Nation share additionally requires an authorized member of the owning
 * Nation, which the canister enforces and reports back here.
 */
export default function ShareDialog({
  open,
  nationId,
  target,
  onClose,
}: {
  open: boolean;
  nationId: NationId;
  target: ShareTarget;
  onClose: () => void;
}) {
  const membersQuery = useNationMembers(nationId);
  const checkPermission = useCheckSharePermission();
  const shareResource = useShareResource();

  const [mode, setMode] = useState<RecipientMode>("member");
  const [memberKey, setMemberKey] = useState<string>("");
  const [nationKey, setNationKey] = useState<string>("");
  const [check, setCheck] = useState<{
    outcome: PermissionCheckOutcome;
    reason: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const closeRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  const members = useMemo<NationMember[]>(
    () => membersQuery.data ?? [],
    [membersQuery.data],
  );

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const selectedMember = members.find(
    (member) => member.member.toString() === memberKey,
  );

  function buildRecipient(): ShareRecipientKind | null {
    if (mode === "member") {
      if (!selectedMember) return null;
      return { __kind__: "member", member: selectedMember.member };
    }
    const trimmed = nationKey.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    return { __kind__: "nation", nation: BigInt(trimmed) };
  }

  function recipientLabel(): string {
    if (mode === "member") {
      return selectedMember?.displayName ?? "this member";
    }
    return `Nation #${nationKey.trim()}`;
  }

  function handleCheck() {
    const recipient = buildRecipient();
    if (!recipient) return;
    setError(null);
    setCheck(null);
    checkPermission.mutate(
      {
        nation: nationId,
        resourceKind: target.resourceKind,
        resourceId: target.resourceId,
        recipient,
      },
      {
        onSuccess: (outcome) => {
          setCheck({
            outcome,
            reason:
              outcome === PermissionCheckOutcome.allowed
                ? `${recipientLabel()} can receive “${target.name}”. You can share it now.`
                : `${recipientLabel()} cannot receive “${target.name}”. No access has been granted.`,
          });
        },
        onError: () =>
          setError("The permission check could not be completed. Try again."),
      },
    );
  }

  function handleShare() {
    const recipient = buildRecipient();
    if (!recipient) return;
    setError(null);
    shareResource.mutate(
      {
        nation: nationId,
        resourceKind: target.resourceKind,
        resourceId: target.resourceId,
        recipient,
      },
      {
        onSuccess: (result) => {
          if (result.__kind__ === "ok") {
            setDone(true);
          } else {
            setError(shareErrorMessage(result.err));
          }
        },
        onError: () => setError("The share could not be sent. Try again."),
      },
    );
  }

  const canCheck = buildRecipient() !== null && !checkPermission.isPending;
  const canShare =
    check?.outcome === PermissionCheckOutcome.allowed &&
    !shareResource.isPending;

  return (
    <dialog
      open
      data-ocid="collective.share_dialog"
      aria-label={`Share ${target.name}`}
      className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-transparent p-4"
    >
      <button
        type="button"
        aria-label="Close"
        data-ocid="collective.share_dialog.scrim"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-foreground/40 backdrop-blur-sm"
      />
      <div className="relative z-10 flex max-h-[min(90dvh,calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom)))] w-full max-w-md flex-col overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-stamp text-accent">Share</p>
            <h3 className="truncate font-display text-lg font-medium text-foreground">
              {target.name}
            </h3>
          </div>
          <button
            ref={closeRef}
            type="button"
            data-ocid="collective.share_dialog.close_button"
            aria-label="Close share sheet"
            onClick={onClose}
            className="os-focus-ring flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-smooth hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {done ? (
          <div
            data-ocid="collective.share_dialog.success_state"
            className="mt-5 space-y-3 rounded-lg border border-[oklch(var(--os2-live)/0.4)] bg-[oklch(var(--os2-live)/0.1)] p-4"
          >
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <ShieldCheck
                className="size-5 text-[oklch(var(--os2-live))]"
                aria-hidden="true"
              />
              Shared with {recipientLabel()}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              They can now open “{target.name}”. You can withdraw access at any
              time from the file's share list.
            </p>
            <button
              type="button"
              data-ocid="collective.share_dialog.done_button"
              onClick={onClose}
              className="os-focus-ring inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-smooth hover:opacity-90"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-muted-foreground">
                Share with
              </legend>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-ocid="collective.share_dialog.member_tab"
                  aria-pressed={mode === "member"}
                  onClick={() => {
                    setMode("member");
                    setCheck(null);
                  }}
                  className={`os-focus-ring min-h-[44px] rounded-lg border px-3 py-2 text-sm font-medium transition-smooth ${
                    mode === "member"
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  A member
                </button>
                <button
                  type="button"
                  data-ocid="collective.share_dialog.nation_tab"
                  aria-pressed={mode === "nation"}
                  onClick={() => {
                    setMode("nation");
                    setCheck(null);
                  }}
                  className={`os-focus-ring min-h-[44px] rounded-lg border px-3 py-2 text-sm font-medium transition-smooth ${
                    mode === "nation"
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Another Nation
                </button>
              </div>
            </fieldset>

            {mode === "member" ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Member
                </span>
                <select
                  data-ocid="collective.share_dialog.member_select"
                  value={memberKey}
                  onChange={(event) => {
                    setMemberKey(event.target.value);
                    setCheck(null);
                  }}
                  className="min-h-[44px] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Choose a member…</option>
                  {members.map((member) => (
                    <option
                      key={member.member.toString()}
                      value={member.member.toString()}
                    >
                      {member.displayName} · {member.roleLabel}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Nation number
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  data-ocid="collective.share_dialog.nation_input"
                  value={nationKey}
                  onChange={(event) => {
                    setNationKey(event.target.value);
                    setCheck(null);
                  }}
                  placeholder="e.g. 12"
                  className="min-h-[44px] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  A cross-Nation share needs an authorized member of this Nation
                  to approve it. The check below confirms that first.
                </span>
              </label>
            )}

            {error ? (
              <p
                data-ocid="collective.share_dialog.error_state"
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground"
              >
                {error}
              </p>
            ) : null}

            {check ? (
              <PermissionCheckResult
                outcome={check.outcome}
                reason={check.reason}
              />
            ) : null}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                data-ocid="collective.share_dialog.cancel_button"
                onClick={onClose}
                className="os-focus-ring inline-flex min-h-[44px] items-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-smooth hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                data-ocid="collective.share_dialog.check_button"
                onClick={handleCheck}
                disabled={!canCheck}
                className="os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-smooth hover:bg-muted disabled:opacity-60"
              >
                {checkPermission.isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                Check permission
              </button>
              <button
                type="button"
                data-ocid="collective.share_dialog.share_button"
                onClick={handleShare}
                disabled={!canShare}
                className="os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-smooth hover:opacity-90 disabled:opacity-60"
              >
                {shareResource.isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                Share
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

/** Plain-language explanation for a refused share. */
function shareErrorMessage(err: CollectiveError): string {
  switch (err.__kind__) {
    case "noteTooLong":
      return `The note is too long. Keep it under ${err.noteTooLong.toString()} characters.`;
    case "titleTooLong":
      return `The title is too long. Keep it under ${err.titleTooLong.toString()} characters.`;
    case "bodyTooLong":
      return `The message is too long. Keep it under ${err.bodyTooLong.toString()} characters.`;
    case "descriptionTooLong":
      return `The description is too long. Keep it under ${err.descriptionTooLong.toString()} characters.`;
    case "labelTooLong":
      return `The label is too long. Keep it under ${err.labelTooLong.toString()} characters.`;
    case "permissionDenied":
      return "The recipient does not have permission to receive this. No access was granted.";
    case "notAuthorized":
      return "You are not authorized to share this. Ask an authorized member of the Nation.";
    case "invalidRecipient":
      return "That recipient could not be found. Check the member or Nation and try again.";
    case "notNationMember":
      return "You must be a member of this Nation to share its files.";
    case "unknownNation":
      return "That Nation could not be found.";
    default:
      return "The share could not be sent. No access was granted.";
  }
}
