/* compare.html page script. Moved out of the HTML so the Content-Security-Policy does not need 'unsafe-inline'. Loaded with ?v= cache-busting. */
            (function() {
                Explorer.initChrome('compare');
                let allRows = [];
                let allNames = [];
                let selected = [];
                let radarChart = null;
                const MAX_SELECTED = 6;
                const esc = Explorer.esc;

                const params = new URLSearchParams(window.location.search);
                const preselect = params.get('a');
                const DEFAULT_AGENCIES = ['Department of Justice', 'Department of the Treasury', 'Department of Veterans Affairs', 'Department of Defense'];

                const METRICS = [
                    { key: 'total_score', label: 'Total Score (/100)', fmt: v => v },
                    { key: 'requests_received', label: 'Requests Received', fmt: Explorer.fmtNum },
                    { key: 'requests_processed', label: 'Requests Processed', fmt: Explorer.fmtNum },
                    { key: 'backlog', label: 'Backlog', fmt: Explorer.fmtNum },
                    { key: 'simple_pct_u20', label: 'Simple Track % Under 20 Days', fmt: v => Explorer.fmtPct(v) },
                    { key: 'complex_pct_u20', label: 'Complex Track % Under 20 Days', fmt: v => Explorer.fmtPct(v) },
                    { key: 'cost_per_request', label: 'Cost Per Request', fmt: Explorer.fmtCurrency },
                    { key: 'appeal_rate', label: 'Appeal Rate', fmt: v => Explorer.fmtPct(v) },
                    { key: 'staff', label: 'FOIA Staff (FTE)', fmt: v => v },
                ];

                const RADAR_METRICS = [
                    { key: 'processing_time_pts', label: 'Processing Time', max: 30 },
                    { key: 'bpi_pts', label: 'Backlog Trend', max: 15 },
                    { key: 'backlog_volume_pts', label: 'Backlog Volume', max: 10 },
                    { key: 'cost_pts', label: 'Cost Efficiency', max: 10 },
                    { key: 'appeal_rate_pts', label: 'Appeals', max: 8 },
                    { key: 'quality_pts', label: 'Data Quality', max: 5 },
                ];

                function currentYear() { return document.getElementById('cmp-year-select').value; }
                function abbrevFor(agency) {
                    const row = allRows.find(r => r.agency === agency);
                    return (row && row.abbrev) || agency;
                }
                function findRow(agency, year) {
                    return allRows.find(r => r.agency === agency && String(r.year) === String(year));
                }

                function renderChips() {
                    document.getElementById('agency-chips').innerHTML = selected.map((a,i) => `
                        <div class="agency-chip" style="border-left:4px solid ${Explorer.CHART_COLORS[i % Explorer.CHART_COLORS.length]};"><span class="chip-dot" style="background:${Explorer.CHART_COLORS[i % Explorer.CHART_COLORS.length]};"></span>${esc(a)} <button data-a="${esc(a)}" aria-label="Remove ${esc(a)}">\u00d7</button></div>
                    `).join('');
                    document.querySelectorAll('.agency-chip button').forEach(b => {
                        b.addEventListener('click', () => {
                            selected = selected.filter(a => a !== b.dataset.a);
                            renderChips(); renderTable();
                        });
                    });
                }

                function renderTable() {
                    const yr = currentYear();
                    const thead = document.getElementById('compare-thead-row');
                    const tbody = document.getElementById('compare-tbody');
                    if (!selected.length) {
                        thead.innerHTML = '<th>Metric</th>';
                        tbody.innerHTML = '<tr><td class="loading-msg">Pick agencies above to compare.</td></tr>';
                        if (radarChart) { radarChart.destroy(); radarChart = null; }
                        return;
                    }
                    thead.innerHTML = '<th>Metric</th>' + selected.map((a,i) => `<th title="${esc(a)}"><span class="chip-dot" style="background:${Explorer.CHART_COLORS[i % Explorer.CHART_COLORS.length]};"></span>${esc(abbrevFor(a))}</th>`).join('');
                    tbody.innerHTML = METRICS.map(m => {
                        const cells = selected.map(a => {
                            const row = findRow(a, yr);
                            const v = row ? row[m.key] : null;
                            return `<td>${v === null || v === undefined ? '-' : m.fmt(v)}</td>`;
                        }).join('');
                        return `<tr><td><strong>${m.label}</strong></td>${cells}</tr>`;
                    }).join('');

                    const colors = Explorer.CHART_COLORS;
                    const datasets = selected.map((a, i) => {
                        const row = findRow(a, yr);
                        return {
                            label: abbrevFor(a),
                            data: RADAR_METRICS.map(rm => row && row[rm.key] !== null && row[rm.key] !== undefined ? (row[rm.key]/rm.max*100) : 0),
                            borderColor: colors[i % colors.length],
                            backgroundColor: colors[i % colors.length] + '22',
                        };
                    });
                    if (radarChart) radarChart.destroy();
                    radarChart = new Chart(document.getElementById('chart-cmp-radar'), {
                        type: 'radar',
                        data: { labels: RADAR_METRICS.map(r=>r.label), datasets },
                        options: {
                            responsive: true, maintainAspectRatio: false,
                            plugins: { legend: { labels: { color: '#555', font: { size: 11.5, weight: '600' }, usePointStyle: true, pointStyle: 'circle', boxWidth: 7, boxHeight: 7, padding: 14 } } },
                            scales: { r: { suggestedMin: 0, suggestedMax: 100, ticks: { display: false } } }
                        }
                    });
                }

                function refreshAddSelect(filterText) {
                    const addSelect = document.getElementById('agency-add-select');
                    const q = (filterText || '').toLowerCase();
                    const filtered = allNames.filter(n => !q || n.toLowerCase().includes(q) || abbrevFor(n).toLowerCase().includes(q));
                    addSelect.innerHTML = filtered.length ? filtered.map(n => `<option value="${esc(n)}">${esc(n)} (${esc(abbrevFor(n))})</option>`).join('') : '<option value="">No matches</option>';
                }

                document.getElementById('agency-search-input').addEventListener('input', (e) => {
                    refreshAddSelect(e.target.value.trim());
                });

                document.getElementById('agency-add-btn').addEventListener('click', () => {
                    const sel = document.getElementById('agency-add-select');
                    const val = sel.value;
                    if (val && !selected.includes(val) && selected.length < MAX_SELECTED) {
                        selected.push(val); renderChips(); renderTable();
                    }
                });

                document.getElementById('cmp-year-select').addEventListener('change', renderTable);

                Explorer.loadAgencyScores().then(rows => {
                    allRows = rows;
                    const years = [...new Set(rows.map(r => r.year))].sort((a,b)=>b-a);
                    document.getElementById('cmp-year-select').innerHTML = years.map(y => `<option value="${y}">FY ${y}</option>`).join('');

                    allNames = [...new Set(rows.map(r => r.agency))].sort();
                    refreshAddSelect('');

                    if (preselect && allNames.includes(preselect)) {
                        selected = [preselect];
                    } else {
                        const defaults = DEFAULT_AGENCIES.filter(n => allNames.includes(n));
                        selected = defaults.length ? defaults : allNames.slice(0,4);
                    }
                    renderChips();
                    renderTable();
                });
            })();
            
