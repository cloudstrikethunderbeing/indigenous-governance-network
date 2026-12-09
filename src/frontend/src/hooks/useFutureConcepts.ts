import {
  type ExhibitionModeAction,
  type ExhibitionResult,
  type FutureConcept,
  type FutureConceptResult,
  type FutureConceptUpload,
  type GeneratedImage,
  type ImageGenerationError,
  ImageGenerationErrorKind,
  type ImageGenerationResult,
  type ImageGenerationSettings,
  type ImageGenerationSettingsInput,
  type ImageSettingsResult,
  type ImageUsageStatus,
  type backendInterface,
  createActor,
} from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import { ExternalBlob } from "@caffeineai/object-storage";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";

import type { CompressedImage } from "@/lib/imageCompression";

/**
 * Future Concepts, image generation settings, image usage and Exhibition Mode.
 *
 * Every provider failure surfaces as an `ImageGenerationFailure` carrying the
 * backend's real error kind, message and HTTP status — never a generic error
 * and never a simulated success. Generated concept bytes are uploaded to
 * object storage and then recorded with `storeFutureConceptImage`, so saved
 * concepts are reused without new generation charges.
 */

/** The one title used everywhere the image model cannot be used. */
export const IMAGE_MODEL_UNAVAILABLE_TITLE = "Image model unavailable";

/**
 * The one plain-language explanation used everywhere the image model cannot
 * be used (gallery, settings, Kin, Exhibition). Saved and uploaded concept
 * images keep working.
 */
export const IMAGE_MODEL_UNAVAILABLE_MESSAGE =
  "New images can't be created right now. Saved and uploaded images still show as usual.";

/**
 * The model availability notice for a settings record, or null when the
 * image model is ready. Every surface shows this same text.
 */
export function imageModelNotice(
  settings: ImageGenerationSettings | null | undefined,
): string | null {
  if (!settings) return null;
  const checked =
    settings.checkedModel !== undefined &&
    settings.checkedModel === settings.model &&
    settings.lastFailureReason === undefined;
  if (settings.enabled && checked) return null;
  return IMAGE_MODEL_UNAVAILABLE_MESSAGE;
}

const KIND_LABEL: Record<ImageGenerationErrorKind, string> = {
  [ImageGenerationErrorKind.invalidKey]: "Invalid API key",
  [ImageGenerationErrorKind.modelUnavailable]: IMAGE_MODEL_UNAVAILABLE_TITLE,
  [ImageGenerationErrorKind.regionRestricted]: "Region restricted",
  [ImageGenerationErrorKind.quotaExceeded]: "Provider quota exceeded",
  [ImageGenerationErrorKind.contentRefused]: "Content refused",
  [ImageGenerationErrorKind.limitReached]: "Image limit reached",
  [ImageGenerationErrorKind.disabled]: "Image generation is off",
  [ImageGenerationErrorKind.notAuthorized]: "Not authorized",
  [ImageGenerationErrorKind.other]: "Image generation failed",
};

/** A real provider or policy error from the image endpoints. */
export class ImageGenerationFailure extends Error {
  readonly kind: ImageGenerationErrorKind;
  readonly httpStatus: number | null;
  constructor(error: ImageGenerationError) {
    super(imageErrorMessage(error));
    this.name = "ImageGenerationFailure";
    this.kind = error.kind;
    this.httpStatus =
      error.httpStatus === undefined ? null : Number(error.httpStatus);
  }
}

/** The plain message for an image error: kind, provider message and status. */
export function imageErrorMessage(error: ImageGenerationError): string {
  if (error.kind === ImageGenerationErrorKind.modelUnavailable)
    return `${IMAGE_MODEL_UNAVAILABLE_TITLE}. ${IMAGE_MODEL_UNAVAILABLE_MESSAGE}`;
  const status =
    error.httpStatus === undefined ? "" : ` (HTTP ${error.httpStatus})`;
  const detail = error.message.trim();
  return `${KIND_LABEL[error.kind]}${status}${detail ? `: ${detail}` : ""}`;
}

/** The message for any thrown error from these hooks. */
export function futureConceptErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "The request could not be completed.";
}

function unwrapSettings(result: ImageSettingsResult): ImageGenerationSettings {
  if (result.__kind__ === "err") throw new ImageGenerationFailure(result.err);
  return result.ok;
}

function unwrapImage(result: ImageGenerationResult): GeneratedImage {
  if (result.__kind__ === "err") throw new ImageGenerationFailure(result.err);
  return result.ok;
}

/** The ExternalBlob for a generated image: upload its bytes when present. */
function blobFor(image: GeneratedImage, name: string): ExternalBlob {
  if (image.bytes.length > 0)
    return ExternalBlob.fromBytes(
      new Uint8Array(image.bytes),
      image.contentType || "image/png",
      name,
    );
  if (image.image) return image.image;
  throw new Error("The generated image arrived without image data.");
}

const SESSION_KEY = "sov.image.session";

/** A per-browser-session key for visitor image limits. */
export function imageSessionKey(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return "session";
  }
}

// ── Image generation settings (administrator) ───────────────────────────────

export function useImageGenerationSettings(enabled = true) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["images", "settings"],
    queryFn: async (): Promise<ImageGenerationSettings | null> => {
      if (!actor) return null;
      return unwrapSettings(await actor.getImageGenerationSettings());
    },
    enabled: enabled && !!actor && !isFetching,
    retry: false,
  });
}

export function useSetImageGenerationSettings() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ImageGenerationSettingsInput) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrapSettings(await actor.setImageGenerationSettings(input));
    },
    onSuccess: (settings) => {
      queryClient.setQueryData(["images", "settings"], settings);
      void queryClient.invalidateQueries({ queryKey: ["images", "usage"] });
    },
  });
}

export function useCheckImageModelAvailability() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrapSettings(await actor.checkImageModelAvailability());
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["images", "settings"] });
    },
  });
}

// ── Future Concepts ─────────────────────────────────────────────────────────

export function useFutureConcepts() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["futureConcepts"],
    queryFn: async (): Promise<FutureConcept[]> => {
      if (!actor) return [];
      return actor.listFutureConcepts();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useFutureConcept(id: string | null) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["futureConcepts", id],
    queryFn: async (): Promise<FutureConcept | null> => {
      if (!actor || !id) return null;
      return actor.getFutureConcept(id);
    },
    enabled: !!actor && !isFetching && !!id,
  });
}

export function usePendingFutureConceptImage(id: string | null) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["futureConcepts", id, "pending"],
    queryFn: async (): Promise<GeneratedImage | null> => {
      if (!actor || !id) return null;
      return actor.getPendingFutureConceptImage(id);
    },
    enabled: !!actor && !isFetching && !!id,
  });
}

/** The generate-or-regenerate flow, with upload progress. */
export interface ConceptGenerationInput {
  id: string;
  /** Regenerate a concept that already has a saved image. */
  regenerate?: boolean;
  /** Upload progress, 0–100. */
  onProgress?: (percentage: number) => void;
}

/**
 * Generate (or regenerate) a Future Concept: the backend calls the image
 * model, the returned bytes upload to object storage, and the stored blob is
 * recorded with `storeFutureConceptImage`. A provider error stops the flow
 * with its real kind and message.
 */
export function useGenerateFutureConcept() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      regenerate = false,
      onProgress,
    }: ConceptGenerationInput): Promise<FutureConcept> => {
      if (!actor) throw new Error("Backend is not ready");
      const generated = unwrapImage(
        regenerate
          ? await actor.regenerateFutureConcept(id)
          : await actor.generateFutureConcept(id),
      );
      let blob = blobFor(generated, `${id}.png`);
      if (onProgress) blob = blob.withUploadProgress(onProgress);
      const stored = await actor.storeFutureConceptImage(id, blob);
      if (stored.__kind__ === "err")
        throw new ImageGenerationFailure(stored.err);
      return stored.ok;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["futureConcepts"] });
      void queryClient.invalidateQueries({ queryKey: ["images", "usage"] });
    },
  });
}

/**
 * Finish a concept whose image was generated but not yet stored: upload the
 * pending bytes and record them, without generating (or paying) again.
 */
export function useStorePendingFutureConcept() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<FutureConcept> => {
      if (!actor) throw new Error("Backend is not ready");
      const pending = await actor.getPendingFutureConceptImage(id);
      if (!pending)
        throw new Error("No generated image is waiting to be saved.");
      const stored = await actor.storeFutureConceptImage(
        id,
        blobFor(pending, `${id}.png`),
      );
      if (stored.__kind__ === "err")
        throw new ImageGenerationFailure(stored.err);
      return stored.ok;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["futureConcepts"] });
    },
  });
}

// ── Administrator uploads (no generation, no external outcalls) ────────────

/** One prepared image for a concept, from `compressImage`. */
export interface ConceptUploadInput {
  id: string;
  image: CompressedImage;
  /** Upload progress, 0–100. */
  onProgress?: (percentage: number) => void;
}

/** Upload the prepared bytes to object storage and describe them. */
async function conceptUpload({
  id,
  image,
  onProgress,
}: ConceptUploadInput): Promise<FutureConceptUpload> {
  const bytes = new Uint8Array(await image.blob.arrayBuffer());
  const extension = image.contentType === "image/webp" ? "webp" : "jpg";
  let blob = ExternalBlob.fromBytes(
    bytes,
    image.contentType,
    `${id}.${extension}`,
  );
  if (onProgress) blob = blob.withUploadProgress(onProgress);
  return {
    image: blob,
    contentType: image.contentType,
    width: BigInt(image.width),
    height: BigInt(image.height),
    byteSize: BigInt(image.byteSize),
  };
}

function unwrapConcept(result: FutureConceptResult): FutureConcept {
  if (result.__kind__ === "err") throw new ImageGenerationFailure(result.err);
  return result.ok;
}

function useConceptImageMutation(
  call: (
    actor: backendInterface,
    input: ConceptUploadInput,
  ) => Promise<FutureConceptResult>,
) {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ConceptUploadInput): Promise<FutureConcept> => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrapConcept(await call(actor, input));
    },
    onSuccess: (concept) => {
      queryClient.setQueryData(["futureConcepts", concept.id], concept);
      void queryClient.invalidateQueries({ queryKey: ["futureConcepts"] });
    },
  });
}

/** Upload an administrator image for a concept that has none. */
export function useUploadFutureConceptImage() {
  return useConceptImageMutation(async (actor, input) =>
    actor.uploadFutureConceptImage(input.id, await conceptUpload(input)),
  );
}

/** Replace a concept's saved image with an administrator upload. */
export function useReplaceFutureConceptImage() {
  return useConceptImageMutation(async (actor, input) =>
    actor.replaceFutureConceptImage(input.id, await conceptUpload(input)),
  );
}

/** Remove a concept's saved image. */
export function useRemoveFutureConceptImage() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<FutureConcept> => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrapConcept(await actor.removeFutureConceptImage(id));
    },
    onSuccess: (concept) => {
      queryClient.setQueryData(["futureConcepts", concept.id], concept);
      void queryClient.invalidateQueries({ queryKey: ["futureConcepts"] });
    },
  });
}

// ── Visitor / member image generation ───────────────────────────────────────

/** Generate one image from a prompt, counted against the session and day. */
export function useGenerateImage() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      prompt,
      sessionKey = imageSessionKey(),
    }: {
      prompt: string;
      sessionKey?: string;
    }): Promise<GeneratedImage> => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrapImage(await actor.generateImage(prompt, sessionKey));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["images", "usage"] });
    },
  });
}

/** A displayable URL for a generated image: its stored blob, else its bytes. */
export function generatedImageUrl(image: GeneratedImage): string | null {
  if (image.image) return image.image.getDirectURL();
  if (image.bytes.length === 0) return null;
  return URL.createObjectURL(
    new Blob([new Uint8Array(image.bytes)], {
      type: image.contentType || "image/png",
    }),
  );
}

export function useImageUsageStatus(sessionKey: string = imageSessionKey()) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["images", "usage", sessionKey],
    queryFn: async (): Promise<ImageUsageStatus | null> => {
      if (!actor) return null;
      return actor.getImageUsageStatus(sessionKey);
    },
    enabled: !!actor && !isFetching,
  });
}

// ── Exhibition Mode (administrator, checked on the server) ──────────────────

/** The plain message of an Exhibition result; throws on any refusal. */
function unwrapExhibition(result: ExhibitionResult): string {
  switch (result.__kind__) {
    case "success":
      return result.success.message;
    case "permissionDenied":
      throw new Error(result.permissionDenied.message);
    case "notFound":
      throw new Error(result.notFound.message);
    case "invalid":
      throw new Error(result.invalid.message);
  }
}

export function useSetExhibitionMode() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (action: ExhibitionModeAction): Promise<string> => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrapExhibition(await actor.setExhibitionMode(action));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["exhibition"] });
    },
  });
}

/**
 * Close every Exhibition session the caller owns, fire-and-forget, so a
 * leaving visitor (page close, browser back or Exit) never waits on it. The
 * returned function is stable and never throws.
 */
export function useCloseAllMyExhibitionSessions(): () => void {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  const actorRef = useRef(actor);
  actorRef.current = actor;
  return useCallback(() => {
    const backend = actorRef.current;
    if (!backend) return;
    void backend
      .closeAllMyExhibitionSessions()
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ["livingIntelligence", "exhibitionSessions"],
        });
        void queryClient.invalidateQueries({ queryKey: ["exhibition"] });
      })
      .catch(() => undefined);
  }, [queryClient]);
}

/** Build an Exhibition Mode action from a Kin exhibition_control directive. */
export function exhibitionActionOf(
  action: "start" | "pause" | "resume" | "stop",
  context = "",
): ExhibitionModeAction {
  switch (action) {
    case "start":
      return { __kind__: "start", start: context };
    case "pause":
      return { __kind__: "pause", pause: null };
    case "resume":
      return { __kind__: "resume", resume: null };
    case "stop":
      return { __kind__: "stop", stop: null };
  }
}
