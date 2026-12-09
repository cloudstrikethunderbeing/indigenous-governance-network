import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Eye, EyeOff } from "lucide-react";
import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { ExhibitionSessionState } from "@/backend";
import { useMyExhibitionSessions } from "@/hooks/useLivingIntelligence";
import { useExhibitionExit } from "@/hooks/useSharedConversation";

/**
 * Exhibition masking for the public Living canvas. While the signed-in
 * owner's exhibition session is open (or paused), personal information — the
 * greeting name, profile facts and private record values — is replaced with a
 * neutral mask. Only that owner sees the Reveal control; the text itself is
 * never rendered while masked, so it cannot be read from the screen.
 */

export interface ExhibitionMasking {
  /** Whether personal information must be masked on this canvas. */
  masked: boolean;
  /** Whether the signed-in owner of the session may reveal it. */
  canReveal: boolean;
  /** Whether the owner has temporarily revealed personal information. */
  revealed: boolean;
  setRevealed: (next: boolean) => void;
}

const MaskingContext = createContext<ExhibitionMasking>({
  masked: false,
  canReveal: false,
  revealed: false,
  setRevealed: () => undefined,
});

export function useExhibitionMasking(): ExhibitionMasking {
  return useContext(MaskingContext);
}

export function ExhibitionMaskingProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { identity, isAuthenticated } = useInternetIdentity();
  const sessions = useMyExhibitionSessions();
  const [revealed, setRevealed] = useState(false);
  const me = identity?.getPrincipal().toText() ?? null;
  const active = (sessions.data ?? []).find(
    (session) => session.state !== ExhibitionSessionState.closed,
  );
  const masked = isAuthenticated && active !== undefined;
  const canReveal =
    masked &&
    active !== undefined &&
    me !== null &&
    active.owner.toText() === me;

  // Sensitive details are never left revealed once Exhibition ends: the
  // shared exit event and a closed session both return to hidden.
  useExhibitionExit(() => setRevealed(false));
  useEffect(() => {
    if (!masked) setRevealed(false);
  }, [masked]);

  return (
    <MaskingContext.Provider
      value={{
        masked: masked && !(canReveal && revealed),
        canReveal,
        revealed: canReveal && revealed,
        setRevealed,
      }}
    >
      {children}
    </MaskingContext.Provider>
  );
}

/** Personal text, replaced by a neutral mask during an exhibition. */
export function Masked({
  children,
  label = "Private",
}: {
  children: ReactNode;
  label?: string;
}) {
  const { masked } = useExhibitionMasking();
  if (!masked) return <>{children}</>;
  return (
    <span className="sov-masked" data-ocid="living.masked" aria-label={label}>
      ••••
    </span>
  );
}

/** The owner-only Reveal / Hide control for masked personal information. */
export function RevealControl() {
  const { canReveal, revealed, setRevealed, masked } = useExhibitionMasking();
  if (!canReveal) return null;
  return (
    <div className="flex items-center justify-center gap-2">
      {masked ? (
        <span className="sov-masked-note">Personal details hidden</span>
      ) : null}
      <button
        type="button"
        aria-pressed={revealed}
        onClick={() => setRevealed(!revealed)}
        data-ocid="living.exhibition.reveal_toggle"
        className="sov-reveal pointer-events-auto"
      >
        {revealed ? (
          <EyeOff className="size-4" aria-hidden="true" />
        ) : (
          <Eye className="size-4" aria-hidden="true" />
        )}
        {revealed ? "Hide" : "Reveal"}
      </button>
    </div>
  );
}
