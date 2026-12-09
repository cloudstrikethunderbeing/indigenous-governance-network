import { Check, Loader2, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import {
  KinAvatarStyle,
  KinConversationalStyle,
  KinEnvironment,
  KinMicSensitivity,
  KinPersonality,
  type KinSettings,
  type KinVoice,
} from "@/backend";
import { SignInButton } from "@/components/InternetIdentity";
import { useDynamicVisuals } from "@/components/os/living/ambient/useDynamicVisuals";
import {
  DEFAULT_KIN_SETTINGS,
  KIN_RELATIONSHIP_CONTEXT_MAX,
  useKinVoiceOptions,
  useUpdateMyKinSettings,
} from "@/hooks/useKin";
import { useReadyChime } from "@/hooks/useVoice";

/**
 * SOV — Kin personalization sheet: name, voice, personality, avatar and
 * environment. Signed-out visitors see the default Kin and a sign-in hint.
 */
export interface KinSettingsSheetProps {
  /** Whether the sheet is open. */
  open: boolean;
  /** Close the sheet (scrim, close button or Escape). */
  onClose: () => void;
  /** The current Kin settings, shown as the starting values. */
  settings: KinSettings;
  /** Whether the person is signed in; signed-out visitors cannot save. */
  signedIn: boolean;
}

/** The `.sov-kin[data-avatar]` shape for each elemental avatar style. */
export const KIN_AVATAR_ATTR: Record<KinAvatarStyle, string> = {
  [KinAvatarStyle.earth]: "pebble",
  [KinAvatarStyle.water]: "droplet",
  [KinAvatarStyle.fire]: "ember",
  [KinAvatarStyle.air]: "breeze",
};

export const KIN_AVATAR_OPTIONS: { value: KinAvatarStyle; label: string }[] = [
  { value: KinAvatarStyle.earth, label: "Earth" },
  { value: KinAvatarStyle.water, label: "Water" },
  { value: KinAvatarStyle.fire, label: "Fire" },
  { value: KinAvatarStyle.air, label: "Air" },
];

const PERSONALITIES: { value: KinPersonality; label: string }[] = [
  { value: KinPersonality.warm, label: "Warm" },
  { value: KinPersonality.curious, label: "Curious" },
  { value: KinPersonality.calm, label: "Calm" },
  { value: KinPersonality.direct, label: "Direct" },
  { value: KinPersonality.playful, label: "Playful" },
];

const STYLES: { value: KinConversationalStyle; label: string; hint: string }[] =
  [
    {
      value: KinConversationalStyle.balanced,
      label: "Balanced",
      hint: "A natural mix of brief and thorough.",
    },
    {
      value: KinConversationalStyle.concise,
      label: "Concise",
      hint: "Short, to-the-point answers.",
    },
    {
      value: KinConversationalStyle.detailed,
      label: "Detailed",
      hint: "Fuller explanations with context.",
    },
    {
      value: KinConversationalStyle.reflective,
      label: "Reflective",
      hint: "Thoughtful, with questions that help you think.",
    },
    {
      value: KinConversationalStyle.conversational,
      label: "Conversational",
      hint: "Easygoing, like talking with a friend.",
    },
  ];

const ENVIRONMENTS: {
  value: KinEnvironment;
  label: string;
  preview: string;
}[] = [
  {
    value: KinEnvironment.riverbank,
    label: "Riverbank",
    preview:
      "bg-[linear-gradient(180deg,oklch(var(--living-element-water)/0.35)_0%,oklch(var(--living-element-earth)/0.55)_100%)]",
  },
  {
    value: KinEnvironment.forest,
    label: "Forest",
    preview:
      "bg-[linear-gradient(180deg,oklch(var(--living-element-earth)/0.45)_0%,oklch(var(--living-element-earth-deep))_100%)]",
  },
  {
    value: KinEnvironment.meadow,
    label: "Meadow",
    preview:
      "bg-[linear-gradient(180deg,oklch(var(--living-element-fire)/0.25)_0%,oklch(var(--living-element-earth)/0.5)_100%)]",
  },
  {
    value: KinEnvironment.mountain,
    label: "Mountain",
    preview:
      "bg-[linear-gradient(180deg,oklch(var(--living-element-air)/0.35)_0%,oklch(var(--living-element-air-deep))_100%)]",
  },
  {
    value: KinEnvironment.ocean,
    label: "Ocean",
    preview:
      "bg-[linear-gradient(180deg,oklch(var(--living-element-water)/0.4)_0%,oklch(var(--living-element-water-deep))_100%)]",
  },
  {
    value: KinEnvironment.desert,
    label: "Desert",
    preview:
      "bg-[linear-gradient(180deg,oklch(var(--living-element-fire)/0.3)_0%,oklch(var(--living-element-fire-deep)/0.75)_100%)]",
  },
  {
    value: KinEnvironment.night,
    label: "Night",
    preview:
      "bg-[linear-gradient(180deg,oklch(var(--living-element-air-deep))_0%,oklch(var(--living-element-water-deep)/0.9)_100%)]",
  },
];

const NAME_MAX = 32;

const MIC_SENSITIVITIES: {
  value: KinMicSensitivity;
  label: string;
  hint: string;
}[] = [
  {
    value: KinMicSensitivity.natural,
    label: "Natural",
    hint: "Best for a quiet room.",
  },
  {
    value: KinMicSensitivity.reducedSensitivity,
    label: "Reduced Sensitivity",
    hint: "Ignores more background sound, such as a busy home or office.",
  },
  {
    value: KinMicSensitivity.exhibition,
    label: "Exhibition",
    hint: "For loud public spaces; you may need to speak closer to the device.",
  },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 px-1 py-3">
      <legend className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

const chip =
  "sov-swatch min-h-11 rounded-full border-border bg-background/40 px-4 text-sm text-foreground transition-smooth hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Per-device Dynamic visuals: scene changes and cinematic phrases. */
function DynamicVisualsSection() {
  const visuals = useDynamicVisuals();
  return (
    <Section title="On this device">
      <label
        htmlFor="kin-dynamic-visuals"
        className="flex min-h-11 cursor-pointer items-center justify-between gap-3"
      >
        <span className="min-w-0">
          <span className="block text-sm font-medium text-foreground">
            Dynamic visuals
          </span>
          <span className="block text-sm text-muted-foreground">
            {visuals.reducedMotion
              ? "Off while this device asks for reduced motion."
              : "Scene changes and large moving phrases."}
          </span>
        </span>
        <input
          id="kin-dynamic-visuals"
          type="checkbox"
          checked={visuals.preferred}
          onChange={(e) => visuals.setEnabled(e.target.checked)}
          className="size-6 shrink-0 accent-[oklch(var(--living-cyan))]"
          data-ocid="kin_settings.dynamic_visuals.switch"
        />
      </label>
    </Section>
  );
}

function KinSettingsForm({ settings }: { settings: KinSettings }) {
  const [name, setName] = useState(settings.name);
  const [voice, setVoice] = useState<KinVoice>(settings.voice);
  const [personality, setPersonality] = useState(settings.personality);
  const [avatar, setAvatar] = useState(settings.avatar);
  const [environment, setEnvironment] = useState(settings.environment);
  const [micSensitivity, setMicSensitivity] = useState(settings.micSensitivity);
  const [pushToTalk, setPushToTalk] = useState(settings.pushToTalk);
  const [firstPerson, setFirstPerson] = useState(settings.firstPerson);
  const [conversationalStyle, setConversationalStyle] = useState(
    settings.conversationalStyle,
  );
  const [relationshipContext, setRelationshipContext] = useState(
    settings.relationshipContext,
  );
  const readyChime = useReadyChime();
  const [saved, setSaved] = useState(false);
  const voices = useKinVoiceOptions();
  const update = useUpdateMyKinSettings();

  const trimmed = name.trim();
  const nameError =
    trimmed.length === 0
      ? "Give your Kin a name."
      : trimmed.length > NAME_MAX
        ? `Keep the name to ${NAME_MAX} characters.`
        : null;
  const voiceChanged = voice !== settings.voice;
  const contextTrimmed = relationshipContext.trim();
  const contextError =
    contextTrimmed.length > KIN_RELATIONSHIP_CONTEXT_MAX
      ? `Keep this to ${KIN_RELATIONSHIP_CONTEXT_MAX} characters.`
      : null;
  const selectedVoice = voices.data?.find((v) => v.voice === voice);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (nameError || contextError) return;
    setSaved(false);
    update.mutate(
      {
        name: trimmed,
        voice,
        personality,
        avatar,
        environment,
        micSensitivity,
        pushToTalk,
        firstPerson,
        conversationalStyle,
        relationshipContext: contextTrimmed,
      },
      { onSuccess: () => setSaved(true) },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      <div className="flex flex-col items-center gap-2 py-3">
        <div
          className="sov-kin !h-16 !w-16"
          data-avatar={KIN_AVATAR_ATTR[avatar]}
          aria-hidden="true"
        />
        <span className="sov-kin-name">{trimmed || settings.name}</span>
      </div>

      <Section title="Name">
        <input
          id="kin-name"
          aria-label="Kin name"
          value={name}
          maxLength={NAME_MAX + 8}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
          className="h-11 w-full rounded-xl border border-input bg-background/60 px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? "kin-name-error" : undefined}
          data-ocid="kin_settings.name.input"
        />
        {nameError && (
          <p
            id="kin-name-error"
            className="mt-1.5 text-sm text-destructive"
            data-ocid="kin_settings.name.error_state"
          >
            {nameError}
          </p>
        )}
      </Section>

      <Section title="Voice">
        {voices.isLoading ? (
          <div
            className="flex h-11 items-center gap-2 text-sm text-muted-foreground"
            data-ocid="kin_settings.voice.loading_state"
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading voices
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {(voices.data ?? []).map((option, index) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={voice === option.voice}
                onClick={() => setVoice(option.voice)}
                className={chip}
                data-ocid={`kin_settings.voice.toggle.${index + 1}`}
              >
                {option.displayName}
              </button>
            ))}
          </div>
        )}
        {selectedVoice && (
          <p className="mt-2 text-sm text-muted-foreground">
            {selectedVoice.description}
          </p>
        )}
        {voiceChanged && (
          <p className="mt-1 text-sm text-foreground">
            The new voice begins with your next voice session.
          </p>
        )}
      </Section>

      <Section title="Personality">
        <div className="flex flex-wrap gap-2">
          {PERSONALITIES.map((p) => (
            <button
              key={p.value}
              type="button"
              aria-pressed={personality === p.value}
              onClick={() => setPersonality(p.value)}
              className={chip}
              data-ocid={`kin_settings.personality.${p.value}.toggle`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="How Kin talks with you">
        <label
          htmlFor="kin-first-person"
          className="flex min-h-11 cursor-pointer items-center justify-between gap-3"
        >
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">
              Speak as itself
            </span>
            <span className="block text-sm text-muted-foreground">
              {firstPerson
                ? "Kin says “I” and talks with you directly."
                : "Kin refers to itself by name."}
            </span>
          </span>
          <input
            id="kin-first-person"
            type="checkbox"
            checked={firstPerson}
            onChange={(e) => {
              setFirstPerson(e.target.checked);
              setSaved(false);
            }}
            className="size-6 shrink-0 accent-[oklch(var(--living-cyan))]"
            data-ocid="kin_settings.first_person.switch"
          />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {STYLES.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={conversationalStyle === s.value}
              onClick={() => {
                setConversationalStyle(s.value);
                setSaved(false);
              }}
              className={chip}
              data-ocid={`kin_settings.style.${s.value}.toggle`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {STYLES.find((s) => s.value === conversationalStyle)?.hint}
        </p>
        <label
          htmlFor="kin-relationship-context"
          className="mt-3 block text-sm font-medium text-foreground"
        >
          What Kin is to you
        </label>
        <textarea
          id="kin-relationship-context"
          value={relationshipContext}
          rows={2}
          maxLength={KIN_RELATIONSHIP_CONTEXT_MAX + 40}
          onChange={(e) => {
            setRelationshipContext(e.target.value);
            setSaved(false);
          }}
          placeholder="e.g. A thinking partner for my work and family life"
          className="mt-1.5 w-full resize-none rounded-xl border border-input bg-background/60 px-4 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-invalid={contextError ? true : undefined}
          aria-describedby="kin-relationship-context-hint"
          data-ocid="kin_settings.relationship_context.textarea"
        />
        <p
          id="kin-relationship-context-hint"
          className={`mt-1 text-right text-xs ${contextError ? "text-destructive" : "text-muted-foreground"}`}
          data-ocid={
            contextError
              ? "kin_settings.relationship_context.error_state"
              : undefined
          }
        >
          {contextError ??
            `${contextTrimmed.length}/${KIN_RELATIONSHIP_CONTEXT_MAX}`}
        </p>
      </Section>

      <Section title="Look">
        <div className="grid grid-cols-4 gap-2">
          {KIN_AVATAR_OPTIONS.map((a) => (
            <button
              key={a.value}
              type="button"
              aria-pressed={avatar === a.value}
              onClick={() => setAvatar(a.value)}
              className="sov-swatch flex flex-col items-center gap-1.5 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-ocid={`kin_settings.avatar.${a.value}.toggle`}
            >
              <span
                className="sov-kin !h-9 !w-9 !animate-none"
                data-avatar={KIN_AVATAR_ATTR[a.value]}
                aria-hidden="true"
              />
              <span className="text-xs text-foreground">{a.label}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Place">
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {ENVIRONMENTS.map((env) => (
            <button
              key={env.value}
              type="button"
              aria-pressed={environment === env.value}
              onClick={() => setEnvironment(env.value)}
              className="sov-swatch flex flex-col items-center gap-1 p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-ocid={`kin_settings.environment.${env.value}.toggle`}
            >
              <span
                className={`block h-10 w-full rounded-xl ${env.preview}`}
                aria-hidden="true"
              />
              <span className="text-xs text-foreground">{env.label}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Microphone">
        <div className="flex flex-wrap gap-2">
          {MIC_SENSITIVITIES.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={micSensitivity === m.value}
              onClick={() => {
                setMicSensitivity(m.value);
                setSaved(false);
              }}
              className={chip}
              data-ocid={`kin_settings.mic_sensitivity.${m.value}.toggle`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {MIC_SENSITIVITIES.find((m) => m.value === micSensitivity)?.hint}
        </p>
        <label
          htmlFor="kin-push-to-talk"
          className="mt-3 flex min-h-11 cursor-pointer items-center justify-between gap-3"
        >
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">
              Push to talk
            </span>
            <span className="block text-sm text-muted-foreground">
              Start in push to talk: Kin listens only while you hold the
              microphone. Anytime, hold the microphone to talk or tap it for
              hands-free.
            </span>
          </span>
          <input
            id="kin-push-to-talk"
            type="checkbox"
            checked={pushToTalk}
            onChange={(e) => {
              setPushToTalk(e.target.checked);
              setSaved(false);
            }}
            className="size-6 shrink-0 accent-[oklch(var(--living-cyan))]"
            data-ocid="kin_settings.push_to_talk.switch"
          />
        </label>
        <label
          htmlFor="kin-ready-chime"
          className="mt-3 flex min-h-11 cursor-pointer items-center justify-between gap-3"
        >
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">
              Ready chime
            </span>
            <span className="block text-sm text-muted-foreground">
              A soft tone when Kin starts listening. Saved on this device.
            </span>
          </span>
          <input
            id="kin-ready-chime"
            type="checkbox"
            checked={readyChime.enabled}
            onChange={(e) => readyChime.setEnabled(e.target.checked)}
            className="size-6 shrink-0 accent-[oklch(var(--living-cyan))]"
            data-ocid="kin_settings.ready_chime.switch"
          />
        </label>
        <p className="mt-1 text-sm text-muted-foreground">
          Microphone changes begin with your next voice session.
        </p>
      </Section>

      <div className="sticky bottom-0 mt-2 flex flex-col gap-2 bg-inherit pt-2">
        {update.isError && (
          <p
            className="text-sm text-destructive"
            role="alert"
            data-ocid="kin_settings.error_state"
          >
            {update.error.message}
          </p>
        )}
        {saved && !update.isPending && (
          <output
            className="flex items-center gap-1.5 text-sm text-foreground"
            data-ocid="kin_settings.success_state"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Saved
          </output>
        )}
        <button
          type="submit"
          disabled={
            update.isPending || nameError !== null || contextError !== null
          }
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-medium text-primary-foreground transition-smooth hover:opacity-90 disabled:opacity-50"
          data-ocid="kin_settings.save_button"
        >
          {update.isPending && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          Save
        </button>
      </div>
    </form>
  );
}

export default function KinSettingsSheet({
  open,
  onClose,
  settings,
  signedIn,
}: KinSettingsSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  // The parent passes a new onClose on every render; keep the latest in a ref
  // so focus moves only when the sheet opens or closes, never on a re-render
  // (which would close an open picker and scroll the sheet to the top).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  const shown = signedIn ? settings : DEFAULT_KIN_SETTINGS;

  return (
    <>
      <button
        type="button"
        className="sov-sheet-scrim"
        aria-label="Close Kin settings"
        onClick={onClose}
        data-ocid="kin_settings.close_button"
      />
      <section
        className="sov-sheet animate-sov-sheet-up"
        aria-labelledby="kin-settings-title"
        data-ocid="kin_settings.sheet"
      >
        <div className="sov-sheet-handle" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3 px-1 pb-1">
          <h2
            id="kin-settings-title"
            className="font-display text-xl text-foreground"
          >
            Your Kin
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="sov-control"
            data-ocid="kin_settings.cancel_button"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {signedIn ? (
          <KinSettingsForm settings={shown} />
        ) : (
          <div
            className="flex flex-col items-center gap-3 px-2 py-6 text-center"
            data-ocid="kin_settings.signed_out.panel"
          >
            <div
              className="sov-kin"
              data-avatar={KIN_AVATAR_ATTR[shown.avatar]}
              aria-hidden="true"
            />
            <span className="sov-kin-name">{shown.name}</span>
            <p className="max-w-xs text-sm text-muted-foreground">
              Sign in to name your Kin and choose its voice, look and place.
            </p>
            <SignInButton className="min-h-11 rounded-full" />
          </div>
        )}
        <DynamicVisualsSection />
      </section>
    </>
  );
}
