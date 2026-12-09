import {
  BarChart3,
  Building2,
  CalendarDays,
  ExternalLink,
  Globe,
  Map as MapIcon,
  MapPin,
  Newspaper,
  Package,
  RotateCcw,
  Sparkles,
  TrendingUp,
  User,
} from "lucide-react";
import { type ComponentType, createContext, useContext, useState } from "react";

import {
  type ResearchCard,
  ResearchCardKind,
  type ResearchCardsVisual,
} from "@/backend";
import {
  hostOf,
  safeHttpUrl,
  safeHttpsUrl,
} from "@/components/os/living/payload";
import { cleanPlainText } from "@/lib/cleanText";

/**
 * Research results as native cards. Each card's layout follows its kind:
 * people get a portrait, statistics and charts lead with their key figure,
 * events and opportunities surface their details as a highlighted agenda,
 * and everything else leads with its sourced image when it has one. Sourced
 * facts and citations are kept visually apart from Kin's own reasoning about
 * why the result matters. No image is ever invented: a card without a safe
 * https image simply shows none.
 */

/** Lets a host (the conversation surface) supply Retry without prop drilling. */
export const ResearchRetryContext = createContext<
  ((topic: string) => void) | undefined
>(undefined);

type Layout = "media" | "portrait" | "figure" | "agenda";

const KINDS: Record<
  ResearchCardKind,
  { label: string; icon: ComponentType<{ className?: string }>; layout: Layout }
> = {
  [ResearchCardKind.event]: {
    label: "Event",
    icon: CalendarDays,
    layout: "agenda",
  },
  [ResearchCardKind.person]: {
    label: "Person",
    icon: User,
    layout: "portrait",
  },
  [ResearchCardKind.organization]: {
    label: "Organization",
    icon: Building2,
    layout: "media",
  },
  [ResearchCardKind.website]: {
    label: "Website",
    icon: Globe,
    layout: "media",
  },
  [ResearchCardKind.news]: { label: "News", icon: Newspaper, layout: "media" },
  [ResearchCardKind.product]: {
    label: "Product",
    icon: Package,
    layout: "media",
  },
  [ResearchCardKind.location]: {
    label: "Location",
    icon: MapPin,
    layout: "media",
  },
  [ResearchCardKind.map]: { label: "Map", icon: MapIcon, layout: "media" },
  [ResearchCardKind.chart]: {
    label: "Chart",
    icon: BarChart3,
    layout: "figure",
  },
  [ResearchCardKind.statistic]: {
    label: "Statistic",
    icon: TrendingUp,
    layout: "figure",
  },
  [ResearchCardKind.opportunity]: {
    label: "Opportunity",
    icon: Sparkles,
    layout: "agenda",
  },
};

const MUTED = "text-[oklch(var(--living-muted))]";
const FG = "text-[oklch(var(--living-foreground))]";
const EYEBROW =
  "font-mono text-[0.62rem] font-semibold uppercase tracking-[0.14em]";

/** The "Sourced" provenance badge, in the shared provenance style. */
export function SourcedBadge() {
  return (
    <span
      className="sov-provenance"
      data-kind="sourced"
      title="Sourced — facts drawn from the cited public sources"
      data-ocid="living.provenance.sourced"
    >
      Sourced
      <span className="sr-only">
        : facts drawn from the cited public sources
      </span>
    </span>
  );
}

export default function ResearchCards({
  research,
  onRetry,
}: {
  research: ResearchCardsVisual;
  onRetry?: (topic: string) => void;
}) {
  const contextRetry = useContext(ResearchRetryContext);
  const retry = onRetry ?? contextRetry;
  const topic =
    cleanPlainText(research.topic) || cleanPlainText(research.title);

  if (research.cards.length === 0) {
    return (
      <div
        data-ocid="living.research.empty_state"
        className="flex flex-col items-center gap-3 px-2 py-8 text-center"
      >
        <p className={`max-w-sm text-sm leading-relaxed ${MUTED}`}>
          {topic
            ? `I couldn't find sourced results about ${topic} just now.`
            : "I couldn't find sourced results just now."}
        </p>
        {retry ? (
          <button
            type="button"
            onClick={() => retry(research.topic || research.title)}
            data-ocid="living.research.retry_button"
            className="living-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[oklch(var(--living-border-strong))] px-5 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:bg-[oklch(var(--living-cyan-soft))]"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Retry
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <ul
      data-ocid="living.research.list"
      className={`grid min-w-0 grid-cols-1 gap-3 ${research.cards.length > 1 ? "md:grid-cols-2" : ""}`}
    >
      {research.cards.map((card, index) => (
        <Card
          key={card.cardId || `${card.title}-${card.kind}`}
          card={card}
          position={index + 1}
        />
      ))}
    </ul>
  );
}

/** Non-empty values with repeats removed, in order. */
function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

function Card({ card, position }: { card: ResearchCard; position: number }) {
  const kind = KINDS[card.kind] ?? KINDS[ResearchCardKind.website];
  const Icon = kind.icon;
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = card.image ? safeHttpsUrl(card.image.url) : null;
  const image =
    card.image && imageUrl && !imageFailed
      ? { ...card.image, url: imageUrl }
      : null;
  const title = cleanPlainText(card.title);
  const summary = unique(card.summary.split(/\n{2,}/).map(cleanPlainText));
  const details = card.details
    .map((d) => ({
      label: cleanPlainText(d.detailLabel),
      value: cleanPlainText(d.value),
    }))
    .filter(
      (d, i, all) =>
        d.value &&
        all.findIndex((o) => o.label === d.label && o.value === d.value) === i,
    );
  const lead = kind.layout === "figure" ? details[0] : undefined;
  const rest = lead ? details.slice(1) : details;
  const links = card.links
    .flatMap((l) => {
      const url = safeHttpUrl(l.url);
      return url
        ? [{ url, label: cleanPlainText(l.linkLabel) || hostOf(url) }]
        : [];
    })
    .filter((l, i, all) => all.findIndex((o) => o.url === l.url) === i);
  const citations = card.citations.flatMap((c) => {
    const url = safeHttpUrl(c.url);
    return url
      ? [
          {
            url,
            index: c.index.toString(),
            title: cleanPlainText(c.title) || hostOf(url),
          },
        ]
      : [];
  });
  const why = card.relevance ? cleanPlainText(card.relevance.whyItMatters) : "";
  const steps = unique((card.relevance?.nextSteps ?? []).map(cleanPlainText));
  const onImageError = () => setImageFailed(true);
  const ocid = `living.research.card.${position}`;

  return (
    <li
      data-ocid={ocid}
      className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))]"
    >
      {image && kind.layout !== "portrait" ? (
        <figure className="min-w-0">
          <img
            src={image.url}
            alt={title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={onImageError}
            className="aspect-[16/9] w-full bg-[oklch(var(--living-surface-raised))] object-cover"
          />
          <Attribution image={image} />
        </figure>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div className="flex min-w-0 items-start gap-3">
          {image && kind.layout === "portrait" ? (
            <img
              src={image.url}
              alt={title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={onImageError}
              className="size-14 shrink-0 rounded-full object-cover"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <p
              className={`flex items-center gap-1.5 ${EYEBROW} text-[oklch(var(--living-cyan))]`}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              {kind.label}
            </p>
            <h3
              className={`mt-1 break-words font-display text-base leading-snug ${FG}`}
            >
              {title || kind.label}
            </h3>
          </div>
        </div>
        {image && kind.layout === "portrait" ? (
          <Attribution image={image} inset={false} />
        ) : null}

        {lead ? (
          <div className="min-w-0">
            <p
              className={`break-words font-display text-3xl leading-none ${FG}`}
            >
              {lead.value}
            </p>
            {lead.label ? (
              <p className={`mt-1 text-xs ${MUTED}`}>{lead.label}</p>
            ) : null}
          </div>
        ) : null}

        {summary.map((paragraph) => (
          <p
            key={paragraph.slice(0, 48)}
            className={`break-words text-sm leading-relaxed ${FG}`}
          >
            {paragraph}
          </p>
        ))}

        {rest.length > 0 ? (
          kind.layout === "agenda" ? (
            <ul className="flex min-w-0 flex-wrap gap-1.5">
              {rest.map((d) => (
                <li
                  key={`${d.label}:${d.value}`}
                  className="min-w-0 max-w-full break-words rounded-lg bg-[oklch(var(--living-cyan-soft))] px-2.5 py-1.5 text-xs"
                >
                  {d.label ? <span className={MUTED}>{d.label} </span> : null}
                  <span className={`font-medium ${FG}`}>{d.value}</span>
                </li>
              ))}
            </ul>
          ) : (
            <dl className="grid min-w-0 grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              {rest.map((d) => (
                <div key={`${d.label}:${d.value}`} className="contents">
                  <dt className={`break-words text-xs leading-5 ${MUTED}`}>
                    {d.label}
                  </dt>
                  <dd className={`min-w-0 break-words ${FG}`}>{d.value}</dd>
                </div>
              ))}
            </dl>
          )
        ) : null}

        {citations.length > 0 ? (
          <nav
            aria-label={`Sources for ${title || kind.label}`}
            className="-mx-1.5 flex flex-wrap items-center"
          >
            {citations.map((c) => (
              <a
                key={`${c.index}-${c.url}`}
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                title={`${c.title} — ${hostOf(c.url)}`}
                aria-label={`Source ${c.index}: ${c.title} (${hostOf(c.url)}), opens in a new tab`}
                data-ocid={`${ocid}.citation_link.${c.index}`}
                className="living-focus group inline-flex size-11 items-center justify-center rounded-lg"
              >
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-[oklch(var(--living-border-strong))] px-1.5 font-mono text-[0.68rem] font-semibold text-[oklch(var(--living-cyan))] transition-smooth group-hover:bg-[oklch(var(--living-cyan-soft))]">
                  {c.index}
                </span>
              </a>
            ))}
          </nav>
        ) : null}

        {links.length > 0 ? (
          <div className="flex min-w-0 flex-wrap gap-2">
            {links.map((l, i) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                data-ocid={`${ocid}.link.${i + 1}`}
                className="living-focus inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 rounded-full bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-surface))] transition-smooth hover:opacity-90"
              >
                <span className="truncate">{l.label}</span>
                <ExternalLink
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        ) : null}
      </div>

      {why || steps.length > 0 ? (
        <section
          aria-label="Why this matters to you"
          data-ocid={`${ocid}.relevance`}
          className="min-w-0 border-t border-dashed border-[oklch(var(--living-gold)/0.45)] bg-[oklch(var(--living-gold-soft))] px-4 py-3"
        >
          <p className={`${EYEBROW} text-[oklch(var(--living-gold))]`}>
            Why this matters to you
          </p>
          <p className={`mt-0.5 text-[0.68rem] italic ${MUTED}`}>
            Kin's reasoning, not from a source
          </p>
          {why ? (
            <p className={`mt-2 break-words text-sm leading-relaxed ${FG}`}>
              {why}
            </p>
          ) : null}
          {steps.length > 0 ? (
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
              {steps.map((step) => (
                <li key={step} className={`break-words ${FG}`}>
                  {step}
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      ) : null}
    </li>
  );
}

function Attribution({
  image,
  inset = true,
}: { image: { attribution: string; sourceUrl: string }; inset?: boolean }) {
  const source = safeHttpUrl(image.sourceUrl);
  const label =
    cleanPlainText(image.attribution) || (source ? hostOf(source) : "");
  if (!label) return null;
  return (
    <p
      className={`min-w-0 break-words text-[0.68rem] ${inset ? "px-4 pt-1.5" : "-mt-2"} ${MUTED}`}
    >
      Image:{" "}
      {source ? (
        <a
          href={source}
          target="_blank"
          rel="noopener noreferrer"
          className="living-focus inline-block py-1 underline underline-offset-2 [overflow-wrap:anywhere] hover:text-[oklch(var(--living-foreground))]"
        >
          {label}
        </a>
      ) : (
        label
      )}
    </p>
  );
}
