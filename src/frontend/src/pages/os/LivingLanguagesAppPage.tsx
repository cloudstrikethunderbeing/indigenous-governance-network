import { useRouterState } from "@tanstack/react-router";
import { Languages, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import OsWindow from "@/components/os/OsWindow";
import { findApp } from "@/components/os/appRegistry";
import { ContributeForm } from "@/components/os/languages/ContributeForm";
import { LanguageBrowse } from "@/components/os/languages/LanguageBrowse";
import { LanguageEntryCard } from "@/components/os/languages/LanguageEntryCard";
import { LimitsSettings } from "@/components/os/languages/LimitsSettings";
import { ReviewQueue } from "@/components/os/languages/ReviewQueue";
import { VocabularyList } from "@/components/os/languages/VocabularyList";
import { errorText } from "@/components/os/languages/languageUi";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePrincipalScope } from "@/hooks/useEngine";
import { useLanguageEntry, useMyNationsLanguages } from "@/hooks/useLanguages";
import { useSharedConversation } from "@/hooks/useSharedConversation";

const ALL = "__all";
const TAB_CLASS = "min-h-11 flex-1 rounded-full px-3";
/** The last My words request already shown, across archive mounts. */
let handledMyWordsSeq = 0;

/** Read an entry id from a query value such as `?entry=12`. */
function entryIdOf(value: unknown): bigint | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0)
    return BigInt(value);
  if (typeof value === "string" && /^\d+$/.test(value.trim()))
    return BigInt(value.trim());
  return null;
}

/** The entry opened from a dictionary word, shown above the archive tabs. */
function FocusedEntry({
  id,
  canReview,
  onClose,
}: {
  id: bigint;
  canReview: boolean;
  onClose: () => void;
}) {
  const entry = useLanguageEntry(id);
  return (
    <div data-ocid="languages.focus.panel" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="sov-glass-muted text-sm">Opened from Living Mode</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close this entry"
          className="sov-lex-action"
          data-ocid="languages.focus.close_button"
        >
          <X aria-hidden="true" />
        </button>
      </div>
      {entry.isLoading ? (
        <Skeleton
          data-ocid="languages.focus.loading_state"
          className="h-40 w-full rounded-[1.25rem]"
        />
      ) : entry.data ? (
        <LanguageEntryCard
          entry={entry.data}
          ocid="languages.focus.card"
          canReview={canReview}
        />
      ) : (
        <p
          data-ocid="languages.focus.error_state"
          className="text-sm text-destructive"
        >
          {errorText(entry.error, "That entry is no longer available.")}
        </p>
      )}
    </div>
  );
}

/**
 * The Living Languages archive body: one community's words, recordings and
 * meanings, kept under the community's own consent and custodian review.
 * Shared by the /os/languages window and the in-place Living Mode window.
 * `entryId` opens one entry; when it is omitted the in-place window follows
 * the shared conversation's latest archive request.
 */
export function LivingLanguagesArchive({
  nationId = null,
  entryId,
}: {
  nationId?: bigint | null;
  entryId?: bigint | null;
}) {
  const principal = usePrincipalScope();
  const nations = useMyNationsLanguages();
  const { controller } = useSharedConversation();
  const [selected, setSelected] = useState<string | null>(null);
  const [language, setLanguage] = useState<string>(ALL);
  const [closedKey, setClosedKey] = useState<string | null>(null);
  const [tab, setTab] = useState<string | null>(null);

  // A My words request (from a visual control or Kin) shows the personal tab,
  // also when it opened this archive; each request applies once.
  const myWordsSeq = controller.myWordsRequest?.seq ?? 0;
  useEffect(() => {
    if (myWordsSeq <= handledMyWordsSeq) return;
    handledMyWordsSeq = myWordsSeq;
    setTab("mine");
  }, [myWordsSeq]);
  const request = controller.languageArchive;
  const focusId = entryId !== undefined ? entryId : (request?.entryId ?? null);
  const focusKey =
    focusId === null
      ? null
      : entryId !== undefined
        ? `url-${focusId.toString()}`
        : `seq-${request?.seq ?? 0}`;
  const showFocus = focusId !== null && focusKey !== closedKey;
  const focusNation =
    entryId === undefined && showFocus ? (request?.nationId ?? null) : null;

  const list = nations.data ?? [];
  const wanted =
    selected ?? focusNation?.toString() ?? nationId?.toString() ?? null;
  const active = list.find((n) => n.nationId.toString() === wanted) ?? list[0];

  let body: ReactNode;
  if (principal === "visitor") {
    body = (
      <p
        data-ocid="languages.signed_out.empty_state"
        className="sov-glass-muted text-sm"
      >
        Sign in to open your community's language archive.
      </p>
    );
  } else {
    // My words is personal and needs only sign-in; the archive tabs below
    // stay limited to members of a community with a language archive.
    let archiveStatus: ReactNode = null;
    if (nations.isLoading) {
      archiveStatus = (
        <Skeleton
          data-ocid="languages.loading_state"
          className="h-40 w-full rounded-[1.25rem]"
        />
      );
    } else if (nations.isError) {
      archiveStatus = (
        <p
          data-ocid="languages.error_state"
          className="text-sm text-destructive"
        >
          {errorText(
            nations.error,
            "The community archive could not be opened. Try again.",
          )}
        </p>
      );
    } else if (!active) {
      archiveStatus = (
        <p
          data-ocid="languages.empty_state"
          className="sov-glass-panel sov-glass-muted text-sm"
        >
          You are not part of a community with a language archive yet. Archives
          open to members once their community joins. My words is yours to use
          now.
        </p>
      );
    }
    const tabs = active
      ? [
          "browse",
          "contribute",
          ...(active.canReview ? ["review"] : []),
          "mine",
          ...(active.canReview ? ["limits"] : []),
        ]
      : ["archive", "mine"];
    const fallbackTab = active
      ? "browse"
      : nations.isLoading
        ? "archive"
        : "mine";
    const currentTab = tab !== null && tabs.includes(tab) ? tab : fallbackTab;
    const languageFilter = active?.languages.includes(language)
      ? language
      : null;
    body = (
      <>
        {active && showFocus && focusId !== null ? (
          <FocusedEntry
            key={focusKey ?? undefined}
            id={focusId}
            canReview={active.canReview}
            onClose={() => setClosedKey(focusKey)}
          />
        ) : null}
        {active ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {list.length > 1 ? (
              <Select
                value={active.nationId.toString()}
                onValueChange={(v) => {
                  setSelected(v);
                  setLanguage(ALL);
                }}
              >
                <SelectTrigger
                  aria-label="Community"
                  className="min-h-11 rounded-full"
                  data-ocid="languages.nation.select"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {list.map((n) => (
                    <SelectItem
                      key={n.nationId.toString()}
                      value={n.nationId.toString()}
                    >
                      {n.nationName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="flex min-h-11 items-center font-medium">
                {active.nationName}
              </p>
            )}
            <Select value={languageFilter ?? ALL} onValueChange={setLanguage}>
              <SelectTrigger
                aria-label="Language"
                className="min-h-11 rounded-full"
                data-ocid="languages.language.select"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All languages</SelectItem>
                {active.languages.map((l) => (
                  <SelectItem key={l} value={l}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <Tabs value={currentTab} onValueChange={setTab} className="space-y-4">
          <TabsList className="flex h-auto w-full flex-wrap gap-1 rounded-full p-1">
            <TabsTrigger
              value={active ? "browse" : "archive"}
              className={TAB_CLASS}
              data-ocid="languages.browse.tab"
            >
              Words
            </TabsTrigger>
            {active ? (
              <TabsTrigger
                value="contribute"
                className={TAB_CLASS}
                data-ocid="languages.contribute.tab"
              >
                Contribute
              </TabsTrigger>
            ) : null}
            {active?.canReview ? (
              <TabsTrigger
                value="review"
                className={TAB_CLASS}
                data-ocid="languages.review.tab"
              >
                Review
              </TabsTrigger>
            ) : null}
            <TabsTrigger
              value="mine"
              className={TAB_CLASS}
              data-ocid="languages.words.tab"
            >
              My words
            </TabsTrigger>
            {active?.canReview ? (
              <TabsTrigger
                value="limits"
                className={TAB_CLASS}
                data-ocid="languages.limits.tab"
              >
                Limits
              </TabsTrigger>
            ) : null}
          </TabsList>
          {active ? (
            <>
              <TabsContent value="browse">
                <LanguageBrowse
                  nationId={active.nationId}
                  language={languageFilter}
                  canReview={active.canReview}
                />
              </TabsContent>
              <TabsContent value="contribute">
                <ContributeForm
                  key={active.nationId.toString()}
                  nationId={active.nationId}
                  languages={active.languages}
                />
              </TabsContent>
              {active.canReview ? (
                <TabsContent value="review">
                  <ReviewQueue nationId={active.nationId} />
                </TabsContent>
              ) : null}
            </>
          ) : (
            <TabsContent value="archive">{archiveStatus}</TabsContent>
          )}
          <TabsContent value="mine">
            <VocabularyList />
          </TabsContent>
          {active?.canReview ? (
            <TabsContent value="limits">
              <LimitsSettings
                key={active.nationId.toString()}
                nationId={active.nationId}
              />
            </TabsContent>
          ) : null}
        </Tabs>
      </>
    );
  }

  return (
    <section
      data-ocid="languages.archive"
      data-nation={
        active?.nationId.toString() ?? nationId?.toString() ?? undefined
      }
      className="mx-auto flex w-full max-w-2xl flex-col gap-4"
    >
      <header className="sov-glass-panel flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-full sov-glass"
        >
          <Languages className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-xl">Living Languages</h1>
          <p className="sov-glass-muted text-sm leading-relaxed">
            Shared only with consent, reviewed by the community's custodians.
          </p>
        </div>
      </header>
      {body}
    </section>
  );
}

/** The Living Languages app window at /os/languages. */
export default function LivingLanguagesAppPage() {
  const app = findApp("languages");
  // `/os/languages?entry=<id>` opens that entry (Explore from a dictionary word).
  const entryId = useRouterState({
    select: (s) =>
      entryIdOf((s.location.search as Record<string, unknown>).entry),
  });
  if (!app) return null;
  return (
    <OsWindow app={app}>
      <div data-ocid="page.languages" className="px-1 py-4">
        <LivingLanguagesArchive entryId={entryId} />
      </div>
    </OsWindow>
  );
}
