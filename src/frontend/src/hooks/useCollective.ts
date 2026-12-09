import {
  type ActionKind,
  type CollaborationRequestId,
  type ConversationId,
  type DirectoryEntryKind,
  type ExpertiseCorrectionKind,
  type ExpertiseEntryId,
  type ExpertiseProvenance,
  type MatchCriteria,
  type MessageId,
  type NationId,
  type NeedTarget,
  type ProjectId,
  type RelationshipId,
  type RelationshipKind,
  type ShareRecipientKind,
  type ShareRecordId,
  type ShareResourceKind,
  type TaskId,
  type TaskStatus,
  createActor,
} from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import type { Principal } from "@icp-sdk/core/principal";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/* ------------------------------------------------------------------ */
/* Expertise and relationships                                         */
/* ------------------------------------------------------------------ */

/** Every member's expertise entries in a Nation, with provenance. */
export function useNationExpertise(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "nationExpertise", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listNationExpertise(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** One member's expertise entries in a Nation. */
export function useMemberExpertise(nation: NationId, member: Principal) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: [
      "collective",
      "memberExpertise",
      nation.toString(),
      member.toString(),
    ],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMemberExpertise(nation, member);
    },
    enabled: !!actor && !isFetching,
  });
}

/** Expertise a Nation has published to the collaboration network. */
export function usePublishedExpertise(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "publishedExpertise", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listPublishedExpertise(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** The caller's own relationships in a Nation. */
export function useMyRelationships(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "myRelationships", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMyRelationships(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** One member's relationships in a Nation. */
export function useMemberRelationships(nation: NationId, member: Principal) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: [
      "collective",
      "memberRelationships",
      nation.toString(),
      member.toString(),
    ],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMemberRelationships(nation, member);
    },
    enabled: !!actor && !isFetching,
  });
}

/** The caller's own expertise corrections in a Nation. */
export function useMyCorrections(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "myCorrections", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMyCorrections(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** Record a member's expertise with its provenance. */
export function useSaveExpertise() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      nation: NationId;
      labelText: string;
      provenance: ExpertiseProvenance;
      credentialReference: string | null;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.saveExpertise(
        input.nation,
        input.labelText,
        input.provenance,
        input.credentialReference,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Remove an expertise entry. */
export function useRemoveExpertise() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entryId: ExpertiseEntryId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.removeExpertise(entryId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Confirm an AI-suggested expertise entry so it becomes trusted. */
export function useConfirmAiSuggestion() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entryId: ExpertiseEntryId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.confirmAiSuggestion(entryId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Correct or remove an AI-suggested expertise entry. */
export function useCorrectAiSuggestion() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      entryId: ExpertiseEntryId;
      kind: ExpertiseCorrectionKind;
      note: string | null;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.correctAiSuggestion(input.entryId, input.kind, input.note);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Propose a relationship with another member. */
export function useProposeRelationship() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      nation: NationId;
      otherMember: Principal;
      kind: RelationshipKind;
      contextNote: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.proposeRelationship(
        input.nation,
        input.otherMember,
        input.kind,
        input.contextNote,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Confirm a relationship the caller is part of. */
export function useConfirmRelationship() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (relationshipId: RelationshipId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.confirmRelationship(relationshipId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Edit a relationship's kind and context note. */
export function useEditRelationship() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      relationshipId: RelationshipId;
      kind: RelationshipKind;
      contextNote: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.editRelationship(
        input.relationshipId,
        input.kind,
        input.contextNote,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Remove a relationship. */
export function useRemoveRelationship() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (relationshipId: RelationshipId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.removeRelationship(relationshipId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Discovery and matching                                              */
/* ------------------------------------------------------------------ */

/** Search the collaboration directory by term and optional kind. */
export function useSearchDirectory(
  term: string,
  kind: DirectoryEntryKind | null,
) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "directory", term, kind],
    queryFn: async () => {
      if (!actor) return [];
      return actor.searchDirectory(term, kind);
    },
    enabled: !!actor && !isFetching,
  });
}

/** Match members, teams and organizations to a stated need. */
export function useMatchPeopleToNeed() {
  const { actor } = useActor(createActor);
  return useMutation({
    mutationFn: async (target: NeedTarget) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.matchPeopleToNeed(target);
    },
  });
}

/** Search matches against explicit criteria. */
export function useSearchMatches() {
  const { actor } = useActor(createActor);
  return useMutation({
    mutationFn: async (criteria: MatchCriteria) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.searchMatches(criteria);
    },
  });
}

/** The AI-suggested matches awaiting the caller's review. */
export function useAiSuggestedMatches() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "aiSuggestedMatches"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listAiSuggestedMatches();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Correct an AI-suggested match label. */
export function useCorrectAiSuggestedMatch() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      labelText: string;
      kind: ExpertiseCorrectionKind;
      note: string | null;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.correctAiSuggestedMatch(
        input.labelText,
        input.kind,
        input.note,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Projects and tasks                                                  */
/* ------------------------------------------------------------------ */

/** The Nation's projects with their tasks. */
export function useNationProjects(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "nationProjects", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listNationProjects(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** A single project with its tasks, or null when absent. */
export function useProject(project: ProjectId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "project", project.toString()],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getProject(project);
    },
    enabled: !!actor && !isFetching,
  });
}

/** The tasks in a project. */
export function useProjectTasks(project: ProjectId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "projectTasks", project.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listProjectTasks(project);
    },
    enabled: !!actor && !isFetching,
  });
}

/** The caller's own tasks across every project. */
export function useMyTasks() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "myTasks"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMyTasks();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Create a project with an owner and members. */
export function useCreateProject() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      nation: NationId;
      title: string;
      description: string;
      owner: Principal | null;
      members: Principal[];
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.createProject(
        input.nation,
        input.title,
        input.description,
        input.owner,
        input.members,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Update a project's details and members. */
export function useUpdateProject() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      project: ProjectId;
      title: string;
      description: string;
      owner: Principal | null;
      members: Principal[];
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.updateProject(
        input.project,
        input.title,
        input.description,
        input.owner,
        input.members,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Update a project's persistent context note. */
export function useUpdateProjectContextNote() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { project: ProjectId; contextNote: string }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.updateProjectContextNote(input.project, input.contextNote);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Add a task to a project. */
export function useAddTask() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      project: ProjectId;
      title: string;
      assignee: Principal;
      dueDate: bigint;
      status: TaskStatus;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.addTask(
        input.project,
        input.title,
        input.assignee,
        input.dueDate,
        input.status,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Update a task's title, assignee, due date and status. */
export function useUpdateTask() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      task: TaskId;
      title: string;
      assignee: Principal;
      dueDate: bigint;
      status: TaskStatus;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.updateTask(
        input.task,
        input.title,
        input.assignee,
        input.dueDate,
        input.status,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Conversations and messages                                          */
/* ------------------------------------------------------------------ */

/** The caller's conversations in a Nation, with unread counts. */
export function useMyConversations(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "myConversations", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMyConversations(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** A single conversation, or null when absent. */
export function useConversation(conversation: ConversationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "conversation", conversation.toString()],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getConversation(conversation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** The messages in a conversation. */
export function useMessages(conversation: ConversationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "messages", conversation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMessages(conversation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** Start a direct conversation with another member. */
export function useStartDirectConversation() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { nation: NationId; other: Principal }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.startDirectConversation(input.nation, input.other);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Create a group conversation, optionally tied to a project. */
export function useCreateGroupConversation() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      nation: NationId;
      title: string;
      participants: Principal[];
      project: ProjectId | null;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.createGroupConversation(
        input.nation,
        input.title,
        input.participants,
        input.project,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Send a message to a conversation. */
export function useSendMessage() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      conversation: ConversationId;
      body: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.sendMessage(input.conversation, input.body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Mark a conversation read up to a message. */
export function useMarkConversationRead() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      conversation: ConversationId;
      lastReadMessageId: MessageId;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.markConversationRead(
        input.conversation,
        input.lastReadMessageId,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Sharing and shared-with-me                                          */
/* ------------------------------------------------------------------ */

/** Every share record a Nation has granted. */
export function useNationShares(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "nationShares", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listNationShares(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** Resources other people have shared with the caller. */
export function useSharedWithMe() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "sharedWithMe"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listSharedWithMe();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Check whether a recipient may receive a resource before sharing it. */
export function useCheckSharePermission() {
  const { actor } = useActor(createActor);
  return useMutation({
    mutationFn: async (input: {
      nation: NationId;
      resourceKind: ShareResourceKind;
      resourceId: bigint;
      recipient: ShareRecipientKind;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.checkSharePermission(
        input.nation,
        input.resourceKind,
        input.resourceId,
        input.recipient,
      );
    },
  });
}

/** Share a resource with a member, team or Nation. */
export function useShareResource() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      nation: NationId;
      resourceKind: ShareResourceKind;
      resourceId: bigint;
      recipient: ShareRecipientKind;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.shareResource(
        input.nation,
        input.resourceKind,
        input.resourceId,
        input.recipient,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Revoke a share. */
export function useRevokeShare() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (shareId: ShareRecordId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.revokeShare(shareId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Nation collaboration requests                                       */
/* ------------------------------------------------------------------ */

/** Collaboration requests involving a Nation. */
export function useCollaborationRequests(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "collaborationRequests", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listCollaborationRequests(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** A single collaboration request, or null when absent. */
export function useCollaborationRequest(request: CollaborationRequestId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "collaborationRequest", request.toString()],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getCollaborationRequest(request);
    },
    enabled: !!actor && !isFetching,
  });
}

/** Nations the caller's Nation collaborates with. */
export function useCollaboratingNations() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "collaboratingNations"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listCollaboratingNations();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Create a collaboration request to another Nation. */
export function useCreateCollaborationRequest() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      requestingNation: NationId;
      targetNation: NationId;
      sharedScope: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.createCollaborationRequest(
        input.requestingNation,
        input.targetNation,
        input.sharedScope,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Approve a collaboration request as the target Nation. */
export function useApproveCollaborationRequest() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      request: CollaborationRequestId;
      nation: NationId;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.approveCollaborationRequest(input.request, input.nation);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/** Decline a collaboration request as the target Nation. */
export function useDeclineCollaborationRequest() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      request: CollaborationRequestId;
      nation: NationId;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.declineCollaborationRequest(input.request, input.nation);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["collective"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Action log and capability registry                                  */
/* ------------------------------------------------------------------ */

/** The Nation's transparent action log. */
export function useActionLog(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "actionLog", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listActionLog(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** The Nation's action log filtered to one kind. */
export function useActionLogByKind(nation: NationId, kind: ActionKind) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "actionLogByKind", nation.toString(), kind],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listActionLogByKind(nation, kind);
    },
    enabled: !!actor && !isFetching,
  });
}

/** The action kinds the canister records. */
export function useActionKinds() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "actionKinds"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listActionKinds();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The structured capability registry for future AI orchestration. */
export function useCapabilities() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "capabilities"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listCapabilities();
    },
    enabled: !!actor && !isFetching,
  });
}

/** A single capability by key, or null when absent. */
export function useCapability(capabilityKey: string) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "capability", capabilityKey],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getCapability(capabilityKey);
    },
    enabled: !!actor && !isFetching && capabilityKey.length > 0,
  });
}

/** The capabilities the caller holds in a Nation. */
export function useCallerCapabilities(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["collective", "callerCapabilities", nation.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getCallerCapabilities(nation);
    },
    enabled: !!actor && !isFetching,
  });
}
