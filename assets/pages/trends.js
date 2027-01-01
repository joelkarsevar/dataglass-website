/* trends.html page script. Moved out of the HTML so the Content-Security-Policy does not need 'unsafe-inline'. Loaded with ?v= cache-busting. */
            (function() {
                Explorer.initChrome('trends');
                // ---------- A decade of FOIA, in three acts ----------
                // Every sentence is written from data/govtwide_trends.json, so the page rolls
                // forward when a new fiscal year is added. Fixed choices: the page starts at
                // FY2015 (a round decade, Joel's call), and the act boundaries are the pandemic
                // years FY2020 and FY2021; the last act always runs to the latest year.
                Explorer.loadTrends().then(all => {
                    const START = 2015, DIP = 2020, SURGE = 2022;
                    const rows = all.filter(r => r.year >= START);
                    const MC = Explorer.METRIC_COLORS;
                    const Y = rows.map(r => 'FY' + r.year);
                    const first = rows[0], last = rows[rows.length - 1], prev = rows[rows.length - 2];
                    const at = yr => rows.find(r => r.year === yr);
                    const iDip = Y.indexOf('FY' + DIP), iSurge = Y.indexOf('FY' + SURGE);
                    const pre = at(DIP - 1), dip = at(DIP), preSurge = at(SURGE - 1);

                    const n = v => Math.round(v).toLocaleString('en-US');
                    const pct = (a, b) => Math.round(100 * (a - b) / b);
                    const pct1 = (a, b) => (100 * (a - b) / b).toFixed(1);
                    const money = v => '$' + (v / 1e6).toFixed(1) + 'M';
                    const share = r => { const d = r.disposition; return 100 * (d.full_grants + d.partial_grants) / d.total; };
                    const times = (a, b) => { const x = a / b; return x >= 2.95 ? `${(Math.round(x * 10) / 10)} times` : x >= 2 ? 'more than double' : `up ${pct(a, b)}%`; };
                    const grew = (a, b) => { const x = a / b; return x >= 2.95 ? `grew ${(Math.round(x * 10) / 10)}-fold` : x >= 2 ? (x < 2.1 ? 'doubled' : 'more than doubled') : `rose ${pct(a, b)}%`; };
                    const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
                    const w = k => words[k] || String(k);
                    const overM = v => v >= 1e6 ? `over ${(Math.floor(v / 1e5) / 10).toFixed(1)} million` : n(v);
                    // Change in words: "rose 39%", "fell 8%", and past +100% "more than doubled" / "grew 3.2-fold".
                    const moved = (a, b) => { const x = a / b; if (x >= 2.95) return `grew ${(Math.round(x * 10) / 10)}-fold`; if (x >= 2) return x < 2.1 ? 'doubled' : 'more than doubled'; const c = pct(a, b); return c >= 0 ? `rose ${c}%` : `fell ${Math.abs(c)}%`; };
                    // Bar hover: an equal, visible step for dark and light bars (lighten dark colors, darken light ones).
                    const hover = hex => { const v = parseInt(hex.slice(1), 16), c = [v >> 16, (v >> 8) & 255, v & 255];
                        const lum = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
                        return '#' + c.map(x => Math.round(lum < 0.35 ? x + (255 - x) * 0.18 : x * 0.84).toString(16).padStart(2, '0')).join(''); };
                    const round5k = (v, up) => (up ? Math.ceil(v / 5000) : Math.floor(v / 5000)) * 5000;
                    const axis = v => v >= 1e6 ? (v / 1e6) + 'M' : v >= 1e3 ? (v / 1e3) + 'K' : v;
                    const isMax = f => rows.every(r => f(r) <= f(last));
                    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
                    const pair = (id, label, a, b) => set(id,
                        `<div><div class="tr-tn-k">FY${first.year}</div><div class="tr-tn-v">${a}</div><div class="tr-tn-k">${label}</div></div>` +
                        `<div class="now"><div class="tr-tn-k">FY${last.year}</div><div class="tr-tn-v">${b}</div><div class="tr-tn-k">${label}</div></div>`);
                    const legend = (canvasId, items) => document.getElementById(canvasId).parentElement.insertAdjacentHTML('beforebegin', Explorer.legendHtml(items, true));

                    const TICK = { color: '#4A5568', font: { size: 12.5 } };
                    const opts = (o = {}) => {
                        const b = Explorer.baseChartOptions();
                        b.plugins.legend = { display: false };   // HTML legends under each chart instead
                        b.scales.x = { grid: { display: false }, ticks: Object.assign({}, TICK, { maxRotation: 0, autoSkipPadding: 8, callback: Explorer.yearTick }) };
                        b.scales.y = Object.assign({ beginAtZero: true, grid: { color: '#EEF1F5' }, ticks: Object.assign({}, TICK, { callback: axis }) }, o.y || {});
                        if (o.stacked) { b.scales.x.stacked = true; b.scales.y.stacked = true; }
                        if (o.tooltip) b.plugins.tooltip = Object.assign({}, b.plugins.tooltip, { callbacks: o.tooltip });
                        if (o.top) b.layout = { padding: { top: o.top } };
                        return b;
                    };
                    const pctY = { max: 100, ticks: Object.assign({}, TICK, { callback: v => v + '%' }) };
                    const line = (label, data, color, extra) => Object.assign({ label, data, borderColor: color, backgroundColor: color, pointBackgroundColor: color, pointRadius: 3, borderWidth: 2.5, tension: 0.25 }, extra || {});
                    const numTip = { label: c => ` ${c.dataset.label}: ${Explorer.fmtNum(c.parsed.y)}` };
                    const pctTip = { label: c => ` ${c.dataset.label}: ${c.parsed.y.toFixed(1)}%` };

                    // ----- The three acts -----
                    const ACTS = [
                        { s: 0, e: iDip, fill: '#EEF3F9', ink: '#3D5A80', title: 'Slow, steady climb', yrs: `FY${first.year} to FY${pre.year}` },
                        { s: iDip, e: iSurge, fill: '#FBF1E4', ink: '#A0611B', title: 'Pandemic dip', yrs: `FY${DIP} to FY${preSurge.year}` },
                        { s: iSurge, e: Y.length, fill: '#F8EAEC', ink: '#9B2226', title: 'The surge', yrs: `FY${SURGE} to FY${last.year}` }
                    ];
                    const dipChg = pct(dip.requests_received, pre.requests_received);
                    ACTS[0].text = `Requests rose ${pct(pre.requests_received, first.requests_received)}% in ${w(pre.year - first.year)} years, while agencies mostly kept pace with demand.`;
                    const blGrow = preSurge.backlog - pre.backlog;
                    ACTS[1].text = dipChg < 0 && blGrow > 0
                        ? `Requests fell ${Math.abs(dipChg)}% in FY${DIP}, while the backlog grew by more than ${n(Math.floor(blGrow / 10000) * 10000)} requests (${pct(preSurge.backlog, pre.backlog)}%) by FY${preSurge.year}.`
                        : `Requests ${dipChg < 0 ? 'fell ' + Math.abs(dipChg) + '%' : 'rose ' + dipChg + '%'} in FY${DIP}, and the backlog went from ${n(pre.backlog)} to ${n(preSurge.backlog)} by FY${preSurge.year}.`;
                    ACTS[2].text = `Demand grew from ${n(preSurge.requests_received)} requests to ${n(last.requests_received)}, ${last.requests_received / preSurge.requests_received >= 2 ? 'more than doubling' : 'up ' + pct(last.requests_received, preSurge.requests_received) + '%'} in ${w(last.year - preSurge.year)} years.`;

                    // Draws one shaded band per act behind the data; with labels: true, the act
                    // title sits at the top of its band (skipped when the band is too narrow).
                    const bandEdges = ch => {
                        const x = ch.scales.x, a = ch.chartArea, step = x.getPixelForValue(1) - x.getPixelForValue(0);
                        return ACTS.map(t => ({ l: Math.max(x.getPixelForValue(t.s) - step / 2, a.left), r: Math.min(x.getPixelForValue(t.e) - step / 2, a.right), t }));
                    };
                    const bands = labels => ({ id: 'trActs', beforeDatasetsDraw(ch) {
                        const { ctx, chartArea: a } = ch; if (!a || iDip < 0 || iSurge < 0) return;
                        bandEdges(ch).forEach(({ l, r, t }) => {
                            ctx.save(); ctx.fillStyle = t.fill; ctx.fillRect(l, a.top, r - l, a.bottom - a.top);
                            if (labels) {
                                ctx.font = '700 15px Inter, "Segoe UI", system-ui, sans-serif';
                                if (ctx.measureText(t.title).width < r - l - 16) { ctx.fillStyle = t.ink; ctx.textBaseline = 'top'; ctx.fillText(t.title, l + 12, a.top + 10); }
                            }
                            ctx.restore();
                        });
                    } });

                    // The act text sits under the chart, each column lined up with its band.
                    // Recomputed whenever the chart resizes; stacked on narrow screens.
                    const actsEl = document.getElementById('tr-acts');
                    actsEl.innerHTML = ACTS.map(t => `<div class="tr-act" style="--ink:${t.ink};--fill:${t.fill}"><h4>${t.title}</h4><div class="tr-act-yrs">${t.yrs}</div><p>${t.text}</p></div>`).join('');
                    const alignActs = ch => {
                        if (window.innerWidth <= 900 || !ch.chartArea) { actsEl.classList.remove('aligned'); actsEl.style.gridTemplateColumns = ''; actsEl.style.paddingLeft = ''; return; }
                        const e = bandEdges(ch);
                        actsEl.classList.add('aligned');
                        actsEl.style.paddingLeft = e[0].l + 'px';
                        actsEl.style.gridTemplateColumns = e.map(b => Math.max(b.r - b.l, 0).toFixed(1) + 'px').join(' ');
                    };

                    set('tr-first-year', String(first.year));
                    set('tr-last-year', String(last.year));
                    set('tr-lede', `Requests to federal agencies grew slowly for most of the last decade, then <strong>${grew(last.requests_received, preSurge.requests_received)} between FY${preSurge.year} and FY${last.year}</strong>. FY${last.year} brought <strong>${overM(last.requests_received)}</strong> requests${all.every(r => r.requests_received <= last.requests_received) ? ', the most of any year on record' : ''}.`);
                    new Chart(document.getElementById('chart-t-volume'), { type: 'bar',
                        plugins: [bands(true), { id: 'trAlign', afterRender: alignActs, resize: ch => requestAnimationFrame(() => alignActs(ch)) }],
                        data: { labels: Y, datasets: [
                            { label: 'Received', data: rows.map(r => r.requests_received), backgroundColor: MC.received, hoverBackgroundColor: hover(MC.received), borderRadius: 3, maxBarThickness: 30 },
                            { label: 'Processed', data: rows.map(r => r.requests_processed), backgroundColor: MC.processed, hoverBackgroundColor: hover(MC.processed), borderRadius: 3, maxBarThickness: 30 } ] },
                        options: opts({ tooltip: numTip, top: 30 }) });
                    legend('chart-t-volume', [{ label: 'Received', color: MC.received, type: 'box' }, { label: 'Processed', color: MC.processed, type: 'box' }]);

                    // ----- Backlog -----
                    const blEarly = rows.filter(r => r.year < SURGE).map(r => r.backlog);
                    const blX = last.backlog / first.backlog;
                    set('backlog-h', blX >= 2 ? `The backlog is ${blX - Math.floor(blX) >= 0.2 ? 'over ' : ''}${w(Math.floor(blX))} times what it was a decade ago` : `The backlog is up ${pct(last.backlog, first.backlog)}% from a decade ago`);
                    // Backlog story for the surge years: each year is a rise, a fall or "about steady"
                    // (within 5%); consecutive years of the same kind are told together.
                    const steps = rows.filter(r => r.year >= SURGE).map(r => {
                        const p0 = at(r.year - 1), c = pct(r.backlog, p0.backlog);
                        return { yr: r.year, c, pr: pct(r.requests_processed, p0.requests_processed), kind: c >= 5 ? 'rise' : c <= -5 ? 'fall' : 'steady' };
                    });
                    const runs = [];
                    steps.forEach(st => { const lastRun = runs[runs.length - 1]; if (lastRun && lastRun[0].kind === st.kind) lastRun.push(st); else runs.push([st]); });
                    const yrsList = a => a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
                    const phrase = (run, i) => {
                        const k = run[0].kind, yrs = yrsList(run.map(x => 'FY' + x.yr)), again = i > 0 && runs.slice(0, i).some(r => r[0].kind === k) ? 'again ' : '';
                        if (k === 'steady') return `held about steady in ${yrs}${run.length === 1 && run[0].pr >= 15 ? ` as agencies processed ${run[0].pr}% more requests` : ''}`;
                        const verb = k === 'rise' ? (i === 0 ? 'jumped' : 'rose') : 'fell';
                        const sizes = yrsList(run.map(x => Math.abs(x.c) + '%'));
                        const tail = '';
                        return run.length === 1 ? `${verb} ${again}${sizes} in ${yrs}${tail}` : `${verb} ${again}in ${yrs} (${k === 'rise' ? 'up' : 'down'} ${sizes})${tail}`;
                    };
                    const parts = runs.map(phrase);
                    const postX = last.backlog / preSurge.backlog;
                    const lead = postX >= 2 ? (postX < 2.1 ? 'Since the pandemic, the backlog has doubled.' : 'Since the pandemic, the backlog has more than doubled.') : `Since the pandemic, the backlog has grown ${pct(last.backlog, preSurge.backlog)}%.`;
                    const story = `It ${parts.length > 1 ? parts.slice(0, -1).join(', ') + ', then ' : ''}${parts[parts.length - 1]}, reaching ${isMax(r => r.backlog) ? 'a record ' : ''}${n(last.backlog)} in FY${last.year}.`;
                    set('backlog-p', `The backlog stayed between about ${n(round5k(Math.min(...blEarly)))} and ${n(round5k(Math.max(...blEarly), true))} from FY${first.year} to FY${preSurge.year}. <strong>${lead}</strong> ${story}`);
                    pair('backlog-tn', 'requests', n(first.backlog), n(last.backlog));
                    new Chart(document.getElementById('chart-t-backlog'), { type: 'line', plugins: [bands(false)],
                        data: { labels: Y, datasets: [ line('Year-end backlog', rows.map(r => r.backlog), MC.backlog) ] },
                        options: opts({ tooltip: numTip }) });

                    // ----- Speed: simple vs complex -----
                    const sNow = Math.round(last.simple_pct_under_20), sThen = Math.round(first.simple_pct_under_20);
                    const cNow = Math.round(last.complex_pct_under_20), cThen = Math.round(first.complex_pct_under_20);
                    const volX = last.requests_received / first.requests_received;
                    let speedH = 'Simple and complex requests closed within 20 working days';
                    if (Math.abs(sNow - sThen) <= 5 && Math.abs(cNow - cThen) <= 6 && volX >= 1.5) speedH = `${volX >= 2 ? 'More than twice' : 'Far more'} the requests of FY${first.year}, about the same speed`;
                    else if (Math.abs(sNow - sThen) <= 5 && cNow < cThen - 6) speedH = 'Simple requests are as quick as ever. Complex ones are not.';
                    set('speed-h', speedH);
                    const sPrev = Math.round(prev.simple_pct_under_20), cPrev = Math.round(prev.complex_pct_under_20);
                    const ds = sNow - sPrev, dc = cNow - cPrev;
                    let speedRecent = '';
                    if (ds <= -2 && dc <= -2) speedRecent = ` In the past year both slipped: simple from ${sPrev}% to ${sNow}%, complex from ${cPrev}% to ${cNow}%.`;
                    else if (ds >= 2 && dc >= 2) speedRecent = ` In the past year both improved: simple from ${sPrev}% to ${sNow}%, complex from ${cPrev}% to ${cNow}%.`;
                    else if (Math.abs(ds) >= 2 || Math.abs(dc) >= 2) speedRecent = ` In FY${last.year} simple went from ${sPrev}% to ${sNow}% and complex from ${cPrev}% to ${cNow}%.`;
                    set('speed-p', `About ${sNow}% of simple requests close within 20 working days, against ${sThen}% in FY${first.year}. Complex requests remain much slower: ${cNow}% close within 20 days, against ${cThen}% in FY${first.year}.${speedRecent}`);
                    pair('speed-tn', 'simple closed in 20 days', sThen + '%', sNow + '%');
                    new Chart(document.getElementById('chart-t-speed'), { type: 'line',
                        data: { labels: Y, datasets: [ line('Simple track', rows.map(r => r.simple_pct_under_20), MC.simple), line('Complex track', rows.map(r => r.complex_pct_under_20), MC.complex) ] },
                        options: opts({ y: pctY, tooltip: pctTip }) });
                    legend('chart-t-speed', [{ label: 'Simple track', color: MC.simple }, { label: 'Complex track', color: MC.complex }]);

                    // ----- Records released -----
                    const sh = rows.map(share), pk = sh.indexOf(Math.max(...sh));
                    let run = 0; for (let i = sh.length - 1; i > 0 && sh[i] < sh[i - 1]; i--) run++;
                    const lowest = sh.every(v => v >= sh[sh.length - 1]);
                    set('outcomes-h', lowest ? 'Fewer requests end with records released' : 'Requests that end with records released');
                    set('outcomes-p', `${share(last).toFixed(1)}% of processed requests released at least some records in FY${last.year}${lowest ? ', the lowest of the decade' : ''}, down from a peak of ${sh[pk].toFixed(1)}% in ${Y[pk]}.${run >= 2 ? ` It has fallen ${w(run)} years in a row, most recently from ${share(prev).toFixed(1)}% in FY${prev.year}.` : ''}`);
                    pair('outcomes-tn', 'released records', share(first).toFixed(1) + '%', share(last).toFixed(1) + '%');
                    new Chart(document.getElementById('chart-t-outcomes'), { type: 'line',
                        data: { labels: Y, datasets: [ line('Released at least some records', sh.map(v => +v.toFixed(1)), MC.grant) ] },
                        options: opts({ y: pctY, tooltip: pctTip }) });

                    // ----- Appeals -----
                    // "Second year in a row" when appeals rose at least 20% in each of the last two years.
                    const prev2 = rows[rows.length - 3];
                    const ap1 = pct(prev.appeals_received, prev2.appeals_received), ap2 = pct(last.appeals_received, prev.appeals_received);
                    const ab1 = pct(prev.appeals_backlog, prev2.appeals_backlog), ab2 = pct(last.appeals_backlog, prev.appeals_backlog);
                    const steadyYrs = rows.filter(r => r.year <= prev2.year).map(r => r.appeals_received);
                    const steady = Math.max(...steadyYrs) / Math.min(...steadyYrs) < 1.3;
                    const avgSteady = Math.round(steadyYrs.reduce((a, b) => a + b, 0) / steadyYrs.length / 1000) * 1000;
                    const apX = last.appeals_received / prev2.appeals_received;
                    const apVs = apX >= 2.95 ? `${Math.round(apX * 10) / 10} times` : apX >= 2 ? 'more than double' : `${pct(last.appeals_received, prev2.appeals_received)}% above`;
                    if (ap1 >= 20 && ap2 >= 20) {
                        set('appeals-h', 'A second year in a row of sharp increases in appeals and backlogged appeals');
                        set('appeals-p', `${steady ? `Appeals held steady at about ${n(avgSteady)} a year from FY${first.year} to FY${prev2.year}. Then they` : 'Appeals'} rose ${ap1}% in FY${prev.year} and another ${ap2}% in FY${last.year}, reaching ${n(last.appeals_received)}, ${apVs} the FY${prev2.year} level. Backlogged appeals ${moved(prev.appeals_backlog, prev2.appeals_backlog)} in FY${prev.year}, then ${moved(last.appeals_backlog, prev.appeals_backlog)} in FY${last.year}, from ${n(prev.appeals_backlog)} to ${n(last.appeals_backlog)}.`);
                    } else {
                        set('appeals-h', ap2 >= 20 ? `Appeals jumped ${ap2}% in FY${last.year}` : 'Appeals and backlogged appeals');
                        set('appeals-p', `There were ${n(last.appeals_received)} appeals in FY${last.year}; appeals ${moved(last.appeals_received, prev.appeals_received)} from FY${prev.year}. Backlogged appeals went from ${n(prev.appeals_backlog)} to ${n(last.appeals_backlog)} over the same year.`);
                    }
                    pair('appeals-tn', 'appeals received', n(first.appeals_received), n(last.appeals_received));
                    new Chart(document.getElementById('chart-t-appeals'), { type: 'line',
                        data: { labels: Y, datasets: [ line('Appeals received', rows.map(r => r.appeals_received), MC.appeals_received), line('Backlogged appeals', rows.map(r => r.appeals_backlog), MC.appeals_backlog) ] },
                        options: opts({ tooltip: numTip }) });
                    legend('chart-t-appeals', [{ label: 'Appeals received', color: MC.appeals_received }, { label: 'Backlogged appeals', color: MC.appeals_backlog }]);

                    // ----- Cost -----
                    // Lead with a fall in total cost when there is one, and name the last time it happened.
                    const costDown = last.total_cost < prev.total_cost;
                    let lastFall = null;
                    for (let i = all.length - 2; i > 0; i--) { if (all[i].year < last.year && all[i].total_cost < all[i - 1].total_cost) { lastFall = all[i].year; break; } }
                    const procChg = pct1(last.requests_processed, prev.requests_processed);
                    if (costDown) {
                        set('cost-h', lastFall ? `Total cost fell in FY${last.year}, the first drop since FY${lastFall}` : `Total cost fell in FY${last.year}`);
                        set('cost-p', `Agencies spent ${money(last.total_cost)} in FY${last.year}, down ${Math.abs(pct1(last.total_cost, prev.total_cost))}% from ${money(prev.total_cost)} in FY${prev.year}, while processing ${procChg}% more requests. The cost per processed request fell to $${n(last.cost_per_request)}, though much of that drop reflects the jump in volume: when requests grow faster than spending, each one costs less on paper.`);
                    } else {
                        set('cost-h', `Total cost rose ${pct1(last.total_cost, prev.total_cost)}% in FY${last.year}`);
                        set('cost-p', `Agencies spent ${money(last.total_cost)} in FY${last.year}, against ${money(prev.total_cost)} in FY${prev.year}, and processed ${procChg}% ${+procChg >= 0 ? 'more' : 'fewer'} requests. The cost per processed request was $${n(last.cost_per_request)}.`);
                    }
                    set('cost-tn', '');
                    new Chart(document.getElementById('chart-t-cost'), { type: 'bar',
                        data: { labels: Y, datasets: [
                            { label: 'Processing cost', data: rows.map(r => r.processing_cost), backgroundColor: MC.processing_cost, hoverBackgroundColor: hover(MC.processing_cost), stack: 'cost', borderRadius: 2 },
                            { label: 'Litigation cost', data: rows.map(r => r.litigation_cost), backgroundColor: MC.litigation_cost, hoverBackgroundColor: hover(MC.litigation_cost), stack: 'cost', borderRadius: 2 } ] },
                        options: opts({ stacked: true, y: { ticks: Object.assign({}, TICK, { callback: v => '$' + v / 1e6 + 'M' }) },
                            tooltip: { label: c => ` ${c.dataset.label}: ${Explorer.fmtCurrency(c.parsed.y)}`, footer: items => `Total: ${Explorer.fmtCurrency(rows[items[0].dataIndex].total_cost)}` } }) });
                    legend('chart-t-cost', [{ label: 'Processing cost', color: MC.processing_cost, type: 'box' }, { label: 'Litigation cost', color: MC.litigation_cost, type: 'box' }]);
                });

                // ---------- Compare Agencies Over Time ----------
                (function() {
                    const CATEGORIES = [
                        { key: 'received', label: 'Received' },
                        { key: 'processed', label: 'Processed' },
                        { key: 'backlog', label: 'Backlog' },
                        { key: 'staff', label: 'Staff' },
                        { key: 'cost', label: 'Costs', sub: [
                            { key: 'cost', label: 'Total Cost' },
                            { key: 'processing_cost', label: 'Processing Cost' },
                            { key: 'litigation_cost', label: 'Litigation Cost' },
                            { key: 'cost_per_request', label: 'Cost per Request' },
                        ]},
                        { key: 'time', label: 'Processing Time', sub: [
                            { key: 'simple_median', label: 'Simple (Median)' },
                            { key: 'simple_avg', label: 'Simple (Average)' },
                            { key: 'complex_median', label: 'Complex (Median)' },
                            { key: 'complex_avg', label: 'Complex (Average)' },
                        ]},
                    ];
                    const DEFAULT_AGENCIES = ['doj','treasury','va','dod'];
                    const PALETTE = Explorer.CHART_COLORS;
                    let currentCategory = 'received';
                    let currentSub = null;
                    let selected = [];
                    let agencies = {};
                    let compareChart = null;
                    let searchQuery = '';

                    function activeMetricKey() {
                        const cat = CATEGORIES.find(c => c.key === currentCategory);
                        if (cat.sub) return currentSub || cat.sub[0].key;
                        return cat.key;
                    }

                    function metricValue(yearRow, key) {
                        if (key === 'simple_median') return yearRow.response_time ? yearRow.response_time.simple_median : null;
                        if (key === 'simple_avg') return yearRow.response_time ? yearRow.response_time.simple_avg : null;
                        if (key === 'complex_median') return yearRow.response_time ? yearRow.response_time.complex_median : null;
                        if (key === 'complex_avg') return yearRow.response_time ? yearRow.response_time.complex_avg : null;
                        if (key === 'cost_per_request') return (yearRow.cost && yearRow.processed) ? yearRow.cost / yearRow.processed : null;
                        return yearRow[key];
                    }

                    function render() {
                        const allYears = [...new Set(Object.values(agencies).flatMap(a => a.years.map(y=>y.year)))].sort();
                        const key = activeMetricKey();
                        const datasets = selected.map((slug, i) => {
                            const a = agencies[slug];
                            if (!a) return null;
                            const byYear = {};
                            a.years.forEach(y => byYear[y.year] = metricValue(y, key));
                            return {
                                label: a.abbrev || a.agency,
                                data: allYears.map(yr => byYear[yr] !== undefined ? byYear[yr] : null),
                                borderColor: PALETTE[i % PALETTE.length],
                                backgroundColor: PALETTE[i % PALETTE.length],
                                spanGaps: true, tension: 0.3, pointRadius: 2,
                            };
                        }).filter(Boolean);

                        const isCurrency = ['cost','processing_cost','litigation_cost','cost_per_request'].includes(key);
                        const isDays = ['simple_median','simple_avg','complex_median','complex_avg'].includes(key);

                        if (compareChart) compareChart.destroy();
                        compareChart = new Chart(document.getElementById('chart-t-compare'), {
                            type: 'line',
                            data: { labels: allYears.map(y => 'FY'+y), datasets },
                            options: Explorer.baseChartOptions({
                                scales: {
                                    x: { ticks: { color: '#4A5568', font: { size: 12.5 }, maxRotation: 0, callback: Explorer.yearTick }, grid: { color: '#F5F5F5' } },
                                    y: { ticks: { color: '#4A5568', font: { size: 12.5 }, callback: v => isCurrency ? Explorer.fmtCurrency(v) : (isDays ? v+'d' : Explorer.fmtNum(v)) }, grid: { color: '#F5F5F5' } }
                                }
                            })
                        });
                    }

                    function renderPills() {
                        const names = Object.values(agencies)
                            .filter(a => !searchQuery || a.agency.toLowerCase().includes(searchQuery) || (a.abbrev||'').toLowerCase().includes(searchQuery))
                            .sort((a,b) => a.agency.localeCompare(b.agency));
                        document.getElementById('trend-agency-pills').innerHTML = names.map(a => `
                            <button class="agency-pill ${selected.includes(a.slug)?'active':''}" data-slug="${Explorer.esc(a.slug)}" title="${Explorer.esc(a.agency)}" ${selected.includes(a.slug) ? `style="background:${PALETTE[selected.indexOf(a.slug) % PALETTE.length]};border-color:${PALETTE[selected.indexOf(a.slug) % PALETTE.length]};"` : ''}>${Explorer.esc(a.abbrev || a.agency)}</button>
                        `).join('') + '<span class="chart-sub" style="align-self:center;">Pick up to 6</span>';

                        document.querySelectorAll('.agency-pill').forEach(btn => {
                            btn.addEventListener('click', () => {
                                const slug = btn.dataset.slug;
                                if (selected.includes(slug)) {
                                    selected = selected.filter(s => s !== slug);
                                } else if (selected.length < 6) {
                                    selected.push(slug);
                                }
                                renderPills();
                                render();
                            });
                        });
                    }

                    function renderSubToggle() {
                        const cat = CATEGORIES.find(c => c.key === currentCategory);
                        const wrap = document.getElementById('trend-submetric-toggle');
                        if (!cat.sub) { wrap.style.display = 'none'; wrap.innerHTML = ''; return; }
                        if (!currentSub) currentSub = cat.sub[0].key;
                        wrap.style.display = 'flex';
                        wrap.innerHTML = cat.sub.map(s => `
                            <button class="metric-toggle-btn ${s.key===currentSub?'active':''}" data-key="${s.key}">${s.label}</button>
                        `).join('');
                        wrap.querySelectorAll('.metric-toggle-btn').forEach(btn => {
                            btn.addEventListener('click', () => {
                                currentSub = btn.dataset.key;
                                wrap.querySelectorAll('.metric-toggle-btn').forEach(b => b.classList.remove('active'));
                                btn.classList.add('active');
                                render();
                            });
                        });
                    }

                    function renderMetricToggle() {
                        document.getElementById('trend-metric-toggle').innerHTML = CATEGORIES.map(c => `
                            <button class="metric-toggle-btn ${c.key===currentCategory?'active':''}" data-key="${c.key}">${c.label}</button>
                        `).join('');
                        document.querySelectorAll('#trend-metric-toggle .metric-toggle-btn').forEach(btn => {
                            btn.addEventListener('click', () => {
                                currentCategory = btn.dataset.key;
                                currentSub = null;
                                document.querySelectorAll('#trend-metric-toggle .metric-toggle-btn').forEach(b => b.classList.remove('active'));
                                btn.classList.add('active');
                                renderSubToggle();
                                render();
                            });
                        });
                    }

                    document.getElementById('trend-agency-search').addEventListener('input', (e) => {
                        searchQuery = e.target.value.trim().toLowerCase();
                        renderPills();
                    });

                    Explorer.loadAgencyDetail().then(data => {
                        agencies = data;
                        selected = DEFAULT_AGENCIES.filter(s => agencies[s]);
                        if (!selected.length) selected = Object.keys(agencies).slice(0, 4);
                        renderMetricToggle();
                        renderSubToggle();
                        renderPills();
                        render();
                    });
                })();
            })();
            
