import { type StructuredVisual, VisualProvenance } from "@/backend";

const LABEL: Record<VisualProvenance, string> = {
  [VisualProvenance.illustration]: "Illustration",
  [VisualProvenance.draft]: "Draft",
  [VisualProvenance.record]: "Record",
  [VisualProvenance.sourced]: "Sourced",
  [VisualProvenance.futureConcept]: "Future Concept",
  [VisualProvenance.aiGenerated]: "AI-generated",
};

const NOTE: Record<VisualProvenance, string> = {
  [VisualProvenance.illustration]:
    "Illustration — shown to explain, not a saved record",
  [VisualProvenance.draft]: "Draft — editable and not yet saved",
  [VisualProvenance.record]: "Record — data from saved records",
  [VisualProvenance.sourced]: "Sourced — retrieved from cited public sources",
  [VisualProvenance.futureConcept]:
    "Future Concept — an AI-generated image of where SOV is heading, not a current feature",
  [VisualProvenance.aiGenerated]:
    "AI-generated — an image created by an AI model, not a photograph or record",
};

/**
 * The provenance of a visual: the backend's label when present; otherwise an
 * editable form or document is a Draft and everything else an Illustration.
 * A visual is never called a Record unless it says so.
 */
export function visualProvenance(
  visual: StructuredVisual | null | undefined,
): VisualProvenance {
  if (visual?.provenance) return visual.provenance;
  const kind = visual?.content.__kind__;
  if (kind === "image" && visual?.content.__kind__ === "image")
    return visual.content.image.futureConcept
      ? VisualProvenance.futureConcept
      : VisualProvenance.aiGenerated;
  if (kind === "form" || kind === "document" || kind === "table")
    return VisualProvenance.draft;
  return VisualProvenance.illustration;
}

/** A small badge reading Illustration, Draft or Record. */
export default function ProvenanceBadge({
  kind,
}: {
  kind: VisualProvenance;
}) {
  return (
    <span
      className="sov-provenance"
      data-kind={kind}
      title={NOTE[kind]}
      data-ocid={`living.provenance.${kind}`}
    >
      {LABEL[kind]}
      <span className="sr-only">: {NOTE[kind]}</span>
    </span>
  );
}
