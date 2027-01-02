/* compare.html page script (rebuilt Dec 31, 2026; tightened Jan 1, 2027). Pick up to four
   agencies, then read one compact table (reported figures first, the Data Glass score last)
   and a chart of any measure over time. The choice is kept in the URL (?a=doj,va&y=2025&m=backlog)
   so a comparison can be shared. Loaded with ?v= cache-busting. */
(function () {
    Explorer.initChrome('compare');
    const esc = Explorer.esc;
    const MAX = 4;
    const COLORS = Explorer.CHART_COLORS;
    const DEFAULTS = ['Department of Justice', 'Department of the Treasury', 'Department of Veterans Affairs', 'Department of Defense'];
    let scores = [], detail = {}, awards = {}, slugOf = {}, nameOfSlug = {}, abbrevOf = {};
    let names = [], selected = [], year = null;
    let timeChart = null, metric = 'received';

    const $ = id => document.getElementById(id);
    const num = v => (v === null || v === undefined || isNaN(v)) ? null : +v;
    const n0 = v => Math.round(v).toLocaleString('en-US');
    const pct = v => (Math.round(v * 10) / 10).toFixed(1) + '%';
    const money = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? '$' + Math.round(v / 1e3) + 'K' : '$' + n0(v);
    const colorOf = name => COLORS[selected.indexOf(name) % COLORS.length];
    const ab = name => abbrevOf[name] || name;

    function scoreRow(name, y) { return scores.find(r => r.agency === name && r.year === +y) || null; }
    function detailYear(name, y) {
        const d = detail[slugOf[name]];
        return d ? (d.years || []).find(r => r.year === +y) || null : null;
    }
    function share(d, key) {
        const t = d && d.disposition && d.disposition.total;
        return t ? (d.disposition[key] || 0) / t * 100 : null;
    }
    function median(d, key) {
        const v = d && d.response_time ? num(d.response_time[key]) : null;
        return v ? v : null; // 0 days is a blank in the source reports
    }
    function rankOf(name, y) {
        const yr = scores.filter(r => r.year === +y && r.total_score !== null).sort((a, b) => b.total_score - a.total_score);
        const i = yr.findIndex(r => r.agency === name);
        return i < 0 ? null : { rank: i + 1, of: yr.length };
    }

    // Rows of the comparison table. Each cell shows one figure, with an optional second line
    // (sub) for the figure that belongs with it. Changes past +100% are said as doubled or N-fold.
    function change(a, b) {
        const r = a / b, c = (r - 1) * 100;
        if (r >= 2.95) return 'up ' + Math.round(r) + '-fold';
        if (r >= 2.05) return 'more than doubled';
        if (r >= 1.95) return 'doubled';
        return Math.abs(c) < 0.5 ? 'flat' : (c > 0 ? 'up ' : 'down ') + Math.abs(c).toFixed(1) + '%';
    }
    const rel = d => { const f = share(d, 'full_grants'), p = share(d, 'partial_grants'); return f === null ? null : f + p; };
    const decided = a => a ? (a.affirmed || 0) + (a.partially_reversed || 0) + (a.reversed || 0) : 0;
    const GROUPS = [
        { name: 'Workload', rows: [
            { label: 'Requests received', note: 'and processed', get: (s, d) => d ? num(d.received) : s && num(s.requests_received), fmt: n0,
              sub: (s, d) => { const v = d ? num(d.processed) : s && num(s.requests_processed); return v === null ? null : n0(v) + ' processed'; } },
            { label: 'Backlog at year end', note: 'and change from the year before', get: (s, d) => d ? num(d.backlog) : s && num(s.backlog), fmt: n0,
              sub: (s, d, n) => { const p = detailYear(n, +year - 1); return d && p && p.backlog ? change(d.backlog, p.backlog) + ' from FY' + (+year - 1) : null; } },
        ] },
        { name: 'Speed', rows: [
            { label: 'Median days to close', note: 'simple, then complex', get: (s, d) => median(d, 'simple_median'), fmt: v => n0(v) + (v === 1 ? ' day' : ' days'),
              sub: (s, d) => { const v = median(d, 'complex_median'); return v === null ? null : n0(v) + ' for complex'; } },
            { label: 'Closed within 20 working days', note: 'simple, then complex', get: (s) => s && num(s.simple_pct_u20), fmt: pct,
              sub: (s) => { const v = s && num(s.complex_pct_u20); return v === null ? null : pct(v) + ' of complex'; } },
        ] },
        { name: 'Outcomes, share of requests processed', rows: [
            { label: 'Records released', note: 'in full or in part', get: (s, d) => rel(d), fmt: pct,
              sub: (s, d) => { const f = share(d, 'full_grants'), p = share(d, 'partial_grants'); return f === null ? null : pct(f) + ' full, ' + pct(p) + ' part'; } },
            { label: 'Denied in full', note: 'and no records found', get: (s, d) => share(d, 'full_denials'), fmt: pct,
              sub: (s, d) => { const v = share(d, 'no_records'); return v === null ? null : pct(v) + ' no records'; } },
        ] },
        { name: 'Cost', rows: [
            { label: 'Total FOIA cost', note: 'and per request processed', get: (s, d) => d ? num(d.cost) : s && num(s.total_cost), fmt: money,
              sub: (s) => { const v = s && num(s.cost_per_request); return v === null ? null : '$' + n0(v) + ' per request'; } },
            { label: 'Litigation cost', note: 'and fees collected', get: (s, d) => d && num(d.litigation_cost), fmt: money,
              sub: (s, d) => { const v = d && num(d.fees_collected); return v === null ? null : money(v) + ' in fees'; } },
        ] },
        { name: 'Appeals', rows: [
            { label: 'Appeals received', note: 'per 100 requests processed', get: (s, d) => d && d.appeals ? num(d.appeals.received) : null, fmt: n0,
              sub: (s, d) => d && d.appeals && d.processed > 0 ? (d.appeals.received / d.processed * 100).toFixed(1) + ' per 100 requests' : null },
            { label: 'Decided appeals reversed', note: 'in whole or part, and appeals backlog', get: (s, d) => { const a = d && d.appeals, t = decided(a); return t ? ((a.partially_reversed || 0) + (a.reversed || 0)) / t * 100 : null; }, fmt: pct,
              sub: (s, d) => d && d.appeals && num(d.appeals.backlog) !== null ? n0(d.appeals.backlog) + ' appeals pending' : null },
        ] },
        { name: 'Data Glass score', rows: [
            { label: 'Data Glass score', note: 'out of 100, and rank', get: (s) => s && num(s.total_score), fmt: v => v.toFixed(1),
              sub: (s, d, n) => { const r = rankOf(n, year); return r ? 'rank ' + r.rank + ' of ' + r.of : null; } },
        ] },
    ];

    // Measures for the chart over time, in groups. Each reads one agency-year.
    const disp = key => (s, d) => share(d, key);
    const METRICS = [
        { g: 'Demand', id: 'received', label: 'Requests received', get: (s, d) => d && num(d.received), fmt: n0 },
        { g: 'Demand', id: 'processed', label: 'Requests processed', get: (s, d) => d && num(d.processed), fmt: n0 },
        { g: 'Demand', id: 'backlog', label: 'Backlog', get: (s, d) => d && num(d.backlog), fmt: n0 },
        { g: 'Processing time', id: 'smed', label: 'Median days, simple', get: (s, d) => median(d, 'simple_median'), fmt: v => n0(v) + ' days' },
        { g: 'Processing time', id: 'cmed', label: 'Median days, complex', get: (s, d) => median(d, 'complex_median'), fmt: v => n0(v) + ' days' },
        { g: 'Processing time', id: 'su20', label: 'Simple closed within 20 days', get: (s) => s && num(s.simple_pct_u20), fmt: pct, max: 100 },
        { g: 'Processing time', id: 'cu20', label: 'Complex closed within 20 days', get: (s) => s && num(s.complex_pct_u20), fmt: pct, max: 100 },
        { g: 'Outcomes', id: 'full', label: 'Released in full', get: disp('full_grants'), fmt: pct, max: 100 },
        { g: 'Outcomes', id: 'part', label: 'Released in part', get: disp('partial_grants'), fmt: pct, max: 100 },
        { g: 'Outcomes', id: 'denied', label: 'Denied in full', get: disp('full_denials'), fmt: pct, max: 100 },
        { g: 'Outcomes', id: 'norec', label: 'No records found', get: disp('no_records'), fmt: pct, max: 100 },
        { g: 'Financial', id: 'cost', label: 'Total cost', get: (s, d) => d && num(d.cost), fmt: money, cur: true },
        { g: 'Financial', id: 'cpr', label: 'Cost per request', get: (s) => s && num(s.cost_per_request), fmt: v => '$' + n0(v), cur: true },
        { g: 'Financial', id: 'proc', label: 'Processing cost', get: (s, d) => d && num(d.processing_cost), fmt: money, cur: true },
        { g: 'Financial', id: 'lit', label: 'Litigation cost', get: (s, d) => d && num(d.litigation_cost), fmt: money, cur: true },
        { g: 'Financial', id: 'fees', label: 'Fees collected', get: (s, d) => d && num(d.fees_collected), fmt: money, cur: true },
        { g: 'Appeals', id: 'appeals', label: 'Appeals received', get: (s, d) => d && d.appeals ? num(d.appeals.received) : null, fmt: n0 },
        { g: 'Appeals', id: 'aback', label: 'Appeals backlog', get: (s, d) => d && d.appeals ? num(d.appeals.backlog) : null, fmt: n0 },
        { g: 'Appeals', id: 'arev', label: 'Decided appeals reversed', get: (s, d) => { const a = d && d.appeals, t = decided(a); return t ? ((a.partially_reversed || 0) + (a.reversed || 0)) / t * 100 : null; }, fmt: pct, max: 100 },
        { g: 'Data Glass score', id: 'score', label: 'Data Glass score', get: (s) => s && num(s.total_score), fmt: v => v.toFixed(1), max: 100 },
    ];
    const MGROUPS = [...new Set(METRICS.map(m => m.g))];

    // ---------- URL ----------
    function readUrl() {
        const p = new URLSearchParams(location.search);
        const y = p.get('y');
        const a = (p.get('a') || '').split(',').map(x => x.trim()).filter(Boolean);
        const picked = a.map(x => nameOfSlug[x.toLowerCase()] || (names.includes(x) ? x : null)).filter(Boolean);
        const m = p.get('m');
        if (METRICS.some(x => x.id === m)) metric = m;
        return { y, picked: [...new Set(picked)].slice(0, MAX) };
    }
    function writeUrl() {
        const slugs = selected.map(n => slugOf[n]).filter(Boolean);
        const q = '?a=' + slugs.map(encodeURIComponent).join(',') + '&y=' + year + (metric !== 'received' ? '&m=' + metric : '');
        history.replaceState(null, '', location.pathname + q);
    }

    // ---------- Picking ----------
    function add(name) {
        if (!name || selected.includes(name) || selected.length >= MAX) return;
        selected.push(name); render();
    }
    function remove(name) { selected = selected.filter(n => n !== name); render(); }

    const input = $('cmp-search'), list = $('cmp-suggest');
    let matches = [], active = -1;
    function suggest() {
        const q = input.value.trim().toLowerCase();
        if (!q || selected.length >= MAX) { closeList(); return; }
        const starts = [], contains = [];
        names.forEach(n => {
            if (selected.includes(n)) return;
            const a = ab(n).toLowerCase(), l = n.toLowerCase();
            if (a.startsWith(q) || l.startsWith(q) || l.includes(' ' + q)) starts.push(n);
            else if (l.includes(q) || a.includes(q)) contains.push(n);
        });
        matches = starts.concat(contains).slice(0, 8);
        active = matches.length ? 0 : -1;
        if (!matches.length) {
            list.innerHTML = '<li class="cmp-none">No agency matches "' + esc(input.value.trim()) + '"</li>';
        } else {
            list.innerHTML = matches.map((n, i) => {
                const has = scoreRow(n, year);
                return `<li role="option" id="cmp-opt-${i}" data-i="${i}" aria-selected="${i === active}"><span>${esc(n)}</span> <em>${esc(ab(n))}${has ? '' : ', no FY' + year + ' data'}</em></li>`;
            }).join('');
        }
        list.hidden = false; input.setAttribute('aria-expanded', 'true');
        input.setAttribute('aria-activedescendant', active >= 0 ? 'cmp-opt-' + active : '');
    }
    function closeList() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    function highlight(i) {
        active = i;
        list.querySelectorAll('li[role=option]').forEach(li => li.setAttribute('aria-selected', String(+li.dataset.i === i)));
        input.setAttribute('aria-activedescendant', 'cmp-opt-' + i);
    }
    function choose(i) { if (matches[i]) { add(matches[i]); input.value = ''; closeList(); input.focus(); } }
    input.addEventListener('input', suggest);
    input.addEventListener('focus', suggest);
    input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown' && matches.length) { e.preventDefault(); if (list.hidden) suggest(); else highlight((active + 1) % matches.length); }
        else if (e.key === 'ArrowUp' && matches.length) { e.preventDefault(); highlight((active - 1 + matches.length) % matches.length); }
        else if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) choose(active); }
        else if (e.key === 'Escape') { closeList(); }
    });
    list.addEventListener('mousedown', e => { const li = e.target.closest('li[role=option]'); if (li) { e.preventDefault(); choose(+li.dataset.i); } });
    document.addEventListener('click', e => { if (!e.target.closest('.cmp-combo')) closeList(); });

    // Presets are worked out from the chosen year's data.
    function presets() {
        const yr = scores.filter(r => r.year === +year);
        const top = (key, k) => yr.filter(r => num(r[key]) !== null).sort((a, b) => b[key] - a[key]).slice(0, k || MAX).map(r => r.agency);
        const out = [
            { label: 'Most requests', list: top('requests_received') },
            { label: 'Most appeals', list: yr.map(r => r.agency).filter(n => { const d = detailYear(n, year); return d && d.appeals && d.appeals.received > 0; }).sort((a, b) => detailYear(b, year).appeals.received - detailYear(a, year).appeals.received).slice(0, MAX) },
            { label: 'Largest backlogs', list: top('backlog') },
        ];
        const anchor = selected[0] && scoreRow(selected[0], year);
        if (anchor && anchor.requests_received > 0) {
            const peers = yr.filter(r => r.agency !== anchor.agency && r.requests_received > 0)
                .sort((a, b) => Math.abs(Math.log(a.requests_received / anchor.requests_received)) - Math.abs(Math.log(b.requests_received / anchor.requests_received)))
                .slice(0, MAX - 1).map(r => r.agency);
            out.push({ label: 'Similar in size to ' + ab(anchor.agency), list: [anchor.agency].concat(peers) });
        }
        return out;
    }
    function renderPresets() {
        const ps = presets();
        $('cmp-presets').innerHTML = '<span class="cmp-lbl-inline">Or try</span>' + ps.map((p, i) =>
            `<button type="button" class="cmp-preset" data-i="${i}">${esc(p.label)}</button>`).join('');
        $('cmp-presets').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { selected = ps[+b.dataset.i].list.slice(0, MAX); render(); }));
    }

    // ---------- Table ----------
    function renderTable() {
        const thead = $('cmp-thead'), tbody = $('cmp-tbody');
        const cols = selected.length;
        let head = '<th class="cmp-th-label" scope="col"><span class="sr-only">Measure</span></th>';
        selected.forEach(n => {
            const s = scoreRow(n, year), slug = slugOf[n];
            const w = Explorer.awardsFor(awards, n, year);
            const link = slug ? `<a href="agency.html?a=${encodeURIComponent(slug)}" title="Open the ${esc(n)} profile">${esc(n)}</a>` : esc(n);
            head += `<th scope="col" class="cmp-col" style="--c:${colorOf(n)}">
                <div class="cmp-col-top"><span class="cmp-ab">${esc(ab(n))}</span>${w.length ? Explorer.trophy(w.map(x => x.label + ' FY' + x.year).join(', ')) : ''}
                <button type="button" class="cmp-x" data-n="${esc(n)}" aria-label="Remove ${esc(n)}">&times;</button></div>
                <div class="cmp-full">${link}</div>
                <div class="cmp-size">${s ? esc(String(s.size_category || '').replace(/\s*\(.*\)/, '')) : 'No FY' + year + ' data'}</div></th>`;
        });
        for (let k = cols; k < MAX; k++) head += `<th scope="col" class="cmp-col cmp-empty">${k === cols ? '<button type="button" class="cmp-slot">+ Add an agency</button>' : ''}</th>`;
        thead.innerHTML = head;
        thead.querySelectorAll('.cmp-x').forEach(b => b.addEventListener('click', () => remove(b.dataset.n)));
        const slot = thead.querySelector('.cmp-slot');
        if (slot) slot.addEventListener('click', () => { input.focus(); input.scrollIntoView({ block: 'center', behavior: 'smooth' }); });

        if (!cols) {
            tbody.innerHTML = `<tr><td class="loading-msg" colspan="${MAX + 1}">Add an agency above, or pick one of the suggestions, to start a comparison.</td></tr>`;
            return;
        }
        let html = '';
        GROUPS.forEach(g => {
            html += `<tr class="cmp-group"><th scope="rowgroup" colspan="${MAX + 1}"><span>${esc(g.name)}</span></th></tr>`;
            g.rows.forEach(m => {
                const vals = selected.map(n => { const v = m.get(scoreRow(n, year), detailYear(n, year), n); return (v === null || v === undefined || isNaN(v)) ? null : v; });
                html += `<tr><th scope="row">${esc(m.label)}${m.note ? `<span class="cmp-rnote">${esc(m.note)}</span>` : ''}</th>`;
                vals.forEach((v, i) => {
                    const n = selected[i], sub = m.sub ? m.sub(scoreRow(n, year), detailYear(n, year), n) : null;
                    if (v === null && !sub) { html += '<td class="cmp-na">-</td>'; return; }
                    html += `<td><span class="cmp-v">${v === null ? '-' : esc(m.fmt(v))}</span>${sub ? `<span class="cmp-sub">${esc(sub)}</span>` : ''}</td>`;
                });
                for (let k = cols; k < MAX; k++) html += '<td class="cmp-empty"></td>';
                html += '</tr>';
            });
        });
        tbody.innerHTML = html;
    }

    // ---------- Chart over time ----------
    function legendItems(type) { return selected.map(n => ({ label: ab(n), color: colorOf(n), type })); }
    function renderMetrics() {
        const g = METRICS.find(x => x.id === metric).g;
        $('cmp-mgroups').innerHTML = MGROUPS.map(x => `<button type="button" class="cmp-mg${x === g ? ' active' : ''}" data-g="${esc(x)}" aria-pressed="${x === g}">${esc(x)}</button>`).join('');
        const sub = METRICS.filter(x => x.g === g);
        $('cmp-metrics').innerHTML = sub.length > 1 ? sub.map(m => `<button type="button" class="cmp-preset${m.id === metric ? ' active' : ''}" data-m="${m.id}" aria-pressed="${m.id === metric}">${esc(m.label)}</button>`).join('') : '';
        $('cmp-mgroups').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { metric = METRICS.find(x => x.g === b.dataset.g).id; renderMetrics(); renderChart(); writeUrl(); }));
        $('cmp-metrics').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { metric = b.dataset.m; renderMetrics(); renderChart(); writeUrl(); }));
    }
    function renderChart() {
        if (timeChart) { timeChart.destroy(); timeChart = null; }
        const m = METRICS.find(x => x.id === metric);
        $('cmp-trend-title').textContent = m.label + ' over time';
        $('cmp-trend-note').textContent = m.id === 'score' ? 'The Data Glass score is this site\'s summary of the reported figures, not an official rating.' : (m.id === 'smed' || m.id === 'cmed') ? 'A median of 0 days is a blank in the source reports and is left out.' : '';
        $('cmp-time-legend').innerHTML = selected.length ? Explorer.legendHtml(legendItems('line'), true) : '';
        if (!selected.length) return;
        const years = [...new Set(scores.map(r => r.year))].sort((a, b) => a - b);
        const t = Explorer.baseChartOptions({
            plugins: {
                legend: { display: false },
                tooltip: Object.assign({}, Explorer.baseChartOptions().plugins.tooltip, {
                    callbacks: { title: it => 'FY' + it[0].label, label: c => ' ' + c.dataset.label + ': ' + (c.raw === null ? 'no data' : m.fmt(c.raw)) }
                })
            },
            scales: {
                x: { ticks: { color: '#4A5568', maxRotation: 0, autoSkip: true, callback: function (v) { const l = this.getLabelForValue(v); return (this.chart.width / years.length) < 58 ? "'" + String(l).slice(2) : 'FY' + l; } }, grid: { display: false } },
                y: { min: 0, max: m.max, ticks: { color: '#4A5568', maxTicksLimit: 6, callback: v => m.max === 100 && m.id !== 'score' ? v + '%' : (m.cur ? '$' : '') + (v >= 1e6 ? (v / 1e6) + 'M' : v >= 1e3 ? (v / 1e3) + 'K' : v) }, grid: { color: '#EEF1F5' } }
            }
        });
        timeChart = new Chart($('cmp-time'), {
            type: 'line',
            data: {
                labels: years,
                datasets: selected.map(n => ({
                    label: ab(n), borderColor: colorOf(n), backgroundColor: colorOf(n), borderWidth: 2.25, tension: 0.2, spanGaps: true,
                    pointRadius: years.map(y => y === +year ? 5 : 2.5), pointHoverRadius: 6,
                    data: years.map(y => m.get(scoreRow(n, y), detailYear(n, y)))
                }))
            },
            options: t
        });
    }

    function render() {
        year = $('cmp-year-select').value;
        $('cmp-count').textContent = selected.length + ' of ' + MAX + ' chosen';
        input.disabled = selected.length >= MAX;
        input.placeholder = selected.length >= MAX ? 'Remove an agency to add another' : 'Type a name or abbreviation, e.g. EPA';
        renderPresets(); renderTable(); renderMetrics(); renderChart(); writeUrl();
    }

    $('cmp-year-select').addEventListener('change', render);
    $('cmp-copy').addEventListener('click', () => {
        const b = $('cmp-copy');
        const done = ok => { b.textContent = ok ? 'Link copied' : 'Copy the address bar to share'; setTimeout(() => { b.textContent = 'Copy link to this comparison'; }, 2200); };
        if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(() => done(true), () => done(false)); else done(false);
    });

    Promise.all([Explorer.loadAgencyScores(), Explorer.loadAgencyDetail(), Explorer.loadAwards().catch(() => ({}))]).then(([rows, det, aw]) => {
        scores = rows; detail = det; awards = aw || {};
        Object.values(det).forEach(a => { slugOf[a.agency] = a.slug; nameOfSlug[a.slug] = a.agency; if (a.abbrev) abbrevOf[a.agency] = a.abbrev; });
        rows.forEach(r => { if (r.abbrev && !abbrevOf[r.agency]) abbrevOf[r.agency] = r.abbrev; });
        names = [...new Set(rows.map(r => r.agency))].sort();
        const years = [...new Set(rows.map(r => r.year))].sort((a, b) => b - a);
        const url = readUrl();
        $('cmp-year-select').innerHTML = years.map(y => `<option value="${y}">FY${y}</option>`).join('');
        if (url.y && years.includes(+url.y)) $('cmp-year-select').value = url.y;
        selected = url.picked.length ? url.picked : DEFAULTS.filter(n => names.includes(n));
        render();
    }).catch(() => { $('cmp-tbody').innerHTML = '<tr><td class="loading-msg">The comparison data could not be loaded. Refresh the page to try again.</td></tr>'; });
})();
