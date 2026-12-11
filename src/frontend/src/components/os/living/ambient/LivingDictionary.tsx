import {
  BookOpen,
  BookmarkCheck,
  BookmarkPlus,
  LoaderCircle,
  Pause,
  Snail,
  Volume2,
  X,
} from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { LanguageClassification } from "@/backend";
import {
  DICTIONARY_NORMAL_RATE,
  DICTIONARY_SLOW_RATE,
  type DictionaryVoicing,
  type LivingDictionaryWord,
} from "@/hooks/useConversationController";

/**
 * The Living Mode dictionary: the word Kin is teaching, shown on the word
 * stage as one frosted card (a slim strip while an app is open). The
 * target-language phrase is the hero with its meaning underneath.
 * Verification follows the directive's verified flag and classification, the
 * authentic speaker recording is always preferred, and the approximation
 * label appears only on unverified content.
 */

type Verify = "verified" | "reviewed" | "unverified";

const UNAVAILABLE_HINT = "Speaker recording unavailable — Kin says it instead.";
/** How long a speaker recording may load; matches the controller's 8s fetch. */
const RECORDING_TIMEOUT_MS = 8_000;

const VERIFY_CHIP: Record<Verify, string> = {
  verified: "Verified",
  reviewed: "Community-reviewed",
  unverified: "Unverified",
};

/** Readable language name for a code, or the text Kin provided. */
export function languageName(language: string): string {
  const code = language.trim();
  try {
    const names = new Intl.DisplayNames(undefined, { type: "language" });
    const name = names.of(code);
    if (name && name.toLowerCase() !== code.toLowerCase()) return name;
  } catch {
    // Not a language code: show what Kin provided.
  }
  return code;
}

/**
 * The directive's verified flag marks community-approved entries; other
 * community classifications need an archive entry; all else is unverified.
 */
function verifyOf(word: LivingDictionaryWord): Verify {
  if (word.verified) return "verified";
  if (word.entryId === null) return "unverified";
  switch (word.classification) {
    case LanguageClassification.corrected:
    case LanguageClassification.contributed:
      return "reviewed";
    default:
      return "unverified";
  }
}

function sourceOf(word: LivingDictionaryWord, verify: Verify): string {
  if (verify === "unverified")
    return "Suggested by Kin · not checked by a language keeper";
  if (word.classification === LanguageClassification.corrected)
    return "Corrected by the community's language custodians";
  if (verify === "reviewed")
    return "Shared by a community member · reviewed by custodians";
  return "From the community language archive";
}

function Action({
  label,
  ariaLabel,
  ocid,
  onClick,
  disabled,
  pressed,
  active,
  children,
}: {
  label: string;
  ariaLabel: string;
  ocid: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="sov-lex-action"
      data-labelled="true"
      data-active={active ? "true" : undefined}
      aria-pressed={pressed}
      aria-label={ariaLabel}
      title={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      data-ocid={ocid}
    >
      {children}
      <span className="sov-lex-action-label" aria-hidden="true">
        {label}
      </span>
    </button>
  );
}

export default function LivingDictionary({
  word,
  saving,
  onListen,
  onRepeatSlowly,
  onSave,
  onExplore,
  onDismiss,
}: {
  word: LivingDictionaryWord;
  saving: boolean;
  /** Kin voices the phrase when there is no playable speaker recording. */
  onListen: () => DictionaryVoicing;
  onRepeatSlowly: () => DictionaryVoicing;
  onSave: () => void;
  onExplore: () => void;
  onDismiss: () => void;
}) {
  const verify = verifyOf(word);
  const url = useMemo(
    () => word.recording?.getDirectURL() ?? null,
    [word.recording],
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playedSeqRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [recordingFailed, setRecordingFailed] = useState(false);

  // Latest approximation callbacks, read when a recording fails mid-play.
  const voicingRef = useRef({ onListen, onRepeatSlowly });
  voicingRef.current = { onListen, onRepeatSlowly };

  const stop = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(null);
  }, []);

  /** The speaker recording is unavailable: Kin speaks its approximation. */
  const fallBack = useCallback((rate: number) => {
    audioRef.current = null;
    setPlaying(null);
    setRecordingFailed(true);
    const voicing =
      rate === DICTIONARY_NORMAL_RATE
        ? voicingRef.current.onListen()
        : voicingRef.current.onRepeatSlowly();
    setHint(
      voicing === "typed"
        ? `${UNAVAILABLE_HINT} It is spoken in a voice conversation.`
        : UNAVAILABLE_HINT,
    );
  }, []);

  const play = useCallback(
    (rate: number) => {
      if (!url) return;
      audioRef.current?.pause();
      const audio = new Audio(url);
      audio.playbackRate = rate;
      audio.preservesPitch = true;
      let failed = false;
      const fail = () => {
        if (failed || audioRef.current !== audio) return;
        failed = true;
        fallBack(rate);
      };
      audio.onended = () => setPlaying(null);
      audio.onerror = fail;
      audioRef.current = audio;
      setHint(null);
      setPlaying(rate);
      audio.play().catch((error: unknown) => {
        // A pause before playback starts is a deliberate stop, not a failure.
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        fail();
      });
    },
    [url, fallBack],
  );

  // Kin's slow repeat replays the speaker recording once, at the slow rate.
  useEffect(() => {
    if (!url || recordingFailed || word.speakRate === DICTIONARY_NORMAL_RATE)
      return;
    if (playedSeqRef.current === word.seq) return;
    playedSeqRef.current = word.seq;
    play(word.speakRate);
  }, [url, recordingFailed, word.seq, word.speakRate, play]);

  useEffect(() => () => audioRef.current?.pause(), []);

  // Each new word starts without a stale hint, playback or failed recording.
  const wordKey = `${word.entryId?.toString() ?? ""}|${word.term}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new word resets the card
  useEffect(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(null);
    setHint(null);
    setRecordingFailed(false);
  }, [wordKey]);

  const loading = word.hasRecording && !url && !recordingFailed;

  // A recording that never arrives must not leave Listen disabled forever.
  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => {
      setRecordingFailed(true);
      setHint(UNAVAILABLE_HINT);
    }, RECORDING_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [loading]);

  const playable = url !== null && !recordingFailed;

  const approximate = (voicing: DictionaryVoicing) =>
    setHint(
      voicing === "typed"
        ? "Kin says it aloud in a voice conversation."
        : recordingFailed
          ? UNAVAILABLE_HINT
          : null,
    );

  const listen = () => {
    if (playable) {
      if (playing === DICTIONARY_NORMAL_RATE) stop();
      else play(DICTIONARY_NORMAL_RATE);
      return;
    }
    approximate(onListen());
  };

  const repeat = () => {
    if (playable) {
      play(DICTIONARY_SLOW_RATE);
      return;
    }
    approximate(onRepeatSlowly());
  };

  const language = word.language.trim();
  const dialect = word.dialect.trim();
  const translation = word.translation.trim();
  const meaning = word.meaning.trim();
  const pronunciation = word.pronunciation.trim();
  // Kin's own voicing is labelled only on unverified content.
  const approximation =
    verify === "unverified" &&
    ((!word.hasRecording && !url) || recordingFailed);
  // Long phrases step down so the hero never clips on a phone.
  const termSize =
    word.term.length > 40
      ? "text-[clamp(1.75rem,7vw,3.25rem)]"
      : word.term.length > 16
        ? "text-[clamp(2.25rem,10vw,5rem)]"
        : "";
  const primary = translation || meaning;

  return (
    <section
      className="sov-glass-panel sov-lex-card pointer-events-auto w-full max-w-md min-w-0"
      aria-label={`Dictionary: ${word.term}`}
      data-ocid="living.dictionary.card"
      data-verify={verify}
    >
      <div className="sov-lex px-0">
        <p className="sov-lex-source" data-ocid="living.dictionary.source">
          {sourceOf(word, verify)}
        </p>
        <div className="sov-lex-body">
          <span
            className={`sov-lex-word max-w-full ${termSize}`}
            key={word.seq}
            lang={language || undefined}
            data-ocid="living.dictionary.term"
          >
            {word.term}
          </span>
          {primary ? (
            <p
              className="sov-lex-meaning sov-lex-translation font-medium"
              data-ocid="living.dictionary.meaning"
            >
              {primary}
            </p>
          ) : null}
          {meaning && meaning !== primary ? (
            <p className="sov-lex-meaning sov-lex-detail">{meaning}</p>
          ) : null}
          {pronunciation ? (
            <p
              className="sov-lex-pron"
              data-ocid="living.dictionary.pronunciation"
            >
              <span className="sov-lex-pron-label">Pronunciation</span>{" "}
              {pronunciation}
            </p>
          ) : null}
          <div className="sov-lex-chips">
            {language ? (
              <span className="sov-lex-chip sov-lex-chip-extra">
                {languageName(language)}
              </span>
            ) : null}
            {dialect ? (
              <span className="sov-lex-chip sov-lex-chip-extra">{dialect}</span>
            ) : null}
            <span
              className="sov-lex-chip"
              data-verify={verify}
              data-ocid="living.dictionary.verification"
            >
              {VERIFY_CHIP[verify]}
            </span>
          </div>
        </div>
        {hint ? (
          <output
            className="sov-lex-pron"
            data-ocid="living.dictionary.error_state"
          >
            {hint}
          </output>
        ) : null}
        <div className="sov-lex-actions">
          <Action
            label="Listen"
            ariaLabel={
              loading
                ? "Speaker recording is loading"
                : playable
                  ? playing === DICTIONARY_NORMAL_RATE
                    ? "Stop the speaker recording"
                    : "Listen to the speaker recording"
                  : "Listen — spoken by Kin"
            }
            ocid="living.dictionary.play_button"
            onClick={listen}
            disabled={loading}
            pressed={playing === DICTIONARY_NORMAL_RATE}
          >
            {loading ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : playing === DICTIONARY_NORMAL_RATE ? (
              <Pause aria-hidden="true" />
            ) : (
              <Volume2 aria-hidden="true" />
            )}
          </Action>
          <Action
            label="Repeat"
            ariaLabel={
              playable
                ? "Repeat the speaker recording slowly"
                : "Repeat slowly — spoken by Kin"
            }
            ocid="living.dictionary.repeat_button"
            onClick={repeat}
            disabled={loading}
            active={playing === DICTIONARY_SLOW_RATE}
          >
            <Snail aria-hidden="true" />
          </Action>
          <Action
            label={word.saved ? "Saved" : "Save"}
            ariaLabel={
              word.saved
                ? "Saved to my vocabulary"
                : saving
                  ? "Saving to my vocabulary"
                  : "Save to my vocabulary"
            }
            ocid="living.dictionary.save_button"
            onClick={() => {
              if (!word.saved) onSave();
            }}
            disabled={saving}
            pressed={word.saved}
          >
            {saving ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : word.saved ? (
              <BookmarkCheck aria-hidden="true" />
            ) : (
              <BookmarkPlus aria-hidden="true" />
            )}
          </Action>
          <Action
            label="Explore"
            ariaLabel={
              word.entryId !== null
                ? `Explore ${word.term} in Living Languages`
                : "Explore Living Languages"
            }
            ocid="living.dictionary.explore_button"
            onClick={() => {
              stop();
              onExplore();
            }}
          >
            <BookOpen aria-hidden="true" />
          </Action>
          <Action
            label="Dismiss"
            ariaLabel="Dismiss word"
            ocid="living.dictionary.close_button"
            onClick={() => {
              stop();
              onDismiss();
            }}
          >
            <X aria-hidden="true" />
          </Action>
        </div>
        {approximation ? (
          <p
            className="sov-lex-approx"
            data-ocid="living.dictionary.approximation"
          >
            Approximation by Kin
          </p>
        ) : null}
      </div>
    </section>
  );
}
