import {
  KnowledgeExportFormat,
  type KnowledgeLabel,
  type KnowledgePacketId,
  RetentionSwitch,
  type TranscriptId,
} from "@/backend";
import KnowledgeBrowser from "@/components/os/knowledge/KnowledgeBrowser";
import TranscriptBrowser from "@/components/os/knowledge/TranscriptBrowser";
import { RetentionSwitches } from "@/components/os/living/MemoryControls";
import {
  useCorrectKnowledgePacket,
  useDeleteKnowledgePacket,
  useDeleteMyTranscript,
  useExportMyKnowledge,
  useExportMyTranscripts,
  useMyKnowledgePackets,
  useMyTranscript,
  useMyTranscripts,
  useSearchMyTranscripts,
  useSetKnowledgePacketActive,
} from "@/hooks/useKnowledge";
import { useSearch } from "@tanstack/react-router";
import { BookOpen, Download, FileJson, FileText } from "lucide-react";
import { useState } from "react";

/**
 * The Knowledge & Transcripts page. A person inspects, corrects, exports,
 * deletes or disables the knowledge and transcripts the system retains, and
 * turns retention on or off. Private personal knowledge is kept visibly
 * separate from shared organizational knowledge. Nothing is fabricated: an
 * empty result is shown as empty.
 */

function downloadText(filename: string, body: string, mime: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function KnowledgeAppPage() {
  const search = useSearch({ strict: false }) as { transcript?: string };
  const initialTranscriptId =
    search.transcript && /^\d+$/.test(search.transcript)
      ? BigInt(search.transcript)
      : null;

  const packets = useMyKnowledgePackets();
  const correctPacket = useCorrectKnowledgePacket();
  const togglePacket = useSetKnowledgePacketActive();
  const deletePacket = useDeleteKnowledgePacket();
  const transcripts = useMyTranscripts();
  const deleteTranscript = useDeleteMyTranscript();
  const exportTranscripts = useExportMyTranscripts();
  const exportKnowledge = useExportMyKnowledge();

  const [searchTerm, setSearchTerm] = useState("");
  const searchResults = useSearchMyTranscripts(searchTerm);
  const [openId, setOpenId] = useState<TranscriptId | null>(
    initialTranscriptId,
  );
  const openTranscript = useMyTranscript(openId);
  const [notice, setNotice] = useState<string | null>(null);

  const packetList = packets.data ?? [];
  const transcriptList = transcripts.data ?? [];
  const searchHits =
    searchResults.data?.__kind__ === "success"
      ? searchResults.data.success.hits
      : null;

  const packetBusy =
    correctPacket.isPending || togglePacket.isPending || deletePacket.isPending;

  const handleExportTranscripts = (format: KnowledgeExportFormat) => {
    exportTranscripts.mutate(undefined, {
      onSuccess: (payload) => {
        const isJson = format === KnowledgeExportFormat.structured;
        const body = isJson
          ? JSON.stringify(
              {
                owner: payload.owner.toText(),
                exportedAt: payload.exportedAt.toString(),
                transcripts: payload.transcripts.map((transcript) => ({
                  id: transcript.id.toString(),
                  sessionId: transcript.sessionId,
                  surface: transcript.surface,
                  createdAt: transcript.createdAt.toString(),
                  updatedAt: transcript.updatedAt.toString(),
                  messages: transcript.messages.map((message) => ({
                    id: message.id.toString(),
                    speaker: message.speaker,
                    timestamp: message.timestamp.toString(),
                    text: message.text,
                  })),
                })),
              },
              null,
              2,
            )
          : payload.transcripts
              .map((transcript) => {
                const header = `Session ${transcript.sessionId} · ${transcript.surface} · ${new Date(Number(transcript.createdAt / 1_000_000n)).toISOString()}`;
                const lines = transcript.messages.map(
                  (message) =>
                    `${message.speaker === "user" ? "You" : "Kin"}: ${message.text}`,
                );
                return [header, ...lines].join("\n");
              })
              .join("\n\n---\n\n");
        downloadText(
          `sovereign-transcripts-${new Date().toISOString().slice(0, 10)}.${isJson ? "json" : "txt"}`,
          body,
          isJson ? "application/json" : "text/plain",
        );
        setNotice("Your transcripts were exported.");
      },
      onError: () => setNotice("The transcript export could not be prepared."),
    });
  };

  const handleExportKnowledge = (format: KnowledgeExportFormat) => {
    exportKnowledge.mutate(format, {
      onSuccess: (result) => {
        if (result.__kind__ !== "success") {
          setNotice("The knowledge export could not be prepared.");
          return;
        }
        const doc = result.success;
        const isJson = format === KnowledgeExportFormat.structured;
        downloadText(
          `sovereign-knowledge-${new Date().toISOString().slice(0, 10)}.${isJson ? "json" : "txt"}`,
          doc.body,
          isJson ? "application/json" : "text/plain",
        );
        setNotice("Your knowledge was exported.");
      },
      onError: () => setNotice("The knowledge export could not be prepared."),
    });
  };

  const handleCorrect = (input: {
    id: KnowledgePacketId;
    topic: string;
    content: string;
    labelText: KnowledgeLabel;
  }) => {
    correctPacket.mutate(input, {
      onSuccess: (result) => {
        if (result.__kind__ !== "success") {
          setNotice("The correction could not be saved. Try again.");
        }
      },
      onError: () => setNotice("The correction could not be saved. Try again."),
    });
  };

  return (
    <section
      data-ocid="knowledge.page"
      aria-label="Knowledge and transcripts"
      className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6"
    >
      <header className="flex items-center gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[oklch(var(--living-violet-soft))] text-[oklch(var(--living-violet))]"
          aria-hidden="true"
        >
          <BookOpen className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-[oklch(var(--living-foreground))]">
            Knowledge &amp; Transcripts
          </h1>
          <p className="text-sm text-[oklch(var(--living-muted))]">
            Your retained conversations and the knowledge you have chosen to
            keep — inspect, correct, export, delete or switch off.
          </p>
        </div>
      </header>

      {/* Consent */}
      <section
        data-ocid="knowledge.consent.panel"
        aria-label="Retention consent"
        className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.96)] p-4"
      >
        <p className="font-mono text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]">
          What is kept
        </p>
        <RetentionSwitches
          kinds={[
            RetentionSwitch.transcripts,
            RetentionSwitch.knowledgeExtraction,
          ]}
          ocidPrefix="knowledge.consent"
        />
        <p className="mt-1 text-xs text-[oklch(var(--living-faint))]">
          Existing transcripts and knowledge stay readable until you delete
          them. Personal and relationship memory live in Memory settings.
        </p>
      </section>

      {notice ? (
        <p
          data-ocid="knowledge.notice"
          aria-live="polite"
          className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.6)] px-3 py-2 text-xs text-[oklch(var(--living-muted))]"
        >
          {notice}
        </p>
      ) : null}

      {/* Knowledge packets */}
      <section aria-label="Knowledge" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[oklch(var(--living-foreground))]">
            Knowledge
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid="knowledge.export_human_button"
              onClick={() =>
                handleExportKnowledge(KnowledgeExportFormat.humanReadable)
              }
              disabled={exportKnowledge.isPending}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.6)] disabled:opacity-40"
            >
              <FileText className="size-4" aria-hidden="true" />
              Export readable
            </button>
            <button
              type="button"
              data-ocid="knowledge.export_structured_button"
              onClick={() =>
                handleExportKnowledge(KnowledgeExportFormat.structured)
              }
              disabled={exportKnowledge.isPending}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.6)] disabled:opacity-40"
            >
              <FileJson className="size-4" aria-hidden="true" />
              Export structured
            </button>
          </div>
        </div>

        {packets.isLoading ? (
          <p
            data-ocid="knowledge.loading_state"
            aria-live="polite"
            className="rounded-2xl border border-[oklch(var(--living-border))] p-6 text-center text-sm text-[oklch(var(--living-muted))]"
          >
            Loading your knowledge…
          </p>
        ) : packets.isError ? (
          <p
            data-ocid="knowledge.error_state"
            aria-live="polite"
            className="rounded-2xl border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] p-4 text-sm text-[oklch(var(--living-gold))]"
          >
            Your knowledge could not be loaded. Please try again.
          </p>
        ) : (
          <KnowledgeBrowser
            packets={packetList}
            busy={packetBusy}
            onCorrect={handleCorrect}
            onToggleActive={(input) =>
              togglePacket.mutate(input, {
                onError: () =>
                  setNotice("The packet could not be updated. Try again."),
              })
            }
            onDelete={(id) =>
              deletePacket.mutate(id, {
                onSuccess: (result) => {
                  if (result.__kind__ !== "success") {
                    setNotice("The packet could not be deleted. Try again.");
                  }
                },
                onError: () =>
                  setNotice("The packet could not be deleted. Try again."),
              })
            }
          />
        )}
      </section>

      {/* Transcripts */}
      <section aria-label="Transcripts" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[oklch(var(--living-foreground))]">
            Transcripts
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid="knowledge.transcript.export_human_button"
              onClick={() =>
                handleExportTranscripts(KnowledgeExportFormat.humanReadable)
              }
              disabled={exportTranscripts.isPending}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.6)] disabled:opacity-40"
            >
              <Download className="size-4" aria-hidden="true" />
              Export readable
            </button>
            <button
              type="button"
              data-ocid="knowledge.transcript.export_structured_button"
              onClick={() =>
                handleExportTranscripts(KnowledgeExportFormat.structured)
              }
              disabled={exportTranscripts.isPending}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.6)] disabled:opacity-40"
            >
              <FileJson className="size-4" aria-hidden="true" />
              Export structured
            </button>
          </div>
        </div>

        {transcripts.isLoading ? (
          <p
            data-ocid="knowledge.transcript.loading_state"
            aria-live="polite"
            className="rounded-2xl border border-[oklch(var(--living-border))] p-6 text-center text-sm text-[oklch(var(--living-muted))]"
          >
            Loading your transcripts…
          </p>
        ) : transcripts.isError ? (
          <p
            data-ocid="knowledge.transcript.error_state"
            aria-live="polite"
            className="rounded-2xl border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] p-4 text-sm text-[oklch(var(--living-gold))]"
          >
            Your transcripts could not be loaded. Please try again.
          </p>
        ) : (
          <TranscriptBrowser
            transcripts={transcriptList}
            searchTerm={searchTerm}
            onSearchTermChange={setSearchTerm}
            searchHits={searchHits}
            searching={searchResults.isFetching}
            openId={openId}
            openTranscript={openTranscript.data}
            opening={openTranscript.isLoading}
            deleting={deleteTranscript.isPending}
            onOpen={setOpenId}
            onClose={() => setOpenId(null)}
            onDelete={(id) =>
              deleteTranscript.mutate(id, {
                onSuccess: (result) => {
                  if (result.__kind__ !== "success") {
                    setNotice(
                      "The transcript could not be deleted. Try again.",
                    );
                    return;
                  }
                  if (openId === id) setOpenId(null);
                },
                onError: () =>
                  setNotice("The transcript could not be deleted. Try again."),
              })
            }
          />
        )}
      </section>
    </section>
  );
}
