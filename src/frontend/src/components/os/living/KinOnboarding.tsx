import { ArrowLeft, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { type KinAvatarStyle, KinOnboardingStatus } from "@/backend";
import {
  KIN_AVATAR_ATTR,
  KIN_AVATAR_OPTIONS,
} from "@/components/os/living/KinSettingsSheet";
import {
  useMyKinSettings,
  useSetKinOnboardingStatus,
  useUpdateMyKinSettings,
} from "@/hooks/useKin";

/**
 * SOV — optional Kin introduction. Kin says hello, then invites the person to
 * name it and pick a look. Skippable at every step. It can be reopened from the
 * menu ("Get to know me") or by asking Kin; reopening never resets identity or
 * deletes knowledge — Skip then simply closes it.
 */
export interface KinOnboardingProps {
  open: boolean;
  onClose: () => void;
}

const NAME_MAX = 32;
const STEPS = 3;

function OnboardingFlow({ onClose }: { onClose: () => void }) {
  const { settings, signedIn } = useMyKinSettings();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(settings.name);
  const [avatar, setAvatar] = useState<KinAvatarStyle>(settings.avatar);
  const update = useUpdateMyKinSettings();
  const setStatus = useSetKinOnboardingStatus();
  const skipRef = useRef<HTMLButtonElement>(null);

  const trimmed = name.trim();
  const nameError =
    trimmed.length === 0
      ? "Give your Kin a name."
      : trimmed.length > NAME_MAX
        ? `Keep the name to ${NAME_MAX} characters.`
        : null;
  const pending = update.isPending || setStatus.isPending;
  const error = update.error ?? setStatus.error;

  useEffect(() => {
    skipRef.current?.focus();
  }, []);

  const handleSkip = () => {
    // Revisiting after finishing or skipping: closing changes nothing saved.
    if (!signedIn || settings.onboarding !== KinOnboardingStatus.notStarted) {
      onClose();
      return;
    }
    setStatus.mutate(KinOnboardingStatus.skipped, { onSuccess: onClose });
  };

  const handleDone = async () => {
    if (nameError) {
      setStep(1);
      return;
    }
    try {
      if (trimmed !== settings.name || avatar !== settings.avatar) {
        await update.mutateAsync({ name: trimmed, avatar });
      }
      await setStatus.mutateAsync(KinOnboardingStatus.completed);
      onClose();
    } catch {
      // The error message is shown from the mutation state.
    }
  };

  const shownName = trimmed || settings.name;

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2 px-1">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            aria-label="Back"
            className="sov-control"
            data-ocid="kin_onboarding.back_button"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : (
          <span className="h-11 w-11" aria-hidden="true" />
        )}
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: STEPS }, (_, i) => `dot-${i}`).map((id, i) => (
            <span
              key={id}
              className={`h-1.5 w-6 rounded-full transition-smooth ${
                i <= step ? "bg-primary" : "bg-muted"
              }`}
            />
          ))}
        </div>
        <button
          ref={skipRef}
          type="button"
          onClick={handleSkip}
          disabled={pending}
          className="min-h-11 rounded-full px-4 text-sm text-muted-foreground transition-smooth hover:bg-muted hover:text-foreground disabled:opacity-50"
          data-ocid="kin_onboarding.skip_button"
        >
          Skip
        </button>
      </div>

      <div className="flex flex-col items-center gap-3 px-2 pt-4 pb-2 text-center">
        <div
          className="sov-kin"
          data-avatar={KIN_AVATAR_ATTR[avatar]}
          aria-hidden="true"
        />
        <span className="sov-kin-name">{shownName}</span>
      </div>

      <div
        key={step}
        className="min-h-[9.5rem] px-2 pb-2 animate-sov-sheet-up"
        aria-live="polite"
      >
        {step === 0 && (
          <div className="text-center">
            <h2 className="font-display text-2xl text-foreground">
              Hello, I'm your Kin.
            </h2>
            <p className="mx-auto mt-2 max-w-xs text-base text-muted-foreground">
              Talk to me about anything. I'll keep your notes, reminders and
              plans close.
            </p>
          </div>
        )}

        {step === 1 && (
          <div>
            <h2 className="text-center font-display text-2xl text-foreground">
              What would you like to call me?
            </h2>
            <input
              aria-label="Kin name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={NAME_MAX + 8}
              className="mt-4 h-12 w-full rounded-xl border border-input bg-background/60 px-4 text-center text-lg text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-invalid={nameError ? true : undefined}
              data-ocid="kin_onboarding.name.input"
            />
            {nameError && (
              <p
                className="mt-1.5 text-center text-sm text-destructive"
                data-ocid="kin_onboarding.name.error_state"
              >
                {nameError}
              </p>
            )}
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="text-center font-display text-2xl text-foreground">
              Pick my look
            </h2>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {KIN_AVATAR_OPTIONS.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  aria-pressed={avatar === a.value}
                  onClick={() => setAvatar(a.value)}
                  className="sov-swatch flex flex-col items-center gap-1.5 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  data-ocid={`kin_onboarding.avatar.${a.value}.toggle`}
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
          </div>
        )}
      </div>

      {!signedIn && (
        <p className="px-2 pb-2 text-center text-sm text-muted-foreground">
          Sign in to keep your Kin's name and look.
        </p>
      )}
      {error && (
        <p
          className="px-2 pb-2 text-center text-sm text-destructive"
          role="alert"
          data-ocid="kin_onboarding.error_state"
        >
          {error.message}
        </p>
      )}

      {step < STEPS - 1 ? (
        <button
          type="button"
          onClick={() => setStep((s) => s + 1)}
          disabled={step === 1 && nameError !== null}
          className="mt-2 min-h-12 w-full rounded-full bg-primary px-6 text-base font-medium text-primary-foreground transition-smooth hover:opacity-90 disabled:opacity-50"
          data-ocid="kin_onboarding.next_button"
        >
          {step === 0 ? "Get to know me" : "Next"}
        </button>
      ) : (
        <button
          type="button"
          onClick={signedIn ? handleDone : onClose}
          disabled={pending}
          className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-medium text-primary-foreground transition-smooth hover:opacity-90 disabled:opacity-50"
          data-ocid="kin_onboarding.confirm_button"
        >
          {pending && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          Done
        </button>
      )}
    </div>
  );
}

export default function KinOnboarding({ open, onClose }: KinOnboardingProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      <div className="sov-sheet-scrim" aria-hidden="true" />
      <section
        className="sov-sheet animate-sov-sheet-up"
        aria-label="Meet your Kin"
        data-ocid="kin_onboarding.dialog"
      >
        <div className="sov-sheet-handle" aria-hidden="true" />
        <OnboardingFlow onClose={onClose} />
      </section>
    </>
  );
}
