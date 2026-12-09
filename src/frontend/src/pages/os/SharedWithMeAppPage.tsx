import { FileText, Inbox, Loader2, ShieldOff } from "lucide-react";
import { useMemo, useState } from "react";

import type { ShareResourceKind, SharedWithMeItem, Timestamp } from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { useRevokeShare, useSharedWithMe } from "@/hooks/useCollective";

const resourceLabel: Record<ShareResourceKind, string> = {
  file: "File",
  document: "Document",
  task: "Task",
  conversation: "Conversation",
  project: "Project",
};

/** A short absolute date, e.g. "Apr 11, 2026". */
function formatDate(timestamp: Timestamp): string {
  const date = new Date(Number(timestamp / 1_000_000n));
  if (Number.isNaN(date.getTime())) return "Date not recorded";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * The Shared with me screen: every file, document, task, conversation or
 * project another member or Nation has shared with the caller. Withdrawing a
 * share revokes access immediately, and the item leaves this list.
 */
export default function SharedWithMeAppPage() {
  const sharedQuery = useSharedWithMe();
  const revokeShare = useRevokeShare();
  const [revokingId, setRevokingId] = useState<bigint | null>(null);
  const [error, setError] = useState<string | null>(null);

  const items = useMemo<SharedWithMeItem[]>(
    () => sharedQuery.data ?? [],
    [sharedQuery.data],
  );

  function handleRevoke(item: SharedWithMeItem) {
    setError(null);
    setRevokingId(item.shareId);
    revokeShare.mutate(item.shareId, {
      onSuccess: (result) => {
        setRevokingId(null);
        if (result.__kind__ === "err") {
          setError(
            result.err.__kind__ === "alreadyRevoked"
              ? "This share was already withdrawn."
              : "Access could not be withdrawn. Try again.",
          );
        }
      },
      onError: () => {
        setRevokingId(null);
        setError("Access could not be withdrawn. Try again.");
      },
    });
  }

  return (
    <OsAppPage appKey="shared-with-me">
      <div className="space-y-5">
        <header className="space-y-2">
          <p className="text-stamp text-accent">Shared with me</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
            Shared with you
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Files, documents and other records other members or Nations have
            shared with you. Withdrawing a share removes your access right away.
          </p>
          <div className="rule-accent" />
        </header>

        {error ? (
          <p
            data-ocid="os.shared_with_me.error_state"
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground"
          >
            {error}
          </p>
        ) : null}

        {sharedQuery.isLoading ? (
          <div
            data-ocid="os.shared_with_me.loading_state"
            className="space-y-2"
            aria-busy="true"
          >
            {Array.from({ length: 3 }, (_, i) => `skeleton-${i}`).map((id) => (
              <div
                key={id}
                className="h-16 animate-pulse rounded-lg bg-muted/40"
              />
            ))}
          </div>
        ) : sharedQuery.isError ? (
          <div
            data-ocid="os.shared_with_me.load_error_state"
            role="alert"
            className="shell-panel space-y-3 p-5"
          >
            <p className="font-display text-base font-medium text-foreground">
              Shared items could not be loaded.
            </p>
            <button
              type="button"
              data-ocid="os.shared_with_me.retry_button"
              onClick={() => void sharedQuery.refetch()}
              className="os-focus-ring inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-smooth hover:opacity-90"
            >
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div
            data-ocid="os.shared_with_me.empty_state"
            className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-12 text-center"
          >
            <Inbox
              className="size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="font-display text-base font-medium text-foreground">
              Nothing shared with you yet
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              When another member or Nation shares a file or document with you,
              it appears here.
            </p>
          </div>
        ) : (
          <ul data-ocid="os.shared_with_me.list" className="space-y-2">
            {items.map((item, index) => {
              const revoking = revokingId === item.shareId;
              return (
                <li
                  key={item.shareId.toString()}
                  data-ocid={`os.shared_with_me.item.${index + 1}`}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <FileText className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {resourceLabel[item.resourceKind]} ·{" "}
                        <span className="font-mono text-xs text-muted-foreground">
                          #{item.resourceId.toString()}
                        </span>
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {item.reason}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        Shared {formatDate(item.timestamp)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-ocid={`os.shared_with_me.revoke_button.${index + 1}`}
                    onClick={() => handleRevoke(item)}
                    disabled={revoking}
                    className="os-focus-ring inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-smooth hover:bg-destructive/10 hover:text-destructive disabled:opacity-60"
                  >
                    {revoking ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldOff className="size-4" aria-hidden="true" />
                    )}
                    Withdraw access
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </OsAppPage>
  );
}
