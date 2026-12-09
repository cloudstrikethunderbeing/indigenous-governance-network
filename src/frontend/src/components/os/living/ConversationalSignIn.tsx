import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Loader2 } from "lucide-react";

import { signInErrorText } from "@/components/InternetIdentity";
import EmbeddedPreviewNotice from "@/components/os/living/EmbeddedPreviewNotice";
import { rememberSignInReturn } from "@/lib/signInReturn";

/**
 * SOV — the ultra-minimal welcome sign-in: one short line and one Internet
 * Identity button. Authentication status comes from `isAuthenticated` (true
 * for a fresh login and a restored session), so a signed-in person never sees
 * it. A real login error is shown plainly; inside an embedded frame, where the
 * sign-in popup is often blocked, an "Open in browser" action appears with it.
 */
export default function ConversationalSignIn({
  onDismiss,
  line = "Your Kin is waiting. Sign in to begin.",
}: {
  /** Optional: close and return without signing in (public demo only). */
  onDismiss?: () => void;
  /** The one short welcome line. */
  line?: string;
}) {
  const { login, isInitializing, isLoggingIn, isLoginError, loginError } =
    useInternetIdentity();

  const busy = isInitializing || isLoggingIn;
  const buttonLabel = isInitializing
    ? "Preparing sign-in…"
    : isLoggingIn
      ? "Signing in…"
      : "Sign in with Internet Identity";

  return (
    <section
      data-ocid="living.sign_in_panel"
      aria-label="Sign in"
      className="mx-auto flex w-full max-w-sm flex-col items-center gap-5 text-center"
    >
      <p className="text-balance font-display text-xl leading-snug text-[oklch(var(--living-foreground))]">
        {line}
      </p>
      <button
        type="button"
        data-ocid="living.sign_in_button"
        disabled={busy}
        onClick={() => {
          // Keep the popup inside the activation frame: no await before login.
          rememberSignInReturn();
          login();
        }}
        className="living-focus inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[oklch(var(--living-cyan))] px-6 text-base font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : null}
        {buttonLabel}
      </button>

      {isLoginError ? (
        <div className="flex flex-col items-center gap-1">
          <p
            role="alert"
            data-ocid="living.sign_in_error_state"
            className="break-words text-sm leading-relaxed text-[oklch(var(--living-element-fire))]"
          >
            {signInErrorText(loginError)}
          </p>
          <EmbeddedPreviewNotice ocid="living.sign_in.open_in_browser_link" />
        </div>
      ) : null}

      {onDismiss ? (
        <button
          type="button"
          data-ocid="living.sign_in_dismiss_button"
          onClick={onDismiss}
          className="living-focus inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
        >
          Not now
        </button>
      ) : null}
    </section>
  );
}
