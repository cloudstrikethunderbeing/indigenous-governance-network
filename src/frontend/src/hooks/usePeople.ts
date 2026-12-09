import {
  type InvitationMatch,
  InvitationMatchKind,
  type InvitationMatchListResult,
  type InvitationRef,
  type PeopleActionResult,
  type PeopleListResult,
  type PeopleSuggestion,
  type PeopleSuggestionId,
  type PeopleSuggestionListResult,
  type PersonId,
  type PersonInput,
  type PersonRecord,
  type PersonResult,
  PersonStatus,
} from "@/backend";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  usePersonalContext,
  usePrincipalScope,
  useSharedActor,
} from "@/hooks/useEngine";

/**
 * Private People records: the people a member mentions, confirms or invites,
 * plus Kin's suggestions and invitation-to-principal matches. Every record is
 * owned by the caller; the backend enforces ownership and relationship-memory
 * consent, and these hooks only shape the calls and keep the caches fresh.
 */

export type {
  InvitationMatch,
  InvitationRef,
  PeopleActionResult,
  PeopleSuggestion,
  PeopleSuggestionId,
  PersonId,
  PersonInput,
  PersonRecord,
  PersonResult,
};
export { InvitationMatchKind, PersonStatus };

/** Human labels for each person status. */
export const PERSON_STATUS_LABELS: Record<PersonStatus, string> = {
  [PersonStatus.mentioned]: "Mentioned",
  [PersonStatus.selfIdentifiedUser]: "Self-identified user",
  [PersonStatus.confirmedConnection]: "Confirmed connection",
  [PersonStatus.invited]: "Invited",
  [PersonStatus.organizationMember]: "Organization member",
};

/** Human labels for each invitation match kind. */
export const INVITATION_MATCH_KIND_LABELS: Record<InvitationMatchKind, string> =
  {
    [InvitationMatchKind.acceptedInvitation]: "Accepted invitation",
    [InvitationMatchKind.possibleNameMatch]: "Possible match",
  };

/** The provenance tone a status chip uses: record (cyan), draft (gold), illustration (violet). */
export const PERSON_STATUS_TONE: Record<
  PersonStatus,
  "record" | "draft" | "illustration" | "muted"
> = {
  [PersonStatus.confirmedConnection]: "record",
  [PersonStatus.organizationMember]: "record",
  [PersonStatus.selfIdentifiedUser]: "draft",
  [PersonStatus.invited]: "illustration",
  [PersonStatus.mentioned]: "muted",
};

type MessageResult =
  | PersonResult
  | PeopleActionResult
  | PeopleListResult
  | PeopleSuggestionListResult
  | InvitationMatchListResult;

/** The plain message of a non-success result, or null on success. */
export function peopleResultMessage(result: MessageResult): string | null {
  switch (result.__kind__) {
    case "success":
      return null;
    case "permissionDenied":
      return result.permissionDenied.message;
    case "notFound":
      return result.notFound.message;
    case "needsClarification":
      return result.needsClarification.message;
  }
}

const PEOPLE_KEY = ["people"] as const;

function usePrincipalKey(): string {
  return usePrincipalScope();
}

function useReadGate() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  return { actor, enabled: !!actor && !isFetching && context.gate };
}

/** Refresh every People cache after a write; resolves once the list is fresh. */
function useInvalidatePeople() {
  const queryClient = useQueryClient();
  return async () => {
    void queryClient.invalidateQueries({
      queryKey: ["engine", "realtimeContinuity"],
    });
    await queryClient.invalidateQueries({ queryKey: PEOPLE_KEY });
  };
}

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

/** The caller's People records. */
export function useMyPeople() {
  const { actor, enabled } = useReadGate();
  const principal = usePrincipalKey();
  return useQuery({
    queryKey: [...PEOPLE_KEY, "list", principal],
    queryFn: async (): Promise<PeopleListResult | null> => {
      if (!actor) return null;
      return actor.listMyPeople();
    },
    enabled,
  });
}

/** One of the caller's People records. */
export function useMyPerson(personId: PersonId | null) {
  const { actor, enabled } = useReadGate();
  const principal = usePrincipalKey();
  return useQuery({
    queryKey: [...PEOPLE_KEY, "person", principal, personId?.toString() ?? ""],
    queryFn: async (): Promise<PersonResult | null> => {
      if (!actor || personId === null) return null;
      return actor.getMyPerson(personId);
    },
    enabled: enabled && personId !== null,
  });
}

/** People Kin suggests adding from recent conversation. */
export function useMyPeopleSuggestions() {
  const { actor, enabled } = useReadGate();
  const principal = usePrincipalKey();
  return useQuery({
    queryKey: [...PEOPLE_KEY, "suggestions", principal],
    queryFn: async (): Promise<PeopleSuggestionListResult | null> => {
      if (!actor) return null;
      return actor.listMyPeopleSuggestions();
    },
    enabled,
  });
}

/** Invitations that may belong to one of the caller's People. */
export function useMyPendingInvitationMatches() {
  const { actor, enabled } = useReadGate();
  const principal = usePrincipalKey();
  return useQuery({
    queryKey: [...PEOPLE_KEY, "invitationMatches", principal],
    queryFn: async (): Promise<InvitationMatchListResult | null> => {
      if (!actor) return null;
      return actor.listMyPendingInvitationMatches();
    },
    enabled,
  });
}

/* ------------------------------------------------------------------ */
/* Writes                                                              */
/* ------------------------------------------------------------------ */

/** Add a person. */
export function useAddMyPerson() {
  const context = usePersonalContext();
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: async (input: PersonInput): Promise<PersonResult> => {
      const actor = await context.readyActor();
      return actor.addMyPerson(input);
    },
    onSuccess: () => invalidate(),
  });
}

/** Update a person. */
export function useUpdateMyPerson() {
  const context = usePersonalContext();
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: async ({
      personId,
      input,
    }: {
      personId: PersonId;
      input: PersonInput;
    }): Promise<PersonResult> => {
      const actor = await context.readyActor();
      return actor.updateMyPerson(personId, input);
    },
    onSuccess: () => invalidate(),
  });
}

/** Delete a person. */
export function useDeleteMyPerson() {
  const context = usePersonalContext();
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: async (personId: PersonId): Promise<PeopleActionResult> => {
      const actor = await context.readyActor();
      return actor.deleteMyPerson(personId);
    },
    onSuccess: () => invalidate(),
  });
}

/** Confirm a suggestion, optionally with edits, creating or updating a person. */
export function useConfirmPeopleSuggestion() {
  const context = usePersonalContext();
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: async ({
      suggestionId,
      edits,
    }: {
      suggestionId: PeopleSuggestionId;
      edits?: PersonInput | null;
    }): Promise<PersonResult> => {
      const actor = await context.readyActor();
      return actor.confirmPeopleSuggestion(suggestionId, edits ?? null);
    },
    onSuccess: () => invalidate(),
  });
}

/** Dismiss a suggestion without saving anything. */
export function useDismissPeopleSuggestion() {
  const context = usePersonalContext();
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: async (
      suggestionId: PeopleSuggestionId,
    ): Promise<PeopleActionResult> => {
      const actor = await context.readyActor();
      return actor.dismissPeopleSuggestion(suggestionId);
    },
    onSuccess: () => invalidate(),
  });
}

interface PersonInvitationArgs {
  personId: PersonId;
  invitation: InvitationRef;
}

/** Link an invitation the caller issued to one of their People. */
export function useLinkInvitationToPerson() {
  const context = usePersonalContext();
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: async ({
      personId,
      invitation,
    }: PersonInvitationArgs): Promise<PersonResult> => {
      const actor = await context.readyActor();
      return actor.linkInvitationToPerson(personId, invitation);
    },
    onSuccess: () => invalidate(),
  });
}

/** Confirm that the principal who accepted an invitation is this person. */
export function useConfirmInvitationPrincipalLink() {
  const context = usePersonalContext();
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: async ({
      personId,
      invitation,
    }: PersonInvitationArgs): Promise<PersonResult> => {
      const actor = await context.readyActor();
      return actor.confirmInvitationPrincipalLink(personId, invitation);
    },
    onSuccess: () => invalidate(),
  });
}

/** Reject an invitation match so it is not offered again. */
export function useRejectInvitationMatch() {
  const context = usePersonalContext();
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: async ({
      personId,
      invitation,
    }: PersonInvitationArgs): Promise<PeopleActionResult> => {
      const actor = await context.readyActor();
      return actor.rejectInvitationMatch(personId, invitation);
    },
    onSuccess: () => invalidate(),
  });
}
