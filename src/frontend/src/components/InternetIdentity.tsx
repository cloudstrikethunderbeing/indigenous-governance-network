import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";

import { rememberSignInReturn } from "@/lib/signInReturn";

/**
 * The real Internet Identity login error as plain, safe text: known codes get
 * a clear explanation, other messages are shown trimmed of long tokens and
 * links so no identifier or credential is ever displayed.
 */
export function signInErrorText(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const message = raw.trim();
  const lower = message.toLowerCase();
  if (lower.includes("userinterrupt") || lower.includes("closed")) {
    return "The sign-in window was closed before sign-in finished. Please try again.";
  }
  if (lower.includes("popup") || lower.includes("blocked")) {
    return "The sign-in window was blocked. Allow pop-ups for this site, or open SOV in its own browser tab, then try again.";
  }
  const cleaned = message
    .replace(/https?:\/\/\S+/g, "[link]")
    .replace(/[A-Za-z0-9+/=_-]{32,}/g, "[hidden]")
    .replace(/\s+/g, " ")
    .slice(0, 200);
  return cleaned.length > 0
    ? `Sign-in did not finish: ${cleaned}`
    : "Sign-in did not finish. Please try again.";
}

export function SignInButton({ className }: { className?: string }) {
  const {
    identity,
    login,
    clear,
    isInitializing,
    isLoggingIn,
    isLoginError,
    loginError,
  } = useInternetIdentity();
  const queryClient = useQueryClient();
  const authenticated = !!identity && !identity.getPrincipal().isAnonymous();
  let label = authenticated ? "Sign out" : "Sign in with Internet Identity";
  if (isInitializing) {
    label = "Loading sign-in…";
  } else if (isLoggingIn) {
    label = "Signing in…";
  }
  return (
    <div>
      <button
        type="button"
        data-ocid="auth.button"
        className={className}
        disabled={isInitializing || isLoggingIn}
        onClick={() => {
          if (authenticated) {
            void queryClient.cancelQueries();
            queryClient.clear();
            clear();
          } else {
            // Keep the popup inside the user's activation frame: no await before login.
            // Remember an invitation destination so the visitor returns to it.
            rememberSignInReturn();
            login();
          }
        }}
      >
        {label}
      </button>
      {isLoginError && (
        <p role="alert" data-ocid="auth.error_state">
          {signInErrorText(loginError)}
        </p>
      )}
    </div>
  );
}

/** Each signed-in principal gets its own mounted cache boundary. */
function PrivateQueryBoundary({ children }: { children: ReactNode }) {
  const [queries] = useState(() => new QueryClient());
  useEffect(
    () => () => {
      void queries.cancelQueries();
      queries.clear();
    },
    [queries],
  );
  return <QueryClientProvider client={queries}>{children}</QueryClientProvider>;
}

/** Mount private queries only after sign-in, and isolate their cache when the principal changes. */
export function RequireSignIn({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { identity, isInitializing, isLoggingIn } = useInternetIdentity();
  const principal =
    identity && !identity.getPrincipal().isAnonymous()
      ? identity.getPrincipal().toText()
      : undefined;
  if (isInitializing || isLoggingIn) {
    return (
      <output data-ocid="auth.loading_state">Loading your session…</output>
    );
  }
  if (principal === undefined) {
    return <>{fallback ?? <SignInButton />}</>;
  }
  return (
    <PrivateQueryBoundary key={principal}>{children}</PrivateQueryBoundary>
  );
}

/** Complete first-generation private-app entry point: branded copy cannot remove the sign-in action. */
export function AuthenticatedApp({
  children,
  title = "Sign in to continue",
  description = "Sign in with Internet Identity to access your private workspace.",
  className,
  buttonClassName,
}: {
  children: ReactNode;
  title?: string;
  description?: string;
  className?: string;
  buttonClassName?: string;
}) {
  return (
    <RequireSignIn
      fallback={
        <section
          aria-label="Sign in"
          data-ocid="auth.panel"
          className={
            className ??
            "flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground"
          }
        >
          <h1 className="font-display text-3xl font-semibold">{title}</h1>
          {description && (
            <p className="max-w-md text-muted-foreground">{description}</p>
          )}
          <SignInButton
            className={
              buttonClassName ??
              "rounded-md bg-primary px-5 py-3 font-medium text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
            }
          />
        </section>
      }
    >
      {children}
    </RequireSignIn>
  );
}
