import { Crosshair, MapPin, Maximize } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";

import { type MapFocus, type MapVisual, RegionEmphasis } from "@/backend";
import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  payloadValue,
} from "@/components/os/living/payload";

/**
 * A trusted map renderer drawn as lightweight inline SVG. It renders any
 * `MapVisual`: arbitrary points, highlighted regions and a focus (center,
 * named region or fit-to-points). Canada ships with simplified bundled outlines
 * of every province and territory so any of them can be highlighted by name or
 * code; points elsewhere fall back to a coarse world view. Nothing is fetched,
 * executed or injected — every shape is a plain React SVG element.
 */

type Ring = Array<[number, number]>; // [lng, lat]

interface Outline {
  code: string;
  name: string;
  aliases: string[];
  rings: Ring[];
}

/** Simplified bundled outlines of Canada's provinces and territories. */
const CANADA: Outline[] = [
  {
    code: "YT",
    name: "Yukon",
    aliases: ["yukonterritory"],
    rings: [
      [
        [-141, 69.6],
        [-141, 60],
        [-124, 60],
        [-126, 61.5],
        [-130, 63.5],
        [-133, 65],
        [-134, 67],
        [-136.5, 68.9],
      ],
    ],
  },
  {
    code: "NT",
    name: "Northwest Territories",
    aliases: ["nwt"],
    rings: [
      [
        [-136.5, 68.9],
        [-134, 67],
        [-133, 65],
        [-130, 63.5],
        [-126, 61.5],
        [-124, 60],
        [-102, 60],
        [-102, 64.2],
        [-110, 65.5],
        [-120.7, 68],
        [-120.7, 69.5],
        [-128, 70.2],
        [-133, 69.5],
      ],
      [
        [-125, 72],
        [-120, 74.3],
        [-115, 73.5],
        [-118, 71.5],
        [-123, 71],
      ],
    ],
  },
  {
    code: "NU",
    name: "Nunavut",
    aliases: [],
    rings: [
      [
        [-120.7, 68],
        [-110, 65.5],
        [-102, 64.2],
        [-102, 60],
        [-94.8, 60],
        [-94, 61.5],
        [-90.5, 63.5],
        [-88, 64.5],
        [-86, 66.5],
        [-82, 67.5],
        [-85, 69.5],
        [-90, 68.5],
        [-95, 68.5],
        [-98, 68],
        [-105, 68.5],
        [-115, 67.8],
        [-120.7, 69.5],
      ],
      [
        [-90, 72],
        [-80, 73.5],
        [-72, 71.5],
        [-66, 68],
        [-62, 66.5],
        [-65, 63],
        [-70, 62.5],
        [-77, 64.5],
        [-74, 66.5],
        [-80, 69.5],
        [-88, 70],
      ],
      [
        [-118, 71],
        [-110, 73],
        [-102, 72.8],
        [-102, 69.5],
        [-110, 68.5],
        [-117, 69.5],
      ],
      [
        [-90, 77],
        [-80, 76.5],
        [-75, 78.5],
        [-62, 82],
        [-70, 83],
        [-90, 81],
        [-95, 79],
      ],
      [
        [-92, 75],
        [-80, 74.5],
        [-82, 76.5],
        [-92, 76.5],
      ],
      [
        [-86, 64],
        [-80.5, 63.8],
        [-83, 62.5],
        [-87, 63],
      ],
    ],
  },
  {
    code: "BC",
    name: "British Columbia",
    aliases: ["bc"],
    rings: [
      [
        [-139, 60],
        [-120, 60],
        [-120, 53.8],
        [-114.07, 49],
        [-123.1, 49],
        [-123.3, 48.3],
        [-125, 48.5],
        [-127.5, 50.5],
        [-128, 51.5],
        [-130, 53],
        [-131.5, 54.2],
        [-130, 55],
        [-131, 56],
        [-133.4, 58.4],
        [-135, 59.6],
        [-137.5, 59],
      ],
      [
        [-132, 54],
        [-131, 53],
        [-132.5, 52.5],
        [-133, 53.8],
      ],
    ],
  },
  {
    code: "AB",
    name: "Alberta",
    aliases: [],
    rings: [
      [
        [-120, 60],
        [-110, 60],
        [-110, 49],
        [-114.07, 49],
        [-120, 53.8],
      ],
    ],
  },
  {
    code: "SK",
    name: "Saskatchewan",
    aliases: [],
    rings: [
      [
        [-110, 60],
        [-102, 60],
        [-102, 49],
        [-110, 49],
      ],
    ],
  },
  {
    code: "MB",
    name: "Manitoba",
    aliases: [],
    rings: [
      [
        [-102, 60],
        [-94.8, 60],
        [-93, 58.8],
        [-92.5, 57],
        [-89, 56.8],
        [-89, 53],
        [-95.15, 52.8],
        [-95.15, 49],
        [-102, 49],
      ],
    ],
  },
  {
    code: "ON",
    name: "Ontario",
    aliases: [],
    rings: [
      [
        [-95.15, 52.8],
        [-89, 53],
        [-89, 56.8],
        [-86, 55.8],
        [-82.3, 55.1],
        [-82, 53],
        [-79.5, 51.5],
        [-79.5, 47.5],
        [-74.5, 45.5],
        [-74.3, 45],
        [-76.5, 44.2],
        [-79, 43.5],
        [-79.2, 43.2],
        [-83, 42],
        [-82.5, 43],
        [-82, 45.5],
        [-84, 46.5],
        [-88.5, 48.3],
        [-90, 48.1],
        [-95.15, 49],
      ],
    ],
  },
  {
    code: "QC",
    name: "Quebec",
    aliases: ["québec"],
    rings: [
      [
        [-79.5, 51.5],
        [-78.5, 55],
        [-77, 58],
        [-78, 60],
        [-77.5, 62.5],
        [-73, 62],
        [-69.5, 61],
        [-64.5, 60.3],
        [-67, 58.4],
        [-67.5, 55],
        [-64, 54.5],
        [-63, 52],
        [-57.1, 51.4],
        [-60, 50.2],
        [-66.5, 50.2],
        [-68, 49],
        [-64.5, 49],
        [-64.2, 48.5],
        [-66, 48],
        [-67.8, 47.8],
        [-69.05, 47.3],
        [-70.5, 45.5],
        [-71.5, 45],
        [-74.3, 45],
        [-74.5, 45.5],
        [-79.5, 47.5],
      ],
    ],
  },
  {
    code: "NL",
    name: "Newfoundland and Labrador",
    aliases: ["newfoundland", "labrador", "nf", "nfld"],
    rings: [
      [
        [-64.5, 60.3],
        [-61, 57],
        [-57.5, 54.5],
        [-55.7, 52.1],
        [-57.1, 51.4],
        [-63, 52],
        [-64, 54.5],
        [-67.5, 55],
        [-67, 58.4],
      ],
      [
        [-59.3, 47.6],
        [-55.5, 51.6],
        [-53.5, 49.5],
        [-52.6, 47.5],
        [-53.5, 46.7],
        [-55.9, 47.1],
      ],
    ],
  },
  {
    code: "NB",
    name: "New Brunswick",
    aliases: [],
    rings: [
      [
        [-69.05, 47.3],
        [-67.8, 47.8],
        [-66, 48],
        [-64.5, 47.8],
        [-64.8, 46.5],
        [-63.8, 46.1],
        [-64.4, 45.8],
        [-66, 45.2],
        [-67.1, 45.1],
        [-67.8, 45.7],
        [-67.8, 47.1],
      ],
    ],
  },
  {
    code: "NS",
    name: "Nova Scotia",
    aliases: [],
    rings: [
      [
        [-64.4, 45.8],
        [-63.5, 45.8],
        [-61.5, 45.6],
        [-60, 46.2],
        [-60.5, 47],
        [-61.4, 46.3],
        [-61, 45.3],
        [-63.5, 44.6],
        [-65.8, 43.6],
        [-66.2, 44.4],
        [-64.4, 45.2],
      ],
    ],
  },
  {
    code: "PE",
    name: "Prince Edward Island",
    aliases: ["pei"],
    rings: [
      [
        [-64.4, 46.6],
        [-63.8, 46.4],
        [-62, 46.45],
        [-62.5, 46],
        [-63.5, 46.2],
        [-64.1, 46.4],
      ],
    ],
  },
];

/** Coarse continental outlines for the world fallback view. */
const WORLD: Outline[] = [
  {
    code: "NA",
    name: "North America",
    aliases: [],
    rings: [
      [
        [-165, 68],
        [-140, 70],
        [-95, 72],
        [-80, 72],
        [-62, 60],
        [-55, 50],
        [-70, 43],
        [-76, 35],
        [-81, 25],
        [-97, 26],
        [-97, 18],
        [-87, 15],
        [-78, 8],
        [-90, 14],
        [-105, 20],
        [-117, 32],
        [-124, 40],
        [-124, 48],
        [-135, 57],
        [-150, 60],
        [-165, 60],
      ],
    ],
  },
  {
    code: "GL",
    name: "Greenland",
    aliases: [],
    rings: [
      [
        [-55, 82],
        [-30, 83],
        [-20, 75],
        [-40, 65],
        [-44, 60],
        [-52, 65],
        [-58, 76],
      ],
    ],
  },
  {
    code: "SA",
    name: "South America",
    aliases: [],
    rings: [
      [
        [-78, 8],
        [-60, 10],
        [-50, 0],
        [-35, -6],
        [-40, -22],
        [-53, -34],
        [-65, -42],
        [-68, -55],
        [-75, -50],
        [-71, -30],
        [-70, -18],
        [-81, -5],
      ],
    ],
  },
  {
    code: "EU",
    name: "Europe and Asia",
    aliases: [],
    rings: [
      [
        [-10, 36],
        [-9, 43],
        [-2, 48],
        [5, 54],
        [10, 58],
        [5, 62],
        [20, 70],
        [40, 68],
        [70, 73],
        [100, 77],
        [140, 72],
        [180, 68],
        [170, 60],
        [155, 58],
        [140, 50],
        [130, 40],
        [122, 30],
        [110, 20],
        [105, 10],
        [100, 3],
        [95, 15],
        [80, 8],
        [72, 20],
        [58, 25],
        [50, 30],
        [35, 30],
        [28, 36],
        [20, 40],
        [10, 44],
        [3, 43],
      ],
    ],
  },
  {
    code: "AF",
    name: "Africa",
    aliases: [],
    rings: [
      [
        [-17, 21],
        [-10, 35],
        [10, 37],
        [32, 31],
        [43, 12],
        [51, 11],
        [40, -5],
        [40, -15],
        [33, -26],
        [20, -35],
        [12, -18],
        [9, 4],
        [-8, 4],
        [-17, 14],
      ],
    ],
  },
  {
    code: "AU",
    name: "Australia",
    aliases: [],
    rings: [
      [
        [114, -22],
        [130, -12],
        [137, -12],
        [142, -10],
        [146, -19],
        [153, -25],
        [150, -37],
        [140, -38],
        [131, -31],
        [115, -34],
      ],
    ],
  },
];

/** Canada's bounding box in degrees: [minLng, minLat, maxLng, maxLat]. */
const CANADA_BOUNDS: Box = [-141, 41.5, -52, 83.5];
const WORLD_BOUNDS: Box = [-180, -58, 180, 84];

type Box = [number, number, number, number];

/** Normalize a region name or code for matching: lowercase ASCII letters. */
function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/^ca[-_.]/, "")
    .replace(/[^a-z]/g, "");
}

/** Find a bundled Canadian outline by name, code or alias. */
function findCanadian(name: string, code?: string): Outline | undefined {
  // "British Columbia, Canada" also matches on its first part.
  const keys = [code, name, name.split(",")[0]]
    .filter((v): v is string => !!v)
    .map(normalize);
  return CANADA.find((outline) =>
    keys.some(
      (key) =>
        key === normalize(outline.code) ||
        key === normalize(outline.name) ||
        outline.aliases.some((alias) => normalize(alias) === key),
    ),
  );
}

function isCanada(name: string): boolean {
  return ["canada", "ca", "can"].includes(normalize(name));
}

function inBox(lng: number, lat: number, box: Box): boolean {
  return lng >= box[0] && lng <= box[2] && lat >= box[1] && lat <= box[3];
}

function ringsBox(rings: Ring[]): Box {
  const box: Box = [180, 90, -180, -90];
  for (const ring of rings) {
    for (const [lng, lat] of ring) {
      box[0] = Math.min(box[0], lng);
      box[1] = Math.min(box[1], lat);
      box[2] = Math.max(box[2], lng);
      box[3] = Math.max(box[3], lat);
    }
  }
  return box;
}

/** Equirectangular projection with a latitude correction for each base map. */
function projector(canada: boolean) {
  const kx = canada ? 5.3 : 2;
  const ky = canada ? 10 : 2;
  return (lng: number, lat: number): [number, number] => [
    (lng + 180) * kx,
    (90 - lat) * ky,
  ];
}

/** Turn a geographic box into a padded 4:3 SVG viewBox. */
function viewBoxFor(
  box: Box,
  project: (lng: number, lat: number) => [number, number],
  minSpan: number,
): string {
  const [x1, y1] = project(box[0], box[3]);
  const [x2, y2] = project(box[2], box[1]);
  let w = Math.max(x2 - x1, minSpan);
  let h = Math.max(y2 - y1, minSpan * 0.75);
  if (w / h > 4 / 3) h = (w * 3) / 4;
  else w = (h * 4) / 3;
  w *= 1.12;
  h *= 1.12;
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  return `${(cx - w / 2).toFixed(1)} ${(cy - h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
}

function ringPath(
  rings: Ring[],
  project: (lng: number, lat: number) => [number, number],
): string {
  return rings
    .map(
      (ring) =>
        `M${ring
          .map(([lng, lat]) =>
            project(lng, lat)
              .map((n) => n.toFixed(1))
              .join(","),
          )
          .join("L")}Z`,
    )
    .join(" ");
}

/** Convert a legacy key/value map payload into a MapVisual. */
function legacyMap(
  payload: FluidPayload,
  exploration?: FluidPayload,
): MapVisual {
  const label =
    payloadValue(payload, "labelText") || payloadValue(payload, "label");
  const lat = Number(payloadValue(payload, "latitude") || Number.NaN);
  const lng = Number(payloadValue(payload, "longitude") || Number.NaN);
  const region =
    (exploration && payloadValue(exploration, "region")) ||
    payloadValue(payload, "region");
  const regionNames = region
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);
  return {
    title: label || "Map",
    focus: regionNames[0]
      ? { __kind__: "region", region: regionNames[0] }
      : { __kind__: "fitPoints", fitPoints: null },
    points:
      Number.isFinite(lat) && Number.isFinite(lng)
        ? [{ lat, lng, pointLabel: label || "Location" }]
        : [],
    regions: regionNames.map((name) => ({
      name,
      emphasis: RegionEmphasis.primary,
    })),
  };
}

export default function MapView({
  map,
  payload,
  exploration,
  onSave,
  saveStatus,
  footer,
  bare = false,
}: {
  /** Render the body only, for a host panel that supplies its own frame. */
  bare?: boolean;
  /** A structured map visual; takes precedence over the legacy payload. */
  map?: MapVisual;
  payload?: FluidPayload;
  exploration?: FluidPayload;
  onSave?: () => void;
  saveStatus?: "idle" | "success" | "error";
  /** Extra content rendered beneath the map body, e.g. save feedback. */
  footer?: ReactNode;
}) {
  const visual = useMemo(
    () => map ?? legacyMap(payload ?? [], exploration),
    [map, payload, exploration],
  );
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  const scene = useMemo(
    () => buildScene(visual.points, visual.regions, visual.focus),
    [visual],
  );
  const viewBox = showAll ? scene.fullViewBox : scene.focusViewBox;
  const vbWidth = Number(viewBox.split(" ")[2]) || 100;
  const marker = vbWidth * 0.014;
  const selectedPoint = selected !== null ? visual.points[selected] : undefined;

  const body = (
    <>
      <div
        data-ocid="living.map.canvas"
        className="sov-map relative aspect-[4/3] w-full border border-[oklch(var(--living-border))]"
      >
        <svg
          viewBox={viewBox}
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 size-full"
          role="img"
          aria-label={scene.summary}
        >
          {scene.shapes.map((shape) => (
            <path
              key={shape.code}
              d={shape.d}
              className="sov-map-region"
              data-highlighted={
                shape.emphasis === "primary" ? "true" : undefined
              }
              style={
                shape.emphasis === "secondary"
                  ? { fill: "oklch(var(--sov-map-highlight-soft))" }
                  : undefined
              }
              vectorEffect="non-scaling-stroke"
            >
              <title>{shape.name}</title>
            </path>
          ))}
          {visual.points.map((point, index) => {
            const [x, y] = scene.project(point.lng, point.lat);
            const active = selected === index;
            return (
              <g key={`${point.pointLabel}:${point.lat}:${point.lng}`}>
                <circle
                  cx={x}
                  cy={y}
                  r={marker * (active ? 1.5 : 1)}
                  fill="oklch(var(--living-gold))"
                  stroke="oklch(var(--sov-map-land))"
                  strokeWidth={marker * 0.35}
                />
                <text
                  x={x + marker * 1.6}
                  y={y + marker * 0.6}
                  className="sov-map-label"
                  style={{ fontSize: `${marker * 2.4}px` }}
                >
                  {point.pointLabel}
                </text>
              </g>
            );
          })}
        </svg>
        <span className="absolute bottom-2 left-2 rounded-md bg-[oklch(var(--living-surface)/0.86)] px-2 py-1 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
          {scene.baseLabel} · simplified outlines
        </span>
        {scene.focusViewBox !== scene.fullViewBox ? (
          <button
            type="button"
            data-ocid="living.map.toggle"
            onClick={() => setShowAll((v) => !v)}
            aria-label={showAll ? "Zoom to focus" : "Show the whole map"}
            className="living-focus absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-full bg-[oklch(var(--living-surface)/0.9)] text-[oklch(var(--living-foreground))] transition-smooth"
          >
            {showAll ? (
              <Crosshair className="size-4" aria-hidden="true" />
            ) : (
              <Maximize className="size-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      {scene.legend.length > 0 ? (
        <ul
          className="mt-3 flex flex-wrap gap-1.5"
          aria-label="Highlighted regions"
        >
          {scene.legend.map((item) => (
            <li
              key={item.key}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                item.emphasis === "primary"
                  ? "border-[oklch(var(--sov-map-highlight))] text-[oklch(var(--living-foreground))]"
                  : "border-[oklch(var(--living-border))] text-[oklch(var(--living-muted))]"
              }`}
            >
              {item.label}
              {item.bundled ? null : (
                <span className="ml-1 opacity-70">(outline not bundled)</span>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {visual.points.length > 0 ? (
        <ul className="mt-3 space-y-1" aria-label="Places on this map">
          {visual.points.map((point, index) => (
            <li key={`${point.pointLabel}:${point.lat}:${point.lng}`}>
              <button
                type="button"
                data-ocid={`living.map.map_marker.${index + 1}`}
                aria-pressed={selected === index}
                onClick={() =>
                  setSelected((cur) => (cur === index ? null : index))
                }
                className="living-focus flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm text-[oklch(var(--living-foreground))] transition-smooth hover:bg-[oklch(var(--sov-map-hover))]"
              >
                <MapPin
                  className="size-4 shrink-0 text-[oklch(var(--living-gold))]"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">
                  {point.pointLabel}
                </span>
                <span className="shrink-0 font-mono text-[0.65rem] text-[oklch(var(--living-muted))]">
                  {point.lat.toFixed(2)}, {point.lng.toFixed(2)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {selectedPoint?.detail ? (
        <p className="mt-1 break-words px-2 text-sm text-[oklch(var(--living-muted))]">
          {selectedPoint.detail}
        </p>
      ) : null}
      {footer}
    </>
  );

  if (bare) return <div className="min-w-0">{body}</div>;
  return (
    <FluidFrame
      title={visual.title || "Map"}
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
      saveStatus={saveStatus}
    >
      {body}
    </FluidFrame>
  );
}

interface Shape {
  code: string;
  name: string;
  d: string;
  emphasis: "primary" | "secondary" | null;
}

/** Choose the base map, match regions to outlines and compute the focus. */
function buildScene(
  points: MapVisual["points"],
  regions: MapVisual["regions"],
  focus: MapFocus,
) {
  const emphasisByCode = new Map<string, "primary" | "secondary">();
  const legend: Array<{
    key: string;
    label: string;
    emphasis: "primary" | "secondary";
    bundled: boolean;
  }> = [];
  let wholeCanada: "primary" | "secondary" | null = null;
  for (const region of regions) {
    const emphasis =
      region.emphasis === RegionEmphasis.secondary ? "secondary" : "primary";
    const outline = findCanadian(region.name, region.code);
    const country =
      !outline &&
      (isCanada(region.name) || (!!region.code && isCanada(region.code)));
    if (outline) {
      if (emphasisByCode.get(outline.code) !== "primary")
        emphasisByCode.set(outline.code, emphasis);
    } else if (country) {
      wholeCanada = emphasis;
    }
    legend.push({
      key: `${region.name}:${region.code ?? ""}`,
      label: region.name,
      emphasis,
      bundled: !!outline || country,
    });
  }

  const focusRegion = focus.__kind__ === "region" ? focus.region : "";
  const focusOutline = focusRegion ? findCanadian(focusRegion) : undefined;
  const pointsInCanada =
    points.length > 0 &&
    points.every((p) => inBox(p.lng, p.lat, CANADA_BOUNDS));
  const centerInCanada =
    focus.__kind__ === "center" &&
    inBox(focus.center.lng, focus.center.lat, CANADA_BOUNDS);
  const canada =
    emphasisByCode.size > 0 ||
    wholeCanada !== null ||
    !!focusOutline ||
    isCanada(focusRegion) ||
    centerInCanada ||
    (points.length > 0 ? pointsInCanada : focus.__kind__ !== "center");

  const project = projector(canada);
  const fullBox = canada ? CANADA_BOUNDS : WORLD_BOUNDS;
  const minSpan = canada ? 40 : 30;
  const fullViewBox = viewBoxFor(fullBox, project, minSpan);

  let focusBox: Box = fullBox;
  if (focusOutline) {
    focusBox = ringsBox(focusOutline.rings);
  } else if (focus.__kind__ === "center") {
    const span = Math.max(
      1,
      360 / 2 ** Math.min(18, Number(focus.center.zoom)),
    );
    focusBox = [
      focus.center.lng - span / 2,
      focus.center.lat - span / 4,
      focus.center.lng + span / 2,
      focus.center.lat + span / 4,
    ];
  } else if (focus.__kind__ === "fitPoints" && points.length > 0) {
    focusBox = [
      Math.min(...points.map((p) => p.lng)),
      Math.min(...points.map((p) => p.lat)),
      Math.max(...points.map((p) => p.lng)),
      Math.max(...points.map((p) => p.lat)),
    ];
  } else if (
    focus.__kind__ === "region" &&
    emphasisByCode.size > 0 &&
    !isCanada(focusRegion)
  ) {
    focusBox = ringsBox(
      CANADA.filter((o) => emphasisByCode.has(o.code)).flatMap((o) => o.rings),
    );
  }
  const focusViewBox =
    focusBox === fullBox ? fullViewBox : viewBoxFor(focusBox, project, minSpan);

  const shapes: Shape[] = (canada ? CANADA : WORLD).map((outline) => ({
    code: outline.code,
    name: outline.name,
    d: ringPath(outline.rings, project),
    // A whole-Canada region is base context once any province is highlighted,
    // so "Canada highlighting British Columbia" lights only British Columbia.
    emphasis: canada
      ? (emphasisByCode.get(outline.code) ??
        (emphasisByCode.size > 0 ? null : wholeCanada))
      : null,
  }));

  const highlighted = shapes.filter((s) => s.emphasis).map((s) => s.name);
  const summary = `${canada ? "Map of Canada" : "World map"}${highlighted.length ? `, highlighting ${highlighted.join(", ")}` : ""}${points.length ? `, with ${points.length} place${points.length === 1 ? "" : "s"}` : ""}`;

  return {
    project,
    shapes,
    legend,
    fullViewBox,
    focusViewBox,
    summary,
    baseLabel: canada ? "Canada" : "World",
  };
}
