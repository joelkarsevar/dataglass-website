/* ============================================================
   Data Glass - Data Explorer shared JS
   ============================================================ */

const Explorer = (() => {
    const cache = {};

    async function loadJSON(path) {
        if (cache[path]) return cache[path];
        const res = await fetch(path);
        if (!res.ok) throw new Error('Failed to load ' + path);
        const data = await res.json();
        cache[path] = data;
        return data;
    }

    const loadTrends = () => loadJSON('data/govtwide_trends.json');
    const loadAgencyScores = () => loadJSON('data/agency_scores.json');
    const loadExemptions = () => loadJSON('data/exemptions.json');
    const loadAgencyDetail = () => loadJSON('data/agency_detail.json');
    const loadAwards = () => loadJSON('data/awards.json');

    function fmtNum(n) {
        if (n === null || n === undefined || isNaN(n)) return '-';
        return Math.round(n).toLocaleString('en-US');
    }

    function fmtCurrency(n) {
        if (n === null || n === undefined || isNaN(n)) return '-';
        if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
        if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
        if (Math.abs(n) >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
        return '$' + Math.round(n).toLocaleString('en-US');
    }

    // Compact form for tight spaces (flip-card backs, axis ticks): 704K, 1.71M, $661M
    function fmtCompact(n, currency) {
        if (n === null || n === undefined || isNaN(n)) return '-';
        const a = Math.abs(n), p = currency ? '$' : '';
        if (a >= 1e9) return p + (n / 1e9).toFixed(2) + 'B';
        if (a >= 1e6) return p + (n / 1e6).toFixed(2) + 'M';
        if (a >= 1e3) return p + (n / 1e3).toFixed(0) + 'K';
        return p + Math.round(n).toLocaleString('en-US');
    }

    function fmtPct(n, digits) {
        if (n === null || n === undefined || isNaN(n)) return '-';
        return n.toFixed(digits === undefined ? 1 : digits) + '%';
    }

    function scoreClass(score) {
        if (score === null || score === undefined) return '';
        if (score >= 75) return 'score-high';
        if (score >= 50) return 'score-mid';
        return 'score-low';
    }

    // Agency profile pages are keyed by the short slug in agency_detail.json
    // (va, doj, ...), not by slugify(fullName). Use this map to build links.
    // Returns {fullName: slug, abbrev: slug}. Names with no profile are absent.
    let slugMapPromise = null;
    function loadSlugMap() {
        if (!slugMapPromise) {
            slugMapPromise = loadAgencyDetail().then(agencies => {
                const m = {};
                Object.values(agencies).forEach(a => { m[a.agency] = a.slug; if (a.abbrev) m[a.abbrev] = a.slug; });
                return m;
            }).catch(() => ({}));
        }
        return slugMapPromise;
    }

    function slugify(name) {
        return (name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'agency';
    }

    // Escape text before placing it inside an HTML string (element text or a
    // quoted attribute). Use for every data value (agency names, abbreviations,
    // component names, slugs) that goes into innerHTML.
    function esc(value) {
        return String(value === null || value === undefined ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    const NAVY = '#1B365D';
    const STEEL = '#2A4A7A';
    // High-contrast qualitative palette, spread across the color wheel with
    // varied lightness, so adjacent agencies never look like shades of one another.
    const CHART_COLORS = ['#1B365D', '#D7263D', '#2A9D8F', '#F4A100', '#8E44AD', '#3A86FF', '#6A994E', '#C2185B'];

    // Fixed per-metric colors, reused across every chart so "Received" is
    // always the same blue everywhere on the site, "Backlog" always the same
    // red, etc. Keeps the visual language consistent page to page.
    const METRIC_COLORS = {
        received: '#1B365D',
        processed: '#5B8AC4',
        backlog: '#9B2226',          // same red as Full denial, per Overview review
        appeals_backlog: '#6A4C93',
        appeals_received: '#B08BD6',
        total_cost: '#1B4332',
        processing_cost: '#0D9488',   // teal (one scheme on every page since Dec 30, 2026)
        litigation_cost: '#F4A100',   // amber
        cost_per_request: '#52B788', // lighter green; pairs with total_cost dark green
        staff: '#8E44AD',
        simple: '#1E88E5',      // sky blue (Dec 30, 2026; was teal, which means full grant)
        complex: '#C2185B',     // raspberry (was amber, which means litigation cost)
        grant: '#2A9D8F',
        partial: '#F4A100',
        denial: '#9B2226',
        closed: '#94A3B8',
    };

    function baseChartOptions(overrides) {
        return Object.assign({
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    labels: {
                        color: '#555', font: { size: 12.5, weight: '600' },
                        usePointStyle: true, pointStyle: 'circle', boxWidth: 7, boxHeight: 7,
                        padding: 14,
                    },
                    position: 'top', align: 'end',
                },
                tooltip: {
                    backgroundColor: '#1B365D', titleFont: { size: 13, weight: '600' }, bodyFont: { size: 12 },
                    padding: 10, cornerRadius: 6, boxPadding: 4, usePointStyle: true,
                }
            },
            scales: {
                x: { ticks: { color: '#4A5568', font: { size: 12.5 } }, grid: { color: '#F5F5F5' } },
                y: { ticks: { color: '#4A5568', font: { size: 12.5 } }, grid: { color: '#F5F5F5' } }
            }
        }, overrides || {});
    }

    // ---------- Chart text and legends (Dec 31, 2026) ----------
    // Bigger, darker axis text on every chart. Year axes use yearTick: "FY2025" when each
    // year has room, "2025" when the chart is narrow (tooltips keep the full "FY2025").
    if (typeof Chart !== 'undefined') { Chart.defaults.font.size = 12.5; Chart.defaults.color = '#4A5568'; }
    // Touch screens: a tapped tooltip used to stay open over the chart. Tapping anywhere
    // outside the chart now closes it, and it also closes on its own 3 seconds after a tap.
    if (typeof Chart !== 'undefined') {
        const clearTip = ch => {
            if (!ch || !ch.tooltip || !ch.getActiveElements().length) return;
            ch.setActiveElements([]); ch.tooltip.setActiveElements([], { x: 0, y: 0 }); ch.update('none');
        };
        let tipTimer;
        document.addEventListener('touchstart', e => {
            Object.values(Chart.instances).forEach(ch => { if (ch.canvas !== e.target) clearTip(ch); });
        }, { passive: true });
        document.addEventListener('touchend', e => {
            const ch = e.target && e.target.tagName === 'CANVAS' ? Chart.getChart(e.target) : null;
            if (!ch) return;
            clearTimeout(tipTimer);
            tipTimer = setTimeout(() => clearTip(ch), 3000);
        }, { passive: true });
    }
    function yearTick(value) {
        const label = String(this.getLabelForValue(value));
        const count = (this.chart.data.labels || []).length || 1;
        return (this.chart.width / count) < 64 ? label.replace(/^FY/, '') : label;
    }
    // HTML legend: a short line with a dot through it for line series, a square for bars.
    // items: [{ label, color, type: 'line' | 'box' }]. Styles: .ex-legend in explore.css.
    // type 'dash' draws a dashed line (series on a second axis). top: true places it above the chart.
    function legendHtml(items, top) {
        return '<div class="ex-legend' + (top ? ' top' : '') + '">' + items.map(it =>
            `<span class="ex-lg"><i class="ex-lg-${['box', 'dash', 'dot', 'ring'].includes(it.type) ? it.type : 'line'}" style="--c:${esc(it.color)}"></i>${esc(it.label)}</span>`
        ).join('') + '</div>';
    }

    // ---------- Award trophies (Dec 31, 2026) ----------
    // A small gold trophy next to agencies that won a recognition award (awards.json).
    // awardsFor(awards, agency, year?) lists [{ year, label }]; trophy(titleText) returns the icon.
    const AWARD_LABELS = { top_performer: 'Top performer', most_improved: 'Most improved', backlog_buster: 'Backlog buster', fastest_processor: 'Fastest processor' };
    function awardsFor(awards, agency, year) {
        const out = [];
        Object.keys(awards || {}).forEach(y => {
            if (year && String(y) !== String(year)) return;
            Object.keys(AWARD_LABELS).forEach(k => {
                if ((awards[y][k] || []).some(w => w.agency === agency)) out.push({ year: +y, label: AWARD_LABELS[k] });
            });
        });
        return out.sort((a, b) => b.year - a.year);
    }
    function trophy(titleText) {
        return `<span class="ex-trophy" role="img" aria-label="${esc(titleText)}" title="${esc(titleText)}"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.35A5 5 0 0 1 13 14.9V17h3v2H8v-2h3v-2.1A5 5 0 0 1 8.35 12H8a4 4 0 0 1-4-4V5h3V3zm0 4H6v1a2 2 0 0 0 1 1.73V7zm10 0v2.73A2 2 0 0 0 18 8V7h-1zM7 20h10v1H7v-1z"/></svg></span>`;
    }

    // ---------- Components: "inside one agency" (Dec 31, 2026) ----------
    // data/components/<parent-slug>.json is built by scripts/build_component_detail.py.
    // loadComponents(slug) only fetches slugs that exist in agency_detail.json (never a raw URL value).
    const loadComponents = slug => loadAgencyDetail().then(d => {
        if (!Object.prototype.hasOwnProperty.call(d, slug)) return null;
        return loadJSON('data/components/' + encodeURIComponent(slug) + '.json').catch(() => null);
    });
    const TILE_COLORS = ['#1B365D', '#5B8AC4', '#2A9D8F', '#F4A100', '#C2185B', '#6A4C93', '#52B788', '#9B2226', '#3A6EA5', '#B08BD6'];
    function inkFor(hex) {
        const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
        return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#13233D' : '#FFFFFF';
    }
    // Squarified treemap layout: items [{ value }] sorted large to small; returns [{ x, y, w, h, item }].
    function squarify(items, x, y, w, h) {
        const out = [], total = items.reduce((s, i) => s + i.value, 0);
        if (!total) return out;
        const scale = w * h / total;
        let rest = items.map(i => ({ item: i, a: i.value * scale }));
        while (rest.length) {
            const side = Math.min(w, h);
            let row = [rest[0]], best = worst(row, side), i = 1;
            while (i < rest.length) {
                const next = row.concat([rest[i]]), wv = worst(next, side);
                if (wv > best) break;
                row = next; best = wv; i++;
            }
            const sum = row.reduce((s, r) => s + r.a, 0), thick = sum / side;
            let off = 0;
            row.forEach(r => {
                const len = r.a / thick;
                if (w >= h) out.push({ x, y: y + off, w: thick, h: len, item: r.item });
                else out.push({ x: x + off, y, w: len, h: thick, item: r.item });
                off += len;
            });
            if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
            rest = rest.slice(row.length);
        }
        return out;
        function worst(row, side) {
            const s = row.reduce((t, r) => t + r.a, 0), mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a));
            return Math.max(side * side * mx / (s * s), (s * s) / (side * side * mn));
        }
    }
    // Draws a treemap into `el` (a positioned div with a fixed height).
    // items: [{ name, abbrev, value, href, color, onClick }]. A tile with onClick is a button
    // (used for "N other agencies" to open the rest). Labels go inside a tile only when they fit;
    // tiles too small for their label are named in a key under the treemap instead.
    // Redraws itself when the box is resized.
    function treemap(el, items, opts) {
        opts = opts || {};
        const CH = 7.4, LINE = 17.5, PADX = 20, PADY = 16; // approximate bold 14px character width and line height
        const fits = (text, w, h, withShare) => {
            const cw = w - PADX, chh = h - PADY;
            if (cw < 24) return false;
            const perLine = Math.max(1, Math.floor(cw / CH));
            const words = String(text).split(/\s+/);
            if (words.some(wd => wd.length > perLine)) return false;
            let lines = 1, cur = 0;
            words.forEach(wd => { if (cur && cur + 1 + wd.length > perLine) { lines++; cur = wd.length; } else cur += (cur ? 1 : 0) + wd.length; });
            return lines <= 3 && lines * LINE + (withShare ? 17 : 0) <= chh;
        };
        let key = el.nextElementSibling && el.nextElementSibling.classList.contains('ex-tm-key') ? el.nextElementSibling : null;
        if (!key) { key = document.createElement('div'); key.className = 'ex-tm-key'; el.insertAdjacentElement('afterend', key); }
        const draw = () => {
            const W = el.clientWidth, H = el.clientHeight;
            if (!W || !H) return;
            const total = opts.total || items.reduce((s, i) => s + i.value, 0); // opts.total: shares of a larger whole
            const tiles = squarify(items, 0, 0, W, H), outside = [];
            el.innerHTML = tiles.map((t, k) => {
                const it = t.item, share = it.value / total * 100;
                const sh = share >= 10 ? Math.round(share) + '%' : share >= 1 ? share.toFixed(1) + '%' : '<1%';
                let label = '';
                if (fits(it.name, t.w, t.h, true)) label = `<b>${esc(it.name)}</b><span>${sh}</span>`;
                else if (it.abbrev && fits(it.abbrev, t.w, t.h, true)) label = `<b>${esc(it.abbrev)}</b><span>${sh}</span>`;
                else if (it.abbrev && fits(it.abbrev, t.w, t.h, false)) label = `<b>${esc(it.abbrev)}</b>`;
                if (!label || !/<span>/.test(label)) outside.push({ it, sh });
                const tip = `${it.name}: ${fmtNum(it.value)} ${opts.unit || 'requests'} (${share.toFixed(1)}%)${it.onClick ? '. Select to see them' : ''}`;
                const style = `left:${t.x.toFixed(1)}px;top:${t.y.toFixed(1)}px;width:${t.w.toFixed(1)}px;height:${t.h.toFixed(1)}px;background:${it.color};color:${inkFor(it.color)}`;
                if (it.onClick) return `<button type="button" class="ex-tile ex-tile-more" data-tm="${k}" style="${style}" title="${esc(tip)}" aria-label="${esc(tip)}">${label}</button>`;
                return it.href
                    ? `<a class="ex-tile" href="${it.href}" style="${style}" title="${esc(tip)}" aria-label="${esc(tip)}">${label}</a>`
                    : `<div class="ex-tile" style="${style}" title="${esc(tip)}">${label}</div>`;
            }).join('');
            el.querySelectorAll('[data-tm]').forEach(b => b.addEventListener('click', () => tiles[+b.dataset.tm].item.onClick()));
            key.innerHTML = outside.length ? outside.map(({ it, sh }) => {
                const inner = `<i style="background:${it.color}"></i>${esc(it.abbrev || it.name)} <em>${sh}</em>`;
                return it.href ? `<a href="${it.href}" title="${esc(it.name)}">${inner}</a>` : `<span title="${esc(it.name)}">${inner}</span>`;
            }).join('') : '';
            key.hidden = !outside.length;
        };
        draw();
        if (el._tmObs) el._tmObs.disconnect();
        if (typeof ResizeObserver !== 'undefined') {
            let last = el.clientWidth;
            el._tmObs = new ResizeObserver(() => { if (el.clientWidth !== last) { last = el.clientWidth; draw(); } });
            el._tmObs.observe(el);
        }
    }
    // The whole block: treemap plus a short list. data = a components file; year = fiscal year.
    function componentBlock(root, data, year) {
        const parent = data.parent;
        const rows = Object.values(data.components).map(c => {
            const y = c.years.find(r => r.year === +year);
            return y ? { c, y } : null;
        }).filter(r => r && (r.y.received || r.y.processed || r.y.backlog)).sort((a, b) => (b.y.received || 0) - (a.y.received || 0));
        if (!rows.length) { root.innerHTML = `<p class="ex-cb-empty">No components reported separately in FY${esc(String(year))}.</p>`; return; }
        const href = r => `agency.html?a=${encodeURIComponent(parent.slug)}&c=${encodeURIComponent(r.c.slug)}`;
        const total = rows.reduce((s, r) => s + (r.y.received || 0), 0);
        const big = rows.filter(r => (r.y.received || 0) / total >= 0.012);
        const small = rows.filter(r => (r.y.received || 0) / total < 0.012 && r.y.received > 0);
        const items = big.map((r, i) => ({ name: r.c.name, abbrev: r.c.abbrev, value: r.y.received, href: href(r), color: TILE_COLORS[i % TILE_COLORS.length] }));
        if (small.length) items.push({ name: small.length + ' smaller components', abbrev: small.length + ' more', value: small.reduce((s, r) => s + r.y.received, 0), color: '#A9B6C8' });
        const maxR = Math.max(...rows.map(r => r.y.received || 0)) || 1;
        root.innerHTML = `
            <p class="ex-cb-lede">${rows.length} components reported in FY${esc(String(year))}. Select a block or a name to open that component's page.</p>
            <div class="ex-cb-label">Share of ${esc(parent.abbrev || parent.agency)} requests received</div>
            <div class="ex-treemap"></div>
            <div class="ex-cb-list">
                <div class="ex-cb-head"><span>Component</span><span>Requests received</span><span>Backlog</span><span>Simple median</span></div>
                ${rows.map(r => `<div class="ex-cb-row">
                    <a href="${href(r)}">${esc(r.c.name)}</a>
                    <span class="ex-cb-num">${fmtNum(r.y.received)}<i style="width:${((r.y.received || 0) / maxR * 100).toFixed(1)}%"></i></span>
                    <span class="ex-cb-num">${fmtNum(r.y.backlog)}</span>
                    <span class="ex-cb-num">${r.y.response_time && r.y.response_time.simple_median ? fmtNum(r.y.response_time.simple_median) + (r.y.response_time.simple_median === 1 ? ' day' : ' days') : '-'}</span>
                </div>`).join('')}
            </div>`;
        treemap(root.querySelector('.ex-treemap'), items);
    }

    // ---------- Tab bar + search wiring ----------
    function initChrome(activeId) {
        document.querySelectorAll('.explorer-tab').forEach(el => {
            if (el.dataset.tab === activeId) el.classList.add('active');
        });

        const searchInput = document.getElementById('explorer-search-input');
        const searchBtn = document.getElementById('explorer-search-btn');
        if (!searchInput) return;

        document.addEventListener('keydown', (e) => {
            if (e.key === '/' && document.activeElement !== searchInput) {
                e.preventDefault();
                searchInput.focus();
            }
        });

        let nameToSlug = {};
        loadAgencyDetail().then(agencies => {
            nameToSlug = {};
            Object.values(agencies).forEach(a => { nameToSlug[a.agency] = a.slug; });
            const names = Object.values(agencies).map(a => a.agency).sort();
            const datalist = document.getElementById('agency-datalist');
            if (datalist) {
                datalist.innerHTML = names.map(n => `<option value="${esc(n)}">`).join('');
            }
        }).catch(() => {});

        function goSearch() {
            const val = searchInput.value.trim();
            if (!val) return;
            const slug = nameToSlug[val] || val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
            window.location.href = 'agency.html?a=' + encodeURIComponent(slug);
        }

        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') goSearch();
        });
        if (searchBtn) searchBtn.addEventListener('click', goSearch);
    }

    return {
        loadTrends, loadAgencyScores, loadExemptions, loadAgencyDetail, loadAwards,
        fmtNum, fmtCurrency, fmtCompact, fmtPct, scoreClass, slugify, esc, loadSlugMap,
        NAVY, STEEL, CHART_COLORS, METRIC_COLORS, baseChartOptions, initChrome, yearTick, legendHtml, awardsFor, trophy, loadComponents, treemap, componentBlock, inkFor
    };
})();
