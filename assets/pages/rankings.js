/* rankings.html page script. Moved out of the HTML so the Content-Security-Policy does not need 'unsafe-inline'. Loaded with ?v= cache-busting. */
            (function() {
                Explorer.initChrome('rankings');
                let allRows = [];
                let awardsData = {};
                let slugs = {};
                let sortKey = 'total_score';
                let sortDir = -1;
                const esc = Explorer.esc;

                // Profile link for an agency, or plain text when it has no profile
                // (agency_detail.json is keyed by short slugs such as "va", "doj").
                function agencyLink(agency, abbrev, label, cls, style) {
                    const slug = slugs[agency] || slugs[abbrev];
                    const attrs = `${cls ? ` class="${cls}"` : ''}${style ? ` style="${style}"` : ''} title="${esc(agency)}"`;
                    return slug
                        ? `<a href="agency.html?a=${encodeURIComponent(slug)}"${attrs}>${esc(label)}</a>`
                        : `<span${attrs}>${esc(label)}</span>`;
                }

                document.getElementById('size-info-trigger').addEventListener('click', () => {
                    const panel = document.getElementById('size-legend-panel');
                    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
                });

                const ICONS = {
                    trophy: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4z"/><path d="M7 5H4a1 1 0 0 0-1 1 5 5 0 0 0 4 5M17 5h3a1 1 0 0 1 1 1 5 5 0 0 1-4 5"/></svg>',
                    trend: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 17 9 11 13 15 21 6"/><polyline points="15 6 21 6 21 12"/></svg>',
                    folder: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>',
                    bolt: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
                };

                function renderAwards(yr) {
                    const a = awardsData[yr];
                    document.getElementById('awards-year-label').textContent = yr;
                    const box = document.getElementById('awards-row');
                    if (!a) { box.innerHTML = ''; return; }

                    const categories = [
                        { icon: ICONS.trophy, label: 'Top Performer', list: a.top_performer, suffix: '' },
                        { icon: ICONS.trend, label: 'Most Improved (YoY)', list: a.most_improved, suffix: ' pts' },
                        { icon: ICONS.folder, label: 'Backlog Buster', list: a.backlog_buster, suffix: '% reduced' },
                        { icon: ICONS.bolt, label: 'Fastest Processor', list: a.fastest_processor, suffix: '% \u226420 days' },
                    ].filter(c => c.list && c.list.length);

                    box.innerHTML = categories.map(c => `
                        <div class="award-card">
                            <div class="award-icon">${c.icon}</div>
                            <div class="award-label">${c.label}${c.list.length > 1 ? ' (' + c.list.length + '-way tie)' : ''}</div>
                            <div class="award-winners">
                                ${c.list.map(w => agencyLink(w.agency, w.abbrev, w.abbrev || w.agency, 'award-winner-link')).join('')}
                            </div>
                            <div class="award-value">${c.list[0].value}${c.suffix}</div>
                        </div>
                    `).join('');
                }

                function render() {
                    const yr = document.getElementById('year-select').value;
                    const size = document.getElementById('size-select').value;
                    let rows = allRows.filter(r => String(r.year) === yr && (size === 'ALL' || r.size_category === size));
                    rows = rows.filter(r => r.total_score !== null);
                    rows.sort((a,b) => (a[sortKey] > b[sortKey] ? 1 : -1) * sortDir);

                    renderAwards(yr);

                    const tbody = document.getElementById('rankings-tbody');
                    if (!rows.length) {
                        tbody.innerHTML = '<tr><td colspan="6" class="loading-msg">No scored agencies for this selection.</td></tr>';
                        return;
                    }
                    tbody.innerHTML = rows.map((r, i) => `
                        <tr>
                            <td><span class="rank-badge ${i<3 ? 'top3' : ''}">${i+1}</span></td>
                            <td>${agencyLink(r.agency, r.abbrev, r.agency, '', 'color:#1B365D;text-decoration:none;font-weight:600;')} <span style="color:#999;">(${esc(r.abbrev || '')})</span></td>
                            <td>${esc(r.size_category || '-')}</td>
                            <td>${Explorer.fmtNum(r.requests_processed)}</td>
                            <td>${Explorer.fmtNum(r.backlog)}</td>
                            <td><span class="score-pill ${Explorer.scoreClass(r.total_score)}">${r.total_score}</span></td>
                        </tr>
                    `).join('');
                }

                document.querySelectorAll('#rankings-table thead th[data-key]').forEach(th => {
                    th.addEventListener('click', () => {
                        const key = th.dataset.key;
                        if (sortKey === key) { sortDir *= -1; } else { sortKey = key; sortDir = key === 'agency' || key === 'size_category' ? 1 : -1; }
                        document.querySelectorAll('#rankings-table thead th').forEach(x => x.classList.remove('sorted'));
                        th.classList.add('sorted');
                        render();
                    });
                });

                Promise.all([Explorer.loadAgencyScores(), Explorer.loadAwards(), Explorer.loadSlugMap()]).then(([rows, awards, slugMap]) => {
                    allRows = rows;
                    awardsData = awards;
                    slugs = slugMap;
                    const years = [...new Set(rows.map(r => r.year))].sort((a,b)=>b-a);
                    const yearSelect = document.getElementById('year-select');
                    yearSelect.innerHTML = years.map(y => `<option value="${y}">FY ${y}</option>`).join('');
                    yearSelect.addEventListener('change', render);

                    const sizes = [...new Set(rows.map(r => r.size_category).filter(Boolean))].sort();
                    const sizeSelect = document.getElementById('size-select');
                    sizes.forEach(s => {
                        const opt = document.createElement('option');
                        opt.value = s; opt.textContent = s;
                        sizeSelect.appendChild(opt);
                    });
                    sizeSelect.addEventListener('change', render);

                    render();
                });

                // ---------- Cross-cut leaderboards ----------
                let lbData = {};
                function renderLeaderboards() {
                    const yr = document.getElementById('year-select').value;
                    const floor = parseInt(document.getElementById('lb-floor').value) || 0;
                    const rows = (lbData[yr] || []).filter(r => (r.received||0) >= floor);
                    document.getElementById('lb-floor-note').textContent = `${rows.length} of ${(lbData[yr]||[]).length} agencies meet this floor.`;

                    function list(rows, key, fmt, dir) {
                        const filtered = rows.filter(r => r[key] !== null && r[key] !== undefined).sort((a,b) => dir * (b[key]-a[key]));
                        const top = filtered.slice(0, 8);
                        if (!top.length) return '<div class="loading-msg">Not enough data.</div>';
                        return '<ol class="lb-list">' + top.map(r => `<li><a href="agency.html?a=${encodeURIComponent(r.slug)}" title="${esc(r.agency)}">${esc(r.abbrev || r.agency)}</a><span>${fmt(r[key])}</span></li>`).join('') + '</ol>';
                    }

                    const cards = [
                        { title: 'Highest Grant Rate', sub: '% of processed requests that got some records', key: 'grant_rate', fmt: v => v.toFixed(1)+'%', dir: 1 },
                        { title: 'Lowest Grant Rate', sub: 'Hardest to get records from', key: 'grant_rate', fmt: v => v.toFixed(1)+'%', dir: -1 },
                        { title: 'Fastest Median (Simple)', sub: 'Days from request to closure', key: 'simple_median', fmt: v => v+'d', dir: -1 },
                        { title: 'Slowest Median (Simple)', sub: 'Days from request to closure', key: 'simple_median', fmt: v => v+'d', dir: 1 },
                        { title: 'Cheapest Per Request', sub: 'Total cost \u00f7 processed requests', key: 'cost_per_request', fmt: v => Explorer.fmtCurrency(v), dir: -1 },
                        { title: 'Highest Fee Recovery', sub: 'Fees collected as % of total cost', key: 'fee_pct', fmt: v => v.toFixed(2)+'%', dir: 1 },
                    ];
                    document.getElementById('lb-grid').innerHTML = cards.map(c => `
                        <div class="chart-panel">
                            <h3>${c.title}</h3>
                            <div class="chart-sub">${c.sub}</div>
                            ${list(rows, c.key, c.fmt, c.dir)}
                        </div>
                    `).join('');
                }

                document.getElementById('lb-floor').addEventListener('input', renderLeaderboards);

                fetch('data/leaderboards.json').then(r => r.json()).then(data => {
                    lbData = data;
                    document.getElementById('year-select').addEventListener('change', renderLeaderboards);
                    renderLeaderboards();
                });
            })();
            
