import type { UndripArticle } from "@/backend";

import { themeLabel } from "./undripMeta";

/**
 * One article row in the browse list: its number, title and themes. The whole
 * row is a button so the article opens on tap or keyboard, with a 44px target.
 */
export default function UndripArticleRow({
  article,
  index,
  onOpen,
}: {
  article: UndripArticle;
  index: number;
  onOpen: (article: UndripArticle) => void;
}) {
  return (
    <li>
      <button
        type="button"
        data-ocid={`undrip.article.${index + 1}`}
        onClick={() => onOpen(article)}
        className="group flex w-full min-h-11 items-start gap-3 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-4 py-3 text-left transition-colors hover:border-[oklch(var(--living-border-strong))] hover:bg-[oklch(var(--living-surface-raised))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))]"
      >
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[oklch(var(--living-cyan-soft))] font-mono text-xs font-medium text-[oklch(var(--living-cyan))]"
        >
          {article.articleNumber.toString()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium leading-snug text-[oklch(var(--living-foreground))]">
            {article.title}
          </span>
          {article.themes.length > 0 ? (
            <span className="mt-1 flex flex-wrap gap-1.5">
              {article.themes.map((theme) => (
                <span
                  key={theme}
                  className="rounded-full bg-[oklch(var(--living-violet-soft))] px-2 py-0.5 text-[11px] font-medium text-[oklch(var(--living-violet))]"
                >
                  {themeLabel(theme)}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      </button>
    </li>
  );
}
