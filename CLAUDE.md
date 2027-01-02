# Data Glass Website: Guide for Claude Code

This file is read automatically by Claude Code at the start of every session in this repo. It describes how www.data-glass.com is built, the rules to follow, what is broken, and what to work on next. Keep it up to date: when a change is made, add a line to the change log at the end.

Repo: `joelkarsevar/dataglass-website` (GitHub Pages, custom domain via `CNAME`). It is a static site: no framework, no build step on the server, no database. Everything the browser needs is plain HTML, CSS, JS and JSON files at the repo root. Where something could not be re-verified, it is marked VERIFY.

---

## 0. How to work with Joel (read first)

- **Just do it.** When Joel asks for something, make the changes without asking for approval first, then summarize what changed. Joel reviews every change in GitHub Desktop before pushing, so that is the checkpoint. Only stop and ask for: a big design direction with no obvious best answer, deleting content or features, anything that costs money or needs an account, or a request that is genuinely unclear. (Changed Dec 27, 2026 at Joel's request; previously every change needed approval.)
- **Visual options only for big redesigns.** For a large redesign (new logo, new page layout) a throwaway `preview_*.html` with two or three options is still useful. For tweaks, pick the best option and say what you chose. Never commit `preview_*.html` files.
- **Test before saying it is done.** Serve the site locally (`python -m http.server 8000` from the repo root, then open http://localhost:8000) and check the changed pages in a browser at desktop width and at about 375px phone width. Check the browser console for errors.
- **Do not commit or push unless asked.** Joel reviews and pushes.
- **Pull first.** The news workflow commits `data/news.json` and `data/foia_bills.json` to `main` most days. At the start of every session, check that the local copy is up to date (GitHub Desktop: Fetch origin, then Pull origin) before editing, or Joel's next push will be rejected.
- **Save every script in the repo.** Data pipelines and page generators go in `scripts/` (see section 6). The old ones were lost because they lived in a temporary sandbox.
- **Style rules:** no emojis anywhere, no em dashes anywhere (use commas, colons or hyphens), including inside JS strings and the escaped `\u2014` form.

---

## 1. Deploy

1. Commit the changes and push to `main`. GitHub Pages republishes in about a minute.
2. If the live site looks old or unstyled, hard refresh (Ctrl/Cmd+Shift+R) or test in an incognito window. Browsers cache CSS/JS/JSON aggressively.
3. Cache-busting: every page loads `assets/explore.js?v=2027-01-01b`, `agency.html` loads `assets/agency.js?v=2027-01-01b`, and each page loads its own `assets/pages/<page>.js` (overview.js `?v=2027-01-01a`, compare.js and exemptions.js `?v=2027-01-01b`, components.js `?v=2026-12-31a`, rankings.js `?v=2027-01-01a`, trends.js `?v=2026-12-31f`, the rest `?v=2026-11-27a`). Every page loads `site.css?v=2026-12-30a` and `site.js?v=2026-12-30a` (index.html also loads `assets/pages/news.js?v=2026-12-27a`, and its own `assets/pages/index.js?v=2026-12-29e`), and every explorer page loads `assets/explore.css?v=2027-01-01d`. When you change any of these files, bump the `?v=` value in every page that loads it, so visitors never pair new HTML with an old cached script (that mismatch left Overview stuck on "Loading..." on Oct 12, 2026). Other stylesheets do not have the tag yet; add it when touching them.

Rules:
- `index.html` must sit at the repo root, not in a subfolder. (This broke the site once: files ended up in an `index/` folder and the root showed the Jekyll README.)
- Never commit `preview_*.html`.
- Keep the existing images, logos, Lottie `.json` animations and `CNAME` in the root.

---

## 2. File map

```
/ (repo root)
  index.html              Homepage (hero, "The state of FOIA" findings, "Explore for yourself", Power BI callout, resources, NexGen, services, experience, about/contact)
  overview.html           Explorer: Overview (KPI flip cards, charts, storylines)
  trends.html             Explorer: Trends ("A decade of FOIA", FY2015 on, in three acts and five chapters, then the compare tool)
  rankings.html           Explorer: Rankings (every agency on one scale with a points breakdown, recognition, busiest agencies, movers dumbbell, table)
  compare.html            Explorer: Compare Agencies (pick up to 4, one compact table of reported figures with a second line per cell, the Data Glass score last, a chart of any measure over time; shareable ?a=slug,slug&y=year&m=metric)
  exemptions.html         Explorer: Exemptions (FOIA.gov explainer, "Important things to know" box with the DOJ Guide link, year selector, exemption list with a detail panel and agency treemap, share of citations with the selected exemption highlighted, heat map where readers add agencies or components)
  components.html         Explorer: Components (pick an agency and year: treemap of its components by requests received, list linking to each component's page)
  methodology.html        Scoring methodology (formerly components.html, renamed to avoid a clash)
  agency.html             Agency profile, driven by ?a=<slug>; a component page with ?a=<parent-slug>&c=<component-slug>
  powerbi-reports.html    Power BI capability demo (iframes moved here from the homepage)
  site.css / site.js      Homepage and shared top-nav styles and behavior
  CLAUDE.md               This file
  CNAME                   Custom domain (do not delete)
  .gitignore              Keeps preview_*.html and __pycache__ out of commits
  .claude/skills/         data-glass-design/SKILL.md: design and data-storytelling playbook for this site
  dataglass-favicon.svg   Browser-tab icon on every page: navy on light tabs, white on dark tabs (media query inside the SVG)
  og-image.png            1200x630 link-preview image for LinkedIn etc. (og:image in index.html). Generated, do not hand-edit
  assets/
    explore.css           Shared styles for ALL explorer pages
    explore.js            Shared `Explorer` global (loaders, formatters, colors, tab bar, search)
    agency.css            Styles used ONLY by agency.html
    agency.js             Agency profile logic
    pages/                One script per page (index.js, overview.js, trends.js, rankings.js, compare.js,
                          exemptions.js, components.js, methodology.js). Pages have NO inline <script>.
                          news.js: homepage "FOIA in the News" carousel.
    news/                 Self-hosted source logos for the news cards (ogis, fnn, fedscoop, muckrock, rcfp,
                          fpf, eff, epic). Downloaded once from each site; never hotlink.
    vendor/
      lottie-player-2.0.12.js   Self-hosted Lottie player (sha384-i8zT4p4C0XG4mPhfz0zuffZpppP8NjlttNsP6srEdEBatwZkcYUBoQtAW7sfKEp2)
  data/
    govtwide_trends.json  13 years of government-wide totals
    agency_scores.json    One row per agency-year with every score component (~1,479 rows)
    agency_detail.json    127 agencies keyed by slug, with per-year detail
    exemptions.json       Exemption labels, by year, by agency (latest FY, top 60)
    awards.json           Award winners per category per year (tie aware)
    leaderboards.json     Per-year ratio leaderboards
    components.json       Latest year only: 117 parent agencies and 312 components
    components/<slug>.json  Every component of one parent, FY2013 on, same year shape as agency_detail.json (34 files, 437 components, 4.9 MB). Built by scripts/build_component_detail.py
    news.json             "FOIA in the News" items. Generated daily by scripts/fetch_news.py; do not hand-edit
    news_pinned.json      Hand-edited: featured items and posts on X (format in fetch_news.py docstring)
    news_blocklist.json   Hand-edited: sources, URLs or title words to exclude
    foia_bills.json       Generated: FOIA bills tracked from Congress.gov (needs CONGRESS_API_KEY)
  .github/workflows/
    news.yml              Daily 11:17 UTC: runs fetch_news.py, commits data/news.json and foia_bills.json if changed
  scripts/                Data pipelines and generators, see section 6
    og-image.html         Design source for og-image.png
    make_og_image.py      Renders og-image.html to og-image.png at 2x, 2400x1260 (needs Playwright; uses installed Edge)
    build_logo.py         Builds dataglass-logo-white.svg and -navy.svg (needs fonttools, uharfbuzz and the Inter TTFs)
    build_component_detail.py  Builds data/components/ from the master CSV (Desktop/FOIA_Project/Raw_Data/foia_master_pbi_optimized.csv); --check compares parents with agency_detail.json
    crop_seals.py         Crops the hand-picked USIP, USPS and CSOSA seals into assets/seals/ (listed under "manual" in data/seals_overrides.json, which fetch_seals.py never replaces)
    fetch_seals.py        Downloads agency and component seals from Wikipedia into assets/seals/ and writes data/seals.json (checks title match, seal-like file name, and a public domain or CC license; slow on purpose, Wikimedia rate-limits). Fixes in data/seals_overrides.json
    fetch_news.py         Builds data/news.json from news feeds, Congress.gov bills and pinned items (standard library only)
```

Which stylesheet does a page use?
- `index.html`: `site.css`, `site.js`.
- Explorer pages (overview, trends, rankings, compare, exemptions, components, methodology): `site.css` (for the nav) plus `assets/explore.css`, and `assets/explore.js` loaded in `<head>`.
- `agency.html`: all of the above plus `assets/agency.css` and `assets/agency.js`.

Third-party scripts:
- Lottie player 2.0.12, self-hosted at `assets/vendor/lottie-player-2.0.12.js` (homepage only). There is no `<script>` tag for it: `site.js` injects it when the first `<lottie-player>` comes within 800px of the screen (it is about 380 KB). To upgrade, download the new exact version into `assets/vendor/` and update the path in `site.js`.
- index.html does not load Chart.js (since Dec 29, 2026): its five-year lines are inline SVG drawn by `index.js`. `explore.js` and `index.js` load with `defer`, in that order; keep both deferred.
- Images below the news section on index.html carry `loading="lazy" decoding="async"`; add the same to new below-the-fold images.
- Chart.js 4.5.1 from cdnjs on every page that draws charts (all except index and powerbi-reports), with `integrity="sha512-WoViKhKD4qI2WruSZqv9+kvM4WfFhUMQCLN4QlDTt5aU56fLQy2gYoxWIqlEnXqJy/+Ac5q/hk1oWfqnMDhwMA=="`, `crossorigin="anonymous"` and `referrerpolicy="no-referrer"`. If Chart.js is ever upgraded, the hash must change on all 8 pages or every chart breaks.

---

## 3. Navigation

- Top nav (`site.css`): logo, links, and a "FOIA Data" dropdown with two items only (Joel's choice, Dec 30, 2026): FOIA Data Explorer (overview.html) and Power BI Reports. The individual explorer views are reached from the explorer tab bar.
- Mobile menu: the button has `aria-expanded` / `aria-controls="site-nav-menu"`, kept in step by `setMenuOpen()` in site.js. On phones, tapping "FOIA Data" opens its dropdown and must not close the menu.
- On non-index pages, in-page anchors are written `index.html#anchor`, not `#anchor`.
- Explorer tab bar (sticky, under the nav): Overview, Trends, Rankings, Compare, Exemptions, Components. It also holds the agency search (datalist, Enter button, "/" keyboard shortcut). Wired up by `Explorer.initChrome()` in `explore.js`. Search navigates to `agency.html?a=<slug>`.
- The nav and tab bar are repeated in every HTML file. There is no include system. A nav change means editing every page.

Nav height is 56px (since Dec 29, 2026; was 48px) with a 40px logo (36px at laptop width), centered with even space above and below. These values must change together or the sticky tab bar will overlap or leave a gap:
1. `site.css` `.nav-container` height
2. `site.css` page `padding-top`
3. `site.css` mobile `.nav-menu` `top`
4. `assets/explore.css` sticky tab bar `.explorer-tabbar-wrap` `top: 56px`
5. `site.js` `navHeight = 56`

---

## 4. Data layer

Source: `foia_master_pbi_optimized.csv` (5,988 rows, 274 columns, FY2013 to FY2025, parent agencies and subunits). Updated by hand once a year. It is not a live feed. It is not in the repo: it lives at `C:\Users\joelk\OneDrive\Desktop\FOIA_Project\Raw_Data\` (with `foia_organizational_data.csv`).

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
| Appeals received | #B08BD6 (light purple; Trends appeals chart) |
| Total cost | #1B4332 (dark green) |
| Cost per request | #52B788 (lighter green; pairs with total cost on Overview) |
| Processing cost | #0D9488 (teal), everywhere via `METRIC_COLORS.processing_cost` (unified Dec 30, 2026) |
| Litigation cost | #F4A100 (amber), everywhere via `METRIC_COLORS.litigation_cost` |
| Grant | #2A9D8F |
| Partial | #F4A100 |
| Denial | #9B2226 |
| Closed / other | #94A3B8 |
| Simple track | #1E88E5 (sky blue, since Dec 30, 2026; was teal, which means full grant) |
| Complex track | #C2185B (raspberry; was amber, which means litigation cost) |

Other palettes: `CHART_COLORS` (8 distinct colors for multi-agency compare), a 14-hue exemption palette, and 12 unique disposition colors in `agency.js`. "Other" and "No records" must stay visibly different.

Delta colors on KPI cards: backlog or cost going up is red, down is green. Volume tiles (Requests Received, Requests Processed) use a neutral slate color (`.kpi-delta.neutral`, #4A6283) because more volume is neither good nor bad. Overview's `delta(cur, prior, mode)` takes `'neutral'` or `'badIfUp'`.

### Chart conventions (Overview, apply elsewhere when touched)
- Axis text is 12.5px, #4A5568 on every chart (`Chart.defaults` set in explore.js, and in `baseChartOptions`). Do not go back to 10-11px.
- Year axes use `Explorer.yearTick` with `maxRotation: 0`: "FY2025" when each year has room, "2025" when the chart is narrow; tooltips keep "FY2025".
- Trends uses HTML legends (`Explorer.legendHtml`, `.ex-legend`): a short line with a dot through it for line series, a square for bars. Overview still uses the Chart.js legend; switch it when Overview is next touched if Joel wants them to match.
- One legend style for every chart: bottom, centered, solid circles, 11.5px semibold #555. On Overview this is the `LEGEND` constant, applied through `chartOpts(overrides, tooltipCallbacks)`.
- Line series use solid, filled points in the line color (`solidLine(label, data, color, extra)` on Overview). Setting `backgroundColor` to the line color is what makes legend dots solid instead of hollow grey.
- Dual-axis charts: say which axis in the legend label ("left axis", "right axis") and color each axis title and ticks to match its series.
- Tooltips format numbers (`fmtNum`, `fmtCurrency`); donut tooltips also show the percent share.
- Axis ticks on large counts use `fmtAxis` in overview.html, which drops trailing zeros ($750M, 1.5M, 200K). `Explorer.fmtCompact` always shows two decimals for millions, so do not use it for axes.
- Secondary links styled as buttons use `.ov-link-btn` (outlined navy, fills on hover), for example "See Full Exemption Explorer".

### Grid texture (one pattern, everywhere)
- Every textured section uses the same 40px square grid with a fixed `background-size: 40px 40px`. Never use a grid image without a fixed size: the browser stretches it to each section's height and the squares come out different sizes (that was the original bug: hero ~44px, About ~106px).
- Navy sections with the grid (homepage hero, About, `.explorer-hero` on explorer pages): `::before` with 1px white lines at 7% opacity.
- Light sections with the grid (Resources `.links-section`, `.services`): the same grid in navy `#1B365D` at 6% opacity, as an extra background layer.
- Deliberately plain, as visual breaks between sections (Joel's choice): FOIA Data Explorer feature, NexGen, Experience. Do not add the grid back to these. On the homepage hero the grid fades out toward the dark Explorer feature below (CSS mask on `.hero.home-hero::before`).
- A dot-grid texture was tried on the Explorer feature and dropped because it clashed with the hero grid.
- `og-image.png` uses the same grid (60px squares, since LinkedIn shows it at about half size).

### Type scale
`site.css` uses 7 sizes in `rem`: 2rem (section titles, hero h1), 1.5rem, 1.25rem (card titles), 1.125rem (intro text), 1rem (body), 0.875rem (small text, lists, buttons), 0.75rem (labels). Hero h1 is 1.5rem on phones. Only icons and arrows stay in `em` (they scale with their text), plus the mobile "Menu" button. Use these steps for new text; do not add new sizes. Exceptions: 3.25rem (2.75rem on phones) for the big number in each homepage "state of FOIA" column (`.fs-big`), and 2.5rem for that section's title (`.fs-title`).

### Logo
- `dataglass-logo-white.svg` and `dataglass-logo-navy.svg` are generated by `scripts/build_logo.py`; do not hand-edit them. Joel's choice (Nov 2026): the original glass bars unchanged (transparency and all 15 grid lines are the point, they "resemble glass"), with the wordmark in Inter, "DATA" Bold and "GLASS" Light, converted to outlines so it renders the same on every device. Inter is SIL OFL 1.1, which allows this.
- Layout: bars in a 75x80 box; wordmark 18 units to the right; top of "DATA" capitals = top of the tallest bar, "GLASS" baseline = bottom of the bars. The viewBox is trimmed to the artwork (no built-in empty space), so CSS `height` is the visible size.
- Sizes in use: nav 40px (36px at laptop width), hero 104px (76px on phones), footer 68px, Experience card max-height 72px, og-image 140px.
- Logo `<img>` tags carry `?v=2026-11-27`; bump it whenever the logo files change.
- Not updated yet (no page uses them): `dataglass-icon-white.svg`, `dataglass-logo-navy-on-white.png`, `dataglass-logo-white-on-navy.png`, `data-glass-logo-400x150-icon.png` still show the old wordmark.

### Overview KPI flip cards
Front face (Dec 30, 2026): no top bar; sentence-case label, big number, delta, a short hint, and a faint five-year line along the bottom (`.kf-trend`, inline SVG from `frontTrend()` in overview.js, zero-based, in the metric color, 25% of the card height so it stays clear of the text). `.kpi-flip` > `.kpi-flip-inner` > front and back faces, 206px tall, `perspective` + `rotateY(180deg)` + `backface-visibility: hidden`. Flips on hover and on keyboard focus (`tabindex="0"`). Built by `flipCard(front, backTitle, back)` in overview.html. The grid uses `.kpi-grid-flip`: 4 across, 2 across under 1100px, 1 across under 768px.

| Tile | Back |
| --- | --- |
| Requests Received | 5-year line trend (white) |
| Requests Processed | 5-year line trend (white) |
| Backlog | 5-year line trend (soft red #FF9C94) |
| Total Program Cost | cost per processed request; processing vs litigation split bar (teal #0D9488, amber #F4A100); fees recovered |

The 5-year trend is built by `trendChart(rows, key, color, fmt)` as HTML plus an SVG line, not a canvas, so it sizes correctly inside the 3D-flipped card. It always shows the last five rows of `govtwide_trends.json`, so it rolls forward automatically each year.

### Overview Appeals panel
Three KPIs (`.kpi-grid-3`): Received, Processed, Backlog with a red/green delta vs prior year. Then the Appeal Decisions donut (Affirmed = denial red, Partially reversed = amber, Reversed = grant teal) and an Appeals Backlog line chart in purple (#6A4C93). The button "See agencies" links to the agency table on Rankings (`rankings.html#agencies`; rankings.js scrolls there again once the page has drawn).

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
- `explore.js` must load before the page's own `assets/pages/<page>.js`, or you get `Explorer is not defined`. Page scripts sit in the body right after the HTML they fill in, so they run in the same place the old inline scripts did.
- Disposition totals: always sum the categories (section 4).
- Tooltips should show full agency names; axis labels can use acronyms.

---

## 9. Security rules

- Pin every third-party script to an exact version. Add an `integrity` (SRI) hash plus `crossorigin="anonymous"` where the CDN publishes one. Never use `@latest`.
- Any text that comes from outside the repo (news headlines, feed titles, URL parameters, anything not in `data/`) must be inserted with `textContent` or `createElement`, never `innerHTML`. Only build links whose URL starts with `https://`.
- Data values (agency, component and exemption names, abbreviations, slugs) placed inside an HTML string go through `Explorer.esc()`. Slugs inside a link use `encodeURIComponent()`.
- Content Security Policy: every page has the same `<meta http-equiv="Content-Security-Policy">` tag right after the viewport meta. It allows scripts only from the site and cdnjs, frames only from youtube-nocookie.com and app.powerbi.com, and form posts only to the site and formsubmit.co. Consequences: no inline `<script>` blocks, no `onclick=` style attributes, no new CDN, image host, font host or embed without adding it to the policy on every page. Inline `style=""` is still allowed. A meta-tag policy cannot block other sites from framing the pages (clickjacking); GitHub Pages cannot send the header that would.
- Links with `target="_blank"` carry `rel="noopener noreferrer"`.
- Load images and files from the repo with relative paths, not from raw.githubusercontent.com.
- The contact form posts to formsubmit.co. It has a hidden `_honey` spam trap and redirects to https://www.data-glass.com/. Keep both.
- YouTube embeds use `youtube-nocookie.com` with `referrerpolicy="strict-origin-when-cross-origin"` (do not use `no-referrer`; YouTube embeds fail without a referrer).
- Never commit secrets, tokens or private data. The repo is public, and so is every Power BI "publish to web" report.

---

## 10. Work queue (from the Nov 27, 2026 review)

Work through items directly (section 0); ask only for big design calls.

### A. Security (remaining)
Items 1 to 4 and 6 were done on Nov 27, 2026 (see change log).
5. Contact form: Joel will supply a FormSubmit random-string alias to replace the plain email address in the form `action`. Note that `_captcha=false` turns off FormSubmit's own spam check, so `_honey` is the only filter.
7. Official seals: Joel decided (Jan 1, 2027) to show agency and component seals on profiles, only to identify the agency that reported the data, with a note under the page: shown only to identify the agency, Data Glass is independent and not affiliated with or endorsed by any agency. Keep that note wherever seals appear.

### B. Light visual refresh (homepage first)
Done Nov 27, 2026: favicon, link-preview tags and image, footer, consistent grid texture, hero `<h1>`, type scale, bigger nav logo (see change log).
Joel declined (do not propose again): new resource card style and category tags; changing the Lottie icons (keep them looping).
Not yet previewed:
- Move inline `style=""` attributes into `site.css`.
- Rename image files with spaces in their names (update every reference).

### C. Logo
Done Nov 27, 2026: new wordmark (section 5, "Logo"). Joel rejected redrawn, less transparent bars and fewer grid lines; keep the original bars.
Still open, propose before doing: a compact mark for a LinkedIn avatar; one-color (no transparency) versions for print; regenerating the unused PNG logo files with the new wordmark.

### D. FOIA in the News (built Nov 28, 2026)
How it works:
- Homepage carousel between the Power BI callout and Resources: 10 items, 4 visible on desktop (3 laptop, 2 tablet, 1 phone), max 3 per source, pinned first. Arrows sit left and right of the cards (`.news-stage` grid; on phones under 640px they float over the card edges); a full-width scroll bar under the cards (`#news-scrollbar`) can be dragged or clicked. Eased arrow glide, gentle scroll snapping, mouse drag with momentum, light edge fades (56px at 60% white, 36px on phones; Joel wants them subtle), small bounce at the ends, staggered entrance; all motion off under `prefers-reduced-motion`.
- Pinned items are featured for at most 30 days from their date (`MAX_PIN_DAYS` in fetch_news.py), even if `until` is later; after that they stay as ordinary stories (marked `hand_picked` in news.json) until the 120-day cutoff. Hides itself if data/news.json fails to load.
- Card design approved by Joel (v3): navy banner with glass grid and the source logo in a white badge, uniform white date pill, "Featured" / "Bill" / "Post on X" tag, source name, bold title, footer with publisher domain and Read. No per-source color stripes or dots (Joel found them clunky).
- Sources (scripts/fetch_news.py SOURCES): NARA OGIS blog, Federal News Network and FedScoop FOIA tags, National Security Archive (all items); MuckRock (broad FOIA keywords); RCFP, Freedom of the Press Foundation, EFF, EPIC (strict: FOIA terms in title or summary opening; EPIC "Outlet: headline" round-ups skipped). Items older than 120 days dropped.
- Tested and rejected sources: Google News (feed terms are for personal, non-commercial use; Joel chose to leave it out), FOIA Advisor and DOJ OIP (no feed), Open The Government, POGO, American Oversight (feed broken or empty), NFOIC, the FOIA Project (inactive), Nextgov, GovExec, GAO, Knight Institute (no FOIA items). Judicial Watch works but is politically aligned; left out pending Joel's call.
- Congress: FOIA bills from the official Congress.gov API (title matches FOIA / freedom of information / open government), tracked in data/foia_bills.json, shown while their latest action is recent. Needs the free api.data.gov key as GitHub secret `CONGRESS_API_KEY`; without it the step is skipped. Member press releases are not monitored automatically (no feeds on senate.gov member sites); pin them by hand.
- Posts on X: cannot be monitored automatically without X's paid API. Pin a specific post link (`x.com/<handle>/status/<id>`) in data/news_pinned.json and the script fills in text, author and date from X's public oEmbed service. A profile link does not work.
- Not built (Joel chose option 1 only): a watchlist scraper for key offices' news pages (Grassley, Cornyn, Senate Judiciary, House Oversight).
Setup Joel must do in GitHub: Settings > Actions > General > Workflow permissions > Read and write permissions; and add the `CONGRESS_API_KEY` secret.

### G. Panel style (later, Joel's note Dec 30, 2026)
The explorer pages put nearly everything in white boxes on a white or near-white page with a soft shadow (`.chart-panel`, `.panel`, flip-card fronts, headline list). It looks clean, but it is the common look of AI-built sites. Joel wants something more distinctive and personal. When picking it up, show two or three alternatives in a preview (for example open sections divided by rules, a tinted band per chapter, a glass/grid motif tied to the logo) before changing any page. Do it after the explorer pages are reworked, and consider it together with dark mode (F).

### F. Dark mode (later, Joel's call on Dec 29, 2026)
Joel likes the whole-site dark mode sample (`preview_dark.html`, `preview_dark_overview.html`, built on the homepage "state of FOIA" navy palette) and wants it on the homepage, but only after the current light version is final; he has adjustments to make first. When picking it up: the overview charts hard-code light colors (`#666` ticks, `#F5F5F5` grid, `#555` legend in overview.js and `Explorer.baseChartOptions`), so a real dark mode needs those moved into shared settings, plus brighter `METRIC_COLORS` on dark.

### E. FOIA Data Explorer
Working one page at a time (Joel, Dec 30, 2026). Overview done (chapters, see change log); FY2025 Headlines reworked Dec 30, 2026. Trends: Joel picked option A (three acts) from `preview_trends.html`; built Dec 30, 2026. Next from Joel: wording clean-up, style changes, and context on full grants for the "What people got" chapter (an HTML comment in trends.html marks where it goes). Rankings rebuilt Dec 31, 2026. TO DO (Joel): audit how the category points in agency_scores.json are derived; some values differ from Joel's Power BI report. Check each component (processing time, backlog, cost, appeals, fee, staff, quality) against the Power BI measures before the numbers are treated as final. Idea to keep: the "annual briefing" format (short report text written from the data, charts between paragraphs) as a newsletter or LinkedIn post, not a page.
Joel will provide input later. Meanwhile, the known bugs below still apply.

---

## 11. Known issues

### Confirmed bugs
None open. (The Compare page phone overflow was fixed Dec 30, 2026.)

Agency profile links: `data/agency_detail.json` is keyed by short slugs (`va`, `doj`). Never build a profile link with `Explorer.slugify(fullName)`; use `Explorer.loadSlugMap()` and `slugs[r.agency] || slugs[r.abbrev]`, and render plain text when there is no slug (Office of Personnel Management has scores but no profile). All existing links were fixed and checked on Nov 27, 2026.

### Known console noise (not bugs)
- powerbi-reports.html: "Permissions policy violation: unload is not allowed" (four times) comes from Microsoft's embedded Power BI code.
- index.html: "Permissions policy violation: compute-pressure is not allowed" comes from the embedded YouTube player once it loads (lazy, on scroll).

### Unverified or pending
- Overview page was reported "not loading correctly" once and could not be reproduced. Check it in a real browser.
- Overview FY2025 Storylines: Joel was revising these separately.
- Overview chart changes from Oct 2026 were never checked with real Chart.js. Confirm the donuts, legends and dual axes in a browser.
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

### Jan 1, 2027 (later): Exemptions, Compare and profile A2, second round of Joel's notes
- `Explorer.treemap` (shared with Components): a label goes inside a tile only if it fits (name, then abbreviation); tiles too small are named in a key under the treemap (`.ex-tm-key`). Items can have `onClick` (drawn as a button) and `opts.total` gives shares of a larger whole.
- Exemptions: the "N other agencies" tile opens the next agencies down the list, with "Back to the top agencies". The citation-share chart keeps every group's color and order; the selected exemption sits inside its own group, drawn with light stripes and a dark outline, and when its slice is under 2.5% a leader line names it with its share (e.g. Wells). "Important things to know" is open again (rules above and below, no tinted box): heading and the DOJ Guide drawn as a document (navy spine, folded corner) on the left, the three rules on the right, each marked with a small black redaction bar and its legal citation (5 U.S.C. 552(b) closing sentence; 552(a)(8)(A)).
- Compare: no "months of work to clear the backlog" (Joel: misleading, backlogged cases are mostly complex); the backlog line shows the change from the year before instead (doubled / N-fold past 100%). No bold "best" values. The chart picker is two levels: Demand (received, processed, backlog), Processing time (simple and complex medians, within 20 days), Outcomes (full, part, denied, no records), Financial (total, per request, processing, litigation, fees), Appeals (received, backlog, reversed), Data Glass score.
- Profile preview A2: the five figure cards are gone (the chart shows the same numbers); Speed has a toggle between closed within 20 days and median days; Appeals shows appeals received as bars (left axis) with the appeals backlog as a purple #6A4C93 line on a right axis (Joel asked for the second axis; legend says which axis); the lede gives the backlog change instead of months of work.
- Overview: the "N months of work to clear the backlog" figure under How Fast Requests Close is removed too (Joel agreed). Do not bring this measure back anywhere.
- Cache tags: explore.js `?v=2027-01-01b`, explore.css `?v=2027-01-01c`, compare.js and exemptions.js `?v=2027-01-01b`.

### Jan 1, 2027: seals, Overview link, Exemptions and Compare second pass, profile A2
- Seals: USIP cropped to its circular emblem, USPS to the blue eagle block, CSOSA from the high-resolution copy on the University of Maryland CCJS blog (white corners masked). `scripts/crop_seals.py` makes them; they sit under "manual" in `data/seals_overrides.json`, which `fetch_seals.py` now copies into the manifest and never looks up, replaces or deletes. The profile note names Wikimedia Commons only for seals that came from there.
- Overview: "Browse Agencies & Components" is now "See agencies", to the Rankings table (`#agencies`).
- Exemptions: intro uses FOIA.gov's wording (credited in the footnote); the three facts are their own tinted "Important things to know" box with the DOJ Guide as a navy link bar (replaces the outlined button). List rows lost their bars: a code badge in the family color (filled when selected) and the share. Detail figures: citations, share and rank, number of agencies citing it (the change vs FY2015 is gone). "Agencies citing it most" is a treemap in shades of the exemption's color (`Explorer.inkFor` is now exported). The mix chart has no heading or text now; it sits under the explorer as "Share of all citations by year" and highlights the selected exemption (full color, the rest of its group lighter, other groups pale). Heat map turned: exemptions down the side, up to 6 agencies or components across, starting with the year's top 5; add with a search box (agencies and every component in components.json, whole-word matches first), remove with the x, "Reset to the top 5".
- Compare: "What stands out" and the bars under values are gone. Twelve rows instead of 21: each cell has a main figure and a second line (received and processed, backlog and months of work, simple and complex medians, within 20 days, released full and part, denied and no records, total cost and per request, litigation and fees, appeals and per 100, reversed and pending). "Data Glass score" (with rank) is the last group. The two score charts are replaced by one chart over time with a measure picker (requests, backlog, median days, within 20 days, released, cost per request, appeals, score); `&m=` keeps it in the URL. "Highest scores" preset replaced by "Most appeals". Footnote says the score is the site's own summary, not an official rating.
- `preview_agency.html` (not committed): new option A2, a one-page report (tabs for the five trend charts, outcomes and exemptions side by side, components and score breakdown as sections that open). Default view; A and B kept for comparison.
- Cache tags: explore.js `?v=2027-01-01a`, explore.css `?v=2027-01-01b`, agency.js `?v=2027-01-01b`, compare.js, exemptions.js, rankings.js `?v=2027-01-01a`.

### Jan 1, 2027: agency seals, profile mockup
- Seals: 190 so far (98 of 127 parent agencies, 92 components; 1.5 MB). Looked up in batches of 50 titles (one-at-a-time lookups hit Wikimedia's rate limit), search only as a fallback for parents; the words "United States" count in the name match (otherwise "European Institute of Peace" matched USIP); the national Great Seal is never used. Overrides in use: NASA centers, USDA FNS and FSIS, DOJ CRS and FEMA blocked (they fall back to the parent); titles given for CSOSA, USIP, USPS, NASA, FRB and others. Parents without a seal show initials. `preview_seals.html` (not committed) is a contact sheet for review. Images are shrunk to 160px and 256 colors (needs Pillow).
- `scripts/fetch_seals.py` saves 160px PNGs in `assets/seals/` (`<slug>.png`, components `<slug>--<component>.png`) and `data/seals.json` (file, Wikipedia title, image, source page, license). agency.js shows the seal in place of the initials badge (a component without its own seal shows its parent's) and adds the identification note to the source line under the page (`#agency-source`). Only paths matching `assets/seals/<name>.png` are used.
- `preview_agency.html` (not committed): A report in chapters, B dossier with a summary rail; real data, with examples for DOJ, VA, DHS, EPA, CSOSA, FBI and CBP. Waiting on Joel's pick. Used the dataviz skill's rules (one axis per chart, fixed metric colors, thin marks, selective labels).
- Cache tags: explore.css `?v=2027-01-01a`, agency.js `?v=2027-01-01a`.

### Dec 31, 2026: Components page and component profiles
- Joel picked option A (inside one agency) from `preview_components.html`, with changes: the share strip became a treemap with names inside the blocks, the lede is one short line, the three callouts are gone, and the table is simplified to component, requests received, backlog, simple median.
- Shared code in explore.js: `Explorer.loadComponents(slug)` (only fetches slugs that exist in agency_detail.json), `Explorer.treemap(el, items)` (squarified layout drawn as HTML tiles, redraws on resize; components under 1.2% of requests are grouped into one grey "N smaller components" block), `Explorer.componentBlock(root, data, year)`. Styles: "Components: inside one agency" block in explore.css (`.ex-treemap`, `.ex-tile`, `.ex-cb-*`).
- components.html: agency and year selectors (agencies with 2+ components, busiest first; `?a=dhs&y=2025`). The old flat table and note banner are gone.
- Component pages: `agency.html?a=doj&c=fbi` uses the same profile code with the component's own FY2013 on data; subtitle "Component of the Department of Justice" links back; the Components tab becomes "Other components" with links. On parent profiles the Components tab now shows the treemap block instead of name chips.
- New data: `data/components/<parent>.json` from `scripts/build_component_detail.py`. Components are matched across years by abbreviation within the parent. `--check` rebuilt the parents and matched agency_detail.json on every agency-year except EXIM FY2015 (received 169 vs 100; looks like a duplicate row in the CSV).
- Cache tags: explore.js `?v=2026-12-31e`, explore.css `?v=2026-12-31k`, agency.js `?v=2026-12-31b`, components.js `?v=2026-12-31a`.
- Pending Joel's call: agency seals on profiles (work queue A7, endorsement rules); agency profile redesign (ideas given Dec 31).

### Dec 31, 2026: Compare and Exemptions rebuilt, Components ideas
- Compare: hero subtitle removed. Search box with suggestions (name or abbreviation, arrow keys, Enter, Escape), up to 4 agencies, presets worked out from the data (Most requests, Highest scores, Largest backlogs, Similar in size to the first agency), year selector. "What stands out": up to 6 sentences written from the data (score spread, volume ratio, months to clear backlog, simple-request speed, cost per request, share released, biggest move, awards with trophies). Table grouped into Score, Volume, Speed, Outcomes, Cost, Appeals; each cell has a bar, bold marks the best value only where lower or higher is clearly better. Agency columns link to profiles and have a remove button. Radar replaced by grouped bars of the share of points in each of the 7 categories, plus total score over time. The URL keeps the choice (`?a=doj,va&y=2025`; old `?a=Full Name` links still work); "Copy link" button. Staff figures left out (unverified). A 0-day median is shown as "-".
- Exemptions: hero subtitle removed, title "Exemptions". Explainer of how withholding works (nine exemptions in 5 U.S.C. 552(b), segregability, the 2016 foreseeable harm standard, citations vs requests). Year selector (FY2015 on) drives everything; agency counts come from agency_detail.json so every year works (they match by_year within 0.1%). Lede written from the data. The nine exemptions (7 split into A to F) as a selectable list with bars; the detail panel has a plain description, typical uses, a legal note where one matters (Milner 2011, OPEN FOIA Act 2009, Argus Leader 2019, 25-year limit on deliberative process, 7(C) vs 6 standard), figures, citations by year and the top agencies. "How the mix has changed": 100% stacked bars by family (privacy, law enforcement, other statutes, deliberations, business, other). Heat map of the top 15 agencies by exemption, share or count. Footnote links the DOJ Guide to the FOIA. The note banner is gone.
- Data note: `grant_rate` in components.json (and leaderboards.json) is full plus partial releases, not full grants only (DOJ FY2025: 47.4% = 39.3% full + 8.2% partial). The live Components table labels it "Grant Rate".
- `preview_components.html` (not committed): A inside one agency (share strip, callouts, sortable component table; could also replace the component name list on agency profiles), B every component on one scatter plus fact finder lists, C directory with expandable parent rows. Waiting on Joel's pick. components.json has the latest year only.
- Cache tags: explore.css `?v=2026-12-31j`, compare.js `?v=2026-12-31b`, exemptions.js `?v=2026-12-31a`.

### Dec 31, 2026: Rankings second pass (trophies, size key, movers)
- Award winners get a small gold trophy (`Explorer.trophy()`, `Explorer.awardsFor()`, `.ex-trophy`) after their name in the Rankings breakdown panel, top 5 lists and table, and a line of awards under the name on the agency profile (up to 6, then "and N more").
- Dot chart: key under the chart explains dot size (area grows with requests received: 1,000 / 100,000 / 1 million).
- Biggest movers is a dumbbell chart: hollow grey dot for last year's score, colored dot for this year's (teal gained, red lost), joined by a bar.
- Removed: "Who leads on one measure" (and the leaderboards fetch on Rankings), and the hero sentence under "Agency Rankings".
- Cache tags: explore.js `?v=2026-12-31d`, explore.css `?v=2026-12-31g`, rankings.js `?v=2026-12-31d`, agency.js `?v=2026-12-31a`.

### Dec 31, 2026: Rankings rebuilt around "every agency on one scale"
- Joel picked from `preview_rankings.html` (not committed): the dot chart from option B leads, with pieces of option A. Order: intro with the year selector (drives the whole page); dot chart of every scored agency by score, one row per size group, dot size by requests received, with a breakdown panel (7 categories, points against the maximum, rank, change from last year; pick a dot or use the list); recognition (Top performer, Most improved, Backlog buster, Fastest processor from awards.json; ties over 3 shown as "N agencies tied"); top 5 per size group; "The busiest agencies score below the median" (10,000+ requests); biggest movers since last year; "Who leads on one measure" (replaces the six leaderboard cards; 150-request floor; a median of 0 days is treated as missing); the sortable table with a size filter; a plain footnote with the Scoring Methodology button (replaces the note banner and the size-category pop-up).
- Methodology review is still Joel's to do. Facts checked Dec 31: the component fields add up to total_score on all 1,479 rows; there are always four size groups (plus "No Activity"/"No Data"), but FY2013 to FY2024 use Very Small 1-99 / Small 100-1K / Medium 1K-10K / Large 10K+, and FY2025 alone uses Micro 1-50 / Small 51-500 / Medium 501-2.5K / Large 2.5K+. FEC and USAID show 0-day simple medians (likely blanks). Fastest Processor is a 6 to 11-way tie most years.
- Styles: "Rankings" block at the end of explore.css (`.rk-*`). rankings.js `?v=2026-12-31c`, explore.css `?v=2026-12-31f`.

### Dec 31, 2026: Trends wording, timelines, bar hover
- Rule for Trends text (Joel): every "rose" or "fell" names its years, and recent changes (past year or two) are stated plainly next to the decade view. Changes past +100% are said as "doubled", "more than doubled" or "N-fold", never "117%" (`moved()` in trends.js).
- Lede: "then doubled between FY2021 and FY2025". Speed adds the past year ("In the past year both slipped: simple from 74% to 71%, complex from 27% to 23%"). Records released adds "most recently from 49.7% in FY2024". Cost headline "Total cost fell in FY2025, the first drop since FY2021".
- Appeals rewritten: "Appeals held steady at about 15,000 a year from FY2015 to FY2023. Then they rose 39% in FY2024 and another 59% in FY2025, reaching 32,059, more than double the FY2023 level. Backlogged appeals rose 16% in FY2024, then more than doubled in FY2025, from 5,377 to 11,652."
- Bar hover: dark bars lighten and light bars darken by the same visible step (`hover()` in trends.js), so received and processed react alike.
- trends.js `?v=2026-12-31f`.

### Dec 31, 2026: Trends act text, touch tooltips
- Act text (Joel's wording): "Requests rose 20% in four years, while agencies mostly kept pace with demand." / "Requests fell 8% in FY2020, while the backlog grew by more than 30,000 requests (27%) by FY2021." / "Demand grew from 838,164 requests to 1,707,197, more than doubling in four years." All computed from the data.
- Touch screens: chart tooltips used to stay open after a tap. explore.js now closes them when you tap outside the chart, and 3 seconds after a tap. Applies to every Chart.js chart on the site.
- Cache tags: explore.js `?v=2026-12-31c`, trends.js `?v=2026-12-31e`.

### Dec 31, 2026: Trends fourth pass
- Speed chart back to the share closed within 20 days only: the median-days second axis looked too busy (Joel). Do not retry it on this chart.
- Main chart is grouped bars (received, processed), as on Overview, with the act bands behind them: the two lines overlapped almost everywhere.
- Backlog headline "over three times what it was a decade ago"; paragraph leads with "Since the pandemic, the backlog has more than doubled" (bold), then the year-by-year story.
- Cache tags: explore.css `?v=2026-12-31d`, trends.js `?v=2026-12-31d`. Header line "performed and changed over the past decade"; chart subtitles removed (titles 1.25rem, larger legends); "Requests closed within 20 working days". Waiting on Joel's read-through.

### Dec 31, 2026: Trends third pass
- Lede: "FY2025 brought over 1.7 million requests, the most of any year on record" (no second "double").
- Legends sit above the charts, so the act text sits right under the main chart; act titles (15px in the bands), years and text are larger.
- Backlog: chart subtitle removed; the paragraph tells the surge years one by one from the data (rise, fall or "about steady", with runs of the same kind grouped).
- Speed chart experiment: share closed within 20 days (solid, left axis) plus median days to close (dashed, right axis) for simple and complex; `legendHtml` gained a dashed item type.
- Data note from Joel: the DOJ annual report data goes back to about FY2008; this site only extracted FY2013 on. "On record" and "in N years of data" claims are checked against FY2013 on only.
- Cache tags: explore.js and explore.css `?v=2026-12-31b`, trends.js `?v=2026-12-31c`.

### Dec 31, 2026: Trends second pass (Joel's notes)
- Trends starts at FY2015, a round decade ("A decade of FOIA"); FY2013 looked arbitrary as a benchmark. The filter is `START = 2015` in trends.js; the compare tool still shows every year. Other pages still compare with FY2013 or "13 years of data" (homepage, Overview headlines); not changed.
- Act titles are drawn inside their shaded bands on the main chart, and the act text under the chart lines up with each band (recomputed on resize; stacked with a colored edge under 900px).
- Chapter labels ("What piled up", "How fast", ...) removed; the headings carry the idea.
- Speed: "More than twice the requests, about the same speed" when simple and complex shares barely moved while volume doubled.
- Appeals: "A second year in a row of sharp increases in appeals and backlogged appeals" when appeals rose 20%+ in each of the last two years; text gives both increases and the backlogged appeals increases.
- Cost: leads with "Total cost fell for the first time since FY2021" (found from the data) and notes that the lower cost per request mostly reflects higher volume. The cost then/now number pair was removed.
- Bigger axis text and short year labels on every chart (Overview, Trends, Compare and the shared defaults); line-with-dot HTML legends on Trends.
- Cache tags: explore.js, explore.css, overview.js, trends.js, compare.js `?v=2026-12-31a`.

### Dec 30, 2026: Trends in three acts
- Joel picked option A from `preview_trends.html` (not committed; B "then and now" small multiples and C "pick a question" were not chosen). The six-chart grid is replaced by: "Thirteen years of FOIA" intro; a received vs processed chart with one shaded band per act (slow climb FY2013 to FY2019, pandemic dip FY2020 to FY2021, surge FY2022 to latest) and a short text per act; then five chapters, each with a headline, a paragraph, an FY2013 vs latest number pair and one chart: backlog, speed (simple vs complex), share that released records, appeals (received and backlog on one scale, no dual axis), cost (stacked).
- All text is written from govtwide_trends.json by assets/pages/trends.js; only the act boundaries (FY2020, FY2022) are fixed. Headlines fall back to neutral wording if the data no longer supports them (e.g. no record, no jump).
- Compare Agencies Over Time is unchanged.
- METRIC_COLORS: simple #1E88E5, complex #C2185B, new appeals_received #B08BD6. Styles: "Trends: three acts" block at the end of explore.css (`.tr-*`).
- Cache tags: explore.js `?v=2026-12-30b` (9 pages), explore.css `?v=2026-12-30i` (8 pages), trends.js `?v=2026-12-30b`.
- Tested in headless Edge at 1366px and 375px.

### Dec 30, 2026: Overview cards and FY2025 Headlines
- Flip cards no longer show one side through the other: each face is hidden outright at the midpoint of the flip (`visibility` with a 0.32s delay), on top of `backface-visibility`. explore.css `?v=2026-12-30h`.
- Flip cards: the blue gradient bar on the front is gone. Fronts now carry a faint, to-scale five-year line along the bottom in each metric's color, sentence-case labels ("Requests received, FY2025", "Year-end backlog", "Total FOIA cost") and a short hint. The flip and the backs are unchanged.
- "FY2025 Storylines" is now "FY2025 Headlines": a two-column list (one column under 800px), each item a bold headline plus one sentence, no icons. overview.js scores candidate headlines from the data and shows the top six, so they update with each year's data: appeals surge, less (or more) released with record or run length, cheaper (or costlier) per request, backlog outpacing demand (or shrinking), simple vs complex speed, a new most-cited exemption (plain names, e.g. "personal privacy (Ex 6)"), with record demand and litigation cost as fallbacks. Long-standing facts (e.g. DHS receiving most requests) are no longer headlines (Joel's note: headlines should be news).
- Checked: "seventh drop in a row" is correct (share getting records fell every year from 65.7% in FY2018 to 47.3% in FY2025).
- Cache tags: overview.js `?v=2026-12-30f`, explore.css `?v=2026-12-30h`.

### Dec 30, 2026: Overview as chapters
- Joel picked option 1A from `preview_overview.html` (not committed). Below the summary cards and Storylines, the page now follows the life of a request in five chapters: Demand, Keeping up, Outcomes, Appeals, Cost. Each has "Chapter N of 5", a plain question as the heading and a one-line answer written from the data by overview.js (records, change vs prior year, "double FY2021", 1 in N requests appealed, share reversed, lowest cost per request).
- Sticky chapter list on the left (`.ov-rail`, a div with role="navigation": a `<nav>` tag would pick up the site nav styles), highlights the chapter on screen; hidden under 1100px.
- New "How Fast Requests Close" panel in Keeping up: share of simple and complex requests closed within 20 days, median and average days (fields `simple_/complex_pct_under_20`, `_median_days`, `_average_days`).
- Outcomes: disposition bar full width, then closure reasons and Exemptions Snapshot side by side.
- Appeals: the three boxed figures became open figures (`.ov-figs`); decisions donut and appeals backlog side by side; the "Browse Agencies & Components" button uses `.ov-link-btn` (it had lost its styling and covered the blurb).
- Cost: donut with the total in its centre, a key table beside it (processing, litigation, total), cost per request and fees collected under the key, cost-over-time chart on the right (wraps below under 1250px). The four cost cards are gone. Fees collected has an "i" note (hover, focus or tap): fees go to the U.S. Treasury's General Fund, not the agency or FOIA office.
- Second pass (Joel's notes): chapter 2 is "Can agencies keep up?", chapter 4 "What happens when requesters appeal?" with full-sentence answers; "reversed" share is of appeals that reached a decision (affirmed + partly reversed + reversed), not of all appeals received, so the text says "of the N appeals that reached a decision". Backlog chart subtitle defines the backlog (year-end snapshot of requests past the 20-working-day deadline, 30 with unusual circumstances). Exemptions panel has a short introduction and the total citations. Speed panel adds "N months of work to clear the backlog at this year's pace". Appeals donut legend on the right with counts; donut 2/5 width, backlog chart 3/5.
- Paired panels share a height and the chart grows to fill it (canvas absolutely positioned, `max-height` lifted) so there is no empty space under blurbs.
- The source note is now a plain footnote at the end (`.ov-end`, `.ov-source`) with the "Browse Agencies & Components" button beside it; it is no longer inside Appeals. Other pages still use the old `.note-banner`; restyle them when each page is reworked.
- Styles in explore.css ("Overview chapters" block). Cache tags: overview.js `?v=2026-12-30d`, explore.css `?v=2026-12-30d` on all explorer pages.

### Dec 30, 2026: nav dropdown, softer section edges, small fixes
- "FOIA Data" dropdown cut to two items, FOIA Data Explorer and Power BI Reports, on all 10 pages; tighter padding (8px menu, 12px 16px items, rounded hover); also opens on keyboard focus.
- Homepage: gray sections fade in from the white ones (Resources fades in and out, Services fades in, Experience continues from Services, the Power BI callout fades into the news section). All vertical gradients now, replacing the 135deg ones that left hard seams.
- Phone menu: `aria-expanded` and `aria-controls` on the button; fixed a bug where tapping "FOIA Data" on a phone closed the whole menu.
- Compare page: agency picker wraps; on phones the search, list and button each take a full row (page now 372px wide at 375px).
- Processing vs litigation cost: teal #0D9488 and amber #F4A100 on every page (explore.js METRIC_COLORS, overview.js, trends.js, agency.js).
- DOJ seals fill their box like the other seals.
- Cache tags: site.css and site.js `?v=2026-12-30a`; explore.js, explore.css, agency.js, overview.js, trends.js `?v=2026-12-30a`.
- Tested in headless Edge: desktop dropdown, phone menu and dropdown, Compare at 375px, full homepage, Overview and Trends cost charts.

### Dec 29, 2026: homepage leads with the FOIA Data Explorer
- Replaced the homepage hero and the old Explorer feature (`.def-*` styles, Chart.js line chart, three stat tiles). New order: a shorter hero (logo plus the h1 "Federal FOIA data, made clear") whose grid fades into a deep-navy "The state of FOIA, FY2025" section, then a darker "Explore for yourself" band. Joel picked this layout from several previews (cards, scroll story, chapters, ledger, spotlight were shown and not chosen; he does not want card-style boxes here).
- "The state of FOIA": three open columns divided by thin lines (no cards): requests received, requests past the legal deadline (backlog), total FOIA cost. Each has a big number, a context sentence and a five-year line. Year buttons (last five fiscal years) switch every number, sentence and chart. The change vs the prior year is labelled on the chart, always above the line (never in a bubble). Numbers count up and lines draw in once when the section comes into view; off under reduced motion.
- Context sentences (Joel's preference: perspective, not a repeat of the YoY number) are generated in `assets/pages/index.js` from `data/govtwide_trends.json`: each year gets the most telling comparison rather than a fixed lookback: a record gets "double the volume of FY2021" (most recent year it has at least doubled), else "N% above the previous high in FYxx", else growth since FY2013; non-records get "second-highest on record since FY2013" or "the most since FYxx". Backlog records read "The highest year-end backlog on record since FY2013, more than double FY2021." Cost keeps "$405 per processed request, the lowest in 13 years of data". They roll forward automatically when a fiscal year is added.
- Total cost replaced a FOIA staff finding at Joel's request (he will verify the `staff` field later). Colors on dark: requests #8FB8EA, backlog #FF9C94, cost #7FD3A8.
- "Explore for yourself": larger white "Open the FOIA Data Explorer" button, agency search ("Or go straight to one agency", short slugs, message for unknown names), and a text list of the six views with Joel's wording (no illustrations).
- Chart.js removed from index.html.
- Top nav 48px to 56px so the logo has room above and below (section 3 lists every value that moved).
- Title "The state of FOIA FY2025" echoes the logo wordmark: lead in bold, year in light weight with a frosted-glass gradient that glides in when the year changes (2.5rem, 2rem on phones; the year drops to its own line on phones).
- The five-year lines are to scale: the vertical axis starts at zero (it used to zoom to the five-year range, which exaggerated changes, most visibly on cost).
- Nav container is full width (was a centered 1400px box), so the logo sits at the left edge on wide screens too; 24px side padding.
- Footnote under the columns is fixed text: "Fiscal years run from October 1 to September 30. Source: United States Department of Justice, Annual FOIA Reports."
- Homepage agency search uses a custom dark suggestion list (`.fx-suggest`, ARIA combobox with arrow keys, Enter, Escape) instead of a `<datalist>`, which browsers always draw white. Matches names and abbreviations, names starting with the text first, 8 at most.
- Previews made, not committed: `preview_title.html` (title options A, B, C), `preview_dark.html` and `preview_dark_overview.html` (whole-site dark mode sample).
- Resources: the three FOIA.gov seals now fill their 95px box like the other logos. `FOIA Logo.png` is 1200x800 with the 600x600 seal in the middle, so it is shown at 200% width (`.link-icon-seal`) and the blank margin is clipped; the old inline `width: 175%` left the seal about 83px. The two DOJ seals (Annual and Chief FOIA Officer Reports, FY26 Hiring Toolkit) went from 90% to the full box (inline style removed), so all seals match.
- Cache tags: site.css `?v=2026-12-29f` and site.js `?v=2026-12-29a` on all 10 pages; explore.css `?v=2026-12-29a` on the 8 explorer-style pages; index.js `?v=2026-12-29e`.
- Tested in headless Edge at 1366px and 375px, every year FY2021 to FY2025 checked for numbers, sentences and label placement; 127 agency names load in the search; news carousel unaffected.

### Dec 28, 2026: news fade, skills, Explorer homepage preview
- FOIA in the News edge fades lighter and narrower (56px at 60% white, 36px on phones). site.css `?v=2026-12-28a` on all 10 pages.
- The three FOIA.gov logos in Resources load eagerly again (no `loading="lazy"`) after Joel saw them look small; not reproduced locally.
- Added `.gitignore` (preview_*.html, __pycache__) and the project skill `.claude/skills/data-glass-design/SKILL.md` (design and data-storytelling playbook; read it before design, chart or copy work). Joel installed the frontend-design and design plugins.
- `preview_explorer.html` (not committed): homepage layout options; Joel picked option C (built Dec 29).

### Dec 27, 2026: news carousel, logo, speed
- Working rule changed (section 0): make requested changes without asking first; Joel reviews in GitHub Desktop.
- FOIA in the News: softer, wider edge fades; arrows moved from the toolbar to the sides of the cards; new draggable/clickable scroll bar under the cards (replaces the small toolbar progress line). Files: index.html, site.css, assets/pages/news.js.
- fetch_news.py: pins expire 30 days after their date; expired pins stay as ordinary stories. Tested with the current Grassley pin (featured through Dec 25). The live news.json updates on the next daily run.
- Nav logo 34px to 40px (36px at laptop width).
- Speed: Lottie player loads on demand from site.js instead of blocking in `<head>`; Chart.js, explore.js and index.js deferred; VA seal, Army seal, American University and Sunshine Week PNGs resized to 256px (about 1.3 MB down to 0.25 MB); below-the-fold homepage images lazy-load.
- Cache tags: site.css and site.js `?v=2026-12-27a` on all 10 pages; news.js `?v=2026-12-27a`.
- Tested with headless Edge at 1366px, 768px and 375px: chart and stats load with the deferred scripts, cards and arrows lay out correctly, no horizontal page scroll.

### Nov 28, 2026: FOIA in the News (work queue D)
- New homepage section `#news` (index.html), styles in site.css ("FOIA in the News" block), script `assets/pages/news.js`. Content inserted with createElement/textContent only; https links only; logos only from assets/news/.
- `scripts/fetch_news.py` (standard library), `.github/workflows/news.yml` (daily, actions/checkout pinned to the v4.2.2 commit SHA), `data/news.json`, `data/news_pinned.json` (Grassley FOIA Clarification Act release, featured through Dec 31, 2026), `data/news_blocklist.json`, source logos in `assets/news/`.
- Security policy unchanged: everything loads from the site itself.
- Tested at 1366, 1100 and 375px: 10 cards, all logos load, no overflow, no policy violations.
- Fix (same day): the first run timed out at 10 minutes because the all-Congress bill list includes old bills with data corrections. Now scans only the current Congress (`/v3/bill/{congress}`, about 20,000 bills), at most 4 minutes per run, saving its place in `foia_bills.json` ("resume") so a big scan finishes over several daily runs; job timeout 15 minutes. First successful run Nov 28: 4 min, scanned 13,750 of 20,228. Removed the extra Pages build request (Pages republishes on its own after the bot's push; the request only produced a cancelled duplicate).

### Nov 27, 2026: logo update (work queue C)
- New `dataglass-logo-white.svg` and `dataglass-logo-navy.svg` from `scripts/build_logo.py`: original glass bars, wordmark in Inter Bold/Light as outlines, larger and aligned to the bars, viewBox trimmed to the artwork.
- Removed the four negative-margin workarounds (nav, hero, footer, og-image); set plain heights instead. Experience card logo `max-height` 125px to 72px.
- `og-image.png` regenerated with the new logo, now rendered at 2x (2400x1260) so it is sharp on LinkedIn; `og:image:width/height` updated.
- Cache-busting: `site.css?v=2026-11-27e`; logo images `?v=2026-11-27`.

### Nov 27, 2026: light refresh, part 2 (work queue B)
- One 40px grid texture on every textured section (section 5, "Grid texture"); replaces the stretched grids and the Explorer dot grid. Grid on hero, Resources, Services and About; FOIA Data Explorer, NexGen and Experience left plain as section breaks. `scripts/og-image.html` and `og-image.png` switched to the grid too.
- Homepage hero: "Federal FOIA Data Solutions" is now the page's `<h1>` (was `<h2>`; the page had no h1). Logo 220px to 170px, tighter padding; inline styles moved to `.hero-logo`.
- Type scale applied to 52 font sizes in `site.css` (section 5, "Type scale"); gray secondary text on section intros, resource cards and service lists darkened from #666 to #4A5568.
- Nav logo: visible logo about 30px tall (was about 17px). The inline `style=""` on the nav logo in all 10 pages moved to `.nav-logo img`.
- Phone fixes (both were on the live site before): the FOIA Data Explorer section was 51px wider than the screen and cut off its text (`.def-grid` now `minmax(0, 1fr)`); the closed mobile menu left a 40px strip under the nav and the open menu sat 22px too low (now `top: 48px`, padding only when open).
- Cache-busting: `site.css?v=2026-11-27d` and `assets/explore.css?v=2026-12-29a` on every page that loads them.

### Nov 27, 2026: light refresh, part 1 (work queue B)
- New footer on all 10 pages: logo, short description, FOIA Data / Site / Connect link columns, and "Independent site. Not affiliated with any government agency." Index uses `#anchor` links, other pages `index.html#anchor`. Styles: `.footer-grid`, `.footer-brand`, `.footer-col`, `.footer-bottom` in `site.css`. The footer logo uses negative margins to offset the empty space in the logo SVG; remove them if the logo's viewBox is tightened.
- Favicon on every page is now `dataglass-favicon.svg` (navy on light tabs, white on dark). `dataglass-icon-white.svg` is kept for now but no longer used by any page.
- index.html: meta description, Open Graph and Twitter card tags pointing to `https://www.data-glass.com/og-image.png`. LinkedIn caches previews; after deploying, refresh it with LinkedIn's Post Inspector (linkedin.com/post-inspector).
- FOIA Data Explorer homepage section: faint dot-grid texture.
- `site.css?v=2026-11-27b` cache-busting on every page.

### Nov 27, 2026: security pass, all pages (work queue A1-A4, A6)
- Script injection fixed: `agency.html?a=<anything>` used to write the URL value into the page with `innerHTML`, so a crafted link could run code on data-glass.com. The "No data found" message now uses `textContent`; `?a=constructor` and similar no longer break the page.
- New `Explorer.esc()` in `explore.js`; every data value placed into HTML strings on rankings, exemptions, components, compare, trends, overview, agency.js and the search box now goes through it.
- Inline scripts moved, unchanged apart from the fixes listed here, into `assets/pages/<page>.js`. Content-Security-Policy meta tag added to all 10 pages (section 9).
- Chart.js 4.5.1 now carries a verified SRI hash on all 9 pages that load it.
- Lottie player self-hosted in `assets/vendor/` (was unpkg). Removed an unused `@latest` Lottie tag from powerbi-reports.html.
- Profile links fixed on rankings (award winners, rankings table) and exemptions; tested 504 links on Rankings, Exemptions, Overview and Components, all valid.
- agency.js: removed the "slug: va" debug text from the profile subtitle; replaced all 12 escaped em dashes (missing values now show "-", headings use a comma).
- `?v=2026-11-27a` cache-busting on explore.js, agency.js and the page scripts.
- Tested locally in Edge at 1366px and 375px: no console errors or policy violations on our own code, charts and Lottie animations render.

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
