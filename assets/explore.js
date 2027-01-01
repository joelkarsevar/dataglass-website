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
            `<span class="ex-lg"><i class="ex-lg-${['box', 'dash'].includes(it.type) ? it.type : 'line'}" style="--c:${esc(it.color)}"></i>${esc(it.label)}</span>`
        ).join('') + '</div>';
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
        NAVY, STEEL, CHART_COLORS, METRIC_COLORS, baseChartOptions, initChrome, yearTick, legendHtml
    };
})();
