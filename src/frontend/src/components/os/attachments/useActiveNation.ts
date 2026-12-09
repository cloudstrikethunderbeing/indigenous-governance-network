import type { NationId } from "@/backend";
import { useSampleNationId } from "@/components/os/files/useSampleNationId";

/**
 * Resolve the Nation the Work Mode workspace apps read and write.
 *
 * Work Mode is the sample Nation workspace, always. It is independent of
 * sign-in state and of any Nation the signed-in person created through the
 * launcher: a signed-in person who launched their own Nation still sees the
 * sample Nation in Work Mode, never their own Nation or its founding council
 * state. This keeps Work Mode fully usable on its own and prevents a
 * launcher-created Nation's founding progress from leaking into the read-only
 * workspace after a reload.
 *
 * The sample Nation id is resolved from the backend (`useSampleNationId`)
 * rather than a static fallback, because the backend owns the sample sentinel
 * and a launcher-created Nation can share the static fallback value.
 *
 * The launcher resolves the caller's own Nation separately, so its founding
 * council state stays visible and correct inside the launcher.
 */
export function useActiveNation(): {
  nationId: NationId;
  readOnly: boolean;
  isLoading: boolean;
  signedIn: boolean;
} {
  const sampleNationId = useSampleNationId();

  // Work Mode always reads the read-only sample workspace. Its founding state
  // is empty, so no other person's or stale founding state is ever shown.
  return {
    nationId: sampleNationId,
    readOnly: true,
    isLoading: false,
    signedIn: false,
  };
}
