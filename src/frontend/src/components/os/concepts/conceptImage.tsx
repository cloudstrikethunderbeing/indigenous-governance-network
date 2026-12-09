import { useMemo } from "react";

import {
  type FutureConcept,
  FutureConceptImageSource,
  type ImageVisual,
} from "@/backend";
import { useFutureConcepts } from "@/hooks/useFutureConcepts";

/**
 * Shared helpers for showing a Future Concept's saved image wherever concept
 * images appear: the gallery, Guided Discovery, Exhibition and Kin visuals.
 * An administrator upload is labelled Administrator-provided; a generated
 * image keeps its AI-generated marker. Nothing here generates anything.
 */

/** The display URL of a concept's saved image, or null. */
export function conceptImageUrl(concept: FutureConcept): string | null {
  return concept.image?.getDirectURL() ?? null;
}

/** True when the saved image was uploaded by an administrator. */
export function isUploadedConcept(concept: FutureConcept | null | undefined) {
  return concept?.imageSource === FutureConceptImageSource.uploaded;
}

/** Saved Future Concepts by id, from the shared concept query. */
export function useConceptLookup(): Map<string, FutureConcept> {
  const { data: concepts = [] } = useFutureConcepts();
  return useMemo(
    () => new Map(concepts.map((concept) => [concept.id, concept])),
    [concepts],
  );
}

/**
 * The current image behind a Kin image visual. A visual tied to a Future
 * Concept shows that concept's latest saved image, so a new administrator
 * upload appears automatically; otherwise the visual's own stored image.
 */
export function useStoredImageSource(image: ImageVisual): StoredImageSource {
  return storedImageSource(image, useConceptLookup());
}

export interface StoredImageSource {
  url: string | null;
  uploaded: boolean;
}

/** `useStoredImageSource` for an already loaded concept lookup. */
export function storedImageSource(
  image: ImageVisual,
  lookup: Map<string, FutureConcept>,
): StoredImageSource {
  const concept = image.conceptId ? lookup.get(image.conceptId) : undefined;
  // A known concept is authoritative: a removed image stays removed.
  if (concept)
    return {
      url: conceptImageUrl(concept),
      uploaded: isUploadedConcept(concept),
    };
  return {
    url: image.image?.getDirectURL() ?? null,
    uploaded: image.futureConcept && !!image.conceptId && !image.model,
  };
}

/** The square image-origin marker: AI-generated or Administrator-provided. */
export function ImageOriginMark({
  uploaded,
  ocid,
}: {
  uploaded: boolean;
  ocid?: string;
}) {
  return (
    <span
      className="sov-ai-mark"
      data-origin={uploaded ? "uploaded" : "generated"}
      data-ocid={ocid}
      title={
        uploaded
          ? "Provided by an administrator — an uploaded image, not generated"
          : "Created by an AI model — not a photograph or record"
      }
    >
      {uploaded ? "Administrator-provided" : "AI-generated"}
    </span>
  );
}

/** The provenance pill for an administrator-provided concept image. */
export function UploadedProvenanceBadge() {
  return (
    <span
      className="sov-provenance"
      data-kind="administratorProvided"
      title="Administrator-provided — an image an administrator uploaded for this Future Concept, not a current feature"
      data-ocid="living.provenance.administratorProvided"
    >
      Administrator-provided
      <span className="sr-only">
        : an image an administrator uploaded for this Future Concept, not a
        current feature
      </span>
    </span>
  );
}
