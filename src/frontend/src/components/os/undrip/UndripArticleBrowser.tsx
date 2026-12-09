import type { UndripArticle, UndripTheme } from "@/backend";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";

import { useSearchUndripArticles } from "@/hooks/useLivingIntelligence";

import UndripArticleReader from "./UndripArticleReader";
import UndripArticleRow from "./UndripArticleRow";
import { FEATURED_THEMES, themeLabel } from "./undripMeta";

/**
 * Browse and search the indexed UNDRIP articles. Search runs across article
 * text and themes through the backend; a theme filter narrows the list. Any
 * article opens in full in place.
 */
export default function UndripArticleBrowser({
  articles,
  isLoading,
}: {
  articles: UndripArticle[];
  isLoading: boolean;
}) {
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<UndripTheme | null>(null);
  const [openArticle, setOpenArticle] = useState<UndripArticle | null>(null);

  const trimmed = query.trim();
  const search = useSearchUndripArticles(trimmed);

  const visible = useMemo(() => {
    const base = trimmed.length > 0 ? (search.data ?? []) : articles;
    const filtered = theme
      ? base.filter((article) => article.themes.includes(theme))
      : base;
    return [...filtered].sort((a, b) =>
      Number(a.articleNumber - b.articleNumber),
    );
  }, [trimmed, search.data, articles, theme]);

  if (openArticle) {
    return (
      <UndripArticleReader
        article={openArticle}
        onClose={() => setOpenArticle(null)}
      />
    );
  }

  const searching = trimmed.length > 0 && search.isFetching;

  return (
    <section
      data-ocid="undrip.articles.section"
      className="flex flex-col gap-4"
    >
      <div>
        <h2 className="font-display text-lg font-medium text-[oklch(var(--living-foreground))]">
          All 46 articles
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
          Search the full text and themes, or open any article to read it in
          full.
        </p>
      </div>

      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[oklch(var(--living-faint))]"
        />
        <label htmlFor="undrip-search" className="sr-only">
          Search articles
        </label>
        <input
          id="undrip-search"
          data-ocid="undrip.search_input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search articles and themes"
          className="min-h-11 w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] pl-11 pr-4 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-faint))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))]"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          data-ocid="undrip.theme.all"
          onClick={() => setTheme(null)}
          aria-pressed={theme === null}
          className={`min-h-11 rounded-full px-4 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))] ${
            theme === null
              ? "bg-[oklch(var(--living-foreground))] text-[oklch(var(--living-surface))]"
              : "border border-[oklch(var(--living-border))] text-[oklch(var(--living-muted))] hover:bg-[oklch(var(--living-surface))]"
          }`}
        >
          All themes
        </button>
        {FEATURED_THEMES.map((entry) => (
          <button
            key={entry}
            type="button"
            data-ocid={`undrip.theme.${entry}`}
            onClick={() =>
              setTheme((current) => (current === entry ? null : entry))
            }
            aria-pressed={theme === entry}
            className={`min-h-11 rounded-full px-4 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))] ${
              theme === entry
                ? "bg-[oklch(var(--living-violet))] text-[oklch(var(--living-surface))]"
                : "border border-[oklch(var(--living-border))] text-[oklch(var(--living-muted))] hover:bg-[oklch(var(--living-surface))]"
            }`}
          >
            {themeLabel(entry)}
          </button>
        ))}
      </div>

      {isLoading || searching ? (
        <p
          data-ocid="undrip.articles.loading_state"
          className="text-sm text-[oklch(var(--living-muted))]"
        >
          Loading articles…
        </p>
      ) : visible.length === 0 ? (
        <p
          data-ocid="undrip.articles.empty_state"
          className="rounded-2xl border border-dashed border-[oklch(var(--living-border))] p-5 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          {trimmed.length > 0
            ? "No articles match that search. Try a different word or theme."
            : "No articles are indexed yet. Load the framework above to begin."}
        </p>
      ) : (
        <ul className="space-y-2">
          {visible.map((article, index) => (
            <UndripArticleRow
              key={article.articleNumber.toString()}
              article={article}
              index={index}
              onOpen={setOpenArticle}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
