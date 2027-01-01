/* rankings.html page script (rebuilt Dec 31, 2026). Every agency on one scale first, then
   recognition (awards and size-group leaders), the busiest agencies, the biggest movers,
   one-measure leaders and the full table. The year selector drives everything, and every
   sentence is written from the data. No inline scripts (Content-Security-Policy). */
(function () {
    Explorer.initChrome('rankings');
    const esc = Explorer.esc, MC = Explorer.METRIC_COLORS;
    const TICK = { color: '#4A5568', font: { size: 12.5 } };
    const n = v => Math.round(v || 0).toLocaleString('en-US');
    const med = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const base = () => { const b = Explorer.baseChartOptions(); b.plugins.legend = { display: false }; return b; };

    // The seven scoring categories and the fields that make them up (maximum points in brackets
    // on the methodology page). Checked Dec 31, 2026: the fields add up to total_score on every row.
    const CATS = [
        { k: 'Processing time', max: 30, f: r => r.processing_time_pts },
        { k: 'Backlog management', max: 30, f: r => (r.bpi_pts || 0) + (r.persistence_pts || 0) + (r.backlog_volume_pts || 0) },
        { k: 'Cost efficiency', max: 15, f: r => (r.cost_pts || 0) + (r.litigation_pts || 0) },
        { k: 'Appeals', max: 10, f: r => (r.appeal_rate_pts || 0) + (r.appeals_backlog_pts || 0) },
        { k: 'Fee collection', max: 5, f: r => r.fee_collection_pts },
        { k: 'Staff efficiency', max: 5, f: r => r.staff_efficiency_pts },
        { k: 'Data quality', max: 5, f: r => r.quality_pts }
    ];
    // Size groups, smallest first. FY2013 to FY2024 use the first scheme, FY2025 the second.
    const SIZE_ORDER = ['Very Small (1-99)', 'Micro (1-50)', 'Small (100-1K)', 'Small (51-500)', 'Medium (1K-10K)', 'Medium (501-2.5K)', 'Large (10K+)', 'Large (2.5K+)'];
    const sizeShort = s => s.replace(/\s*\(.*\)$/, '');
    const sizeRange = s => { const m = /\((.*)\)/.exec(s); if (!m) return ''; const v = m[1].replace(/K/g, ',000').replace('2.5,000', '2,500');
        return v.endsWith('+') ? `${v.slice(0, -1)} or more requests` : `${v.replace('-', ' to ')} requests`; };

    let all = [], awards = {}, slugs = {}, lb = {};
    let year, cur = [], prevMap = {}, sorted = [], groups = [];
    let swarm, busyChart, movesChart, picked = null;
    let sortKey = 'total_score', sortDir = -1;

    function link(agency, abbrev, label) {
        const slug = slugs[agency] || slugs[abbrev];
        return slug ? `<a href="agency.html?a=${encodeURIComponent(slug)}" title="${esc(agency)}">${esc(label)}</a>` : `<span title="${esc(agency)}">${esc(label)}</span>`;
    }

    // ---------- Intro ----------
    function renderIntro() {
        document.querySelectorAll('.rk-yr').forEach(e => e.textContent = year);
        document.querySelectorAll('.rk-pyr').forEach(e => e.textContent = year - 1);
        const m = med(cur.map(r => r.total_score));
        const gm = groups.map(g => ({ g, m: med(cur.filter(r => r.size_category === g).map(r => r.total_score)) }));
        const small = gm[0], large = gm[gm.length - 1];
        const prevScores = Object.values(prevMap).map(r => r.total_score);
        const pm = prevScores.length ? med(prevScores) : null;
        set('rk-lede', `${cur.length} parent agencies were scored out of 100. The median agency scored <strong>${m.toFixed(1)}</strong>${pm !== null ? `, ${m < pm ? 'down' : 'up'} from ${pm.toFixed(1)} in FY${year - 1}` : ''}. ` +
            (small && large && small.m > large.m ? `Smaller agencies tend to score higher: the median ${sizeShort(small.g).toLowerCase()} agency scored ${small.m.toFixed(1)}, the median ${sizeShort(large.g).toLowerCase()} agency ${large.m.toFixed(1)}.` : ''));
    }

    // ---------- Every agency on one scale ----------
    function renderSwarm() {
        const gi = Object.fromEntries(groups.map((g, i) => [g, i]));
        const wrap = document.getElementById('rk-swarm').parentElement;
        const scale = wrap.clientWidth < 560 ? 0.6 : 1;
        const inGroups = cur.filter(r => gi[r.size_category] !== undefined);
        // Spread dots vertically inside their row (golden-ratio steps, so the layout is stable).
        const pts = inGroups.map((r, i) => { const rr = (3 + Math.sqrt(r.requests_received || 0) / 55) * scale; return { x: r.total_score, y: gi[r.size_category] + ((i * 0.618) % 1 - 0.5) * 0.56, r: rr, base: rr, a: r }; });
        const colors = () => pts.map(p => p.a.agency === picked ? 'rgba(194,24,91,0.9)' : 'rgba(91,138,196,0.55)');
        const o = base();
        o.scales.x = { min: 0, max: 100, title: { display: true, text: 'Score out of 100', color: '#4A5568', font: { size: 12.5, weight: '600' } }, ticks: TICK, grid: { color: '#EEF1F5' } };
        o.scales.y = { min: -0.6, max: groups.length - 0.4, reverse: true, grid: { display: false }, ticks: Object.assign({}, TICK, { stepSize: 1, callback: v => groups[v] ? sizeShort(groups[v]) : '' }) };
        o.interaction = { mode: 'nearest', intersect: true };
        o.plugins.tooltip = Object.assign({}, o.plugins.tooltip, { callbacks: { title: () => '', label: c => ` ${pts[c.dataIndex].a.agency}: ${pts[c.dataIndex].a.total_score.toFixed(1)}` } });
        o.onClick = (e, els) => { if (els.length) pick(pts[els[0].index].a.agency); };
        o.onHover = (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; };
        if (swarm) swarm.destroy();
        swarm = new Chart(document.getElementById('rk-swarm'), { type: 'bubble', data: { datasets: [{ data: pts, backgroundColor: colors(), borderColor: 'rgba(27,54,93,0.45)', borderWidth: 1 }] }, options: o });
        // The selected agency's dot is raspberry and at least 8px, so small agencies are easy to find.
        swarm.$recolor = () => { pts.forEach(p => { p.r = p.a.agency === picked ? Math.max(p.base, 8 * scale + 2) : p.base; }); swarm.data.datasets[0].backgroundColor = colors(); swarm.update('none'); };
        const sel = document.getElementById('rk-pick');
        sel.innerHTML = [...cur].sort((a, b) => a.agency.localeCompare(b.agency)).map(r => `<option value="${esc(r.agency)}">${esc(r.agency)}</option>`).join('');
    }

    function pick(name) {
        const r = cur.find(x => x.agency === name) || sorted[0];
        if (!r) return;
        picked = r.agency;
        document.getElementById('rk-pick').value = r.agency;
        const p = prevMap[r.agency], rank = sorted.indexOf(r) + 1;
        set('rk-name', link(r.agency, r.abbrev, r.agency));
        set('rk-meta', `${esc(sizeShort(r.size_category || ''))}, ${n(r.requests_received)} requests received, ranked ${rank} of ${cur.length}`);
        set('rk-total', `${r.total_score.toFixed(1)} <small>of 100${p ? `, ${r.total_score >= p.total_score ? 'up' : 'down'} ${Math.abs(r.total_score - p.total_score).toFixed(1)} from FY${year - 1}` : ''}</small>`);
        set('rk-rows', CATS.map(c => { const v = c.f(r) || 0;
            return `<div class="rk-row"><span>${c.k}</span><b>${+v.toFixed(1)} / ${c.max}</b></div><div class="rk-bar"><span style="width:${Math.min(100, 100 * v / c.max)}%"></span></div>`; }).join(''));
        if (swarm) swarm.$recolor();
    }

    // ---------- Recognition ----------
    function renderAwards() {
        const a = awards[year] || {};
        const cards = [
            { k: 'Top performer', list: a.top_performer, v: w => `${w.value} points` },
            { k: 'Most improved', list: a.most_improved, v: w => `up ${w.value} points from FY${year - 1}` },
            { k: 'Backlog buster', list: a.backlog_buster, v: w => `backlog cut ${w.value}%` },
            { k: 'Fastest processor', list: a.fastest_processor, v: w => `${w.value}% of simple requests closed within 20 days` }
        ].filter(c => c.list && c.list.length);
        set('rk-awards', cards.map(c => {
            const names = c.list.length > 3
                ? `<p class="rk-aw-name">${c.list.length} agencies tied</p><p class="rk-aw-tie">${c.list.map(w => link(w.agency, w.abbrev, w.abbrev || w.agency)).join(', ')}</p>`
                : c.list.map(w => `<p class="rk-aw-name">${link(w.agency, w.abbrev, w.agency)}</p>`).join('');
            return `<div class="rk-aw"><div class="rk-aw-k">${c.k}</div>${names}<div class="rk-aw-v">${esc(c.v(c.list[0]))}</div></div>`;
        }).join(''));

        set('rk-peers-p', `Agencies are compared with others of similar size, by requests received, because an agency answering a few dozen requests and a department answering hundreds of thousands face different work.`);
        set('rk-peers', groups.slice().reverse().map(g => {
            const rows = sorted.filter(r => r.size_category === g);
            return `<div class="rk-peer"><h4>${esc(sizeShort(g))}</h4><div class="rk-sz">${esc(sizeRange(g))}, ${rows.length} agencies</div><ol>` +
                rows.slice(0, 5).map(r => `<li><span class="rk-pn">${link(r.agency, r.abbrev, r.agency)}</span><b>${r.total_score.toFixed(1)}</b><span class="rk-pb"><span style="width:${r.total_score}%"></span></span></li>`).join('') + '</ol></div>';
        }).join(''));
    }

    // ---------- Busiest agencies ----------
    function renderBusy() {
        const sec = document.getElementById('rk-busy');
        const big = cur.filter(r => (r.requests_received || 0) >= 10000).sort((a, b) => b.total_score - a.total_score);
        if (big.length < 3) { sec.hidden = true; return; }
        sec.hidden = false;
        const m = med(cur.map(r => r.total_score)), bm = med(big.map(r => r.total_score));
        const tot = cur.reduce((s, r) => s + (r.requests_received || 0), 0), bigTot = big.reduce((s, r) => s + r.requests_received, 0);
        const most = [...big].sort((a, b) => b.requests_received - a.requests_received)[0];
        set('rk-busy-h', `The busiest agencies score ${bm < m ? 'below' : 'above'} the median`);
        set('rk-busy-p', `${big.length} agencies received at least 10,000 requests in FY${year} and together handled <strong>${Math.round(100 * bigTot / tot)}%</strong> of all requests. Their median score was ${bm.toFixed(1)}, against ${m.toFixed(1)} for all agencies. ${esc(most.abbrev || most.agency)}, which received ${Math.round(100 * most.requests_received / tot)}% of all requests, scored ${most.total_score.toFixed(1)}; ${esc(big[0].abbrev || big[0].agency)} led the group with ${big[0].total_score.toFixed(1)}.`);
        document.querySelector('.rk-busy-wrap').style.height = Math.max(260, big.length * 26 + 50) + 'px';
        const o = base(); o.indexAxis = 'y';
        o.scales.x = { min: 0, max: 100, ticks: TICK, grid: { color: '#EEF1F5' } };
        o.scales.y = { grid: { display: false }, ticks: TICK };
        o.plugins.tooltip = Object.assign({}, o.plugins.tooltip, { callbacks: { title: it => big[it[0].dataIndex].agency, label: c => ` Score ${c.parsed.x.toFixed(1)}, ${n(big[c.dataIndex].requests_received)} requests received` } });
        if (busyChart) busyChart.destroy();
        busyChart = new Chart(document.getElementById('rk-busy-chart'), { type: 'bar',
            data: { labels: big.map(r => r.abbrev || r.agency), datasets: [{ data: big.map(r => r.total_score), backgroundColor: big.map(r => r.total_score >= m ? MC.processed : '#A9B6C8'), borderRadius: 3, maxBarThickness: 20 }] }, options: o });
    }

    // ---------- Movers ----------
    function renderMoves() {
        const sec = document.getElementById('rk-moves');
        const moves = cur.filter(r => prevMap[r.agency]).map(r => ({ r, d: r.total_score - prevMap[r.agency].total_score })).sort((a, b) => b.d - a.d);
        if (moves.length < 10) { sec.hidden = true; return; }
        sec.hidden = false;
        const mv = [...moves.slice(0, 5), ...moves.slice(-5)], up = moves[0], dn = moves[moves.length - 1];
        const smallShare = Math.round(100 * mv.filter(m => (m.r.requests_received || 0) <= 500).length / mv.length);
        set('rk-moves-p', `${esc(up.r.agency)} gained the most, ${up.d.toFixed(1)} points (${prevMap[up.r.agency].total_score.toFixed(1)} in FY${year - 1} to ${up.r.total_score.toFixed(1)} in FY${year}). ${esc(dn.r.agency)} fell the most, ${Math.abs(dn.d).toFixed(1)} points.${smallShare >= 60 ? ' Most of the biggest swings are at small agencies, where a handful of requests can move a score a long way.' : ''}`);
        const o = base(); o.indexAxis = 'y';
        o.scales.x = { ticks: TICK, grid: { color: c => c.tick.value === 0 ? '#9AA7B8' : '#EEF1F5' } };
        o.scales.y = { grid: { display: false }, ticks: TICK };
        o.plugins.tooltip = Object.assign({}, o.plugins.tooltip, { callbacks: { title: it => mv[it[0].dataIndex].r.agency, label: c => ` ${prevMap[mv[c.dataIndex].r.agency].total_score.toFixed(1)} to ${mv[c.dataIndex].r.total_score.toFixed(1)} (${c.parsed.x > 0 ? '+' : ''}${c.parsed.x.toFixed(1)})` } });
        if (movesChart) movesChart.destroy();
        movesChart = new Chart(document.getElementById('rk-moves-chart'), { type: 'bar',
            data: { labels: mv.map(m => m.r.abbrev || m.r.agency), datasets: [{ data: mv.map(m => +m.d.toFixed(1)), backgroundColor: mv.map(m => m.d > 0 ? MC.grant : MC.backlog), borderRadius: 3, maxBarThickness: 18 }] }, options: o });
    }

    // ---------- Who leads on one measure ----------
    // A median of 0 days is treated as missing (it is how blank values came through), so it
    // cannot top "fastest". Agencies under 150 requests are left out so a handful of requests
    // cannot top a list.
    const FLOOR = 150;
    const QS = [
        { k: 'Fastest simple requests', f: r => r.simple_median > 0 ? r.simple_median : null, fmt: v => `${v} ${v === 1 ? "day" : "days"} median`, dir: 1 },
        { k: 'Most records released', f: r => r.grant_rate, fmt: v => `${v.toFixed(1)}% got records`, dir: -1 },
        { k: 'Fewest full denials', f: r => r.full_denial_rate, fmt: v => `${v.toFixed(1)}% fully denied`, dir: 1 },
        { k: 'Lowest cost per request', f: r => r.cost_per_request > 0 ? r.cost_per_request : null, fmt: v => Explorer.fmtCurrency(v), dir: 1 }
    ];
    let qi = 0;
    function renderQ() {
        set('rk-qs', QS.map((q, i) => `<button type="button" class="rk-qb${i === qi ? ' on' : ''}" data-i="${i}">${q.k}</button>`).join(''));
        document.querySelectorAll('.rk-qb').forEach(b => b.addEventListener('click', () => { qi = +b.dataset.i; renderQ(); }));
        const q = QS[qi], rows = (lb[year] || []).filter(r => (r.received || 0) >= FLOOR && q.f(r) !== null && q.f(r) !== undefined);
        set('rk-q-note', `Agencies that received at least ${FLOOR} requests in FY${year} (${rows.length} agencies).`);
        set('rk-q-list', rows.sort((a, b) => q.dir * (q.f(a) - q.f(b))).slice(0, 5).map(r =>
            `<li><span class="rk-pn">${link(r.agency, r.abbrev, r.agency)}</span><b>${esc(q.fmt(q.f(r)))}</b></li>`).join('') || '<li>Not enough data for this year.</li>');
    }

    // ---------- Table ----------
    function renderTable() {
        const size = document.getElementById('size-select').value;
        const rows = cur.filter(r => size === 'ALL' || r.size_category === size).sort((a, b) => (a[sortKey] > b[sortKey] ? 1 : -1) * sortDir);
        const tbody = document.getElementById('rankings-tbody');
        if (!rows.length) { tbody.innerHTML = '<tr><td colspan="6" class="loading-msg">No scored agencies for this selection.</td></tr>'; return; }
        tbody.innerHTML = rows.map((r, i) => `<tr>
            <td><span class="rank-badge ${i < 3 ? 'top3' : ''}">${i + 1}</span></td>
            <td>${link(r.agency, r.abbrev, r.agency)} <span style="color:#8A96A8;">(${esc(r.abbrev || '')})</span></td>
            <td>${esc(sizeShort(r.size_category || '-'))}</td>
            <td>${Explorer.fmtNum(r.requests_processed)}</td>
            <td>${Explorer.fmtNum(r.backlog)}</td>
            <td><span class="score-pill ${Explorer.scoreClass(r.total_score)}">${r.total_score}</span></td></tr>`).join('');
    }
    document.querySelectorAll('#rankings-table thead th[data-key]').forEach(th => th.addEventListener('click', () => {
        const key = th.dataset.key;
        if (sortKey === key) sortDir *= -1; else { sortKey = key; sortDir = key === 'agency' || key === 'size_category' ? 1 : -1; }
        document.querySelectorAll('#rankings-table thead th').forEach(x => x.classList.remove('sorted'));
        th.classList.add('sorted'); renderTable();
    }));

    function renderYear() {
        year = +document.getElementById('year-select').value;
        cur = all.filter(r => r.year === year && r.total_score !== null);
        prevMap = Object.fromEntries(all.filter(r => r.year === year - 1 && r.total_score !== null).map(r => [r.agency, r]));
        sorted = [...cur].sort((a, b) => b.total_score - a.total_score);
        groups = SIZE_ORDER.filter(g => cur.some(r => r.size_category === g));
        const sizeSel = document.getElementById('size-select');
        sizeSel.innerHTML = '<option value="ALL">All sizes</option>' + groups.map(g => `<option value="${esc(g)}">${esc(sizeShort(g))} (${esc(sizeRange(g))})</option>`).join('');
        renderIntro(); renderSwarm(); pick(picked && cur.some(r => r.agency === picked) ? picked : sorted[0] && sorted[0].agency);
        renderAwards(); renderBusy(); renderMoves(); renderQ(); renderTable();
    }

    Promise.all([Explorer.loadAgencyScores(), Explorer.loadAwards(), Explorer.loadSlugMap(), fetch('data/leaderboards.json').then(r => r.json())]).then(([rows, aw, sm, lbd]) => {
        all = rows; awards = aw; slugs = sm; lb = lbd;
        const years = [...new Set(rows.map(r => r.year))].sort((a, b) => b - a);
        const ys = document.getElementById('year-select');
        ys.innerHTML = years.map(y => `<option value="${y}">FY${y}</option>`).join('');
        ys.addEventListener('change', renderYear);
        document.getElementById('rk-pick').addEventListener('change', e => pick(e.target.value));
        document.getElementById('size-select').addEventListener('change', renderTable);
        renderYear();
    });
})();
