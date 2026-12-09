import { ShieldCheck } from "lucide-react";

import {
  useAcknowledgeExternalAiProcessing,
  useExternalAiDisclosure,
} from "@/hooks/useEngine";

/**
 * The shared external AI processing disclosure.
 *
 * Before any authorized context is transmitted to an external provider, the
 * member is shown a plain disclosure and can acknowledge it. The disclosure
 * text comes from the backend, so the surface never invents or paraphrases it.
 * Once acknowledged the surface renders nothing; a visitor with no identity
 * sees nothing because nothing is transmitted for them.
 *
 * The acknowledgement is recorded server-side, so it is per member and
 * persisted — a member acknowledges once, not on every visit.
 *
 * When a realtime session is refused because the acknowledgement is missing,
 * the backend's exact refusal reason is passed in as `refusalReason` and shown
 * here, right beside the disclosure, so the person is told precisely why no
 * session was created and what to do next.
 */
export default function ExternalAiDisclosureNotice({
  signedIn,
  refusalReason,
}: {
  /** Whether a member is signed in. A visitor sees no disclosure. */
  signedIn: boolean;
  /** The backend's refusal reason when a session was refused, or null. */
  refusalReason?: string | null;
}) {
  const disclosure = useExternalAiDisclosure();
  const acknowledge = useAcknowledgeExternalAiProcessing();

  if (!signedIn) return null;
  const data = disclosure.data;
  const acknowledged = data?.acknowledged ?? false;
  // Nothing to show once acknowledged and there is no refusal to explain.
  if (acknowledged && !refusalReason) return null;
  if (!data && !refusalReason) return null;

  return (
    <section
      data-ocid="living.ai_disclosure"
      aria-label="External AI processing disclosure"
      className="mx-auto mb-2 w-full max-w-2xl rounded-2xl border border-[oklch(var(--living-cyan)/0.4)] bg-[oklch(var(--living-cyan-soft))] p-3.5"
    >
      <p className="flex items-center gap-1.5 text-stamp text-[oklch(var(--living-cyan))]">
        <ShieldCheck className="size-3.5" aria-hidden="true" />
        Before we begin
      </p>
      {data ? (
        <p className="mt-1.5 text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
          {data.disclosureText}
        </p>
      ) : null}
      {refusalReason ? (
        <p
          data-ocid="living.ai_disclosure.refusal_reason"
          aria-live="polite"
          className="mt-2 rounded-lg border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] px-2.5 py-2 text-xs leading-relaxed text-[oklch(var(--living-gold))]"
        >
          {refusalReason}
        </p>
      ) : null}
      {!acknowledged && data ? (
        <button
          type="button"
          data-ocid="living.ai_disclosure.acknowledge_button"
          onClick={() => acknowledge.mutate()}
          disabled={acknowledge.isPending}
          className="living-focus mt-3 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105 disabled:opacity-60"
        >
          {acknowledge.isPending ? "Recording…" : "I understand and agree"}
        </button>
      ) : null}
      {acknowledge.isError ? (
        <p
          data-ocid="living.ai_disclosure.error_state"
          aria-live="polite"
          className="mt-2 text-xs leading-relaxed text-[oklch(var(--living-element-fire))]"
        >
          Your acknowledgement was not recorded. Try again.
        </p>
      ) : null}
    </section>
  );
}
