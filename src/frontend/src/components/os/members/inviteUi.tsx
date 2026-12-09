import {
  InvitationPurpose,
  InvitationStatus,
  ShareResourceKind,
  type WorkspacePermission,
} from "@/backend";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

/**
 * Shared styling and small helpers for the Invite section. Colours come from
 * the existing shell and sov status tokens only.
 */

export const inviteFieldClass =
  "os-focus-ring min-h-[44px] w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground";

export const inviteLabelClass =
  "mb-1 block text-xs font-medium text-muted-foreground";

export const invitePrimaryButtonClass =
  "os-focus-ring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 active:scale-[0.98] disabled:opacity-50";

export const inviteQuietButtonClass =
  "os-focus-ring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium text-foreground transition-smooth hover:bg-muted active:scale-[0.98] disabled:opacity-50";

export const inviteDangerButtonClass =
  "os-focus-ring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-destructive/50 px-3 text-sm font-medium text-destructive transition-smooth hover:bg-destructive/10 active:scale-[0.98] disabled:opacity-50";

export const PURPOSE_LABEL: Record<InvitationPurpose, string> = {
  [InvitationPurpose.introduction]: "Personal introduction",
  [InvitationPurpose.workspaceCollaborator]: "Workspace collaborator",
};

const STATUS_LABEL: Record<InvitationStatus, string> = {
  [InvitationStatus.pending]: "Pending",
  [InvitationStatus.accepted]: "Accepted",
  [InvitationStatus.expired]: "Expired",
  [InvitationStatus.revoked]: "Revoked",
};

const STATUS_TOKEN: Record<InvitationStatus, string> = {
  [InvitationStatus.pending]:
    "border-[oklch(var(--sov-status-scheduled)/0.5)] text-[oklch(var(--sov-status-scheduled))]",
  [InvitationStatus.accepted]:
    "border-[oklch(var(--sov-status-delivered)/0.5)] text-[oklch(var(--sov-status-delivered))]",
  [InvitationStatus.expired]:
    "border-[oklch(var(--sov-status-missed)/0.5)] text-[oklch(var(--sov-status-missed))]",
  [InvitationStatus.revoked]:
    "border-[oklch(var(--sov-status-cancelled)/0.5)] text-[oklch(var(--sov-status-cancelled))]",
};

/** A status chip: the text always carries the status, never colour alone. */
export function InvitationStatusChip({ status }: { status: InvitationStatus }) {
  return (
    <span
      className={`inline-flex min-h-[22px] shrink-0 items-center whitespace-nowrap rounded-full border px-2 font-mono text-[0.62rem] font-semibold uppercase tracking-[0.1em] ${STATUS_TOKEN[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

const KIND_NOUN: Record<ShareResourceKind, [string, string]> = {
  [ShareResourceKind.file]: ["file", "files"],
  [ShareResourceKind.document]: ["document", "documents"],
  [ShareResourceKind.project]: ["project", "projects"],
  [ShareResourceKind.task]: ["task", "tasks"],
  [ShareResourceKind.conversation]: ["conversation", "conversations"],
};

/** "2 documents and 1 file", or a plain no-items sentence. */
export function describePermissions(
  permissions: WorkspacePermission[],
): string {
  if (permissions.length === 0) return "No specific items — workspace only";
  const counts = new Map<ShareResourceKind, number>();
  for (const permission of permissions) {
    counts.set(
      permission.resourceKind,
      (counts.get(permission.resourceKind) ?? 0) + 1,
    );
  }
  const parts = [...counts.entries()].map(([kind, count]) => {
    const [one, many] = KIND_NOUN[kind];
    return `${count} ${count === 1 ? one : many}`;
  });
  return parts.length > 1
    ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`
    : parts[0];
}

/** A stable key for one permission. */
export function permissionKey(permission: WorkspacePermission): string {
  return `${permission.resourceKind}:${permission.resourceId.toString()}`;
}

/** A read-only link with a 44px copy button. */
export function CopyLinkField({
  value,
  label,
  ocid,
}: {
  value: string;
  label: string;
  ocid: string;
}) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy() {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="min-w-0">
      <p className={inviteLabelClass}>{label}</p>
      <div className="flex min-w-0 items-stretch gap-2">
        <input
          readOnly
          value={value}
          aria-label={label}
          data-ocid={`${ocid}.input`}
          onFocus={(event) => event.currentTarget.select()}
          className={`${inviteFieldClass} min-w-0 flex-1 truncate font-mono text-xs`}
        />
        <button
          type="button"
          data-ocid={`${ocid}.button`}
          onClick={() => void copy()}
          aria-label={`Copy ${label.toLowerCase()}`}
          className={`${inviteQuietButtonClass} shrink-0`}
        >
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      {failed ? (
        <p className="mt-1 text-xs text-muted-foreground">
          Copying isn't allowed here — select the text and copy it yourself.
        </p>
      ) : null}
    </div>
  );
}
