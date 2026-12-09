import type {
  DiscoveryObservation,
  IntelligenceFrameworkResult,
} from "@/backend";
import { formatDate } from "@/components/os/governance/activity/activityLabels";
import FluidFrame from "@/components/os/living/FluidFrame";
import {
  frameworkResultMessage,
  useListMyDiscoveryObservations,
  useRecordDiscoveryObservation,
} from "@/hooks/useLivingIntelligence";
import { Handshake, Plus, Sparkles } from "lucide-react";
import { useState } from "react";

/**
 * The Discovery panel: the complementary interests, expertise, resources,
 * relationships and opportunities the intelligence has identified, each with
 * the confidence it was recorded at and the date it was noted. A person can
 * record a new observation themselves, and every entry is clearly marked as an
 * observation the intelligence surfaced — never a confirmed fact.
 *
 * Introductions, contact exchanges and follow-ups are offered only with mutual
 * consent, so the panel states that plainly and never presents a one-sided
 * introduction as agreed.
 */

/** The confidence bands an observation can carry, in a stable order. */
const CONFIDENCE_OPTIONS: { value: bigint; label: string }[] = [
  { value: 1n, label: "Low — worth exploring" },
  { value: 2n, label: "Medium — likely relevant" },
  { value: 3n, label: "High — strong match" },
];

/** A plain label for a confidence value, clamped to the known bands. */
function confidenceLabel(confidence: bigint): string {
  if (confidence >= 3n) return "High";
  if (confidence === 2n) return "Medium";
  return "Low";
}

/** The colour class for a confidence band. */
function confidenceClass(confidence: bigint): string {
  if (confidence >= 3n) return "text-[oklch(var(--living-live))]";
  if (confidence === 2n) return "text-[oklch(var(--living-cyan))]";
  return "text-[oklch(var(--living-gold))]";
}

function ObservationRow({
  observation,
  index,
}: {
  observation: DiscoveryObservation;
  index: number;
}) {
  return (
    <li
      data-ocid={`discovery.item.${index}`}
      className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.6)] p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-[oklch(var(--living-violet)/0.5)] bg-[oklch(var(--living-violet-soft))] px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-violet))]">
          <Sparkles className="size-3" aria-hidden="true" />
          Observed
        </span>
        <span
          data-ocid={`discovery.confidence.${index}`}
          className={`font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] ${confidenceClass(observation.confidence)}`}
        >
          {confidenceLabel(observation.confidence)} confidence
        </span>
        <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-faint))]">
          {formatDate(observation.createdAt)}
        </span>
      </div>
      <p className="mt-2 break-words text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
        {observation.observation}
      </p>
    </li>
  );
}

export default function DiscoveryPanel({ signedIn }: { signedIn: boolean }) {
  const observations = useListMyDiscoveryObservations();
  const record = useRecordDiscoveryObservation();

  const [draft, setDraft] = useState("");
  const [confidence, setConfidence] = useState<bigint>(2n);
  const [notice, setNotice] = useState<string | null>(null);

  const items = observations.data ?? [];

  const handleRecord = () => {
    const value = draft.trim();
    if (value.length === 0) return;
    setDraft("");
    record.mutate(
      { observation: value, confidence },
      {
        onSuccess: (result: IntelligenceFrameworkResult) =>
          setNotice(frameworkResultMessage(result)),
        onError: () => {
          setDraft((current) => (current === "" ? value : current));
          setNotice("That observation could not be saved. Please try again.");
        },
      },
    );
  };

  if (!signedIn) {
    return (
      <FluidFrame title="Discovery" tone="preview">
        <div
          data-ocid="discovery.signed_out"
          className="rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center"
        >
          <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
            Discovery is personal to your identity.
          </p>
          <p className="mt-1 text-sm text-[oklch(var(--living-muted))]">
            Sign in to see the complementary interests, expertise and
            opportunities the intelligence has identified for you.
          </p>
        </div>
      </FluidFrame>
    );
  }

  return (
    <div data-ocid="discovery.panel" className="space-y-3">
      <FluidFrame title="Discovery" tone="preview">
        <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
          Complementary interests, expertise, resources, relationships and
          opportunities the intelligence has noticed. These are observations,
          not confirmed facts — you decide what to act on.
        </p>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.5)] p-3">
          <Handshake
            className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-cyan))]"
            aria-hidden="true"
          />
          <p className="text-xs leading-relaxed text-[oklch(var(--living-muted))]">
            Introductions, contact exchanges and follow-ups happen only with
            mutual consent. Nothing is shared with another person until you and
            they both agree.
          </p>
        </div>

        {observations.isLoading ? (
          <div
            data-ocid="discovery.loading_state"
            aria-live="polite"
            className="mt-3 rounded-xl border border-[oklch(var(--living-border))] p-6 text-center text-sm text-[oklch(var(--living-muted))]"
          >
            Looking for complementary connections…
          </div>
        ) : observations.isError ? (
          <div
            data-ocid="discovery.error_state"
            aria-live="polite"
            className="mt-3 rounded-xl border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] p-4 text-sm text-[oklch(var(--living-gold))]"
          >
            Discovery could not be loaded. Please try again.
          </div>
        ) : items.length === 0 ? (
          <div
            data-ocid="discovery.empty_state"
            className="mt-3 rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-8 text-center"
          >
            <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
              No connections noticed yet.
            </p>
            <p className="mt-1 text-sm text-[oklch(var(--living-muted))]">
              As you talk with the Sidekick, complementary interests and
              opportunities appear here. You can also note one yourself below.
            </p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {items.map((observation, index) => (
              <ObservationRow
                key={observation.id.toString()}
                observation={observation}
                index={index + 1}
              />
            ))}
          </ul>
        )}
      </FluidFrame>

      <FluidFrame title="Note an opportunity" tone="assembled">
        <div className="flex flex-col gap-2">
          <div>
            <label
              htmlFor="discovery-observation"
              className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
            >
              What have you noticed?
            </label>
            <textarea
              id="discovery-observation"
              data-ocid="discovery.input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={3}
              placeholder="e.g. A conservation group nearby shares our water-quality goals"
              className="living-input w-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))]"
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-0 sm:w-56">
              <label
                htmlFor="discovery-confidence"
                className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
              >
                How confident?
              </label>
              <select
                id="discovery-confidence"
                data-ocid="discovery.confidence_select"
                value={confidence.toString()}
                onChange={(event) => setConfidence(BigInt(event.target.value))}
                className="living-focus min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))]"
              >
                {CONFIDENCE_OPTIONS.map((option) => (
                  <option
                    key={option.value.toString()}
                    value={option.value.toString()}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              data-ocid="discovery.record_button"
              onClick={handleRecord}
              disabled={record.isPending || draft.trim().length === 0}
              className="living-focus inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" />
              {record.isPending ? "Saving…" : "Save observation"}
            </button>
          </div>
          {notice ? (
            <p
              data-ocid="discovery.notice"
              aria-live="polite"
              className="text-xs text-[oklch(var(--living-muted))]"
            >
              {notice}
            </p>
          ) : null}
        </div>
      </FluidFrame>
    </div>
  );
}
