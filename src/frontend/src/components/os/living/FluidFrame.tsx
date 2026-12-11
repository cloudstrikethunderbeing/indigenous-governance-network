import {
  BookOpen,
  ExternalLink,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import { type ReactNode, useState } from "react";

/** The one Expand / Minimize toggle every fluid surface shares (44px). */
export function FluidExpandToggle({
  title,
  collapsed,
  onToggle,
  ocid = "living.component.expand_button",
}: {
  title: string;
  /** True shows Expand; false shows Minimize. */
  collapsed: boolean;
  onToggle: () => void;
  ocid?: string;
}) {
  return (
    <button
      type="button"
      data-ocid={ocid}
      aria-label={collapsed ? `Expand ${title}` : `Minimize ${title}`}
      aria-expanded={!collapsed}
      onClick={onToggle}
      className="living-component-control living-focus"
    >
      {collapsed ? (
        <Maximize2 className="size-4" aria-hidden="true" />
      ) : (
        <Minimize2 className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}

const VISUAL_ACTION_CLASS =
  "living-focus inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-3 text-sm text-[oklch(var(--living-muted))] transition-smooth hover:bg-[oklch(var(--living-surface-raised))] hover:text-[oklch(var(--living-foreground))]";

/**
 * The direct controls of a contextual visual: Open its app, My words (for
 * language visuals) and the shared Expand / Minimize toggle. Each acts at
 * once on the client; none asks the AI. Dismiss stays the visual's own close.
 */
export function FluidVisualActions({
  title,
  expanded,
  onExpandChange,
  openLabel,
  onOpenApp,
  onMyWords,
}: {
  title: string;
  expanded: boolean;
  onExpandChange: (expanded: boolean) => void;
  openLabel?: string;
  onOpenApp?: () => void;
  onMyWords?: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-end gap-1"
      data-ocid="living.visual_actions.panel"
    >
      {onOpenApp && openLabel ? (
        <button
          type="button"
          data-ocid="living.visual_actions.open_app_button"
          onClick={onOpenApp}
          className={VISUAL_ACTION_CLASS}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          Open {openLabel}
        </button>
      ) : null}
      {onMyWords ? (
        <button
          type="button"
          data-ocid="living.visual_actions.my_words_button"
          onClick={onMyWords}
          className={VISUAL_ACTION_CLASS}
        >
          <BookOpen className="size-4" aria-hidden="true" />
          My words
        </button>
      ) : null}
      <FluidExpandToggle
        title={title}
        collapsed={!expanded}
        onToggle={() => onExpandChange(!expanded)}
        ocid="living.visual_actions.expand_button"
      />
    </div>
  );
}

/**
 * The shared frame every trusted fluid component renders inside. It supplies
 * the four lifecycle controls — expand, minimize, dismiss and save — plus a
 * resume affordance, all at 44px touch targets, without losing the component's
 * own context: collapsing hides the body but keeps the header and title, and
 * dismissing collapses the card to a single resume chip that restores it.
 */
export default function FluidFrame({
  title,
  tone = "live",
  children,
  onSave,
  savedLabel,
  saveStatus = "idle",
}: {
  title: string;
  /** live = cyan edge, preview = gold edge, assembled = violet edge. */
  tone?: "live" | "preview" | "assembled";
  children: ReactNode;
  /** Optional save handler; when present a Save control is shown. */
  onSave?: () => void;
  savedLabel?: string;
  /**
   * The real outcome of the save flow. The control only announces success once
   * the save has actually resolved, so a failure is never read as saved.
   */
  saveStatus?: "idle" | "success" | "error";
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const saved = saveStatus === "success";

  const toneClass =
    tone === "preview"
      ? "living-component-preview"
      : tone === "live"
        ? "living-component-live"
        : "";

  if (dismissed) {
    return (
      <button
        type="button"
        data-ocid="living.component.resume_button"
        onClick={() => setDismissed(false)}
        className="living-resume living-focus"
      >
        <RotateCcw className="size-3.5" aria-hidden="true" />
        Resume {title}
      </button>
    );
  }

  return (
    <section
      data-ocid="living.component"
      aria-label={title}
      className={`living-component ${toneClass}`}
    >
      <div className="living-component-header">
        <h3 className="living-component-title min-w-0 flex-1 truncate">
          {title}
        </h3>
        <div className="flex shrink-0 items-center">
          <FluidExpandToggle
            title={title}
            collapsed={collapsed}
            onToggle={() => setCollapsed((value) => !value)}
          />
          {onSave ? (
            <button
              type="button"
              data-ocid="living.component.save_button"
              aria-label={saved ? `${title} saved` : `Save ${title}`}
              onClick={onSave}
              className="living-component-control living-focus"
            >
              <Save className="size-4" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            data-ocid="living.component.dismiss_button"
            aria-label={`Dismiss ${title}`}
            onClick={() => setDismissed(true)}
            className="living-component-control living-focus"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {collapsed ? null : (
        <div className="living-component-body">
          {saved && savedLabel ? (
            <p
              data-ocid="living.component.saved_state"
              className="mb-2 font-mono text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-live))]"
            >
              {savedLabel}
            </p>
          ) : null}
          {children}
        </div>
      )}
    </section>
  );
}
