import { useCallback, useEffect, useRef, useState } from "react";

/**
 * SOVEREIGN OS — vision.
 *
 * Explicit camera consent before any capture, a visible recording indicator,
 * and camera capture of photos, documents and field observations. The stream
 * is stopped the moment the member leaves the camera, and the captured frame
 * is handed back to the caller to file through the consent-gated workflow.
 *
 * Hardware awareness never asks for anything: whether a camera exists comes
 * from enumerateDevices and the permission state from the Permissions API.
 * The browser permission prompt appears only when the camera actually opens.
 *
 * The member may switch between the front and rear cameras (facingMode) or
 * pick a specific video input (deviceId). Device labels are only listed after
 * permission is granted, so the list is refreshed once the camera opens.
 */

export type CameraFacing = "user" | "environment";

/** Why the camera could not open. */
export type CameraErrorKind = "denied" | "missing" | "busy" | "unknown";

/** The browser's camera permission, read without prompting. */
export type CameraPermission = "granted" | "denied" | "prompt" | "unknown";

export interface CameraDevice {
  deviceId: string;
  label: string;
}

/** The real result of one attempt to open (or switch) the camera. */
export interface CameraOpenOutcome {
  /** Increases with every settled attempt. */
  seq: number;
  /** Whether this attempt opened a camera or switched an open one. */
  reason: "open" | "switch";
  ok: boolean;
  errorKind: CameraErrorKind | null;
  message: string | null;
}

export interface VisionController {
  /** Whether this browser can open a camera. */
  cameraSupported: boolean;
  /** Whether a video input exists (null while checking or unknown). */
  cameraAvailable: boolean | null;
  /** The browser camera permission, read without prompting. */
  permission: CameraPermission;
  /** Whether the member has granted camera consent this session. */
  consentGranted: boolean;
  /** Grant camera consent so the camera may open. */
  grantConsent: () => void;
  /** Whether the camera is currently open (the recording indicator shows). */
  active: boolean;
  /** Whether the camera is opening or switching. */
  starting: boolean;
  /** The last error opening the camera, if any. */
  error: string | null;
  /** The kind of the last error, if any. */
  errorKind: CameraErrorKind | null;
  /** The latest settled open or switch attempt. */
  lastOpen: CameraOpenOutcome | null;
  /** The requested camera direction. */
  facingMode: CameraFacing;
  /** The selected video input, or null to choose by facingMode. */
  deviceId: string | null;
  /** The available video inputs. */
  devices: CameraDevice[];
  /** Whether more than one camera is available to switch between. */
  canSwitch: boolean;
  /** Open the camera after consent; null when consent is not yet given. */
  openCamera: () => Promise<CameraOpenOutcome | null>;
  /** Close the camera and stop the stream. */
  closeCamera: () => void;
  /** Switch between the front and rear camera, or to a given direction. */
  switchCamera: (facing?: CameraFacing) => Promise<void>;
  /** Use a specific video input. */
  selectDevice: (deviceId: string) => Promise<void>;
  /** Capture the current frame as a JPEG blob, or null when not active. */
  captureFrame: () => Promise<Blob | null>;
  /** Capture one original photo with its metadata, or null when not active. */
  capturePhoto: () => Promise<CapturedPhoto | null>;
  /** The live video element the caller mounts to show the preview. */
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

/** One captured original photo and its metadata. */
export interface CapturedPhoto {
  blob: Blob;
  width: number;
  height: number;
  mimeType: string;
  byteSize: number;
  /** Capture time in milliseconds since the epoch. */
  capturedAtMs: number;
  facingMode: CameraFacing;
}

/** Whether this browser exposes a camera API. */
function cameraSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === "function"
  );
}

const MISSING_MESSAGE = "No camera was found on this device.";

/** A clear, specific explanation of a getUserMedia failure. */
function describeCameraError(cause: unknown): {
  kind: CameraErrorKind;
  message: string;
} {
  const name = cause instanceof DOMException ? cause.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return {
        kind: "denied",
        message:
          "Camera permission was denied. Allow camera access in your browser settings, then try again.",
      };
    case "NotFoundError":
    case "OverconstrainedError":
    case "DevicesNotFoundError":
      return { kind: "missing", message: MISSING_MESSAGE };
    case "NotReadableError":
    case "AbortError":
      return {
        kind: "busy",
        message:
          "The camera is in use by another app or could not start. Close other apps using it and try again.",
      };
    default:
      return {
        kind: "unknown",
        message:
          cause instanceof Error && cause.message
            ? `The camera could not be opened: ${cause.message}`
            : "The camera could not be opened. Try again.",
      };
  }
}

/** Video inputs; before permission, labels (and sometimes ids) are empty. */
async function listVideoInputs(): Promise<CameraDevice[] | null> {
  if (!navigator.mediaDevices?.enumerateDevices) return null;
  const all = await navigator.mediaDevices.enumerateDevices();
  return all
    .filter((d) => d.kind === "videoinput")
    .map((d, i) => ({
      deviceId: d.deviceId,
      label: d.label || `Camera ${i + 1}`,
    }));
}

function toPermission(state: PermissionState): CameraPermission {
  return state === "granted" || state === "denied" || state === "prompt"
    ? state
    : "unknown";
}

export function useVision(): VisionController {
  const supported = cameraSupported();
  const [consentGranted, setConsentGranted] = useState(false);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<CameraErrorKind | null>(null);
  const [lastOpen, setLastOpen] = useState<CameraOpenOutcome | null>(null);
  const [facingMode, setFacingMode] = useState<CameraFacing>("environment");
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [devices, setDevices] = useState<CameraDevice[]>([]);
  const [cameraAvailable, setCameraAvailable] = useState<boolean | null>(
    supported ? null : false,
  );
  const [permission, setPermission] = useState<CameraPermission>("unknown");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const outcomeSeq = useRef(0);

  const stopStream = useCallback(() => {
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  }, []);

  // Always release the camera when the surface unmounts.
  useEffect(() => stopStream, [stopStream]);

  /** Re-read the video inputs; never prompts. Returns the count or null. */
  const refreshDevices = useCallback(async (): Promise<number | null> => {
    const list = await listVideoInputs().catch(() => null);
    if (list === null) return null;
    setDevices(list);
    setCameraAvailable(list.length > 0);
    return list.length;
  }, []);

  // Know whether a camera exists, and keep it current as cameras come and go.
  useEffect(() => {
    if (!supported) return;
    void refreshDevices();
    if (!navigator.mediaDevices.addEventListener) return;
    const refresh = () => void refreshDevices();
    navigator.mediaDevices.addEventListener("devicechange", refresh);
    return () =>
      navigator.mediaDevices.removeEventListener("devicechange", refresh);
  }, [supported, refreshDevices]);

  // Read the camera permission without asking for it, and follow changes.
  useEffect(() => {
    if (!supported || !navigator.permissions?.query) return;
    let status: PermissionStatus | null = null;
    let cancelled = false;
    const onChange = () => {
      if (status) setPermission(toPermission(status.state));
    };
    navigator.permissions
      .query({ name: "camera" as PermissionName })
      .then((result) => {
        if (cancelled) return;
        status = result;
        setPermission(toPermission(result.state));
        result.addEventListener("change", onChange);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      status?.removeEventListener("change", onChange);
    };
  }, [supported]);

  const grantConsent = useCallback(() => setConsentGranted(true), []);

  /** Record one settled attempt so the caller can report the real outcome. */
  const settle = useCallback(
    (
      reason: CameraOpenOutcome["reason"],
      ok: boolean,
      kind: CameraErrorKind | null,
      message: string | null,
    ): CameraOpenOutcome => {
      outcomeSeq.current += 1;
      const outcome: CameraOpenOutcome = {
        seq: outcomeSeq.current,
        reason,
        ok,
        errorKind: kind,
        message,
      };
      setLastOpen(outcome);
      return outcome;
    },
    [],
  );

  /** Open a stream for the given direction or device, replacing any other. */
  const startStream = useCallback(
    async (
      facing: CameraFacing,
      device: string | null,
      reason: CameraOpenOutcome["reason"],
    ): Promise<CameraOpenOutcome | null> => {
      if (!consentGranted) return null;
      if (!supported) {
        setError(MISSING_MESSAGE);
        setErrorKind("missing");
        return settle(reason, false, "missing", MISSING_MESSAGE);
      }
      setError(null);
      setErrorKind(null);
      setStarting(true);
      stopStream();
      try {
        // A known-empty device list is re-checked before giving up.
        if (cameraAvailable === false && (await refreshDevices()) === 0) {
          setError(MISSING_MESSAGE);
          setErrorKind("missing");
          return settle(reason, false, "missing", MISSING_MESSAGE);
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: device
            ? { deviceId: { exact: device } }
            : { facingMode: { ideal: facing } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setActive(true);
        setPermission("granted");
        // Labels are only exposed after permission, so list devices now.
        await refreshDevices();
        return settle(reason, true, null, null);
      } catch (cause) {
        const described = describeCameraError(cause);
        setError(described.message);
        setErrorKind(described.kind);
        if (described.kind === "denied") setPermission("denied");
        if (described.kind === "missing") setCameraAvailable(false);
        stopStream();
        return settle(reason, false, described.kind, described.message);
      } finally {
        setStarting(false);
      }
    },
    [
      consentGranted,
      supported,
      stopStream,
      cameraAvailable,
      refreshDevices,
      settle,
    ],
  );

  const openCamera = useCallback(
    () => startStream(facingMode, deviceId, "open"),
    [startStream, facingMode, deviceId],
  );

  const closeCamera = useCallback(() => {
    stopStream();
  }, [stopStream]);

  const switchCamera = useCallback(
    async (facing?: CameraFacing) => {
      const next: CameraFacing =
        facing ?? (facingMode === "environment" ? "user" : "environment");
      setFacingMode(next);
      setDeviceId(null);
      if (active) await startStream(next, null, "switch");
    },
    [facingMode, active, startStream],
  );

  const selectDevice = useCallback(
    async (id: string) => {
      setDeviceId(id);
      if (active) await startStream(facingMode, id, "switch");
    },
    [active, startStream, facingMode],
  );

  const captureFrame = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current;
    if (!video || !active) return null;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (width === 0 || height === 0) return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(video, 0, 0, width, height);
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9);
    });
  }, [active]);

  /**
   * Capture one photo at the camera's full resolution, keeping the original
   * image and its metadata (size, type, byte size, capture time and facing).
   */
  const capturePhoto = useCallback(async (): Promise<CapturedPhoto | null> => {
    const video = videoRef.current;
    if (!video || !active) return null;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (width === 0 || height === 0) return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const capturedAtMs = Date.now();
    context.drawImage(video, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92);
    });
    if (!blob) return null;
    return {
      blob,
      width,
      height,
      mimeType: blob.type || "image/jpeg",
      byteSize: blob.size,
      capturedAtMs,
      facingMode,
    };
  }, [active, facingMode]);

  return {
    cameraSupported: supported,
    cameraAvailable,
    permission,
    consentGranted,
    grantConsent,
    active,
    starting,
    error,
    errorKind,
    lastOpen,
    facingMode,
    deviceId,
    devices,
    canSwitch: devices.filter((d) => d.deviceId).length > 1,
    openCamera,
    closeCamera,
    switchCamera,
    selectDevice,
    captureFrame,
    capturePhoto,
    videoRef,
  };
}
