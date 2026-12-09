import {
  ChevronDown,
  ChevronUp,
  EyeOff,
  GripVertical,
  RotateCcw,
} from "lucide-react";
import type { ReactNode } from "react";

import type { WidgetKey } from "@/hooks/useDesktopPreferences";

/** The human label for each desktop widget. */
const widgetLabels: Record<WidgetKey, string> = {
  workspace: "Workspace",
  drafts: "Drafts",
  apps: "Apps",
  pulse: "Community Pulse",
};

/**
 * A collapsible, movable, hideable desktop widget. The header carries a drag
 * handle (move up/down), a collapse control and a hide control, so a visitor
 * can arrange the desktop and the arrangement is remembered per workspace.
 */
export default function OsWidget({
  widgetKey,
  collapsed,
  canMoveUp,
  canMoveDown,
  onToggleCollapsed,
  onHide,
  onMoveUp,
  onMoveDown,
  children,
}: {
  widgetKey: WidgetKey;
  collapsed: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onToggleCollapsed: () => void;
  onHide: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  children: ReactNode;
}) {
  const label = widgetLabels[widgetKey];
  return (
    <section
      data-ocid={`os.widget.${widgetKey}`}
      data-collapsed={collapsed}
      aria-label={`${label} widget`}
      className="os2-widget"
    >
      <header className="os2-widget-header">
        <span className="flex min-w-0 items-center gap-2">
          <GripVertical
            className="os2-widget-handle size-4 shrink-0"
            aria-hidden="true"
          />
          <span className="truncate text-stamp text-[oklch(var(--os2-muted))]">
            {label}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            data-ocid={`os.widget.${widgetKey}.move_up_button`}
            aria-label={`Move ${label} up`}
            disabled={!canMoveUp}
            onClick={onMoveUp}
            className="os2-widget-collapse os2-focus disabled:opacity-40"
          >
            <ChevronUp className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-ocid={`os.widget.${widgetKey}.move_down_button`}
            aria-label={`Move ${label} down`}
            disabled={!canMoveDown}
            onClick={onMoveDown}
            className="os2-widget-collapse os2-focus disabled:opacity-40"
          >
            <ChevronDown className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-ocid={`os.widget.${widgetKey}.collapse_button`}
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Expand ${label}` : `Collapse ${label}`}
            onClick={onToggleCollapsed}
            className="os2-widget-collapse os2-focus"
          >
            {collapsed ? (
              <ChevronDown className="size-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="size-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            data-ocid={`os.widget.${widgetKey}.hide_button`}
            aria-label={`Hide ${label}`}
            onClick={onHide}
            className="os2-widget-collapse os2-focus"
          >
            <EyeOff className="size-4" aria-hidden="true" />
          </button>
        </span>
      </header>
      {collapsed ? null : (
        <div className="px-3 pb-3 pt-0 md:px-4 md:pb-4">{children}</div>
      )}
    </section>
  );
}

/**
 * The control that restores every hidden widget and the default arrangement,
 * shown only when at least one widget is hidden.
 */
export function OsWidgetRestore({ onRestore }: { onRestore: () => void }) {
  return (
    <button
      type="button"
      data-ocid="os.widgets.restore_button"
      onClick={onRestore}
      className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.6)] px-4 text-xs font-medium text-[oklch(var(--os2-muted))] transition-smooth hover:text-[oklch(var(--os2-foreground))]"
    >
      <RotateCcw className="size-3.5" aria-hidden="true" />
      Restore hidden widgets
    </button>
  );
}
