import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { FutureConcept } from "@/backend";
import {
  cancelDiscoveryNarration,
  releaseDiscoveryNarration,
  speakDiscoveryLine,
  usePresentationRegistration,
} from "@/components/os/tour/useTourNarration";
import {
  EXHIBITION_CLOSING,
  EXHIBITION_OPENING,
  scriptedConcept,
  splitSentences,
} from "@/components/os/welcome/exhibitionScript";
import { cleanPlainText } from "@/lib/cleanText";

/**
 * SOV — the narrated Explore the Future sequence.
 *
 * The Opening, the ten saved Future Concepts in script order, then the three
 * Closing beats. Each narration is split into sentences and Kin speaks them
 * one at a time through the one narration engine; the caption's current
 * sentence advances on each sentence's speech-completion `onDone`, so the
 * words on screen follow the voice. A concept moves on only after its last
 * sentence plus a short settle pause. Every play bumps a run token, so a
 * callback or settle timer from an earlier sentence, concept or run is
 * ignored. A question or Pause stops at the current sentence and Resume
 * continues from that sentence. After the Closing nothing starts on its own.
 */

export type ConceptPlayback =
  | "idle"
  | "playing"
  | "paused"
  | "interrupted"
  | "finished";

/** The pause after a concept's narration so the image can be appreciated. */
const SETTLE_MS = 2_500;
/** The shorter pause between the Opening and the first concept. */
const OPENING_SETTLE_MS = 1_200;
/** Exhibition lines wait for a starting voice before speaking. */
const LINE_OPTIONS = { waitForVoice: true } as const;
const OPENING_SENTENCES = splitSentences(EXHIBITION_OPENING);
const CLOSING_SENTENCES = EXHIBITION_CLOSING.flatMap(splitSentences);
const CLOSING_TEXT = EXHIBITION_CLOSING.join(" ");

function plain(text: string): string {
  return cleanPlainText(text) || text;
}

/** The title shown and spoken for a concept: the script's, else the backend's. */
export function conceptTitle(concept: FutureConcept): string {
  return scriptedConcept(concept.id)?.title ?? plain(concept.title);
}

/** Kin's narration of one concept, word for word: `${title}. ${line}`. */
export function conceptNarration(concept: FutureConcept): string {
  const line = scriptedConcept(concept.id)?.line ?? plain(concept.description);
  return `${conceptTitle(concept)}. ${line}`;
}

export interface FutureConceptSequence {
  index: number;
  total: number;
  status: ConceptPlayback;
  /** Whether the Opening is what plays now. */
  opening: boolean;
  concept: FutureConcept | null;
  /** The full narration Kin is delivering now (matches the concept). */
  caption: string | null;
  /** The caption split into the sentences Kin speaks one at a time. */
  sentences: string[];
  /** The sentence being spoken now (or where a pause or question stopped). */
  sentenceIndex: number;
  /** Increases on every concept change, for hosts clearing stale replies. */
  changeSeq: number;
  start: (index?: number) => void;
  pause: () => void;
  /** A visitor question: progression stops at the current sentence. */
  interrupt: (options?: { visitorSpeaking?: boolean }) => void;
  resume: () => void;
  next: () => void;
  previous: () => void;
  restart: () => void;
  stop: () => void;
}

export function useFutureConceptSequence(
  concepts: FutureConcept[],
  cancelVoiceNarration?: () => void,
): FutureConceptSequence {
  const total = concepts.length;
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<ConceptPlayback>("idle");
  const [caption, setCaption] = useState<string | null>(null);
  const [sentences, setSentences] = useState<string[]>([]);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [changeSeq, setChangeSeq] = useState(0);
  const [opening, setOpening] = useState(false);

  const tokenRef = useRef(0);
  const statusRef = useRef<ConceptPlayback>("idle");
  const indexRef = useRef(0);
  const sentenceRef = useRef(0);
  /** The Opening is playing now. */
  const openingRef = useRef(false);
  /** The Opening has been delivered (or skipped) in this run. */
  const openedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const cancelLineRef = useRef<(() => void) | null>(null);
  const conceptsRef = useRef(concepts);
  conceptsRef.current = concepts;
  const cancelVoiceRef = useRef(cancelVoiceNarration);
  cancelVoiceRef.current = cancelVoiceNarration;

  const setPlayback = useCallback((next: ConceptPlayback) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  /** Stop the one narration and the one settle timer; drop late callbacks. */
  const halt = useCallback((release = false) => {
    tokenRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const cancel = cancelLineRef.current;
    cancelLineRef.current = null;
    if (release) {
      releaseDiscoveryNarration();
      return;
    }
    cancel?.();
    cancelDiscoveryNarration();
    cancelVoiceRef.current?.();
  }, []);

  const showOpening = useCallback((on: boolean) => {
    openingRef.current = on;
    setOpening(on);
  }, []);

  /**
   * Speak `list` sentence by sentence from `from`; each sentence's completion
   * advances the caption to the next, and the last one calls `onComplete`.
   */
  const speakSentences = useCallback(
    (
      list: string[],
      from: number,
      token: number,
      expect: ConceptPlayback,
      onComplete?: () => void,
    ) => {
      const step = (at: number) => {
        sentenceRef.current = at;
        setSentenceIndex(at);
        let done = false;
        const cancel = speakDiscoveryLine(
          list[at],
          () => {
            done = true;
            if (tokenRef.current !== token || statusRef.current !== expect)
              return;
            cancelLineRef.current = null;
            if (at + 1 < list.length) step(at + 1);
            else onComplete?.();
          },
          LINE_OPTIONS,
        );
        if (!done && tokenRef.current === token) cancelLineRef.current = cancel;
      };
      step(Math.min(Math.max(0, from), list.length - 1));
    },
    [],
  );

  const finish = useCallback(() => {
    halt();
    const token = tokenRef.current;
    showOpening(false);
    setPlayback("finished");
    setCaption(CLOSING_TEXT);
    setSentences(CLOSING_SENTENCES);
    setChangeSeq((n) => n + 1);
    // The three beats are spoken once, in order; nothing follows them.
    speakSentences(CLOSING_SENTENCES, 0, token, "finished");
  }, [halt, setPlayback, showOpening, speakSentences]);

  const play = useCallback(
    (target: number, fromSentence = 0) => {
      const list = conceptsRef.current;
      if (list.length === 0) return;
      const at = Math.min(Math.max(0, target), list.length - 1);
      halt();
      const token = tokenRef.current;
      indexRef.current = at;
      setIndex(at);
      setPlayback("playing");
      setChangeSeq((n) => n + 1);
      // The Opening comes first in every run.
      const isOpening = !openedRef.current;
      showOpening(isOpening);
      const text = isOpening ? EXHIBITION_OPENING : conceptNarration(list[at]);
      const parts = isOpening ? OPENING_SENTENCES : splitSentences(text);
      setCaption(text);
      setSentences(parts);
      speakSentences(parts, fromSentence, token, "playing", () => {
        if (isOpening) openedRef.current = true;
        timerRef.current = window.setTimeout(
          () => {
            timerRef.current = null;
            if (tokenRef.current !== token || statusRef.current !== "playing")
              return;
            if (isOpening) playRef.current(at);
            else if (at >= conceptsRef.current.length - 1) finish();
            else playRef.current(at + 1);
          },
          isOpening ? OPENING_SETTLE_MS : SETTLE_MS,
        );
      });
    },
    [halt, setPlayback, finish, showOpening, speakSentences],
  );
  const playRef = useRef(play);
  playRef.current = play;

  const pause = useCallback(() => {
    if (statusRef.current !== "playing") return;
    halt();
    setPlayback("paused");
  }, [halt, setPlayback]);

  const interrupt = useCallback(
    (options?: { visitorSpeaking?: boolean }) => {
      if (statusRef.current !== "playing") return;
      halt(options?.visitorSpeaking === true);
      setPlayback("interrupted");
    },
    [halt, setPlayback],
  );

  // Resume continues from the sentence the pause or question stopped at.
  const resume = useCallback(() => {
    const current = statusRef.current;
    if (current === "paused" || current === "interrupted")
      play(indexRef.current, sentenceRef.current);
  }, [play]);

  const next = useCallback(() => {
    if (statusRef.current === "finished") return;
    // Next during the Opening skips to the concept it introduces.
    if (openingRef.current) {
      openedRef.current = true;
      play(indexRef.current);
    } else if (indexRef.current >= conceptsRef.current.length - 1) finish();
    else play(indexRef.current + 1);
  }, [play, finish]);

  const previous = useCallback(() => {
    if (openingRef.current) return;
    if (statusRef.current === "finished") play(indexRef.current);
    else play(indexRef.current - 1);
  }, [play]);

  const start = useCallback((at = 0) => play(at), [play]);
  const restart = useCallback(() => {
    openedRef.current = false;
    play(0);
  }, [play]);

  const stop = useCallback(() => {
    halt();
    openedRef.current = false;
    showOpening(false);
    indexRef.current = 0;
    sentenceRef.current = 0;
    setIndex(0);
    setCaption(null);
    setSentences([]);
    setSentenceIndex(0);
    setPlayback("idle");
    setChangeSeq((n) => n + 1);
  }, [halt, setPlayback, showOpening]);

  // Leaving the Exhibition stops everything this sequence started.
  useEffect(
    () => () => {
      tokenRef.current += 1;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      cancelLineRef.current?.();
    },
    [],
  );

  const concept =
    total > 0 ? (concepts[Math.min(index, total - 1)] ?? null) : null;

  // The concept sequence is a presentation: the shared voice is output-only
  // while it plays, so background speech cannot interrupt the script. A
  // question (or pause) stops at the current sentence, keeping progress.
  usePresentationRegistration(
    "exhibition-concepts",
    status === "playing" || status === "paused" || status === "interrupted",
    status !== "playing",
    interrupt,
  );

  return useMemo(
    () => ({
      index,
      total,
      status,
      opening,
      concept,
      caption,
      sentences,
      sentenceIndex,
      changeSeq,
      start,
      pause,
      interrupt,
      resume,
      next,
      previous,
      restart,
      stop,
    }),
    [
      index,
      total,
      status,
      opening,
      concept,
      caption,
      sentences,
      sentenceIndex,
      changeSeq,
      start,
      pause,
      interrupt,
      resume,
      next,
      previous,
      restart,
      stop,
    ],
  );
}
