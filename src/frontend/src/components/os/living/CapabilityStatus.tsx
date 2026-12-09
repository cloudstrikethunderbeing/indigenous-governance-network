/**
 * SOV — plain statement of which personal capabilities work now and which
 * still need setup, so nothing is presented as working when it is not.
 */
import { useId } from "react";

import { CapabilityState, type CapabilityStatusItem } from "@/backend";
import { useCapabilityStatus } from "@/hooks/useIntelligence";

export interface CapabilityItem {
  key: string;
  label: string;
  status: CapabilityState;
  /** One plain sentence explaining the state. */
  detail: string;
}

export interface CapabilityStatusProps {
  /**
   * Fallback list shown only while the backend report loads or is
   * unavailable. The backend's real report always takes precedence.
   */
  items?: CapabilityItem[];
  /** A short heading above the list. */
  title?: string;
}

export const DEFAULT_CAPABILITY_ITEMS: CapabilityItem[] = [
  {
    key: "conversation",
    label: "Voice and typed conversation",
    status: CapabilityState.working,
    detail: "Talk with Kin out loud or type; both share the same conversation.",
  },
  {
    key: "personalization",
    label: "Kin personalization",
    status: CapabilityState.working,
    detail: "Choose your Kin's name, voice, personality, look and scene.",
  },
  {
    key: "notes",
    label: "Notes",
    status: CapabilityState.working,
    detail: "Ask Kin to write something down and find it again later.",
  },
  {
    key: "tasks",
    label: "Tasks",
    status: CapabilityState.working,
    detail: "Create, finish and review your own to-do items.",
  },
  {
    key: "reminders",
    label: "Reminders and recurring objectives",
    status: CapabilityState.working,
    detail:
      "Scheduled by SOV itself, so they stay on time between your visits.",
  },
  {
    key: "notifications",
    label: "In-app and browser notifications",
    status: CapabilityState.working,
    detail: "Shown while SOV is open in a tab, respecting your quiet hours.",
  },
  {
    key: "email",
    label: "Email to your verified address",
    status: CapabilityState.working,
    detail: "Optional. Reminders can also go to an address you have confirmed.",
  },
  {
    key: "knowledge",
    label: "Knowledge and transcripts",
    status: CapabilityState.working,
    detail:
      "With your consent, conversations are kept, searchable and erasable.",
  },
  {
    key: "files",
    label: "Files",
    status: CapabilityState.working,
    detail: "Save documents and approved visuals to your Files.",
  },
  {
    key: "camera",
    label: "Camera",
    status: CapabilityState.working,
    detail: "Capture photos and documents only when you allow it.",
  },
  {
    key: "discovery",
    label: "Discovery and introductions",
    status: CapabilityState.working,
    detail:
      "Find people with shared interests; introductions need both to agree.",
  },
  {
    key: "messaging",
    label: "Messaging",
    status: CapabilityState.working,
    detail: "Send messages to people and teams inside SOV.",
  },
  {
    key: "governance",
    label: "Governance",
    status: CapabilityState.working,
    detail: "Proposals and decisions follow your organization's own rules.",
  },
  {
    key: "treasury",
    label: "Treasury",
    status: CapabilityState.working,
    detail: "View records; any spending still needs human approval.",
  },
  {
    key: "work-mode",
    label: "Work Mode",
    status: CapabilityState.working,
    detail: "The full manual desktop, usable on its own without Kin.",
  },
];

function toItem(
  item: CapabilityStatusItem,
  status: CapabilityState,
): CapabilityItem {
  return {
    key: item.capabilityKey,
    label: item.displayName,
    status,
    detail: item.description,
  };
}

interface GroupProps {
  heading: string;
  status: CapabilityState;
  items: CapabilityItem[];
}

function CapabilityGroup({ heading, status, items }: GroupProps) {
  const headingId = `${useId()}-${status}`;
  return (
    <div data-ocid={`capability_status.${status}.list`}>
      <h4
        id={headingId}
        className="font-mono text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground"
      >
        {heading}
        <span className="ml-2 tabular-nums">{items.length}</span>
      </h4>
      <ul aria-labelledby={headingId} className="mt-2 flex flex-col gap-2">
        {items.map((item, index) => (
          <li
            key={item.key}
            className="sov-capability"
            data-status={item.status}
            data-ocid={`capability_status.${status}.item.${index + 1}`}
          >
            <span className="sov-capability-mark" aria-hidden="true" />
            <span className="flex min-w-0 flex-col">
              <span className="font-body text-sm font-medium break-words">
                {item.label}
                <span className="sr-only">
                  {item.status === CapabilityState.working
                    ? " — working"
                    : " — needs setup"}
                </span>
                {item.status === CapabilityState.pending ? (
                  <span
                    aria-hidden="true"
                    className="ml-2 inline-block rounded-full border border-current px-2 align-middle font-mono text-[0.6rem] uppercase tracking-wider opacity-80"
                  >
                    Needs setup
                  </span>
                ) : null}
              </span>
              <span className="font-body text-xs leading-snug opacity-75 break-words">
                {item.detail}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CapabilityStatus({
  items = DEFAULT_CAPABILITY_ITEMS,
  title = "What Kin can do here",
}: CapabilityStatusProps) {
  const report = useCapabilityStatus();
  const live = report.data;
  const working = live
    ? live.working.map((item) => toItem(item, CapabilityState.working))
    : items.filter((item) => item.status === CapabilityState.working);
  const pending = live
    ? live.pending.map((item) => toItem(item, CapabilityState.pending))
    : items.filter((item) => item.status === CapabilityState.pending);

  return (
    <section
      aria-label={title}
      data-ocid="capability_status.section"
      className="flex flex-col gap-5"
    >
      <header>
        <h3 className="font-display text-base text-foreground">{title}</h3>
        <p className="mt-1 font-body text-xs text-muted-foreground">
          Only what is listed as working is available now.
        </p>
        {!live && report.isError ? (
          <p
            className="mt-1 font-body text-xs text-muted-foreground"
            data-ocid="capability_status.error_state"
          >
            The live status could not be loaded; this is the usual list.
          </p>
        ) : null}
        {!live && !report.isError ? (
          <output
            className="mt-1 block font-body text-xs text-muted-foreground"
            data-ocid="capability_status.loading_state"
          >
            Checking the live status…
          </output>
        ) : null}
      </header>
      {working.length > 0 ? (
        <CapabilityGroup
          heading="Working"
          status={CapabilityState.working}
          items={working}
        />
      ) : null}
      {pending.length > 0 ? (
        <CapabilityGroup
          heading="Pending setup"
          status={CapabilityState.pending}
          items={pending}
        />
      ) : (
        <p
          className="font-body text-xs text-muted-foreground"
          data-ocid="capability_status.pending.empty_state"
        >
          Anything not listed here is not available yet.
        </p>
      )}
    </section>
  );
}
