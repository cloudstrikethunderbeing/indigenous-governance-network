import type { ReactNode } from "react";

import { StructuredVisualView } from "@/components/os/living/ConversationSurface";
import LivingDictionary from "@/components/os/living/ambient/LivingDictionary";
import type { ConversationController } from "@/hooks/useConversationController";
import { cleanMessageText } from "@/lib/cleanText";

/** One caption line for a speaker (shared by the Living canvas and the orb). */
export function Caption({
  speaker,
  label,
  children,
  ocid,
}: {
  speaker: "you" | "kin";
  label: string;
  children: ReactNode;
  ocid: string;
}) {
  return (
    <p
      className="sov-caption break-words"
      data-speaker={speaker}
      data-ocid={ocid}
    >
      <span className="sov-caption-speaker">{label}</span>
      {children}
    </p>
  );
}

/** The live or latest exchange, from the one shared controller's state. */
export function latestExchange(controller: ConversationController): {
  user: string;
  kin: string;
  live: boolean;
} {
  const { voice } = controller;
  const researching =
    controller.researchStep === "searching" ||
    controller.researchStep === "reading";
  const liveTurn =
    voice.active &&
    voice.liveTurn &&
    !voice.liveTurn.stored &&
    (voice.liveTurn.user || voice.liveTurn.assistant)
      ? voice.liveTurn
      : null;
  if (liveTurn) {
    return {
      user: liveTurn.user,
      // While research really runs, Kin's partial words are held back.
      kin: researching ? "" : liveTurn.assistant,
      live: true,
    };
  }
  const turns = controller.turnViews;
  const answer = controller.latestAnswer;
  if (answer) {
    const newerStored = turns.some(
      (turn) =>
        turn.speaker === "sidekick" &&
        (answer.afterTurnId === null || turn.id > answer.afterTurnId),
    );
    if (!newerStored)
      return { user: answer.userText, kin: answer.text, live: false };
  }
  let user = "";
  let kin = "";
  for (let i = turns.length - 1; i >= 0; i--) {
    const turn = turns[i];
    if (!kin && turn.speaker === "sidekick") kin = turn.text;
    if (!user && turn.speaker === "user") user = turn.text;
    if (kin && user) break;
  }
  return { user, kin, live: false };
}

/**
 * The shared conversation view: the live or latest caption, the one active
 * visual and the current Living Languages word card, all rendered from the
 * one shared controller — never a second conversation.
 */
export function KinConversationView({
  controller,
  ocidPrefix = "kin_view",
}: {
  controller: ConversationController;
  ocidPrefix?: string;
}) {
  const exchange = latestExchange(controller);
  const userText = cleanMessageText(exchange.user);
  const kinText = cleanMessageText(exchange.kin);
  const visual = controller.activeVisual;
  const word = controller.dictionaryWord;
  const empty = !userText && !kinText && !visual && !word;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {userText || kinText ? (
        <div className="sov-captions" aria-live="polite">
          {userText ? (
            <Caption
              speaker="you"
              label="You"
              ocid={`${ocidPrefix}.you_caption`}
            >
              {userText}
            </Caption>
          ) : null}
          {kinText ? (
            <Caption
              speaker="kin"
              label={controller.kinName || "Kin"}
              ocid={`${ocidPrefix}.kin_caption`}
            >
              {kinText}
            </Caption>
          ) : null}
        </div>
      ) : null}
      {word ? (
        <LivingDictionary
          word={word}
          saving={controller.dictionarySaving}
          onListen={controller.listenDictionaryWord}
          onRepeatSlowly={controller.repeatDictionaryWordSlowly}
          onSave={controller.saveDictionaryWord}
          onExplore={() =>
            controller.openLanguageArchive(word.nationId, word.entryId)
          }
          onDismiss={controller.dismissDictionaryWord}
        />
      ) : null}
      {visual ? (
        <StructuredVisualView
          key={visual.visualId}
          visual={visual}
          onChange={controller.setActiveVisual}
          onDismiss={() => controller.setActiveVisual(null)}
          onRetryResearch={controller.retryResearch}
        />
      ) : null}
      {empty ? (
        <p
          className="text-sm text-muted-foreground"
          data-ocid={`${ocidPrefix}.empty_state`}
        >
          Say or type something to {controller.kinName || "Kin"}.
        </p>
      ) : null}
    </div>
  );
}
