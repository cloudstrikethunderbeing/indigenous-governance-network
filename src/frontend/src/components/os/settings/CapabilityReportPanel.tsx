import {
  AnswerSource,
  type CapabilityReportEntry,
  CapabilityStatus,
} from "@/backend";
import { useCapabilityReport } from "@/hooks/useEngine";
import { AlertTriangle, CheckCircle2, Loader2, Sparkles } from "lucide-react";

/**
 * Plain-language status for one capability. A newcomer should be able to read
 * the label and the sentence beneath it without knowing any technical terms.
 */
interface StatusCopy {
  label: string;
  meaning: string;
  tone: "real" | "assisted" | "fallback" | "simulated";
}

function statusCopy(status: CapabilityStatus): StatusCopy {
  switch (status) {
    case CapabilityStatus.real:
      return {
        label: "Real",
        meaning:
          "This works for real and changes your Nation's actual records.",
        tone: "real",
      };
    case CapabilityStatus.modelAssisted:
      return {
        label: "Helped by AI",
        meaning:
          "The AI helps understand your request, then a real action runs after you confirm it.",
        tone: "assisted",
      };
    case CapabilityStatus.deterministicFallback:
      return {
        label: "Limited",
        meaning:
          "This works without the AI model, but only as a direct action in your apps. Conversation about it waits until the model is available.",
        tone: "fallback",
      };
    case CapabilityStatus.simulated:
      return {
        label: "Demonstration only",
        meaning:
          "This is a preview. It shows what the feature will look like but does not change anything real.",
        tone: "simulated",
      };
    default:
      return {
        label: "Unknown",
        meaning: "This capability has not reported its status yet.",
        tone: "fallback",
      };
  }
}

const toneClasses: Record<StatusCopy["tone"], string> = {
  real: "border-success/40 bg-success/10 text-success",
  assisted: "border-accent/40 bg-accent/10 text-accent",
  fallback: "border-warning/40 bg-warning/10 text-warning",
  simulated: "border-border bg-muted/50 text-muted-foreground",
};

function StatusBadge({ status }: { status: CapabilityStatus }) {
  const copy = statusCopy(status);
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-stamp ${toneClasses[copy.tone]}`}
    >
      {copy.tone === "real" ? (
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
      ) : copy.tone === "assisted" ? (
        <Sparkles className="size-3.5" aria-hidden="true" />
      ) : (
        <AlertTriangle className="size-3.5" aria-hidden="true" />
      )}
      {copy.label}
    </span>
  );
}

/** One labelled plain-language fact about how Kin works. */
function FactRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-stamp text-muted-foreground">{label}</dt>
      <dd className="text-sm leading-relaxed break-words text-foreground">
        {value}
      </dd>
    </div>
  );
}

function CapabilityCard({ entry }: { entry: CapabilityReportEntry }) {
  const copy = statusCopy(entry.status);
  return (
    <li
      data-ocid="os.settings.capability_item"
      className="ledger-row space-y-2 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display text-base font-medium text-foreground">
          {entry.displayName}
        </h4>
        <StatusBadge status={entry.status} />
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {copy.meaning}
      </p>
      <dl className="divide-y divide-border/60">
        <FactRow label="How it runs" value={entry.toolExecutionDescription} />
        <FactRow label="What it costs" value={entry.costDescription} />
        <FactRow label="What it remembers" value={entry.memoryDescription} />
        <FactRow label="What it can't do yet" value={entry.limitations} />
      </dl>
    </li>
  );
}

/** Format a whole-number token count with thousands separators. */
function formatCount(value: bigint): string {
  return value.toLocaleString("en-US");
}

/** Format a micro-dollar amount as a plain dollar figure. */
function formatMicros(micros: bigint): string {
  const dollars = Number(micros) / 1_000_000;
  return `$${dollars.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })}`;
}

/**
 * The capability report: a read-only, plain-language account of what the
 * Kin can really do, how it works, what it costs and where it falls
 * short. It lives in Settings and never appears in ordinary conversation.
 */
export default function CapabilityReportPanel() {
  const reportQuery = useCapabilityReport();
  const report = reportQuery.data ?? null;
  const entries = report?.entries ?? [];

  // The model name is the same across entries; take the first non-empty one.
  const modelName =
    entries.find((entry) => entry.modelName.trim().length > 0)?.modelName ??
    null;
  const backendNote =
    entries.find(
      (entry) => entry.backendIntegrationDescription.trim().length > 0,
    )?.backendIntegrationDescription ?? null;

  const usingModel = report?.inferenceSource === AnswerSource.inference;
  const sourceLabel = usingModel
    ? "The AI model is answering"
    : "The AI model is not answering";
  const sourceMeaning = usingModel
    ? "Right now Kin answers with the connected AI model."
    : "Right now the AI model is unavailable, over its limit or over the spending cap. Kin says so plainly instead of guessing, and your apps still work directly.";

  return (
    <section
      data-ocid="os.settings.capability_report_section"
      aria-label="What Kin can do"
      className="shell-panel space-y-4 p-4"
    >
      <div className="space-y-1">
        <h3 className="font-display text-lg font-medium text-foreground">
          What Kin can do
        </h3>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          An honest, read-only summary of the assistant's abilities. It is here
          for reference and never changes your Nation's settings.
        </p>
      </div>

      {reportQuery.isLoading ? (
        <p
          data-ocid="os.settings.capability_report_loading"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Loading the capability report…
        </p>
      ) : reportQuery.isError ? (
        <p
          data-ocid="os.settings.capability_report_error"
          role="alert"
          className="text-sm text-destructive"
        >
          The capability report could not be loaded right now. Please try again
          later.
        </p>
      ) : entries.length === 0 ? (
        <p
          data-ocid="os.settings.capability_report_empty"
          className="text-sm text-muted-foreground"
        >
          No capabilities have been reported yet.
        </p>
      ) : (
        <>
          <dl className="divide-y divide-border/60 rounded-md border border-border bg-muted/30 px-3">
            <FactRow
              label="Answering right now"
              value={`${sourceLabel}. ${sourceMeaning}`}
            />
            <FactRow
              label="The AI model"
              value={
                modelName ??
                "No AI model is connected right now, so Kin cannot answer until an administrator connects one."
              }
            />
            <FactRow
              label="How memory works"
              value="Kin remembers only what you choose to keep. You can review, correct, export or clear it at any time, and it never crosses between Nations."
            />
            <FactRow
              label="How actions run"
              value="Read-only questions answer straight away. Anything that changes your Nation waits for your explicit confirmation before it runs."
            />
            <FactRow
              label="How it connects"
              value={
                backendNote ??
                "Kin reads and writes through your Nation's own secure records."
              }
            />
            <FactRow
              label="What it costs"
              value="Using Kin is included with your Nation. There is no per-message charge, and no payment is ever taken on your behalf."
            />
          </dl>

          {report ? (
            <div className="space-y-2">
              <h4 className="text-stamp text-muted-foreground">
                Recent use, in plain words
              </h4>
              <dl
                data-ocid="os.settings.capability_usage_summary"
                className="grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/30 p-3 sm:grid-cols-4"
              >
                <div className="space-y-1">
                  <dt className="text-stamp text-muted-foreground">Words in</dt>
                  <dd className="text-tabular text-sm font-medium text-foreground">
                    {formatCount(report.promptTokens)}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-stamp text-muted-foreground">
                    Words out
                  </dt>
                  <dd className="text-tabular text-sm font-medium text-foreground">
                    {formatCount(report.completionTokens)}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-stamp text-muted-foreground">
                    Reply time
                  </dt>
                  <dd className="text-tabular text-sm font-medium text-foreground">
                    {formatCount(report.latencyMs)} ms
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-stamp text-muted-foreground">
                    Estimated cost
                  </dt>
                  <dd className="text-tabular text-sm font-medium text-foreground">
                    {formatMicros(report.estimatedCostMicros)}
                  </dd>
                </div>
              </dl>
              <p className="text-xs leading-relaxed text-muted-foreground">
                These figures cover recent use for you and your Nation. The
                estimated cost is a guide, not a bill.
              </p>
            </div>
          ) : null}

          <div className="space-y-1">
            <h4 className="text-stamp text-muted-foreground">
              What it can't do yet
            </h4>
            <p className="text-sm leading-relaxed break-words text-muted-foreground">
              {report?.limitations ??
                "Kin cannot change your Nation's rules, move funds or act on your behalf without your explicit confirmation."}
            </p>
          </div>

          <div className="space-y-1">
            <h4 className="text-stamp text-muted-foreground">
              Each capability, in plain words
            </h4>
            <ul
              data-ocid="os.settings.capability_list"
              className="divide-y divide-border/60"
            >
              {entries.map((entry) => (
                <CapabilityCard key={entry.capabilityKey} entry={entry} />
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
