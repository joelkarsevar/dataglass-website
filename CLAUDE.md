# Data Glass Website: Guide for Claude Code

This file is read automatically by Claude Code at the start of every session in this repo. It describes how www.data-glass.com is built, the rules to follow, what is broken, and what to work on next. Keep it up to date: when a change is made, add a line to the change log at the end.

Repo: `joelkarsevar/dataglass-website` (GitHub Pages, custom domain via `CNAME`). It is a static site: no framework, no build step on the server, no database. Everything the browser needs is plain HTML, CSS, JS and JSON files at the repo root. Where something could not be re-verified, it is marked VERIFY.

---

## 0. How to work with Joel (read first)

- **Plan before code.** Before editing any file, list the changes you intend to make (which files, what changes, why) and wait for approval. Small follow-up fixes inside an approved plan are fine.
- **Show visual options before committing to one.** For design and logo work, produce two or three options side by side (for example a throwaway `preview_*.html`) so Joel can pick. Never commit `preview_*.html` files.
- **Test before saying it is done.** Serve the site locally (`python -m http.server 8000` from the repo root, then open http://localhost:8000) and check the changed pages in a browser at desktop width and at about 375px phone width. Check the browser console for errors.
- **Do not commit or push unless asked.** Joel reviews and pushes.
- **Save every script in the repo.** Data pipelines and page generators go in `scripts/` (see section 6). The old ones were lost because they lived in a temporary sandbox.
- **Style rules:** no emojis anywhere, no em dashes anywhere (use commas, colons or hyphens), including inside JS strings and the escaped `\u2014` form.

---

## 1. Deploy

1. Commit the changes and push to `main`. GitHub Pages republishes in about a minute.
2. If the live site looks old or unstyled, hard refresh (Ctrl/Cmd+Shift+R) or test in an incognito window. Browsers cache CSS/JS/JSON aggressively.
3. Cache-busting: `overview.html` loads `assets/explore.css?v=2026-10-12b` and `assets/explore.js?v=2026-10-12b`. When you change either asset, bump the `?v=` value in every page that loads it, so visitors never pair new HTML with an old cached script (that mismatch left Overview stuck on "Loading..." on Oct 12, 2026). Other explorer pages do not have the tag yet; add it when touching them.

Rules:
- `index.html` must sit at the repo root, not in a subfolder. (This broke the site once: files ended up in an `index/` folder and the root showed the Jekyll README.)
- Never commit `preview_*.html`.
- Keep the existing images, logos, Lottie `.json` animations and `CNAME` in the root.

---

## 2. File map

```
/ (repo root)
  index.html              Homepage (hero, FOIA Data feature, Power BI callout, resources, NexGen, services, experience, about/contact)
  overview.html           Explorer: Overview (KPI flip cards, charts, storylines)
  trends.html             Explorer: Trends (government-wide over time, compare tool)
  rankings.html           Explorer: Rankings (scores, awards, leaderboards, heat map)
  compare.html            Explorer: Compare Agencies
  exemptions.html         Explorer: Exemptions
  components.html         Explorer: Components (subagency browser)
  methodology.html        Scoring methodology (formerly components.html, renamed to avoid a clash)
  agency.html             Agency profile, driven by ?a=<slug>
  powerbi-reports.html    Power BI capability demo (iframes moved here from the homepage)
  site.css / site.js      Homepage and shared top-nav styles and behavior
  CLAUDE.md               This file
  CNAME                   Custom domain (do not delete)
  assets/
    explore.css           Shared styles for ALL explorer pages
    explore.js            Shared `Explorer` global (loaders, formatters, colors, tab bar, search)
    agency.css            Styles used ONLY by agency.html
    agency.js             Agency profile logic
  data/
    govtwide_trends.json  13 years of government-wide totals
    agency_scores.json    One row per agency-year with every score component (~1,479 rows)
    agency_detail.json    127 agencies keyed by slug, with per-year detail
    exemptions.json       Exemption labels, by year, by agency (latest FY, top 60)
    awards.json           Award winners per category per year (tie aware)
    leaderboards.json     Per-year ratio leaderboards
    components.json       Latest year only: 117 parent agencies and 312 components
  scripts/                (to be created) data pipelines and generators, see section 6
```

Which stylesheet does a page use?
- `index.html`: `site.css`, `site.js`.
- Explorer pages (overview, trends, rankings, compare, exemptions, components, methodology): `site.css` (for the nav) plus `assets/explore.css`, and `assets/explore.js` loaded in `<head>`.
- `agency.html`: all of the above plus `assets/agency.css` and `assets/agency.js`.

Third-party scripts on the homepage:
- Lottie player, pinned: `https://unpkg.com/@lottiefiles/lottie-player@2.0.12/dist/lottie-player.js`. Never use `@latest`.
- Chart.js 4.5.1 from cdnjs. No `integrity` attribute yet (see work queue).

---

## 3. Navigation

- Top nav (`site.css`): logo, links, and a "FOIA Data" dropdown listing Overview, Trends, Rankings, Components, Compare Agencies, Exemptions, Scoring Methodology, and the Capability Demo: Power BI Reports.
- On non-index pages, in-page anchors are written `index.html#anchor`, not `#anchor`.
- Explorer tab bar (sticky, under the nav): Overview, Trends, Rankings, Compare, Exemptions, Components. It also holds the agency search (datalist, Enter button, "/" keyboard shortcut). Wired up by `Explorer.initChrome()` in `explore.js`. Search navigates to `agency.html?a=<slug>`.
- The nav and tab bar are repeated in every HTML file. There is no include system. A nav change means editing every page.

Nav height is currently 48px with a 32px logo. These four values must change together or the sticky tab bar will overlap or leave a gap:
1. `site.css` nav height (around line 53)
2. `site.css` page `padding-top` (around line 251)
3. `assets/explore.css` sticky tab bar `top: 48px`
4. `site.js` `navHeight = 48`

---

## 4. Data layer

Source: `foia_master_pbi_optimized.csv` (5,988 rows, 274 columns, FY2013 to FY2025, parent agencies and subunits). Updated by hand once a year. It is not a live feed. VERIFY whether the CSV is in the repo; if not, Joel will provide it.

Loaders in `Explorer` (`assets/explore.js`): `loadTrends`, `loadAgencyScores`, `loadExemptions`, `loadAgencyDetail`, `loadAwards`, `loadSlugMap`. Each fetches the matching JSON in `data/`. Leaderboards and components are fetched directly by their pages.

Data rules that matter:
- The CSV column `disposition_all_processed_requests_total` is unreliable. Totals are computed as the sum of the disposition categories. This reproduced phase.law's published figures.
- Only parent agencies are scored. Subunits appear in Components and in agency profiles.
- Costs are split into processing cost and litigation cost everywhere.
- `govtwide_trends.json` carries `appeals_backlog` (appeals pending at FY end) for every year, FY2013 onward.

### Scoring (100 points)
Processing Time 30, Backlog Management 30, Cost Efficiency 15, Appeals 10, Fee Collection 5, Staff Efficiency 5, Data Quality 5. Full explanation lives in `methodology.html`. The processing-time bonus is an approximation (flat threshold, not a true percentile). Say so if anyone asks.

---

## 5. Design system

Style: navy and steel-blue grid, plain white chart backgrounds (a decorative chart background was tried and rejected, keep charts plain). No emojis. No em dashes.

### Consistent metric colors (`METRIC_COLORS` in `explore.js`)
Use the same color for the same metric on every chart.

| Metric | Color |
| --- | --- |
| Received | #1B365D (navy) |
| Processed | #5B8AC4 (light blue) |
| Backlog | #9B2226 (deep red, same as Denial; changed from #C0392B in Oct 2026) |
| Appeals backlog | #6A4C93 (purple) |
| Total cost | #1B4332 (dark green) |
| Cost per request | #52B788 (lighter green; pairs with total cost on Overview) |
| Processing cost | Overview donut: teal #0D9488. VERIFY: `METRIC_COLORS.processing_cost` and trends.html use #1B4332 |
| Litigation cost | Overview donut: amber #F4A100. VERIFY: `METRIC_COLORS.litigation_cost` and trends.html use #74C69D, agency.js uses #C0392B |
| Grant | #2A9D8F |
| Partial | #F4A100 |
| Denial | #9B2226 |
| Closed / other | #94A3B8 |

Other palettes: `CHART_COLORS` (8 distinct colors for multi-agency compare), a 14-hue exemption palette, and 12 unique disposition colors in `agency.js`. "Other" and "No records" must stay visibly different.

Delta colors on KPI cards: backlog or cost going up is red, down is green. Volume tiles (Requests Received, Requests Processed) use a neutral slate color (`.kpi-delta.neutral`, #4A6283) because more volume is neither good nor bad. Overview's `delta(cur, prior, mode)` takes `'neutral'` or `'badIfUp'`.

### Chart conventions (Overview, apply elsewhere when touched)
- One legend style for every chart: bottom, centered, solid circles, 11.5px semibold #555. On Overview this is the `LEGEND` constant, applied through `chartOpts(overrides, tooltipCallbacks)`.
- Line series use solid, filled points in the line color (`solidLine(label, data, color, extra)` on Overview). Setting `backgroundColor` to the line color is what makes legend dots solid instead of hollow grey.
- Dual-axis charts: say which axis in the legend label ("left axis", "right axis") and color each axis title and ticks to match its series.
- Tooltips format numbers (`fmtNum`, `fmtCurrency`); donut tooltips also show the percent share.
- Axis ticks on large counts use `fmtAxis` in overview.html, which drops trailing zeros ($750M, 1.5M, 200K). `Explorer.fmtCompact` always shows two decimals for millions, so do not use it for axes.
- Secondary links styled as buttons use `.ov-link-btn` (outlined navy, fills on hover), for example "See Full Exemption Explorer".

### Homepage effects
- `.data-explorer-feature`: plain navy gradient (a subtle data-inspired texture is a pending idea, see work queue).
- Staggered fade-in, and a glass sheen that runs once when the chart panel scrolls into view (`glass-sweep-active` on `.def-chart-panel`). A `prefers-reduced-motion` fallback disables it.

### Overview KPI flip cards
`.kpi-flip` > `.kpi-flip-inner` > front and back faces, 206px tall, `perspective` + `rotateY(180deg)` + `backface-visibility: hidden`. Flips on hover and on keyboard focus (`tabindex="0"`). Built by `flipCard(front, backTitle, back)` in overview.html. The grid uses `.kpi-grid-flip`: 4 across, 2 across under 1100px, 1 across under 768px.

| Tile | Back |
| --- | --- |
| Requests Received | 5-year line trend (white) |
| Requests Processed | 5-year line trend (white) |
| Backlog | 5-year line trend (soft red #FF9C94) |
| Total Program Cost | cost per processed request; processing vs litigation split bar (teal #0D9488, amber #F4A100); fees recovered |

The 5-year trend is built by `trendChart(rows, key, color, fmt)` as HTML plus an SVG line, not a canvas, so it sizes correctly inside the 3D-flipped card. It always shows the last five rows of `govtwide_trends.json`, so it rolls forward automatically each year.

### Overview Appeals panel
Three KPIs (`.kpi-grid-3`): Received, Processed, Backlog with a red/green delta vs prior year. Then the Appeal Decisions donut (Affirmed = denial red, Partially reversed = amber, Reversed = grant teal) and an Appeals Backlog line chart in purple (#6A4C93). The button links to `components.html` ("Browse Agencies & Components").

---

## 6. Scripts and regeneration

The explorer HTML pages and JSON files were originally produced by Python scripts that ran in a temporary sandbox and were lost. The repo is the source of truth.

Scripts that existed (roles, in the order they ran):
1. Data pipelines (pandas, CSV to JSON): `pipeline.py` (trends, exemptions), `pipeline_rankings.py` (scores), `pipeline_trends2.py`, `pipeline_agency_detail.py`, `pipeline_leaderboards.py`, `pipeline_awards.py`, `pipeline_components.py`.
2. Page generator: `build_pages.py` (emitted overview, trends, rankings, compare, exemptions).
3. Smaller generators: `gen_methodology.py`, `gen_components_browser.py`, `gen_agency.py`, `gen_powerbi.py`.

Going forward:
- Small edits (text, colors, a chart tweak): edit the HTML/CSS/JS files directly. Do not recreate the page generators; the hand-edited HTML is now the source of truth.
- Yearly data refresh: rebuild the pipelines from the new CSV and the existing JSON schemas (the files in `data/` document the exact shapes) and save them in `scripts/` so they survive.

---

## 7. Yearly update checklist

1. Get the new FOIA annual report data and update `foia_master_pbi_optimized.csv` (same 274-column layout).
2. Rebuild all seven JSON files in `data/` with the scripts in `scripts/`.
3. Update year references: "FY 2025" labels, default year selectors, and the "latest FY" text in overview, rankings, exemptions, components, and methodology.
4. Sanity-check headline numbers against FOIA.gov and phase.law (received, processed, backlog, total cost).
5. Spot-check profiles: VA, DOJ, DOD, Treasury, plus one small agency.
6. Check Overview, Trends and Rankings in a real browser at desktop and phone width.
7. Deploy (section 1) and hard refresh.

---

## 8. Chart and CSS rules learned the hard way

- Chart.js 4.5.1 from cdnjs. With `maintainAspectRatio:false`, every canvas MUST sit in a fixed-height wrapper div (`.chart-canvas-wrap`, with `.tall`, `.short` or `.mini`; sparklines use `.kpi-spark-wrap` and `.agency-kpi-spark`). Otherwise charts stretch without limit or crunch.
- Do not size canvases with `getBoundingClientRect` inside 3D-transformed (flipped) cards.
- Grid columns that hold text use `minmax(0, 1fr)`, not `1fr`, or long labels push the page wider than a phone screen.
- Anything used on more than one page belongs in `assets/explore.css`, not `agency.css`.
- `explore.js` must load in `<head>` before any inline page script, or you get `Explorer is not defined`.
- Disposition totals: always sum the categories (section 4).
- Tooltips should show full agency names; axis labels can use acronyms.

---

## 9. Security rules

- Pin every third-party script to an exact version. Add an `integrity` (SRI) hash plus `crossorigin="anonymous"` where the CDN publishes one. Never use `@latest`.
- Any text that comes from outside the repo (news headlines, feed titles, anything not in `data/`) must be inserted with `textContent` or `createElement`, never `innerHTML`. Only build links whose URL starts with `https://`.
- Links with `target="_blank"` carry `rel="noopener noreferrer"`.
- Load images and files from the repo with relative paths, not from raw.githubusercontent.com.
- The contact form posts to formsubmit.co. It has a hidden `_honey` spam trap and redirects to https://www.data-glass.com/. Keep both.
- YouTube embeds use `youtube-nocookie.com` with `referrerpolicy="strict-origin-when-cross-origin"` (do not use `no-referrer`; YouTube embeds fail without a referrer).
- Never commit secrets, tokens or private data. The repo is public, and so is every Power BI "publish to web" report.

---

## 10. Work queue (from the Nov 27, 2026 review)

Plan each item and get approval before coding (section 0).

### A. Security (remaining)
1. Chart.js `<script>`: add the cdnjs SRI hash for `Chart.js/4.5.1/chart.umd.min.js` with `crossorigin="anonymous"` and `referrerpolicy="no-referrer"`. Verify the hash by downloading the file and computing it (`openssl dgst -sha512 -binary chart.umd.min.js | openssl base64 -A`); a wrong hash breaks every chart. Apply on every page that loads Chart.js.
2. Pin and add SRI on any other CDN script on any page. Consider self-hosting the Lottie player in `assets/vendor/`.
3. Audit `site.js`, `assets/explore.js`, `assets/agency.js` and the inline scripts on every page for `innerHTML` with untrusted data, `eval`, and URL parameters (for example `agency.html?a=`) written into the page without escaping.
4. Content Security Policy via `<meta http-equiv="Content-Security-Policy">` on every page. Inventory everything each page loads first (cdnjs, unpkg, YouTube, Power BI, formsubmit.co, images). Move inline scripts into `.js` files so `script-src` does not need `'unsafe-inline'`. Test every page after adding it.
5. Contact form: Joel will supply a FormSubmit random-string alias to replace the plain email address in the form `action`.
6. Apply the section 9 link and image rules to every page, not just `index.html`.
7. Official seals (VA, Army, DOJ, NARA) on a commercial site: these agencies have usage rules meant to prevent implied endorsement. Discuss alternatives with Joel (text labels or neutral images); not a code change until he decides.

### B. Light visual refresh (homepage first)
- Add a real `<h1>` to the hero (the page currently has none).
- Favicon: `dataglass-icon-white.svg` is likely invisible on light browser tabs. Make it adaptive (navy by default, white under `prefers-color-scheme: dark` inside the SVG).
- Add `<meta name="description">`, Open Graph and Twitter card tags with a branded preview image (1200x630) so LinkedIn shares look right.
- Resource cards: three cards repeat the FOIA.gov logo, and image sizing uses hacks like `width: 175%`. Normalize icon sizing; consider small category tags (Official, Research, Community).
- Lottie icons: play once or on hover instead of looping forever; respect `prefers-reduced-motion`.
- Move inline `style=""` attributes into `site.css`.
- Rename image files with spaces in their names (update every reference).
- Mobile menu button: add `aria-expanded` and `aria-controls`.
- Footer: add nav links, LinkedIn and contact.
- Typography and spacing: review `site.css` and propose one consistent type scale; tighten hero spacing.
- Explorer section background: subtle data-inspired texture, same blue, simple.

### C. Logo
Joel wants small improvements to the Data Glass logo (`dataglass-logo-white.svg`, `dataglass-logo-navy.svg`, `dataglass-icon-white.svg`). Show two or three options side by side before changing anything:
- an optical tune-up (spacing, stroke weight, alignment of mark and wordmark, legibility at small sizes),
- a compact mark that works as the favicon and LinkedIn avatar,
- a matched set: navy, white and one-color versions.

### D. FOIA in the News (new homepage section)
Planned approach (confirm with Joel before building):
- A scheduled GitHub Action (daily) runs `scripts/fetch_news.py`, reads RSS/Atom feeds from a curated source list, keeps FOIA-relevant items, dedupes, and writes `data/news.json` (headline, source, date, URL only; no article text). It commits only when the file changes.
- The homepage shows the latest six items, rendered with `textContent` (section 9).
- Support a manual `data/news_pinned.json` for featured items and a block list for sources or URLs.
- Candidate sources (verify each feed works): Freedom of the Press Foundation FOIA Feed, DOJ Office of Information Policy, Reporters Committee for Freedom of the Press, FOIA Advisor, MuckRock.
- Use only Python standard library or a pinned dependency, and handle a failed feed without failing the whole run.

### E. FOIA Data Explorer
Joel will provide input later. Meanwhile, the known bugs below still apply.

---

## 11. Known issues

### Confirmed bugs
1. **Agency profile links break from several pages.** `data/agency_detail.json` is keyed by a short slug based on the abbreviation (`va`, `doj`, `dod`, `treasury`). Some pages build the link from the full agency name with `Explorer.slugify(fullName)` (for example `department-of-veterans-affairs`), which is not a key, so those links land on "No data found".
   - Still broken: `rankings.html` line ~164 (award winners) and ~188 (rankings table); `exemptions.html` line ~167.
   - Fixed: `overview.html` top volume list (uses `Explorer.loadSlugMap()`).
   - Fix: wrap the page loader in `Promise.all([..., Explorer.loadSlugMap()])` and link with `slugs[r.agency] || slugs[r.abbrev]`; render plain text when there is no slug (Office of Personnel Management has scores but no profile).
2. **Escaped em dashes remain in `assets/agency.js`** (about 12 uses of `\u2014`, lines 63, 75, 92, 109-111, 196, 209, 224, 254, 255, 272 and nearby). Replace with a hyphen or "n/a".

### Unverified or pending
- Overview page was reported "not loading correctly" once and could not be reproduced. Check it in a real browser.
- Overview FY2025 Storylines: Joel was revising these separately.
- Processing vs litigation colors disagree across pages (see section 5). Pick one scheme and apply it to `METRIC_COLORS`, the Overview donut and split bar, trends.html, and agency.js.
- Overview chart changes from Oct 2026 were never checked with real Chart.js. Confirm the donuts, legends and dual axes in a browser.
- Top nav thickness (48px): confirm it looks right.
- Numbers Joel flagged as possibly incorrect: verify against source reports.
- Rename ideas for the explorer section (not applied): The Glass House, Looking Glass, Sunlight Index, Full Disclosure, The Open Record, Clear Record, Through the Glass, Glass Ledger, The Transparency Lens, Data Unfiltered.

---

## 12. Quick recipes

- **Change a metric color:** edit `METRIC_COLORS` in `assets/explore.js`, then search the pages for hard-coded copies of that hex value.
- **Add a nav item:** edit the nav in every HTML file (and the tab bar if it is an explorer tab).
- **Add a resource card on the homepage:** edit the resources grid in `index.html`. Current order: NexGen, FOIA Project, Sunshine Week, Annual FOIA Reports, DOJ reports, FOIA.gov Wizard, FOIA Ball, FY26 Hiring Toolkit, FOIA Advisor, NARA OGIS.
- **Add a chart:** put the canvas in a `.chart-canvas-wrap` div, use `Explorer.baseChartOptions` and `METRIC_COLORS`, and give the card a one-line takeaway sentence.
- **Mobile check:** test every changed page at about 375px width. Tables scroll horizontally inside their card, not the page.

---

## 13. Change log

### Nov 27, 2026: homepage security pass (`index.html` only)
- Lottie player pinned to 2.0.12 (was `@latest`).
- Contact form: added hidden `_honey` spam trap; `_next` now redirects to https://www.data-glass.com/ (was the github.io address).
- All `target="_blank"` links now have `rel="noopener noreferrer"`.
- YouTube embed switched to `youtube-nocookie.com`, with `loading="lazy"` and `referrerpolicy="strict-origin-when-cross-origin"`.
- DOJ seal and FOIA Ball logo now load from the repo with relative paths instead of raw.githubusercontent.com.
- Added this `CLAUDE.md`.

### Oct 12, 2026: Overview page passes (hand edits)
Files: `overview.html`, `assets/explore.js`, `assets/explore.css`, `assets/agency.js` (one line).
- KPI flip-card backs reworked (section 5); Requests Received/Processed deltas neutral slate; backlog color #9B2226 site-wide.
- Overview line charts use solid points; one shared legend style.
- Cost Over Time colors and axes; whole-number axis labels via `fmtAxis`.
- Appeals panel: added Appeals Backlog KPI and trend chart; button goes to `components.html`.
- Top Agencies by Volume links open real profiles; new helpers `Explorer.fmtCompact`, `Explorer.loadSlugMap`.
- Removed a horizontal page scroll at phone width; added `?v=` cache-busting on overview.html assets; `.ov-link-btn` outlined button.
