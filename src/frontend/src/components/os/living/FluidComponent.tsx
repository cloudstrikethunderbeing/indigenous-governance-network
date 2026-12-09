import type {
  ComponentDescriptor,
  NationId,
  StructuredVisual,
} from "@/backend";

import LauncherWizardCard from "@/components/os/launcher/LauncherWizardCard";
import Ballot from "@/components/os/living/Ballot";
import Chart from "@/components/os/living/Chart";
import ConfirmationPrompt from "@/components/os/living/ConfirmationPrompt";
import ConversationalAnswer from "@/components/os/living/ConversationalAnswer";
import DocumentList from "@/components/os/living/DocumentList";
import ProposalCard from "@/components/os/living/ProposalCard";
import TaskList from "@/components/os/living/TaskList";
import Timeline from "@/components/os/living/Timeline";
import TreasurySummary from "@/components/os/living/TreasurySummary";
import VisualView from "@/components/os/living/VisualView";
import BudgetView from "@/components/os/living/components/BudgetView";
import CalendarView from "@/components/os/living/components/CalendarView";
import CapabilityList from "@/components/os/living/components/CapabilityList";
import ConnectionList from "@/components/os/living/components/ConnectionList";
import DocumentPreview from "@/components/os/living/components/DocumentPreview";
import FormView from "@/components/os/living/components/FormView";
import InterruptedWorkflow from "@/components/os/living/components/InterruptedWorkflow";
import MapView from "@/components/os/living/components/MapView";
import MatchList from "@/components/os/living/components/MatchList";
import MessagePreview from "@/components/os/living/components/MessagePreview";
import NextActions from "@/components/os/living/components/NextActions";
import ProjectView from "@/components/os/living/components/ProjectView";
import ShareCheck from "@/components/os/living/components/ShareCheck";
import WorkflowBridgeProvider from "@/components/os/living/components/WorkflowBridgeProvider";
import { humanizeKey } from "@/components/os/living/payload";

/**
 * The trusted fluid component renderer. It maps a backend component descriptor
 * to a known React component by its `componentKind`. It only ever renders a
 * kind it knows; an unknown kind renders a plain-text fallback and never
 * executes anything. There is no dynamic code, no eval and no
 * dangerouslySetInnerHTML anywhere in this set.
 */

/** The component kinds this renderer trusts, and the component for each. */
const trustedKinds = {
  proposalCard: ProposalCard,
  proposalList: ProposalCard,
  proposalDraft: ProposalCard,
  ballot: Ballot,
  voteOptions: Ballot,
  treasurySummary: TreasurySummary,
  documentList: DocumentList,
  taskList: TaskList,
  pendingList: TaskList,
  timeline: Timeline,
  eventList: Timeline,
  chart: Chart,
  savingsEstimate: Chart,
  conversationalAnswer: ConversationalAnswer,
  copilotAnswer: ConversationalAnswer,
  map: MapView,
  documentPreview: DocumentPreview,
  messageDraft: MessagePreview,
  messagePreview: MessagePreview,
  calendar: CalendarView,
  form: FormView,
  budget: BudgetView,
  nextActions: NextActions,
  interruptedWorkflow: InterruptedWorkflow,
  capabilityList: CapabilityList,
  matchList: MatchList,
  connectionList: ConnectionList,
  projectView: ProjectView,
  shareCheck: ShareCheck,
  launcherWizard: LauncherWizardCard,
} as const;

/** The set of trusted kinds, for callers that need to check membership. */
export const trustedComponentKinds = Object.keys(trustedKinds);

/** Whether a component kind is one this renderer knows how to render. */
export function isTrustedComponentKind(kind: string): boolean {
  return Object.hasOwn(trustedKinds, kind);
}

/**
 * Render one backend component descriptor as a trusted React component. An
 * unknown kind falls back to a plain-text card that shows the kind and its
 * payload as text — it never runs anything.
 */
export default function FluidComponent({
  descriptor,
  onSave,
  onConfirm,
  onCancel,
  persisted = false,
  onContinue,
  onSwitchTopic,
  onRestore,
  onOpenCapability,
  visual,
  nation,
  onVisualChange,
  onVisualSubmit,
}: {
  descriptor: ComponentDescriptor;
  /**
   * A structured visual carried with this result. When present it renders
   * generically from its data (chart, table, form, map, diagram, document)
   * and updates in place when its revision changes for the same visualId.
   */
  visual?: StructuredVisual | null;
  /** The Nation whose Files receive a saved visual. */
  nation?: NationId | null;
  /** Manual form edits and submissions on a structured visual. */
  onVisualChange?: (next: StructuredVisual) => void;
  onVisualSubmit?: (next: StructuredVisual) => void;
  onSave?: () => void;
  onConfirm?: () => void;
  onCancel?: () => void;
  /** Whether the member is signed in, so edits persist to the backend. */
  persisted?: boolean;
  /** Conversational hand-offs the surface supplies for next-action rows. */
  onContinue?: (message: string) => void;
  onSwitchTopic?: () => void;
  onRestore?: () => void;
  /** Open a capability inside Living Mode by its key. */
  onOpenCapability?: (capabilityKey: string) => void;
}) {
  const { componentKind, dataPayload, exploration, direction, confirmation } =
    descriptor;

  if (visual) {
    return (
      <VisualView
        visual={visual}
        nation={nation}
        onChange={onVisualChange}
        onSubmit={onVisualSubmit}
      />
    );
  }

  if (componentKind === "confirmationPrompt") {
    return (
      <ConfirmationPrompt
        payload={dataPayload}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
  }

  if (
    componentKind === "conversationalAnswer" ||
    componentKind === "copilotAnswer"
  ) {
    return <ConversationalAnswer payload={dataPayload} />;
  }

  if (!isTrustedComponentKind(componentKind)) {
    return <UnknownComponent kind={componentKind} payload={dataPayload} />;
  }

  // The map is the one component that reads its exploration payload for
  // switchable layers and visible boundaries.
  if (componentKind === "map") {
    return (
      <WorkflowBridgeProvider
        descriptor={descriptor}
        persisted={persisted}
        onContinue={onContinue}
        onSwitchTopic={onSwitchTopic}
        onRestore={onRestore}
      >
        <MapView
          payload={dataPayload}
          exploration={exploration}
          onSave={onSave}
        />
      </WorkflowBridgeProvider>
    );
  }

  // A capability list is the one component whose rows are real capabilities:
  // each row opens the relevant application inside Living Mode.
  if (componentKind === "capabilityList") {
    return (
      <CapabilityList
        payload={dataPayload}
        onOpenCapability={onOpenCapability}
      />
    );
  }

  // The launcher wizard opens the real launcher with the shared details as
  // search params. Opening it creates nothing, so it carries no confirmation
  // panel here: the launcher's own final step is the confirmation.
  if (componentKind === "launcherWizard") {
    return <LauncherWizardCard payload={dataPayload} />;
  }

  // A confirmation-bearing component (a consequential action) renders its
  // confirmation panel beneath the read-only result, so the member sees
  // exactly what will change and nothing runs until they confirm.
  const Component = trustedKinds[componentKind as keyof typeof trustedKinds];
  const hasConfirmation = confirmation && confirmation.length > 0;

  return (
    <WorkflowBridgeProvider
      descriptor={descriptor}
      persisted={persisted}
      onContinue={onContinue}
      onSwitchTopic={onSwitchTopic}
      onRestore={onRestore}
    >
      <Component payload={dataPayload} onSave={onSave} />
      {hasConfirmation ? (
        <ConfirmationPrompt
          payload={confirmation}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      ) : null}
      {direction && direction.length > 0 ? (
        <DirectionNote payload={direction} />
      ) : null}
    </WorkflowBridgeProvider>
  );
}

/**
 * A plain-language note describing the direction a component is heading in —
 * what it needs and what the member can change. It is inert text, never a
 * control, so it can never execute anything.
 */
function DirectionNote({ payload }: { payload: Array<[string, string]> }) {
  return (
    <section
      data-ocid="living.component.direction"
      aria-label="What this needs"
      className="living-component living-component-preview"
    >
      <div className="living-component-body">
        <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]">
          What this needs
        </p>
        <dl className="mt-1.5 space-y-1 text-xs">
          {payload.map(([key, value]) => (
            <div key={`${key}:${value}`} className="flex justify-between gap-3">
              <dt className="min-w-0 truncate text-[oklch(var(--living-muted))]">
                {humanizeKey(key)}
              </dt>
              <dd className="shrink-0 text-right text-[oklch(var(--living-foreground))]">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/**
 * The functional fallback for a component kind the renderer does not know. It
 * never shows an inert "cannot be shown" placeholder: it presents the real
 * values the capability returned as a readable, labelled list, so the member
 * still gets the answer. Boolean flags and empty values are technical metadata
 * and are dropped; every remaining value is shown with a human label. Nothing
 * here executes anything.
 */
function UnknownComponent({
  kind,
  payload,
}: {
  kind: string;
  payload: Array<[string, string]>;
}) {
  const rows = payload.filter(([, value]) => {
    const trimmed = value.trim().toLowerCase();
    return (
      trimmed.length > 0 &&
      trimmed !== "true" &&
      trimmed !== "false" &&
      trimmed !== "null" &&
      trimmed !== "undefined"
    );
  });

  return (
    <section
      data-ocid="living.component.fallback"
      aria-label={humanizeKey(kind) || "Result"}
      className="living-component living-component-preview"
    >
      <div className="living-component-header">
        <h3 className="living-component-title min-w-0 flex-1 truncate">
          {humanizeKey(kind) || "Result"}
        </h3>
      </div>
      <div className="living-component-body">
        {rows.length > 0 ? (
          <dl className="space-y-1.5 text-sm">
            {rows.map(([key, value]) => (
              <div
                key={`${key}:${value}`}
                className="flex items-start justify-between gap-3 border-b border-[oklch(var(--living-border)/0.5)] pb-1.5 last:border-b-0 last:pb-0"
              >
                <dt className="min-w-0 shrink text-[oklch(var(--living-muted))]">
                  {humanizeKey(key)}
                </dt>
                <dd className="min-w-0 break-words text-right font-medium text-[oklch(var(--living-foreground))]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            This answer has no details to show yet. Ask a follow-up to get more.
          </p>
        )}
      </div>
    </section>
  );
}
