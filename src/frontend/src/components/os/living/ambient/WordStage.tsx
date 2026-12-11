import { useEffect, useState } from "react";

import type { CinematicPhrase, TypographyMood } from "@/backend";
import {
  Masked,
  RevealControl,
} from "@/components/os/living/ambient/ExhibitionMasking";
import LivingDictionary, {
  languageName,
} from "@/components/os/living/ambient/LivingDictionary";
import type { LivingDictionaryWord } from "@/hooks/useConversationController";
import { useSharedConversation } from "@/hooks/useSharedConversation";

/**
 * The reserved word stage above the captions. It shows Kin's cinematic
 * phrases one at a time — each emerges, evolves, holds and fades — and
 * otherwise the welcome on arrival. The stage reserves its height, so words
 * never move Kin, the captions or the dock, and it never takes pointer input
 * except for the small translation and reveal controls.
 */

/** At most this many phrases play from one result. */
export const MAX_PHRASES = 3;

const EMERGE_MS = 1300;
const HOLD_MS = 2600;
const FADE_MS = 1100;

type Phase = "emerge" | "evolve" | "hold" | "fade";

type HeroLength = "short" | "medium" | "long";

/**
 * The hero size tier for a phrase, from its character and word counts, so
 * long phrases step down instead of breaking words mid-word.
 */
export function heroLength(text: string): HeroLength {
  const trimmed = text.trim();
  const chars = trimmed.length;
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const longestWord = trimmed
    .split(/\s+/)
    .reduce((max, w) => Math.max(max, w.length), 0);
  if (chars <= 14 && words <= 2 && longestWord <= 10) return "short";
  if (chars <= 36 && words <= 6 && longestWord <= 14) return "medium";
  return "long";
}

function Phrase({
  phrase,
  phase,
  mood,
}: {
  phrase: CinematicPhrase;
  phase: Phase;
  mood: TypographyMood | undefined;
}) {
  const [showTranslation, setShowTranslation] = useState(false);
  const language = phrase.language?.trim();
  const translation = phrase.translation?.trim();
  return (
    <div
      className="sov-word"
      data-kind="phrase"
      data-phase={phase}
      data-mood={mood}
      data-uncertain={phrase.uncertain ? "true" : "false"}
      data-ocid="living.ambient.phrase"
    >
      {language ? (
        <span className="sov-word-lang">{languageName(language)}</span>
      ) : null}
      <span
        className="sov-word-text sov-hero-tier"
        data-length={heroLength(phrase.text)}
        lang={language || undefined}
      >
        {phrase.text}
      </span>
      {phrase.uncertain ? (
        <span className="sov-word-uncertain">Rendering may be uncertain</span>
      ) : null}
      {translation ? (
        showTranslation ? (
          <span className="sov-word-translation">{translation}</span>
        ) : (
          <button
            type="button"
            onClick={() => setShowTranslation(true)}
            data-ocid="living.ambient.translation_button"
            className="sov-reveal pointer-events-auto text-xs"
          >
            Show translation
          </button>
        )
      ) : null}
    </div>
  );
}

export default function WordStage({
  phrases,
  playKey,
  mood,
  enabled,
  greetingName,
  welcomeLine,
  showGreeting,
  onExplore,
}: {
  phrases: CinematicPhrase[];
  /** Changes with each new ambience so the phrases replay. */
  playKey: number;
  mood: TypographyMood | undefined;
  /** Dynamic visuals; when off no cinematic phrases are shown. */
  enabled: boolean;
  greetingName: string | null;
  welcomeLine: string | null;
  /** Whether the arrival greeting may show (no conversation yet). */
  showGreeting: boolean;
  /**
   * Open the Living Languages archive at the word's entry. Defaults to the
   * shared conversation's in-place archive request.
   */
  onExplore?: (word: LivingDictionaryWord) => void;
}) {
  const list = enabled ? phrases.slice(0, MAX_PHRASES) : [];
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("emerge");
  const [done, setDone] = useState(false);
  const count = list.length;

  // A new ambience restarts the sequence from its first phrase.
  // biome-ignore lint/correctness/useExhaustiveDependencies: playKey restarts the sequence
  useEffect(() => {
    setIndex(0);
    setPhase("emerge");
    setDone(false);
  }, [playKey]);

  useEffect(() => {
    if (count === 0 || done) return;
    const wait =
      phase === "emerge"
        ? EMERGE_MS
        : phase === "evolve"
          ? EMERGE_MS * 0.7
          : phase === "hold"
            ? HOLD_MS
            : FADE_MS;
    const timer = window.setTimeout(() => {
      if (phase === "emerge") setPhase("evolve");
      else if (phase === "evolve") setPhase("hold");
      else if (phase === "hold") setPhase("fade");
      else if (index + 1 < count) {
        setIndex(index + 1);
        setPhase("emerge");
      } else setDone(true);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [phase, index, count, done]);

  const current = count > 0 && !done ? list[Math.min(index, count - 1)] : null;
  const { controller } = useSharedConversation();
  const word = controller.dictionaryWord;
  const hasWord = word !== null;

  // One persistent surface: a word card replaces the phrase sequence, so
  // outdated phrases never resurface when the card is dismissed.
  useEffect(() => {
    if (hasWord) setDone(true);
  }, [hasWord]);

  const content = word
    ? "dictionary"
    : current
      ? "phrase"
      : showGreeting
        ? "greeting"
        : "empty";

  return (
    <div
      className="sov-word-stage grid-cols-[minmax(0,1fr)]"
      data-mood={mood}
      data-content={content}
      data-ocid="living.word_stage"
      aria-live="polite"
    >
      {word ? (
        <LivingDictionary
          word={word}
          saving={controller.dictionarySaving}
          onListen={controller.listenDictionaryWord}
          onRepeatSlowly={controller.repeatDictionaryWordSlowly}
          onSave={controller.saveDictionaryWord}
          onExplore={() =>
            onExplore
              ? onExplore(word)
              : controller.openLanguageArchive(word.nationId, word.entryId)
          }
          onDismiss={controller.dismissDictionaryWord}
        />
      ) : current ? (
        <Phrase
          key={`${playKey}-${index.toString()}`}
          phrase={current}
          phase={phase}
          mood={mood}
        />
      ) : showGreeting ? (
        <div
          className="sov-word"
          data-kind="greeting"
          data-phase="emerge"
          data-ocid="living.ambient.greeting"
        >
          <span
            className="sov-word-text sov-hero-tier"
            data-length={heroLength(
              greetingName ? `Welcome, ${greetingName}` : "Welcome",
            )}
          >
            {greetingName ? (
              <>
                Welcome,{" "}
                <span className="sov-word-em">
                  <Masked label="Name hidden">{greetingName}</Masked>
                </span>
              </>
            ) : (
              "Welcome"
            )}
          </span>
          {welcomeLine ? (
            <span className="sov-word-translation">
              <Masked label="Profile detail hidden">{welcomeLine}</Masked>
            </span>
          ) : null}
          <span className="pointer-events-auto">
            <RevealControl />
          </span>
        </div>
      ) : null}
    </div>
  );
}
