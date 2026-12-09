import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQueryClient } from "@tanstack/react-query";
import { LogIn, LogOut, UserCheck } from "lucide-react";

import { signInErrorText } from "@/components/InternetIdentity";
import { rememberSignInReturn } from "@/lib/signInReturn";

/** A short, human-readable form of a principal for the signed-in chip. */
function shortPrincipal(principal: string): string {
  if (principal.length <= 12) return principal;
  return `${principal.slice(0, 5)}…${principal.slice(-4)}`;
}

/**
 * The workspace account control. When nobody is signed in it offers a clear
 * "Sign in" action; once signed in it shows who is signed in and offers a way
 * to sign out. It is mounted in the Work Mode desktop header, the Living Mode
 * surface and the Help dialog so a person can always find sign-in from the
 * workspace.
 *
 * Signing in keeps the person on the page they were on: Internet Identity opens
 * in a popup and the app keeps its current URL. An invitation destination is
 * remembered first so a shared invitation link still returns them to it.
 */
export default function OsAccountControl({
  variant = "header",
}: {
  /** `header` is the compact desktop chip; `panel` is a full-width Help row. */
  variant?: "header" | "panel";
}) {
  const {
    identity,
    isAuthenticated,
    isInitializing,
    isLoggingIn,
    isLoginError,
    loginError,
    login,
    clear,
  } = useInternetIdentity();
  const queryClient = useQueryClient();
  const principal = identity?.getPrincipal().toText() ?? null;

  const busy = isInitializing || isLoggingIn;

  function signIn() {
    // Keep the popup inside the click's activation frame: no await before login.
    rememberSignInReturn();
    login();
  }

  function signOut() {
    void queryClient.cancelQueries();
    queryClient.clear();
    clear();
  }

  if (variant === "panel") {
    return (
      <div data-ocid="os.account.panel" className="space-y-2">
        {isAuthenticated && principal ? (
          <>
            <div className="flex items-start gap-3 rounded-md border border-border bg-card p-3">
              <UserCheck
                className="mt-0.5 size-4 shrink-0 text-accent"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium text-foreground">
                  You are signed in
                </p>
                <p
                  data-ocid="os.account.principal"
                  className="break-all font-mono text-[11px] text-muted-foreground"
                >
                  {principal}
                </p>
              </div>
            </div>
            <button
              type="button"
              data-ocid="os.account.sign_out_button"
              onClick={signOut}
              className="os-focus-ring inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-smooth hover:border-primary/50"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </button>
          </>
        ) : (
          <>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Sign in with Internet Identity to launch a Nation and keep your
              work tied to your account. You can keep exploring without signing
              in.
            </p>
            <button
              type="button"
              data-ocid="os.account.sign_in_button"
              disabled={busy}
              onClick={signIn}
              className="os-focus-ring inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[oklch(var(--os2-cyan))] px-4 text-sm font-semibold text-[oklch(var(--os2-ground-deep))] transition-smooth hover:opacity-90 disabled:opacity-60"
            >
              <LogIn className="size-4" aria-hidden="true" />
              {isInitializing
                ? "Loading sign-in…"
                : isLoggingIn
                  ? "Signing in…"
                  : "Sign in with Internet Identity"}
            </button>
          </>
        )}
        {isLoginError ? (
          <p
            role="alert"
            data-ocid="os.account.error_state"
            className="text-xs leading-relaxed text-[oklch(var(--os2-element-fire,var(--os2-cyan)))]"
          >
            {signInErrorText(loginError)}
          </p>
        ) : null}
      </div>
    );
  }

  if (isAuthenticated && principal) {
    return (
      <div
        data-ocid="os.account.signed_in"
        className="flex items-center gap-2 rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.7)] py-1 pl-2 pr-1"
      >
        <span
          aria-hidden="true"
          className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--os2-cyan))] text-[oklch(var(--os2-ground-deep))]"
        >
          <UserCheck className="size-3.5" />
        </span>
        <span
          data-ocid="os.account.principal"
          className="hidden max-w-[8rem] truncate font-mono text-[0.7rem] text-[oklch(var(--os2-foreground))] sm:block"
          title={principal}
        >
          {shortPrincipal(principal)}
        </span>
        <button
          type="button"
          data-ocid="os.account.sign_out_button"
          aria-label="Sign out"
          onClick={signOut}
          className="os2-focus flex size-9 shrink-0 items-center justify-center rounded-full text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))]"
        >
          <LogOut className="size-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        data-ocid="os.account.sign_in_button"
        disabled={busy}
        onClick={signIn}
        className="os2-focus inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[oklch(var(--os2-cyan))] px-4 text-sm font-semibold text-[oklch(var(--os2-ground-deep))] transition-smooth hover:opacity-90 disabled:opacity-60"
      >
        <LogIn className="size-4" aria-hidden="true" />
        {isInitializing ? "Loading…" : isLoggingIn ? "Signing in…" : "Sign in"}
      </button>
      {isLoginError ? (
        <p
          role="alert"
          data-ocid="os.account.error_state"
          className="max-w-[12rem] text-right text-[0.7rem] leading-snug text-[oklch(var(--os2-foreground))]"
        >
          {signInErrorText(loginError)}
        </p>
      ) : null}
    </div>
  );
}
