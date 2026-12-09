import { ChevronDown, History, Play, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";

import {
  type SidekickConversation,
  type SidekickConversationId,
  SidekickSpeaker,
} from "@/backend";
import {
  useActiveConversationId,
  useConversationSummary,
  useConversationTurns,
  useConversations,
} from "@/hooks/useEngine";

function formatTimestamp(ns: bigint): string {
  const ms = Number(ns / 1_000_000n);
  if (!Number.isFinite(ms) || ms <= 0) return "";
  return new Date(ms).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function ConversationTurnsList({
  conversationId,
}: {
  conversationId: SidekickConversationId;
}) {
  const turns = useConversationTurns(conversationId);
  const summary = useConversationSummary(conversationId);

  const summaryText =
    summary.data?.__kind__ === "success" ? summary.data.success?.summary : null;

  if (turns.isLoading) {
    return (
      <p className="py-2 text-sm text-[oklch(var(--living-muted))]">
        Loading turns…
      </p>
    );
  }

  const result = turns.data;
  if (result && result.__kind__ !== "success") {
    return (
      <p className="py-2 text-sm text-[oklch(var(--living-muted))]">
        {result.__kind__ === "permissionDenied"
          ? result.permissionDenied.message
          : result.notFound.message}
      </p>
    );
  }
  const items = result?.__kind__ === "success" ? result.success : [];

  return (
    <div className="flex flex-col gap-2 pt-2">
      {summaryText ? (
        <p className="break-words text-xs italic leading-relaxed text-[oklch(var(--living-muted))]">
          {summaryText}
        </p>
      ) : null}
      {items.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          No saved turns in this conversation.
        </p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {items.map((turn) => (
            <li key={turn.id.toString()} className="text-sm leading-relaxed">
              <span className="font-medium text-[oklch(var(--living-foreground))]">
                {turn.speaker === SidekickSpeaker.user ? "You" : "Kin"}:
              </span>{" "}
              <span className="break-words text-[oklch(var(--living-foreground))]">
                {turn.text}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/**
 * Earlier turns grouped under their conversation, reachable from the menu.
 * Each conversation can be expanded to show its saved voice and typed turns
 * and resumed. It is a temporary sheet over the canvas (scrim + bottom sheet),
 * kept inside the viewport with its own internal scroll, and closes on Escape,
 * the scrim or its close control.
 */
export default function ConversationHistory({
  open,
  onClose,
  onResume,
  onStartNew,
}: {
  open: boolean;
  onClose: () => void;
  onResume?: (conversationId: SidekickConversationId) => Promise<unknown>;
  onStartNew?: () => void;
}) {
  const conversations = useConversations();
  const active = useActiveConversationId();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [resuming, setResuming] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const result = conversations.data;
  const denied =
    result?.__kind__ === "permissionDenied"
      ? result.permissionDenied.message
      : null;
  const items: SidekickConversation[] =
    result?.__kind__ === "success"
      ? [...result.success].sort((a, b) =>
          a.updatedAt === b.updatedAt ? 0 : a.updatedAt > b.updatedAt ? -1 : 1,
        )
      : [];
  const activeId = active.conversationId?.toString() ?? null;

  const handleResume = async (id: SidekickConversationId) => {
    // Without a controller the chosen conversation still becomes the active
    // (device-saved) one, so the Living screen continues it.
    if (!onResume) {
      active.setConversationId(id);
      onClose();
      return;
    }
    setResuming(id.toString());
    try {
      const error = await onResume(id);
      if (!error) {
        // The resumed conversation is the active one, also after a reload.
        if (active.conversationId !== id) active.setConversationId(id);
        onClose();
      }
    } finally {
      setResuming(null);
    }
  };
  const handleStartNew = () => {
    if (onStartNew) onStartNew();
    else active.setConversationId(null);
    onClose();
  };

  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close earlier turns"
        onClick={onClose}
        className="sov-sheet-scrim"
      />
      <section
        data-ocid="living.history_panel"
        aria-label="Earlier turns"
        aria-modal="true"
        className="sov-sheet"
      >
        <div className="sov-sheet-handle" aria-hidden="true" />
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <h2 className="flex min-w-0 items-center gap-2 font-display text-xl text-[oklch(var(--living-foreground))]">
            <History className="size-5 shrink-0" aria-hidden="true" />
            <span className="truncate">Earlier turns</span>
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              data-ocid="living.history_panel.new_button"
              aria-label="Start a new conversation"
              onClick={handleStartNew}
              className="sov-control"
            >
              <Plus className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-ocid="living.history_panel.close_button"
              aria-label="Close earlier turns"
              onClick={onClose}
              className="sov-control"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {conversations.isLoading ? (
          <p
            data-ocid="living.history_panel.loading_state"
            className="px-1 py-2 text-sm text-[oklch(var(--living-muted))]"
          >
            Loading your conversations…
          </p>
        ) : denied ? (
          <p
            data-ocid="living.history_panel.error_state"
            className="px-1 py-2 text-sm text-[oklch(var(--living-muted))]"
          >
            {denied}
          </p>
        ) : items.length === 0 ? (
          <p
            data-ocid="living.history_panel.empty_state"
            className="px-1 py-2 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
          >
            No earlier conversations yet. Your saved conversations appear here
            so you can pick up where you left off.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5 pb-2">
            {items.map((entry, index) => {
              const key = entry.id.toString();
              const isOpen = expanded === key;
              const isActive = activeId === key;
              return (
                <li
                  key={key}
                  data-ocid={`living.history_panel.item.${index + 1}`}
                  className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setExpanded(isOpen ? null : key)}
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <ChevronDown
                        className={`size-4 shrink-0 text-[oklch(var(--living-muted))] transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-[oklch(var(--living-foreground))]">
                          {entry.title.trim() || "Conversation"}
                          {isActive ? " · current" : ""}
                        </span>
                        <span className="block text-xs text-[oklch(var(--living-muted))]">
                          {formatTimestamp(entry.updatedAt)}
                        </span>
                      </span>
                    </button>
                    {!isActive ? (
                      <button
                        type="button"
                        data-ocid={`living.history_panel.resume_button.${index + 1}`}
                        aria-label={`Resume ${entry.title.trim() || "conversation"}`}
                        disabled={resuming !== null}
                        onClick={() => void handleResume(entry.id)}
                        className="sov-control"
                      >
                        <Play className="size-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  {isOpen ? (
                    <ConversationTurnsList conversationId={entry.id} />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
