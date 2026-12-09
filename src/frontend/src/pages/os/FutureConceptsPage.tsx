import { AlertCircle, Sparkles } from "lucide-react";
import { useState } from "react";

import {
  type ConceptActionState,
  ConceptCard,
} from "@/components/os/concepts/ConceptCard";
import { Skeleton } from "@/components/ui/skeleton";
import {
  IMAGE_MODEL_UNAVAILABLE_MESSAGE,
  IMAGE_MODEL_UNAVAILABLE_TITLE,
  futureConceptErrorMessage,
  imageModelNotice,
  useFutureConcepts,
  useGenerateFutureConcept,
  useImageGenerationSettings,
  useRemoveFutureConceptImage,
  useReplaceFutureConceptImage,
  useStorePendingFutureConcept,
  useUploadFutureConceptImage,
} from "@/hooks/useFutureConcepts";
import { useIsCallerAdmin } from "@/hooks/useQueries";
import type { CompressedImage } from "@/lib/imageCompression";

const IDLE: ConceptActionState = {
  busy: false,
  activity: null,
  progress: null,
  error: null,
  notice: null,
};
const SKELETON_IDS = Array.from({ length: 6 }, (_, i) => `concept-skel-${i}`);

/**
 * Future Concepts at /os/concepts. Saved images load from storage only.
 * Administrators upload, replace or remove each concept's image; external
 * generation is offered only when it is switched on in Intelligence Settings.
 */
export default function FutureConceptsPage() {
  const concepts = useFutureConcepts();
  const admin = useIsCallerAdmin();
  const generate = useGenerateFutureConcept();
  const storePending = useStorePendingFutureConcept();
  const upload = useUploadFutureConceptImage();
  const replace = useReplaceFutureConceptImage();
  const remove = useRemoveFutureConceptImage();
  const [states, setStates] = useState<Record<string, ConceptActionState>>({});
  const isAdmin = admin.data === true;
  const settings = useImageGenerationSettings(isAdmin);
  const list = concepts.data ?? [];

  const patch = (id: string, next: Partial<ConceptActionState>) =>
    setStates((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? IDLE), ...next },
    }));

  const fail = (id: string, error: unknown) =>
    patch(id, {
      busy: false,
      activity: null,
      progress: null,
      error: futureConceptErrorMessage(error),
    });

  const handleGenerate = async (id: string, regenerate: boolean) => {
    patch(id, {
      busy: true,
      activity: "Generating…",
      progress: null,
      error: null,
      notice: null,
    });
    try {
      await generate.mutateAsync({
        id,
        regenerate,
        onProgress: (pct) => patch(id, { progress: pct }),
      });
      patch(id, { busy: false, activity: null, progress: null });
    } catch (error) {
      fail(id, error);
    }
  };

  const handleSavePending = async (id: string) => {
    patch(id, { busy: true, progress: 0, error: null, notice: null });
    try {
      await storePending.mutateAsync(id);
      patch(id, { busy: false, progress: null });
    } catch (error) {
      fail(id, error);
    }
  };

  const handleUpload = async (
    id: string,
    hasImage: boolean,
    image: CompressedImage,
  ): Promise<boolean> => {
    patch(id, { busy: true, progress: 0, error: null, notice: null });
    try {
      const mutation = hasImage ? replace : upload;
      const saved = await mutation.mutateAsync({
        id,
        image,
        onProgress: (pct) => patch(id, { progress: pct }),
      });
      const confirmed = !!saved.image;
      patch(id, {
        busy: false,
        progress: null,
        notice: confirmed
          ? `Image saved · ${String(saved.width ?? image.width)} × ${String(saved.height ?? image.height)}`
          : null,
        error: confirmed
          ? null
          : "The upload finished but the concept has no saved image. Try again.",
      });
      return confirmed;
    } catch (error) {
      fail(id, error);
      return false;
    }
  };

  const handleRemove = async (id: string) => {
    patch(id, {
      busy: true,
      activity: "Removing…",
      progress: null,
      error: null,
      notice: null,
    });
    try {
      await remove.mutateAsync(id);
      patch(id, { busy: false, activity: null, notice: "Image removed" });
    } catch (error) {
      fail(id, error);
    }
  };

  const savedCount = list.filter((c) => c.image).length;
  const generationEnabled = !!settings.data?.enabled;
  const modelNotice =
    isAdmin && settings.data
      ? imageModelNotice(settings.data)
      : isAdmin && settings.isError
        ? IMAGE_MODEL_UNAVAILABLE_MESSAGE
        : null;

  return (
    <div
      data-ocid="page.concepts"
      className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10"
    >
      <header className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
        >
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-medium tracking-tight text-[oklch(var(--living-foreground))] sm:text-3xl">
            Future Concepts
          </h1>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            Where SOV is heading — imagined, not yet built. Each card notes what
            already works today. Images appear only after an administrator adds
            and saves them.
          </p>
          {!concepts.isLoading && list.length > 0 && (
            <p className="mt-2 font-mono text-[0.68rem] uppercase tracking-[0.14em] text-[oklch(var(--living-muted))]">
              {savedCount} of {list.length} images saved
            </p>
          )}
        </div>
      </header>

      {modelNotice && (
        <output
          className="sov-glass-panel flex items-start gap-2 text-sm"
          data-ocid="concepts.model_notice"
        >
          <AlertCircle
            aria-hidden="true"
            className="sov-glass-muted mt-0.5 size-4 shrink-0"
          />
          <p className="min-w-0 break-words">
            <span className="font-medium">
              {IMAGE_MODEL_UNAVAILABLE_TITLE}.{" "}
            </span>
            <span className="sov-glass-muted">{modelNotice}</span>
          </p>
        </output>
      )}

      {concepts.isLoading ? (
        <div className="sov-concept-gallery" data-ocid="concepts.loading_state">
          {SKELETON_IDS.map((id) => (
            <div key={id} className="flex flex-col gap-3">
              <Skeleton className="aspect-video w-full rounded-[14px]" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>
      ) : concepts.isError ? (
        <div
          role="alert"
          className="sov-glass-panel flex flex-col items-start gap-3"
          data-ocid="concepts.error_state"
        >
          <span className="sov-glass-pill" data-tone="blocked">
            Not loaded
          </span>
          <p className="text-sm">
            Future Concepts could not be loaded:{" "}
            {futureConceptErrorMessage(concepts.error)}
          </p>
          <button
            type="button"
            onClick={() => void concepts.refetch()}
            className="sov-glass-divider inline-flex min-h-11 items-center rounded-full border px-4 text-sm transition-opacity hover:opacity-80"
            data-ocid="concepts.retry_button"
          >
            Try again
          </button>
        </div>
      ) : list.length === 0 ? (
        <p
          className="text-sm text-[oklch(var(--living-muted))]"
          data-ocid="concepts.empty_state"
        >
          No Future Concepts are available yet.
        </p>
      ) : (
        <section className="sov-concept-gallery" data-ocid="concepts.list">
          {list.map((concept, index) => (
            <ConceptCard
              key={concept.id}
              concept={concept}
              index={index}
              isAdmin={isAdmin}
              generationEnabled={generationEnabled}
              state={states[concept.id] ?? IDLE}
              onGenerate={(regenerate) =>
                void handleGenerate(concept.id, regenerate)
              }
              onSavePending={() => void handleSavePending(concept.id)}
              onUpload={(image) =>
                handleUpload(concept.id, !!concept.image, image)
              }
              onRemove={() => void handleRemove(concept.id)}
            />
          ))}
        </section>
      )}
    </div>
  );
}
