# Design Brief

## Direction

SOV Focus Mode — a living nature canvas where only Kin, captions, one dock and cinematic words exist; apps emerge in place and leave. Work Mode (`--os2-*`) unchanged. This build adds only SOV Glass surfaces, the Exhibition more-text indicator and the Living Languages dictionary.

## Tone

Quiet riverbank minimalism, dark cinematic institutional: mineral mist, pine ink, river light; cyan, violet and gold accents; zero dashboard chrome.

## Differentiation

Kin speaks in light: greetings, key ideas and now translated words rise as large Fraunces type from the landscape, then dissolve back into it.

## Color Palette

| Token | Light OKLCH | Dark OKLCH | Role |
| --- | --- | --- | --- |
| `--living-foreground` | `0.19 0.035 170` | `0.95 0.01 155` | pine ink text |
| `--sov-caption-bg` / `--sov-dock` / `--sov-mic` | existing | existing | caption plate, pill dock, sole primary control |
| `--sov-word-*`, `--sov-chart-*`, `--sov-status-*`, `--sov-tour-*`, `--sov-concept*`, `--sov-ai-mark`, `--sov-exhibit-*` | existing | existing | unchanged |
| `--sov-glass` / `-strong` | `0.995 0.005 155 / 0.72` / `0.88` | `0.19 0.022 190 / 0.62` / `0.17 0.02 190 / 0.84` | frosted fill |
| `--sov-glass-border` / `-highlight` | `0.865 0.023 165 / 0.75` / white 0.55 | `0.95 0.01 155 / 0.14` / white 0.07 | hairline + top sheen |
| `--sov-glass-foreground` / `-muted` / `-fallback` | `0.19 0.035 170` / `0.42 0.03 170` / `0.985 0.006 160` | `0.95 0.01 155` / `0.77 0.018 160` / `0.2 0.022 180` | AA text on fallback solid |
| `--sov-verify-verified` | `0.42 0.1 150` | `0.75 0.14 155` | verified (filled dot) |
| `--sov-verify-contributed` | `0.36 0.075 185` | `0.79 0.085 185` | community contributed (ring) |
| `--sov-verify-ai` | `0.5 0.12 60` | `0.82 0.13 88` | AI-generated, unverified (dashed + diamond) |
| `--sov-verify-corrected` | `0.46 0.12 295` | `0.74 0.13 295` | corrected (filled square) |
| `--sov-orb-*` / `--sov-hero-*` | sizes only | sizes only | orb 56px, offsets, z 65, panel width/height, hero clamps; colours reuse `--sov-glass*` |

## Typography

- Display: Fraunces — wordmark, Kin name, app titles, `.sov-word-text`, `.sov-exhibit-title`, `.sov-concept-title`, `.sov-lex-word`.
- Body: General Sans — captions, meanings, controls; JetBrains Mono for chips, pills, pronunciation, status.
- Scale: word `clamp(2.5rem,11vw,6.25rem)`; lex word `clamp(3rem,14vw,7.5rem)`; exhibit title `clamp(2rem,6vw,4.5rem)`; body `1rem`; label `0.58–0.65rem` mono caps.

## Elevation & Depth

Canvas atmospheric; captions, dock, tour strip and `.sov-glass*` frosted; only `.sov-emerge`/`.sov-sheet`/`.sov-glass-panel` cast soft shadows; dictionary has no surface at all.

## Structural Zones

| Zone | Background | Border | Notes |
| --- | --- | --- | --- |
| Shell | `.sov-shell` grid auto/1fr/auto | none | 100dvh, overflow hidden |
| Header | transparent on `.sov-canvas` | none | wordmark left, `.sov-overflow` right |
| Stage | `.sov-stage` / `.sov-focus` | none | Kin, words, `.sov-lex`, captions, one `.sov-emerge` |
| Dock | `.sov-dock` frosted pill | `--sov-dock-border` | 44px controls, 60px mic |
| Exhibition | `.sov-exhibit` fixed inset-0, z-70 | none | media / veil / `.sov-exhibit-card` |
| Work Mode | existing `--os2-*` window frame | existing | Living Languages app lives here |

## Spacing & Rhythm

16px gutters, 20px stage gap; 34–40rem reading column; 44px minimum targets; `overflow-wrap:anywhere`, no horizontal scroll.

## Component Patterns

- Existing word, provenance, captions, emerge, notice, chips, `.sov-viz`, tour, spotlight, Exhibition, concept chip/gallery, nav restore tab, upload zone, invitation review and guidance ring patterns unchanged.
- **SOV Glass** — `.sov-glass` (radius 16px, bare surface), `.sov-glass-panel` (strong fill, 20px radius, padded), `.sov-glass-pill` (mono caps, dot + text; `data-tone="ok|active|warn|blocked|idle"`), helpers `.sov-glass-muted`, `.sov-glass-divider`. Use for Intelligence Settings sections, status pills, the not-authorised panel (one centred `.sov-glass-panel`, icon, one line, one action) and Future Concepts cards. Falls back to opaque `--sov-glass-fallback` under low-bandwidth, no backdrop support and `prefers-contrast: more`.
- **Exhibition more-text** — when `.sov-exhibit-card` overflows, render `.sov-exhibit-more` as its last child (sticky soft bottom fade) containing `.sov-exhibit-more-btn` (44px, ChevronDown, `aria-label="Show more"`, scrolls card). Set `data-hidden="true"` once scrolled to end. Existing card classes untouched.
- **Living dictionary** — `.sov-lex` column (no card): `.sov-lex-source` (what was asked) → `.sov-lex-word` (translated word, WordStage emerge) → `.sov-lex-pron` → `.sov-lex-meaning` → `.sov-lex-chips` → `.sov-lex-actions`.
- *Chips* — `.sov-lex-chip` for language, meaning/part of speech and dialect (text only); verification uses `data-verify="verified|contributed|ai|corrected"` with labels "Verified", "Contributed", "AI · unverified", "Corrected". Shape + text, never colour alone.
- *Actions* — `.sov-lex-action` 44px round icon buttons: Listen (Volume2), Repeat (Repeat), Save (Bookmark, `aria-pressed`), Explore (Compass). `data-active="true"` while playing; always `aria-label`.
- **Floating Kin orb** — one `.sov-orb-float` button (56px, ≥44px) mounted once; hidden in Living Mode, Exhibition and presentations; wraps existing OrbActivityLayer/`.sov-kin` visuals and states; fixed right `--sov-orb-offset-x`, bottom `--sov-orb-offset-bottom` (desktop `-desktop`) clear of dock and mobile bar; `data-open="true"` while panel shows; `aria-label="Kin"`.
- **Orb panel** — `.sov-orb-panel` frosted (`--sov-glass-strong`, 20px radius) above the orb, width `--sov-orb-panel-width`, max `--sov-orb-panel-max-height`; `.sov-orb-panel-header` (mono "KIN" label + 44px X) → shared `.sov-captions` → active visual → word card. Escape/X dismiss.
- **Hero tiers** — `.sov-hero-tier[data-length="short|medium|long"]` uses `--sov-hero-short/medium/long` (min of vw and vh), `word-break: keep-all`, never mid-word breaks.
- **Compact notice** — `.sov-notice-compact` single-line glass pill with trailing 44px dismiss.
- **Living Languages (Work Mode)** — existing os2 window frame with existing Tabs: Preserve, Discover, Learn. Lists reuse `.file-row`/existing rows; verification reuses `.sov-lex-chip[data-verify]`; restricted entries show `.sov-glass-pill data-tone="blocked"` "Restricted".

## Motion

- Existing: emerge 380ms, leave 220ms, sheet 320ms, captions 240ms, word emerge 1.3s; Kin breathe/pulse; spotlight 2.4s; Exhibition drift 24s.
- New: lex word reuses `sov-word-emerge`; more chevron nudges 2px over 2.4s; orb panel fades in 240ms (`living-context-in`), orb scales 0.94 when open.
- Reduced motion / `.living-low-bandwidth`: no nudge, no blur, word appears via opacity only.

## Constraints

- Never alter `--os2-*`, `--living-*` or existing `sov-*` names; new tokens are additive only.
- One caption strip, one spotlight, one active visual, one dictionary word at a time; no automatic scrolling.
- Verification, Future Concept, AI-generated and provenance labels stay visibly distinct by shape and text.
- Community-restricted language content is never shown in the dictionary; show nothing rather than a placeholder card.

## Signature Detail

A word in a living language rising out of mist over your chosen landscape, its meaning settling quietly beneath it.
