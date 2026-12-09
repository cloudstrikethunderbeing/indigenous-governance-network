/**
 * Render-safe cleanup for conversational and externally sourced text.
 *
 * Removes raw Markdown syntax (headings, emphasis, code fences, rules, table
 * pipes), turns list markers into clean "• " / "1. " items, decodes HTML
 * entities and escaped Unicode sequences, strips stray wrapping quotation
 * marks, serialized JSON payloads and directive lines, de-duplicates repeated
 * paragraphs and collapses whitespace.
 *
 * http(s) Markdown links `[label](url)` and bare http(s) URLs are preserved
 * exactly, so a renderer can turn them into anchors. Links to any other scheme
 * keep only their label. Paragraphs stay separated by a blank line and list
 * items by a single newline.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  laquo: "«",
  raquo: "»",
  middot: "·",
  bull: "•",
  copy: "©",
  reg: "®",
  trade: "™",
  deg: "°",
  times: "×",
  euro: "€",
  pound: "£",
  cent: "¢",
  yen: "¥",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  shy: "",
  zwj: "",
  zwnj: "",
  larr: "←",
  rarr: "→",
  uarr: "↑",
  darr: "↓",
  harr: "↔",
  minus: "−",
  plusmn: "±",
  frac12: "½",
  frac14: "¼",
  frac34: "¾",
  sect: "§",
  para: "¶",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  agrave: "à",
  egrave: "è",
  ccedil: "ç",
  ntilde: "ñ",
  auml: "ä",
  ouml: "ö",
  uuml: "ü",
  szlig: "ß",
};

function codePoint(value: number): string {
  if (!Number.isFinite(value) || value < 0 || value > 0x10ffff) return "";
  try {
    return String.fromCodePoint(value);
  } catch {
    return "";
  }
}

function decodeEntities(text: string): string {
  let result = text;
  // Until stable, so double- and triple-encoded text such as `&amp;amp;` or
  // `&amp;amp;quot;` also decodes.
  for (let pass = 0; pass < 4; pass++) {
    const before = result;
    result = result.replace(
      /&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z][a-z0-9]{1,7});/gi,
      (whole, body: string) => {
        if (body[0] === "#") {
          const hex = body[1] === "x" || body[1] === "X";
          return (
            codePoint(
              Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10),
            ) || whole
          );
        }
        return (
          NAMED_ENTITIES[body] ?? NAMED_ENTITIES[body.toLowerCase()] ?? whole
        );
      },
    );
    // A bare `&amp` left without its semicolon by a truncating encoder.
    result = result.replace(/&amp(?![;a-z0-9])/gi, "&");
    if (result === before) break;
  }
  return result;
}

/**
 * Decode escaped Unicode and HTML entities in any order and nesting (for
 * example an entity-encoded `\u2019` or an escaped `&amp;`), until stable.
 */
function decodeAll(text: string): string {
  let result = text;
  for (let pass = 0; pass < 3; pass++) {
    const next = decodeEntities(decodeEscapes(result));
    if (next === result) break;
    result = next;
  }
  return result;
}

function decodeEscapes(text: string): string {
  return text
    .replace(/\\u\{([0-9a-f]{1,6})\}/gi, (_, hex: string) =>
      codePoint(Number.parseInt(hex, 16)),
    )
    .replace(/(?:\\u[0-9a-f]{4})+/gi, (run) =>
      String.fromCharCode(
        ...(run.match(/[0-9a-f]{4}/gi) ?? []).map((h) =>
          Number.parseInt(h, 16),
        ),
      ),
    )
    .replace(/\\x([0-9a-f]{2})/gi, (_, hex: string) =>
      codePoint(Number.parseInt(hex, 16)),
    )
    .replace(/\\r\\n|\\n|\\r/g, "\n")
    .replace(/\\t/g, " ")
    .replace(/\\(["'`/\\])/g, "$1");
}

const TEXT_FIELDS = [
  "text",
  "message",
  "content",
  "answer",
  "reply",
  "response",
  "summary",
  "body",
];

/** The readable text inside a parsed JSON value, or "" when there is none. */
function textFromJson(value: unknown, depth = 0): string {
  if (typeof value === "string") return value;
  if (depth > 3) return "";
  if (Array.isArray(value)) {
    return value
      .map((item) => textFromJson(item, depth + 1))
      .filter(Boolean)
      .join("\n\n");
  }
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    for (const key of TEXT_FIELDS) {
      const found = textFromJson(record[key], depth + 1);
      if (found) return found;
    }
  }
  return "";
}

function tryParse(raw: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

/** The end index (exclusive) of a balanced JSON object/array starting at `start`. */
function balancedEnd(text: string, start: number): number {
  const stack: string[] = [];
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") stack.push(ch === "{" ? "}" : "]");
    else if (ch === "}" || ch === "]") {
      if (stack.pop() !== ch) return -1;
      if (stack.length === 0) return i + 1;
    }
  }
  return -1;
}

/** Remove serialized JSON objects embedded in running text. */
function stripEmbeddedJson(text: string): string {
  let result = "";
  let index = 0;
  const opener = /[[{]\s*["{[]/g;
  for (const match of text.matchAll(opener)) {
    const start = match.index ?? 0;
    if (start < index) continue;
    const end = balancedEnd(text, start);
    if (end < 0) continue;
    const candidate = text.slice(start, end);
    if (candidate.length < 12 || !tryParse(candidate).ok) continue;
    result += text.slice(index, start);
    index = end;
  }
  return result + text.slice(index);
}

const DIRECTIVE_LINE = [
  /^\[\[[^\]]*\]\]$/,
  /^\[[A-Z][A-Z_]{2,}(?::[^\]]*)?\]$/,
  /^<\/?[a-z][\w:-]*(?:\s[^>]*)?\/?>$/i,
  /^(?:visual|action|directive|tool(?:_call)?|function(?:_call)?|component|payload|json)\s*[:=]\s*[[{]/i,
  /^(?:[-*_]\s*){3,}$/,
];

const WRAPPING_QUOTES: Array<[string, string]> = [
  ['"', '"'],
  ["“", "”"],
  ["„", "“"],
  ["«", "»"],
  ["'", "'"],
  ["‘", "’"],
  ["`", "`"],
];

function stripWrappingQuotes(text: string): string {
  let result = text.trim();
  for (let pass = 0; pass < 2; pass++) {
    const pair = WRAPPING_QUOTES.find(
      ([open, close]) =>
        result.length > 1 && result.startsWith(open) && result.endsWith(close),
    );
    if (!pair) break;
    const inner = result.slice(pair[0].length, -pair[1].length);
    if (inner.includes(pair[0]) || inner.includes(pair[1])) break;
    result = inner.trim();
  }
  return result;
}

const MD_IMAGE =
  /!\[([^\]\n]*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\)/g;
const MD_LINK = /\[([^\]\n]+)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\)/g;
const BARE_URL = /https?:\/\/[^\s<>()[\]"'`]+/g;

function isHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function stripEmphasis(text: string): string {
  return text
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/(\*\*\*|___)(?=\S)([^\n]+?)(?<=\S)\1/g, "$2")
    .replace(/(\*\*|__)(?=\S)([^\n]+?)(?<=\S)\1/g, "$2")
    .replace(/~~(?=\S)([^\n]+?)(?<=\S)~~/g, "$1")
    .replace(/(^|[^\w*])\*(?=[^\s*])([^*\n]+?)(?<=\S)\*(?![\w*])/g, "$1$2")
    .replace(/(^|[^\w])_(?=[^\s_])([^_\n]+?)(?<=\S)_(?!\w)/g, "$1$2")
    .replace(/\*{2,}|_{3,}|~{2,}/g, "");
}

function cleanLine(raw: string): string | null {
  let line = raw.replace(/[\t\u00a0\u2000-\u200b\u3000]+/g, " ").trim();
  if (line === "") return "";
  if (DIRECTIVE_LINE.some((pattern) => pattern.test(line))) return null;
  if (/^[[{].*[}\]]$/.test(line) && line.includes("{") && tryParse(line).ok)
    return null;
  // Markdown table rows become plain cells; separator rows disappear.
  if (/^\|.*\|$/.test(line)) {
    if (/^\|[\s|:-]+\|$/.test(line)) return null;
    line = line
      .slice(1, -1)
      .split("|")
      .map((cell) => cell.trim())
      .filter(Boolean)
      .join(" · ");
  }
  line = line
    .replace(/^#{1,6}\s+/, "")
    .replace(/\s+#{1,6}$/, "")
    .replace(/^(?:>\s?)+/, "")
    .replace(/^\[[ xX]\]\s+/, "");
  const bullet = line.match(/^[-*+•▪◦‣●]\s+(.*)$/);
  if (bullet) return `• ${stripEmphasis(bullet[1]).trim()}`;
  const numbered = line.match(/^(\d{1,3})[.)]\s+(.*)$/);
  if (numbered) return `${numbered[1]}. ${stripEmphasis(numbered[2]).trim()}`;
  return stripEmphasis(line).replace(/ {2,}/g, " ").trim();
}

/** Drop repeated paragraphs and a message that repeats itself verbatim. */
function dedupe(text: string): string {
  const seen = new Set<string>();
  const unique = text.split(/\n{2,}/).filter((block) => {
    const key = block.replace(/\s+/g, " ").trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const joined = unique.join("\n\n");
  for (const sep of [" ", "\n", ""]) {
    const length = (joined.length - sep.length) / 2;
    if (length < 12 || !Number.isInteger(length)) continue;
    const half = joined.slice(0, length);
    if (joined === `${half}${sep}${half}`) return half.trim();
  }
  return joined;
}

export function cleanMessageText(text: string): string {
  if (!text) return "";
  let working = stripWrappingQuotes(String(text).replace(/\r\n?/g, "\n"));

  // A whole serialized payload: keep only its readable text, if any.
  if (/^[[{"]/.test(working)) {
    const parsed = tryParse(working);
    if (parsed.ok) {
      const extracted = textFromJson(parsed.value);
      const isPayload =
        typeof parsed.value === "object" &&
        parsed.value !== null &&
        working.includes("{");
      if (extracted || isPayload) working = extracted;
    }
  }

  working = decodeAll(working);

  // Fenced code: JSON fences are payloads and vanish; others keep their text.
  working = working.replace(
    /```[ \t]*([\w-]*)[^\n]*\n?([\s\S]*?)(?:```|$)/g,
    (_, lang: string, body: string) =>
      /^(json|jsonc|json5)$/i.test(lang) ||
      (/^[[{]/.test(body.trim()) && tryParse(body.trim()).ok)
        ? "\n"
        : `\n${body}\n`,
  );
  working = stripEmbeddedJson(working);

  // Protect links and URLs from the emphasis and whitespace passes.
  const kept: string[] = [];
  const protect = (value: string) => {
    kept.push(value);
    return `\ue000${kept.length - 1}\ue001`;
  };
  working = working
    .replace(MD_IMAGE, (_, alt: string) => alt)
    .replace(/<(https?:\/\/[^\s>]+)>/g, "$1")
    .replace(MD_LINK, (_whole, label: string, url: string) => {
      const cleanLabel = stripEmphasis(label).trim() || url;
      return isHttpUrl(url) ? protect(`[${cleanLabel}](${url})`) : cleanLabel;
    })
    .replace(BARE_URL, (url) => {
      const trimmed = url.replace(/[.,;:!?]+$/, "");
      return protect(trimmed) + url.slice(trimmed.length);
    });

  const lines: string[] = [];
  for (const raw of working.split("\n")) {
    const line = cleanLine(raw);
    if (line !== null) lines.push(line);
  }

  const restored = lines
    .join("\n")
    .replace(/\ue000(\d+)\ue001/g, (_, i: string) => kept[Number(i)] ?? "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return stripWrappingQuotes(dedupe(restored));
}

/**
 * Single-line plain text for labels and card fields: the same cleanup, with
 * links reduced to their labels, list markers removed and lines joined.
 */
export function cleanPlainText(text: string): string {
  return cleanMessageText(text)
    .replace(MD_LINK, "$1")
    .split("\n")
    .map((line) =>
      line
        .replace(/^(?:•|\d{1,3}\.)\s+/, "")
        // Stray unpaired Markdown markers left in short labels.
        .replace(/^#{1,6}(?=\S)/, "")
        .replace(/(^|\s)[*_~`]+(?=\S)|(?<=\S)[*_~`]+(?=\s|$)/g, "$1")
        .trim(),
    )
    .filter(Boolean)
    .join(" ")
    .replace(/\s{2,}/g, " ")
    .trim();
}
