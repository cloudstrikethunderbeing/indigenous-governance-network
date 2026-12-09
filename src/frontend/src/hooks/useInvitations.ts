import {
  type Invitation,
  type InvitationDraft,
  type InvitationError,
  InvitationErrorKind,
  type InvitationId,
  type InvitationPreview,
  type InvitationPublicView,
  type NationId,
  type ReferralConversions,
  type SendInvitationResult,
  type WorkspaceCollaborator,
  createActor,
} from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * Invitations: personal referrals, individual introductions and workspace
 * collaborator invitations. Every action is checked on the server; accepting
 * binds the invitation to the signed-in Internet Identity, and nothing is
 * shared or granted beyond the permissions the inviter confirmed.
 */

/** The route that accepts invitation tokens and referral codes. */
export const INVITE_PATH = "/os/invite";

function origin(): string {
  if (typeof window === "undefined") return "";
  return window.location.origin;
}

/** The shareable link that opens an individual invitation. */
export function buildInvitationLink(token: string): string {
  return `${origin()}${INVITE_PATH}?token=${encodeURIComponent(token)}`;
}

/** The shareable personal referral link. */
export function buildReferralLink(code: string): string {
  return `${origin()}${INVITE_PATH}?ref=${encodeURIComponent(code)}`;
}

const ERROR_MESSAGE: Record<InvitationErrorKind, string> = {
  [InvitationErrorKind.notSignedIn]: "Please sign in to continue.",
  [InvitationErrorKind.notAuthorized]:
    "You don't have permission to do that for this workspace.",
  [InvitationErrorKind.invalidRecipient]: "Add who this invitation is for.",
  [InvitationErrorKind.invalidEmail]: "That email address doesn't look right.",
  [InvitationErrorKind.workspaceNotFound]: "That workspace couldn't be found.",
  [InvitationErrorKind.resourceNotAvailable]:
    "One of the selected items can't be shared right now.",
  [InvitationErrorKind.notFound]: "This invitation couldn't be found.",
  [InvitationErrorKind.expired]: "This invitation has expired.",
  [InvitationErrorKind.revoked]: "This invitation was withdrawn.",
  [InvitationErrorKind.alreadyAccepted]:
    "This invitation has already been accepted.",
  [InvitationErrorKind.selfInvitation]: "You can't accept your own invitation.",
  [InvitationErrorKind.invalidCode]: "This invitation link isn't valid.",
  [InvitationErrorKind.exhibitionAccessNotAllowed]:
    "Only administrators can include Exhibition access.",
};

/** A real invitation error from the backend. */
export class InvitationFailure extends Error {
  readonly kind: InvitationErrorKind;
  constructor(error: InvitationError) {
    super(ERROR_MESSAGE[error.kind] ?? error.message);
    this.name = "InvitationFailure";
    this.kind = error.kind;
  }
}

/** The plain message for any thrown invitation error. */
export function invitationErrorMessage(error: unknown): string {
  if (error instanceof InvitationFailure) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "kind" in error &&
    "message" in error
  ) {
    const { kind, message } = error as InvitationError;
    return ERROR_MESSAGE[kind] ?? message;
  }
  if (error instanceof Error && error.message) return error.message;
  return "That didn't work. Please try again.";
}

type InvitationOutcome<T> =
  | { __kind__: "ok"; ok: T }
  | { __kind__: "err"; err: InvitationError };

function unwrap<T>(result: InvitationOutcome<T>): T {
  if (result.__kind__ === "err") throw new InvitationFailure(result.err);
  return result.ok;
}

const KEYS = {
  mine: ["invitations", "mine"] as const,
  token: (token: string) => ["invitations", "token", token] as const,
  referralCode: ["invitations", "referralCode"] as const,
  referral: (code: string) => ["invitations", "referral", code] as const,
  conversions: ["invitations", "conversions"] as const,
  collaborators: ["invitations", "collaborators"] as const,
  founding: (nation: string) => ["invitations", "founding", nation] as const,
};

function useInvalidateInvitations() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["invitations"] });
  };
}

// ── Queries ─────────────────────────────────────────────────────────────────

export function useMyInvitations() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: KEYS.mine,
    queryFn: async (): Promise<Invitation[]> => {
      if (!actor) return [];
      return actor.listMyInvitations();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The public view of an invitation token, or null when it does not exist. */
export function useInvitationByToken(token: string | null) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: KEYS.token(token ?? ""),
    queryFn: async (): Promise<InvitationPublicView | null> => {
      if (!actor || !token) return null;
      return actor.lookupInvitationByToken(token);
    },
    enabled: !!actor && !isFetching && !!token,
    retry: false,
  });
}

export function useMyReferralCode(enabled = true) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: KEYS.referralCode,
    queryFn: async (): Promise<string | null> => {
      if (!actor) return null;
      return unwrap(await actor.getMyReferralCode()).code;
    },
    enabled: enabled && !!actor && !isFetching,
    retry: false,
  });
}

/** Whether a referral code exists. */
export function useLookupReferralCode(code: string | null) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: KEYS.referral(code ?? ""),
    queryFn: async (): Promise<boolean> => {
      if (!actor || !code) return false;
      return actor.lookupReferralCode(code);
    },
    enabled: !!actor && !isFetching && !!code,
    retry: false,
  });
}

export function useMyReferralConversions(enabled = true) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: KEYS.conversions,
    queryFn: async (): Promise<ReferralConversions | null> => {
      if (!actor) return null;
      return actor.getMyReferralConversions();
    },
    enabled: enabled && !!actor && !isFetching,
  });
}

export function useMyWorkspaceCollaborators(enabled = true) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: KEYS.collaborators,
    queryFn: async (): Promise<WorkspaceCollaborator[]> => {
      if (!actor) return [];
      return actor.listMyWorkspaceCollaborators();
    },
    enabled: enabled && !!actor && !isFetching,
  });
}

/** Founding authority invitation counts for one Nation. */
export function useFoundingInvitationSummary(nation: NationId | null) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: KEYS.founding(nation === null ? "" : nation.toString()),
    queryFn: async () => {
      if (!actor || nation === null) return null;
      return unwrap(await actor.getFoundingInvitationSummary(nation));
    },
    enabled: !!actor && !isFetching && nation !== null,
    retry: false,
  });
}

// ── Mutations ───────────────────────────────────────────────────────────────

/** Preview exactly what will be sent and shared; nothing is created. */
export function usePreviewInvitation() {
  const { actor } = useActor(createActor);
  return useMutation({
    mutationFn: async (draft: InvitationDraft): Promise<InvitationPreview> => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.previewInvitation(draft));
    },
  });
}

export type SentInvitation = Extract<
  SendInvitationResult,
  { __kind__: "ok" }
>["ok"];

/** Send a confirmed invitation (email where configured, else a link). */
export function useSendInvitation() {
  const { actor } = useActor(createActor);
  const invalidate = useInvalidateInvitations();
  return useMutation({
    mutationFn: async (draft: InvitationDraft): Promise<SentInvitation> => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.sendInvitation(draft));
    },
    onSuccess: invalidate,
  });
}

export function useResendInvitation() {
  const { actor } = useActor(createActor);
  const invalidate = useInvalidateInvitations();
  return useMutation({
    mutationFn: async (id: InvitationId): Promise<SentInvitation> => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.resendInvitation(id));
    },
    onSuccess: invalidate,
  });
}

export function useRevokeInvitation() {
  const { actor } = useActor(createActor);
  const invalidate = useInvalidateInvitations();
  return useMutation({
    mutationFn: async (id: InvitationId): Promise<Invitation> => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.revokeInvitation(id));
    },
    onSuccess: invalidate,
  });
}

/** Accept an invitation as the signed-in Internet Identity. */
export function useAcceptInvitation() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (token: string) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.acceptInvitation(token));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invitations"] });
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Record that the signed-in person joined through a referral code. */
export function useAcceptReferral() {
  const { actor } = useActor(createActor);
  const invalidate = useInvalidateInvitations();
  return useMutation({
    mutationFn: async (code: string): Promise<null> => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.acceptReferral(code));
    },
    onSuccess: invalidate,
  });
}
