---
name: data-glass-design
description: Design and data-storytelling playbook for data-glass.com. Use before designing or changing any page, section, chart, KPI tile, storyline or copy on the Data Glass site, especially the FOIA Data Explorer (overview, trends, rankings, compare, exemptions, components, agency pages) and the homepage feature that introduces it.
---

# Data Glass design and storytelling playbook

The site has two jobs, in this order:
1. **Tell the FOIA story.** Show visitors what the federal FOIA numbers mean, in plain language, before asking them to dig.
2. **Let them explore on their own.** Every story is a door into the Explorer, where any visitor can check the numbers for themselves, agency by agency.

Data Glass the business (services, experience, contact) is supported by this: the Explorer is the working sample of what Data Glass can build.

Hard rules live in `CLAUDE.md` (style, security, cache tags, chart conventions, metric colors, type scale, grid texture). This skill does not repeat them; read the relevant `CLAUDE.md` section first, then apply the principles below.

## Audience

Write and design for these readers, in this order:
- **Journalists and researchers**: want a finding they can quote and a number they can verify.
- **FOIA professionals in agencies**: want to see where their agency stands and why.
- **Requesters and the public**: want to know what to expect when they file.
- **Potential Data Glass clients** (FOIA program offices): judge the work by how clear the Explorer is.

None of them should need to know what a "disposition" or "Ex 7(C)" is to follow the main story. Specialists can drill down for the detail.

## Storytelling principles

1. **Lead with the finding, not the metric.** A headline is a sentence with a verb: "The backlog hit a 13-year high", not "Backlog Trend". The chart title can stay descriptive; the takeaway sentence carries the story.
2. **One idea per chart.** If a chart needs two sentences to explain, split it or cut a series.
3. **Every chart gets a takeaway line** written from the data (computed in JS, so it rolls forward each fiscal year), plus a scope line (which agencies, which years).
4. **Keep insights current.** Headline findings are about the latest fiscal year and what just changed: vs last year, vs the recent trend (last 3 to 5 years), records and turning points. A long-run comparison (vs FY2013) can support a finding but should not be the finding. Joel's example of a stale headline: "Litigation now accounts for 7.7% of FOIA spending, up from 6.1% in FY2013."
5. **Context makes a number mean something.** Pair a figure with a comparison: vs last year, vs the statutory 20 working days, or as a share of the total.
6. **Order is narrative.** A story page moves demand, then capacity (processing, staff), then outcome (backlog, speed), then cost, then what was released or withheld. Use numbered markers only when content truly is a sequence.
7. **Stories end in a door.** Each section ends with a link to the Explorer view that lets the reader check or extend it ("See every agency's backlog").
8. **Say what the data cannot.** Note gaps, definition changes and caveats next to the chart, not only in methodology. Data that agencies self-report is described as "reported by agencies".
9. **Neutral tone.** Volume going up is neither good nor bad (neutral slate delta). Backlog and cost going up are red. Do not editorialize beyond what the number shows.

## Joel's decisions (Dec 28, 2026)

- The homepage Explorer introduction does not need live charts. It should look like the doorway to data stories and visualizations (designed previews of what is inside), not a dashboard.
- Do not feature "Top Agencies by Volume" as a highlight.
- No card-style boxes for homepage findings; Joel chose open columns with a year switch. Context sentences give perspective (records, vs four years earlier, cost per request); the year-over-year change goes on the chart.
- The Power BI callout stays where it is, as a simple click-through.

## Exploration principles

- Every number that appears in a story should be reachable in two clicks in the Explorer.
- Offer three entry points: a question ("Which agencies answer fastest?"), a view (Trends, Rankings, Compare), and a direct agency search.
- Defaults matter more than options: open each view on the latest fiscal year and the most useful sort. Show controls, but never make the reader configure something before seeing a chart.
- Use the same metric color, name and unit everywhere (CLAUDE.md section 5). A metric keeps its name in the headline, the chart legend, the tooltip and the table.
- Tables back up charts. Long tables scroll inside their card, not the page.

## Visual language

- Navy `#1B365D` and steel blue `#5B8AC4` carry the brand; backlog red `#9B2226` is reserved for backlog and denial and is the strongest accent on any page. Do not add new brand colors.
- Spend boldness in one place per page: usually one large finding sentence or one hero chart. Keep everything around it quiet.
- Charts are plain: white or navy background, light gridlines, no decorative textures behind data.
- Avoid template tells: all-caps eyebrow labels above every heading, identical shadowed cards for unrelated content, gradient washes, "→" appended to every button. Existing site buttons use "→"; do not add it to new components.
- Motion: one deliberate moment per page at most. Anything that moves respects `prefers-reduced-motion`.
- Mobile first in practice: check 375px, keep tap targets at least 44px, no horizontal page scroll.

## Copy voice

- Plain verbs, sentence case, active voice. "Explore the data", not "Take Me to the Data".
- Name things the way a requester would: "requests waiting past the legal deadline" before the term "backlog"; use the official term after the plain one.
- Numbers: exact in KPIs (1,707,197), rounded in headlines (1.7 million), percentages to one decimal at most.
- Fiscal years written FY2025. Note once per page that the federal fiscal year runs Oct 1 to Sep 30.
- No emojis, no em dashes (CLAUDE.md section 0).

## FOIA definitions to get right

From the DOJ Handbook for Agency Annual FOIA Reports (2024 update):
- Fiscal year runs October 1 to September 30.
- Processing times are in working days; a request processed in under one day counts as 1. Expedited processing decisions are counted in calendar days.
- Backlog: requests (or appeals) pending beyond the statutory time limit at the end of the fiscal year: 20 working days, or 30 with unusual circumstances.
- Tracks: simple, complex and expedited, each reported separately with median and average days.
- Exemptions are counted once per request, however many times an exemption is applied within that request.
- Full grant, partial grant/partial denial and full denial based on exemptions are the "released or withheld" dispositions; "no records", "improper request", "duplicate", "withdrawn", "not agency record", "not reasonably described", "referred" and "other" are closures for other reasons.
- Consultations (requests sent from another agency for review) are reported separately from requests.
- Data rule from CLAUDE.md section 4: totals of processed requests are the sum of disposition categories, not the reported total column.

## Before shipping a design change

- Does the first screen say what the Explorer is and show one real finding?
- Does every chart have a takeaway sentence and a scope line?
- Can a reader get from each story to the matching Explorer view?
- Same color and name for each metric as on every other page?
- Checked at desktop and 375px, keyboard focus visible, reduced motion respected?
- CLAUDE.md change log updated?
