## version: "2.0-goldfish-verified"
name: "Stipend (S-402) Canonical Design System"
product: "Stipend — Give your agent a budget, not your keys."
ancestor: "Adapted from Ramp DESIGN.md (warm stone spend-control restraint) + Stripe live payment proof + Gestalt Pack 4/3 polarity"
look: "brand — Precision Treasury & Programmable Mint (Full-bleed obsidian hero, warm architectural stone editorial body, Signal Vermilion #E84C1E accent)"
colors:
accent: "#E84C1E"
accent-hover: "#F26035"
on-accent: "#111210"
accent-soft: "rgba(232, 76, 30, 0.14)"
ground-light: "#F5F4F0"
surface-stone: "#EBE9E2"
surface-elevated: "#FAF9F6"
ink-primary: "#111210"
ink-muted: "#5C5D58"
ground-dark: "#0E100F"
surface-dark: "#161918"
surface-dark-raised: "#1E2220"
ink-on-dark: "#F5F4F0"
ink-on-dark-muted: "#9A9C96"
hairline-light: "rgba(17, 18, 16, 0.14)"
hairline-dark: "rgba(245, 244, 240, 0.14)"
status-settled-light: "#166534"
status-settled-dark: "#4ADE80"
status-refused-light: "#B91C1C"
status-refused-dark: "#F87171"
status-pending-light: "#92400E"
status-pending-dark: "#FBBF24"
focus-ring: "#E84C1E"
typography:
primary: "'Geist', 'Inter Tight', system-ui, -apple-system, sans-serif"
mono: "'Geist Mono', ui-monospace, SFMono-Regular, monospace"
display-weight: 400
heading-weight: 500
body-weight: 400
spacing:
inset: "clamp(20px, 3.2vw, 56px)"
section-y: "clamp(88px, 10.5vw, 168px)"
grid-gap: "24px"
max-width: "1360px"
rounded:
pill: "9999px"
container: "16px"
inner-card: "12px"
control: "8px"
badge: "6px"

# DESIGN.md — Stipend (`S-402`)

Canonical, implementation-ready visual, interaction, motion, and component specification governing both the **Stipend landing page** (`/`) and the **Stipend Console** (`/console`). Every token, contrast ratio, breakpoint, state machine, math formula, and GSAP rule below is binding and verified against zero-context Goldfish review.

## 1. Brand Thesis & Visual Direction

* **Product truth:** *"Your agent gets a budget. Not your keys."* Stipend is an HTTP 402 (`S-402`) spending-policy and `0.1s` Solana settlement rail that enforces per-call and daily caps **before** any signature exists.

* **Visual metaphor:** **Precision Treasury & Programmable Mint.** Architectural restraint, printed-ledger clarity, and mechanical certainty — rejecting dark-purple crypto clichés, neon box-shadows, decorative eyebrows, and toy metaphors (no rotating dials).

* **Polarity rhythm:**

  1. **Full-bleed Obsidian Hero (`#0E100F`, `100vw × 100svh` on desktop):** High-contrast architectural opening with edge-to-edge art-directed photography/3D backdrop, monumental weight-400 display type, and the embedded **Live S-402 Policy Gate**.

  2. **Warm Architectural Stone Editorial Body (`#F5F4F0` / `#EBE9E2`):** Calm daylight reading chapters (Card Rails Contrast, Word-Scrub Tagline Reveal, 4-Vendor Launch Memo Receipt, 3-Step Protocol Mechanics, FAQ, Closing CTA).

  3. **Mid-Page Inverted Obsidian Band (`#0E100F`):** Deliberate polarity flip for the **Why Solana (`318×` fee gap)** basket calculator and **4-Panel Console Preview** (Status, Job, Limits, Ledger), followed by a `#0E100F` colophon footer.

## 2. Color Tokens, Measured WCAG Contrast & Usage Rules

All colors live in `:root`. Never use raw `#FFFFFF` or `#000000` as page grounds. Every foreground/background pair below is mathematically verified to clear WCAG AA (`>= 4.5:1` for normal text).

| Token | Value | Measured Contrast & Exact Usage | 
| ----- | ----- | ----- | 
| `--ground-light` | `#F5F4F0` | Warm alabaster stone primary editorial canvas. | 
| `--surface-stone` | `#EBE9E2` | Secondary tonal band, table header fills, inset trays. | 
| `--surface-elevated` | `#FAF9F6` | Elevated cards/accordions on light ground (`1px solid var(--hairline-light)`). | 
| `--ink-primary` | `#111210` | Primary text on `--ground-light` (`17.07:1` AAA) and `--surface-stone` (`15.6:1` AAA). | 
| `--ink-muted` | `#5C5D58` | Secondary descriptions/captions on `--ground-light` (`6.1:1` AA) and `--surface-stone` (`5.5:1` AA). | 
| `--ground-dark` | `#0E100F` | Full-bleed hero, inverted Solana/Console band, `/console` shell, footer. | 
| `--surface-dark` | `#161918` | Dark cards and Console panels (`1px solid var(--hairline-dark)`). | 
| `--surface-dark-raised` | `#1E2220` | Interactive rows, hover surfaces, code blocks on dark ground. | 
| `--ink-on-dark` | `#F5F4F0` | Primary text on `--ground-dark` (`17.35:1` AAA). | 
| `--ink-on-dark-muted` | `#9A9C96` | Secondary text on `--ground-dark` (`6.88:1` AA) and `--surface-dark` (`6.38:1` AA). | 
| `--accent` | `#E84C1E` | **Signal Vermilion** primary CTA fill, active Policy Gate indicator, Solana highlight. Always paired with `--on-accent` (`#111210`, **`4.91:1` AA**). | 
| `--accent-hover` | `#F26035` | Primary CTA hover fill paired with `--on-accent` (`#111210`, **`5.68:1` AA**). Active press uses `transform: scale(0.98)`. | 
| `--accent-soft` | `rgba(232, 76, 30, 0.14)` | Subtle selected-row tint or active pill halo only (never body text background on light ground). | 
| `--hairline-light` | `rgba(17, 18, 16, 0.14)` | `1px` Swiss grid dividers and borders on light ground. | 
| `--hairline-dark` | `rgba(245, 244, 240, 0.14)` | `1px` structural dividers on dark ground. | 
| `--status-settled-light` | `#166534` | `ALLOW` / settled badge text on `--ground-light` (`6.4:1` AA) and `--surface-stone` (`5.8:1` AA). | 
| `--status-settled-dark` | `#4ADE80` | `ALLOW` / settled text on `--surface-dark` (`10.16:1` AAA). | 
| `--status-refused-light` | `#B91C1C` | `REFUSED` / error text on `--ground-light` (`5.9:1` AA) and `--surface-stone` (`5.3:1` AA). | 
| `--status-refused-dark` | `#F87171` | `REFUSED` / error text on `--surface-dark` (`6.40:1` AA). | 
| `--status-pending-light` | `#92400E` | `PENDING` / `DUPLICATE` badge text on `--ground-light` (`6.8:1` AA). | 
| `--status-pending-dark` | `#FBBF24` | `PENDING` / `DUPLICATE` badge text on `--surface-dark` (`11.2:1` AAA). | 
| `--focus-ring` | `#E84C1E` | `:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }` on both light and dark surfaces. | 

**Hard bans:** No rainbow/purple gradient meshes, no single-sided card accent borders (`border-left: 3px solid ...`), no neon glows, no nested card cages (max 1 border layer per component).

## 3. Typography, Scale & Z-Index Architecture

* **Max 2 font families across the entire app:**

  1. **Primary UI & Display:** `'Geist', 'Inter Tight', system-ui, sans-serif` — weights `400` and `500` only (**never `700+` bold display headlines**). Set `font-variant-numeric: tabular-nums` on every price, lamport count, percentage, latency, and ledger index.

  2. **Monospace (strictly scoped):** `'Geist Mono', ui-monospace, monospace` — used **only** for real HTTP `402` headers, API token snippets, wallet addresses, and Solana tx hashes. Never use monospace for prices or prose metrics.

* **No italic text** anywhere in the rendered UI or marketing copy (`font-style: normal` enforced globally).

* **Line-break hygiene:** `text-wrap: balance` on headings (`h1`–`h3`), `text-wrap: pretty` on body paragraphs (`max-width: 58ch`).

| Named Style | Size | Weight | Line-Height | Tracking | Usage | 
| ----- | ----- | ----- | ----- | ----- | ----- | 
| `Display Hero` | `clamp(44px, 6.8vw, 104px)` | `400` | `0.98` | `-0.04em` | Full-bleed hero `<h1>` only (`max-width: 780px`). | 
| `Heading 1` | `clamp(32px, 4.2vw, 56px)` | `400` | `1.06` | `-0.032em` | Tagline reveal & major chapter headings. | 
| `Heading 2` | `clamp(24px, 2.6vw, 36px)` | `500` | `1.14` | `-0.024em` | Section titles & primary metric readouts (`tabular-nums`). | 
| `Body` | `16px` (`1rem`) | `400` | `1.55` | `-0.005em` | All body copy, FAQ answers, descriptions. | 
| `UI / Button` | `14px` (`0.875rem`) | `500` | `1.2` | `0` | Nav links, buttons, table cells, inputs. | 
| `Caption / Meta` | `12px` (`0.75rem`) | `500` | `1.35` | `+0.06em` | Uppercase table column headers, status stamps, timestamps. | 

**Z-Index Scale:** `backdrop: 0` · `content: 10` · `sticky-column: 20` · `nav: 40` · `mobile-drawer-backdrop: 50` · `mobile-drawer: 60` · `toast/modal: 70`.

## 4. Breakpoints, Grid & Nested Radius Math

* **Desktop (`>= 1024px`):** 12-column Swiss grid (`repeat(12, minmax(0, 1fr))`, `gap: 24px`, `padding-inline: clamp(20px, 3.2vw, 56px)`, `max-width: 1360px`).

* **Tablet (`768px – 1023px`):** 8-column grid (`gap: 20px`); split sections stack cleanly when side-by-side columns drop below `340px`.

* **Mobile (`< 768px`, tested at `390×844`):** Single-column flow (`padding-inline: 20px`, `gap: 16px`, `overflow-x: clip`). Every interactive control meets `>= 44×44px` tap target sizing. All `position: sticky` split columns disable (`position: static`).

* **Nested Radius Formula (`outer = inner + padding`):** Outer container `16px` + `8px` padding → inner control `8px`. Outer container `20px` + `8px` padding → inner card `12px`. Marketing CTAs use full pills (`9999px`); Console toolbar controls use crisp `8px`.

## 5. Navigation Bar & Global Interaction Spec

### Desktop (`>= 768px`)

* **Geometry:** Fixed `64px` height, `z-index: 40`, full width with inner `max-width: 1360px` container aligned to page `--inset`.

* **Left:** New bespoke geometric **Stipend** SVG mark (`24×24px`, `1.5px` stroke representing a metered aperture / split vault coin) + `Stipend` wordmark (`15px`, weight `500`, tracking `-0.02em`) + subtle `devnet` monospace pill (`11px`, `rgba(245,244,240,0.08)` fill, `1px` hairline).

* **Center/Right:** 3 links (`How it works`, `Docs`, `FAQ`) at `14px` weight `500` + 1 primary Signal Vermilion pill (`Open Console`, `#E84C1E` fill, `#111210` ink, `padding: 9px 18px`, `border-radius: 9999px`).

* **Scroll Transition:** At `scrollY === 0` over the dark hero, nav background is `transparent` with no border. Once `scrollY > 40px`, it transitions smoothly (`200ms cubic-bezier(0.2, 0.7, 0.2, 1)`) to `rgba(14, 16, 15, 0.88)` with `backdrop-filter: blur(12px)` and a `1px solid var(--hairline-dark)` bottom hairline.

* **Link Hover & Active:** `1px` bottom underline animating `scaleX(0 → 1)` from left (`180ms ease-out`). Active route or in-view anchor holds `100%` `#F5F4F0` ink; inactive links sit at `rgba(245,244,240,0.72)`.

* **Intentional Rationale:** Keeping the nav permanently dark-glass on scroll avoids jarring light/dark nav color-flipping across the alternating stone and obsidian chapters, keeps the Signal Vermilion CTA contrast rock-solid (`4.91:1`) at every scroll position, and limits top-level choices to 4 items so decision friction stays near zero.

### Mobile (`< 768px`)

* **Bar (`60px`):** Left: Brand mark + `Stipend` wordmark. Right: Compact `Console` pill (`min-height: 44px`, `padding: 0 14px`) + `44×44px` Phosphor `List` / `X` menu toggle button (`aria-expanded`, `aria-controls="mobile-nav-drawer"`). Zero horizontal overflow at `390px`.

* **Drawer:** Full-viewport `#0E100F` slide-down panel (`z-index: 60`) listing `How it works`, `Docs`, `FAQ`, and `Create your agent` (`48px` row height, `1px` hairline dividers). Closes on link tap, `Escape` key, or backdrop tap, with keyboard focus trapped while open.

## 6. Step-by-Step Section Blueprint (With Intentional Rationale)

### Section 1: Full-Bleed Obsidian Hero + Live S-402 Policy Gate (`#0E100F`)

* **Layout:** `width: 100vw`. Desktop: `min-height: 100svh` (never fixed `height: 100vh` that clips on short viewports), flex column distributing the hero copy cleanly in the upper-middle and anchoring the **Live S-402 Policy Gate** across the bottom band (`padding-top: 104px`, `padding-bottom: 36px`). Mobile (`< 768px`): `height: auto; min-height: 100svh`, single-column stack with generous `28px` vertical gaps so nothing clips at `390×844`.

* **Full-Bleed Art-Directed Backdrop:** `position: absolute; inset: 0; overflow: hidden; z-index: 0`. Inside it sits `public/images/hero-treasury-monolith.webp` sized at `height: 114%; top: -7%; width: 100%; object-fit: cover` (the `14%` vertical overscan prevents blank gaps during GSAP `yPercent: -6 → 6` parallax). Covered by a calibrated readability scrim (`linear-gradient(180deg, rgba(14,16,15,0.62) 0%, rgba(14,16,15,0.34) 42%, rgba(14,16,15,0.94) 100%)`) plus a subtle `3%` SVG `feTurbulence` grain overlay.

* **Hero Copy Block (centered, `max-width: 780px`, zero eyebrow chip):**

  * `<h1>` (`Display Hero`): **Your agent gets a budget. Not your keys.**

  * Subheadline (`Body`, `max-width: 540px`, `#F5F4F0/80`): An agent with your card is an agent you cannot audit. Give it a wallet, a spending policy checked before every signature, and `0.1s` Solana settlement.

  * Primary Action Row: **1 primary Signal Vermilion pill** (`Create your agent`) + quiet inline text link (`Open demo console →`) + concise proof micro-line (`2 min setup · free devnet · no card required`).

* **Focal Interactive Instrument — Live S-402 Policy Gate (`max-width: 1120px`, `#161918/92` + `backdrop-filter: blur(16px)`, `1px solid var(--hairline-dark)`, `border-radius: 16px`, `padding: 16px`):**

  * **Left Column (Controls — 5 cols desktop, full-width mobile):**

    * **Per-call cap:** Segmented pills (`$0.05` · `$0.25` · `$1.00`) + direct numeric input (`tabular-nums`, default `$0.25`).

    * **Daily budget meter:** Visible `Spent today: $0.00 / $0.20` (`tabular-nums`) with a `3px` progress track + `Reset` button so users can deliberately trigger the **`AT-LIMIT`** state.

    * **4 one-click agent requests (`min-height: 44px` buttons):**

      1. `Live search · $0.02`

      2. `Rendered page · $0.03`

      3. `PDF vision pass · $0.05`

      4. `Bulk scrape · $1.40` *(immediately demonstrates pre-signature `REFUSED` when cap < `$1.40`)*

  * **Right Column (Live Protocol Trace — 7 cols desktop, full-width mobile):**

    * Clicking any request executes a crisp 3-beat GSAP transition (`~420ms` total):

      1. `HTTP 402` quote received (`amount` + vendor endpoint in `Geist Mono`)

      2. `Policy Check`: evaluates `isDuplicate` → `amount <= perCallCap` → `spentToday + amount <= dailyLimit`:

         * Clicking the **same** request twice consecutively triggers **`DUPLICATE · IDEMPOTENT REPLAY`** (`--status-pending-dark`, `0 lamports spent`).

         * Exceeding `perCallCap` triggers **`REFUSED · OVER CALL CAP`** (`--status-refused-dark`, `0 lamports spent`, pre-signature).

         * Exceeding `dailyLimit` triggers **`AT-LIMIT · DAILY CAP REACHED`** (`--status-refused-dark`, `0 lamports spent`).

         * Passing triggers **`ALLOW · SIGNED`** (`--status-settled-dark`) → `Solana Devnet · 5,000 lamports · 98 ms` + simulated explorer hash.

    * Footer micro-line: *"Interactive simulation — nothing is signed on-chain here."*

* **Intentional Rationale:** Replacing the toy dial with a full-bleed obsidian hero anchored by the **Live S-402 Policy Gate** proves Stipend's core mechanism in under 5 seconds — visitors physically test `ALLOW`, `REFUSED`, `AT-LIMIT`, and `DUPLICATE` before scrolling once. Full-bleed obsidian establishes immediate Awwwards authority without competing chrome.

### Section 2: Card Rails vs. Micro-Tickets Contrast Strip (`#F5F4F0`)

* **Layout:** Clean daylight shift onto warm stone (`#F5F4F0`), `padding-block: clamp(64px, 7vw, 112px)`. 3-column hairline-divided grid (`border-top` + `border-bottom` `1px solid var(--hairline-light)`, vertical hairlines between columns on desktop; stacked with horizontal hairlines on `< 768px`). Zero boxed cards.

* **Content:**

  * Col 1: `Card rails` / **`$0.30 + 2.9%`** / Charged on every transaction — a four-cent sale loses twenty-six cents before delivery.

  * Col 2: `Solana settlement` / **`5,000 lamports`** / About a tenth of a cent at `$190` a SOL — the only reason per-call pricing exists.

  * Col 3: `What changes` / **`Per-call buying`** / An agent pays two cents for one answer from a vendor that normally demands a card and monthly plan.

* **Intentional Rationale:** Shifting immediately from `#0E100F` to `#F5F4F0` creates an unmistakable architectural chapter break. Stripping away boxed cards in favor of Swiss hairline columns makes the raw economic numbers carry 100% of the visual weight.

### Section 3: Scroll-Scrubbed Tagline Reveal (`#EBE9E2`)

* **Layout:** Full-width soft stone chapter (`#EBE9E2`), `padding-block: clamp(104px, 13vw, 196px)`, centered single block (`max-width: 780px`).

* **Copy (`Heading 1`, `clamp(32px, 4.2vw, 56px)`, weight `400`):**

  > Card rails take thirty cents on a four-cent answer. Your agent should never need a monthly plan just to read one page.

* **GSAP + Accessibility Implementation:**

  * Accessible DOM: `<p aria-label="Card rails take thirty cents on a four-cent answer. Your agent should never need a monthly plan just to read one page.">` containing `<span aria-hidden="true">` per word so screen readers read one smooth sentence, never word-by-word.

  * Animation (inside `gsap.matchMedia()` for `prefers-reduced-motion: no-preference`): words start at `opacity: 0.28` and scrub sequentially to `opacity: 1` via `ScrollTrigger` (`start: "top 75%"`, `end: "bottom 55%"`, `scrub: 0.4`, no pinning so scroll never feels hijacked). Under `prefers-reduced-motion: reduce`, all words render at `opacity: 1` immediately.

* **Intentional Rationale:** Delivers the mandatory mid-page breathing and conviction moment (`elayadesign` B11) while keeping scroll fluid and accessible. Placing it on `#EBE9E2` separates the economic premise (Section 2) from the concrete multi-vendor workflow (Section 4).

### Section 4: The 4-Vendor Launch Memo Receipt (`#F5F4F0`)

* **Layout:** 12-column split on desktop (`>= 1024px`): Left 5 columns (`position: sticky; top: 112px; align-self: start`) hold the editorial thesis + the explicit *"Your model invoice is untouched"* callout (explaining DeepSeek, OpenAI, and Anthropic already bill per token). Right 7 columns hold the **Printed Receipt Ledger** (`#FAF9F6` elevated paper sheet, `1px solid var(--hairline-light)`, `border-radius: 16px`, `padding: 24px`). On `< 1024px`, sticky is disabled (`position: static`) and the receipt stacks cleanly below the thesis.

* **Receipt Rows (4 rows, `tabular-nums`, staggered GSAP reveal on enter: `ScrollTrigger` `start: "top 72%"`, `once: true`, `stagger: 0.12`, `duration: 0.55`, `y: 16 → 0`):**

  1. `01` · **Live search for this week's chatter** · Normally: account + monthly plan · **`$0.02`** · `SETTLED · 0.1s`

  2. `02` · **One rendered page from a JS pricing site** · Normally: headless browser seat minimum · **`$0.03`** · `SETTLED · 0.1s`

  3. `03` · **Vision pass over a competitor's PDF sheet** · Normally: per-seat plan with floor · **`$0.05`** · `SETTLED · 0.1s`

  4. `04` · **The memo written by your own model** · Billed by DeepSeek / OpenAI / Anthropic as usual · **`Untouched`** · `BYPASS`

* **Intentional Rationale:** Concretizes the abstract "HTTP 402" pitch into a task every AI builder recognizes immediately. Using a time-staggered enter reveal (instead of a scrubbed pin) keeps the receipt readable and scannable without fighting user scroll speed.

### Section 5: 3-Step Protocol Mechanics (`#F5F4F0`)

* **Layout:** `border-top: 1px solid var(--hairline-light)`, 12-column container. Top: concise `Heading 2` (*How a four-cent purchase settles in a tenth of a second*) + clean inline SVG protocol diagram (`components/ProtocolDiagram.tsx`, `1.25px` strokes, `Signal Vermilion` active pulse node, `prefers-reduced-motion` static fallback). Below: 3 equal hairline-divided columns (`Agent hits 402` → `Policy checks budget before signing` → `Solana settles & seller verifies chain`).

* **Intentional Rationale:** Gives technical buyers the exact security guarantee (pre-signature policy enforcement + chain-verified receipt) in one scannable horizontal sweep with zero marketing fluff.

### Section 6: Inverted Obsidian Band — Solana Fee Calculator + Console Preview (`#0E100F`)

Full-bleed dark chapter (`#0E100F`, `padding-block: clamp(96px, 11vw, 176px)`) split into two tight sub-chapters separated by a `1px solid var(--hairline-dark)` rule:

#### 6A. Interactive Fee-Rail Basket Calculator (Locked Deterministic Math)

* **Exact 6 Toggleable Calls (pill checkboxes, `min-height: 44px`, `tabular-nums`):**

  1. `Live web search` — **`$0.04`** *(checked by default)*

  2. `Headless page render` — **`$0.06`** *(checked by default)*

  3. `PDF vision OCR` — **`$0.08`** *(checked by default)*

  4. `Company enrichment` — **`$0.02`**

  5. `Market quote snapshot` — **`$0.03`**

  6. `Transcript extraction` — **`$0.05`**

* **Exact Formula (identical on SSR and client — never `0×` on initial HTML):**

  * Reference SOL price: `SOL_USD = 190` · `LAMPORTS_PER_CALL = 5000` (`$0.00095` per call).

  * Let `n` = selected call count, `collected` = sum of selected USD prices.

  * `solanaFees = n * (5000 / 1e9) * 190`.

  * `cardFees = n * 0.30 + 0.029 * collected`.

  * `feeMultiple = n === 0 ? 0 : Math.round(cardFees / solanaFees)`.

  * **Default SSR state (calls 1–3 checked):** `n = 3`, `Collected = $0.18`, `Solana fees = $0.002850`, `Card rails = $0.91` (`$0.90522`), **`Fee difference = 318×`** (`Math.round(0.90522 / 0.00285)`). If user unchecks all 6 calls, show the clean **Empty** state (`Select at least one call to compare rails`).

#### 6B. Interactive 4-Panel Console Preview (`#161918` shell)

* **Layout:** Clean realistic preview of `/console` with 4 selectable panel tabs (`Status`, `Job`, `Limits`, `Ledger`) plus a state preview pill (`Live` · `Empty` · `At-Limit` · `Duplicate` · `Error`) so visitors can inspect every real operational state right on the landing page.

* **Intentional Rationale:** Flipping to `#0E100F` resets scroll fatigue right before the deepest proof, fixes the live site's `0×` SSR math bug permanently via a locked deterministic formula, and lets skeptical developers inspect the actual Console UI before creating an account.

### Section 7: Plainspoken FAQ Accordion (`#F5F4F0`)

* **Layout:** Warm stone return (`#F5F4F0`), single-column hairline accordion (`max-width: 780px`, `margin-inline: auto`), each row `>= 56px` tall with Phosphor `Plus` rotating `45deg` (`180ms cubic-bezier(0.2, 0.7, 0.2, 1)`) on open.

* **Questions (preserving Stipend's anti-hype honesty):**

  1. *Is this a router that finds the cheapest vendor?*

  2. *DeepSeek / OpenAI already bill me per call. What does this add?*

  3. *When would I not need Stipend?*

  4. *How does my agent actually use the API token?* (Includes a copyable `Geist Mono` snippet with `Copied` feedback toast.)

* **Intentional Rationale:** Answering *"When would I not need Stipend?"* builds more developer trust than any testimonial wall. Keeping it single-column at `780px` maximizes reading comfort (`~58ch`).

### Section 8: Quiet Closing CTA & Colophon Footer (`#EBE9E2` → `#0E100F`)

* **Closing CTA (`#EBE9E2`, `padding-block: clamp(80px, 9vw, 136px)`):** Centered `Heading 1` (*Give your agent a budget today.*), 1-line risk reversal (*Starts on Solana devnet in two minutes. No card on file.*), single Signal Vermilion pill (`Create your agent`) + quiet link (`Open demo console →`).

* **Footer (`#0E100F`, `border-top: 1px solid var(--hairline-dark)`):** 4-column desktop grid (Brand + 1-line descriptor | Product: How it works, Demo Console, Docs | Protocol: Devnet Status, Explorer, FAQ | Legal: Terms, Privacy), collapsing to 2 columns on mobile. Zero dead links; every subpage includes a clear way back to `/`.

## 7. Console App (`/console`) Component & Layout Specification

The Console is a focused dark-mode treasury workstation (`#0E100F` ground, `#161918` panels, `#1E2220` raised rows). **Lenis smooth scrolling is DISABLED on `/console`** so tables, sidebars, and modals use native OS scrolling with zero hijacking.

* **Shell Layout (Desktop `>= 1024px`):**

  1. **Top Console Bar (`56px`):** Brand mark (links back to `/`), active Agent selector pill + wallet address (`Geist Mono`, 1-click copy), `devnet` network indicator, and `API Token` copy button.

  2. **Status Strip (4 KPI tiles across 12 cols, `tabular-nums`):** `Spent today` (with daily-limit progress bar) · `Budget left` · `Wallet balance` · `Paid calls & median settle` (`98 ms` / `0 errors`).

  3. **Mid Row (12-col split):**

     * **Left (7 cols) — `Job` Panel:** Goal input + `Run demo task` / `Send test 402` trigger, live step-by-step pipeline stream (`Quoted → Policy Checked → Signed → Settled` or `Refused` / `Duplicate`).

     * **Right (5 cols) — `Limits` Panel:** Inline editable `Per-call cap ($)` and `Daily limit ($)` numeric inputs (`min: 0.01`, `step: 0.01`), `Pause spending` kill switch, and `Save limits` button (active in-flight without restarting the agent). Inline validation errors render directly beneath the field in `--status-refused-dark`.

  4. **Bottom Row (12 cols) — `Ledger` Table:** Sticky column header, sortable by time, columns: `Time` · `Vendor / Endpoint` (`Geist Mono`) · `Amount` (`tabular-nums`) · `Decision` (`SETTLED` / `REFUSED` / `DUPLICATE` badge) · `Settle Time` · `Balance After` · `Receipt` (external Solana Explorer link).

* **Mobile (`< 768px`):** Compact Status KPI 2×2 grid on top, followed by a 3-tab bar (`Job` | `Limits` | `Ledger`) with `44px` tab height so each panel gets full viewport width without horizontal table overflow (Ledger renders as stacked hairline receipt rows on mobile).

### Mandatory 5-State Matrix (Both Landing & `/console`)

| State | Exact Visual & Behavioral Spec | 
| ----- | ----- | 
| **Empty** | Hairline-framed message with 1 direct CTA (e.g., *"No calls recorded yet. Run a test 402 request to watch policy enforcement live."* + `Send test 402` button). Never blank tables or `0×` broken numbers. | 
| **Loading** | Hairline shimmer skeleton rows inside the active panel only + inline `Checking policy…` / `Settling on devnet…` label. Never spin unrelated buttons. | 
| **Error** | Inline `--status-refused-dark` / `--status-refused-light` banner stating the exact failure (e.g., `Devnet RPC timeout` or `Cap must be >= $0.01`) + 1 `Retry` button. | 
| **At-Limit** | Triggered when `spentToday >= dailyLimit` or `amount > perCallCap`: red status badge (`REFUSED · PRE-SIGNATURE`), `0 lamports spent`, progress bar locked at `100%`, and a 1-click `Adjust limits` action. | 
| **Duplicate** | Triggered when an identical idempotency key / quote is retried: amber badge (`DUPLICATE · SKIPPED`), `0 lamports spent`, referencing the original receipt hash so users never confuse retries with double charges. | 

## 8. Hardened GSAP + ScrollTrigger + Lenis Contract

* **Scope:** Lenis + GSAP ScrollTrigger initialize **only** on `/` (landing page). Never mount Lenis on `/console`.

* **Single smooth-scroll engine:** Install `lenis` + `gsap` only (never Locomotive Scroll).

* **StrictMode-safe setup & cleanup (mandatory pattern):**

  ```
  const ctx = gsap.context(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
      const tick = (time: number) => lenis.raf(time * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      document.fonts.ready.then(() => ScrollTrigger.refresh());
  
      // Hero parallax (inside overflow-hidden wrapper, img height: 114%, top: -7%)
      gsap.fromTo(".hero-backdrop-img", { yPercent: -6 }, {
        yPercent: 6, ease: "none",
        scrollTrigger: { trigger: ".hero-section", start: "top top", end: "bottom top", scrub: true }
      });
  
      // Tagline word-by-word scrub
      gsap.fromTo(".tagline-word", { opacity: 0.28 }, {
        opacity: 1, stagger: 0.08, ease: "none",
        scrollTrigger: { trigger: ".tagline-section", start: "top 75%", end: "bottom 55%", scrub: 0.4 }
      });
  
      // 4-Vendor Receipt staggered enter
      gsap.from(".receipt-row", {
        y: 16, opacity: 0, duration: 0.55, stagger: 0.12, ease: "power3.out",
        scrollTrigger: { trigger: ".receipt-ledger", start: "top 72%", once: true }
      });
  
      return () => {
        gsap.ticker.remove(tick);
        lenis.destroy();
      };
    });
  }, rootRef);
  return () => ctx.revert();
  
  ```

* **Non-blocking Hero Intro:** Nav, `<h1>`, and primary CTA are readable and interactive at `t = 0` (animate only subtle `y: 12 → 0` over `0.5s`, never `opacity: 0` lockouts).

* **CSS owns simple states:** Hover, focus, accordion, and tab switches use CSS (`160–220ms cubic-bezier(0.2, 0.7, 0.2, 1)`). Never control the same CSS property with both GSAP and CSS transitions.

## 9. Art-Directed Asset Plan & Verification Gate

* **Hero Backdrop (`public/images/hero-treasury-monolith.webp`):** Custom-generated `16:9` dark architectural macro still life (matte basalt/obsidian monolith slab, warm-stone architectural light shaft, razor-thin Signal Vermilion optical slit, zero text in image, `< 220 KB` WebP, `priority` preload).

* **Icons:** Exclusively **Phosphor** (`@phosphor-icons/react`, `regular` weight `1.5`). Zero mixed icon packs, zero UI emojis.

* **Bespoke SVGs:** `BrandMark.tsx` (geometric metered aperture coin) and `ProtocolDiagram.tsx` (`402 → Policy Gate → Solana Receipt`).

* **Definition of Done (all `measured` before PR):**

  1. `npm run typecheck` and `npm run build` exit `0`; raw SSR HTML contains `318×` (never `0×`).

  2. `impeccable` detector exits with `0` critical flags.

  3. Real browser viewport slices at `1440×900` and `390×844` (via `agent-browser` / `visual_auditor.sh`) score `>= 9/10` on the Gestalt rubric with `0` horizontal overflow at `390px`.

  4. Verified live in browser: Hero Policy Gate (`ALLOW`, `REFUSED`, `AT-LIMIT`, `DUPLICATE`), Basket Calculator math, Tagline Reveal scrub + `prefers-reduced-motion: reduce`, Mobile Nav drawer + Escape close, and `/console` all 5 states.