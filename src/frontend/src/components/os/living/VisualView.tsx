import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  ImageOff,
  Loader2,
  XCircle,
} from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";

import {
  type ActionOutcome,
  type ChartSeries,
  ChartType,
  type DiagramVisual,
  type DocumentVisual,
  type FormField,
  type FormVisual,
  type ImageVisual as ImageVisualData,
  type MapRegion,
  type MapVisual,
  type NationId,
  RegionEmphasis,
  type SaveFolderResult,
  type SaveVisualResult,
  type StructuredVisual,
  type TableVisual,
  type VisualContent,
  type VisualDescriptor,
  VisualProvenance,
  createActor,
} from "@/backend";
import {
  ImageOriginMark,
  UploadedProvenanceBadge,
  storedImageSource,
  useConceptLookup,
  useStoredImageSource,
} from "@/components/os/concepts/conceptImage";
import Chart from "@/components/os/living/Chart";
import FluidFrame from "@/components/os/living/FluidFrame";
import ResearchCards, {
  SourcedBadge,
} from "@/components/os/living/ResearchCards";
import ProvenanceBadge from "@/components/os/living/ambient/ProvenanceBadge";
import MapView from "@/components/os/living/components/MapView";
import { humanizeKey, safeHttpUrl } from "@/components/os/living/payload";
import { useSaveVisualToFiles } from "@/hooks/useEngine";
import { useSaveConversationalDocument } from "@/hooks/useIntelligence";
import { cleanMessageText, cleanPlainText } from "@/lib/cleanText";

/**
 * Renders one trusted visual generically from its data — a chart, table, form,
 * map, diagram or document (`StructuredVisual`), or a legacy `VisualDescriptor`
 * whose JSON is normalized into the same shapes (plus images). It never
 * executes anything or injects HTML. A new revision of the same `visualId`
 * re-renders in place; form drafts resync only when the revision changes.
 *
 * Visuals save into the Files application under Conversational Files when a
 * Nation is supplied; document visuals save through the conversational
 * document path. Failures are reported verbatim and never shown as success.
 */

type Json = Record<string, unknown>;

function asObj(value: unknown): Json | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Json)
    : null;
}
function asArr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
function str(value: unknown): string {
  return typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
    ? String(value)
    : "";
}
function num(value: unknown): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value.replace(/[^0-9.eE+-]/g, ""))
        : Number.NaN;
  return Number.isFinite(n) ? n : null;
}
function pick(source: Json, keys: string[]): unknown {
  for (const key of keys) if (source[key] !== undefined) return source[key];
  return undefined;
}

/** Keys unique within a list even when values repeat, without array indexes. */
function stableKeys(values: string[]): string[] {
  const seen = new Map<string, number>();
  return values.map((value) => {
    const count = (seen.get(value) ?? 0) + 1;
    seen.set(value, count);
    return `${value}#${count}`;
  });
}

function seriesFrom(source: Json): ChartSeries[] {
  const toPoints = (raw: unknown[]) =>
    raw
      .map((p) => {
        const o = asObj(p);
        if (o)
          return {
            x: str(pick(o, ["x", "label", "name", "key"])),
            y: num(pick(o, ["y", "value", "count"])),
          };
        const pair = asArr(p);
        return { x: str(pair[0]), y: num(pair[1]) };
      })
      .filter((p): p is { x: string; y: number } => p.y !== null);
  const rawSeries = asArr(source.series);
  if (rawSeries.length > 0) {
    return rawSeries.map((s, i) => {
      const o = asObj(s) ?? {};
      return {
        seriesLabel:
          str(pick(o, ["seriesLabel", "label", "name"])) || `Series ${i + 1}`,
        points: toPoints(asArr(pick(o, ["points", "data", "values"]))),
      };
    });
  }
  const rawPoints = asArr(pick(source, ["points", "data", "values"]));
  if (rawPoints.length > 0)
    return [{ seriesLabel: "Value", points: toPoints(rawPoints) }];
  const flat = Object.entries(source)
    .map(([key, value]) => ({
      x: humanizeKey(key),
      y: typeof value === "number" ? value : num(value),
    }))
    .filter((p): p is { x: string; y: number } => p.y !== null);
  return [{ seriesLabel: "Value", points: flat }];
}

function regionsFrom(source: Json): MapRegion[] {
  const raw = [
    ...asArr(source.regions),
    ...asArr(source.highlight),
    ...[source.region, source.highlight].filter((v) => typeof v === "string"),
  ];
  return raw.flatMap((r): MapRegion[] => {
    const o = asObj(r);
    if (o) {
      const name = str(pick(o, ["name", "region", "label"]));
      if (!name) return [];
      const code = str(o.code);
      return [
        {
          name,
          code: code || undefined,
          emphasis:
            str(o.emphasis) === "secondary"
              ? RegionEmphasis.secondary
              : RegionEmphasis.primary,
        },
      ];
    }
    return str(r)
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean)
      .map((name) => ({ name, emphasis: RegionEmphasis.primary }));
  });
}

/** Normalize a legacy descriptor's JSON into a structured content value. */
function fromDescriptor(descriptor: VisualDescriptor): VisualContent | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(descriptor.dataJson);
  } catch {
    parsed = {};
  }
  const source = asObj(parsed) ?? { rows: asArr(parsed) };
  const title = descriptor.title || str(source.title);
  switch (descriptor.kind) {
    case "chart": {
      const type = str(pick(source, ["chartType", "type"]));
      const chartType = (Object.values(ChartType) as string[]).includes(type)
        ? (type as ChartType)
        : ChartType.bar;
      return {
        __kind__: "chart",
        chart: {
          title,
          chartType,
          series: seriesFrom(source),
          xAxisLabel: str(source.xAxisLabel) || undefined,
          yAxisLabel: str(source.yAxisLabel) || undefined,
        },
      };
    }
    case "table": {
      const rawRows = asArr(source.rows);
      let headers = asArr(pick(source, ["headers", "columns"])).map(str);
      const firstObj = asObj(rawRows[0]);
      if (headers.length === 0 && firstObj) headers = Object.keys(firstObj);
      let rows = rawRows.map((row) => {
        const o = asObj(row);
        return o ? headers.map((h) => str(o[h])) : asArr(row).map(str);
      });
      if (headers.length === 0 && rows.length > 0) [headers, ...rows] = rows;
      return { __kind__: "table", table: { title, headers, rows } };
    }
    case "map": {
      const points = [...asArr(source.points), source].flatMap((p) => {
        const o = asObj(p);
        const lat = o ? num(pick(o, ["lat", "latitude"])) : null;
        const lng = o ? num(pick(o, ["lng", "lon", "longitude"])) : null;
        if (!o || lat === null || lng === null) return [];
        const detail = str(o.detail);
        return [
          {
            lat,
            lng,
            pointLabel:
              str(pick(o, ["pointLabel", "label", "labelText", "name"])) ||
              "Location",
            detail: detail || undefined,
          },
        ];
      });
      const regions = regionsFrom(source);
      const focusName = str(source.focus) || regions[0]?.name || "";
      const map: MapVisual = {
        title,
        points,
        regions,
        focus: focusName
          ? { __kind__: "region", region: focusName }
          : { __kind__: "fitPoints", fitPoints: null },
      };
      return { __kind__: "map", map };
    }
    case "diagram": {
      const nodes = asArr(source.nodes).map((n) => {
        const o = asObj(n);
        const label = o ? str(pick(o, ["nodeLabel", "label", "name"])) : str(n);
        return {
          nodeId: o ? str(pick(o, ["nodeId", "id"])) || label : label,
          nodeLabel: label,
        };
      });
      const edges = asArr(source.edges).flatMap((e) => {
        const o = asObj(e);
        if (o)
          return [
            {
              fromNode: str(pick(o, ["fromNode", "from", "source"])),
              toNode: str(pick(o, ["toNode", "to", "target"])),
              edgeLabel: str(pick(o, ["edgeLabel", "label"])) || undefined,
            },
          ];
        const [from, to] = str(e).split(/\s*(?:->|→)\s*/);
        return to ? [{ fromNode: from, toNode: to }] : [];
      });
      return { __kind__: "diagram", diagram: { title, nodes, edges } };
    }
    default:
      return null;
  }
}

function contentTitle(content: VisualContent): string {
  switch (content.__kind__) {
    case "chart":
      return content.chart.title;
    case "table":
      return content.table.title;
    case "form":
      return content.form.title;
    case "map":
      return content.map.title;
    case "diagram":
      return content.diagram.title;
    case "document":
      return content.document.title;
    case "researchCards":
      return content.researchCards.title || content.researchCards.topic;
    case "image":
      return content.image.title;
  }
}

function safeFileBase(title: string, kind: string): string {
  return (
    title.replace(/[\\/:*?"<>|]+/g, " ").trim() || humanizeKey(kind) || "Visual"
  );
}

/** JSON bytes for a saved visual; bigints become decimal strings. */
function jsonBytes(payload: unknown): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify(
      payload,
      (_key, value) => (typeof value === "bigint" ? value.toString() : value),
      2,
    ),
  );
}

export default function VisualView({
  descriptor,
  visual,
  nation,
  onChange,
  onSubmit,
  onRetryResearch,
}: {
  /** A legacy descriptor; normalized into the structured shapes. */
  descriptor?: VisualDescriptor;
  /** A structured visual; a new revision of the same visualId renders in place. */
  visual?: StructuredVisual;
  /** The Nation whose Files receive the visual; omit to hide the Files save. */
  nation?: NationId | null;
  /** Called with the updated visual on every manual form edit. */
  onChange?: (next: StructuredVisual) => void;
  /** Called with the edited visual when the member saves a form. */
  onSubmit?: (next: StructuredVisual) => void;
  /** Retries a research topic from a research result with no cards. */
  onRetryResearch?: (topic: string) => void;
}) {
  const content = useMemo(
    () => visual?.content ?? (descriptor ? fromDescriptor(descriptor) : null),
    [visual, descriptor],
  );
  const kind = content?.__kind__ ?? descriptor?.kind ?? "visual";
  const rawTitle = content ? contentTitle(content) : (descriptor?.title ?? "");
  const title = cleanPlainText(rawTitle) || rawTitle;
  const conceptLookup = useConceptLookup();
  const uploadedImage =
    content?.__kind__ === "image" &&
    storedImageSource(content.image, conceptLookup).uploaded;
  const fileBytes = useMemo(
    () =>
      jsonBytes({
        title,
        kind,
        visualId: visual?.visualId,
        revision: visual?.revision,
        data: content ?? descriptor?.dataJson,
      }),
    [
      title,
      kind,
      visual?.visualId,
      visual?.revision,
      content,
      descriptor?.dataJson,
    ],
  );
  const filesSave = useVisualSave(
    `${safeFileBase(title, kind)}.json`,
    fileBytes,
    nation ?? null,
  );
  const docSave = useDocumentSave(
    content?.__kind__ === "document" ? content.document : null,
    nation ?? null,
  );

  const frameSave = (save: VisualSave) => ({
    onSave: save.enabled ? save.save : undefined,
    saveStatus: save.status,
  });

  // Descriptors are conversational illustrations; an editable form is a
  // Draft; a structured visual's own provenance always wins.
  const provenance =
    visual?.provenance ??
    (content?.__kind__ === "researchCards"
      ? VisualProvenance.sourced
      : content?.__kind__ === "image"
        ? content.image.futureConcept
          ? VisualProvenance.futureConcept
          : VisualProvenance.aiGenerated
        : visual && content?.__kind__ === "form"
          ? VisualProvenance.draft
          : VisualProvenance.illustration);

  const body = renderBody();
  if (!body) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-ocid="living.visual">
      <div className="flex justify-end">
        {provenance === VisualProvenance.sourced ? (
          <SourcedBadge />
        ) : uploadedImage ? (
          <UploadedProvenanceBadge />
        ) : (
          <ProvenanceBadge kind={provenance} />
        )}
      </div>
      {body}
    </div>
  );

  function renderBody() {
    if (!content) {
      if (descriptor?.kind === "image")
        return <ImageVisual descriptor={descriptor} save={filesSave} />;
      return null;
    }

    switch (content.__kind__) {
      case "chart":
        return (
          <Chart
            chart={content.chart}
            {...frameSave(filesSave)}
            footer={<SaveStatus save={filesSave} />}
          />
        );
      case "map":
        return (
          <MapView
            map={content.map}
            {...frameSave(filesSave)}
            footer={<SaveStatus save={filesSave} />}
          />
        );
      case "table":
        return (
          <FluidFrame
            title={title || "Table"}
            tone="assembled"
            {...frameSave(filesSave)}
          >
            <TableBody table={content.table} />
            <SaveStatus save={filesSave} />
          </FluidFrame>
        );
      case "diagram":
        return (
          <FluidFrame
            title={title || "Diagram"}
            tone="assembled"
            {...frameSave(filesSave)}
          >
            <DiagramBody diagram={content.diagram} />
            <SaveStatus save={filesSave} />
          </FluidFrame>
        );
      case "document":
        return (
          <FluidFrame
            title={title || "Document"}
            tone="assembled"
            {...frameSave(docSave)}
          >
            <DocumentBody document={content.document} />
            <SaveStatus save={docSave} />
          </FluidFrame>
        );
      case "researchCards":
        return (
          <FluidFrame
            title={title || "Research"}
            tone="assembled"
            {...frameSave(filesSave)}
          >
            <ResearchCards
              research={content.researchCards}
              onRetry={onRetryResearch}
            />
            <SaveStatus save={filesSave} />
          </FluidFrame>
        );
      case "image":
        return (
          <FluidFrame title={title || "Image"} tone="assembled">
            <StoredImageBody image={content.image} />
          </FluidFrame>
        );
      case "form":
        return (
          <FluidFrame
            title={title || "Form"}
            tone="assembled"
            {...frameSave(filesSave)}
          >
            {visual ? (
              <FormBody
                visual={visual}
                form={content.form}
                onChange={onChange}
                onSubmit={onSubmit}
              />
            ) : null}
            <SaveStatus save={filesSave} />
          </FluidFrame>
        );
    }
  }
}

/** The save state and controls a visual exposes to its frame. */
interface VisualSave {
  enabled: boolean;
  save: () => void;
  isPending: boolean;
  status: "idle" | "success" | "error";
  message: string | null;
}

function saveFailureMessage(result: SaveVisualResult): string | null {
  switch (result.__kind__) {
    case "failure":
      return result.failure.message;
    case "needsClarification":
      return result.needsClarification.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    default:
      return null;
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "The visual could not be saved.";
}

/**
 * Ensure the Conversational Files folder (created once, then reused), then
 * write the visual into it.
 */
function useVisualSave(
  fileName: string,
  bytes: Uint8Array,
  nation: NationId | null,
): VisualSave {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  const saveVisual = useSaveVisualToFiles();
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const ensureFolder = useMutation({
    mutationFn: async (target: NationId): Promise<SaveFolderResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.ensureConversationalFilesFolder(target);
    },
  });
  const fail = (text: string) => {
    setStatus("error");
    setMessage(text);
  };

  function save() {
    if (nation === null) return;
    setStatus("idle");
    setMessage(null);
    ensureFolder.mutate(nation, {
      onSuccess: (folderResult) => {
        if (folderResult.__kind__ !== "ok") {
          fail(
            `Could not prepare the Conversational Files folder (${folderResult.err}).`,
          );
          return;
        }
        saveVisual.mutate(
          {
            nation,
            folder: folderResult.ok,
            title: fileName,
            contentType: "application/json",
            content: bytes,
          },
          {
            onSuccess: (result) => {
              const failure = saveFailureMessage(result);
              if (failure || result.__kind__ !== "success") {
                fail(failure ?? "The visual could not be saved.");
                return;
              }
              setStatus("success");
              setMessage(
                result.success.message || "Saved to Conversational Files.",
              );
              void queryClient.invalidateQueries({ queryKey: ["nationFiles"] });
              void queryClient.invalidateQueries({
                queryKey: ["nationFolders"],
              });
              void queryClient.invalidateQueries({
                queryKey: ["sovereign", "files"],
              });
            },
            onError: (error) => fail(errorMessage(error)),
          },
        );
      },
      onError: (error) => fail(errorMessage(error)),
    });
  }

  return {
    enabled: nation !== null && !!actor,
    save,
    isPending: ensureFolder.isPending || saveVisual.isPending,
    status,
    message,
  };
}

function outcomeFailure(outcome: ActionOutcome): string | null {
  switch (outcome.__kind__) {
    case "saved":
      return null;
    case "denied":
      return outcome.denied.reason;
    case "empty":
      return outcome.empty.message;
    case "failed":
      return outcome.failed.reason;
  }
}

/** Save a document visual to Files through the conversational document path. */
function useDocumentSave(
  document: DocumentVisual | null,
  nation: NationId | null,
): VisualSave {
  const { actor } = useActor(createActor);
  const saveDocument = useSaveConversationalDocument();
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  function save() {
    if (!document) return;
    setStatus("idle");
    setMessage(null);
    const docTitle = safeFileBase(document.title, "document");
    saveDocument.mutate(
      {
        title: `${docTitle}.md`,
        body: document.body,
        contentType: "text/markdown",
        content: new TextEncoder().encode(
          `# ${document.title}\n\n${document.body}\n`,
        ),
        nation: nation ?? undefined,
      },
      {
        onSuccess: (outcome) => {
          const failure = outcomeFailure(outcome);
          if (failure !== null || outcome.__kind__ !== "saved") {
            setStatus("error");
            setMessage(failure || "The document could not be saved.");
            return;
          }
          setStatus("success");
          setMessage(outcome.saved.message || "Document saved to Files.");
        },
        onError: (error) => {
          setStatus("error");
          setMessage(errorMessage(error));
        },
      },
    );
  }

  return {
    enabled: !!document && !!actor,
    save,
    isPending: saveDocument.isPending,
    status,
    message,
  };
}

/** The save progress and result shown beneath a visual's body. */
function SaveStatus({ save }: { save: VisualSave }) {
  if (save.isPending) {
    return (
      <p
        data-ocid="living.visual.save_loading"
        aria-live="polite"
        className="mt-2 flex items-center gap-1.5 font-mono text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]"
      >
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        Saving to Files…
      </p>
    );
  }
  if (save.status === "success" && save.message) {
    return (
      <p
        data-ocid="living.visual.save_success"
        aria-live="polite"
        className="mt-2 flex items-start gap-1.5 text-sm leading-relaxed text-[oklch(var(--living-live))]"
      >
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">{save.message}</span>
      </p>
    );
  }
  if (save.status === "error" && save.message) {
    return (
      <p
        data-ocid="living.visual.save_error"
        aria-live="polite"
        className="mt-2 flex items-start gap-1.5 text-sm leading-relaxed text-[oklch(var(--living-gold))]"
      >
        <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">{save.message}</span>
      </p>
    );
  }
  return null;
}

const NUMERIC = /^[-+]?[$€£]?[\d,]*\.?\d+%?$/;

/** Arbitrary headers and rows; the table scrolls within its own frame. */
function TableBody({ table }: { table: TableVisual }) {
  const width = Math.max(
    table.headers.length,
    ...table.rows.map((r) => r.length),
    0,
  );
  const headers = Array.from(
    { length: width },
    (_, i) => cleanPlainText(table.headers[i] ?? "") || `Column ${i + 1}`,
  );
  const numericCols = headers.map((_, c) => {
    const cells = table.rows.map((r) => (r[c] ?? "").trim()).filter(Boolean);
    return cells.length > 0 && cells.every((cell) => NUMERIC.test(cell));
  });
  const rowKeys = stableKeys(table.rows.map((r) => r.join("|")));
  const headKeys = stableKeys(headers);

  if (width === 0 || table.rows.length === 0) {
    return (
      <p
        data-ocid="living.table.empty_state"
        className="text-sm text-[oklch(var(--living-muted))]"
      >
        There is no data to show yet.
      </p>
    );
  }
  return (
    <div data-ocid="living.table" className="sov-table-wrap overflow-x-auto">
      <table className="sov-table">
        <thead>
          <tr>
            {headers.map((header, c) => (
              <th
                key={headKeys[c]}
                scope="col"
                className={`sticky top-0 z-[1] whitespace-nowrap ${numericCols[c] ? "text-right" : ""}`}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => {
            return (
              <tr key={rowKeys[r]} data-ocid={`living.table.row.${r + 1}`}>
                {headers.map((_, c) => (
                  <td
                    key={headKeys[c]}
                    className={
                      numericCols[c]
                        ? "whitespace-nowrap text-right font-mono"
                        : "min-w-[8rem] break-words"
                    }
                  >
                    {row[c] ?? ""}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Nodes with their outgoing connections, readable at phone width. */
function DiagramBody({ diagram }: { diagram: DiagramVisual }) {
  const labels = new Map(
    diagram.nodes.map((n) => [
      n.nodeId,
      cleanPlainText(n.nodeLabel) || n.nodeId,
    ]),
  );
  const nodeKeys = stableKeys(diagram.nodes.map((n) => n.nodeId));
  if (diagram.nodes.length === 0) {
    return (
      <p className="text-sm text-[oklch(var(--living-muted))]">
        There is no diagram to show yet.
      </p>
    );
  }
  return (
    <ol data-ocid="living.diagram.list" className="space-y-2">
      {diagram.nodes.map((node, i) => {
        const outgoing = diagram.edges.filter(
          (e) => e.fromNode === node.nodeId,
        );
        const edgeKeys = stableKeys(
          outgoing.map((e) => `${e.toNode}:${e.edgeLabel ?? ""}`),
        );
        return (
          <li
            key={nodeKeys[i]}
            className="rounded-xl border border-[oklch(var(--living-violet)/0.4)] bg-[oklch(var(--living-violet-soft))] px-3 py-2"
          >
            <p className="break-words text-sm font-medium text-[oklch(var(--living-foreground))]">
              {labels.get(node.nodeId) ?? node.nodeId}
            </p>
            {outgoing.length > 0 ? (
              <ul className="mt-1 space-y-0.5">
                {outgoing.map((edge, j) => (
                  <li
                    key={edgeKeys[j]}
                    className="flex min-w-0 items-center gap-1.5 text-xs text-[oklch(var(--living-muted))]"
                  >
                    <ArrowRight
                      className="size-3 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 break-words">
                      {labels.get(edge.toNode) ?? edge.toNode}
                      {edge.edgeLabel ? (
                        <span className="ml-1 font-mono text-[0.65rem]">
                          ({cleanPlainText(edge.edgeLabel)})
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

const MARKDOWN_LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** Renders markdown [title](url) links as anchors for http(s) only. */
function renderLinkedText(text: string) {
  const parts: Array<string | { key: string; label: string; href: string }> =
    [];
  let last = 0;
  for (const match of text.matchAll(MARKDOWN_LINK)) {
    const start = match.index ?? 0;
    const href = safeHttpUrl(match[2]);
    if (!href) continue;
    if (start > last) parts.push(text.slice(last, start));
    parts.push({ key: `link-${start}`, label: match[1], href });
    last = start + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.map((part, i) =>
    typeof part === "string" ? (
      part
    ) : (
      <a
        key={part.key}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        data-ocid={`living.document.link.${i + 1}`}
        className="inline rounded-sm py-1 font-medium underline decoration-1 underline-offset-2 [overflow-wrap:anywhere] text-[oklch(var(--living-foreground))] transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {part.label}
      </a>
    ),
  );
}

function DocumentBody({ document }: { document: DocumentVisual }) {
  const paragraphs = cleanMessageText(document.body)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const keys = stableKeys(paragraphs.map((p) => p.slice(0, 40)));
  if (paragraphs.length === 0)
    return (
      <p className="text-sm text-[oklch(var(--living-muted))]">
        This document is empty.
      </p>
    );
  return (
    <article
      data-ocid="living.document.editor"
      className="space-y-3 pr-1 text-sm leading-relaxed text-[oklch(var(--living-foreground))]"
    >
      {paragraphs.map((p, i) => (
        <p
          key={keys[i]}
          className="min-w-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
        >
          {renderLinkedText(p)}
        </p>
      ))}
    </article>
  );
}

/** Arbitrary form fields with a local draft that resyncs on a new revision. */
function FormBody({
  visual,
  form,
  onChange,
  onSubmit,
}: {
  visual: StructuredVisual;
  form: FormVisual;
  onChange?: (next: StructuredVisual) => void;
  onSubmit?: (next: StructuredVisual) => void;
}) {
  const revisionKey = `${visual.visualId}:${visual.revision.toString()}`;
  const initial = () =>
    Object.fromEntries(form.fields.map((f) => [f.name, f.value]));
  const [syncedKey, setSyncedKey] = useState(revisionKey);
  const [draft, setDraft] = useState<Record<string, string>>(initial);
  const [submitted, setSubmitted] = useState(false);
  if (syncedKey !== revisionKey) {
    setSyncedKey(revisionKey);
    setDraft(initial());
    setSubmitted(false);
  }

  const withDraft = (values: Record<string, string>): StructuredVisual => ({
    ...visual,
    content: {
      __kind__: "form",
      form: {
        ...form,
        fields: form.fields.map((f) => ({
          ...f,
          value: values[f.name] ?? f.value,
        })),
      },
    },
  });
  const missing = form.fields.filter(
    (f) =>
      f.required &&
      f.fieldType.__kind__ !== "checkbox" &&
      !(draft[f.name] ?? "").trim(),
  );

  function update(name: string, value: string) {
    const next = { ...draft, [name]: value };
    setDraft(next);
    setSubmitted(false);
    onChange?.(withDraft(next));
  }
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (missing.length > 0 || !onSubmit) return;
    onSubmit(withDraft(draft));
    setSubmitted(true);
  }

  return (
    <form
      data-ocid="living.form"
      onSubmit={handleSubmit}
      className="space-y-3"
      noValidate
    >
      {form.fields.map((field) => (
        <FieldInput
          key={field.name}
          field={field}
          value={draft[field.name] ?? ""}
          onValue={(v) => update(field.name, v)}
        />
      ))}
      {onSubmit ? (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            data-ocid="living.form.submit_button"
            disabled={missing.length > 0}
            className="living-focus inline-flex min-h-[44px] items-center rounded-full bg-[oklch(var(--living-cyan))] px-5 text-sm font-semibold text-[oklch(var(--living-surface))] transition-smooth hover:opacity-90 disabled:opacity-50"
          >
            Save changes
          </button>
          {missing.length > 0 ? (
            <p
              data-ocid="living.form.field_error"
              className="text-xs text-[oklch(var(--living-muted))]"
            >
              Still needed:{" "}
              {missing
                .map((f) => f.fieldLabel || humanizeKey(f.name))
                .join(", ")}
            </p>
          ) : submitted ? (
            <p
              data-ocid="living.form.success_state"
              aria-live="polite"
              className="text-xs text-[oklch(var(--living-live))]"
            >
              Changes sent.
            </p>
          ) : null}
        </div>
      ) : onChange ? (
        <p className="text-xs text-[oklch(var(--living-muted))]">
          Edits update this view as you type.
        </p>
      ) : null}
    </form>
  );
}

function FieldInput({
  field,
  value,
  onValue,
}: { field: FormField; value: string; onValue: (value: string) => void }) {
  const id = `sov-field-${field.name}`;
  const label = `${cleanPlainText(field.fieldLabel) || humanizeKey(field.name)}${field.required ? " *" : ""}`;
  const ocid = `living.form.${
    field.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || "field"
  }`;
  const type = field.fieldType;

  if (type.__kind__ === "checkbox") {
    return (
      <label
        htmlFor={id}
        className="flex min-h-[44px] items-center gap-3 text-sm text-[oklch(var(--living-foreground))]"
      >
        <input
          id={id}
          type="checkbox"
          data-ocid={`${ocid}.checkbox`}
          checked={value === "true"}
          onChange={(e) => onValue(e.target.checked ? "true" : "false")}
          className="size-5 accent-[oklch(var(--sov-field-focus))]"
        />
        {label}
      </label>
    );
  }
  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-[oklch(var(--living-muted))]"
      >
        {label}
      </label>
      {type.__kind__ === "longText" ? (
        <textarea
          id={id}
          data-ocid={`${ocid}.textarea`}
          rows={4}
          required={field.required}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          className="sov-field resize-y"
        />
      ) : type.__kind__ === "select" ? (
        <select
          id={id}
          data-ocid={`${ocid}.select`}
          required={field.required}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          className="sov-field"
        >
          <option value="">Choose…</option>
          {type.select.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          data-ocid={`${ocid}.input`}
          type={
            {
              text: "text",
              email: "email",
              number: "number",
              date: "date",
              dateTime: "datetime-local",
            }[type.__kind__]
          }
          inputMode={type.__kind__ === "number" ? "decimal" : undefined}
          required={field.required}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          className="sov-field"
        />
      )}
    </div>
  );
}

function isSafeImageSrc(src: string): boolean {
  return /^(https?:\/\/|data:image\/)/i.test(src);
}

/** A legacy image visual: a trusted image, or a calm fallback when none is safe. */
function ImageVisual({
  descriptor,
  save,
}: { descriptor: VisualDescriptor; save: VisualSave }) {
  const source = useMemo(() => {
    try {
      return asObj(JSON.parse(descriptor.dataJson)) ?? {};
    } catch {
      return {};
    }
  }, [descriptor.dataJson]);
  const src = str(source.src) || str(source.url);
  const alt = str(source.alt) || descriptor.title;
  return (
    <FluidFrame
      title={descriptor.title || "Image"}
      tone="assembled"
      onSave={save.enabled ? save.save : undefined}
      saveStatus={save.status}
    >
      {src && isSafeImageSrc(src) ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="max-h-80 w-full rounded-lg object-contain"
        />
      ) : (
        <p className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]">
          <ImageOff className="size-4 shrink-0" aria-hidden="true" />
          This image could not be shown.
        </p>
      )}
      <SaveStatus save={save} />
    </FluidFrame>
  );
}

/**
 * A stored image visual (a Future Concept or a generated image): the saved
 * image itself (a concept's latest saved image, so uploads appear
 * automatically), its Future Concept chip when applicable and the
 * AI-generated or Administrator-provided marker. An image that is not stored
 * yet says so plainly.
 */
export function StoredImageBody({ image }: { image: ImageVisualData }) {
  const [failed, setFailed] = useState(false);
  const { url, uploaded } = useStoredImageSource(image);
  const src = url ?? "";
  const title = cleanPlainText(image.title) || image.title;
  return (
    <figure className="flex min-w-0 flex-col gap-2" data-ocid="living.image">
      <div className="relative overflow-hidden rounded-lg">
        {src && !failed ? (
          <img
            src={src}
            alt={cleanPlainText(image.altText) || title}
            loading="lazy"
            onError={() => setFailed(true)}
            className="aspect-video w-full object-cover"
          />
        ) : (
          <p
            className="flex min-h-24 items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
            data-ocid="living.image.empty_state"
          >
            <ImageOff className="size-4 shrink-0" aria-hidden="true" />
            {failed
              ? "This image could not be shown."
              : "This image has not been saved yet."}
          </p>
        )}
        <div className="sov-concept-labels absolute left-2 top-2">
          {image.futureConcept ? (
            <span
              className="sov-concept-chip"
              data-ocid="living.image.concept_chip"
            >
              Future Concept
            </span>
          ) : null}
          {src && !failed ? (
            <ImageOriginMark uploaded={uploaded} ocid="living.image.ai_mark" />
          ) : null}
        </div>
      </div>
      {image.caption ? (
        <figcaption className="break-words text-sm text-[oklch(var(--living-foreground))]">
          {cleanMessageText(image.caption)}
        </figcaption>
      ) : null}
      <p className="break-words text-xs text-[oklch(var(--living-muted))]">
        {[
          cleanPlainText(image.attribution),
          uploaded ? "Provided by an administrator" : image.model,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </figure>
  );
}

/** A short human label for a visual kind, for assistive tech. */
export function visualKindLabel(
  kind: VisualDescriptor["kind"] | VisualContent["__kind__"],
): string {
  return humanizeKey(kind);
}
