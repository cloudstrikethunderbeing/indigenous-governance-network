import { Principal } from "@icp-sdk/core/principal";
import { useCallback, useRef, useState } from "react";

import {
  AnswerSource,
  type ConversationTurn,
  FallbackReason,
  SidekickSpeaker,
} from "@/backend";

/**
 * SOVEREIGN OS — the public demo conversation.
 *
 * A visitor with no account talks to the companion here. The model is the only
 * conversational responder, and the model requires a signed-in member, so a
 * visitor's message is never answered by a local script: the thread shows the
 * exact reason it cannot be answered and offers a retry. Nothing is sent to the
 * backend, nothing is stored, and the whole thread is gone the moment the page
 * is left or the visitor clears it.
 */
export interface DemoConversation {
  /** The turns so far, oldest first. */
  turns: ConversationTurn[];
  /** Whether the companion is composing a reply. */
  isPending: boolean;
  /** Ask the companion something; appends the question and the plain result. */
  ask: (message: string) => void;
  /** Clear the whole thread. */
  clear: () => void;
}

/** The exact, plain reason a visitor's message cannot be answered here. */
const SIGN_IN_REQUIRED =
  "The companion answers through the model, which needs a signed-in account. Sign in to talk with it — nothing you type here is sent or saved.";

export function useDemoConversation(): DemoConversation {
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [isPending, setIsPending] = useState(false);
  // A monotonic counter keeps every turn id unique even when two asks land in
  // the same millisecond, so React keys and the thread stay stable.
  const nextId = useRef(1n);

  const ask = useCallback((message: string) => {
    const trimmed = message.trim();
    if (trimmed.length === 0) return;

    const owner = Principal.anonymous();
    const now = BigInt(Date.now()) * 1_000_000n;
    const userTurn: ConversationTurn = {
      id: nextId.current++,
      owner,
      text: trimmed,
      components: [],
      timestamp: now,
      speaker: SidekickSpeaker.user,
      proposedActions: [],
      answerSource: AnswerSource.deterministicFallback,
      fallbackReason: FallbackReason.none,
      intent: "ask",
      conversationId: 0n,
    };
    setTurns((current) => [...current, userTurn]);
    setIsPending(true);

    window.setTimeout(() => {
      const sidekickTurn: ConversationTurn = {
        id: nextId.current++,
        owner,
        text: SIGN_IN_REQUIRED,
        components: [],
        timestamp: BigInt(Date.now()) * 1_000_000n,
        speaker: SidekickSpeaker.sidekick,
        proposedActions: [],
        answerSource: AnswerSource.deterministicFallback,
        fallbackReason: FallbackReason.noCredential,
        intent: "answer",
        conversationId: 0n,
      };
      setTurns((current) => [...current, sidekickTurn]);
      setIsPending(false);
    }, 0);
  }, []);

  const clear = useCallback(() => {
    setTurns([]);
    setIsPending(false);
  }, []);

  return { turns, isPending, ask, clear };
}
