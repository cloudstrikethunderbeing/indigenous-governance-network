import type {
  Transcript,
  TranscriptId,
  TranscriptSearchHit,
  TranscriptSummary,
} from "@/backend";
import { ArrowLeft, Search, Trash2 } from "lucide-react";
import { useState } from "react";

/**
 * The transcript browser: the member's retained conversations with their
 * timestamps and session identifiers. A person can search them, open one to
 * read its messages, delete one, and export everything in a human-readable or
 * structured form. An empty result is shown as empty — no transcript is ever
 * invented.
 */

function formatDateTime(timestamp: bigint): string {
  const date = new Date(Number(timestamp / 1_000_000n));
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function surfaceLabel(surface: TranscriptSummary["surface"]): string {
  return surface === "realtime" ? "Voice" : "Kin";
}

interface TranscriptBrowserProps {
  transcripts: TranscriptSummary[];
  searchTerm: string;
  onSearchTermChange: (term: string) => void;
  searchHits: TranscriptSearchHit[] | null;
  searching: boolean;
  openId: TranscriptId | null;
  openTranscript: Transcript | null | undefined;
  opening: boolean;
  deleting: boolean;
  onOpen: (id: TranscriptId) => void;
  onClose: () => void;
  onDelete: (id: TranscriptId) => void;
}

export default function TranscriptBrowser({
  transcripts,
  searchTerm,
  onSearchTermChange,
  searchHits,
  searching,
  openId,
  openTranscript,
  opening,
  deleting,
  onOpen,
  onClose,
  onDelete,
}: TranscriptBrowserProps) {
  const [confirmingDelete, setConfirmingDelete] = useState<TranscriptId | null>(
    null,
  );

  if (openId !== null) {
    return (
      <section
        data-ocid="knowledge.transcript.detail"
        aria-label="Transcript"
        className="space-y-4"
      >
        <button
          type="button"
          data-ocid="knowledge.transcript.back_button"
          onClick={onClose}
          className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.6)]"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All transcripts
        </button>

        {opening ? (
          <p
            data-ocid="knowledge.transcript.loading_state"
            aria-live="polite"
            className="rounded-2xl border border-[oklch(var(--living-border))] p-6 text-center text-sm text-[oklch(var(--living-muted))]"
          >
            Opening the conversation…
          </p>
        ) : !openTranscript ? (
          <p
            data-ocid="knowledge.transcript.empty_state"
            className="rounded-2xl border border-dashed border-[oklch(var(--living-border))] px-4 py-5 text-sm text-[oklch(var(--living-muted))]"
          >
            This conversation is no longer available. It may have been deleted.
          </p>
        ) : (
          <>
            <header className="space-y-1">
              <h2 className="font-display text-base font-semibold text-[oklch(var(--living-foreground))]">
                {surfaceLabel(openTranscript.surface)} conversation
              </h2>
              <p className="font-mono text-xs text-[oklch(var(--living-faint))]">
                Session {openTranscript.sessionId} ·{" "}
                {formatDateTime(openTranscript.createdAt)}
              </p>
            </header>
            <ol className="space-y-3">
              {openTranscript.messages.map((message) => (
                <li
                  key={message.id.toString()}
                  className={`rounded-2xl border p-3 ${
                    message.speaker === "user"
                      ? "border-[oklch(var(--living-cyan)/0.4)] bg-[oklch(var(--living-cyan-soft))]"
                      : "border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.96)]"
                  }`}
                >
                  <p className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]">
                    {message.speaker === "user" ? "You" : "Kin"} ·{" "}
                    {formatDateTime(message.timestamp)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
                    {message.text}
                  </p>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    );
  }

  const trimmed = searchTerm.trim();
  const showingSearch = trimmed.length > 0;

  return (
    <section
      data-ocid="knowledge.transcript.section"
      aria-label="Transcripts"
      className="space-y-4"
    >
      <div>
        <label
          htmlFor="knowledge-transcript-search"
          className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]"
        >
          Search transcripts
        </label>
        <div className="relative mt-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[oklch(var(--living-faint))]"
            aria-hidden="true"
          />
          <input
            id="knowledge-transcript-search"
            data-ocid="knowledge.transcript.search_input"
            type="search"
            value={searchTerm}
            onChange={(event) => onSearchTermChange(event.target.value)}
            placeholder="Search what was said…"
            className="living-focus min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-ground))] pl-9 pr-3 text-sm text-[oklch(var(--living-foreground))]"
          />
        </div>
      </div>

      {showingSearch ? (
        searching ? (
          <p
            data-ocid="knowledge.transcript.search_loading_state"
            aria-live="polite"
            className="rounded-2xl border border-[oklch(var(--living-border))] p-5 text-center text-sm text-[oklch(var(--living-muted))]"
          >
            Searching…
          </p>
        ) : !searchHits || searchHits.length === 0 ? (
          <p
            data-ocid="knowledge.transcript.search_empty_state"
            className="rounded-2xl border border-dashed border-[oklch(var(--living-border))] px-4 py-5 text-sm text-[oklch(var(--living-muted))]"
          >
            No transcript mentions “{trimmed}”.
          </p>
        ) : (
          <ul className="space-y-3">
            {searchHits.map((hit, index) => (
              <li
                key={hit.transcript.id.toString()}
                data-ocid={`knowledge.transcript.search_result.${index + 1}`}
                className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.96)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-xs text-[oklch(var(--living-faint))]">
                    {surfaceLabel(hit.transcript.surface)} · Session{" "}
                    {hit.transcript.sessionId}
                  </p>
                  <button
                    type="button"
                    data-ocid={`knowledge.transcript.search_open_button.${index + 1}`}
                    onClick={() => onOpen(hit.transcript.id)}
                    className="living-focus inline-flex min-h-[44px] items-center rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.6)]"
                  >
                    Open
                  </button>
                </div>
                <ul className="mt-2 space-y-1">
                  {hit.matches.map((match) => (
                    <li
                      key={match.id.toString()}
                      className="break-words text-sm leading-relaxed text-[oklch(var(--living-muted))]"
                    >
                      <span className="font-semibold text-[oklch(var(--living-foreground))]">
                        {match.speaker === "user" ? "You" : "Kin"}:
                      </span>{" "}
                      {match.text}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )
      ) : transcripts.length === 0 ? (
        <p
          data-ocid="knowledge.transcript.empty_state"
          className="rounded-2xl border border-dashed border-[oklch(var(--living-border))] px-4 py-5 text-sm text-[oklch(var(--living-muted))]"
        >
          No conversations have been retained yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {transcripts.map((transcript, index) => (
            <li
              key={transcript.id.toString()}
              data-ocid={`knowledge.transcript.item.${index + 1}`}
              className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.96)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
                    {surfaceLabel(transcript.surface)} conversation
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[oklch(var(--living-faint))]">
                    Session {transcript.sessionId}
                  </p>
                  <p className="mt-0.5 text-xs text-[oklch(var(--living-muted))]">
                    {formatDateTime(transcript.createdAt)} ·{" "}
                    {transcript.messageCount.toString()} messages
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-ocid={`knowledge.transcript.open_button.${index + 1}`}
                  onClick={() => onOpen(transcript.id)}
                  className="living-focus inline-flex min-h-[44px] items-center rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.6)]"
                >
                  Open
                </button>
                {confirmingDelete === transcript.id ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-ocid={`knowledge.transcript.delete_confirm_button.${index + 1}`}
                      onClick={() => {
                        onDelete(transcript.id);
                        setConfirmingDelete(null);
                      }}
                      disabled={deleting}
                      className="living-focus inline-flex min-h-[44px] items-center rounded-xl bg-[oklch(var(--living-gold))] px-3 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      data-ocid={`knowledge.transcript.delete_cancel_button.${index + 1}`}
                      onClick={() => setConfirmingDelete(null)}
                      className="living-focus inline-flex min-h-[44px] items-center rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
                    >
                      Keep
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    data-ocid={`knowledge.transcript.delete_button.${index + 1}`}
                    onClick={() => setConfirmingDelete(transcript.id)}
                    className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-gold)/0.5)] px-3 text-sm font-medium text-[oklch(var(--living-gold))] transition-smooth hover:bg-[oklch(var(--living-gold-soft))]"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
