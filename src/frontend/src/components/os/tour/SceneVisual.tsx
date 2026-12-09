import { useEffect, useMemo, useState } from "react";

import type { FutureConcept } from "@/backend";
import {
  ImageOriginMark,
  conceptImageUrl,
  isUploadedConcept,
} from "@/components/os/concepts/conceptImage";
import { TOUR_TARGETS, type TourStep } from "@/components/os/tour/tourSteps";
import { reportSceneImageReady } from "@/components/os/tour/useSceneReadiness";
import {
  formatGuardianAmount,
  guardianBudgetTotal,
  guardianImpactOutcomes,
  guardianTreasuryBudget,
} from "@/data/guardianProgramDemo";
import { useFutureConcepts } from "@/hooks/useFutureConcepts";
import { cleanPlainText } from "@/lib/cleanText";

/**
 * SOVEREIGN OS — the cinematic visual behind a Guided Discovery scene.
 *
 * Purpose and Impact show the saved Conservation Future Concept full-bleed,
 * labelled Illustrative; Future shows the saved Future Concepts, generated or
 * administrator-provided (labelled as such). When no image
 * has been generated, a calm image-free gradient with the Illustrative label
 * renders instead — never a broken or made-up image. Every outcome reports
 * image readiness for the exact scene play.
 */

const CALM_GRADIENT =
  "radial-gradient(110% 80% at 25% 15%, oklch(var(--living-cyan) / 0.22), transparent 62%), radial-gradient(90% 80% at 85% 90%, oklch(var(--living-gold) / 0.16), transparent 60%), oklch(var(--living-ground-deep))";

const imageOf = conceptImageUrl;

function titleOf(concept: FutureConcept): string {
  return cleanPlainText(concept.title) || concept.title;
}

function isConservation(concept: FutureConcept): boolean {
  return /conservation/i.test(`${concept.themeKey} ${concept.title}`);
}

function Label({ text }: { text: string }) {
  return <span className="sov-concept-chip">{text}</span>;
}

/** Full-bleed concept image, or the calm gradient when none is saved. */
function ConceptBackdrop({
  url,
  alt,
  uploaded,
  playId,
  reducedMotion,
  children,
}: {
  url: string | null;
  alt: string;
  uploaded: boolean;
  playId: number;
  reducedMotion: boolean;
  children?: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = url !== null && !failed;
  useEffect(() => {
    if (!showImage) reportSceneImageReady(playId);
  }, [showImage, playId]);

  return (
    <div
      aria-hidden={showImage ? undefined : true}
      className="pointer-events-none fixed inset-0 z-[40] overflow-hidden"
      style={{ background: CALM_GRADIENT }}
      data-ocid="os.tour.scene_visual"
    >
      {showImage ? (
        <img
          src={url}
          alt={alt}
          onLoad={() => reportSceneImageReady(playId)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover ${reducedMotion ? "" : "transition-opacity duration-700"}`}
        />
      ) : null}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, oklch(var(--living-ground-deep) / 0.35) 0%, transparent 35%, oklch(var(--living-ground-deep) / 0.7) 100%)",
        }}
      />
      <div
        className="absolute left-4 top-[calc(env(safe-area-inset-top,0px)+4.5rem)] flex flex-col gap-2 md:left-8"
        data-tour-target={TOUR_TARGETS.conceptImage}
      >
        <div className="flex flex-wrap gap-1.5">
          <Label text="Illustrative" />
          {showImage ? <ImageOriginMark uploaded={uploaded} /> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

function FutureConceptsVisual({
  concepts,
  playId,
}: {
  concepts: FutureConcept[];
  playId: number;
}) {
  const withImages = concepts.filter((c) => imageOf(c) !== null).slice(0, 6);
  useEffect(() => {
    if (withImages.length === 0) reportSceneImageReady(playId);
  }, [withImages.length, playId]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[40] overflow-y-auto px-4 pb-64 pt-[calc(env(safe-area-inset-top,0px)+4.5rem)] md:px-8"
      style={{ background: CALM_GRADIENT }}
      data-ocid="os.tour.scene_visual"
    >
      <div
        className="mx-auto flex max-w-5xl flex-col gap-3"
        data-tour-target={TOUR_TARGETS.futureConcepts}
      >
        <div className="flex flex-wrap gap-1.5">
          <Label text="Future Concept" />
          <Label text="Illustrative" />
        </div>
        {withImages.length > 0 ? (
          <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
            {withImages.map((concept, index) => (
              <li
                key={concept.id}
                className="overflow-hidden rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.6)]"
              >
                <img
                  src={imageOf(concept) ?? undefined}
                  alt={`Future Concept: ${titleOf(concept)}`}
                  onLoad={
                    index === 0
                      ? () => reportSceneImageReady(playId)
                      : undefined
                  }
                  onError={
                    index === 0
                      ? () => reportSceneImageReady(playId)
                      : undefined
                  }
                  className="aspect-video w-full object-cover"
                />
                <div className="flex min-w-0 items-center gap-1.5 px-2 py-1.5">
                  <p className="min-w-0 flex-1 truncate text-xs font-medium text-[oklch(var(--living-foreground))] md:text-sm">
                    {titleOf(concept)}
                  </p>
                  {isUploadedConcept(concept) ? (
                    <ImageOriginMark uploaded />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="max-w-md text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            Personal, commercial and institutional futures — shown here as
            images once an administrator saves the Future Concepts.
          </p>
        )}
      </div>
    </div>
  );
}

/** The compact simulated treasury budget shown with the Treasury scene. */
export function TreasuryBudgetSummary() {
  return (
    <div className="flex flex-col gap-1.5" data-ocid="os.tour.budget_summary">
      <p className="text-xs font-semibold uppercase tracking-wide text-[oklch(var(--living-muted))]">
        Simulated budget · {formatGuardianAmount(guardianBudgetTotal)}
      </p>
      <ul className="flex flex-col gap-1">
        {guardianTreasuryBudget.map((line) => (
          <li key={line.id} className="flex items-center gap-2 text-xs">
            <span className="w-24 shrink-0 truncate">{line.label}</span>
            <span
              className="h-1.5 rounded-full bg-[oklch(var(--living-cyan))]"
              style={{ width: `${(line.amount / guardianBudgetTotal) * 60}%` }}
              aria-hidden="true"
            />
            <span className="ml-auto tabular-nums">
              {formatGuardianAmount(line.amount, true)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function SceneVisual({
  step,
  playId,
  reducedMotion,
}: {
  step: TourStep;
  playId: number;
  reducedMotion: boolean;
}) {
  const { data: concepts = [], isLoading } = useFutureConcepts();
  const conservation = useMemo(
    () =>
      concepts.find((c) => isConservation(c) && imageOf(c) !== null) ?? null,
    [concepts],
  );
  // Wait briefly for the concept list before choosing the gradient.
  const settled = !isLoading || concepts.length > 0;

  if (step.visual === "future") {
    if (!settled) return null;
    return <FutureConceptsVisual concepts={concepts} playId={playId} />;
  }
  if (step.visual !== "conservation" && step.visual !== "impact") return null;
  if (!settled) return null;

  const url = conservation ? imageOf(conservation) : null;
  return (
    <ConceptBackdrop
      key={`${playId}:${url ?? "none"}`}
      url={url}
      alt="Illustrative: an old-growth forest and its watershed"
      uploaded={isUploadedConcept(conservation)}
      playId={playId}
      reducedMotion={reducedMotion}
    >
      {step.visual === "impact" ? (
        <ul className="flex max-w-md flex-wrap gap-1.5">
          {guardianImpactOutcomes.map((outcome) => (
            <li
              key={outcome.id}
              className="rounded-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.75)] px-2.5 py-1 text-xs text-[oklch(var(--living-foreground))]"
            >
              <span className="font-semibold">{outcome.value}</span>{" "}
              {outcome.label}
            </li>
          ))}
        </ul>
      ) : null}
    </ConceptBackdrop>
  );
}
