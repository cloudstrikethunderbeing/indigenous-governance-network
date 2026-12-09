import {
  type KnowledgeExportFormat,
  KnowledgeLabel,
  type KnowledgePacketId,
  type KnowledgeVisibility,
  type NationId,
  type RetentionConsentResult,
  RetentionSwitch,
  SidekickSpeaker,
  type TranscriptId,
  type TranscriptMessageId,
  type TranscriptSurface,
} from "@/backend";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";

import {
  usePersonalContext,
  usePersonalReady,
  usePrincipalScope,
  useRetentionConsent,
  useSharedActor,
} from "@/hooks/useEngine";

/**
 * SOVEREIGN OS — knowledge and transcript hooks.
 *
 * The provider-independent knowledge layer (KIP) keeps the member's own
 * conversations and the knowledge extracted from them. Every read and write
 * goes through the generated actor, so the backend enforces ownership and
 * consent; these hooks only shape the calls and keep the cached reads fresh.
 *
 * Consent is the gate: transcripts are retained and knowledge is extracted only
 * after the member has explicitly enabled each one. Nothing here invents a
 * transcript, a packet or a consent state — an empty result is shown as empty.
 */

const TRANSCRIPTS_KEY = ["knowledge", "transcripts"] as const;
const PACKETS_KEY = ["knowledge", "packets"] as const;

/** The query key of the caller's knowledge packet list. */
export const KNOWLEDGE_PACKETS_KEY = PACKETS_KEY;

/* ------------------------------------------------------------------ */
/* Consent                                                             */
/* ------------------------------------------------------------------ */

/** The member's knowledge consent: transcript retention and extraction. */
export function useKnowledgeConsent() {
  // Knowledge retention is one half of the single authoritative retention
  // consent, so it is read from that one state and can never disagree with the
  // memory retention the member sees elsewhere.
  return useRetentionConsent();
}

/**
 * Update the member's knowledge consent. Only the switches passed are written,
 * each independently, so personal memory and relationship memory are never
 * touched. Resolves with the last consent the backend returned, or the first
 * refusal.
 */
export function useSetKnowledgeConsent() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      transcriptRetention?: boolean;
      knowledgeExtraction?: boolean;
    }): Promise<RetentionConsentResult> => {
      const actor = await context.readyActor();
      const changes: [RetentionSwitch, boolean][] = [];
      if (input.transcriptRetention !== undefined)
        changes.push([RetentionSwitch.transcripts, input.transcriptRetention]);
      if (input.knowledgeExtraction !== undefined)
        changes.push([
          RetentionSwitch.knowledgeExtraction,
          input.knowledgeExtraction,
        ]);
      const [first, ...rest] = changes;
      if (!first) return actor.getRetentionConsent();
      let result = await actor.setRetentionSwitch(first[0], first[1]);
      for (const [kind, enabled] of rest) {
        if (result.__kind__ !== "success") return result;
        result = await actor.setRetentionSwitch(kind, enabled);
      }
      return result;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "retentionConsent"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "retentionDecision"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "memoryRetention"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Transcripts                                                         */
/* ------------------------------------------------------------------ */

/** The caller's stored conversation transcripts, newest first. */
export function useMyTranscripts() {
  const { actor, isFetching } = useSharedActor();
  const ready = usePersonalReady();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: [...TRANSCRIPTS_KEY, scope],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMyTranscripts();
    },
    enabled: !!actor && !isFetching && ready,
  });
}

/** One stored transcript with its full message list, or null when absent. */
export function useMyTranscript(id: TranscriptId | null) {
  const { actor, isFetching } = useSharedActor();
  const ready = usePersonalReady();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: ["knowledge", "transcript", scope, id?.toString() ?? ""],
    queryFn: async () => {
      if (!actor || id === null) return null;
      return actor.getMyTranscript(id);
    },
    enabled: !!actor && !isFetching && ready && id !== null,
  });
}

/** Search the caller's transcripts for a term. */
export function useSearchMyTranscripts(term: string) {
  const { actor, isFetching } = useSharedActor();
  const ready = usePersonalReady();
  const trimmed = term.trim();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: ["knowledge", "transcriptSearch", scope, trimmed],
    queryFn: async () => {
      if (!actor) return null;
      return actor.searchMyTranscripts(trimmed);
    },
    enabled: !!actor && !isFetching && ready && trimmed.length > 0,
  });
}

/** Append one message to a transcript, creating it when needed. */
export function useAppendTranscriptMessage() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      sessionId: string;
      surface: TranscriptSurface;
      nation: bigint;
      speaker: SidekickSpeaker;
      text: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.appendTranscriptMessage(
        input.sessionId,
        input.surface,
        input.nation,
        input.speaker,
        input.text,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TRANSCRIPTS_KEY });
    },
  });
}

/** Delete one of the caller's transcripts. */
export function useDeleteMyTranscript() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: TranscriptId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.deleteMyTranscript(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TRANSCRIPTS_KEY });
    },
  });
}

/** Export every transcript as one document. */
export function useExportMyTranscripts() {
  const { actor } = useSharedActor();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.exportMyTranscripts();
    },
  });
}

/* ------------------------------------------------------------------ */
/* Knowledge packets                                                   */
/* ------------------------------------------------------------------ */

/** The caller's knowledge packets. */
export function useMyKnowledgePackets() {
  const { actor, isFetching } = useSharedActor();
  const ready = usePersonalReady();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: [...PACKETS_KEY, scope],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMyKnowledgePackets();
    },
    enabled: !!actor && !isFetching && ready,
  });
}

/** Extract a knowledge packet from a transcript message. */
export function useExtractKnowledgePacket() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      transcriptId: TranscriptId;
      messageId: TranscriptMessageId | null;
      topic: string;
      content: string;
      labelText: KnowledgeLabel;
      visibility: KnowledgeVisibility;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.extractKnowledgePacket(
        input.transcriptId,
        input.messageId,
        input.topic,
        input.content,
        input.labelText,
        input.visibility,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PACKETS_KEY });
    },
  });
}

/** Correct a knowledge packet's topic, content and label. */
export function useCorrectKnowledgePacket() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: KnowledgePacketId;
      topic: string;
      content: string;
      labelText: KnowledgeLabel;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.correctKnowledgePacket(
        input.id,
        input.topic,
        input.content,
        input.labelText,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PACKETS_KEY });
    },
  });
}

/** Enable or disable one knowledge packet. */
export function useSetKnowledgePacketActive() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: KnowledgePacketId; active: boolean }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.setKnowledgePacketActive(input.id, input.active);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PACKETS_KEY });
    },
  });
}

/** Delete one knowledge packet. */
export function useDeleteKnowledgePacket() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: KnowledgePacketId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.deleteKnowledgePacket(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PACKETS_KEY });
    },
  });
}

/** Export the caller's knowledge as a document in the chosen format. */
export function useExportMyKnowledge() {
  const { actor } = useSharedActor();
  return useMutation({
    mutationFn: async (format: KnowledgeExportFormat) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.exportMyKnowledge(format);
    },
  });
}

/** The Nation a knowledge packet belongs to, or null for a personal packet. */
export function knowledgeNationId(
  visibility: KnowledgeVisibility,
): NationId | null {
  return visibility.__kind__ === "nation" ? visibility.nation : null;
}

/* ------------------------------------------------------------------ */
/* Shared conversation persistence                                     */
/* ------------------------------------------------------------------ */

/** One completed conversational turn, as the shared persistence path sees it. */
export interface CompletedTurn {
  /** The session the turn belongs to (the realtime session id or a typed id). */
  sessionId: string;
  /** Which surface produced the turn: native realtime voice or typed Sidekick. */
  surface: TranscriptSurface;
  /** The Nation the turn is scoped to, or null for a personal conversation. */
  nation: NationId | null;
  /** The member's own words for this turn, if any. */
  userText: string;
  /** The companion's reply for this turn, if any. */
  assistantText: string;
  /** The model that produced the reply, used to label extracted knowledge. */
  model: string;
  /**
   * The backend did not keep this turn as a transcript (transcripts are off),
   * so only knowledge may be retained from it, never a transcript.
   */
  knowledgeOnly?: boolean;
}

/** The outcome of persisting one turn, so the caller can report it honestly. */
export interface PersistTurnResult {
  /** Whether a transcript message was written for this turn. */
  transcriptWritten: boolean;
  /** Whether a knowledge packet was extracted for this turn. */
  packetWritten: boolean;
  /** A plain reason the write did not happen, or null when it did. */
  reason: string | null;
}

/** A stable key for one turn, so a repeated or retried turn is not re-written. */
function turnKey(turn: CompletedTurn): string {
  return [
    turn.surface,
    turn.sessionId,
    turn.nation?.toString() ?? "personal",
    turn.userText,
    turn.assistantText,
  ].join("\u0000");
}

/**
 * The single shared persistence path for a completed conversational turn.
 *
 * Both native Realtime voice turns and typed turns, from the Living surface and
 * the public demo, call this one function. It reads the member's knowledge
 * consent first. With transcripts on it appends the member's message and the
 * companion's reply to the transcript and — when knowledge is on — extracts one
 * knowledge packet linked to the member's message. With transcripts off (or a
 * turn the backend did not keep) and knowledge on, it retains knowledge from
 * the member's message without saving any transcript. With knowledge off and
 * transcripts off it writes nothing. Knowledge is labelled AI-inferred.
 *
 * Extraction is idempotent per turn: a turn already persisted in this session is
 * skipped, so a repeated or retried turn never creates a duplicate packet. A
 * failed write never throws and never blocks the conversation; the caller gets a
 * plain reason and never a false success. On a successful write the knowledge
 * queries are refreshed so the knowledge page reflects the new data.
 */
export function usePersistConversationTurn() {
  const context = usePersonalContext();
  const readyActorRef = useRef(context.readyActor);
  readyActorRef.current = context.readyActor;
  const queryClient = useQueryClient();
  const writtenRef = useRef<Set<string>>(new Set());

  return useCallback(
    async (turn: CompletedTurn): Promise<PersistTurnResult> => {
      const userText = turn.userText.trim();
      const assistantText = turn.assistantText.trim();
      if (userText.length === 0 && assistantText.length === 0) {
        return { transcriptWritten: false, packetWritten: false, reason: null };
      }
      let actor: Awaited<ReturnType<typeof readyActorRef.current>>;
      try {
        actor = await readyActorRef.current();
      } catch {
        return {
          transcriptWritten: false,
          packetWritten: false,
          reason: "The backend is not ready.",
        };
      }

      const key = turnKey(turn);
      if (writtenRef.current.has(key)) {
        return { transcriptWritten: false, packetWritten: false, reason: null };
      }

      let transcriptRetention = false;
      let knowledgeExtraction = false;
      try {
        const consent = await actor.getRetentionConsent();
        if (consent.__kind__ !== "success") {
          return {
            transcriptWritten: false,
            packetWritten: false,
            reason: "Your knowledge consent could not be read.",
          };
        }
        transcriptRetention = consent.success.transcriptRetention;
        knowledgeExtraction = consent.success.knowledgeExtraction;
      } catch {
        return {
          transcriptWritten: false,
          packetWritten: false,
          reason: "Your knowledge consent could not be read.",
        };
      }

      // Transcripts off (or a turn the backend did not keep): retain knowledge
      // from the member's own words only, without saving any transcript.
      if (!transcriptRetention || turn.knowledgeOnly === true) {
        if (!knowledgeExtraction || userText.length === 0) {
          return {
            transcriptWritten: false,
            packetWritten: false,
            reason: null,
          };
        }
        try {
          const retained = await actor.retainConversationKnowledge(
            turn.sessionId,
            topicFromText(userText),
            userText,
            KnowledgeLabel.aiInferred,
          );
          if (retained.__kind__ !== "success") {
            return {
              transcriptWritten: false,
              packetWritten: false,
              reason: extractedMessage(retained),
            };
          }
        } catch {
          return {
            transcriptWritten: false,
            packetWritten: false,
            reason: "Knowledge could not be retained from this turn.",
          };
        }
        writtenRef.current.add(key);
        void queryClient.invalidateQueries({ queryKey: PACKETS_KEY });
        return { transcriptWritten: false, packetWritten: true, reason: null };
      }

      const nation = turn.nation ?? 0n;
      let transcriptWritten = false;
      let packetWritten = false;
      let reason: string | null = null;

      // The member's own message is the source the packet links back to.
      let userMessageId: TranscriptMessageId | null = null;
      let userTranscriptId: TranscriptId | null = null;

      if (userText.length > 0) {
        try {
          const appended = await actor.appendTranscriptMessage(
            turn.sessionId,
            turn.surface,
            nation,
            SidekickSpeaker.user,
            userText,
          );
          if (appended.__kind__ === "success") {
            transcriptWritten = true;
            userMessageId = appended.success.messageId;
            userTranscriptId = appended.success.transcriptId;
          } else {
            reason = appendedMessage(appended);
          }
        } catch {
          reason = "Your message could not be saved to the transcript.";
        }
      }

      if (assistantText.length > 0) {
        try {
          const appended = await actor.appendTranscriptMessage(
            turn.sessionId,
            turn.surface,
            nation,
            SidekickSpeaker.sidekick,
            assistantText,
          );
          if (appended.__kind__ === "success") {
            transcriptWritten = true;
            if (userTranscriptId === null) {
              userTranscriptId = appended.success.transcriptId;
            }
          } else if (reason === null) {
            reason = appendedMessage(appended);
          }
        } catch {
          if (reason === null) {
            reason = "The reply could not be saved to the transcript.";
          }
        }
      }

      // Knowledge extraction needs a transcript to link back to, and the
      // member's explicit extraction consent.
      if (
        knowledgeExtraction &&
        userTranscriptId !== null &&
        userText.length > 0
      ) {
        try {
          const extracted = await actor.extractKnowledgePacket(
            userTranscriptId,
            userMessageId,
            topicFromText(userText),
            userText,
            KnowledgeLabel.aiInferred,
            turn.nation === null
              ? { __kind__: "personal", personal: null }
              : { __kind__: "nation", nation: turn.nation },
          );
          if (extracted.__kind__ === "success") {
            packetWritten = true;
          } else if (reason === null) {
            reason = extractedMessage(extracted);
          }
        } catch {
          if (reason === null) {
            reason = "Knowledge could not be extracted from this turn.";
          }
        }
      }

      if (transcriptWritten || packetWritten) {
        writtenRef.current.add(key);
        void queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      }

      return { transcriptWritten, packetWritten, reason };
    },
    [queryClient],
  );
}

/** A short topic for a packet, taken from the member's own words. */
function topicFromText(text: string): string {
  const firstLine = text.split(/\r?\n/)[0]?.trim() ?? text;
  const words = firstLine.split(/\s+/).slice(0, 8).join(" ");
  return words.length > 0 ? words : "Conversation";
}

/** The plain reason a transcript append did not happen. */
function appendedMessage(result: {
  __kind__: string;
  failure?: { message: string };
  needsClarification?: { message: string };
  permissionDenied?: { message: string };
}): string {
  if (result.__kind__ === "failure" && result.failure)
    return result.failure.message;
  if (result.__kind__ === "needsClarification" && result.needsClarification) {
    return result.needsClarification.message;
  }
  if (result.__kind__ === "permissionDenied" && result.permissionDenied) {
    return result.permissionDenied.message;
  }
  return "The turn could not be saved.";
}

/** The plain reason a knowledge extraction did not happen. */
function extractedMessage(result: {
  __kind__: string;
  failure?: { message: string };
  needsClarification?: { message: string };
  permissionDenied?: { message: string };
}): string {
  return appendedMessage(result);
}
