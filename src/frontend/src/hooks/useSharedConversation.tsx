import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ConversationContext,
  ConversationOwnership,
  type SidekickConversationId,
} from "@/backend";
import { KinFloatingOrb } from "@/components/os/living/KinFloatingOrb";
import { useRegisterNarrationVoice } from "@/components/os/tour/useTourNarration";
import {
  type ConversationAccess,
  type ConversationController,
  useConversationController,
} from "@/hooks/useConversationController";
import { useSharedActor } from "@/hooks/useEngine";
import {
  useActiveNationSelection,
  useModeNavigation,
  useScreenHistory,
} from "@/hooks/useLivingMode";

/** Fired once when Exhibition ends, so Exhibition-only Reveal/Hide clears. */
export const EXHIBITION_EXIT_EVENT = "sovereign:exhibition-exit";

/** What the surface currently showing the conversation asks for. */
export interface ConversationSurfaceConfig {
  /** The access level of the surface (defaults to the signed-in level). */
  access?: ConversationAccess;
  /** The Nation to scope to; undefined keeps the active Nation. */
  nation?: bigint | null;
  /** Called when a visitor must sign in before the model can answer. */
  onRequireSignIn?: () => void;
}

export interface SharedConversation {
  /** The one controller every surface renders; same API as before. */
  controller: ConversationController;
  /** The one live voice session, surviving mode switches. */
  voice: ConversationController["voice"];
  /** Whether the isolated Exhibition visitor conversation is active. */
  exhibition: boolean;
  /** Remember the current conversation and switch to an isolated visit. */
  enterExhibition: () => Promise<void>;
  /** Restore the administrator's conversation and clear Exhibition state. */
  exitExhibition: () => Promise<void>;
  /** Client-side switch to Work Mode; the provider and voice survive. */
  goToWorkMode: () => void;
  /** Client-side switch to the Living surface. */
  goToLivingMode: () => void;
  /** Open any registered app or experience through the one opener. */
  openAppByKey: ConversationController["openAppByKey"];
  /** Return to the screen shown before the current one opened. */
  returnToPreviousScreen: (path?: string) => boolean;
  /** Used by useConversationSurface; surfaces call that hook instead. */
  setSurface: (config: ConversationSurfaceConfig | null) => void;
}

const SharedConversationContext = createContext<SharedConversation | null>(
  null,
);

/**
 * Owns one conversation controller and one voice session for the person, above
 * the router outlet, so Living, Work, Guided Discovery, Exhibition and the
 * Public Demo all continue the same conversation without reconnecting.
 */
export function ConversationProvider({ children }: { children: ReactNode }) {
  const { identity, isAuthenticated } = useInternetIdentity();
  const principalText = identity?.getPrincipal().toText() ?? null;
  const { activeNation } = useActiveNationSelection(principalText);
  const { actor } = useSharedActor();

  const [surface, setSurfaceState] = useState<ConversationSurfaceConfig | null>(
    null,
  );
  const [exhibition, setExhibition] = useState(false);
  const signedIn = isAuthenticated;

  const access: ConversationAccess = exhibition
    ? "projection"
    : (surface?.access ?? (signedIn ? "authenticated" : "public"));
  const nation = exhibition
    ? null
    : surface?.nation !== undefined
      ? surface.nation
      : (activeNation?.id ?? null);

  const controller = useConversationController({
    access,
    nation,
    signedIn,
    onRequireSignIn: surface?.onRequireSignIn,
    context: exhibition ? ConversationContext.exhibition : undefined,
  });
  const { voice } = controller;
  // Desktop tours narrate through this one voice whenever it is connected.
  useRegisterNarrationVoice(voice, controller.quietWork);

  const controllerRef = useRef(controller);
  controllerRef.current = controller;
  const actorRef = useRef(actor);
  actorRef.current = actor;
  // The administrator's conversation before Exhibition, kept locally too.
  const returnIdRef = useRef<SidekickConversationId | null>(null);
  const exhibitionRef = useRef(exhibition);
  exhibitionRef.current = exhibition;

  const enterExhibition = useCallback(async () => {
    if (exhibitionRef.current) return;
    const current = controllerRef.current.conversationId;
    returnIdRef.current = current;
    exhibitionRef.current = true;
    setExhibition(true);
    try {
      await actorRef.current?.recordExhibitionReturnConversation(current);
    } catch {
      // The local copy still restores the conversation on exit.
    }
  }, []);

  const exitExhibition = useCallback(async () => {
    if (!exhibitionRef.current) return;
    exhibitionRef.current = false;
    setExhibition(false);
    const backend = actorRef.current;
    let returnId = returnIdRef.current;
    if (backend) {
      try {
        returnId =
          (await backend.getExhibitionReturnConversation()) ?? returnId;
      } catch {
        // Fall back to the locally remembered conversation.
      }
    }
    returnIdRef.current = null;
    window.dispatchEvent(new CustomEvent(EXHIBITION_EXIT_EVENT));
    const active = controllerRef.current;
    if (returnId === null || active.conversationId === returnId) return;
    try {
      const ownership = backend
        ? await backend.checkConversationOwnership(returnId)
        : ConversationOwnership.owned;
      if (ownership !== ConversationOwnership.owned) return;
      const failure = await controllerRef.current.resumeConversation(returnId);
      // A conversation that cannot be resumed is left quietly; a fresh one
      // starts on the next exchange without an error screen.
      if (failure !== null) controllerRef.current.setNotice(null);
    } catch {
      // Keep the current conversation.
    }
  }, []);

  const { goToMode, returnToPreviousScreen } = useModeNavigation();
  // Every route change is recorded once here, above the router outlet, so
  // closing an app returns to the screen shown before it opened.
  useScreenHistory();
  const goToWorkMode = useCallback(() => goToMode("desktop"), [goToMode]);
  const goToLivingMode = useCallback(() => goToMode("living"), [goToMode]);
  const setSurface = useCallback(
    (config: ConversationSurfaceConfig | null) => setSurfaceState(config),
    [],
  );

  const value = useMemo<SharedConversation>(
    () => ({
      controller,
      voice,
      exhibition,
      enterExhibition,
      exitExhibition,
      goToWorkMode,
      goToLivingMode,
      openAppByKey: controller.openAppByKey,
      returnToPreviousScreen,
      setSurface,
    }),
    [
      controller,
      voice,
      exhibition,
      enterExhibition,
      exitExhibition,
      goToWorkMode,
      goToLivingMode,
      returnToPreviousScreen,
      setSurface,
    ],
  );

  return (
    <SharedConversationContext.Provider value={value}>
      {/* The one player for Kin's voice on every screen: never duplicated. */}
      {/* biome-ignore lint/a11y/useMediaCaption: live realtime voice stream; each screen shows captions */}
      <audio ref={voice.remoteAudioRef} autoPlay className="hidden" />
      {children}
      {/* The one floating Kin orb, on the same controller and voice. */}
      <KinFloatingOrb
        controller={controller}
        signedIn={signedIn}
        exhibition={exhibition}
      />
    </SharedConversationContext.Provider>
  );
}

/** The one shared conversation; must be used under ConversationProvider. */
export function useSharedConversation(): SharedConversation {
  const value = useContext(SharedConversationContext);
  if (!value)
    throw new Error("useSharedConversation needs a ConversationProvider.");
  return value;
}

/**
 * Declare the access level and Nation a mounted surface needs. The shared
 * controller follows it while the surface is mounted.
 */
export function useConversationSurface(config: ConversationSurfaceConfig) {
  const { setSurface } = useSharedConversation();
  const { access, nation, onRequireSignIn } = config;
  const requireRef = useRef(onRequireSignIn);
  requireRef.current = onRequireSignIn;
  const hasRequire = onRequireSignIn !== undefined;
  useEffect(() => {
    setSurface({
      access,
      nation,
      onRequireSignIn: hasRequire ? () => requireRef.current?.() : undefined,
    });
    return () => setSurface(null);
  }, [setSurface, access, nation, hasRequire]);
}

/**
 * The shared controller as an Exhibition surface (for example the desktop
 * projection) uses it: the same one controller and voice, never a second
 * engine. ProjectionMode enters and exits Exhibition; both are idempotent, and
 * exit restores the administrator's conversation without visitor content.
 */
export function useExhibitionConversation(): SharedConversation & {
  /** Whether the controller is currently in the Exhibition context. */
  inExhibition: boolean;
} {
  const shared = useSharedConversation();
  return {
    ...shared,
    inExhibition:
      shared.exhibition &&
      shared.controller.conversationContext === ConversationContext.exhibition,
  };
}

/** Run a handler when Exhibition ends (for example to clear Reveal/Hide). */
export function useExhibitionExit(handler: () => void) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    const listener = () => handlerRef.current();
    window.addEventListener(EXHIBITION_EXIT_EVENT, listener);
    return () => window.removeEventListener(EXHIBITION_EXIT_EVENT, listener);
  }, []);
}
