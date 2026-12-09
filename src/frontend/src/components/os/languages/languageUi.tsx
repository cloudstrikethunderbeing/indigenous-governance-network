import { Principal } from "@icp-sdk/core/principal";
import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";

import {
  type LanguageAccessLevel,
  LanguageClassification,
  type LanguageEntry,
  LanguageEntryStatus,
} from "@/backend";
import { timestampToDate } from "@/hooks/useProductivity";

/** Verification chip tone and plain label for each classification. */
const VERIFY: Record<
  LanguageClassification,
  { tone: "verified" | "contributed" | "ai" | "corrected"; label: string }
> = {
  [LanguageClassification.verified]: { tone: "verified", label: "Verified" },
  [LanguageClassification.contributed]: {
    tone: "contributed",
    label: "Contributed",
  },
  [LanguageClassification.aiGenerated]: { tone: "ai", label: "AI suggested" },
  [LanguageClassification.corrected]: { tone: "corrected", label: "Corrected" },
};

export function VerifyChip({
  classification,
}: {
  classification: LanguageClassification;
}) {
  const v = VERIFY[classification];
  return (
    <span className="sov-lex-chip" data-verify={v.tone}>
      {v.label}
    </span>
  );
}

/** A plain status label for anything other than an approved entry. */
export function statusLabel(status: LanguageEntryStatus): string | null {
  switch (status) {
    case LanguageEntryStatus.pendingReview:
      return "Awaiting review";
    case LanguageEntryStatus.restricted:
      return "Restricted";
    case LanguageEntryStatus.withdrawn:
      return "Withdrawn";
    case LanguageEntryStatus.approved:
      return null;
  }
}

export function accessLabel(level: LanguageAccessLevel): string {
  switch (level.__kind__) {
    case "private":
      return "Private";
    case "communityOnly":
      return "Community only";
    case "restricted":
      return `Named members (${level.restricted.length})`;
    case "public":
      return "Public";
  }
}

export function formatWhen(ts: bigint): string {
  const date = timestampToDate(ts);
  return date
    ? date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "Unknown date";
}

export function errorText(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Parse comma or line separated member IDs; null when any is invalid. */
export function parsePrincipals(text: string): Principal[] | null {
  const parts = text
    .split(/[\s,]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  try {
    return parts.map((p) => Principal.fromText(p));
  } catch {
    return null;
  }
}

export const FIELD_CLASS = "min-h-11 bg-background/60";

/** Play the entry's authentic recording, when it has one. */
export function RecordingButton({
  entry,
  ocid,
}: {
  entry: LanguageEntry;
  ocid: string;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!entry.recording) return null;

  const toggle = () => {
    const audio = ref.current;
    if (!audio) return;
    if (audio.paused) {
      setFailed(false);
      void audio.play().catch(() => {
        setPlaying(false);
        setFailed(true);
      });
    } else {
      audio.pause();
    }
  };

  return (
    <>
      <audio
        ref={ref}
        src={entry.recording.getDirectURL()}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setFailed(true)}
      >
        <track kind="captions" />
      </audio>
      <button
        type="button"
        className="sov-lex-action"
        aria-pressed={playing}
        aria-label={
          failed
            ? `Recording of ${entry.term} could not play — try again`
            : playing
              ? `Pause recording of ${entry.term}`
              : `Play recording of ${entry.term}`
        }
        data-ocid={ocid}
        onClick={toggle}
      >
        {playing ? <Pause /> : <Play />}
      </button>
    </>
  );
}
