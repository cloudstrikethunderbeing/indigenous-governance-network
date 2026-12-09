import {
  type CapabilityReport,
  type ConnectionTestOutcome,
  type ConnectionTestResult,
  type CredentialView,
  type ImageGenerationSettings,
  type ImageGenerationSettingsInput,
  type InferenceQuotaSettings,
  type IntelligenceConfigView,
  IntelligenceSurface,
  type MeteringSummary,
  ProviderActivationState,
  type ProviderConfigView,
  ProviderId,
  type RealtimeProviderAssignmentResult,
  type RealtimeProviderResolution,
  type RealtimeVoiceModelOption,
  type RealtimeVoiceSelection,
  type SurfaceAssignment,
  VoiceSessionState,
  createActor,
} from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  useCapabilityReport,
  useInferenceQuotaSettings,
  useUpdateInferenceQuotaSettings,
} from "@/hooks/useEngine";
import { futureConceptErrorMessage } from "@/hooks/useFutureConcepts";
import {
  connectionTestMessage,
  intelligenceResultMessage,
  useCheckImageModelAvailability,
  useImageGenerationSettings,
  useIntelligenceConfig,
  useIntelligenceConnectionStatus,
  useIntelligenceDiagnostics,
  useMyMeteringSummary,
  useRealtimeVoiceModels,
  useRealtimeVoiceSelection,
  useRevokeProviderCredential,
  useSetEmergencyShutdown,
  useSetImageGenerationSettings,
  useSetProviderCredential,
  useSetRealtimeVoiceSelection,
  useSetSurfaceAssignment,
  useTestProviderConnection,
  useTestRealtimeVoiceConnection,
  useTestTextConnection,
} from "@/hooks/useIntelligence";
import { useIsCallerAdmin } from "@/hooks/useQueries";
import {
  useLastBrowserVoiceFailure,
  voiceFailureMessage,
} from "@/hooks/useVoice";
import { cn } from "@/lib/utils";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Loader2,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { type FormEvent, useState } from "react";

/* ------------------------------------------------------------------ */
/* Provider catalogue — plain-language copy for each option            */
/* ------------------------------------------------------------------ */

type ProviderMeta = {
  id: ProviderId;
  name: string;
  blurb: string;
  native: boolean;
  models: { id: string; label: string; note: string }[];
};

const PROVIDERS: ProviderMeta[] = [
  {
    id: ProviderId.caffeineInference,
    name: "Caffeine Inference",
    blurb:
      "Built into this Nation. Always available, no key to manage, and billed through your own usage allowance.",
    native: true,
    models: [
      {
        id: "caffeine-standard",
        label: "Standard",
        note: "Balanced speed and depth for everyday conversation.",
      },
      {
        id: "caffeine-deep",
        label: "Deep",
        note: "Slower, more thorough reasoning for complex questions.",
      },
    ],
  },
  {
    id: ProviderId.openAI,
    name: "OpenAI",
    blurb:
      "An external provider you connect with your own API key. Usage is billed by OpenAI to your account.",
    native: false,
    models: [
      {
        id: "gpt-4o",
        label: "GPT-4o",
        note: "Fast, capable general conversation.",
      },
      {
        id: "gpt-4o-mini",
        label: "GPT-4o mini",
        note: "Lower cost, lighter answers.",
      },
    ],
  },
  {
    id: ProviderId.anthropic,
    name: "Anthropic",
    blurb:
      "An external provider you connect with your own API key. Usage is billed by Anthropic to your account.",
    native: false,
    models: [
      {
        id: "claude-sonnet",
        label: "Claude Sonnet",
        note: "Careful, long-form reasoning.",
      },
      {
        id: "claude-haiku",
        label: "Claude Haiku",
        note: "Quick, economical responses.",
      },
    ],
  },
];

const SURFACES: {
  id: IntelligenceSurface;
  name: string;
  blurb: string;
}[] = [
  {
    id: IntelligenceSurface.sidekick,
    name: "Kin conversation",
    blurb: "The assistant people talk to across the Nation.",
  },
  {
    id: IntelligenceSurface.discovery,
    name: "Discovery classification",
    blurb: "Sorts ideas, proposals and people into themes.",
  },
];

/** The curated realtime voices offered alongside the selected model. */
const REALTIME_VOICES: { id: string; label: string }[] = [
  { id: "alloy", label: "Alloy — neutral" },
  { id: "ash", label: "Ash — warm" },
  { id: "ballad", label: "Ballad — expressive" },
  { id: "coral", label: "Coral — bright" },
  { id: "echo", label: "Echo — steady" },
  { id: "sage", label: "Sage — calm" },
  { id: "shimmer", label: "Shimmer — light" },
  { id: "verse", label: "Verse — rich" },
];

const DEFAULT_REALTIME_MODEL = "gpt-realtime";

function providerMeta(id: ProviderId): ProviderMeta {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];
}

function formatTimestamp(timestamp: bigint | undefined): string | null {
  if (timestamp === undefined) return null;
  const date = new Date(Number(timestamp / 1_000_000n));
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatMicros(micros: bigint): string {
  return `$${(Number(micros) / 1_000_000).toFixed(2)}`;
}

function formatCount(value: bigint): string {
  return Number(value).toLocaleString();
}

/* ------------------------------------------------------------------ */
/* Small presentational pieces                                         */
/* ------------------------------------------------------------------ */

function Panel({
  title,
  description,
  children,
  ocid,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  ocid: string;
}) {
  return (
    <section
      data-ocid={ocid}
      className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 sm:p-5"
    >
      <header className="mb-4 space-y-1">
        <h3 className="font-display text-lg font-medium tracking-tight text-[oklch(var(--living-foreground))]">
          {title}
        </h3>
        <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
          {description}
        </p>
      </header>
      {children}
    </section>
  );
}

function StatusPill({
  tone,
  children,
}: {
  tone: "active" | "fallback" | "blocked" | "idle";
  children: React.ReactNode;
}) {
  const toneClass = {
    active:
      "border-[oklch(var(--living-intel-source-active))] text-[oklch(var(--living-intel-source-active))]",
    fallback:
      "border-[oklch(var(--living-intel-source-fallback))] text-[oklch(var(--living-intel-source-fallback))]",
    blocked:
      "border-[oklch(var(--living-intel-source-blocked))] text-[oklch(var(--living-intel-source-blocked))]",
    idle: "border-[oklch(var(--living-border))] text-[oklch(var(--living-muted))]",
  }[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[0.62rem] font-semibold uppercase tracking-[0.1em]",
        toneClass,
      )}
    >
      {children}
    </span>
  );
}

function activationTone(
  state: ProviderActivationState,
): "active" | "fallback" | "idle" {
  if (state === ProviderActivationState.active) return "active";
  if (state === ProviderActivationState.inactive) return "fallback";
  return "idle";
}

function activationLabel(state: ProviderActivationState): string {
  if (state === ProviderActivationState.active) return "Active";
  if (state === ProviderActivationState.inactive) return "Inactive";
  return "Not configured";
}

function testTone(result: ConnectionTestResult | undefined) {
  if (!result) return "idle" as const;
  return result.__kind__ === "succeeded"
    ? ("active" as const)
    : ("blocked" as const);
}

function voiceSessionStateLabel(state: VoiceSessionState): string {
  if (state === VoiceSessionState.active) return "Active";
  if (state === VoiceSessionState.ended) return "Ended";
  return "Terminated";
}

/**
 * One connectivity state, labelled plainly. Text API and native voice are
 * reported separately so an administrator can tell which path is down.
 */
function ConnectivityCard({
  ocid,
  title,
  state,
}: {
  ocid: string;
  title: string;
  state: ProviderActivationState;
}) {
  const tone = activationTone(state);
  const label =
    state === ProviderActivationState.active
      ? "Connected"
      : state === ProviderActivationState.inactive
        ? "Not connected"
        : "Not configured";
  return (
    <div
      data-ocid={ocid}
      className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
        {title}
      </p>
      <p className="mt-1.5">
        <StatusPill tone={tone}>{label}</StatusPill>
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Native connection status — concise, with a retry action             */
/* ------------------------------------------------------------------ */

/** One connection test's real outcome: status, code and message. */
function ConnectionTestReport({
  ocid,
  label,
  outcome,
  pending,
  error,
}: {
  ocid: string;
  label: string;
  outcome: ConnectionTestOutcome | null;
  pending: boolean;
  error: string | null;
}) {
  if (pending) {
    return (
      <p
        data-ocid={`${ocid}.loading_state`}
        className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Testing {label.toLowerCase()}…
      </p>
    );
  }
  if (error) {
    return (
      <p
        data-ocid={`${ocid}.error_state`}
        className="text-sm leading-relaxed text-[oklch(var(--living-intel-health-error))]"
      >
        {error}
      </p>
    );
  }
  if (!outcome) {
    return (
      <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
        Not tested yet.
      </p>
    );
  }
  return (
    <div data-ocid={`${ocid}.result`} className="space-y-1">
      <p
        className={cn(
          "flex items-center gap-1.5 text-sm font-medium",
          outcome.succeeded
            ? "text-[oklch(var(--living-intel-health-ok))]"
            : "text-[oklch(var(--living-intel-health-error))]",
        )}
      >
        {outcome.succeeded ? (
          <CircleCheck className="size-4" aria-hidden="true" />
        ) : (
          <CircleAlert className="size-4" aria-hidden="true" />
        )}
        {outcome.succeeded ? "Passed" : "Failed"}
      </p>
      <p className="break-words text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
        {outcome.summary || outcome.message || "No detail was returned."}
      </p>
      <p className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-xs text-[oklch(var(--living-muted))]">
        <span>Status: {outcome.status.toString()}</span>
        <span>Code: {outcome.code || "—"}</span>
      </p>
      {outcome.message && outcome.message !== outcome.summary ? (
        <p className="break-words text-xs leading-relaxed text-[oklch(var(--living-muted))]">
          {outcome.message}
        </p>
      ) : null}
    </div>
  );
}

function ConnectionStatusPanel() {
  const connection = useIntelligenceConnectionStatus();
  const textTest = useTestTextConnection();
  const voiceTest = useTestRealtimeVoiceConnection();
  const [textOutcome, setTextOutcome] = useState<ConnectionTestOutcome | null>(
    null,
  );
  const [voiceOutcome, setVoiceOutcome] =
    useState<ConnectionTestOutcome | null>(null);
  const [textError, setTextError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const status = connection.data;
  const connected =
    status?.connected === true &&
    status.activation === ProviderActivationState.active;

  function runTextTest() {
    setTextError(null);
    textTest.mutate(undefined, {
      onSuccess: (outcome) => {
        setTextOutcome(outcome);
        void connection.refetch();
      },
      onError: () => {
        setTextError("The text test could not run. Please try again.");
      },
    });
  }

  function runVoiceTest() {
    setVoiceError(null);
    voiceTest.mutate(undefined, {
      onSuccess: (outcome) => {
        setVoiceOutcome(outcome);
        void connection.refetch();
      },
      onError: () => {
        setVoiceError("The voice test could not run. Please try again.");
      },
    });
  }

  return (
    <div
      data-ocid="intelligence.connection.panel"
      className={cn(
        "flex flex-col gap-4 rounded-lg border p-4",
        connected
          ? "border-[oklch(var(--living-intel-source-active)/0.45)] bg-[oklch(var(--living-intel-source-active-soft))]"
          : "border-[oklch(var(--living-intel-source-blocked)/0.45)] bg-[oklch(var(--living-intel-source-blocked-soft))]",
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {connected ? (
          <CircleCheck
            className="mt-0.5 size-5 shrink-0 text-[oklch(var(--living-intel-health-ok))]"
            aria-hidden="true"
          />
        ) : (
          <CircleAlert
            className="mt-0.5 size-5 shrink-0 text-[oklch(var(--living-intel-health-error))]"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0">
          <p
            data-ocid="intelligence.connection.state"
            className="text-sm font-medium text-[oklch(var(--living-foreground))]"
          >
            {connection.isLoading
              ? "Checking the connection…"
              : connected
                ? "Native intelligence is connected"
                : "Native intelligence is unavailable"}
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            {status
              ? `${status.providerLabel} · ${status.model || "no model selected"}`
              : "No provider is configured yet."}
          </p>
          {!connected && status?.reason ? (
            <p
              data-ocid="intelligence.connection.reason"
              className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-intel-health-warn))]"
            >
              {status.reason}
            </p>
          ) : null}
          {!connected && !status?.reason && status?.message ? (
            <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
              {status.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div
          data-ocid="intelligence.connection.text_test"
          className="flex flex-col gap-2 rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
              Text connection
            </p>
            <Button
              type="button"
              variant="outline"
              data-ocid="intelligence.connection.text_test_button"
              onClick={runTextTest}
              disabled={textTest.isPending}
              className="h-11 shrink-0 rounded-md"
            >
              {textTest.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="size-4" aria-hidden="true" />
              )}
              Test text
            </Button>
          </div>
          <ConnectionTestReport
            ocid="intelligence.connection.text_test"
            label="Text connection"
            outcome={textOutcome}
            pending={textTest.isPending}
            error={textError}
          />
        </div>

        <div
          data-ocid="intelligence.connection.voice_test"
          className="flex flex-col gap-2 rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
              Realtime voice connection
            </p>
            <Button
              type="button"
              variant="outline"
              data-ocid="intelligence.connection.voice_test_button"
              onClick={runVoiceTest}
              disabled={voiceTest.isPending}
              className="h-11 shrink-0 rounded-md"
            >
              {voiceTest.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="size-4" aria-hidden="true" />
              )}
              Test voice
            </Button>
          </div>
          <ConnectionTestReport
            ocid="intelligence.connection.voice_test"
            label="Realtime voice connection"
            outcome={voiceOutcome}
            pending={voiceTest.isPending}
            error={voiceError}
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* OpenAI Realtime provider — assignment, credential and activation    */
/* ------------------------------------------------------------------ */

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

/** Assign OpenAI as the Realtime provider through the backend method. */
function useAssignOpenAiRealtimeProvider() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<RealtimeProviderAssignmentResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.assignOpenAiRealtimeProvider();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "config"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "realtimeProviderResolution"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "diagnostics"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "connectionStatus"],
      });
    },
  });
}

function realtimeAssignmentMessage(
  result: RealtimeProviderAssignmentResult,
): string | null {
  switch (result.__kind__) {
    case "invalid":
      return result.invalid.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    default:
      return null;
  }
}

/**
 * The OpenAI Realtime provider panel: assign OpenAI as the Realtime provider,
 * enter, replace, test and revoke the OpenAI credential, and reflect the
 * activated state immediately after a successful save and test. The stored
 * secret is never shown — only whether one is stored.
 */
function OpenAiRealtimePanel() {
  const config = useIntelligenceConfig();
  const resolution = useRealtimeProviderResolution();
  const assign = useAssignOpenAiRealtimeProvider();
  const setCredential = useSetProviderCredential();
  const revoke = useRevokeProviderCredential();
  const test = useTestProviderConnection();
  const queryClient = useQueryClient();

  const [secret, setSecret] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openAiConfig = config.data?.providers.find(
    (p) => p.provider === ProviderId.openAI,
  );
  const credential: CredentialView = openAiConfig?.credential ?? {
    stored: false,
    maskedHint: "",
  };

  const res = resolution.data ?? null;
  const assigned = res?.assignedProvider ?? ProviderId.caffeineInference;
  const resolved = res?.resolvedProvider ?? ProviderId.caffeineInference;
  const credentialStored = res?.credentialStored ?? credential.stored;
  const activated = res?.activated ?? false;
  const reason = res?.reason ?? null;
  const assignedIsOpenAi = assigned === ProviderId.openAI;

  function refreshResolution() {
    void queryClient.invalidateQueries({
      queryKey: ["intelligence", "realtimeProviderResolution"],
    });
    void queryClient.invalidateQueries({
      queryKey: ["intelligence", "config"],
    });
    void queryClient.invalidateQueries({
      queryKey: ["intelligence", "diagnostics"],
    });
  }

  function handleAssign() {
    setNotice(null);
    setError(null);
    assign.mutate(undefined, {
      onSuccess: (result) => {
        const message = realtimeAssignmentMessage(result);
        if (message) setError(message);
        else setNotice("OpenAI is now the assigned Realtime provider.");
      },
      onError: () => {
        setError("The provider could not be assigned. Please try again.");
      },
    });
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = secret.trim();
    if (!value) return;
    setNotice(null);
    setError(null);
    setSecret("");
    setCredential.mutate(
      { provider: ProviderId.openAI, secret: value },
      {
        onSuccess: (result) => {
          const message = intelligenceResultMessage(result);
          if (message) {
            setError(message);
            return;
          }
          setNotice("Credential stored. Running a connection test…");
          // Immediately test the stored credential so activation is reflected.
          test.mutate(ProviderId.openAI, {
            onSuccess: (testResult) => {
              const testMessage = connectionTestMessage(testResult);
              if (testMessage) {
                setError(testMessage);
              } else {
                setNotice(
                  "Credential stored and the connection test passed. OpenAI is activated.",
                );
              }
              refreshResolution();
            },
            onError: () => {
              setError(
                "The credential was stored, but the connection test could not run. Please test again.",
              );
              refreshResolution();
            },
          });
        },
        onError: () => {
          setError("The credential could not be stored. Please try again.");
        },
      },
    );
  }

  function handleTest() {
    setNotice(null);
    setError(null);
    test.mutate(ProviderId.openAI, {
      onSuccess: (result) => {
        const message = connectionTestMessage(result);
        if (message) setError(message);
        else setNotice("Connection test passed. OpenAI is activated.");
        refreshResolution();
      },
      onError: () => {
        setError("The test could not run. Please try again.");
      },
    });
  }

  function handleRevoke() {
    setNotice(null);
    setError(null);
    revoke.mutate(ProviderId.openAI, {
      onSuccess: (result) => {
        const message = intelligenceResultMessage(result);
        if (message) setError(message);
        else setNotice("OpenAI credential revoked. The provider is inactive.");
        refreshResolution();
      },
      onError: () => {
        setError("The credential could not be revoked. Please try again.");
      },
    });
  }

  const busy =
    assign.isPending ||
    setCredential.isPending ||
    revoke.isPending ||
    test.isPending;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusPill tone={assignedIsOpenAi ? "active" : "idle"}>
          {assignedIsOpenAi ? "OpenAI assigned" : "OpenAI not assigned"}
        </StatusPill>
        <StatusPill tone={credentialStored ? "active" : "idle"}>
          {credentialStored ? "Credential stored" : "No credential"}
        </StatusPill>
        <StatusPill tone={activated ? "active" : "fallback"}>
          {activated ? "Activated" : "Not activated"}
        </StatusPill>
      </div>

      <p
        data-ocid="intelligence.openai_realtime.assigned"
        className="text-sm leading-relaxed text-[oklch(var(--living-foreground))]"
      >
        Assigned Realtime provider:{" "}
        <span className="font-semibold">
          {assigned === ProviderId.openAI
            ? "OpenAI"
            : assigned === ProviderId.anthropic
              ? "Anthropic"
              : "Caffeine Inference"}
        </span>
        {assignedIsOpenAi && resolved !== ProviderId.openAI ? (
          <span className="text-[oklch(var(--living-intel-health-warn))]">
            {" "}
            — sessions would resolve to{" "}
            {resolved === ProviderId.anthropic
              ? "Anthropic"
              : "Caffeine Inference"}
          </span>
        ) : null}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          data-ocid="intelligence.openai_realtime.assign_button"
          onClick={handleAssign}
          disabled={busy || assignedIsOpenAi}
          className="h-11 rounded-md"
        >
          {assign.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {assignedIsOpenAi ? "OpenAI assigned" : "Assign OpenAI"}
        </Button>
        <Button
          type="button"
          variant="outline"
          data-ocid="intelligence.openai_realtime.test_button"
          onClick={handleTest}
          disabled={busy || !credentialStored}
          className="h-11 rounded-md"
        >
          {test.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          Test connection
        </Button>
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <Label htmlFor="openai-realtime-key" className="sr-only">
            {credentialStored ? "Replace OpenAI API key" : "OpenAI API key"}
          </Label>
          <Input
            id="openai-realtime-key"
            data-ocid="intelligence.openai_realtime.input"
            type="password"
            autoComplete="off"
            placeholder={
              credentialStored
                ? "Enter a new key to replace the stored one"
                : "Paste the OpenAI API key"
            }
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
            className="h-11"
          />
        </div>
        <Button
          type="submit"
          data-ocid="intelligence.openai_realtime.save_button"
          disabled={busy || secret.trim() === ""}
          className="h-11 rounded-md"
        >
          {setCredential.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {credentialStored ? "Replace key" : "Store key"}
        </Button>
        {credentialStored ? (
          <Button
            type="button"
            variant="outline"
            data-ocid="intelligence.openai_realtime.revoke_button"
            onClick={handleRevoke}
            disabled={busy}
            className="h-11 rounded-md"
          >
            {revoke.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            Revoke
          </Button>
        ) : null}
      </form>

      <p className="text-xs leading-relaxed text-[oklch(var(--living-faint))]">
        The key is stored confidentially in canister state and is never sent to
        the browser. Saving a key runs a connection test automatically; the
        provider is activated only after a passing test.
      </p>

      {reason && !activated ? (
        <p
          data-ocid="intelligence.openai_realtime.reason"
          className="text-sm leading-relaxed text-[oklch(var(--living-intel-health-warn))]"
        >
          {reason}
        </p>
      ) : null}

      {notice ? (
        <p
          data-ocid="intelligence.openai_realtime.success"
          className="flex items-center gap-1.5 text-sm text-[oklch(var(--living-intel-health-ok))]"
        >
          <Check className="size-4" aria-hidden="true" /> {notice}
        </p>
      ) : null}
      {error ? (
        <p
          data-ocid="intelligence.openai_realtime.error"
          className="break-words text-sm leading-relaxed text-[oklch(var(--living-intel-health-error))]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Native realtime voice — model and voice, separate from text         */
/* ------------------------------------------------------------------ */

function RealtimeVoicePanel() {
  const models = useRealtimeVoiceModels();
  const selection = useRealtimeVoiceSelection();
  const diagnostics = useIntelligenceDiagnostics();
  const setSelection = useSetRealtimeVoiceSelection();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const current: RealtimeVoiceSelection | null = selection.data ?? null;

  function apply(model: string, voice: string) {
    setNotice(null);
    setError(null);
    setSelection.mutate(
      { model, voice },
      {
        onSuccess: (result) => {
          const message = intelligenceResultMessage(result);
          if (message) setError(message);
          else setNotice("Realtime voice settings saved.");
        },
        onError: () => {
          setError("The change could not be saved. Please try again.");
        },
      },
    );
  }

  if (models.isLoading || selection.isLoading) {
    return (
      <p
        data-ocid="intelligence.realtime.loading_state"
        className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Reading the realtime voice models…
      </p>
    );
  }

  if (models.isError || selection.isError || !current) {
    return (
      <div
        data-ocid="intelligence.realtime.error_state"
        className="flex flex-wrap items-center gap-2 rounded-md border border-[oklch(var(--living-intel-source-blocked)/0.4)] bg-[oklch(var(--living-intel-source-blocked-soft))] px-3 py-2"
      >
        <p className="min-w-0 flex-1 text-sm text-[oklch(var(--living-foreground))]">
          The realtime voice models could not be read just now.
        </p>
        <Button
          type="button"
          variant="outline"
          data-ocid="intelligence.realtime.retry_button"
          onClick={() => {
            void models.refetch();
            void selection.refetch();
          }}
          className="h-11 rounded-md"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Retry
        </Button>
      </div>
    );
  }

  const options: RealtimeVoiceModelOption[] = models.data ?? [];
  const diag = diagnostics.data;
  const lastSessionModel = diag?.realtimeModel ?? null;
  const lastSessionState = diag?.lastSessionState ?? null;
  const lastSessionId = diag?.lastSessionId ?? null;
  const isDefaultModel = current.model === DEFAULT_REALTIME_MODEL;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusPill tone="active">Realtime</StatusPill>
        <span className="text-[oklch(var(--living-muted))]">
          Model:{" "}
          <span className="font-mono text-[oklch(var(--living-foreground))]">
            {current.model}
          </span>
        </span>
        {isDefaultModel ? (
          <StatusPill tone="fallback">Default</StatusPill>
        ) : null}
        <span className="text-[oklch(var(--living-muted))]">
          Voice:{" "}
          <span className="font-mono text-[oklch(var(--living-foreground))]">
            {current.voice || "default"}
          </span>
        </span>
      </div>

      {options.length === 0 ? (
        <p
          data-ocid="intelligence.realtime.empty_state"
          className="text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          No realtime voice models are available from the backend yet.
        </p>
      ) : (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
            Realtime model
          </legend>
          {options.map((option) => {
            const checked = current.model === option.model;
            const isDefault = option.model === DEFAULT_REALTIME_MODEL;
            return (
              <label
                key={option.model}
                className={cn(
                  "flex min-h-[44px] cursor-pointer items-start gap-3 rounded-md border px-3 py-2 transition-colors",
                  checked
                    ? "border-[oklch(var(--living-intel-source-active)/0.5)] bg-[oklch(var(--living-intel-row-selected))]"
                    : "border-[oklch(var(--living-border))] hover:bg-[oklch(var(--living-intel-row-hover))]",
                  setSelection.isPending && "cursor-not-allowed opacity-70",
                )}
              >
                <input
                  type="radio"
                  name="realtime-voice-model"
                  data-ocid={`intelligence.realtime.radio.${option.model}`}
                  className="mt-1 size-4 accent-[oklch(var(--living-cyan))]"
                  checked={checked}
                  disabled={setSelection.isPending}
                  onChange={() => apply(option.model, current.voice)}
                />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-[oklch(var(--living-foreground))]">
                      {option.labelText}
                    </span>
                    {isDefault ? (
                      <StatusPill tone="fallback">Default</StatusPill>
                    ) : null}
                  </span>
                  <span className="block break-words font-mono text-xs text-[oklch(var(--living-muted))]">
                    {option.model}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="realtime-voice">Voice</Label>
        <select
          id="realtime-voice"
          data-ocid="intelligence.realtime.voice_select"
          value={current.voice}
          disabled={setSelection.isPending}
          onChange={(event) => apply(current.model, event.target.value)}
          className="h-11 w-full rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] px-3 text-sm text-[oklch(var(--living-foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-cyan))]"
        >
          {REALTIME_VOICES.some((v) => v.id === current.voice) ? null : (
            <option value={current.voice}>{current.voice || "default"}</option>
          )}
          {REALTIME_VOICES.map((voice) => (
            <option key={voice.id} value={voice.id}>
              {voice.label}
            </option>
          ))}
        </select>
      </div>

      <div
        data-ocid="intelligence.realtime.last_session"
        className="rounded-md border border-dashed border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] px-3 py-2"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
          Model used by the last session
        </p>
        {lastSessionId ? (
          <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
            <span className="font-mono">{lastSessionModel || "unknown"}</span>
            {lastSessionState ? (
              <span className="text-[oklch(var(--living-muted))]">
                {" "}
                · {voiceSessionStateLabel(lastSessionState)}
              </span>
            ) : null}
          </p>
        ) : (
          <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            No voice session has run yet.
          </p>
        )}
      </div>

      <p className="text-xs leading-relaxed text-[oklch(var(--living-faint))]">
        This is the model and voice behind native speech-to-speech conversation.
        It is separate from the text model above and only affects voice.
      </p>

      {notice ? (
        <p
          data-ocid="intelligence.realtime.success"
          className="flex items-center gap-1.5 text-sm text-[oklch(var(--living-intel-health-ok))]"
        >
          <Check className="size-4" aria-hidden="true" /> {notice}
        </p>
      ) : null}
      {error ? (
        <p
          data-ocid="intelligence.realtime.error"
          className="text-sm text-[oklch(var(--living-intel-health-error))]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Technical diagnostics — administrator-readable                      */
/* ------------------------------------------------------------------ */

function DiagnosticsPanel() {
  const diagnostics = useIntelligenceDiagnostics();

  if (diagnostics.isLoading) {
    return (
      <p
        data-ocid="intelligence.diagnostics.loading_state"
        className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Reading diagnostics…
      </p>
    );
  }

  if (diagnostics.isError || !diagnostics.data) {
    return (
      <div
        data-ocid="intelligence.diagnostics.error_state"
        className="flex flex-wrap items-center gap-2 rounded-md border border-[oklch(var(--living-intel-source-blocked)/0.4)] bg-[oklch(var(--living-intel-source-blocked-soft))] px-3 py-2"
      >
        <p className="min-w-0 flex-1 text-sm text-[oklch(var(--living-foreground))]">
          The diagnostics could not be read just now.
        </p>
        <Button
          type="button"
          variant="outline"
          data-ocid="intelligence.diagnostics.retry_button"
          onClick={() => void diagnostics.refetch()}
          className="h-11 rounded-md"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Retry
        </Button>
      </div>
    );
  }

  const diag = diagnostics.data;
  const lastTest = diag.lastTest;
  const lastTestAt = formatTimestamp(diag.lastTestAt);
  const generatedAt = formatTimestamp(diag.generatedAt);
  const buildAt = formatTimestamp(diag.buildTimestamp);

  const rows: { label: string; value: string; mono?: boolean }[] = [
    { label: "Provider", value: diag.providerLabel },
    { label: "Text model", value: diag.model || "None selected", mono: true },
    {
      label: "Realtime voice model",
      value: diag.realtimeModel || "None selected",
      mono: true,
    },
    { label: "Activation", value: activationLabel(diag.activation) },
    {
      label: "Last connection test",
      value: lastTest
        ? lastTest.__kind__ === "succeeded"
          ? "Passed"
          : "Failed"
        : "Not tested yet",
    },
    {
      label: "Tested at",
      value: lastTestAt ?? "—",
    },
    {
      label: "Last session id",
      value: diag.lastSessionId ?? "No session yet",
      mono: true,
    },
    {
      label: "Last session state",
      value: diag.lastSessionState
        ? voiceSessionStateLabel(diag.lastSessionState)
        : "No session yet",
    },
    {
      label: "Spent so far",
      value: formatMicros(diag.globalSpentMicros),
      mono: true,
    },
    {
      label: "Global spending cap",
      value: formatMicros(diag.globalCapMicros),
      mono: true,
    },
    {
      label: "Tokens per person",
      value: formatCount(diag.perPersonTokenBudget),
      mono: true,
    },
    {
      label: "Requests per person",
      value: formatCount(diag.perPersonRequestLimit),
      mono: true,
    },
    {
      label: "Voice minutes left",
      value: formatCount(diag.voiceMinutesRemaining),
      mono: true,
    },
    {
      label: "Voice sessions left",
      value: formatCount(diag.voiceSessionsRemaining),
      mono: true,
    },
    {
      label: "Deployed version",
      value: diag.deployedVersion || "Unknown",
      mono: true,
    },
    {
      label: "Build timestamp",
      value: buildAt ?? "Unknown",
    },
    {
      label: "Diagnostics read at",
      value: generatedAt ?? "—",
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <ConnectivityCard
          ocid="intelligence.diagnostics.text_connectivity"
          title="Text API connectivity"
          state={diag.textConnectivity}
        />
        <ConnectivityCard
          ocid="intelligence.diagnostics.voice_connectivity"
          title="Native voice connectivity"
          state={diag.voiceConnectivity}
        />
      </div>

      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-3 border-b border-[oklch(var(--living-border)/0.6)] pb-2"
          >
            <dt className="text-sm text-[oklch(var(--living-muted))]">
              {row.label}
            </dt>
            <dd
              className={cn(
                "min-w-0 break-words text-right text-sm text-[oklch(var(--living-foreground))]",
                row.mono && "font-mono",
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      {diag.globalCapReached ? (
        <p className="text-sm text-[oklch(var(--living-intel-health-error))]">
          The global spending cap has been reached, so the model will not answer
          until it is raised.
        </p>
      ) : null}
      {diag.emergencyShutdown ? (
        <p className="text-sm text-[oklch(var(--living-intel-health-error))]">
          Emergency shutdown is on. Intelligence is paused until an
          administrator turns it off.
        </p>
      ) : null}
      <div className="rounded-md border border-dashed border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
          Last failure reason
        </p>
        <p
          data-ocid="intelligence.diagnostics.last_failure"
          className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-foreground))]"
        >
          {diag.lastFailureReason ?? "No failure has been recorded."}
        </p>
      </div>
      <div className="rounded-md border border-dashed border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
          Last voice error
        </p>
        <p
          data-ocid="intelligence.diagnostics.last_voice_error"
          className="mt-1 break-words text-sm leading-relaxed text-[oklch(var(--living-foreground))]"
        >
          {diag.lastVoiceError ?? "No voice error has been recorded."}
        </p>
      </div>
      <VoiceFailureExplainer />
    </div>
  );
}

/**
 * The last voice failure on this device in plain words: what people were told,
 * and the administrator's next step. Shown only once the failure is classified.
 */
function VoiceFailureExplainer() {
  const failure = useLastBrowserVoiceFailure();
  if (!failure?.kind) return null;
  const plain = voiceFailureMessage(failure.kind);
  return (
    <div
      data-ocid="intelligence.diagnostics.voice_failure_explainer"
      className="sov-glass-panel space-y-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="sov-glass-pill"
          data-tone={plain.autoRetry ? "warn" : "blocked"}
        >
          {plain.autoRetry ? "May reconnect" : "Will not reconnect by itself"}
        </span>
        {failure.httpStatus > 0 ? (
          <span className="sov-glass-muted font-mono text-xs">
            Status {failure.httpStatus}
          </span>
        ) : null}
      </div>
      <p className="text-sm leading-relaxed">
        <span className="sov-glass-muted">People see: </span>
        {plain.user}
      </p>
      <p className="text-sm leading-relaxed">
        <span className="sov-glass-muted">What to do: </span>
        {plain.admin}
      </p>
      {failure.providerErrorCode ? (
        <p className="sov-glass-muted break-words font-mono text-xs">
          {failure.providerErrorCode}
          {failure.providerErrorMessage
            ? ` — ${failure.providerErrorMessage}`
            : ""}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reality report — what is real, unverified and unavailable           */
/* ------------------------------------------------------------------ */

function RealityReportPanel({ report }: { report: CapabilityReport | null }) {
  if (!report) {
    return (
      <p className="text-sm text-[oklch(var(--living-muted))]">
        The capability report is not available right now.
      </p>
    );
  }

  const real = report.entries.filter((e) => e.status === "real");
  const unverified = report.entries.filter(
    (e) => e.status === "modelAssisted" || e.status === "deterministicFallback",
  );
  const unavailable = report.entries.filter((e) => e.status === "simulated");

  const groups: {
    key: string;
    title: string;
    icon: React.ReactNode;
    tone: string;
    items: typeof report.entries;
    empty: string;
  }[] = [
    {
      key: "real",
      title: "Real and working",
      icon: <CircleCheck className="size-4" aria-hidden="true" />,
      tone: "text-[oklch(var(--living-intel-health-ok))]",
      items: real,
      empty: "No capability is fully verified yet.",
    },
    {
      key: "unverified",
      title: "Unverified or model-assisted",
      icon: <CircleHelp className="size-4" aria-hidden="true" />,
      tone: "text-[oklch(var(--living-intel-health-warn))]",
      items: unverified,
      empty: "Nothing is currently model-assisted or on the fallback.",
    },
    {
      key: "unavailable",
      title: "Not available",
      icon: <CircleAlert className="size-4" aria-hidden="true" />,
      tone: "text-[oklch(var(--living-intel-health-error))]",
      items: unavailable,
      empty: "Every listed capability is available.",
    },
  ];

  return (
    <div className="space-y-4">
      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3">
          <dt className="text-xs text-[oklch(var(--living-faint))]">Model</dt>
          <dd className="mt-0.5 break-words font-mono text-sm text-[oklch(var(--living-foreground))]">
            {report.inferenceModel || "None selected"}
          </dd>
        </div>
        <div className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3">
          <dt className="text-xs text-[oklch(var(--living-faint))]">
            Estimated cost
          </dt>
          <dd className="mt-0.5 font-mono text-sm text-[oklch(var(--living-foreground))]">
            {formatMicros(report.estimatedCostMicros)}
          </dd>
        </div>
        <div className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3">
          <dt className="text-xs text-[oklch(var(--living-faint))]">
            Answer source
          </dt>
          <dd className="mt-0.5 text-sm text-[oklch(var(--living-foreground))]">
            {report.inferenceSource === "inference"
              ? "Live model"
              : "Deterministic fallback"}
          </dd>
        </div>
      </dl>

      <div className="grid gap-3 lg:grid-cols-3">
        {groups.map((group) => (
          <div
            key={group.key}
            data-ocid={`intelligence.reality.${group.key}`}
            className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel-alt))] p-3"
          >
            <p
              className={cn(
                "flex items-center gap-1.5 text-sm font-medium",
                group.tone,
              )}
            >
              {group.icon}
              {group.title}
            </p>
            {group.items.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
                {group.empty}
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {group.items.map((entry) => (
                  <li
                    key={entry.capabilityKey}
                    className="text-xs leading-relaxed text-[oklch(var(--living-foreground))]"
                  >
                    <span className="font-medium">{entry.displayName}</span>
                    {entry.limitations ? (
                      <span className="block text-[oklch(var(--living-muted))]">
                        {entry.limitations}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-md border border-dashed border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
          Known limitations
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
          {report.limitations || "No limitations are recorded."}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Credential editor — write-only, never echoes the stored secret      */
/* ------------------------------------------------------------------ */

function CredentialEditor({
  provider,
  credential,
}: {
  provider: ProviderId;
  credential: CredentialView;
}) {
  const [secret, setSecret] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const setCredential = useSetProviderCredential();
  const revoke = useRevokeProviderCredential();

  const setAt = formatTimestamp(credential.setAt);
  const rotatedAt = formatTimestamp(credential.rotatedAt);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = secret.trim();
    if (!value) return;
    setNotice(null);
    setError(null);
    setSecret("");
    setCredential.mutate(
      { provider, secret: value },
      {
        onSuccess: (result) => {
          const message = intelligenceResultMessage(result);
          if (message) setError(message);
          else
            setNotice("Credential stored. Run a connection test to activate.");
        },
        onError: () => {
          setError("The credential could not be stored. Please try again.");
        },
      },
    );
  }

  function handleRevoke() {
    setNotice(null);
    setError(null);
    revoke.mutate(provider, {
      onSuccess: (result) => {
        const message = intelligenceResultMessage(result);
        if (message) setError(message);
        else setNotice("Credential revoked. This provider is now inactive.");
      },
      onError: () => {
        setError("The credential could not be revoked. Please try again.");
      },
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {credential.stored ? (
          <StatusPill tone="active">
            <Lock className="size-3" aria-hidden="true" /> Stored
          </StatusPill>
        ) : (
          <StatusPill tone="idle">No credential</StatusPill>
        )}
        {credential.stored && credential.maskedHint ? (
          <span className="font-mono text-xs text-[oklch(var(--living-muted))]">
            ends in {credential.maskedHint}
          </span>
        ) : null}
        {setAt ? (
          <span className="text-xs text-[oklch(var(--living-faint))]">
            Set {setAt}
          </span>
        ) : null}
        {rotatedAt ? (
          <span className="text-xs text-[oklch(var(--living-faint))]">
            Rotated {rotatedAt}
          </span>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <Label htmlFor={`credential-${provider}`} className="sr-only">
            {credential.stored ? "Replace API key" : "API key"}
          </Label>
          <Input
            id={`credential-${provider}`}
            data-ocid={`intelligence.credential.input.${provider}`}
            type="password"
            autoComplete="off"
            placeholder={
              credential.stored
                ? "Enter a new key to rotate"
                : "Paste the provider API key"
            }
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
            className="h-11"
          />
        </div>
        <Button
          type="submit"
          data-ocid={`intelligence.credential.save_button.${provider}`}
          disabled={setCredential.isPending || secret.trim() === ""}
          className="h-11 rounded-md"
        >
          {setCredential.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {credential.stored ? "Rotate key" : "Store key"}
        </Button>
        {credential.stored ? (
          <Button
            type="button"
            variant="outline"
            data-ocid={`intelligence.credential.revoke_button.${provider}`}
            onClick={handleRevoke}
            disabled={revoke.isPending}
            className="h-11 rounded-md"
          >
            {revoke.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            Revoke
          </Button>
        ) : null}
      </form>

      <p className="text-xs leading-relaxed text-[oklch(var(--living-faint))]">
        Keys are stored confidentially and never shown again — only the last few
        characters are kept for recognition.
      </p>

      {notice ? (
        <p
          data-ocid={`intelligence.credential.success.${provider}`}
          className="flex items-center gap-1.5 text-sm text-[oklch(var(--living-intel-health-ok))]"
        >
          <Check className="size-4" aria-hidden="true" /> {notice}
        </p>
      ) : null}
      {error ? (
        <p
          data-ocid={`intelligence.credential.error.${provider}`}
          className="text-sm text-[oklch(var(--living-intel-health-error))]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Provider card                                                       */
/* ------------------------------------------------------------------ */

function ProviderCard({ config }: { config: ProviderConfigView }) {
  const meta = providerMeta(config.provider);
  const test = useTestProviderConnection();
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testOk, setTestOk] = useState<boolean | null>(null);

  function handleTest() {
    setTestMessage(null);
    setTestOk(null);
    test.mutate(config.provider, {
      onSuccess: (result) => {
        const message = connectionTestMessage(result);
        setTestOk(message === null);
        setTestMessage(
          message ?? "Connection succeeded. This provider can be activated.",
        );
      },
      onError: () => {
        setTestOk(false);
        setTestMessage("The test could not run. Please try again.");
      },
    });
  }

  const lastTest = config.lastTest;

  return (
    <article
      data-ocid={`intelligence.provider.card.${config.provider}`}
      className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel-alt))] p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-display text-base font-medium text-[oklch(var(--living-foreground))]">
              {meta.name}
            </h4>
            {meta.native ? (
              <StatusPill tone="active">Native</StatusPill>
            ) : (
              <StatusPill tone="idle">External</StatusPill>
            )}
            <StatusPill tone={activationTone(config.activation)}>
              {activationLabel(config.activation)}
            </StatusPill>
          </div>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            {meta.blurb}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {meta.native ? (
          <p className="rounded-md border border-dashed border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] px-3 py-2 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
            No credential needed — Caffeine Inference is always available.
          </p>
        ) : (
          <CredentialEditor
            provider={config.provider}
            credential={config.credential}
          />
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            data-ocid={`intelligence.provider.test_button.${config.provider}`}
            onClick={handleTest}
            disabled={test.isPending}
            className="h-11 rounded-md"
          >
            {test.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            Test connection
          </Button>
          {lastTest ? (
            <StatusPill tone={testTone(lastTest)}>
              {lastTest.__kind__ === "succeeded"
                ? "Last test passed"
                : "Last test failed"}
            </StatusPill>
          ) : (
            <span className="text-xs text-[oklch(var(--living-faint))]">
              Not tested yet
            </span>
          )}
        </div>

        {testMessage ? (
          <p
            data-ocid={`intelligence.provider.test_result.${config.provider}`}
            className={cn(
              "text-sm leading-relaxed",
              testOk
                ? "text-[oklch(var(--living-intel-health-ok))]"
                : "text-[oklch(var(--living-intel-health-error))]",
            )}
          >
            {testMessage}
          </p>
        ) : null}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Surface assignment                                                  */
/* ------------------------------------------------------------------ */

function SurfaceCard({
  surface,
  assignment,
  providers,
}: {
  surface: (typeof SURFACES)[number];
  assignment: SurfaceAssignment | undefined;
  providers: ProviderConfigView[];
}) {
  const setAssignment = useSetSurfaceAssignment();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const currentProvider = assignment?.provider ?? ProviderId.caffeineInference;
  const currentModel = assignment?.model ?? "";

  function apply(provider: ProviderId, model: string) {
    setError(null);
    setNotice(null);
    setAssignment.mutate(
      { surface: surface.id, provider, model },
      {
        onSuccess: (result) => {
          const message = intelligenceResultMessage(result);
          if (message) setError(message);
          else setNotice("Saved.");
        },
        onError: () => {
          setError("The change could not be saved. Please try again.");
        },
      },
    );
  }

  return (
    <div
      data-ocid={`intelligence.surface.card.${surface.id}`}
      className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel-alt))] p-4"
    >
      <h4 className="font-display text-base font-medium text-[oklch(var(--living-foreground))]">
        {surface.name}
      </h4>
      <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
        {surface.blurb}
      </p>

      <div className="mt-3 space-y-3">
        {PROVIDERS.map((meta) => {
          const config = providers.find((p) => p.provider === meta.id);
          const canActivate =
            meta.native ||
            (config?.credential.stored === true &&
              config?.lastTest?.__kind__ === "succeeded");
          const selected = currentProvider === meta.id;
          return (
            <fieldset
              key={meta.id}
              className="rounded-md border border-[oklch(var(--living-border))] p-3"
            >
              <legend className="px-1 text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
                {meta.name}
              </legend>
              <div className="space-y-2">
                {meta.models.map((model) => {
                  const checked = selected && currentModel === model.id;
                  const disabled = !canActivate || setAssignment.isPending;
                  return (
                    <label
                      key={model.id}
                      className={cn(
                        "flex min-h-[44px] cursor-pointer items-start gap-3 rounded-md px-2 py-2 transition-colors",
                        disabled
                          ? "cursor-not-allowed opacity-60"
                          : "hover:bg-[oklch(var(--living-intel-row-hover))]",
                      )}
                    >
                      <input
                        type="radio"
                        name={`surface-${surface.id}`}
                        data-ocid={`intelligence.surface.radio.${surface.id}.${model.id}`}
                        className="mt-1 size-4 accent-[oklch(var(--living-cyan))]"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => apply(meta.id, model.id)}
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-[oklch(var(--living-foreground))]">
                          {model.label}
                        </span>
                        <span className="block text-xs leading-relaxed text-[oklch(var(--living-muted))]">
                          {model.note}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {!canActivate ? (
                <p className="mt-1 px-2 text-xs leading-relaxed text-[oklch(var(--living-intel-health-warn))]">
                  Store a credential and pass a connection test to activate.
                </p>
              ) : null}
            </fieldset>
          );
        })}
      </div>

      {notice ? (
        <p
          data-ocid={`intelligence.surface.success.${surface.id}`}
          className="mt-2 flex items-center gap-1.5 text-sm text-[oklch(var(--living-intel-health-ok))]"
        >
          <Check className="size-4" aria-hidden="true" /> {notice}
        </p>
      ) : null}
      {error ? (
        <p
          data-ocid={`intelligence.surface.error.${surface.id}`}
          className="mt-2 text-sm text-[oklch(var(--living-intel-health-error))]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Quota, spending cap and emergency shutdown                          */
/* ------------------------------------------------------------------ */

function QuotaPanel({ settings }: { settings: InferenceQuotaSettings }) {
  const update = useUpdateInferenceQuotaSettings();
  const [personTokens, setPersonTokens] = useState(
    settings.perPersonTokenBudget.toString(),
  );
  const [nationTokens, setNationTokens] = useState(
    settings.perNationTokenBudget.toString(),
  );
  const [personRequests, setPersonRequests] = useState(
    settings.perPersonRequestLimit.toString(),
  );
  const [nationRequests, setNationRequests] = useState(
    settings.perNationRequestLimit.toString(),
  );
  const [capDollars, setCapDollars] = useState(
    (Number(settings.globalSpendingCapMicros) / 1_000_000).toFixed(2),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    setError(null);
    const next: InferenceQuotaSettings = {
      perPersonTokenBudget: BigInt(personTokens || "0"),
      perNationTokenBudget: BigInt(nationTokens || "0"),
      perPersonRequestLimit: BigInt(personRequests || "0"),
      perNationRequestLimit: BigInt(nationRequests || "0"),
      globalSpendingCapMicros: BigInt(
        Math.round(Number(capDollars || "0") * 1_000_000),
      ),
      estimatedCostPerThousandTokensMicros:
        settings.estimatedCostPerThousandTokensMicros,
    };
    update.mutate(next, {
      onSuccess: () => setNotice("Limits saved."),
      onError: () =>
        setError("The limits could not be saved. Please try again."),
    });
  }

  const fields: {
    id: string;
    label: string;
    hint: string;
    value: string;
    set: (v: string) => void;
  }[] = [
    {
      id: "person-tokens",
      label: "Tokens per person",
      hint: "How many tokens one person may use.",
      value: personTokens,
      set: setPersonTokens,
    },
    {
      id: "nation-tokens",
      label: "Tokens per Nation",
      hint: "The shared token pool for this Nation.",
      value: nationTokens,
      set: setNationTokens,
    },
    {
      id: "person-requests",
      label: "Requests per person",
      hint: "How many requests one person may send.",
      value: personRequests,
      set: setPersonRequests,
    },
    {
      id: "nation-requests",
      label: "Requests per Nation",
      hint: "The shared request pool for this Nation.",
      value: nationRequests,
      set: setNationRequests,
    },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.id} className="space-y-1.5">
            <Label htmlFor={`quota-${field.id}`}>{field.label}</Label>
            <Input
              id={`quota-${field.id}`}
              data-ocid={`intelligence.quota.input.${field.id}`}
              type="number"
              min={0}
              inputMode="numeric"
              value={field.value}
              onChange={(event) => field.set(event.target.value)}
              className="h-11"
            />
            <p className="text-xs text-[oklch(var(--living-faint))]">
              {field.hint}
            </p>
          </div>
        ))}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="quota-cap">Global spending cap (USD)</Label>
          <Input
            id="quota-cap"
            data-ocid="intelligence.quota.input.cap"
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={capDollars}
            onChange={(event) => setCapDollars(event.target.value)}
            className="h-11"
          />
          <p className="text-xs text-[oklch(var(--living-faint))]">
            Inference stops for everyone once estimated spend reaches this
            amount.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          data-ocid="intelligence.quota.save_button"
          disabled={update.isPending}
          className="h-11 rounded-md"
        >
          {update.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          Save limits
        </Button>
        {notice ? (
          <span
            data-ocid="intelligence.quota.success"
            className="flex items-center gap-1.5 text-sm text-[oklch(var(--living-intel-health-ok))]"
          >
            <Check className="size-4" aria-hidden="true" /> {notice}
          </span>
        ) : null}
        {error ? (
          <span
            data-ocid="intelligence.quota.error"
            className="text-sm text-[oklch(var(--living-intel-health-error))]"
          >
            {error}
          </span>
        ) : null}
      </div>
    </form>
  );
}

function ShutdownPanel({
  enabled,
  metering,
}: {
  enabled: boolean;
  metering: MeteringSummary | null | undefined;
}) {
  const setShutdown = useSetEmergencyShutdown();
  const [error, setError] = useState<string | null>(null);

  function toggle(next: boolean) {
    setError(null);
    setShutdown.mutate(next, {
      onSuccess: (result) => {
        const message = intelligenceResultMessage(result);
        if (message) setError(message);
      },
      onError: () =>
        setError("The change could not be saved. Please try again."),
    });
  }

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between",
          enabled
            ? "border-[oklch(var(--living-intel-source-blocked))] bg-[oklch(var(--living-intel-source-blocked-soft))]"
            : "border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))]",
        )}
      >
        <div className="flex items-start gap-3">
          {enabled ? (
            <ShieldAlert
              className="mt-0.5 size-5 shrink-0 text-[oklch(var(--living-intel-source-blocked))]"
              aria-hidden="true"
            />
          ) : (
            <ShieldCheck
              className="mt-0.5 size-5 shrink-0 text-[oklch(var(--living-intel-health-ok))]"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
              {enabled ? "Emergency shutdown is on" : "Intelligence is running"}
            </p>
            <p className="text-xs leading-relaxed text-[oklch(var(--living-muted))]">
              {enabled
                ? "All AI answers are paused. People still see the deterministic fallback, and nothing is billed."
                : "Turning this on immediately pauses every AI provider for everyone. Nothing is deleted and no data is lost."}
            </p>
          </div>
        </div>
        <div className="flex min-h-[44px] items-center gap-2">
          <Label htmlFor="emergency-shutdown" className="text-sm">
            {enabled ? "On" : "Off"}
          </Label>
          <Switch
            id="emergency-shutdown"
            data-ocid="intelligence.shutdown.switch"
            checked={enabled}
            disabled={setShutdown.isPending}
            onCheckedChange={toggle}
            className="h-6 w-11 [&_[data-slot=switch-thumb]]:size-5"
          />
        </div>
      </div>

      {metering ? (
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-[oklch(var(--living-faint))]">
              Spent so far
            </dt>
            <dd className="font-mono text-[oklch(var(--living-foreground))]">
              {formatMicros(metering.globalSpentMicros)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[oklch(var(--living-faint))]">
              Spending cap
            </dt>
            <dd className="font-mono text-[oklch(var(--living-foreground))]">
              {formatMicros(metering.globalCapMicros)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[oklch(var(--living-faint))]">
              Your requests
            </dt>
            <dd className="font-mono text-[oklch(var(--living-foreground))]">
              {formatCount(metering.personRequests)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[oklch(var(--living-faint))]">
              Voice minutes
            </dt>
            <dd className="font-mono text-[oklch(var(--living-foreground))]">
              {formatCount(metering.voice.voiceMinutes)}
            </dd>
          </div>
        </dl>
      ) : null}

      {error ? (
        <p
          data-ocid="intelligence.shutdown.error"
          className="text-sm text-[oklch(var(--living-intel-health-error))]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Spending limits and current usage — read-only summary               */
/* ------------------------------------------------------------------ */

function SpendingPanel({ metering }: { metering: MeteringSummary | null }) {
  if (!metering) {
    return (
      <p
        data-ocid="intelligence.spending.loading_state"
        className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Reading current usage…
      </p>
    );
  }

  const rows: { label: string; value: string; mono?: boolean }[] = [
    {
      label: "Spent so far",
      value: formatMicros(metering.globalSpentMicros),
      mono: true,
    },
    {
      label: "Global spending cap",
      value: formatMicros(metering.globalCapMicros),
      mono: true,
    },
    {
      label: "Your requests used",
      value: formatCount(metering.personRequests),
      mono: true,
    },
    {
      label: "Your requests remaining",
      value: formatCount(metering.personRequestsRemaining),
      mono: true,
    },
    {
      label: "Your tokens remaining",
      value: formatCount(metering.personTokensRemaining),
      mono: true,
    },
    {
      label: "Nation requests remaining",
      value: formatCount(metering.organizationRequestsRemaining),
      mono: true,
    },
    {
      label: "Nation tokens remaining",
      value: formatCount(metering.organizationTokensRemaining),
      mono: true,
    },
    {
      label: "Voice sessions used",
      value: formatCount(metering.voice.voiceSessions),
      mono: true,
    },
    {
      label: "Voice minutes used",
      value: formatCount(metering.voice.voiceMinutes),
      mono: true,
    },
  ];

  return (
    <div className="space-y-3">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-3 border-b border-[oklch(var(--living-border)/0.6)] pb-2"
          >
            <dt className="text-sm text-[oklch(var(--living-muted))]">
              {row.label}
            </dt>
            <dd
              className={cn(
                "min-w-0 break-words text-right text-sm text-[oklch(var(--living-foreground))]",
                row.mono && "font-mono",
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      {metering.globalCapReached ? (
        <p className="text-sm text-[oklch(var(--living-intel-health-error))]">
          The global spending cap has been reached, so the model will not answer
          until it is raised.
        </p>
      ) : null}
      {metering.emergencyShutdown ? (
        <p className="text-sm text-[oklch(var(--living-intel-health-error))]">
          Emergency shutdown is on. Intelligence is paused until an
          administrator turns it off.
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Image generation — model, availability check, enable and caps       */
/* ------------------------------------------------------------------ */

const DEFAULT_IMAGE_MODEL = "gpt-image-1";
const DEFAULT_IMAGE_DAILY_CAP = 20n;

/** Strip anything that looks like a credential before showing provider text. */
function sanitizeReason(text: string): string {
  return text
    .replace(/sk-[A-Za-z0-9_-]{6,}/g, "sk-…")
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer …")
    .trim()
    .slice(0, 400);
}

function passedFor(settings: ImageGenerationSettings, model: string): boolean {
  return (
    settings.lastCheck?.__kind__ === "succeeded" &&
    settings.checkedModel === model
  );
}

function savedInput(
  settings: ImageGenerationSettings,
): ImageGenerationSettingsInput {
  return {
    model: settings.model,
    enabled: settings.enabled,
    visitorImagesEnabled: settings.visitorImagesEnabled,
    perSessionCap: settings.perSessionCap,
    dailyCap: settings.dailyCap,
  };
}

function ImageGenerationForm({
  settings,
}: {
  settings: ImageGenerationSettings;
}) {
  const save = useSetImageGenerationSettings();
  const check = useCheckImageModelAvailability();
  const [model, setModel] = useState(settings.model || DEFAULT_IMAGE_MODEL);
  const [visitorImages, setVisitorImages] = useState(
    settings.visitorImagesEnabled,
  );
  const [perSession, setPerSession] = useState(
    settings.perSessionCap.toString(),
  );
  const [daily, setDaily] = useState(
    (settings.dailyCap > 0n
      ? settings.dailyCap
      : DEFAULT_IMAGE_DAILY_CAP
    ).toString(),
  );
  const [busy, setBusy] = useState<"check" | "enable" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const draftModel = model.trim();
  const passed = passedFor(settings, draftModel);
  const checkedThisModel =
    settings.lastCheck !== undefined && settings.checkedModel === draftModel;
  const enabledNow =
    settings.enabled && settings.model === draftModel && passed;
  const working = busy !== null || save.isPending;
  const checkedAt = formatTimestamp(settings.lastCheckAt);

  function fail(cause: unknown) {
    setError(sanitizeReason(futureConceptErrorMessage(cause)));
  }

  /** Save the draft model (generation off) when it changed, then check it. */
  async function runCheck(): Promise<ImageGenerationSettings> {
    if (draftModel !== settings.model) {
      await save.mutateAsync({
        ...savedInput(settings),
        model: draftModel,
        enabled: false,
      });
    }
    return check.mutateAsync();
  }

  async function handleCheck() {
    if (!draftModel) return setError("Enter an image model to check.");
    setBusy("check");
    setNotice(null);
    setError(null);
    try {
      const result = await runCheck();
      if (passedFor(result, draftModel))
        setNotice(`${draftModel} is available.`);
      else setError(`${draftModel} did not pass the availability check.`);
    } catch (cause) {
      fail(cause);
    } finally {
      setBusy(null);
    }
  }

  async function handleEnable(next: boolean) {
    setNotice(null);
    setError(null);
    if (!next) {
      save.mutate(
        { ...savedInput(settings), enabled: false },
        {
          onSuccess: () => setNotice("Image generation is off."),
          onError: fail,
        },
      );
      return;
    }
    if (!draftModel) return setError("Enter an image model first.");
    setBusy("enable");
    try {
      const result = await runCheck();
      if (!passedFor(result, draftModel)) {
        setError(
          "Image generation stays off: the availability check did not pass for this model.",
        );
        return;
      }
      await save.mutateAsync({
        ...savedInput(result),
        model: draftModel,
        enabled: true,
      });
      setNotice("Image generation is on.");
    } catch (cause) {
      fail(cause);
    } finally {
      setBusy(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    setError(null);
    if (!draftModel) return setError("Enter an image model.");
    if (!/^\d+$/.test(perSession) || !/^\d+$/.test(daily))
      return setError("Caps must be whole numbers of zero or more.");
    save.mutate(
      {
        model: draftModel,
        enabled: enabledNow,
        visitorImagesEnabled: visitorImages,
        perSessionCap: BigInt(perSession),
        dailyCap: BigInt(daily),
      },
      { onSuccess: () => setNotice("Image settings saved."), onError: fail },
    );
  }

  const lastMessage =
    settings.lastCheck?.__kind__ === "succeeded"
      ? settings.lastCheck.succeeded.message
      : settings.lastCheck?.__kind__ === "failed"
        ? settings.lastCheck.failed.message
        : "";
  const failureReason =
    settings.lastCheck?.__kind__ === "failed"
      ? sanitizeReason(settings.lastFailureReason || lastMessage)
      : "";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="image-model">Image model</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="image-model"
            data-ocid="intelligence.images.model.input"
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder={DEFAULT_IMAGE_MODEL}
            autoComplete="off"
            spellCheck={false}
            className="h-11 font-mono"
          />
          <Button
            type="button"
            variant="outline"
            data-ocid="intelligence.images.check_button"
            disabled={working || !draftModel}
            onClick={() => void handleCheck()}
            className="h-11 shrink-0 rounded-md"
          >
            {busy === "check" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            Check availability
          </Button>
        </div>
      </div>

      <div
        data-ocid="intelligence.images.check.panel"
        aria-live="polite"
        className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3 text-sm"
      >
        {checkedThisModel ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={testTone(settings.lastCheck)}>
                {passed ? "Available" : "Unavailable"}
              </StatusPill>
              <span className="min-w-0 break-all font-mono text-xs text-[oklch(var(--living-muted))]">
                {settings.checkedModel}
                {checkedAt ? ` · ${checkedAt}` : ""}
              </span>
            </div>
            {passed && lastMessage ? (
              <p className="break-words text-[oklch(var(--living-muted))]">
                {sanitizeReason(lastMessage)}
              </p>
            ) : null}
            {failureReason ? (
              <p
                data-ocid="intelligence.images.check.error_state"
                className="break-words text-[oklch(var(--living-intel-health-error))]"
              >
                {failureReason}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-[oklch(var(--living-muted))]">
            Not checked yet for this model. Run a check before turning image
            generation on.
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex min-h-[44px] items-center justify-between gap-3 rounded-md border border-[oklch(var(--living-border))] p-3">
          <div className="min-w-0">
            <Label htmlFor="image-enabled">Image generation</Label>
            <p className="text-xs text-[oklch(var(--living-faint))]">
              {busy === "enable"
                ? "Checking the model first…"
                : passed
                  ? "Model passed its check."
                  : "Turns on only after a passing check."}
            </p>
          </div>
          <Switch
            id="image-enabled"
            data-ocid="intelligence.images.enabled.switch"
            checked={enabledNow}
            disabled={working || !draftModel}
            onCheckedChange={(next) => void handleEnable(next)}
          />
        </div>
        <div className="flex min-h-[44px] items-center justify-between gap-3 rounded-md border border-[oklch(var(--living-border))] p-3">
          <div className="min-w-0">
            <Label htmlFor="image-visitors">Visitor images</Label>
            <p className="text-xs text-[oklch(var(--living-faint))]">
              Let visitors create images within the caps.
            </p>
          </div>
          <Switch
            id="image-visitors"
            data-ocid="intelligence.images.visitors.switch"
            checked={visitorImages}
            onCheckedChange={setVisitorImages}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="image-session-cap">Images per session</Label>
          <Input
            id="image-session-cap"
            data-ocid="intelligence.images.session_cap.input"
            type="number"
            min={0}
            inputMode="numeric"
            value={perSession}
            onChange={(event) => setPerSession(event.target.value)}
            className="h-11"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="image-daily-cap">Images per day</Label>
          <Input
            id="image-daily-cap"
            data-ocid="intelligence.images.daily_cap.input"
            type="number"
            min={0}
            inputMode="numeric"
            value={daily}
            onChange={(event) => setDaily(event.target.value)}
            className="h-11"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          data-ocid="intelligence.images.save_button"
          disabled={working}
          className="h-11 rounded-md"
        >
          {save.isPending && busy === null ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          Save image settings
        </Button>
        <Link
          to="/os/concepts"
          data-ocid="intelligence.images.concepts.link"
          className="inline-flex min-h-[44px] items-center gap-1 text-sm text-[oklch(var(--living-cyan))] underline-offset-4 hover:underline focus-visible:underline"
        >
          Open Future Concepts gallery
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
        {notice ? (
          <span
            data-ocid="intelligence.images.success_state"
            className="flex items-center gap-1.5 text-sm text-[oklch(var(--living-intel-health-ok))]"
          >
            <Check className="size-4" aria-hidden="true" /> {notice}
          </span>
        ) : null}
        {error ? (
          <span
            data-ocid="intelligence.images.error_state"
            className="min-w-0 break-words text-sm text-[oklch(var(--living-intel-health-error))]"
          >
            {error}
          </span>
        ) : null}
      </div>
    </form>
  );
}

function ImageGenerationPanel() {
  const settings = useImageGenerationSettings();
  if (settings.isError) {
    return (
      <div
        data-ocid="intelligence.images.load.error_state"
        className="flex flex-wrap items-center gap-3 text-sm text-[oklch(var(--living-intel-health-error))]"
      >
        <span className="min-w-0 break-words">
          {sanitizeReason(futureConceptErrorMessage(settings.error))}
        </span>
        <Button
          type="button"
          variant="outline"
          data-ocid="intelligence.images.retry_button"
          onClick={() => void settings.refetch()}
          className="h-11 rounded-md"
        >
          <RotateCcw className="size-4" aria-hidden="true" /> Retry
        </Button>
      </div>
    );
  }
  if (!settings.data) {
    return (
      <p
        data-ocid="intelligence.images.loading_state"
        className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading image settings…
      </p>
    );
  }
  return <ImageGenerationForm settings={settings.data} />;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

function NotAuthorised() {
  return (
    <div
      data-ocid="intelligence.not_authorised"
      className="flex flex-col items-start gap-3 rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-6"
    >
      <Lock
        className="size-6 text-[oklch(var(--living-muted))]"
        aria-hidden="true"
      />
      <h3 className="font-display text-lg font-medium text-[oklch(var(--living-foreground))]">
        Administrators only
      </h3>
      <p className="max-w-prose text-sm leading-relaxed text-[oklch(var(--living-muted))]">
        Intelligence settings are managed by a Nation administrator. Ask an
        administrator if you need a provider or model changed.
      </p>
    </div>
  );
}

function IntelligenceBody() {
  const isAdmin = useIsCallerAdmin();
  const config = useIntelligenceConfig();
  const quota = useInferenceQuotaSettings();
  const metering = useMyMeteringSummary();
  const report = useCapabilityReport();

  if (isAdmin.isLoading) {
    return (
      <div
        data-ocid="intelligence.loading_state"
        className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Checking your access…
      </div>
    );
  }

  if (!isAdmin.data) return <NotAuthorised />;

  if (config.isLoading) {
    return (
      <div
        data-ocid="intelligence.loading_state"
        className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading intelligence settings…
      </div>
    );
  }

  if (config.isError || !config.data) {
    return (
      <div
        data-ocid="intelligence.error_state"
        className="rounded-lg border border-[oklch(var(--living-intel-source-blocked))] bg-[oklch(var(--living-intel-source-blocked-soft))] p-4 text-sm text-[oklch(var(--living-intel-health-error))]"
      >
        The intelligence settings could not be loaded. Please refresh to try
        again.
      </div>
    );
  }

  const view: IntelligenceConfigView = config.data;

  return (
    <div className="space-y-5">
      <ConnectionStatusPanel />

      <Panel
        ocid="intelligence.providers.section"
        title="Providers"
        description="Choose which intelligence services this Nation may use. Caffeine Inference is always available; external providers need a key and a passing test."
      >
        <div className="grid gap-3 lg:grid-cols-2">
          {view.providers.map((provider) => (
            <ProviderCard key={provider.provider} config={provider} />
          ))}
        </div>
      </Panel>

      <Panel
        ocid="intelligence.surfaces.section"
        title="Where each model is used"
        description="Pick the provider and model separately for conversation and for classification. Only providers that are ready can be selected."
      >
        <div className="grid gap-3 lg:grid-cols-2">
          {SURFACES.map((surface) => (
            <SurfaceCard
              key={surface.id}
              surface={surface}
              assignment={view.assignments.find(
                (a) => a.surface === surface.id,
              )}
              providers={view.providers}
            />
          ))}
        </div>
      </Panel>

      <Panel
        ocid="intelligence.openai_realtime.section"
        title="OpenAI Realtime provider"
        description="Assign OpenAI as the native Realtime provider, store or replace its API key, test the connection and revoke it. The provider is activated only after a passing test."
      >
        <OpenAiRealtimePanel />
      </Panel>

      <Panel
        ocid="intelligence.realtime.section"
        title="Native realtime voice"
        description="The model and voice behind speech-to-speech conversation. They are chosen separately from the text model and only affect voice."
      >
        <RealtimeVoicePanel />
      </Panel>

      <Panel
        ocid="intelligence.images.section"
        title="Image generation"
        description="The OpenAI image model behind Future Concepts and visitor images. It turns on only after the model passes an availability check."
      >
        <ImageGenerationPanel />
      </Panel>

      <Panel
        ocid="intelligence.spending.section"
        title="Spending limits and current usage"
        description="What this Nation has spent against its cap, and how much each person and the Nation have left across requests, tokens and voice."
      >
        <SpendingPanel metering={metering.data ?? null} />
      </Panel>

      <Panel
        ocid="intelligence.quota.section"
        title="Quotas and spending cap"
        description="Set how much intelligence each person and the Nation may use, and the total spend that stops all inference."
      >
        {quota.data ? (
          <QuotaPanel settings={quota.data} />
        ) : (
          <p className="text-sm text-[oklch(var(--living-muted))]">
            Loading current limits…
          </p>
        )}
      </Panel>

      <Panel
        ocid="intelligence.shutdown.section"
        title="Emergency shutdown"
        description="A single switch that pauses every AI provider for everyone, immediately and without deleting anything."
      >
        <ShutdownPanel
          enabled={view.emergencyShutdown}
          metering={metering.data}
        />
      </Panel>

      <Panel
        ocid="intelligence.diagnostics.section"
        title="Technical diagnostics"
        description="The active provider, the text and realtime models, the last session, separate text and voice connectivity, the deployed version and build time, and the exact error text."
      >
        <DiagnosticsPanel />
      </Panel>

      <Panel
        ocid="intelligence.reality.section"
        title="What is real, unverified and unavailable"
        description="A plain-language account of what the intelligence actually does, the model behind it, the costs, and the known limitations."
      >
        <RealityReportPanel report={report.data ?? null} />
      </Panel>
    </div>
  );
}

export default function IntelligenceSettingsAppPage() {
  return (
    <OsAppPage appKey="intelligence-settings">
      <div className="space-y-5">
        <header className="space-y-2">
          <p className="text-stamp text-[oklch(var(--living-cyan))]">
            Intelligence
          </p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            Intelligence Settings
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            Configure the providers, models and credentials behind Kin and
            Discovery, test connections, and control the emergency shutdown.
          </p>
          <div className="rule-accent" />
        </header>
        <IntelligenceBody />
      </div>
    </OsAppPage>
  );
}
