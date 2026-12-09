import { ImagePlus, Loader2, RotateCcw, Upload, X } from "lucide-react";
import { type DragEvent, useEffect, useId, useRef, useState } from "react";

import {
  ACCEPTED_IMAGE_INPUT,
  type CompressedImage,
  ImageCompressionError,
  MAX_IMAGE_HEIGHT,
  MAX_IMAGE_WIDTH,
  compressImage,
  formatBytes,
  isAcceptedImageType,
  releaseCompressedImage,
} from "@/lib/imageCompression";

/**
 * Administrator upload zone for one Future Concept, shown inside the 16:9
 * concept frame. A JPEG, PNG or WebP picked or dropped here is compressed in
 * the browser to fit 1920×1080 at about 300 KB, previewed with its final
 * dimensions and size, and uploaded only when the administrator saves it.
 */

const UNSUPPORTED =
  "Choose a JPEG, PNG or WebP image. Other file types are not accepted.";

interface ConceptUploadZoneProps {
  n: number;
  title: string;
  replacing: boolean;
  saving: boolean;
  progress: number | null;
  /** Upload the prepared image; resolves true once it is saved. */
  onSave: (image: CompressedImage) => Promise<boolean>;
  onClose: () => void;
}

export function ConceptUploadZone({
  n,
  title,
  replacing,
  saving,
  progress,
  onSave,
  onClose,
}: ConceptUploadZoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [prepared, setPrepared] = useState<CompressedImage | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preparedRef = useRef<CompressedImage | null>(null);

  useEffect(() => () => releaseCompressedImage(preparedRef.current), []);

  const keep = (next: CompressedImage | null) => {
    releaseCompressedImage(preparedRef.current);
    preparedRef.current = next;
    setPrepared(next);
  };

  const prepare = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!isAcceptedImageType(file.type)) {
      setError(UNSUPPORTED);
      return;
    }
    setPreparing(true);
    try {
      keep(await compressImage(file));
    } catch (cause) {
      setError(
        cause instanceof ImageCompressionError
          ? cause.message
          : "This image could not be prepared. Try a different file.",
      );
    } finally {
      setPreparing(false);
    }
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragOver(false);
    if (saving || preparing) return;
    void prepare(event.dataTransfer.files[0]);
  };

  const save = async () => {
    if (!prepared) return;
    const saved = await onSave(prepared);
    if (saved) keep(null);
  };

  const status = saving
    ? `Saving ${Math.round(progress ?? 0)}%`
    : preparing
      ? "Preparing image…"
      : prepared
        ? `${prepared.width} × ${prepared.height} · ${formatBytes(prepared.byteSize)} · ${prepared.contentType === "image/webp" ? "WebP" : "JPEG"}`
        : `JPEG, PNG or WebP · fits ${MAX_IMAGE_WIDTH} × ${MAX_IMAGE_HEIGHT}`;

  return (
    <div
      className="flex flex-col gap-2"
      data-ocid={`concepts.upload_panel.${n}`}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPTED_IMAGE_INPUT}
        className="sr-only"
        disabled={saving || preparing}
        onChange={(event) => {
          void prepare(event.target.files?.[0]);
          event.target.value = "";
        }}
        data-ocid={`concepts.upload_input.${n}`}
      />
      <div className="sov-concept-frame">
        {prepared ? (
          <img
            src={prepared.previewUrl}
            alt={`Upload preview: ${title}`}
            data-ocid={`concepts.upload_preview.${n}`}
          />
        ) : (
          <label
            htmlFor={inputId}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-dashed border-[oklch(var(--sov-ai-mark))] px-6 text-center transition-[outline-color] duration-200"
            style={
              dragOver
                ? {
                    outline: "2px solid oklch(var(--sov-spotlight))",
                    outlineOffset: "-4px",
                    borderStyle: "solid",
                  }
                : undefined
            }
            data-ocid={`concepts.dropzone.${n}`}
          >
            {preparing ? (
              <Loader2
                aria-hidden="true"
                className="size-5 animate-spin text-[oklch(var(--living-muted))]"
              />
            ) : (
              <ImagePlus
                aria-hidden="true"
                className="size-5 text-[oklch(var(--living-muted))]"
              />
            )}
            <span className="text-sm text-[oklch(var(--living-foreground))]">
              Drop image or choose file
            </span>
          </label>
        )}
        {saving && (
          <div
            className="absolute inset-0 flex items-center justify-center bg-[oklch(var(--living-surface)/0.7)]"
            data-ocid={`concepts.upload_loading_state.${n}`}
          >
            <Loader2
              aria-hidden="true"
              className="size-5 animate-spin text-[oklch(var(--living-foreground))]"
            />
          </div>
        )}
      </div>

      <p
        className="font-mono text-[0.66rem] uppercase tracking-[0.14em] text-[oklch(var(--living-muted))]"
        aria-live="polite"
        data-ocid={`concepts.upload_status.${n}`}
      >
        {status}
      </p>

      {error && (
        <p
          role="alert"
          className="text-sm text-destructive"
          data-ocid={`concepts.upload_error_state.${n}`}
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-1">
        {prepared ? (
          <>
            <button
              type="button"
              className="sov-tour-btn"
              data-primary="true"
              disabled={saving}
              onClick={() => void save()}
              data-ocid={`concepts.upload_save_button.${n}`}
            >
              <Upload aria-hidden="true" className="size-4" />
              {replacing ? "Save replacement" : "Save image"}
            </button>
            <button
              type="button"
              className="sov-tour-btn"
              disabled={saving}
              onClick={() => inputRef.current?.click()}
              data-ocid={`concepts.upload_choose_button.${n}`}
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              Choose another
            </button>
          </>
        ) : (
          <button
            type="button"
            className="sov-tour-btn"
            data-primary="true"
            disabled={preparing || saving}
            onClick={() => inputRef.current?.click()}
            data-ocid={`concepts.upload_button.${n}`}
          >
            <ImagePlus aria-hidden="true" className="size-4" />
            Choose file
          </button>
        )}
        <button
          type="button"
          className="sov-tour-btn"
          disabled={saving}
          onClick={onClose}
          data-ocid={`concepts.upload_cancel_button.${n}`}
        >
          <X aria-hidden="true" className="size-4" />
          Cancel
        </button>
      </div>
    </div>
  );
}
