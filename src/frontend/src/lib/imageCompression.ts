/**
 * Client-side image preparation for administrator Future Concept uploads.
 *
 * Accepts JPEG, PNG and WebP only. The image is resized to fit within
 * 1920×1080 (never enlarged) and re-encoded iteratively — WebP where the
 * browser can encode it, otherwise JPEG — stepping quality and then size down
 * until it is about 300 KB. Everything runs in the browser; nothing is sent
 * anywhere until the caller uploads the result.
 */

export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AcceptedImageType = (typeof ACCEPTED_IMAGE_TYPES)[number];

/** The `accept` attribute for a file input that takes concept images. */
export const ACCEPTED_IMAGE_INPUT = ACCEPTED_IMAGE_TYPES.join(",");

export const MAX_IMAGE_WIDTH = 1920;
export const MAX_IMAGE_HEIGHT = 1080;
export const TARGET_IMAGE_BYTES = 300 * 1024;
/** A source larger than this is refused before decoding. */
export const MAX_SOURCE_BYTES = 40 * 1024 * 1024;

export interface CompressedImage {
  blob: Blob;
  contentType: "image/webp" | "image/jpeg";
  width: number;
  height: number;
  byteSize: number;
  /** An object URL for previewing; revoke it with `releaseCompressedImage`. */
  previewUrl: string;
}

/** A plain-language reason an image could not be prepared. */
export class ImageCompressionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageCompressionError";
  }
}

export function isAcceptedImageType(type: string): type is AcceptedImageType {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type);
}

/** The size of a box scaled to fit within the maximum, never enlarged. */
export function fitWithin(
  width: number,
  height: number,
  maxWidth = MAX_IMAGE_WIDTH,
  maxHeight = MAX_IMAGE_HEIGHT,
): { width: number; height: number } {
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

async function decode(file: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      // Fall through to the <img> decoder.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch {
    URL.revokeObjectURL(url);
    throw new ImageCompressionError(
      "This image could not be opened. Try a different JPEG, PNG or WebP file.",
    );
  }
}

function encode(
  canvas: HTMLCanvasElement,
  type: "image/webp" | "image/jpeg",
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function draw(
  image: DecodedImage,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx)
    throw new ImageCompressionError("This browser cannot prepare images.");
  // JPEG has no transparency: paint a neutral dark ground first.
  ctx.fillStyle = "#0b0f14";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image.source, 0, 0, width, height);
  return canvas;
}

const QUALITIES = [0.86, 0.78, 0.7, 0.62, 0.54, 0.46];
const SCALES = [1, 0.85, 0.72, 0.6];

/**
 * Prepare an image for upload: validate the type, fit within 1920×1080 and
 * encode to about 300 KB. Throws `ImageCompressionError` with a plain reason.
 */
export async function compressImage(
  file: File | Blob,
  options: { targetBytes?: number } = {},
): Promise<CompressedImage> {
  const target = options.targetBytes ?? TARGET_IMAGE_BYTES;
  if (!isAcceptedImageType(file.type))
    throw new ImageCompressionError(
      "Choose a JPEG, PNG or WebP image. Other file types are not accepted.",
    );
  if (file.size > MAX_SOURCE_BYTES)
    throw new ImageCompressionError(
      "This image is too large to prepare. Choose one under 40 MB.",
    );

  const image = await decode(file);
  try {
    if (image.width < 1 || image.height < 1)
      throw new ImageCompressionError("This image has no visible pixels.");
    const fitted = fitWithin(image.width, image.height);
    let best: { blob: Blob; width: number; height: number } | null = null;
    let type: "image/webp" | "image/jpeg" = "image/webp";

    for (const scale of SCALES) {
      const width = Math.max(1, Math.round(fitted.width * scale));
      const height = Math.max(1, Math.round(fitted.height * scale));
      const canvas = draw(image, width, height);
      for (const quality of QUALITIES) {
        let blob = await encode(canvas, type, quality);
        // Browsers without a WebP encoder return PNG (or nothing): use JPEG.
        if (type === "image/webp" && (!blob || blob.type !== "image/webp")) {
          type = "image/jpeg";
          blob = await encode(canvas, type, quality);
        }
        if (!blob) continue;
        if (!best || blob.size < best.blob.size) best = { blob, width, height };
        if (blob.size <= target) {
          best = { blob, width, height };
          break;
        }
      }
      if (best && best.blob.size <= target) break;
    }

    if (!best)
      throw new ImageCompressionError("This image could not be prepared.");
    const contentType = best.blob.type === "image/webp" ? "image/webp" : type;
    return {
      blob: best.blob,
      contentType,
      width: best.width,
      height: best.height,
      byteSize: best.blob.size,
      previewUrl: URL.createObjectURL(best.blob),
    };
  } finally {
    image.close();
  }
}

/** Release a prepared image's preview URL. */
export function releaseCompressedImage(image: CompressedImage | null): void {
  if (image) URL.revokeObjectURL(image.previewUrl);
}

/** A readable size such as "284 KB" or "1.2 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
