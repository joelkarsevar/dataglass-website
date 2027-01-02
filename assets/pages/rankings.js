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

    let all = [], awards = {}, slugs = {};
    let year, cur = [], prevMap = {}, sorted = [], groups = [];
    let swarm, busyChart, movesChart, picked = null;
    let sortKey = 'total_score', sortDir = -1;

    // Trophy after an agency that won any award in the selected year.
    const won = agency => Explorer.awardsFor(awards, agency, year);
    const cup = agency => { const w = won(agency); return w.length ? Explorer.trophy(w.map(x => x.label).join(', ') + ', FY' + year) : ''; };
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
        // Key for dot size: radius grows with the square root of requests received, so a dot's
        // area is roughly in proportion to its volume.
        const keyR = v => (3 + Math.sqrt(v) / 55) * scale;
        set('rk-sizekey', '<span class="rk-sk-label">Dot size shows requests received:</span>' + [1000, 100000, 1000000].map(v => {
            const r = keyR(v), d = Math.ceil(r * 2 + 2);
            return `<span class="rk-sk-item"><svg width="${d}" height="${d}" aria-hidden="true"><circle cx="${d / 2}" cy="${d / 2}" r="${r}" fill="rgba(91,138,196,0.55)" stroke="rgba(27,54,93,0.45)"/></svg>${v >= 1e6 ? '1 million' : n(v)}</span>`;
        }).join(''));
        const sel = document.getElementById('rk-pick');
        sel.innerHTML = [...cur].sort((a, b) => a.agency.localeCompare(b.agency)).map(r => `<option value="${esc(r.agency)}">${esc(r.agency)}</option>`).join('');
    }

    function pick(name) {
        const r = cur.find(x => x.agency === name) || sorted[0];
        if (!r) return;
        picked = r.agency;
        document.getElementById('rk-pick').value = r.agency;
        const p = prevMap[r.agency], rank = sorted.indexOf(r) + 1;
        set('rk-name', link(r.agency, r.abbrev, r.agency) + cup(r.agency));
        const w = won(r.agency);
        set('rk-awardline', w.length ? w.map(x => `<span class="ex-award-tag">${Explorer.trophy(x.label)}${esc(x.label)}, FY${year}</span>`).join('') : '');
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
            return `<div class="rk-aw"><div class="rk-aw-k">${Explorer.trophy(c.k)}${c.k}</div>${names}<div class="rk-aw-v">${esc(c.v(c.list[0]))}</div></div>`;
        }).join(''));

        set('rk-peers-p', `Agencies are compared with others of similar size, by requests received, because an agency answering a few dozen requests and a department answering hundreds of thousands face different work.`);
        set('rk-peers', groups.slice().reverse().map(g => {
            const rows = sorted.filter(r => r.size_category === g);
            return `<div class="rk-peer"><h4>${esc(sizeShort(g))}</h4><div class="rk-sz">${esc(sizeRange(g))}, ${rows.length} agencies</div><ol>` +
                rows.slice(0, 5).map(r => `<li><span class="rk-pn">${link(r.agency, r.abbrev, r.agency)}${cup(r.agency)}</span><b>${r.total_score.toFixed(1)}</b><span class="rk-pb"><span style="width:${r.total_score}%"></span></span></li>`).join('') + '</ol></div>';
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
        // Dumbbell: a grey dot for last year's score, a colored dot for this year's, joined by a
        // line, on the same 0 to 100 scale as the rest of the page.
        const labels = mv.map(m => m.r.abbrev || m.r.agency);
        const col = mv.map(m => m.d > 0 ? MC.grant : MC.backlog);
        document.querySelector('.rk-moves-wrap').style.height = (mv.length * 34 + 60) + 'px';
        const o = base(); o.indexAxis = 'y';
        o.scales.x = { min: 0, max: 100, ticks: TICK, grid: { color: '#EEF1F5' }, title: { display: true, text: 'Score out of 100', color: '#4A5568', font: { size: 12.5, weight: '600' } } };
        o.scales.y = { grid: { display: false }, ticks: TICK };
        o.plugins.tooltip = Object.assign({}, o.plugins.tooltip, { filter: it => it.datasetIndex === 2, callbacks: { title: it => mv[it[0].dataIndex].r.agency,
            label: c => { const m = mv[c.dataIndex]; return ` FY${year - 1}: ${prevMap[m.r.agency].total_score.toFixed(1)}, FY${year}: ${m.r.total_score.toFixed(1)} (${m.d > 0 ? '+' : ''}${m.d.toFixed(1)})`; } } });
        if (movesChart) movesChart.destroy();
        movesChart = new Chart(document.getElementById('rk-moves-chart'), { type: 'bar', data: { labels, datasets: [
            { type: 'bar', data: mv.map(m => [prevMap[m.r.agency].total_score, m.r.total_score]), backgroundColor: col.map(c => c + '66'), barThickness: 4, borderSkipped: false },
            { type: 'line', showLine: false, data: mv.map(m => prevMap[m.r.agency].total_score), pointRadius: 6, pointHoverRadius: 6, pointBackgroundColor: '#fff', pointBorderColor: '#8A96A8', pointBorderWidth: 2 },
            { type: 'line', showLine: false, data: mv.map(m => m.r.total_score), pointRadius: 7, pointHoverRadius: 8, pointBackgroundColor: col, pointBorderColor: col } ] }, options: o });
        const lg = document.getElementById('rk-moves-legend');
        if (!lg) document.querySelector('.rk-moves-wrap').insertAdjacentHTML('beforebegin', `<div id="rk-moves-legend">${Explorer.legendHtml([{ label: 'FY' + (year - 1) + ' score', color: '#8A96A8', type: 'ring' }, { label: 'Gained points', color: MC.grant, type: 'dot' }, { label: 'Lost points', color: MC.backlog, type: 'dot' }], true)}</div>`);
        else lg.innerHTML = Explorer.legendHtml([{ label: 'FY' + (year - 1) + ' score', color: '#8A96A8', type: 'ring' }, { label: 'Gained points', color: MC.grant, type: 'dot' }, { label: 'Lost points', color: MC.backlog, type: 'dot' }], true);
    }

    // ---------- Table ----------
    function renderTable() {
        const size = document.getElementById('size-select').value;
        const rows = cur.filter(r => size === 'ALL' || r.size_category === size).sort((a, b) => (a[sortKey] > b[sortKey] ? 1 : -1) * sortDir);
        const tbody = document.getElementById('rankings-tbody');
        if (!rows.length) { tbody.innerHTML = '<tr><td colspan="6" class="loading-msg">No scored agencies for this selection.</td></tr>'; return; }
        tbody.innerHTML = rows.map((r, i) => `<tr>
            <td><span class="rank-badge ${i < 3 ? 'top3' : ''}">${i + 1}</span></td>
            <td>${link(r.agency, r.abbrev, r.agency)} <span style="color:#8A96A8;">(${esc(r.abbrev || '')})</span>${cup(r.agency)}</td>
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
        renderAwards(); renderBusy(); renderMoves(); renderTable();
    }

    Promise.all([Explorer.loadAgencyScores(), Explorer.loadAwards(), Explorer.loadSlugMap()]).then(([rows, aw, sm]) => {
        all = rows; awards = aw; slugs = sm;
        const years = [...new Set(rows.map(r => r.year))].sort((a, b) => b - a);
        const ys = document.getElementById('year-select');
        ys.innerHTML = years.map(y => `<option value="${y}">FY${y}</option>`).join('');
        ys.addEventListener('change', renderYear);
        document.getElementById('rk-pick').addEventListener('change', e => pick(e.target.value));
        document.getElementById('size-select').addEventListener('change', renderTable);
        renderYear();
        // Links such as overview.html's "See agencies" land on the table; the charts above it were not drawn yet when the browser first jumped.
        if (location.hash === '#agencies') requestAnimationFrame(() => document.getElementById('agencies').scrollIntoView());
    });
})();
