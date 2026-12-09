import { ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { useReducedMotion } from "@/components/dao-preview/usePreviewMotion";

/**
 * SOV — the one frosted response card over Exhibition imagery.
 *
 * Shows only Kin's current response or spoken caption: a translucent dark
 * tint with a soft backdrop blur keeps the text readable over light and dark
 * images, and reduced transparency or low bandwidth fall back to a solid
 * ground. Long text collapses behind a 44px More button; once expanded, the
 * bounded card scrolls the rest.
 */

/** Text longer than this collapses behind More. */
const CARD_COLLAPSE_CHARS = 260;

/**
 * Collapse state for one piece of text: a new text (a different response or
 * concept, not a streamed continuation of the same one) collapses again.
 */
export function useExhibitCollapse(text: string, limit: number) {
  const [expandedFor, setExpandedFor] = useState<string | null>(null);
  const long = text.length > limit;
  const expanded =
    expandedFor !== null &&
    (text.startsWith(expandedFor) || expandedFor.startsWith(text));
  return {
    collapsed: long && !expanded,
    expand: () => setExpandedFor(text),
  };
}

/** The soft fade and 44px More button that reveals collapsed text. */
export function ExhibitMore({
  onExpand,
  label = "Show more",
  className = "",
  ocid,
}: {
  onExpand: () => void;
  label?: string;
  className?: string;
  ocid: string;
}) {
  return (
    <div className={`sov-exhibit-more ${className}`}>
      <button
        type="button"
        data-ocid={ocid}
        aria-expanded={false}
        aria-label={label}
        onClick={onExpand}
        className="sov-exhibit-more-btn !w-auto !gap-1 !px-4 text-sm font-medium"
      >
        More
        <ChevronDown aria-hidden="true" />
      </button>
    </div>
  );
}

export default function ExhibitionResponseCard({
  question,
  text,
  label,
  sentences,
  activeSentence = 0,
  children,
}: {
  /** The visitor's words this response answers, when there are any. */
  question?: string | null;
  /** Kin's current response or caption. */
  text: string;
  /** A short muted label above the text (for example "Kin"). */
  label?: string;
  /** Narrated captions: the sentences Kin speaks one at a time. */
  sentences?: string[];
  /** The sentence being spoken now; it is emphasized and kept in view. */
  activeSentence?: number;
  /** Supporting visuals that belong to this one response. */
  children?: ReactNode;
}) {
  const narrated = !!sentences && sentences.length > 0;
  const { collapsed: textCollapsed, expand } = useExhibitCollapse(
    text,
    CARD_COLLAPSE_CHARS,
  );
  // A narrated caption never collapses: the spoken sentence must be visible.
  const collapsed = textCollapsed && !narrated;
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLElement>(null);
  const activeRef = useRef<HTMLSpanElement>(null);

  // Keep the current sentence in view by scrolling the card itself only
  // (its scrollTop), never the page.
  useEffect(() => {
    if (!narrated) return;
    const card = cardRef.current;
    const line = activeRef.current;
    if (!card || !line || activeSentence < 0) return;
    const top = line.offsetTop;
    const bottom = top + line.offsetHeight;
    const viewTop = card.scrollTop;
    const viewBottom = viewTop + card.clientHeight;
    const margin = 16;
    if (top >= viewTop + margin && bottom <= viewBottom - margin) return;
    const target = Math.max(
      0,
      Math.min(
        top - (card.clientHeight - line.offsetHeight) / 2,
        card.scrollHeight - card.clientHeight,
      ),
    );
    card.scrollTo({ top: target, behavior: reducedMotion ? "auto" : "smooth" });
  }, [narrated, activeSentence, reducedMotion]);

  return (
    <section
      ref={cardRef}
      data-ocid="exhibition.response_card"
      aria-label={label ? `${label} response` : "Response"}
      className="sov-exhibit-card pointer-events-auto"
    >
      {question ? (
        <p className="sov-exhibit-card-question">{question}</p>
      ) : null}
      {label ? <p className="sov-exhibit-card-label">{label}</p> : null}
      {narrated && sentences ? (
        <p
          data-ocid="os.projection.reply"
          data-sentence-index={activeSentence}
          className="sov-exhibit-card-text"
        >
          {sentences.map((sentence, i) => {
            const current = i === activeSentence;
            return (
              <span
                // Sentences are unique, fixed script text in a fixed order.
                key={sentence}
                ref={current ? activeRef : undefined}
                data-ocid={current ? "exhibition.caption.current" : undefined}
                aria-current={current ? "true" : undefined}
                className={`transition-opacity duration-500 motion-reduce:transition-none ${
                  current ? "opacity-100" : "opacity-60"
                }`}
              >
                {sentence}
                {i < sentences.length - 1 ? " " : ""}
              </span>
            );
          })}
          <span className="sr-only" aria-live="polite">
            {sentences[activeSentence] ?? ""}
          </span>
        </p>
      ) : (
        <p
          data-ocid="os.projection.reply"
          aria-live="polite"
          className={`sov-exhibit-card-text ${collapsed ? "line-clamp-4" : ""}`}
        >
          {text}
        </p>
      )}
      {collapsed ? (
        <ExhibitMore
          onExpand={expand}
          label="Show the full response"
          ocid="exhibition.response_card.more_button"
          className={children ? "!mb-0" : ""}
        />
      ) : null}
      {children}
    </section>
  );
}
