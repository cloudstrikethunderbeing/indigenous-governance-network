import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Lock, ScrollText } from "lucide-react";

import UndripArticleBrowser from "@/components/os/undrip/UndripArticleBrowser";
import UndripInitiativesPanel from "@/components/os/undrip/UndripInitiativesPanel";
import UndripStatusPanel from "@/components/os/undrip/UndripStatusPanel";
import {
  useMyUndripFrameworkStatus,
  useUndripArticles,
  useUndripInitiatives,
} from "@/hooks/useLivingIntelligence";
import { useIsCallerAdmin } from "@/hooks/useQueries";

/**
 * The UNDRIP knowledge surface at /os/undrip, for the administrator only. It
 * loads and shows the private framework, lets the administrator browse and
 * search all 46 articles, and records the three collective-authorization
 * stages of each legislative initiative. The framework is private to this
 * administrator and never imposed on anyone else.
 */
export default function UndripAppPage() {
  const { isAuthenticated } = useInternetIdentity();
  const adminQuery = useIsCallerAdmin();
  const isAdmin = adminQuery.data === true;

  const statusQuery = useMyUndripFrameworkStatus();
  const articlesQuery = useUndripArticles();
  const initiativesQuery = useUndripInitiatives();

  const articles = articlesQuery.data ?? [];
  const initiatives = initiativesQuery.data ?? [];

  return (
    <div
      data-ocid="page.undrip"
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8"
    >
      <header className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-11 items-center justify-center rounded-2xl bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
        >
          <ScrollText className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-xl font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            UNDRIP Knowledge
          </h1>
          <p className="text-sm text-[oklch(var(--living-muted))]">
            The indexed framework of all 46 UNDRIP articles.
          </p>
        </div>
      </header>

      {!isAuthenticated ? (
        <p
          data-ocid="undrip.sign_in_required"
          className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          Sign in as an administrator to open the UNDRIP knowledge framework.
        </p>
      ) : !isAdmin ? (
        <p
          data-ocid="undrip.not_authorised"
          className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          The UNDRIP knowledge framework is available to administrators only.
        </p>
      ) : (
        <>
          <UndripStatusPanel
            status={statusQuery.data ?? null}
            articleCount={articles.length}
            isLoading={statusQuery.isLoading}
          />

          <UndripArticleBrowser
            articles={articles}
            isLoading={articlesQuery.isLoading}
          />

          <UndripInitiativesPanel
            initiatives={initiatives}
            isLoading={initiativesQuery.isLoading}
          />

          <section
            data-ocid="undrip.privacy.section"
            className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-5"
          >
            <div className="flex items-center gap-2">
              <Lock
                aria-hidden="true"
                className="size-4 text-[oklch(var(--living-gold))]"
              />
              <h2 className="font-display text-base font-medium text-[oklch(var(--living-foreground))]">
                Private to you
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
              This framework belongs to you alone. It is never imposed on other
              users, Nations, organizations or DAOs, and nothing here is shared
              without your explicit authorization.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
              In the future, a Nation may choose to use this framework to guide
              its own modernization of Canadian Indian Act legislation. That
              would be a Nation-led decision, made through its own governance,
              and would never happen automatically.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
