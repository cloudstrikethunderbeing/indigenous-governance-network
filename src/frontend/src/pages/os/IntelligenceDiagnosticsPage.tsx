import {
  Activity,
  AlertCircle,
  CircleHelp,
  Info,
  Loader2,
  Mic,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";

import {
  type BackendBuildIdentity,
  type IntelligenceDiagnostics,
  ProviderActivationState,
  ProviderId,
  type RealtimeFailureKind,
  type RealtimeProviderResolution,
  RealtimeVoiceConnectionState,
  type RealtimeVoiceStatus,
  RecordQueryOutcome,
  RetentionSwitch,
  UserRole,
  VoiceSessionState,
  createActor,
} from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { transcriptStatusText } from "@/components/os/living/MemoryControls";
import { Toaster } from "@/components/ui/sonner";
import {
  FRONTEND_BUILD_ID,
  retentionSwitchEnabled,
  useBackendBuildIdentity,
  useClearRealtimeVoiceError,
  useExecuteAwarenessTool,
  usePersonalContext,
  useRealtimeContinuity,
  useRealtimeVoiceStatus,
  useRetentionConsent,
  useSystemAwareness,
  useVoiceSessionStatus,
} from "@/hooks/useEngine";
import {
  useClearSharedProviderError,
  useIntelligenceConnectionStatus,
  useIntelligenceDiagnostics,
} from "@/hooks/useIntelligence";
import { useCallerUserRole, useIsCallerAdmin } from "@/hooks/useQueries";
import {
  sanitizeVoiceText,
  useLastBrowserVoiceFailure,
  voiceFailureMessage,
} from "@/hooks/useVoice";
import { cn } from "@/lib/utils";
import { useActor } from "@caffeineai/core-infrastructure";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/* Build identity — frontend (build time) and backend (canister)       */
/* ------------------------------------------------------------------ */

/**
 * The backend canister reference the frontend is actually bound to, read from
 * the runtime environment the app is deployed with. `env.json` is the deployed
 * runtime asset; the build-time `CANISTER_ID_BACKEND` is the fallback the
 * infrastructure uses when the runtime value is absent.
 */
function resolveBackendCanisterId(): string | null {
  const fromBuild = process.env.CANISTER_ID_BACKEND;
  if (typeof fromBuild === "string" && fromBuild.trim() !== "") {
    return fromBuild.trim();
  }
  return null;
}

/** Read the deployed runtime env.json and return its backend canister id. */
async function readRuntimeBackendCanisterId(): Promise<string | null> {
  try {
    const base = import.meta.env.BASE_URL || "/";
    const url = `${base.endsWith("/") ? base : `${base}/`}env.json`;
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return null;
    const config = (await response.json()) as {
      backend_canister_id?: string;
    };
    const value = config.backend_canister_id;
    if (
      typeof value === "string" &&
      value.trim() !== "" &&
      value !== "undefined"
    ) {
      return value.trim();
    }
    return null;
  } catch {
    return null;
  }
}

/** The assigned Realtime provider resolution, read from the backend. */
function useRealtimeProviderResolution() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["intelligence", "realtimeProviderResolution"],
    queryFn: async (): Promise<RealtimeProviderResolution | null> => {
      if (!actor) return null;
      return actor.getRealtimeProviderResolution();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The runtime backend canister id, read once from the deployed env.json. */
function useRuntimeBackendCanisterId() {
  return useQuery({
    queryKey: ["intelligence", "runtimeBackendCanisterId"],
    queryFn: readRuntimeBackendCanisterId,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

/** Format a micro-dollar amount as a plain dollar figure. */
function formatMicros(micros: bigint): string {
  const dollars = Number(micros) / 1_000_000;
  return `$${dollars.toFixed(2)}`;
}

/** Convert a backend nanosecond timestamp to a readable local string. */
function formatTimestamp(timestamp: bigint | undefined): string | null {
  if (timestamp === undefined) return null;
  const date = new Date(Number(timestamp / 1_000_000n));
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function connectivityLabel(state: ProviderActivationState): string {
  if (state === ProviderActivationState.active) return "Connected";
  if (state === ProviderActivationState.inactive) return "Not connected";
  return "Not configured";
}

function connectivityTone(state: ProviderActivationState): string {
  if (state === ProviderActivationState.active)
    return "text-[oklch(var(--living-intel-health-ok))]";
  if (state === ProviderActivationState.inactive)
    return "text-[oklch(var(--living-intel-health-error))]";
  return "text-[oklch(var(--living-intel-health-idle))]";
}

function sessionStateLabel(state: VoiceSessionState): string {
  if (state === VoiceSessionState.active) return "Active";
  if (state === VoiceSessionState.ended) return "Ended";
  return "Terminated";
}

function providerName(provider: ProviderId): string {
  if (provider === ProviderId.openAI) return "OpenAI";
  if (provider === ProviderId.anthropic) return "Anthropic";
  return "Caffeine Inference";
}

/**
 * Split a provider error string into a leading status token and the remaining
 * detail. The backend returns the provider's status, code and message verbatim,
 * so the first token is shown as the status and the rest as the detail.
 */
function splitProviderError(message: string): {
  status: string | null;
  detail: string;
} {
  const trimmed = message.trim();
  const match = trimmed.match(/^([A-Za-z][\w-]*)\s*[:·—-]\s*(.+)$/s);
  if (match) return { status: match[1], detail: match[2].trim() };
  return { status: null, detail: trimmed };
}

/* ------------------------------------------------------------------ */
/* Runtime error model                                                 */
/* ------------------------------------------------------------------ */

/** One actionable runtime error, with the surface it came from. */
interface RuntimeError {
  /** Stable identity for the list key. */
  key: string;
  /** The surface that produced the error. */
  surface: string;
  /** The exact message the backend or browser produced. */
  message: string;
  /** The next step a person can take. */
  nextStep: string;
}

/** The next step for a realtime voice connection state. */
function voiceNextStep(state: RealtimeVoiceConnectionState): string {
  if (state === RealtimeVoiceConnectionState.notConfigured)
    return "An administrator must store an OpenAI credential and assign OpenAI as the Realtime provider in Intelligence Settings.";
  if (state === RealtimeVoiceConnectionState.shutdown)
    return "An administrator must turn off emergency shutdown in Intelligence Settings.";
  if (state === RealtimeVoiceConnectionState.allowanceExhausted)
    return "Raise the voice allowance or spending cap in Intelligence Settings, then start a new session.";
  return "Check the provider credential and model in Intelligence Settings, then start a new session.";
}

/** The next step for a system-awareness read failure. */
const AWARENESS_NEXT_STEP =
  "Retry the read. If it keeps failing, confirm the backend is reachable and that your account still has access.";

/** The next step for a failed awareness tool call. */
function awarenessToolNextStep(outcome: RecordQueryOutcome): string {
  if (outcome === RecordQueryOutcome.denied)
    return "Your account is not permitted to run this capability. Ask an administrator to grant access.";
  return "Retry the capability. If it keeps failing, confirm the backend is reachable.";
}

/**
 * Collect every actionable runtime error from the voice session and from
 * system-awareness calls. Each error carries the surface it came from, the
 * exact message, and the next step a person can take.
 */
function collectRuntimeErrors({
  voiceStatus,
  voiceError,
  voiceFailure,
  voiceTermination,
  awarenessError,
  awarenessToolError,
}: {
  voiceStatus: RealtimeVoiceStatus | null;
  voiceError: string | null;
  voiceFailure: {
    httpStatus: number;
    providerErrorCode: string;
    providerErrorMessage: string;
    summary: string;
    stage?: string;
    kind?: RealtimeFailureKind;
  } | null;
  voiceTermination: string | null;
  awarenessError: string | null;
  awarenessToolError: {
    name: string;
    message: string;
    outcome: RecordQueryOutcome;
  } | null;
}): RuntimeError[] {
  const errors: RuntimeError[] = [];

  if (voiceFailure) {
    const status =
      voiceFailure.httpStatus > 0 ? `Status ${voiceFailure.httpStatus} · ` : "";
    const plain = voiceFailure.kind
      ? voiceFailureMessage(voiceFailure.kind)
      : null;
    errors.push({
      key: "voice-failure",
      surface: voiceFailure.stage
        ? `Voice session · browser · ${voiceFailure.stage}`
        : "Voice session · provider",
      message: sanitizeVoiceText(
        `${plain ? `${plain.user} ` : ""}${status}${voiceFailure.providerErrorCode} — ${voiceFailure.providerErrorMessage}`,
      ),
      nextStep: plain
        ? `${plain.admin}${
            plain.autoRetry ? "" : " Voice will not reconnect by itself."
          }`
        : voiceFailure.stage === "microphone"
          ? "Allow microphone access for this site, then start a new session."
          : "Check the OpenAI credential and Realtime model in Intelligence Settings, then start a new session.",
    });
  }

  if (voiceError) {
    errors.push({
      key: "voice-error",
      surface: "Voice session · browser",
      message: sanitizeVoiceText(voiceError),
      nextStep:
        "Allow microphone access for this site and confirm the browser supports WebRTC, then start a new session.",
    });
  }

  if (voiceTermination) {
    errors.push({
      key: "voice-termination",
      surface: "Voice session · terminated",
      message: voiceTermination,
      nextStep:
        "Start a new session. If it terminates again, check the provider credential and allowance in Intelligence Settings.",
    });
  }

  if (
    voiceStatus &&
    voiceStatus.state === RealtimeVoiceConnectionState.error &&
    voiceStatus.lastError
  ) {
    errors.push({
      key: "voice-status-error",
      surface: "Voice session · backend status",
      message: sanitizeVoiceText(voiceStatus.lastError),
      nextStep: voiceNextStep(voiceStatus.state),
    });
  }

  if (awarenessError) {
    errors.push({
      key: "awareness-read",
      surface: "System awareness · read",
      message: awarenessError,
      nextStep: AWARENESS_NEXT_STEP,
    });
  }

  if (awarenessToolError) {
    errors.push({
      key: "awareness-tool",
      surface: `System awareness · ${awarenessToolError.name}`,
      message: awarenessToolError.message,
      nextStep: awarenessToolNextStep(awarenessToolError.outcome),
    });
  }

  return errors;
}

/* ------------------------------------------------------------------ */
/* Presentational pieces                                               */
/* ------------------------------------------------------------------ */

function Section({
  ocid,
  title,
  children,
}: {
  ocid: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      data-ocid={ocid}
      className="rounded-lg border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface))] p-4"
    >
      <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[oklch(var(--os2-muted))]">
        {title}
      </p>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-[oklch(var(--os2-border)/0.6)] pb-1.5">
      <dt className="text-sm text-[oklch(var(--os2-muted))]">{label}</dt>
      <dd
        className={cn(
          "min-w-0 break-words text-right text-sm text-[oklch(var(--os2-foreground))]",
          mono && "font-mono",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

type MatchState = "match" | "mismatch" | "unverified";

function matchTone(state: MatchState): string {
  if (state === "match") return "text-[oklch(var(--living-intel-health-ok))]";
  if (state === "mismatch")
    return "text-[oklch(var(--living-intel-health-error))]";
  return "text-[oklch(var(--living-intel-health-warn))]";
}

function matchLabel(state: MatchState): string {
  if (state === "match") return "Frontend and backend match";
  if (state === "mismatch") return "Build mismatch";
  return "Unverified";
}

/**
 * The build identity section: the frontend build identifier generated at build
 * time, the backend build identifier from the backend, the backend canister the
 * frontend is bound to, and a plain statement of whether the running draft
 * matches the current source. It never claims a match it cannot confirm.
 */
function BuildIdentitySection({
  diag,
  backendIdentity,
  backendIdentityLoading,
  backendIdentityError,
  runtimeCanisterId,
  runtimeCanisterLoading,
}: {
  diag: IntelligenceDiagnostics;
  backendIdentity: BackendBuildIdentity | null;
  backendIdentityLoading: boolean;
  backendIdentityError: boolean;
  runtimeCanisterId: string | null;
  runtimeCanisterLoading: boolean;
}) {
  const backendBuildTime = formatTimestamp(backendIdentity?.buildTimestamp);

  const frontendId = FRONTEND_BUILD_ID || null;
  const backendId = backendIdentity?.buildId || null;
  const deployedVersion = backendIdentity?.deployedVersion || null;

  // One build identity: the frontend's FRONTEND_BUILD_ID is compared with the
  // backend's own buildId. A match is claimed only when both are present and
  // equal; otherwise the state is explicitly a mismatch or unverified.
  let state: MatchState = "unverified";
  if (frontendId && backendId) {
    state = frontendId === backendId ? "match" : "mismatch";
  }

  const canisterId = runtimeCanisterId ?? resolveBackendCanisterId();
  const backendValue = (value: string | null) =>
    backendIdentityLoading
      ? "Reading…"
      : backendIdentityError
        ? "Unavailable"
        : (value ?? "Unavailable");

  return (
    <Section ocid="intelligence_diagnostics.build" title="Build identity">
      <div
        data-ocid={
          state === "mismatch"
            ? "intelligence_diagnostics.build.mismatch_state"
            : "intelligence_diagnostics.build.match_state"
        }
        aria-live="polite"
        className={cn(
          "mb-3 flex items-start gap-2",
          state === "mismatch"
            ? "sov-mismatch"
            : state === "match"
              ? "rounded-md border border-[oklch(var(--living-intel-source-active)/0.45)] bg-[oklch(var(--living-intel-source-active-soft))] px-3 py-2"
              : "rounded-md border border-[oklch(var(--living-intel-health-warn)/0.45)] bg-[oklch(var(--living-intel-source-fallback-soft))] px-3 py-2",
        )}
      >
        {state === "match" ? (
          <Activity
            className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-intel-health-ok))]"
            aria-hidden="true"
          />
        ) : state === "mismatch" ? (
          <AlertCircle
            className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-intel-health-error))]"
            aria-hidden="true"
          />
        ) : (
          <CircleHelp
            className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-intel-health-warn))]"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0">
          <p className={cn("text-sm font-semibold", matchTone(state))}>
            {matchLabel(state)}
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-[oklch(var(--os2-foreground))]">
            {state === "match"
              ? "The frontend and backend were released together from the same build."
              : state === "mismatch"
                ? `The frontend build (${frontendId}) differs from the backend build (${backendId}). One side is stale; republish the draft so both come from the same build.`
                : "A match cannot be confirmed because one or both build identifiers are unavailable. Treat the running draft as unverified."}
          </p>
        </div>
      </div>

      <dl className="grid gap-2 sm:grid-cols-2">
        {state === "match" ? (
          <Row label="Build" value={frontendId ?? "Unavailable"} mono />
        ) : (
          <>
            <Row
              label="Frontend build"
              value={frontendId ?? "Unavailable"}
              mono
            />
            <Row label="Backend build" value={backendValue(backendId)} mono />
          </>
        )}
        <Row
          label="Deployed version"
          value={backendValue(deployedVersion)}
          mono
        />
        <Row label="Built at" value={backendValue(backendBuildTime)} />
        <Row
          label="Backend canister"
          value={
            runtimeCanisterLoading ? "Reading…" : (canisterId ?? "Not bound")
          }
          mono
        />
        <Row
          label="Diagnostics read at"
          value={formatTimestamp(diag.generatedAt) ?? "—"}
        />
      </dl>
    </Section>
  );
}

/**
 * The Realtime provider section: the assigned provider, whether an OpenAI
 * credential is actually stored, whether the provider is activated, and the
 * real reason when it is not.
 */
function RealtimeProviderSection({
  diag,
  resolution,
  loading,
  error,
}: {
  diag: IntelligenceDiagnostics;
  resolution: RealtimeProviderResolution | null;
  loading: boolean;
  error: boolean;
}) {
  const assigned = resolution?.assignedProvider ?? diag.realtimeProvider;
  const resolved = resolution?.resolvedProvider ?? diag.realtimeProvider;
  const credentialStored =
    resolution?.credentialStored ?? diag.realtimeCredentialStored;
  const activated = resolution?.activated ?? diag.realtimeActivated;
  const usable = resolution?.usable ?? false;
  const reason = resolution?.reason ?? null;

  const assignedIsOpenAi = assigned === ProviderId.openAI;
  const resolvedIsOpenAi = resolved === ProviderId.openAI;

  return (
    <Section
      ocid="intelligence_diagnostics.realtime_provider"
      title="Realtime provider"
    >
      {loading ? (
        <p
          data-ocid="intelligence_diagnostics.realtime_provider.loading_state"
          className="flex items-center gap-2 text-sm text-[oklch(var(--os2-muted))]"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Reading the Realtime provider…
        </p>
      ) : (
        <div className="space-y-3">
          <p
            data-ocid="intelligence_diagnostics.realtime_provider.assigned"
            className="text-sm leading-relaxed text-[oklch(var(--os2-foreground))]"
          >
            Assigned Realtime provider:{" "}
            <span className="font-semibold">{providerName(assigned)}</span>
            {assignedIsOpenAi ? null : (
              <span className="text-[oklch(var(--living-intel-health-warn))]">
                {" "}
                — OpenAI is not assigned
              </span>
            )}
          </p>

          <dl className="grid gap-2 sm:grid-cols-2">
            <Row
              label="OpenAI credential stored"
              value={credentialStored ? "Yes" : "No"}
            />
            <Row label="Provider activated" value={activated ? "Yes" : "No"} />
            <Row
              label="Resolved provider"
              value={providerName(resolved)}
              mono
            />
            <Row label="Usable for a session" value={usable ? "Yes" : "No"} />
          </dl>

          {!resolvedIsOpenAi && assignedIsOpenAi ? (
            <p className="text-sm leading-relaxed text-[oklch(var(--living-intel-health-warn))]">
              OpenAI is assigned but the session would resolve to{" "}
              {providerName(resolved)}. Store an OpenAI credential and pass a
              connection test so OpenAI is actually used.
            </p>
          ) : null}

          {reason ? (
            <div
              data-ocid="intelligence_diagnostics.realtime_provider.reason"
              className="rounded-md border border-dashed border-[oklch(var(--os2-border))] px-3 py-2"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--os2-muted))]">
                Why it is not active
              </p>
              <p className="mt-1 break-words text-sm leading-relaxed text-[oklch(var(--os2-foreground))]">
                {reason}
              </p>
            </div>
          ) : activated ? (
            <p className="text-sm leading-relaxed text-[oklch(var(--living-intel-health-ok))]">
              OpenAI is assigned, a credential is stored and the provider is
              activated.
            </p>
          ) : null}

          {error ? (
            <p className="text-sm leading-relaxed text-[oklch(var(--living-intel-health-warn))]">
              The provider resolution could not be read just now; the values
              above come from the diagnostics snapshot.
            </p>
          ) : null}
        </div>
      )}
    </Section>
  );
}

/**
 * The runtime errors section: every actionable error from the voice session and
 * from system-awareness calls, each with the surface it came from, the exact
 * message, and the next step a person can take. A stale error is cleared after a
 * successful connection or a successful awareness call, so this section never
 * shows an error that has already been resolved.
 */
function RuntimeErrorsSection({
  errors,
  onRetry,
}: {
  errors: RuntimeError[];
  onRetry: () => void;
}) {
  return (
    <Section
      ocid="intelligence_diagnostics.runtime_errors"
      title="Runtime errors"
    >
      {errors.length === 0 ? (
        <p
          data-ocid="intelligence_diagnostics.runtime_errors.empty_state"
          className="text-sm leading-relaxed text-[oklch(var(--living-intel-health-ok))]"
        >
          No runtime errors. The voice session and system-awareness calls are
          reporting no failures.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {errors.map((error) => (
            <li
              key={error.key}
              data-ocid={`intelligence_diagnostics.runtime_errors.item.${error.key}`}
              className="rounded-md border border-[oklch(var(--living-intel-source-blocked)/0.4)] bg-[oklch(var(--living-intel-source-blocked-soft))] px-3 py-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-intel-health-error))]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[oklch(var(--os2-muted))]">
                    {error.surface}
                  </p>
                  <p className="mt-1 break-words text-sm leading-relaxed text-[oklch(var(--os2-foreground))]">
                    {error.message}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--os2-muted))]">
                    <span className="font-semibold text-[oklch(var(--os2-foreground))]">
                      Next step:{" "}
                    </span>
                    {error.nextStep}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        data-ocid="intelligence_diagnostics.runtime_errors.retry_button"
        onClick={onRetry}
        className="os2-focus mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--os2-border))] px-3 text-xs font-semibold text-[oklch(var(--os2-foreground))] transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)]"
      >
        <RotateCcw className="size-3.5" aria-hidden="true" />
        Re-read errors
      </button>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Personal setup — the signed-in person's one initialization step     */
/* ------------------------------------------------------------------ */

function roleLabel(userRole: UserRole | undefined): string {
  if (userRole === UserRole.admin) return "Administrator";
  if (userRole === UserRole.user) return "User";
  if (userRole === UserRole.guest) return "Guest";
  return "Not read yet";
}

function PersonalSetupSection() {
  const context = usePersonalContext();
  const userRole = useCallerUserRole();
  const profileCreated = formatTimestamp(context.data?.profile.createdAt);
  const current = context.error;
  const last = context.lastError;

  const profileStatus = context.data
    ? `Ready · created ${profileCreated ?? "at an unreadable time"}`
    : current?.kind === "anonymous"
      ? "Signed out"
      : current?.kind === "registrationRequired"
        ? `Registration required: ${current.reason}`
        : current
          ? "Not ready"
          : context.isLoading
            ? "Setting up…"
            : "Not started";

  return (
    <Section
      ocid="intelligence_diagnostics.personal_setup"
      title="Personal setup"
    >
      <dl className="grid gap-2 sm:grid-cols-2">
        <Row
          label="Platform role"
          value={
            context.data
              ? userRole.isError
                ? `Could not be read: ${userRole.error instanceof Error ? userRole.error.message : String(userRole.error)}`
                : roleLabel(userRole.data)
              : "Waiting for setup"
          }
        />
        <Row label="Personal profile" value={profileStatus} />
      </dl>
      {last ? (
        <div
          data-ocid="intelligence_diagnostics.personal_setup.error_state"
          className="mt-3 rounded-md border border-[oklch(var(--living-intel-source-blocked)/0.4)] bg-[oklch(var(--living-intel-source-blocked-soft))] px-3 py-2"
        >
          <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[oklch(var(--os2-muted))]">
            Last setup error ·{" "}
            {last.occurredAt.toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "medium",
            })}
            {current ? "" : " · resolved"}
          </p>
          <p className="mt-1 break-words text-sm leading-relaxed text-[oklch(var(--os2-foreground))]">
            {last.reason}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--os2-muted))]">
            <span className="font-semibold text-[oklch(var(--os2-foreground))]">
              Next step:{" "}
            </span>
            {last.nextStep}
          </p>
        </div>
      ) : (
        <p
          data-ocid="intelligence_diagnostics.personal_setup.empty_state"
          className="mt-3 text-sm text-[oklch(var(--os2-muted))]"
        >
          No setup errors recorded this session.
        </p>
      )}
      <button
        type="button"
        data-ocid="intelligence_diagnostics.personal_setup.retry_button"
        onClick={() => {
          void context.retry().then((result) => {
            if (result.data) void userRole.refetch();
          });
        }}
        disabled={context.isFetching}
        className="os2-focus mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--os2-border))] px-3 text-xs font-semibold text-[oklch(var(--os2-foreground))] transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)] disabled:opacity-60"
      >
        {context.isFetching ? (
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <RotateCcw className="size-3.5" aria-hidden="true" />
        )}
        Retry setup
      </button>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Transcript retention — a status, never an error                     */
/* ------------------------------------------------------------------ */

function TranscriptRetentionSection() {
  const consent = useRetentionConsent();
  const result = consent.data;
  const known = result?.__kind__ === "success";
  return (
    <Section
      ocid="intelligence_diagnostics.transcript_retention"
      title="Transcript retention"
    >
      <p
        data-ocid="intelligence_diagnostics.transcript_retention.status"
        className="flex items-center gap-2 text-sm leading-relaxed text-[oklch(var(--os2-foreground))]"
      >
        {consent.isLoading ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Info
            className="size-4 shrink-0 text-[oklch(var(--os2-muted))]"
            aria-hidden="true"
          />
        )}
        {consent.isLoading
          ? "Reading your retention setting…"
          : known
            ? transcriptStatusText(
                retentionSwitchEnabled(result, RetentionSwitch.transcripts),
              )
            : "Your retention setting is not available right now."}
      </p>
      <p className="mt-1 text-sm text-[oklch(var(--os2-muted))]">
        Change it any time in Memory.
      </p>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

/**
 * The intelligence diagnostics page: the real connection state, the text and
 * realtime models, the model actually used by the last voice session, separate
 * text and voice connectivity, the frontend and backend build identifiers, the
 * bound backend canister, the assigned Realtime provider, the exact provider
 * error with its status and detail, and every actionable runtime error from the
 * voice session and system-awareness calls. It is administrator-only; the
 * backend enforces that on every read, and this page explains plainly when the
 * viewer is not an administrator.
 */
export default function IntelligenceDiagnosticsPage() {
  const admin = useIsCallerAdmin();
  const connection = useIntelligenceConnectionStatus();
  const diagnostics = useIntelligenceDiagnostics();
  const backendIdentity = useBackendBuildIdentity();
  const resolution = useRealtimeProviderResolution();
  const runtimeCanister = useRuntimeBackendCanisterId();

  // Runtime error sources: the realtime voice status, the caller's system
  // awareness report, and the last awareness tool call. These are the same
  // backend reads the Living surface uses, so Diagnostics reports the real
  // failures rather than a guess.
  const voiceStatus = useRealtimeVoiceStatus();
  const awareness = useSystemAwareness();
  const executeAwareness = useExecuteAwarenessTool();
  const clearVoiceError = useClearRealtimeVoiceError();
  const clearShared = useClearSharedProviderError();
  // The last browser-side voice failure (staged and sanitized) from the live
  // voice controller, shown beside the backend's recorded errors.
  const browserVoiceFailure = useLastBrowserVoiceFailure();

  // The last voice session the backend recorded, so a terminated session's
  // reason is surfaced even when no live session is open on this page.
  const lastSession = useVoiceSessionStatus(
    voiceStatus.data?.lastSessionId ?? null,
  );
  const continuity = useRealtimeContinuity();

  // Clear stale errors after a successful connection: when the connection
  // becomes active and connected, drop any previously shown error state.
  const [staleErrorCleared, setStaleErrorCleared] = useState(false);
  const connectedNow =
    connection.data?.activation === ProviderActivationState.active &&
    connection.data?.connected === true;
  useEffect(() => {
    if (connectedNow) setStaleErrorCleared(true);
  }, [connectedNow]);

  // Clear a stale realtime voice error after a successful connection, so an old
  // failure is never shown beside a working session. The backend clears its own
  // recorded error; the mutation invalidates the realtime voice status query.
  const voiceConnected =
    voiceStatus.data?.state === RealtimeVoiceConnectionState.connected;
  const clearVoiceErrorRef = clearVoiceError.mutate;
  useEffect(() => {
    if (voiceConnected) clearVoiceErrorRef();
  }, [voiceConnected, clearVoiceErrorRef]);

  if (admin.isLoading) {
    return (
      <OsAppPage appKey="intelligence-diagnostics">
        <p
          data-ocid="intelligence_diagnostics.loading_state"
          className="flex items-center gap-2 text-sm text-[oklch(var(--os2-muted))]"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Checking access…
        </p>
      </OsAppPage>
    );
  }

  if (admin.data !== true) {
    return (
      <OsAppPage appKey="intelligence-diagnostics">
        <p
          data-ocid="intelligence_diagnostics.no_permission"
          className="max-w-prose text-sm leading-relaxed text-[oklch(var(--os2-muted))]"
        >
          Diagnostics are available to administrators only. Ask a Nation
          administrator if you need to see the connection details.
        </p>
        {/* Your own setup status, so a failed setup is never hidden behind the
            administrator check that depends on it. */}
        <div className="mt-4">
          <PersonalSetupSection />
        </div>
      </OsAppPage>
    );
  }

  const status = connection.data;
  const diag = diagnostics.data;
  const connected =
    status?.activation === ProviderActivationState.active &&
    status?.connected === true;

  const lastVoiceError = diag?.lastVoiceError
    ? sanitizeVoiceText(diag.lastVoiceError)
    : null;
  const lastFailure = diag?.lastFailureReason
    ? sanitizeVoiceText(diag.lastFailureReason)
    : null;
  const voiceError = lastVoiceError ? splitProviderError(lastVoiceError) : null;
  const failureError = lastFailure ? splitProviderError(lastFailure) : null;

  const showErrorState =
    (connection.isError || diagnostics.isError || !diag) && !staleErrorCleared;

  // The exact browser/provider error from the last failed voice attempt. The
  // backend's realtime voice status carries the last recorded error verbatim.
  const voiceStatusError =
    voiceStatus.data?.state === RealtimeVoiceConnectionState.error
      ? (voiceStatus.data.lastError ?? null)
      : null;

  // A terminated session's reason, read from the last session's status.
  const voiceTermination =
    lastSession.data?.terminationReason !== undefined
      ? `The last voice session ended: ${lastSession.data.terminationReason}.`
      : null;

  // The system-awareness read failure, shown with the exact message the backend
  // or browser produced.
  const awarenessError =
    awareness.isError && awareness.error instanceof Error
      ? awareness.error.message
      : awareness.isError
        ? "The system awareness report could not be read."
        : null;

  // The last awareness tool call failure, with the capability name and outcome.
  const awarenessToolError =
    executeAwareness.isError && executeAwareness.variables
      ? {
          name: executeAwareness.variables.name,
          message:
            executeAwareness.error instanceof Error
              ? executeAwareness.error.message
              : "The capability could not be run.",
          outcome: RecordQueryOutcome.notQueried,
        }
      : null;

  const runtimeErrors = collectRuntimeErrors({
    voiceStatus: voiceStatus.data ?? null,
    voiceError: voiceStatusError,
    voiceFailure: browserVoiceFailure,
    voiceTermination,
    awarenessError,
    awarenessToolError,
  });

  // A successful awareness read clears any stale awareness error: the query
  // only reports an error while the latest read failed, so a fresh success
  // removes it from the list above automatically.

  const retryRuntimeErrors = () => {
    void voiceStatus.refetch();
    void awareness.refetch();
    void lastSession.refetch();
    void continuity.refetch();
  };

  return (
    <OsAppPage appKey="intelligence-diagnostics">
      <Toaster position="bottom-center" />
      <header className="mb-4 flex items-center gap-2">
        <Activity
          className="size-5 text-[oklch(var(--os2-cyan))]"
          aria-hidden="true"
        />
        <h1 className="font-display text-xl font-medium text-[oklch(var(--os2-foreground))]">
          Intelligence Diagnostics
        </h1>
      </header>

      {connection.isLoading || diagnostics.isLoading ? (
        <p
          data-ocid="intelligence_diagnostics.loading_state"
          className="flex items-center gap-2 text-sm text-[oklch(var(--os2-muted))]"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Reading the connection…
        </p>
      ) : showErrorState ? (
        <div
          data-ocid="intelligence_diagnostics.error_state"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-[oklch(var(--living-intel-source-blocked)/0.4)] bg-[oklch(var(--living-intel-source-blocked-soft))] px-3 py-2"
        >
          <AlertCircle
            className="size-4 text-[oklch(var(--living-intel-source-blocked))]"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1 text-sm text-[oklch(var(--os2-foreground))]">
            The diagnostics could not be read just now.
          </p>
          <button
            type="button"
            data-ocid="intelligence_diagnostics.retry_button"
            onClick={() => {
              setStaleErrorCleared(false);
              void connection.refetch();
              void diagnostics.refetch();
              void backendIdentity.refetch();
              void resolution.refetch();
            }}
            className="os2-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--os2-border))] px-3 text-xs font-semibold text-[oklch(var(--os2-foreground))]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : diag ? (
        <div className="flex flex-col gap-4">
          <Section
            ocid="intelligence_diagnostics.connection"
            title="Connection"
          >
            <p
              data-ocid="intelligence_diagnostics.connection_state"
              className={cn(
                "text-sm font-semibold",
                connected
                  ? "text-[oklch(var(--living-intel-health-ok))]"
                  : "text-[oklch(var(--living-intel-health-error))]",
              )}
            >
              {connected ? "Connected" : "Unavailable"}
            </p>
            <p className="mt-1 text-sm text-[oklch(var(--os2-foreground))]">
              {status?.providerLabel ?? diag.providerLabel} ·{" "}
              {status?.model ?? diag.model ?? "No model"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--os2-muted))]">
              {status?.message ?? "No connection details are available."}
            </p>
            {!connected && status?.reason ? (
              <p className="mt-1 text-sm text-[oklch(var(--living-intel-health-warn))]">
                {status.reason}
              </p>
            ) : null}
          </Section>

          <div className="grid gap-4 sm:grid-cols-2">
            <Section
              ocid="intelligence_diagnostics.text_connectivity"
              title="Text API connectivity"
            >
              <p
                className={cn(
                  "text-sm font-semibold",
                  connectivityTone(diag.textConnectivity),
                )}
              >
                {connectivityLabel(diag.textConnectivity)}
              </p>
              <p className="mt-1 break-words font-mono text-xs text-[oklch(var(--os2-muted))]">
                {diag.model || "No text model selected"}
              </p>
            </Section>
            <Section
              ocid="intelligence_diagnostics.voice_connectivity"
              title="Native voice connectivity"
            >
              <p
                className={cn(
                  "flex items-center gap-1.5 text-sm font-semibold",
                  connectivityTone(diag.voiceConnectivity),
                )}
              >
                <Mic className="size-4" aria-hidden="true" />
                {connectivityLabel(diag.voiceConnectivity)}
              </p>
              <p className="mt-1 break-words font-mono text-xs text-[oklch(var(--os2-muted))]">
                {diag.realtimeModel || "No realtime model selected"}
              </p>
            </Section>
          </div>

          <Section ocid="intelligence_diagnostics.models" title="Models">
            <dl className="grid gap-2 sm:grid-cols-2">
              <Row label="Provider" value={diag.providerLabel} />
              <Row
                label="Text model"
                value={diag.model || "None selected"}
                mono
              />
              <Row
                label="Realtime voice model"
                value={diag.realtimeModel || "None selected"}
                mono
              />
              <Row
                label="Activation"
                value={
                  diag.activation === ProviderActivationState.active
                    ? "Active"
                    : diag.activation === ProviderActivationState.inactive
                      ? "Inactive"
                      : "Not configured"
                }
              />
            </dl>
          </Section>

          <RealtimeProviderSection
            diag={diag}
            resolution={resolution.data ?? null}
            loading={resolution.isLoading}
            error={resolution.isError}
          />

          <RuntimeErrorsSection
            errors={runtimeErrors}
            onRetry={retryRuntimeErrors}
          />

          <PersonalSetupSection />

          <TranscriptRetentionSection />

          <BuildIdentitySection
            diag={diag}
            backendIdentity={backendIdentity.data ?? null}
            backendIdentityLoading={backendIdentity.isLoading}
            backendIdentityError={backendIdentity.isError}
            runtimeCanisterId={runtimeCanister.data ?? null}
            runtimeCanisterLoading={runtimeCanister.isLoading}
          />

          <Section
            ocid="intelligence_diagnostics.voice_session"
            title="Last voice session"
          >
            <dl className="grid gap-2 sm:grid-cols-2">
              <Row
                label="Session id"
                value={diag.lastSessionId ?? "No session yet"}
                mono
              />
              <Row
                label="Session state"
                value={
                  diag.lastSessionState
                    ? sessionStateLabel(diag.lastSessionState)
                    : "No session yet"
                }
              />
              <Row
                label="Model used"
                value={
                  diag.lastSessionId
                    ? diag.realtimeModel || "Unknown"
                    : "No session yet"
                }
                mono
              />
            </dl>
            <div className="mt-3 rounded-md border border-dashed border-[oklch(var(--os2-border))] px-3 py-2">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--os2-muted))]">
                Last voice error
              </p>
              {voiceError ? (
                <div
                  data-ocid="intelligence_diagnostics.last_voice_error"
                  className="mt-1 space-y-1"
                >
                  {voiceError.status ? (
                    <p className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[oklch(var(--living-intel-health-error))]">
                      Status: {voiceError.status}
                    </p>
                  ) : null}
                  <p className="break-words text-sm leading-relaxed text-[oklch(var(--os2-foreground))]">
                    {voiceError.detail}
                  </p>
                </div>
              ) : (
                <p
                  data-ocid="intelligence_diagnostics.last_voice_error"
                  className="mt-1 text-sm leading-relaxed text-[oklch(var(--os2-foreground))]"
                >
                  No voice error has been recorded.
                </p>
              )}
            </div>
          </Section>

          <Section
            ocid="intelligence_diagnostics.usage"
            title="Spending and allowance"
          >
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-[oklch(var(--os2-muted))]">Spent so far</dt>
                <dd className="font-mono text-[oklch(var(--os2-foreground))]">
                  {formatMicros(diag.globalSpentMicros)}
                </dd>
              </div>
              <div>
                <dt className="text-[oklch(var(--os2-muted))]">Global cap</dt>
                <dd className="font-mono text-[oklch(var(--os2-foreground))]">
                  {formatMicros(diag.globalCapMicros)}
                </dd>
              </div>
              <div>
                <dt className="text-[oklch(var(--os2-muted))]">
                  Voice minutes left
                </dt>
                <dd className="font-mono text-[oklch(var(--os2-foreground))]">
                  {diag.voiceMinutesRemaining.toString()}
                </dd>
              </div>
              <div>
                <dt className="text-[oklch(var(--os2-muted))]">
                  Voice sessions left
                </dt>
                <dd className="font-mono text-[oklch(var(--os2-foreground))]">
                  {diag.voiceSessionsRemaining.toString()}
                </dd>
              </div>
            </dl>
            {diag.globalCapReached ? (
              <p className="mt-2 text-sm text-[oklch(var(--living-intel-health-error))]">
                The global spending cap has been reached, so the model will not
                answer until it is raised.
              </p>
            ) : null}
            {diag.emergencyShutdown ? (
              <p className="mt-2 text-sm text-[oklch(var(--living-intel-health-error))]">
                Emergency shutdown is on. Intelligence is paused until an
                administrator turns it off.
              </p>
            ) : null}
          </Section>

          <Section
            ocid="intelligence_diagnostics.last_failure"
            title="Last provider error"
          >
            {failureError ? (
              <div className="space-y-1">
                {failureError.status ? (
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[oklch(var(--living-intel-health-error))]">
                    Status: {failureError.status}
                  </p>
                ) : null}
                <p className="break-words text-sm leading-relaxed text-[oklch(var(--os2-foreground))]">
                  {failureError.detail}
                </p>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-[oklch(var(--os2-foreground))]">
                No provider error has been recorded.
              </p>
            )}
            <div className="sov-glass-divider mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
              <p className="min-w-0 flex-1 text-xs leading-relaxed text-[oklch(var(--os2-muted))]">
                Clear the shared error once the cause is fixed, so everyone can
                try voice again.
              </p>
              <button
                type="button"
                data-ocid="intelligence_diagnostics.clear_shared_error_button"
                disabled={clearShared.isPending}
                onClick={() => {
                  clearShared.mutate(undefined, {
                    onSuccess: (message) => {
                      toast.success(
                        message || "The shared voice error has been cleared.",
                      );
                    },
                    onError: (cause) => {
                      toast.error(
                        cause instanceof Error
                          ? cause.message
                          : "The shared error could not be cleared.",
                      );
                    },
                  });
                }}
                className="os2-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--os2-border))] px-3 text-xs font-semibold text-[oklch(var(--os2-foreground))] disabled:opacity-50"
              >
                {clearShared.isPending ? (
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                )}
                {clearShared.isPending ? "Clearing…" : "Clear shared error"}
              </button>
            </div>
          </Section>

          <div
            data-ocid="intelligence_diagnostics.credential_notice"
            className="flex items-start gap-2 rounded-lg border border-[oklch(var(--living-intel-health-warn)/0.45)] bg-[oklch(var(--living-intel-source-fallback-soft))] px-3 py-2"
          >
            <ShieldAlert
              className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-intel-health-warn))]"
              aria-hidden="true"
            />
            <p className="text-sm leading-relaxed text-[oklch(var(--os2-foreground))]">
              The administrator credential is held in canister state. It is
              never sent to the browser, but it is not protected from replica
              operators: anyone who can read the canister's memory can read it.
            </p>
          </div>
        </div>
      ) : null}
    </OsAppPage>
  );
}
