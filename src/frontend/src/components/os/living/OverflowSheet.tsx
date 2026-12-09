import { useNavigate } from "@tanstack/react-router";
import {
  Activity,
  ArrowLeft,
  Bell,
  Brain,
  ChevronRight,
  FolderOpen,
  History,
  Languages,
  LayoutGrid,
  MoreHorizontal,
  NotebookPen,
  Orbit,
  Settings,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { KinSettings } from "@/backend";
import { SignInButton } from "@/components/InternetIdentity";
import { canSeeApp, findApp } from "@/components/os/appRegistry";
import CapabilityStatus, {
  DEFAULT_CAPABILITY_ITEMS,
} from "@/components/os/living/CapabilityStatus";
import ExhibitionModeControl from "@/components/os/living/ExhibitionModeControl";
import KinSettingsSheet from "@/components/os/living/KinSettingsSheet";
import MemoryControls from "@/components/os/living/MemoryControls";
import type { ProductivityView } from "@/components/os/living/ProductivityPanel";
import { TimeZoneOverride } from "@/components/os/living/TimeZoneOverride";
import { useHasExhibitionAccess, useIsCallerAdmin } from "@/hooks/useQueries";

/**
 * SOV — the one discreet overflow control on the Focus Mode canvas.
 *
 * The control dims itself after a few calm seconds and brightens again on any
 * pointer, touch or keyboard activity (it never becomes unreachable to focus).
 * It opens a temporary sheet with Kin settings, notes and reminders, memory and
 * transcripts, Files, Settings, Work Mode and the account. Every choice closes
 * the sheet back to the canvas; the conversation is never reset.
 */
export interface OverflowSheetProps {
  /** The person's Kin, shown in the Kin settings row. */
  kin: KinSettings;
  signedIn: boolean;
  /** Open the productivity panel on the canvas at a given view. */
  onOpenProductivity: (view: ProductivityView) => void;
  /** Open the Files application in place on the canvas. */
  onOpenFiles: () => void;
  /** Open earlier turns and transcripts. */
  onOpenTranscripts: () => void;
  /** Open Work Mode (the manual desktop) on request. */
  onOpenWorkMode: () => void;
  /** Start the guided tour. */
  onStartTour: () => void;
  /** Reopen the get-to-know-me introduction without resetting anything. */
  onOpenGetToKnowMe: () => void;
  /** Reports whether the menu or any sheet it owns is open. */
  onOpenChange?: (open: boolean) => void;
}

type SheetView = "menu" | "memory" | "settings";

const IDLE_MS = 4000;

export default function OverflowSheet({
  kin,
  signedIn,
  onOpenProductivity,
  onOpenFiles,
  onOpenTranscripts,
  onOpenWorkMode,
  onStartTour,
  onOpenGetToKnowMe,
  onOpenChange,
}: OverflowSheetProps) {
  const navigate = useNavigate();
  const isAdmin = useIsCallerAdmin().data === true;
  const hasExhibitionAccess = useHasExhibitionAccess().data === true;
  const showLanguages = canSeeApp("languages", isAdmin, hasExhibitionAccess);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<SheetView>("menu");
  const [kinOpen, setKinOpen] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  // Auto-hide: dim after a calm pause, brighten on any activity.
  useEffect(() => {
    let timer = window.setTimeout(() => setDimmed(true), IDLE_MS);
    const wake = () => {
      setDimmed(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setDimmed(true), IDLE_MS);
    };
    const events = ["pointermove", "pointerdown", "keydown", "touchstart"];
    for (const name of events)
      window.addEventListener(name, wake, { passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const name of events) window.removeEventListener(name, wake);
    };
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setView("menu");
    setAdvancedOpen(false);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }, []);

  const closeKinSettings = useCallback(() => {
    setKinOpen(false);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }, []);

  // The page hides the dock and composer while any sheet of ours is open.
  useEffect(() => {
    onOpenChange?.(open || kinOpen);
  }, [open, kinOpen, onOpenChange]);

  // Escape closes; focus moves into the sheet when it opens or changes view.
  useEffect(() => {
    if (!open) return;
    const first = sheetRef.current?.querySelector<HTMLElement>(
      "button, [href], input, select, textarea",
    );
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  /** Close the sheet, then run the choice on the canvas. */
  function choose(action: () => void) {
    setOpen(false);
    setView("menu");
    setAdvancedOpen(false);
    action();
  }

  const title =
    view === "memory" ? "Memory" : view === "settings" ? "Settings" : "SOV";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-ocid="living.overflow.open_modal_button"
        aria-label="More options"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-dimmed={dimmed && !open ? "true" : "false"}
        onClick={() => {
          setDimmed(false);
          setOpen(true);
        }}
        className="sov-overflow"
      >
        <MoreHorizontal className="size-5" aria-hidden="true" />
      </button>

      {open ? (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close menu"
            onClick={close}
            data-ocid="living.overflow.close_button"
            className="sov-sheet-scrim"
          />
          <section
            ref={sheetRef}
            aria-modal="true"
            aria-label={title}
            data-ocid="living.overflow.sheet"
            className="sov-sheet"
          >
            <div className="sov-sheet-handle" aria-hidden="true" />
            <div className="flex items-center gap-2 px-1 pb-2">
              {view !== "menu" ? (
                <button
                  type="button"
                  aria-label="Back"
                  onClick={() => setView("menu")}
                  data-ocid="living.overflow.back_button"
                  className="sov-control"
                >
                  <ArrowLeft className="size-5" aria-hidden="true" />
                </button>
              ) : null}
              <h2
                className={`min-w-0 flex-1 truncate font-display text-xl ${view === "menu" ? "pl-2 tracking-[0.28em]" : ""}`}
              >
                {title}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={close}
                data-ocid="living.overflow.cancel_button"
                className="sov-control"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            {view === "menu" ? (
              <nav aria-label="SOV options" className="flex flex-col gap-0.5">
                <Row
                  ocid="living.overflow.kin_settings"
                  icon={<Sparkles className="size-5" />}
                  label={`${kin.name} settings`}
                  detail="Name, voice, personality, look and scene"
                  onClick={() => choose(() => setKinOpen(true))}
                />
                <Row
                  ocid="living.overflow.get_to_know_me"
                  icon={<UserRound className="size-5" />}
                  label="Get to know me"
                  detail={`Revisit your introduction with ${kin.name}`}
                  onClick={() => choose(onOpenGetToKnowMe)}
                />
                <Row
                  ocid="living.overflow.reminders"
                  icon={<Bell className="size-5" />}
                  label="Reminders"
                  detail="Reminders, alarms and appointments"
                  onClick={() => choose(() => onOpenProductivity("reminders"))}
                />
                <Row
                  ocid="living.overflow.notes"
                  icon={<NotebookPen className="size-5" />}
                  label="Notes and tasks"
                  onClick={() => choose(() => onOpenProductivity("notes"))}
                />
                <Row
                  ocid="living.overflow.activity"
                  icon={<Activity className="size-5" />}
                  label="Activity"
                  detail="What was scheduled, delivered or changed"
                  onClick={() => choose(() => onOpenProductivity("activity"))}
                />
                <Row
                  ocid="living.overflow.memory"
                  icon={<Brain className="size-5" />}
                  label="Memory"
                  detail="Inspect, correct, export or clear"
                  chevron
                  onClick={() => setView("memory")}
                />
                <Row
                  ocid="living.overflow.transcripts"
                  icon={<History className="size-5" />}
                  label="Earlier turns"
                  detail="Transcripts and past conversations"
                  onClick={() => choose(onOpenTranscripts)}
                />
                <Row
                  ocid="living.overflow.files"
                  icon={<FolderOpen className="size-5" />}
                  label="Files"
                  detail={findApp("files")?.description}
                  onClick={() => choose(onOpenFiles)}
                />
                <Row
                  ocid="living.overflow.settings"
                  icon={<Settings className="size-5" />}
                  label="Settings"
                  detail="Guided tour and advanced settings"
                  chevron
                  onClick={() => setView("settings")}
                />
                <Row
                  ocid="living.overflow.work_mode"
                  icon={<LayoutGrid className="size-5" />}
                  label="Work Mode"
                  detail="The manual desktop; your conversation is kept"
                  onClick={() => choose(onOpenWorkMode)}
                />
                <Row
                  ocid="living.overflow.dao_preview"
                  icon={<Orbit className="size-5" />}
                  label="DAO Preview"
                  detail="A visual walk through a governance ecosystem"
                  onClick={() =>
                    choose(() => void navigate({ to: "/dao-preview" }))
                  }
                />
                {showLanguages ? (
                  <Row
                    ocid="living.overflow.languages"
                    icon={<Languages className="size-5" />}
                    label="Living Languages"
                    detail={findApp("languages")?.description}
                    onClick={() =>
                      choose(() => void navigate({ to: "/os/languages" }))
                    }
                  />
                ) : null}
                <div className="mt-2 flex items-center gap-3 border-t border-[oklch(var(--living-border))] px-3 pt-3">
                  <UserRound
                    className="size-5 shrink-0 text-[oklch(var(--living-muted))]"
                    aria-hidden="true"
                  />
                  <p className="min-w-0 flex-1 truncate text-sm text-[oklch(var(--living-muted))]">
                    {signedIn ? "Signed in" : "Not signed in"}
                  </p>
                  <SignInButton className="inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-border))] px-4 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-border-strong))] disabled:opacity-60" />
                </div>
              </nav>
            ) : null}

            {view === "memory" ? (
              <div className="pb-2">
                <MemoryControls signedIn={signedIn} />
              </div>
            ) : null}

            {view === "settings" ? (
              <div className="flex flex-col gap-1 pb-2">
                <Row
                  ocid="living.overflow.tour"
                  icon={<Sparkles className="size-5" />}
                  label="Guided tour"
                  onClick={() => choose(onStartTour)}
                />
                <button
                  type="button"
                  aria-expanded={advancedOpen}
                  aria-controls="sov-advanced-settings"
                  data-ocid="living.overflow.advanced.toggle"
                  onClick={() => setAdvancedOpen((value) => !value)}
                  className="sov-sheet-row"
                >
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-foreground)/0.06)] text-[oklch(var(--living-muted))]"
                    aria-hidden="true"
                  >
                    <SlidersHorizontal className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.95rem] font-medium">
                      Advanced settings
                    </span>
                    <span className="block truncate text-xs text-[oklch(var(--living-muted))]">
                      Diagnostics, time zone and exhibition
                    </span>
                  </span>
                  <ChevronRight
                    className={`size-4 shrink-0 text-[oklch(var(--living-muted))] transition-transform ${advancedOpen ? "rotate-90" : ""}`}
                    aria-hidden="true"
                  />
                </button>
                {advancedOpen ? (
                  <div
                    id="sov-advanced-settings"
                    data-ocid="living.overflow.advanced.panel"
                    className="flex min-w-0 flex-col gap-3 border-t border-[oklch(var(--living-border))] pt-3"
                  >
                    <Row
                      ocid="living.overflow.diagnostics"
                      icon={<Activity className="size-5" />}
                      label="Diagnostics"
                      detail="Connection, model and build details"
                      onClick={() =>
                        choose(
                          () =>
                            void navigate({
                              to: "/os/intelligence/diagnostics",
                            }),
                        )
                      }
                    />
                    <CapabilityStatus
                      items={DEFAULT_CAPABILITY_ITEMS}
                      title="What works today"
                    />
                    <TimeZoneOverride />
                    {signedIn ? (
                      <ExhibitionModeControl variant="canvas" />
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      <KinSettingsSheet
        open={kinOpen}
        onClose={closeKinSettings}
        settings={kin}
        signedIn={signedIn}
      />
    </>
  );
}

function Row({
  ocid,
  icon,
  label,
  detail,
  chevron = false,
  onClick,
}: {
  ocid: string;
  icon: ReactNode;
  label: string;
  detail?: string;
  chevron?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-ocid={`${ocid}.button`}
      onClick={onClick}
      className="sov-sheet-row"
    >
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-foreground)/0.06)] text-[oklch(var(--living-muted))]"
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.95rem] font-medium">
          {label}
        </span>
        {detail ? (
          <span className="block truncate text-xs text-[oklch(var(--living-muted))]">
            {detail}
          </span>
        ) : null}
      </span>
      {chevron ? (
        <ChevronRight
          className="size-4 shrink-0 text-[oklch(var(--living-muted))]"
          aria-hidden="true"
        />
      ) : null}
    </button>
  );
}
