# DESIGN.md — Appunite web

Recorded from the built world, not from intention. Written after the homepage and the
first two service pages shipped. Source of truth for every page added next.

## Thesis

Appunite runs on the BEAM, so the site behaves like one. Black void, one accent, and a
scroll-driven WebGL film whose formations are the product's own argument: a jammed queue
becomes a supervision tree, grey migrates to lime. That migration is literally the service —
any stack → Elixir.

**Refused by design:** the agency template. No card grid of icon + heading + text, no
hero-metric strip, no logo wall, no glass decoration.

## Colour

Every value is an Appunite **Website Color Set** token. Nothing is invented.

| Role | Token | Hex |
|---|---|---|
| Page ground | Black 1000 | `#000000` |
| Panel / surface | Black 900 ★ | `#121212` |
| Hairline rule | Black 800 | `#232323` |
| Body text | Black 300 | `#AFAFAF` |
| Secondary text | Black 400 | `#898989` |
| Muted / meta | Black 500–600 | `#626262` · `#3B3B3B` |
| Headings | Black 0 | `#FFFFFF` |
| **Accent (only one)** | **Green 500 ★ MAIN** | **`#D0FF6D`** |
| Error | — | `#EA0000` |

Strategy: **restrained** — neutrals plus one accent. The single committed colour field is the
capabilities marquee (lime ground, black type). Lime otherwise marks exactly one thing per
context: the primary action, a live value, or an ignited process.

Dark is not a category default here: the film is a lit instrument on a black ground, and the
greys and lime come from the brand system itself.

## Type

**Albert Sans** for everything; **JetBrains Mono** for measured data, act markers and small
uppercase labels. Mono is never used as a costume for "technical" — only for data, counts,
sequence and measurement.

Scale is the **UI Tokens** board, declared per breakpoint (Mobile 320–479, Mobile L 480–767,
Tablet 768–991, Desktop 992+) as `--t-*` custom properties, not clamped — so every value is
auditable against the board.

| Class | DS style | Desktop |
|---|---|---|
| `.h-display` | H1 short hero | 72px / 110% / −3% |
| `.h-statement` | H1 long hero | 56px / 110% / −3% |
| `.h-section` | H2 section | 40px / 120% / −2% |
| `.h-article` | H2 article | 30px / 120% / −1% |
| `.h-small` | H3 small title | 24px / 130% / −1% |
| `.lede` | P1 big | 20px / 140% / 0% |
| `.body`, base | P2 normal | 16px / 150% / 1% |
| `.caption` | P3 small | 14px / 150% / 1% |

**One documented deviation:** `.h-display--cinematic` scales the homepage hero to
`clamp(--t-h1s, 8.4vw, 120px)`, above the board's 72px ceiling. The pinned reference opens on
cinematic display type. It is an opt-in modifier, used on the homepage only — remove the class
and the page is back to strict DS. Do not extend this to subpages.

## Structure

**Rules, not cards.** Hairline rows and columns carry structure. Where a divider separates
columns it sits in the **middle of the gutter** (`column-gap` + centred pseudo-element), never
as a `border-right` with one-sided padding — that asymmetry was a real defect.

Explicit column counts with breakpoints, never `auto-fit`, wherever a divider must know which
cell ends a row.

Components: `.stalls` (ruled problem rows), `.gets` (two-column rules), `.services` (numbered
index), `.kpis` (metrics), `.facts` (key/value), `.evidence` + `.ticks` (proof lists),
`.phases` (timeline), `.stack` + `.tags` (capability groups), `.voices` (testimonials),
`.prose` + `.prose__kicker` (argument copy), `.form` (the one panelled surface).

Elevation is declared once: a hairline **or** a surface, never a border under a soft shadow.
Radii: 14px on the form panel, pills only for small controls.

## Motion

One authored moment per surface, orchestrated — not scattered hover effects.

- **Lenis** inertial scroll: `lerp .085`, `wheelMultiplier .65`.
- **GSAP + ScrollTrigger** drives one global progress `p ∈ [0,1]`.
- **Film acts are bound to measured section spans** via `Film.configure()`. Adding a section
  re-times the film instead of desynchronising it.
- **Boot curtain runs on the homepage only** (`<!-- @include boot -->` is on `/` alone). Subpages
  load straight in — no curtain — because the loader is a first-impression moment, not a
  per-navigation tax. The boot logic no-ops safely when `#boot` is absent: `lenis.stop()` sits
  inside `if (boot)`, and the hero-intro handoff keys off `.act--hero` (homepage only), so
  subpage heroes animate through the normal scroll-reveal path.
- **Boot curtain**: progress tracks real milestones (typefaces, first rendered frame, window
  load), capped by both real work and a 1.6s minimum so a warm cache cannot flash past. The
  hero's entrance timeline is built **paused behind the curtain** and played during the wipe —
  building it after the lift paints one settled frame, which reads as a jump.
- **Content is visible by default.** Every entrance is a `gsap.from()` registered only once the
  page can actually paint; a hidden or throttled tab never fires rAF and would strand elements
  at `opacity: 0`. Truthful values are written before any count-up replays them.
- `prefers-reduced-motion` is honoured everywhere: curtain skipped, film static and resolved.

### The film has two modes

| Mode | Where | Behaviour |
|---|---|---|
| **Acts** | homepage | five formations: field → jam → supervision tree → mesh → core |
| **Ambient** | every subpage | the process field and its message traffic only |

Mode is inferred from the markup: a page with no `[data-act]` sections gets ambient. There is
no per-page flag to keep in sync.

Legibility beats spectacle. Bloom threshold `0.58` so **only lime glows and greys stay dim**.
Copy sits on a scrim, and over the contact act the film retreats by ~70% (`uCalm`) because
that is where the visitor has to read labels and type. Dev knobs: `__tune`, `__presets`,
`__look`, `?slowboot`.

## Build

Vite MPA. Shared chrome lives in `src/partials/` and is inlined by a zero-dependency
`transformIndexHtml` plugin via `<!-- @include name -->`. Twelve pages must not mean twelve
copies of the navigation. Add a page → add an entry in `vite.config.js`.

`html { overflow-x: clip }` — never `hidden`, which makes a scroll container and silently
kills Lenis and ScrollTrigger.

## Open

- The contact form validates and reports, but has **no endpoint**. Wire the real handler, and
  migrate reCAPTCHA, PostHog, Piwik Pro and Intellimize off Webflow.
- The "Trusted by" wall (`src/partials/trusted.html`, on `/results` and the homepage under "We
  support world-class products") draws from the client logos **live on production**, downloaded
  from Appunite's CDN into `public/brand/clients/` (a wider 33-logo Figma board was supplied but
  deliberately not used — only the production set). Each SVG shipped as a white Figma "Frame"
  fill covering the canvas; that background `<rect width="200" height="70" ... fill="white"/>`
  was stripped from each so the mark sits on transparency, then `filter: brightness(0) invert(1)`
  renders the whole wall as one white monochrome set on black.
- **20 of the 22 production logos are shown.** Two were dropped because they are colour badges
  with no transparent form — a white wordmark knocked out of a solid tile (eurobank, a raster;
  ORANGE GROUP, a vector knockout). Inverting either produces a white box, and a knockout has no
  positive letterforms to render as a mark, so neither can join a monochrome wall. To include
  them, Appunite must supply a transparent-background positive wordmark for each.
- `alt=""` matches production (no client names were available); Appunite should supply names for
  accessibility.
- `.link--inline` is the case-study continuation CTA on `/results`: accent-coloured, body size,
  on its own line under the paragraph — never the dim mono-grey of the base `.link`.
- Every page in scope is built. The case-study detail pages (`/projects/*`, `/minerva`,
  `/gls-nxt`, `/zumba`, `/allegro-lokalnie`, `/results/*`) and the individual blog articles stay
  on Webflow — `/results` and `/blog` link out to them.
- **Blog** is an in-site index at `/blog` (`.posts` component, author + title, no thumbnails).
  Bylines carry the real category and a **read time computed from word count** (words ÷ 200).
  The `All posts` list has **category filter chips** (`.filters` / `.chip`) — All / Business
  Strategy / AI / Insights, the real `articleSection` taxonomy — filtering client-side by
  `data-cat`.
- **Cookie consent** (`src/partials/cookie.html`, on every page after the footer): a design-system
  banner with Accept all / Decline / Manage (Necessary·Functional·Statistical·Marketing) + Save,
  choice stored in `localStorage`, reopened from the footer's `Cookie settings`. Privacy-first
  defaults (non-necessary off). **UI-only** — it records consent but does not yet gate any
  trackers; wire it to the real analytics/CMP (Cookie Information, PostHog, Piwik) in production.
- **Two shared detail templates**, not per-slug pages: `/blog/article` (article reading layout,
  `.article__*`) and `/results/case-study` (`.cs__*`). Every blog-post link routes to the article
  template; every case-study link (the `/results` index and the `Case study` rows in service /
  main-service worklists) routes to the case-study template. Each template is populated with one
  real public example (the "Agents won't run your back office" post; the Allegro Lokalnie case
  with its real published metrics and CTO quote) and carries a `noindex` + a `Read the full …`
  link to the canonical CMS page. When the CMS is wired, these become the per-post/-case
  templates; the sample body is illustrative, not per-article truth.
- **Career** is now an in-site page at `/career` (was the external `jobs.appunite.com`
  subdomain); nav and footer link to it. Its six job listings are a **live snapshot** from the
  ATS — each row links to the real `jobs.appunite.com/o/*` posting, and the page points to
  `jobs.appunite.com` for the current feed. Wire these to the ATS feed rather than hand-editing.
- **Claims audit, 2026-07-29:** three commercial promises had been fabricated and are now
  removed — a "1 business day" reply time (homepage, Elixir page, form success message) and a
  "30-min call" where Appunite publishes 20. Nothing on the site may state a turnaround,
  price or guarantee that appunite.com does not already state.
- Links to pages still on Webflow (`/blog`, `/results`) 404 in local dev by design — nothing is
  built for them here yet.

### Content gaps on the live source

Three bullets on appunite.com are truncated in their CMS and were **not invented here**:

- Android: `Crossplatform use — ` and `Extensive product and userbase — ` end mid-sentence, so
  both are omitted. The Multimedia bullet also loses a word (`our  handles…`).
- Flutter: `Winners in 2024 .` names no award, so it is omitted. `Using  for flawless app
  consistency` was completed as **golden tests**, which the same page's own intro names.

Appunite needs to supply the missing copy; the pages are otherwise 1:1.

## Shipped — 15 pages

`/` · `/elixir-development-service` · `/main-services/team-augmentation` ·
`/main-services/product-delivery-team` · `/main-services/mcp-server-implementation` · `/ai` ·
`/services/frontend-development` · `/services/ios-development` · `/services/android-development` ·
`/services/flutter-development` · `/services/design` · `/get-in-touch` · `/results` ·
`/about-us` · `/career` · `/blog`

Navigation mirrors appunite.com: a **Services** mega menu with Engineering (8) and AI Solutions
(2), in the source's own order. Click toggles; hover only opens, on pointer devices. Mobile uses
a native `<details>` disclosure, so it works with no JS at all.

Every subpage carries an `Everything else we ship` cross-link section fed by the
`services-index` partial — one source of truth for internal linking, homepage included.
