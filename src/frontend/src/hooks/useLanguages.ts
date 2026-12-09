import type { Principal } from "@icp-sdk/core/principal";
import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";

import type {
  CorrectionEvent,
  KinLanguageMatch,
  LanguageCorrectionInput,
  LanguageEntry,
  LanguageEntryFilter,
  LanguageEntryId,
  LanguageEntryInput,
  LanguageEntryUpdate,
  LanguageError,
  LanguageLimits,
  LanguageNationId,
  NationLanguageSummary,
  SavedVocabularyId,
  SavedVocabularyInput,
  SavedVocabularyItem,
} from "@/backend";
import { usePrincipalScope, useSharedActor } from "@/hooks/useEngine";

/**
 * SOV — Living Languages.
 *
 * Every archive call goes through these hooks. The backend enforces consent,
 * community access levels, custodian review, withdrawal and restriction; the
 * hooks only unwrap results and keep the cache current. Every key is scoped to
 * the signed-in principal so one identity never sees another's archive view.
 */

/** The plain-language reason a Living Languages call was refused. */
export function languageErrorMessage(error: LanguageError): string {
  switch (error.__kind__) {
    case "consentRequired":
      return "The speaker's consent is needed before this can be saved.";
    case "invalidState":
      return error.invalidState || "This entry cannot be changed right now.";
    case "notAuthorized":
      return (
        error.notAuthorized ||
        "Only the community's language custodians can do that."
      );
    case "invalidInput":
      return error.invalidInput || "Some details are missing or too long.";
    case "notMember":
      return "Only members of this community can use its language archive.";
    case "notFound":
      return "That entry is no longer available.";
    case "limitExceeded":
      return (
        error.limitExceeded ||
        "This is larger than the community's storage limits allow."
      );
    case "notSignedIn":
      return "Sign in to use Living Languages.";
  }
}

/** A refused Living Languages call, keeping the backend reason. */
export class LanguageRequestError extends Error {
  readonly reason: LanguageError;
  constructor(reason: LanguageError) {
    super(languageErrorMessage(reason));
    this.reason = reason;
  }
}

type LanguageOutcome<T> =
  | { __kind__: "ok"; ok: T }
  | { __kind__: "err"; err: LanguageError };

function unwrap<T>(result: LanguageOutcome<T>): T {
  if (result.__kind__ === "err") throw new LanguageRequestError(result.err);
  return result.ok;
}

/** Query keys, all rooted at the caller's principal. */
export const languageKeys = {
  root: (principal: string) => ["languages", principal] as const,
  nations: (principal: string) => ["languages", principal, "nations"] as const,
  entries: (principal: string, nation: LanguageNationId | null) =>
    ["languages", principal, "entries", nation?.toString() ?? "none"] as const,
  entry: (principal: string, id: LanguageEntryId | null) =>
    ["languages", principal, "entry", id?.toString() ?? "none"] as const,
  history: (principal: string, id: LanguageEntryId | null) =>
    ["languages", principal, "history", id?.toString() ?? "none"] as const,
  reviewQueue: (principal: string, nation: LanguageNationId | null) =>
    ["languages", principal, "review", nation?.toString() ?? "none"] as const,
  limits: (principal: string, nation: LanguageNationId | null) =>
    ["languages", principal, "limits", nation?.toString() ?? "none"] as const,
  vocabulary: (principal: string) =>
    ["languages", principal, "vocabulary"] as const,
  kinLookup: (
    principal: string,
    nation: LanguageNationId | null,
    text: string,
  ) =>
    ["languages", principal, "kin", nation?.toString() ?? "any", text] as const,
};

/** Refresh every archive view after an entry changed. */
function invalidateArchive(queryClient: QueryClient, principal: string) {
  void queryClient.invalidateQueries({
    queryKey: languageKeys.root(principal),
  });
}

function useLanguageActor() {
  const { actor, isFetching } = useSharedActor();
  const principal = usePrincipalScope();
  const signedIn = principal !== "visitor";
  return { actor, ready: !!actor && !isFetching && signedIn, principal };
}

function requireActor<T>(actor: T | null): T {
  if (!actor) throw new Error("Living Languages is still connecting.");
  return actor;
}

/* ------------------------------------------------------------------ */
/* Queries                                                             */
/* ------------------------------------------------------------------ */

/** The communities whose language archives the caller may use. */
export function useMyNationsLanguages() {
  const { actor, ready, principal } = useLanguageActor();
  return useQuery<NationLanguageSummary[]>({
    queryKey: languageKeys.nations(principal),
    queryFn: async () =>
      unwrap(await requireActor(actor).listMyNationsLanguages()),
    enabled: ready,
  });
}

/** The entries of one community's archive, optionally filtered. */
export function useLanguageEntries(
  nationId: LanguageNationId | null,
  filter: LanguageEntryFilter = {},
) {
  const { actor, ready, principal } = useLanguageActor();
  return useQuery<LanguageEntry[]>({
    queryKey: [
      ...languageKeys.entries(principal, nationId),
      filter.language ?? "",
      filter.dialect ?? "",
      filter.classification ?? "",
    ],
    queryFn: async () => {
      if (nationId === null) return [];
      return unwrap(
        await requireActor(actor).listLanguageEntries(nationId, filter),
      );
    },
    enabled: ready && nationId !== null,
  });
}

/** Search one community's archive by term, translation or meaning. */
export function useSearchLanguageEntries(
  nationId: LanguageNationId | null,
  searchText: string,
) {
  const { actor, ready, principal } = useLanguageActor();
  const text = searchText.trim();
  return useQuery<LanguageEntry[]>({
    queryKey: [...languageKeys.entries(principal, nationId), "search", text],
    queryFn: async () => {
      if (nationId === null || !text) return [];
      return unwrap(
        await requireActor(actor).searchLanguageEntries(nationId, text),
      );
    },
    enabled: ready && nationId !== null && text.length > 0,
  });
}

/** One entry, when the caller may see it. */
export function useLanguageEntry(id: LanguageEntryId | null) {
  const { actor, ready, principal } = useLanguageActor();
  return useQuery<LanguageEntry>({
    queryKey: languageKeys.entry(principal, id),
    queryFn: async () => {
      if (id === null) throw new Error("No entry selected.");
      return unwrap(await requireActor(actor).getLanguageEntry(id));
    },
    enabled: ready && id !== null,
    retry: false,
  });
}

/**
 * Fetch one entry on demand (cached), resolving null when it is unavailable.
 * The conversation controller uses it to attach the authentic recording to a
 * word Kin is teaching.
 */
export function useLanguageEntryFetcher() {
  const { actor, ready, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useCallback(
    async (id: LanguageEntryId): Promise<LanguageEntry | null> => {
      if (!ready || !actor) return null;
      try {
        return await queryClient.fetchQuery({
          queryKey: languageKeys.entry(principal, id),
          queryFn: async () => unwrap(await actor.getLanguageEntry(id)),
          staleTime: 60_000,
        });
      } catch {
        return null;
      }
    },
    [actor, ready, principal, queryClient],
  );
}

/** The correction history of one entry. */
export function useLanguageEntryHistory(id: LanguageEntryId | null) {
  const { actor, ready, principal } = useLanguageActor();
  return useQuery<CorrectionEvent[]>({
    queryKey: languageKeys.history(principal, id),
    queryFn: async () => {
      if (id === null) return [];
      return unwrap(await requireActor(actor).getLanguageEntryHistory(id));
    },
    enabled: ready && id !== null,
  });
}

/** Entries awaiting custodian review in one community. */
export function useLanguageReviewQueue(nationId: LanguageNationId | null) {
  const { actor, ready, principal } = useLanguageActor();
  return useQuery<LanguageEntry[]>({
    queryKey: languageKeys.reviewQueue(principal, nationId),
    queryFn: async () => {
      if (nationId === null) return [];
      return unwrap(
        await requireActor(actor).listLanguageReviewQueue(nationId),
      );
    },
    enabled: ready && nationId !== null,
  });
}

/** One community's recording and storage limits. */
export function useLanguageLimits(nationId: LanguageNationId | null) {
  const { actor, ready, principal } = useLanguageActor();
  return useQuery<LanguageLimits>({
    queryKey: languageKeys.limits(principal, nationId),
    queryFn: async () => {
      if (nationId === null) throw new Error("No community selected.");
      return unwrap(await requireActor(actor).getLanguageLimits(nationId));
    },
    enabled: ready && nationId !== null,
  });
}

/** The caller's own saved vocabulary. */
export function useMyVocabulary() {
  const { actor, ready, principal } = useLanguageActor();
  return useQuery<SavedVocabularyItem[]>({
    queryKey: languageKeys.vocabulary(principal),
    queryFn: async () => unwrap(await requireActor(actor).listMyVocabulary()),
    enabled: ready,
  });
}

/** Approved, AI-allowed entries Kin may teach for a search text. */
export function useLanguageLookupForKin(
  nationId: LanguageNationId | null,
  searchText: string,
) {
  const { actor, ready, principal } = useLanguageActor();
  const text = searchText.trim();
  return useQuery<KinLanguageMatch[]>({
    queryKey: languageKeys.kinLookup(principal, nationId, text),
    queryFn: async () =>
      unwrap(await requireActor(actor).lookupLanguageForKin(nationId, text)),
    enabled: ready && text.length > 0,
  });
}

/* ------------------------------------------------------------------ */
/* Mutations                                                           */
/* ------------------------------------------------------------------ */

/** Contribute a new entry (with consent) to a community archive. */
export function useAddLanguageEntry() {
  const { actor, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: LanguageEntryInput) =>
      unwrap(await requireActor(actor).addLanguageEntry(input)),
    onSuccess: () => {
      invalidateArchive(queryClient, principal);
    },
  });
}

/** Update the contributor's own entry. */
export function useUpdateLanguageEntry() {
  const { actor, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      update,
    }: {
      id: LanguageEntryId;
      update: LanguageEntryUpdate;
    }) => unwrap(await requireActor(actor).updateLanguageEntry(id, update)),
    onSuccess: () => {
      invalidateArchive(queryClient, principal);
    },
  });
}

/** Custodian: approve an entry for the community. */
export function useCustodianApproveEntry() {
  const { actor, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: LanguageEntryId; note: string }) =>
      unwrap(await requireActor(actor).custodianApproveEntry(id, note)),
    onSuccess: () => {
      invalidateArchive(queryClient, principal);
    },
  });
}

/** Custodian: correct an entry, keeping its correction history. */
export function useCustodianCorrectEntry() {
  const { actor, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      correction,
    }: {
      id: LanguageEntryId;
      correction: LanguageCorrectionInput;
    }) =>
      unwrap(await requireActor(actor).custodianCorrectEntry(id, correction)),
    onSuccess: () => {
      invalidateArchive(queryClient, principal);
    },
  });
}

/** Custodian: restrict an entry to named people. */
export function useCustodianRestrictEntry() {
  const { actor, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      allowed,
      note,
    }: {
      id: LanguageEntryId;
      allowed: Principal[];
      note: string;
    }) =>
      unwrap(
        await requireActor(actor).custodianRestrictEntry(id, allowed, note),
      ),
    onSuccess: () => {
      invalidateArchive(queryClient, principal);
    },
  });
}

/** Custodian: withdraw an entry; withdrawal is always honoured. */
export function useCustodianWithdrawEntry() {
  const { actor, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: LanguageEntryId; note: string }) =>
      unwrap(await requireActor(actor).custodianWithdrawEntry(id, note)),
    onSuccess: () => {
      invalidateArchive(queryClient, principal);
    },
  });
}

/** Administrator: set one community's recording and storage limits. */
export function useSetLanguageLimits() {
  const { actor, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      nationId,
      limits,
    }: {
      nationId: LanguageNationId;
      limits: LanguageLimits;
    }) => unwrap(await requireActor(actor).setLanguageLimits(nationId, limits)),
    onSuccess: (_saved, { nationId }) => {
      void queryClient.invalidateQueries({
        queryKey: languageKeys.limits(principal, nationId),
      });
    },
  });
}

/** Save a word to the caller's own vocabulary list. */
export function useSaveVocabularyItem() {
  const { actor, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SavedVocabularyInput) =>
      unwrap(await requireActor(actor).saveVocabularyItem(input)),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: languageKeys.vocabulary(principal),
      });
    },
  });
}

/** Remove a word from the caller's own vocabulary list. */
export function useRemoveVocabularyItem() {
  const { actor, principal } = useLanguageActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: SavedVocabularyId) =>
      unwrap(await requireActor(actor).removeVocabularyItem(id)),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: languageKeys.vocabulary(principal),
      });
    },
  });
}

/** Refresh the caller's vocabulary (after Kin saved a word on approval). */
export function useInvalidateVocabulary() {
  const principal = usePrincipalScope();
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: languageKeys.vocabulary(principal),
    });
  }, [principal, queryClient]);
}
