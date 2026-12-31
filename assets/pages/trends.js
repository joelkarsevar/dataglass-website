/* trends.html page script. Moved out of the HTML so the Content-Security-Policy does not need 'unsafe-inline'. Loaded with ?v= cache-busting. */
            (function() {
                Explorer.initChrome('trends');
                Explorer.loadTrends().then(rows => {
                    const years = rows.map(r => 'FY' + r.year);
                    const opt = Explorer.baseChartOptions();

                    new Chart(document.getElementById('chart-t-volume'), {
                        type: 'bar',
                        data: { labels: years, datasets: [
                            { label: 'Received', data: rows.map(r=>r.requests_received), backgroundColor: Explorer.METRIC_COLORS.received, borderRadius: 3 },
                            { label: 'Processed', data: rows.map(r=>r.requests_processed), backgroundColor: Explorer.METRIC_COLORS.processed, borderRadius: 3 }
                        ]}, options: opt
                    });

                    new Chart(document.getElementById('chart-t-backlog'), {
                        type: 'line',
                        data: { labels: years, datasets: [
                            { label: 'Request Backlog', data: rows.map(r=>r.backlog), borderColor: Explorer.METRIC_COLORS.backlog, fill: false, tension: 0.3, yAxisID: 'y' },
                            { label: 'Appeals Backlog', data: rows.map(r=>r.appeals_backlog), borderColor: Explorer.METRIC_COLORS.appeals_backlog, tension: 0.3, yAxisID: 'y1' }
                        ]}, options: Object.assign({}, opt, {
                            scales: {
                                x: opt.scales.x,
                                y: Object.assign({}, opt.scales.y, { position: 'left', title: { display: true, text: 'Request Backlog', color: '#666', font: { size: 11 } } }),
                                y1: { position: 'right', ticks: { color: '#666' }, grid: { drawOnChartArea: false }, title: { display: true, text: 'Appeals Backlog', color: '#666', font: { size: 11 } } }
                            }
                        })
                    });

                    new Chart(document.getElementById('chart-t-cost'), {
                        type: 'bar',
                        data: { labels: years, datasets: [
                            { label: 'Processing Cost', data: rows.map(r=>r.processing_cost), backgroundColor: Explorer.METRIC_COLORS.processing_cost, stack: 'cost' },
                            { label: 'Litigation Cost', data: rows.map(r=>r.litigation_cost), backgroundColor: Explorer.METRIC_COLORS.litigation_cost, stack: 'cost' }
                        ]}, options: Object.assign({}, opt, {
                            plugins: Object.assign({}, opt.plugins, {
                                tooltip: Object.assign({}, opt.plugins.tooltip, {
                                    callbacks: {
                                        label: (ctx) => `${ctx.dataset.label}: ${Explorer.fmtCurrency(ctx.parsed.y)}`,
                                        footer: (items) => {
                                            const i = items[0].dataIndex;
                                            return `Total: ${Explorer.fmtCurrency(rows[i].total_cost)}`;
                                        }
                                    }
                                })
                            }),
                            scales: { x: Object.assign({}, opt.scales.x, { stacked: true }), y: Object.assign({}, opt.scales.y, { stacked: true, ticks: { callback: v => Explorer.fmtCurrency(v) } }) }
                        })
                    });

                    new Chart(document.getElementById('chart-t-speed'), {
                        type: 'line',
                        data: { labels: years, datasets: [
                            { label: 'Simple Track', data: rows.map(r=>r.simple_pct_under_20), borderColor: Explorer.METRIC_COLORS.simple, tension: 0.3 },
                            { label: 'Complex Track', data: rows.map(r=>r.complex_pct_under_20), borderColor: Explorer.METRIC_COLORS.complex, tension: 0.3 }
                        ]}, options: Object.assign({}, opt, { scales: { x: opt.scales.x, y: Object.assign({}, opt.scales.y, { max: 100, ticks: { callback: v => v + '%' } }) } })
                    });

                    new Chart(document.getElementById('chart-t-disposition'), {
                        type: 'bar',
                        data: { labels: years, datasets: [
                            { label: 'Full Grants', data: rows.map(r=>r.disposition.full_grants), backgroundColor: Explorer.METRIC_COLORS.grant },
                            { label: 'Partial Grants', data: rows.map(r=>r.disposition.partial_grants), backgroundColor: Explorer.METRIC_COLORS.partial },
                            { label: 'Full Denials', data: rows.map(r=>r.disposition.full_denials), backgroundColor: Explorer.METRIC_COLORS.denial },
                            { label: 'No Records', data: rows.map(r=>r.disposition.no_records), backgroundColor: Explorer.METRIC_COLORS.closed }
                        ]}, options: Object.assign({}, opt, { scales: { x: Object.assign({}, opt.scales.x, { stacked: true }), y: Object.assign({}, opt.scales.y, { stacked: true }) } })
                    });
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
                                    x: { ticks: { color: '#666' }, grid: { color: '#F5F5F5' } },
                                    y: { ticks: { color: '#666', callback: v => isCurrency ? Explorer.fmtCurrency(v) : (isDays ? v+'d' : Explorer.fmtNum(v)) }, grid: { color: '#F5F5F5' } }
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
            
