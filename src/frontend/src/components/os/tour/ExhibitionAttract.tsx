import { useEffect, useMemo, useState } from "react";

import {
  ImageOriginMark,
  conceptImageUrl,
  isUploadedConcept,
} from "@/components/os/concepts/conceptImage";
import { useFutureConcepts } from "@/hooks/useFutureConcepts";
import { cleanPlainText } from "@/lib/cleanText";

/**
 * SOVEREIGN OS — the Exhibition attract backdrop.
 *
 * Saved Future Concept images rotate behind Kin with a slow crossfade, each
 * labelled Future Concept and marked AI-generated or Administrator-provided.
 * Reduced motion shows one still image with no
 * rotation. With no saved images, nothing renders and Kin stands alone.
 * Nothing is generated here.
 */

/** How long each concept image holds before the next crossfade, in ms. */
const ROTATE_MS = 9_000;
/** Crossfade duration between concept images, in ms. */
const FADE_MS = 2_400;

export interface AttractImage {
  id: string;
  title: string;
  url: string;
  /** Provided by an administrator rather than generated. */
  uploaded: boolean;
}

/** Saved Future Concepts that have an image, in library order. */
export function useAttractImages(): AttractImage[] {
  const { data: concepts = [] } = useFutureConcepts();
  return useMemo(
    () =>
      concepts.flatMap((concept) => {
        const url = conceptImageUrl(concept);
        return url
          ? [
              {
                id: String(concept.id),
                title: cleanPlainText(concept.title) || concept.title,
                url,
                uploaded: isUploadedConcept(concept),
              },
            ]
          : [];
      }),
    [concepts],
  );
}

export default function ExhibitionAttract({
  images,
  reducedMotion,
}: {
  images: AttractImage[];
  reducedMotion: boolean;
}) {
  const [index, setIndex] = useState(0);
  /** True while the previous image fades out over the new one. */
  const [fading, setFading] = useState(false);
  const count = images.length;
  const rotating = !reducedMotion && count > 1;

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % count);
      setFading(true);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [rotating, count]);

  // Once the crossfade completes, drop the outgoing image and mount the next.
  useEffect(() => {
    if (!fading) return;
    const timeout = window.setTimeout(() => setFading(false), FADE_MS);
    return () => window.clearTimeout(timeout);
  }, [fading]);

  if (count === 0) return null;
  const active = index % count;

  // At most two images are mounted: the current one plus either the
  // preloaded next image (hidden) or the outgoing image during a crossfade.
  const layers: { image: AttractImage; visible: boolean }[] = [];
  if (rotating && fading) {
    layers.push({
      image: images[(active - 1 + count) % count],
      visible: false,
    });
    layers.push({ image: images[active], visible: true });
  } else {
    layers.push({ image: images[active], visible: true });
    if (rotating) {
      layers.push({ image: images[(active + 1) % count], visible: false });
    }
  }

  return (
    <div
      aria-hidden="true"
      data-ocid="os.projection.attract_media"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {layers.map(({ image, visible }) => (
        <img
          key={image.id}
          src={image.url}
          alt=""
          decoding="async"
          fetchPriority={visible ? "auto" : "low"}
          className="absolute inset-0 h-full w-full object-cover"
          style={{
            opacity: visible ? 1 : 0,
            transition: reducedMotion
              ? "none"
              : `opacity ${FADE_MS}ms ease-in-out`,
          }}
        />
      ))}
      <div className="sov-exhibit-veil" />
      <div className="sov-concept-labels absolute left-4 top-4">
        <span className="sov-concept-chip">
          Future Concept · {images[active]?.title}
        </span>
        {images[active] ? (
          <ImageOriginMark uploaded={images[active].uploaded} />
        ) : null}
      </div>
    </div>
  );
}
