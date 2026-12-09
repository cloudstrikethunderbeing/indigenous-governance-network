import type { FutureConcept } from "@/backend";
import { ConceptUploadZone } from "@/components/os/concepts/ConceptUploadZone";
import {
  ImageOriginMark,
  conceptImageUrl,
  isUploadedConcept,
} from "@/components/os/concepts/conceptImage";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cleanPlainText } from "@/lib/cleanText";
import type { CompressedImage } from "@/lib/imageCompression";
import {
  AlertCircle,
  ImageOff,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
  Wand2,
} from "lucide-react";
import { useState } from "react";

/** The per-card action state owned by the gallery page. */
export interface ConceptActionState {
  busy: boolean;
  /** What is happening while busy, e.g. "Generating…" or "Removing…". */
  activity: string | null;
  progress: number | null;
  error: string | null;
  /** A plain confirmation once a change is saved. */
  notice: string | null;
}

interface ConceptCardProps {
  concept: FutureConcept;
  index: number;
  isAdmin: boolean;
  /** External image generation is switched on in Intelligence Settings. */
  generationEnabled: boolean;
  state: ConceptActionState;
  onGenerate: (regenerate: boolean) => void;
  onSavePending: () => void;
  onUpload: (image: CompressedImage) => Promise<boolean>;
  onRemove: () => void;
}

const actionClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-[transform,opacity] duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))] disabled:cursor-not-allowed disabled:opacity-60";
const primaryAction = `${actionClass} bg-primary text-primary-foreground hover:opacity-90`;
const quietAction = `${actionClass} border border-[oklch(var(--living-border))] text-[oklch(var(--living-foreground))] hover:bg-[oklch(var(--living-surface-raised))]`;

export function ConceptCard({
  concept,
  index,
  isAdmin,
  generationEnabled,
  state,
  onGenerate,
  onSavePending,
  onUpload,
  onRemove,
}: ConceptCardProps) {
  const n = index + 1;
  const [uploading, setUploading] = useState(false);
  const imageUrl = conceptImageUrl(concept);
  const uploaded = isUploadedConcept(concept);
  const title = cleanPlainText(concept.title) || concept.title;
  const description = cleanPlainText(concept.description);
  const works = cleanPlainText(concept.currentFunctionality);
  const busyLabel =
    state.progress === null
      ? (state.activity ?? "Working…")
      : `Saving ${Math.round(state.progress)}%`;

  const saveUpload = async (image: CompressedImage) => {
    const saved = await onUpload(image);
    if (saved) setUploading(false);
    return saved;
  };

  return (
    <article
      className="sov-concept-card sov-glass-panel"
      data-ocid={`concepts.item.${n}`}
    >
      {isAdmin && uploading ? (
        <ConceptUploadZone
          n={n}
          title={title}
          replacing={!!imageUrl}
          saving={state.busy}
          progress={state.progress}
          onSave={saveUpload}
          onClose={() => setUploading(false)}
        />
      ) : (
        <div className="sov-concept-frame">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={`Future concept illustration: ${title}`}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[oklch(var(--living-surface-raised))] px-6 text-center"
              data-ocid={`concepts.empty_state.${n}`}
            >
              <ImageOff
                aria-hidden="true"
                className="size-5 text-[oklch(var(--living-muted))]"
              />
              <p className="text-sm text-[oklch(var(--living-muted))]">
                No image saved yet
              </p>
              <p className="max-w-[16rem] text-xs leading-relaxed text-[oklch(var(--living-muted))]">
                {isAdmin
                  ? "Press Upload image to add and save one."
                  : "An administrator has not added this image yet."}
              </p>
            </div>
          )}
          <div className="sov-concept-labels">
            <span className="sov-concept-chip">Future Concept</span>
            {imageUrl && (
              <ImageOriginMark
                uploaded={uploaded}
                ocid={`concepts.image_origin.${n}`}
              />
            )}
          </div>
          {state.busy && (
            <div
              className="absolute inset-0 flex items-center justify-center bg-[oklch(var(--living-surface)/0.7)]"
              data-ocid={`concepts.loading_state.${n}`}
              aria-live="polite"
            >
              <span className="inline-flex items-center gap-2 text-sm text-[oklch(var(--living-foreground))]">
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                {busyLabel}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="flex min-w-0 flex-col gap-1 px-0.5">
        <p className="sov-glass-muted font-mono text-[0.68rem] uppercase tracking-[0.14em]">
          Future Concept {n} · not yet built
        </p>
        <h2 className="sov-concept-title break-words">{title}</h2>
        <blockquote
          className="sov-concept-desc sov-glass-divider break-words border-l-2 pl-3 italic"
          data-ocid={`concepts.narration.${n}`}
        >
          “{description}”
        </blockquote>
        <p className="sov-glass-muted mt-1 text-xs leading-relaxed">
          <span className="font-medium text-[oklch(var(--sov-glass-foreground))]">
            Works today:{" "}
          </span>
          {works}
        </p>
      </div>

      {state.error && (
        <div
          role="alert"
          className="sov-glass flex flex-col items-start gap-1.5 px-3 py-2 text-sm"
          data-ocid={`concepts.error_state.${n}`}
        >
          <span className="sov-glass-pill" data-tone="blocked">
            Not saved
          </span>
          <span className="flex min-w-0 items-start gap-2">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-destructive"
            />
            <span className="min-w-0 break-words">{state.error}</span>
          </span>
        </div>
      )}

      {state.notice && !state.error && !state.busy && (
        <output
          className="sov-glass-pill max-w-full self-start"
          data-tone="ok"
          data-ocid={`concepts.success_state.${n}`}
        >
          <span className="min-w-0 truncate">{state.notice}</span>
        </output>
      )}

      {isAdmin && !uploading && (
        <div className="flex flex-wrap gap-2 px-0.5">
          <button
            type="button"
            className={imageUrl ? quietAction : primaryAction}
            disabled={state.busy}
            onClick={() => setUploading(true)}
            data-ocid={
              imageUrl
                ? `concepts.replace_button.${n}`
                : `concepts.upload_button.${n}`
            }
          >
            <ImagePlus aria-hidden="true" className="size-4" />
            {imageUrl ? "Replace image" : "Upload image"}
          </button>

          {imageUrl && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  className={quietAction}
                  disabled={state.busy}
                  data-ocid={`concepts.delete_button.${n}`}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  Remove image
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent data-ocid={`concepts.remove_dialog.${n}`}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove this image?</AlertDialogTitle>
                  <AlertDialogDescription>
                    The saved image for “{title}” is removed from the gallery,
                    Guided Discovery, Exhibition and Kin. The concept itself
                    stays, and you can upload a new image at any time.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel
                    data-ocid={`concepts.remove_cancel_button.${n}`}
                  >
                    Keep image
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={onRemove}
                    data-ocid={`concepts.remove_confirm_button.${n}`}
                  >
                    Remove image
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}

          {generationEnabled &&
            (imageUrl ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    type="button"
                    className={quietAction}
                    disabled={state.busy}
                    data-ocid={`concepts.regenerate_button.${n}`}
                  >
                    <RefreshCw aria-hidden="true" className="size-4" />
                    Regenerate
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent data-ocid={`concepts.dialog.${n}`}>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Regenerate this concept?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      A new image for “{title}” is created with the image model
                      and replaces the saved one. This uses provider credit.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel
                      data-ocid={`concepts.cancel_button.${n}`}
                    >
                      Keep current image
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => onGenerate(true)}
                      data-ocid={`concepts.confirm_button.${n}`}
                    >
                      Regenerate
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <button
                type="button"
                className={quietAction}
                disabled={state.busy}
                onClick={() => onGenerate(false)}
                data-ocid={`concepts.generate_button.${n}`}
              >
                <Wand2 aria-hidden="true" className="size-4" />
                Generate
              </button>
            ))}

          {generationEnabled && state.error && !state.busy && (
            <button
              type="button"
              className={quietAction}
              onClick={onSavePending}
              data-ocid={`concepts.save_button.${n}`}
            >
              Save waiting image
            </button>
          )}
        </div>
      )}
    </article>
  );
}
