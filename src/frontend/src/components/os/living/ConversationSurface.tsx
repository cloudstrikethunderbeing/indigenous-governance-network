import { X } from "lucide-react";
import {
  Children,
  type ReactElement,
  type ReactNode,
  cloneElement,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartType,
  type ChartVisual,
  type DiagramVisual,
  type FormVisual,
  type NationId,
  type StructuredVisual,
  type TableVisual,
  type VisualContent,
  VisualProvenance,
} from "@/backend";
import {
  UploadedProvenanceBadge,
  storedImageSource,
  useConceptLookup,
} from "@/components/os/concepts/conceptImage";
import ResearchCards, {
  ResearchRetryContext,
  SourcedBadge,
} from "@/components/os/living/ResearchCards";
import { StoredImageBody } from "@/components/os/living/VisualView";
import ProvenanceBadge, {
  visualProvenance,
} from "@/components/os/living/ambient/ProvenanceBadge";
import MapView from "@/components/os/living/components/MapView";
import { hostOf, safeHttpUrl } from "@/components/os/living/payload";
import { cleanMessageText, cleanPlainText } from "@/lib/cleanText";

/**
 * The contextual viewport of the Living surface.
 *
 * There is exactly one active visual at a time. When a new answer arrives the
 * previous visual fades out and the new one fades in, in place — nothing is
 * stacked, appended or scrolled into view. The surface stays where the member
 * left it.
 *
 * The fade is a short opacity transition on the wrapper. It is skipped entirely
 * when the member prefers reduced motion, so the content simply swaps. The
 * viewport never scrolls itself: it is a plain block that grows with its
 * content, and the page owns any scrolling.
 *
 * When there is nothing to show — no answer, no visual — the surface renders a
 * calm, peaceful placeholder instead of an empty box, so the Canvas always
 * returns to rest rather than looking broken.
 *
 * When a Nation is supplied, it is passed to the active content so a visual can
 * be saved into that Nation's Files. The content is cloned with the `nation`
 * prop only when it is a single element that does not already set one, so every
 * existing host keeps working unchanged.
 */
export default function ConversationSurface({
  /** A stable identity for the active content; a change triggers the fade. */
  contentKey,
  /** Whether there is real content to show. */
  hasContent,
  /** The calm message shown when there is nothing to show yet. */
  restingMessage,
  /** The Nation whose Files receive a saved visual, when one is active. */
  nation,
  /** Retries a research topic from a research result with no cards. */
  onRetryResearch,
  /** The active answer and its visual, or null. */
  children,
}: {
  contentKey: string;
  hasContent: boolean;
  restingMessage: string;
  nation?: NationId | null;
  onRetryResearch?: (topic: string) => void;
  children: ReactNode;
}) {
  const [reducedMotion] = useState(prefersReducedMotion);
  const [visible, setVisible] = useState(true);
  const [shownKey, setShownKey] = useState(contentKey);
  // The last content rendered for the shown key; held only while the old
  // content fades out, so a parent re-render never costs an extra render.
  const lastContentRef = useRef<ReactNode>(children);
  const current = contentKey === shownKey;
  if (current) lastContentRef.current = children;
  const shownContent = current ? children : lastContentRef.current;

  // When the active content changes, fade the old content out, swap it, then
  // fade the new content in. Reduced motion swaps immediately. The swap is
  // driven by the key only, so a re-render with the same key never re-runs it.
  useEffect(() => {
    if (contentKey === shownKey) return;
    if (reducedMotion) {
      setShownKey(contentKey);
      setVisible(true);
      return;
    }
    setVisible(false);
    const timer = window.setTimeout(() => {
      setShownKey(contentKey);
      setVisible(true);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [contentKey, shownKey, reducedMotion]);

  return (
    <div
      data-ocid="living.viewport"
      className="living-viewport mx-auto w-full max-w-2xl px-2"
    >
      <div
        className={`transition-opacity duration-200 ease-out ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      >
        {hasContent ? (
          <ResearchRetryContext.Provider value={onRetryResearch}>
            {withNation(shownContent, nation)}
          </ResearchRetryContext.Provider>
        ) : (
          <p
            data-ocid="living.viewport.resting"
            className="mx-auto max-w-sm py-10 text-center text-sm leading-relaxed text-[oklch(var(--living-muted))]"
          >
            {restingMessage}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Pass the active Nation to a single element child that does not already set
 * its own `nation` prop. Anything else is returned unchanged, so a host that
 * wires the Nation itself is never overridden. When no Nation is supplied the
 * child is left untouched, so it can resolve its own writable Nation.
 */
function withNation(content: ReactNode, nation: NationId | null | undefined) {
  if (nation === undefined) return content;
  const only = Children.count(content) === 1 ? Children.only(content) : null;
  if (!isValidElement(only)) return content;
  const element = only as ReactElement<{ nation?: NationId | null }>;
  if (element.props.nation !== undefined) return content;
  return cloneElement(element, { nation });
}

/* ------------------------------------------------------------------ */
/* The one active structured visual                                    */
/* ------------------------------------------------------------------ */

const SERIES = [1, 2, 3, 4, 5, 6].map((n) => `oklch(var(--sov-chart-${n}))`);

/**
 * The persistent contextual panel for `controller.activeVisual`. A result with
 * the same visualId updates this panel in place; a different visualId replaces
 * it. Tables, documents and forms are editable drafts: every manual edit is
 * passed to `onChange` (the controller's `setActiveVisual`) with a bumped
 * revision, so Kin continues from what the person changed. Editing a draft
 * never submits anything.
 */
export function StructuredVisualView({
  visual,
  onChange,
  onDismiss,
  onRetryResearch,
}: {
  visual: StructuredVisual;
  onChange: (next: StructuredVisual) => void;
  onDismiss: () => void;
  /** Retries a research topic from a research result with no cards. */
  onRetryResearch?: (topic: string) => void;
}) {
  const content = visual.content;
  const title = cleanPlainText(visualTitle(content)) || visualTitle(content);
  const conceptLookup = useConceptLookup();
  const uploadedImage =
    content.__kind__ === "image" &&
    storedImageSource(content.image, conceptLookup).uploaded;
  const sourced =
    content.__kind__ === "researchCards" ||
    visual.provenance === VisualProvenance.sourced;
  const update = (next: VisualContent) =>
    onChange({ ...visual, content: next, revision: visual.revision + 1n });

  return (
    <section
      className="sov-panel w-full"
      aria-label={title}
      data-ocid="living.active_visual.panel"
      data-visual-id={visual.visualId}
    >
      <div className="sov-panel-bar">
        <h2 className="min-w-0 flex-1 truncate font-display text-base text-[oklch(var(--living-foreground))]">
          {title}
        </h2>
        {sourced ? (
          <SourcedBadge />
        ) : uploadedImage ? (
          <UploadedProvenanceBadge />
        ) : (
          <ProvenanceBadge kind={visualProvenance(visual)} />
        )}
        <button
          type="button"
          aria-label={`Close ${title}`}
          onClick={onDismiss}
          data-ocid="living.active_visual.close_button"
          className="living-focus flex size-11 items-center justify-center rounded-lg text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="p-3">
        {content.__kind__ === "chart" ? (
          <ChartBody chart={content.chart} />
        ) : content.__kind__ === "map" ? (
          <MapView map={content.map} bare />
        ) : content.__kind__ === "table" ? (
          <TableBody
            table={content.table}
            onChange={(table) => update({ __kind__: "table", table })}
          />
        ) : content.__kind__ === "document" ? (
          <div>
            <label className="block">
              <span className="sr-only">{title} text</span>
              <textarea
                value={content.document.body}
                onChange={(event) =>
                  update({
                    __kind__: "document",
                    document: { ...content.document, body: event.target.value },
                  })
                }
                rows={10}
                data-ocid="living.active_visual.editor"
                className="sov-field resize-y text-sm leading-relaxed"
              />
            </label>
            <DocumentSources body={content.document.body} />
          </div>
        ) : content.__kind__ === "form" ? (
          <FormBody
            form={content.form}
            onChange={(form) => update({ __kind__: "form", form })}
          />
        ) : content.__kind__ === "researchCards" ? (
          <ResearchCards
            research={content.researchCards}
            onRetry={onRetryResearch}
          />
        ) : content.__kind__ === "image" ? (
          <StoredImageBody image={content.image} />
        ) : (
          <DiagramBody diagram={content.diagram} />
        )}
      </div>
    </section>
  );
}

function visualTitle(content: VisualContent): string {
  switch (content.__kind__) {
    case "chart":
      return content.chart.title || "Chart";
    case "map":
      return content.map.title || "Map";
    case "table":
      return content.table.title || "Table";
    case "document":
      return content.document.title || "Document";
    case "form":
      return content.form.title || "Form";
    case "diagram":
      return content.diagram.title || "Diagram";
    case "researchCards":
      return (
        content.researchCards.title || content.researchCards.topic || "Research"
      );
    case "image":
      return content.image.title || "Image";
  }
}

/* ------------------------------------------------------------------ */
/* Markdown source links: [title](https://…)                           */
/* ------------------------------------------------------------------ */

const MARKDOWN_LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

interface SourceLink {
  title: string;
  url: string;
}

/** Every http(s) markdown link in a text, de-duplicated by URL, in order. */
export function markdownLinks(text: string): SourceLink[] {
  const seen = new Set<string>();
  const links: SourceLink[] = [];
  for (const match of text.matchAll(MARKDOWN_LINK)) {
    const url = match[2];
    if (seen.has(url)) continue;
    seen.add(url);
    links.push({ title: match[1].trim() || url, url });
  }
  return links;
}

const linkClass =
  "living-focus break-words font-medium text-[oklch(var(--living-cyan))] underline decoration-[oklch(var(--living-cyan)/0.4)] underline-offset-4 hover:decoration-current";

const INLINE_LINK =
  /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()[\]"'`]+)/g;

/** One line of cleaned text with its http(s) links rendered as anchors. */
function InlineLinks({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE_LINK)) {
    const start = match.index ?? 0;
    const href = safeHttpUrl(match[2] ?? match[3] ?? "");
    if (!href) continue;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(
      <a
        key={`link-${start}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${linkClass} [overflow-wrap:anywhere]`}
      >
        {match[1] ?? (hostOf(href) || href)}
      </a>,
    );
    last = start + match[0].length;
  }
  if (parts.length === 0) return <>{text}</>;
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

type MessageBlock =
  | { kind: "paragraph"; lines: string[] }
  | { kind: "list"; ordered: boolean; items: string[] };

const LIST_ITEM = /^(?:•|(\d{1,3})\.)\s+(.*)$/;

/** Cleaned message text split into paragraphs and simple lists. */
function messageBlocks(text: string): MessageBlock[] {
  const blocks: MessageBlock[] = [];
  for (const chunk of cleanMessageText(text).split(/\n{2,}/)) {
    let current: MessageBlock | null = null;
    for (const line of chunk.split("\n")) {
      if (!line.trim()) continue;
      const item = line.match(LIST_ITEM);
      if (item) {
        const ordered = item[1] !== undefined;
        if (current?.kind !== "list" || current.ordered !== ordered) {
          current = { kind: "list", ordered, items: [] };
          blocks.push(current);
        }
        current.items.push(item[2]);
      } else {
        if (current?.kind !== "paragraph") {
          current = { kind: "paragraph", lines: [] };
          blocks.push(current);
        }
        current.lines.push(line);
      }
    }
  }
  return blocks;
}

/** Keys unique within a list even when values repeat, without array indexes. */
function keysFor(values: string[]): string[] {
  const seen = new Map<string, number>();
  return values.map((value) => {
    const count = (seen.get(value) ?? 0) + 1;
    seen.set(value, count);
    return `${value.slice(0, 48)}#${count}`;
  });
}

/**
 * A user or Kin message rendered natively: the text is cleaned of raw
 * Markdown, entities, escapes and payloads, then shown as paragraphs and
 * simple lists with http(s) links as anchors. It renders only phrasing
 * content, so it is safe inside a caption paragraph.
 */
export function LinkifiedText({ text }: { text: string }) {
  const blocks = messageBlocks(text);
  if (blocks.length === 0) return null;
  const blockKeys = keysFor(
    blocks.map((b) => (b.kind === "list" ? b.items : b.lines).join(" ")),
  );
  return (
    <span className="flex min-w-0 flex-col gap-2 whitespace-normal">
      {blocks.map((block, b) => {
        if (block.kind === "paragraph") {
          const lineKeys = keysFor(block.lines);
          return (
            <span key={blockKeys[b]} className="block min-w-0 break-words">
              {block.lines.map((line, i) => (
                <span key={lineKeys[i]} className="block">
                  <InlineLinks text={line} />
                </span>
              ))}
            </span>
          );
        }
        const itemKeys = keysFor(block.items);
        return (
          <span key={blockKeys[b]} className="flex min-w-0 flex-col gap-1">
            {block.items.map((item, i) => (
              <span key={itemKeys[i]} className="flex min-w-0 gap-2">
                <span
                  aria-hidden="true"
                  className="shrink-0 tabular-nums text-[oklch(var(--living-muted))]"
                >
                  {block.ordered ? `${i + 1}.` : "•"}
                </span>
                <span className="min-w-0 flex-1 break-words">
                  <InlineLinks text={item} />
                </span>
              </span>
            ))}
          </span>
        );
      })}
    </span>
  );
}

/** The clickable source list beneath a document (e.g. a research answer). */
function DocumentSources({ body }: { body: string }) {
  const links = markdownLinks(body);
  if (links.length === 0) return null;
  return (
    <nav
      aria-label="Sources"
      className="mt-3"
      data-ocid="living.active_visual.sources"
    >
      <p className="font-mono text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-[oklch(var(--living-muted))]">
        Sources
      </p>
      <ol className="mt-1.5 flex flex-col gap-1">
        {links.map((link, index) => (
          <li key={link.url} className="min-w-0 text-sm">
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              data-ocid={`living.active_visual.source_link.${index + 1}`}
              className={`${linkClass} inline-flex min-h-[44px] max-w-full items-center [overflow-wrap:anywhere]`}
            >
              {cleanPlainText(link.title) || hostOf(link.url)}
            </a>
            <span className="ml-1.5 break-all text-xs text-[oklch(var(--living-muted))]">
              {hostOf(link.url)}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function EmptyData() {
  return (
    <p
      data-ocid="living.active_visual.empty_state"
      className="py-6 text-center text-sm text-[oklch(var(--living-muted))]"
    >
      There is no data to show.
    </p>
  );
}

function ChartBody({ chart }: { chart: ChartVisual }) {
  const series = chart.series;
  // Rows key each series by position: recharts reads a string dataKey as a
  // path, so labels with dots (or repeated labels) would otherwise drop data.
  const data = useMemo(() => {
    const byX = new Map<string, Record<string, string | number>>();
    series.forEach((s, si) => {
      for (const point of s.points) {
        const row = byX.get(point.x) ?? { x: point.x };
        row[`s${si}`] = point.y;
        byX.set(point.x, row);
      }
    });
    return Array.from(byX.values());
  }, [series]);
  const compact = new Intl.NumberFormat(undefined, { notation: "compact" });

  if (data.length === 0) return <EmptyData />;

  const axes = (
    <>
      <CartesianGrid
        stroke="oklch(var(--living-border) / 0.5)"
        vertical={false}
      />
      <XAxis
        dataKey="x"
        tick={{ fontSize: 11 }}
        stroke="oklch(var(--living-muted))"
      />
      <YAxis
        tick={{ fontSize: 11 }}
        stroke="oklch(var(--living-muted))"
        width={40}
        tickFormatter={(value: number) => compact.format(value)}
      />
      <Tooltip />
      {series.length > 1 ? <Legend wrapperStyle={{ fontSize: 11 }} /> : null}
    </>
  );

  return (
    <div className="h-64 w-full" data-ocid="living.active_visual.chart_point">
      <ResponsiveContainer width="100%" height="100%">
        {chart.chartType === ChartType.pie ? (
          <PieChart>
            <Tooltip />
            <Pie
              data={series[0]?.points ?? []}
              dataKey="y"
              nameKey="x"
              outerRadius="80%"
            >
              {(series[0]?.points ?? []).map((point, index) => (
                <Cell key={point.x} fill={SERIES[index % SERIES.length]} />
              ))}
            </Pie>
          </PieChart>
        ) : chart.chartType === ChartType.line ||
          chart.chartType === ChartType.scatter ? (
          <LineChart data={data}>
            {axes}
            {series.map((s, index) => (
              <Line
                key={s.seriesLabel}
                dataKey={`s${index}`}
                name={s.seriesLabel}
                stroke={SERIES[index % SERIES.length]}
                strokeWidth={chart.chartType === ChartType.scatter ? 0 : 2}
                dot={chart.chartType === ChartType.scatter}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        ) : chart.chartType === ChartType.area ? (
          <AreaChart data={data}>
            {axes}
            {series.map((s, index) => (
              <Area
                key={s.seriesLabel}
                dataKey={`s${index}`}
                name={s.seriesLabel}
                stroke={SERIES[index % SERIES.length]}
                fill={SERIES[index % SERIES.length]}
                fillOpacity={0.2}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        ) : (
          <BarChart data={data}>
            {axes}
            {series.map((s, index) => (
              <Bar
                key={s.seriesLabel}
                dataKey={`s${index}`}
                name={s.seriesLabel}
                fill={SERIES[index % SERIES.length]}
                radius={[3, 3, 0, 0]}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function TableBody({
  table,
  onChange,
}: {
  table: TableVisual;
  onChange: (next: TableVisual) => void;
}) {
  const rowIds = Array.from({ length: table.rows.length }, (_, i) => `r${i}`);
  const colIds = Array.from(
    { length: table.headers.length },
    (_, i) => `c${i}`,
  );
  if (table.rows.length === 0) return <EmptyData />;

  function setCell(r: number, c: number, value: string) {
    const rows = table.rows.map((row, ri) =>
      ri === r ? row.map((cell, ci) => (ci === c ? value : cell)) : row,
    );
    onChange({ ...table, rows });
  }

  return (
    <div className="overflow-x-auto">
      <table
        className="sov-table w-full text-sm"
        data-ocid="living.active_visual.table"
      >
        <thead className="sticky top-0">
          <tr>
            {colIds.map((id, c) => (
              <th
                key={id}
                scope="col"
                className="px-2 py-2 text-left font-mono text-[0.62rem] uppercase tracking-[0.12em]"
              >
                {cleanPlainText(table.headers[c] ?? "")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rowIds.map((rowId, r) => (
            <tr key={rowId}>
              {colIds.map((colId, c) => {
                const cell = table.rows[r]?.[c] ?? "";
                const numeric = /^[-$€£]?[\d.,]+[kKmM%]?$/.test(cell.trim());
                return (
                  <td key={colId} className="p-0.5">
                    <input
                      aria-label={`${table.headers[c] ?? "Cell"} row ${r + 1}`}
                      value={cell}
                      onChange={(event) => setCell(r, c, event.target.value)}
                      className={`living-focus w-full min-w-[5rem] rounded-md bg-transparent px-2 py-2 text-[oklch(var(--living-foreground))] ${
                        numeric ? "text-right font-mono" : ""
                      }`}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FormBody({
  form,
  onChange,
}: {
  form: FormVisual;
  onChange: (next: FormVisual) => void;
}) {
  function setValue(name: string, value: string) {
    onChange({
      ...form,
      fields: form.fields.map((f) => (f.name === name ? { ...f, value } : f)),
    });
  }
  if (form.fields.length === 0) return <EmptyData />;

  return (
    <div className="space-y-3" data-ocid="living.active_visual.form">
      {form.fields.map((field) => {
        const id = `visual-field-${field.name}`;
        const type = field.fieldType;
        return (
          <div key={field.name} className="space-y-1">
            <label
              htmlFor={id}
              className="text-xs font-medium text-[oklch(var(--living-muted))]"
            >
              {cleanPlainText(field.fieldLabel) || field.name}
              {field.required ? " *" : ""}
            </label>
            {type.__kind__ === "longText" ? (
              <textarea
                id={id}
                value={field.value}
                rows={3}
                onChange={(e) => setValue(field.name, e.target.value)}
                className="sov-field text-sm"
              />
            ) : type.__kind__ === "select" ? (
              <select
                id={id}
                value={field.value}
                onChange={(e) => setValue(field.name, e.target.value)}
                className="sov-field text-sm"
              >
                <option value="">Choose…</option>
                {type.select.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : type.__kind__ === "checkbox" ? (
              <input
                id={id}
                type="checkbox"
                checked={field.value === "true"}
                onChange={(e) =>
                  setValue(field.name, e.target.checked ? "true" : "false")
                }
                className="size-5"
              />
            ) : (
              <input
                id={id}
                type={
                  type.__kind__ === "dateTime"
                    ? "datetime-local"
                    : type.__kind__
                }
                value={field.value}
                onChange={(e) => setValue(field.name, e.target.value)}
                className="sov-field text-sm"
              />
            )}
          </div>
        );
      })}
      <p className="text-xs text-[oklch(var(--living-muted))]">
        This is a draft. Nothing is submitted until you approve it.
      </p>
    </div>
  );
}

function DiagramBody({ diagram }: { diagram: DiagramVisual }) {
  if (diagram.nodes.length === 0) return <EmptyData />;
  const labels = new Map(
    diagram.nodes.map((n) => [n.nodeId, cleanPlainText(n.nodeLabel)]),
  );
  return (
    <div className="space-y-2">
      <ol className="flex flex-wrap gap-1.5">
        {diagram.nodes.map((node) => (
          <li
            key={node.nodeId}
            className="rounded-lg border border-[oklch(var(--living-border))] px-2.5 py-1.5 text-xs font-medium text-[oklch(var(--living-foreground))]"
          >
            {labels.get(node.nodeId) || node.nodeId}
          </li>
        ))}
      </ol>
      <ul className="space-y-1">
        {diagram.edges.map((edge) => (
          <li
            key={`${edge.fromNode}-${edge.toNode}-${edge.edgeLabel ?? ""}`}
            className="font-mono text-[0.68rem] text-[oklch(var(--living-muted))]"
          >
            {labels.get(edge.fromNode) ?? edge.fromNode} →{" "}
            {labels.get(edge.toNode) ?? edge.toNode}
            {edge.edgeLabel ? ` (${cleanPlainText(edge.edgeLabel)})` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Whether the member prefers reduced motion on this device. */
function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
