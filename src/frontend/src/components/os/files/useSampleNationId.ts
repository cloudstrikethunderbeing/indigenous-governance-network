import { useEffect } from "react";

import type { NationId } from "@/backend";
import { sampleNationFallbackId } from "@/data/sampleNation";
import { useEnsureSampleWorkspace, useNations } from "@/hooks/useSovereign";

/**
 * Resolve the built-in sample Nation's id from the backend.
 *
 * The sample Nation is seeded lazily and its id is a backend-owned sentinel, so
 * the frontend must never assume a fixed value. This hook seeds the workspace
 * once and returns the id the backend reports.
 *
 * The id is resolved from the authoritative `listNations` result by selecting
 * the Nation flagged `isSample`, not from a static fallback. The backend's
 * `nextNationId` starts at 0, so the static fallback (1) is a real
 * launcher-created Nation; returning it before the seed resolves would point
 * read-only surfaces at that Nation and leak its founding state. The static
 * fallback is used only when the backend cannot be reached at all, and the
 * sample Nation is read-only for every caller, so it can never write elsewhere.
 *
 * This is the single shared source for the sample Nation id: every surface that
 * needs it (the Work desktop, the Files app, Nation Settings, and any future
 * app) reads it here so the app and the canister agree on which Nation is the
 * sample.
 */
export function useSampleNationId(): NationId {
  const ensureWorkspace = useEnsureSampleWorkspace();
  const { mutate: ensure } = ensureWorkspace;
  const nationsQuery = useNations();

  useEffect(() => {
    ensure();
  }, [ensure]);

  // Prefer the Nation the backend flags as the sample. This is authoritative
  // and never collides with a launcher-created Nation.
  const sampleFromList = (nationsQuery.data ?? []).find(
    (nation) => nation.isSample,
  );
  if (sampleFromList) return sampleFromList.id;

  // The seed mutation reports the sample id directly once it resolves.
  if (ensureWorkspace.data !== undefined) return ensureWorkspace.data;

  // Last resort only: the backend has not answered yet. The sample Nation is
  // read-only for every caller, so this can never write to another Nation.
  return BigInt(sampleNationFallbackId);
}
