import {
  type KnowledgePacketId,
  KnowledgePrivacy,
  type MemoryEntryId,
  PrivacyUpdateError,
  type PrivacyUpdateResult,
  createActor,
} from "@/backend";
import { KNOWLEDGE_PACKETS_KEY } from "@/hooks/useKnowledge";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQueryClient } from "@tanstack/react-query";

/**
 * Privacy settings for retained knowledge. Every Living Profile fact and
 * knowledge packet carries one setting — Private (the default), Discoverable
 * or Restricted — and the backend owns it, so a change survives a reload.
 */

const LIVING_PROFILE_KEY = ["engine", "livingProfile"] as const;

/** Plain-language copy for each privacy setting, in display order. */
export const PRIVACY_OPTIONS: {
  value: KnowledgePrivacy;
  label: string;
  explanation: string;
}[] = [
  {
    value: KnowledgePrivacy.private,
    label: "Private",
    explanation: "Only for you — Kin uses it, nobody else sees it.",
  },
  {
    value: KnowledgePrivacy.discoverable,
    label: "Discoverable",
    explanation: "Can help others find you as a collaborator.",
  },
  {
    value: KnowledgePrivacy.restricted,
    label: "Restricted",
    explanation: "Kept, but not used by Kin.",
  },
];

/** A failed privacy update, carrying the backend's reason. */
export class PrivacyUpdateFailure extends Error {
  constructor(readonly reason: PrivacyUpdateError) {
    super(
      reason === PrivacyUpdateError.notOwner
        ? "This item belongs to someone else, so its setting can't be changed."
        : "This item no longer exists. It may have been deleted.",
    );
    this.name = "PrivacyUpdateFailure";
  }
}

/** The message to show for any failed privacy update. */
export function privacyErrorMessage(error: unknown): string {
  if (error instanceof PrivacyUpdateFailure) return error.message;
  return "The setting could not be saved. Please try again.";
}

function unwrap(result: PrivacyUpdateResult): KnowledgePrivacy {
  if (result.__kind__ === "ok") return result.ok;
  throw new PrivacyUpdateFailure(result.err);
}

/** Change the privacy setting of one Living Profile fact. */
export function useSetProfileFactVisibility() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      factId: MemoryEntryId;
      visibility: KnowledgePrivacy;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(
        await actor.setProfileFactVisibility(input.factId, input.visibility),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LIVING_PROFILE_KEY });
    },
  });
}

/** Change the privacy setting of one knowledge packet. */
export function useSetKnowledgePacketVisibility() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      packetId: KnowledgePacketId;
      visibility: KnowledgePrivacy;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(
        await actor.setKnowledgePacketVisibility(
          input.packetId,
          input.visibility,
        ),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: KNOWLEDGE_PACKETS_KEY });
      void queryClient.invalidateQueries({ queryKey: LIVING_PROFILE_KEY });
    },
  });
}
