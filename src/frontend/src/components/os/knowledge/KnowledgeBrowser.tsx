import {
  KnowledgeLabel,
  type KnowledgePacket,
  type KnowledgePacketId,
} from "@/backend";
import { PrivacySetting } from "@/components/os/living/MemoryPanel";
import {
  privacyErrorMessage,
  useSetKnowledgePacketVisibility,
} from "@/hooks/useKnowledgeVisibility";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  Pencil,
  Power,
  PowerOff,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";

/**
 * The knowledge packet browser: every retained packet grouped into the
 * member's private personal knowledge and the shared organizational knowledge
 * of a Nation. Each packet shows its confirmed / verified / inferred label,
 * links back to the conversation it came from, and can be corrected, switched
 * on or off, or deleted. Nothing here invents a packet — an empty group is
 * shown as empty.
 */

const LABEL_COPY: Record<KnowledgeLabel, { text: string; tone: string }> = {
  [KnowledgeLabel.userConfirmed]: {
    text: "Confirmed",
    tone: "border-[oklch(var(--living-live)/0.5)] text-[oklch(var(--living-live))]",
  },
  [KnowledgeLabel.verified]: {
    text: "Verified",
    tone: "border-[oklch(var(--living-cyan)/0.5)] text-[oklch(var(--living-cyan))]",
  },
  [KnowledgeLabel.aiInferred]: {
    text: "Inferred",
    tone: "border-[oklch(var(--living-gold)/0.5)] text-[oklch(var(--living-gold))]",
  },
};

const LABEL_OPTIONS: KnowledgeLabel[] = [
  KnowledgeLabel.userConfirmed,
  KnowledgeLabel.verified,
  KnowledgeLabel.aiInferred,
];

function formatDate(timestamp: bigint): string {
  const date = new Date(Number(timestamp / 1_000_000n));
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function LabelChip({ label }: { label: KnowledgeLabel }) {
  const copy = LABEL_COPY[label];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] ${copy.tone}`}
    >
      {copy.text}
    </span>
  );
}

function PacketPrivacy({
  packet,
  index,
}: {
  packet: KnowledgePacket;
  index: number;
}) {
  const setVisibility = useSetKnowledgePacketVisibility();
  const [error, setError] = useState<string | null>(null);
  return (
    <PrivacySetting
      value={packet.privacy}
      pending={setVisibility.isPending}
      error={error}
      ocid={`knowledge.packet.privacy.${index + 1}`}
      onChange={(visibility) => {
        setError(null);
        setVisibility.mutate(
          { packetId: packet.id, visibility },
          { onError: (err) => setError(privacyErrorMessage(err)) },
        );
      }}
    />
  );
}

interface PacketCardProps {
  packet: KnowledgePacket;
  index: number;
  busy: boolean;
  onCorrect: (input: {
    id: KnowledgePacketId;
    topic: string;
    content: string;
    labelText: KnowledgeLabel;
  }) => void;
  onToggleActive: (input: { id: KnowledgePacketId; active: boolean }) => void;
  onDelete: (id: KnowledgePacketId) => void;
}

function PacketCard({
  packet,
  index,
  busy,
  onCorrect,
  onToggleActive,
  onDelete,
}: PacketCardProps) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [topic, setTopic] = useState(packet.topic);
  const [content, setContent] = useState(packet.content);
  const [labelText, setLabelText] = useState<KnowledgeLabel>(packet.labelText);

  const startEditing = () => {
    setTopic(packet.topic);
    setContent(packet.content);
    setLabelText(packet.labelText);
    setEditing(true);
  };

  const save = () => {
    const nextTopic = topic.trim();
    const nextContent = content.trim();
    if (!nextTopic || !nextContent) return;
    onCorrect({
      id: packet.id,
      topic: nextTopic,
      content: nextContent,
      labelText,
    });
    setEditing(false);
  };

  return (
    <li
      data-ocid={`knowledge.packet.item.${index + 1}`}
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.96)] p-4"
    >
      {editing ? (
        <div className="space-y-3">
          <div>
            <label
              htmlFor={`knowledge-topic-${packet.id}`}
              className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]"
            >
              Topic
            </label>
            <input
              id={`knowledge-topic-${packet.id}`}
              data-ocid={`knowledge.packet.topic_input.${index + 1}`}
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              className="living-focus mt-1 min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-ground))] px-3 text-sm text-[oklch(var(--living-foreground))]"
            />
          </div>
          <div>
            <label
              htmlFor={`knowledge-content-${packet.id}`}
              className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]"
            >
              What is kept
            </label>
            <textarea
              id={`knowledge-content-${packet.id}`}
              data-ocid={`knowledge.packet.content_input.${index + 1}`}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={3}
              className="living-focus mt-1 w-full resize-y rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-ground))] px-3 py-2 text-sm leading-relaxed text-[oklch(var(--living-foreground))]"
            />
          </div>
          <fieldset>
            <legend className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]">
              Label
            </legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {LABEL_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  data-ocid={`knowledge.packet.label_option.${option}`}
                  onClick={() => setLabelText(option)}
                  aria-pressed={labelText === option}
                  className={`living-focus inline-flex min-h-[44px] items-center rounded-full border px-3 text-xs font-semibold transition-smooth ${
                    labelText === option
                      ? "border-[oklch(var(--living-cyan))] bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
                      : "border-[oklch(var(--living-border))] text-[oklch(var(--living-muted))] hover:text-[oklch(var(--living-foreground))]"
                  }`}
                >
                  {LABEL_COPY[option].text}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid={`knowledge.packet.save_button.${index + 1}`}
              onClick={save}
              disabled={busy || !topic.trim() || !content.trim()}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40"
            >
              <Check className="size-4" aria-hidden="true" />
              Save correction
            </button>
            <button
              type="button"
              data-ocid={`knowledge.packet.cancel_button.${index + 1}`}
              onClick={() => setEditing(false)}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-4 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
            >
              <X className="size-4" aria-hidden="true" />
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="min-w-0 break-words font-display text-base font-semibold text-[oklch(var(--living-foreground))]">
                  {packet.topic}
                </h3>
                <LabelChip label={packet.labelText} />
                {!packet.active ? (
                  <span className="inline-flex items-center rounded-full border border-[oklch(var(--living-border))] px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
                    Disabled
                  </span>
                ) : null}
              </div>
              <p className="mt-1 break-words text-sm leading-relaxed text-[oklch(var(--living-muted))]">
                {packet.content}
              </p>
            </div>
          </div>

          <PacketPrivacy packet={packet} index={index} />

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[oklch(var(--living-faint))]">
            <span>Kept {formatDate(packet.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">Session {packet.source.sessionId}</span>
            {packet.source.transcriptId !== undefined && (
              <Link
                to="/os/knowledge"
                search={{ transcript: packet.source.transcriptId.toString() }}
                data-ocid={`knowledge.packet.source_link.${index + 1}`}
                className="living-focus inline-flex items-center gap-1 rounded text-[oklch(var(--living-cyan))] hover:underline"
              >
                View conversation
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid={`knowledge.packet.edit_button.${index + 1}`}
              onClick={startEditing}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.6)]"
            >
              <Pencil className="size-4" aria-hidden="true" />
              Correct
            </button>
            <button
              type="button"
              data-ocid={`knowledge.packet.toggle_button.${index + 1}`}
              onClick={() =>
                onToggleActive({ id: packet.id, active: !packet.active })
              }
              disabled={busy}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.6)] disabled:opacity-40"
            >
              {packet.active ? (
                <PowerOff className="size-4" aria-hidden="true" />
              ) : (
                <Power className="size-4" aria-hidden="true" />
              )}
              {packet.active ? "Disable" : "Enable"}
            </button>
            {confirmingDelete ? (
              <span className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-ocid={`knowledge.packet.delete_confirm_button.${index + 1}`}
                  onClick={() => onDelete(packet.id)}
                  disabled={busy}
                  className="living-focus inline-flex min-h-[44px] items-center rounded-xl bg-[oklch(var(--living-gold))] px-3 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  data-ocid={`knowledge.packet.delete_cancel_button.${index + 1}`}
                  onClick={() => setConfirmingDelete(false)}
                  className="living-focus inline-flex min-h-[44px] items-center rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
                >
                  Keep
                </button>
              </span>
            ) : (
              <button
                type="button"
                data-ocid={`knowledge.packet.delete_button.${index + 1}`}
                onClick={() => setConfirmingDelete(true)}
                className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-gold)/0.5)] px-3 text-sm font-medium text-[oklch(var(--living-gold))] transition-smooth hover:bg-[oklch(var(--living-gold-soft))]"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Delete
              </button>
            )}
          </div>
        </>
      )}
    </li>
  );
}

interface KnowledgeBrowserProps {
  packets: KnowledgePacket[];
  busy: boolean;
  onCorrect: PacketCardProps["onCorrect"];
  onToggleActive: PacketCardProps["onToggleActive"];
  onDelete: PacketCardProps["onDelete"];
}

export default function KnowledgeBrowser({
  packets,
  busy,
  onCorrect,
  onToggleActive,
  onDelete,
}: KnowledgeBrowserProps) {
  const personal = packets.filter(
    (packet) => packet.visibility.__kind__ === "personal",
  );
  const shared = packets.filter(
    (packet) => packet.visibility.__kind__ === "nation",
  );

  const groups = [
    {
      key: "personal",
      title: "Private personal knowledge",
      description:
        "Kept only for you. Never shared with a Nation or anyone else.",
      items: personal,
      ocid: "knowledge.personal",
    },
    {
      key: "shared",
      title: "Shared organizational knowledge",
      description:
        "Kept within a Nation you belong to, under that Nation's permissions.",
      items: shared,
      ocid: "knowledge.shared",
    },
  ];

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section
          key={group.key}
          data-ocid={`${group.ocid}.section`}
          aria-label={group.title}
          className="space-y-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-[oklch(var(--living-foreground))]">
                {group.title}
              </h2>
              <p className="text-xs text-[oklch(var(--living-muted))]">
                {group.description}
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs text-[oklch(var(--living-faint))]">
              {group.items.length}
            </span>
          </div>

          {group.items.length === 0 ? (
            <p
              data-ocid={`${group.ocid}.empty_state`}
              className="rounded-2xl border border-dashed border-[oklch(var(--living-border))] px-4 py-5 text-sm text-[oklch(var(--living-muted))]"
            >
              {group.key === "personal"
                ? "No private knowledge has been kept yet."
                : "No shared organizational knowledge has been kept yet."}
            </p>
          ) : (
            <ul className="space-y-3">
              {group.items.map((packet, index) => (
                <PacketCard
                  key={packet.id.toString()}
                  packet={packet}
                  index={index}
                  busy={busy}
                  onCorrect={onCorrect}
                  onToggleActive={onToggleActive}
                  onDelete={onDelete}
                />
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
