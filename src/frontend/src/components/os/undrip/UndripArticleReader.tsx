import type { UndripArticle } from "@/backend";

import { themeLabel } from "./undripMeta";

/**
 * The full reading view for one article: its number, title, themes and the
 * complete official text, with a clear way back to the list.
 */
export default function UndripArticleReader({
  article,
  onClose,
}: {
  article: UndripArticle;
  onClose: () => void;
}) {
  const paragraphs = article.fullText
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);

  return (
    <article
      data-ocid="undrip.reader"
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-wider text-[oklch(var(--living-muted))]">
            Article {article.articleNumber.toString()}
          </p>
          <h2 className="mt-1 font-display text-lg font-medium leading-snug text-[oklch(var(--living-foreground))]">
            {article.title}
          </h2>
        </div>
        <button
          type="button"
          data-ocid="undrip.reader.close_button"
          onClick={onClose}
          className="flex min-h-11 shrink-0 items-center rounded-full border border-[oklch(var(--living-border))] px-4 text-sm font-medium text-[oklch(var(--living-muted))] transition-colors hover:bg-[oklch(var(--living-surface))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))]"
        >
          Back
        </button>
      </div>

      {article.themes.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {article.themes.map((theme) => (
            <span
              key={theme}
              className="rounded-full bg-[oklch(var(--living-violet-soft))] px-2.5 py-1 text-[11px] font-medium text-[oklch(var(--living-violet))]"
            >
              {themeLabel(theme)}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-4 space-y-3 text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
        {paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 64)} className="break-words">
            {paragraph}
          </p>
        ))}
      </div>
    </article>
  );
}
