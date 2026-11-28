/* overview.html page script. Moved out of the HTML so the Content-Security-Policy does not need 'unsafe-inline'. Loaded with ?v= cache-busting. */
            (function() {
                Explorer.initChrome('overview');

                const DISP_LABELS = {
                    full_grants: 'Full grant', partial_grants: 'Partial grant', full_denials: 'Full denial (exemption)',
                    no_records: 'No records', referred: 'Referred', withdrawn: 'Withdrawn', fee_related: 'Fee related',
                    not_described: 'Not reasonably described', improper: 'Improper request', not_agency_record: 'Not agency record',
                    duplicate: 'Duplicate', other: 'Other',
                };
                const CLOSURE_KEYS = ['no_records','improper','duplicate','other','withdrawn','not_agency_record','not_described','referred'];

                // One legend style for every chart on this page: bottom, centered,
                // solid circles. Tooltips keep the shared navy style.
                const LEGEND = {
                    position: 'bottom', align: 'center',
                    labels: { color: '#555', font: { size: 11.5, weight: '600' }, usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: 14 }
                };
                function chartOpts(overrides, tooltipCallbacks) {
                    const o = Explorer.baseChartOptions(overrides);
                    o.plugins = Object.assign({}, o.plugins, { legend: LEGEND });
                    if (tooltipCallbacks) o.plugins.tooltip = Object.assign({}, o.plugins.tooltip, { callbacks: tooltipCallbacks });
                    return o;
                }
                // Line series with solid, filled points (legend dots render solid too)
                function solidLine(label, data, color, extra) {
                    return Object.assign({ label, data, borderColor: color, backgroundColor: color, pointBackgroundColor: color, pointBorderColor: color, pointRadius: 3.5, pointHoverRadius: 5, borderWidth: 2.5, fill: false, tension: 0.3 }, extra || {});
                }
                const tipNum = { label: (ctx) => ` ${ctx.dataset.label}: ${Explorer.fmtNum(ctx.parsed.y)}` };

                // Axis tick labels: compact, no trailing zeros ($750M, 1.5M, 200K)
                function fmtAxis(v, currency) {
                    const a = Math.abs(v), p = currency ? '$' : '';
                    const t = x => String(parseFloat(x.toFixed(2)));
                    if (a >= 1e9) return p + t(v / 1e9) + 'B';
                    if (a >= 1e6) return p + t(v / 1e6) + 'M';
                    if (a >= 1e3) return p + t(v / 1e3) + 'K';
                    return p + t(v);
                }

                // ---------- Flip-card back helpers ----------
                // Five-year line trend, drawn as HTML + SVG (no canvas) so it sizes
                // correctly inside the 3D-flipped card at every width.
                // Points sit at fixed % positions; the SVG stretches to fit the plot box.
                function trendChart(rows, key, color, fmt) {
                    const r5 = rows.slice(-5);
                    const vals = r5.map(r => r[key]);
                    const lo = Math.min(...vals), hi = Math.max(...vals);
                    const xs = r5.map((_, i) => 8 + i * (84 / (r5.length - 1 || 1)));
                    const ys = vals.map(v => hi === lo ? 50 : 90 - (v - lo) / (hi - lo) * 80);
                    const line = xs.map((x, i) => `${x.toFixed(2)},${ys[i].toFixed(2)}`).join(' ');
                    const area = `${xs[0].toFixed(2)},100 ${line} ${xs[xs.length - 1].toFixed(2)},100`;
                    const last = r5.length - 1;
                    return `
                        <div class="kb-trend" role="img" aria-label="Five-year trend: ${r5.map((r, i) => 'FY' + r.year + ' ' + fmt(vals[i])).join(', ')}">
                            <div class="kb-trend-plot">
                                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                                    <polygon points="${area}" fill="${color}" fill-opacity="0.12"></polygon>
                                    <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"></polyline>
                                </svg>
                                ${xs.map((x, i) => `
                                    <div class="kb-trend-dot${i === last ? ' latest' : ''}" style="left:${x.toFixed(2)}%;top:${ys[i].toFixed(2)}%;background:${color};"></div>
                                    <div class="kb-trend-val${i === last ? ' latest' : ''}" style="left:${x.toFixed(2)}%;top:${ys[i].toFixed(2)}%;">${fmt(vals[i])}</div>`).join('')}
                            </div>
                            <div class="kb-trend-years">${xs.map((x, i) => `<span style="left:${x.toFixed(2)}%;">FY${String(r5[i].year).slice(2)}</span>`).join('')}</div>
                        </div>`;
                }
                function stat(val, lbl, cls) { return `<div><div class="kb-val ${cls || ''}">${val}</div><div class="kb-lbl">${lbl}</div></div>`; }
                function flipCard(frontHtml, backTitle, backHtml) {
                    return `
                        <div class="kpi-flip" tabindex="0">
                            <div class="kpi-flip-inner">
                                <div class="kpi-flip-front">${frontHtml}</div>
                                <div class="kpi-flip-back"><div class="kpi-tooltip-title">${backTitle}</div>${backHtml}</div>
                            </div>
                        </div>`;
                }

                Explorer.loadTrends().then(rows => {
                    const latest = rows[rows.length - 1];
                    const prev = rows[rows.length - 2];
                    const first = rows[0];
                    const prior_year = prev.year;
                    // mode: 'neutral' (volume tiles, no green/red) or 'badIfUp' (backlog, cost)
                    function delta(cur, prior, mode) {
                        if (!prior) return '';
                        const pct = ((cur - prior) / prior * 100);
                        const increased = pct >= 0;
                        const cls = mode === 'neutral' ? 'neutral' : (increased ? 'up' : 'down');
                        return `<div class="kpi-delta ${cls}">${increased ? '▲' : '▼'} ${Math.abs(pct).toFixed(1)}% vs FY${prior_year}</div>`;
                    }
                    // Point labels: thousands rounded (838K), millions to 2 places trimmed (1.71M)
                    const fmtK = v => Math.abs(v) >= 1e6 ? fmtAxis(v) : Math.round(v / 1e3) + 'K';
                    const r5 = rows.slice(-5);
                    const trendTitle = `5-Year Trend, FY${r5[0].year}-FY${latest.year}`;

                    const cardReceived = flipCard(`
                            <div class="kpi-label">FY${latest.year} Requests Received</div>
                            <div class="kpi-value">${Explorer.fmtNum(latest.requests_received)}</div>
                            ${delta(latest.requests_received, prev.requests_received, 'neutral')}
                            <div class="kpi-flip-hint">Hover for 5-year trend</div>`,
                        trendTitle, trendChart(rows, 'requests_received', '#FFFFFF', fmtK));

                    const cardProcessed = flipCard(`
                            <div class="kpi-label">Requests Processed</div>
                            <div class="kpi-value">${Explorer.fmtNum(latest.requests_processed)}</div>
                            ${delta(latest.requests_processed, prev.requests_processed, 'neutral')}
                            <div class="kpi-flip-hint">Hover for 5-year trend</div>`,
                        trendTitle, trendChart(rows, 'requests_processed', '#FFFFFF', fmtK));

                    const cardBacklog = flipCard(`
                            <div class="kpi-label">Backlog (FY End)</div>
                            <div class="kpi-value">${Explorer.fmtNum(latest.backlog)}</div>
                            ${delta(latest.backlog, prev.backlog, 'badIfUp')}
                            <div class="kpi-flip-hint">Hover for 5-year trend</div>`,
                        trendTitle, trendChart(rows, 'backlog', '#FF9C94', fmtK));

                    // Total Program Cost (no FY2013 comparisons; FY-only figures)
                    const procShare = latest.processing_cost / latest.total_cost * 100;
                    const litShare = latest.litigation_cost / latest.total_cost * 100;
                    const feeShare = latest.fees_collected / latest.total_cost * 100;
                    const cardCost = flipCard(`
                            <div class="kpi-label">Total Program Cost</div>
                            <div class="kpi-value">${Explorer.fmtCurrency(latest.total_cost)}</div>
                            ${delta(latest.total_cost, prev.total_cost, 'badIfUp')}
                            <div class="kpi-flip-hint">${Explorer.fmtCurrency(latest.cost_per_request)} per request &middot; hover for breakdown</div>`,
                        `Where the Money Goes, FY${latest.year}`, `
                            <div class="kb-stats" style="grid-template-columns:1fr;">
                                ${stat('$' + latest.cost_per_request.toFixed(2), 'cost per processed request')}
                            </div>
                            <div class="kb-range">
                                <div class="kb-range-cap"><span>Cost split</span></div>
                                <div class="kb-split">
                                    <div style="width:${procShare.toFixed(1)}%;background:#0D9488;" title="Processing ${Explorer.fmtCurrency(latest.processing_cost)}"></div>
                                    <div style="width:${litShare.toFixed(1)}%;background:#F4A100;" title="Litigation ${Explorer.fmtCurrency(latest.litigation_cost)}"></div>
                                </div>
                                <div class="kb-split-legend">
                                    <span><span class="dot" style="background:#0D9488;"></span>Processing ${procShare.toFixed(1)}%</span>
                                    <span><span class="dot" style="background:#F4A100;"></span>Litigation ${litShare.toFixed(1)}%</span>
                                </div>
                            </div>
                            <div class="kb-rows">
                                <div class="row"><span>Fees recovered</span><span>${Explorer.fmtCurrency(latest.fees_collected)} (${feeShare.toFixed(1)}% of cost)</span></div>
                            </div>`);

                    document.getElementById('kpi-row').innerHTML = cardReceived + cardProcessed + cardBacklog + cardCost;

                    const years = rows.map(r => 'FY' + r.year);
                    new Chart(document.getElementById('chart-volume'), {
                        type: 'bar',
                        data: {
                            labels: years,
                            datasets: [
                                { label: 'Received', data: rows.map(r => r.requests_received), backgroundColor: Explorer.METRIC_COLORS.received },
                                { label: 'Processed', data: rows.map(r => r.requests_processed), backgroundColor: Explorer.METRIC_COLORS.processed }
                            ]
                        },
                        options: chartOpts({
                            scales: {
                                x: { ticks: { color: '#666', font: { size: 11 } }, grid: { color: '#F5F5F5' } },
                                y: { ticks: { color: '#666', font: { size: 11 }, callback: v => fmtAxis(v) }, grid: { color: '#F5F5F5' } }
                            }
                        }, tipNum)
                    });
                    document.getElementById('blurb-volume').textContent = `Agencies received ${Explorer.fmtNum(latest.requests_received)} requests and processed ${Explorer.fmtNum(latest.requests_processed)} in FY${latest.year}, ${latest.requests_processed >= latest.requests_received ? 'keeping pace with' : 'trailing'} incoming demand.`;

                    new Chart(document.getElementById('chart-backlog'), {
                        type: 'line',
                        data: {
                            labels: years,
                            datasets: [solidLine('Backlog (requests pending past the statutory deadline)', rows.map(r => r.backlog), Explorer.METRIC_COLORS.backlog)]
                        },
                        options: chartOpts({
                            scales: {
                                x: { ticks: { color: '#666', font: { size: 11 } }, grid: { color: '#F5F5F5' } },
                                y: { ticks: { color: '#666', font: { size: 11 }, callback: v => fmtAxis(v) }, grid: { color: '#F5F5F5' } }
                            }
                        }, { label: (ctx) => ` Backlog: ${Explorer.fmtNum(ctx.parsed.y)}` })
                    });
                    const backlogDir = latest.backlog >= prev.backlog ? 'grew' : 'shrank';
                    document.getElementById('blurb-backlog').textContent = `The government-wide backlog ${backlogDir} to ${Explorer.fmtNum(latest.backlog)} requests in FY${latest.year}, ${Math.abs((latest.backlog-prev.backlog)/prev.backlog*100).toFixed(1)}% ${latest.backlog >= prev.backlog ? 'higher' : 'lower'} than FY${prev.year}.`;

                    // ---------- The Cost of Transparency ----------
                    document.getElementById('cost-tile-sub').textContent = `Processing + litigation cost, FY${latest.year}`;
                    document.getElementById('cost-tile-grid').innerHTML = `
                        <div class="kpi-card" style="box-shadow:none;">
                            <div class="kpi-label">Cost Per Processed Request</div>
                            <div class="kpi-value">${Explorer.fmtCurrency(latest.cost_per_request)}</div>
                        </div>
                        <div class="kpi-card" style="box-shadow:none;">
                            <div class="kpi-label">Fees Collected</div>
                            <div class="kpi-value">${Explorer.fmtCurrency(latest.fees_collected)}</div>
                            <div class="chart-sub" style="margin:4px 0 0;">${latest.total_cost ? (latest.fees_collected/latest.total_cost*100).toFixed(1) : '0'}% of total cost</div>
                        </div>
                        <div class="kpi-card" style="box-shadow:none;">
                            <div class="kpi-label">Processing Cost</div>
                            <div class="kpi-value">${Explorer.fmtCurrency(latest.processing_cost)}</div>
                        </div>
                        <div class="kpi-card" style="box-shadow:none;">
                            <div class="kpi-label">Litigation Cost</div>
                            <div class="kpi-value">${Explorer.fmtCurrency(latest.litigation_cost)}</div>
                            <div class="chart-sub" style="margin:4px 0 0;">${latest.total_cost ? (latest.litigation_cost/latest.total_cost*100).toFixed(1) : '0'}% of total</div>
                        </div>
                    `;
                    new Chart(document.getElementById('chart-cost-donut'), {
                        type: 'doughnut',
                        data: { labels: ['Processing cost', 'Litigation cost'], datasets: [{ data: [latest.processing_cost, latest.litigation_cost], backgroundColor: ['#0D9488', '#F4A100'] }] },
                        options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: LEGEND, tooltip: Object.assign({}, Explorer.baseChartOptions().plugins.tooltip, { callbacks: { label: (ctx) => ` ${ctx.label}: ${Explorer.fmtCurrency(ctx.parsed)} (${(ctx.parsed / latest.total_cost * 100).toFixed(1)}%)` } }) } }
                    });
                    new Chart(document.getElementById('chart-cost-line'), {
                        type: 'line',
                        data: { labels: years, datasets: [
                            solidLine('Cost per request (left axis)', rows.map(r=>r.cost_per_request), Explorer.METRIC_COLORS.cost_per_request, { yAxisID: 'y', pointRadius: 3 }),
                            solidLine('Total cost (right axis)', rows.map(r=>r.total_cost), Explorer.METRIC_COLORS.total_cost, { yAxisID: 'y1', pointRadius: 3 }),
                        ]},
                        options: chartOpts({
                            scales: {
                                x: { ticks: { color: '#666', font: { size: 10 } }, grid: { color: '#F5F5F5' } },
                                y: { position: 'left', ticks: { color: '#2D8A5F', font: { size: 10, weight: '600' }, callback: v => Explorer.fmtCurrency(v) }, grid: { color: '#F5F5F5' }, title: { display: true, text: 'Cost per request', color: '#2D8A5F', font: { size: 10, weight: '600' } } },
                                y1: { position: 'right', ticks: { color: Explorer.METRIC_COLORS.total_cost, font: { size: 10, weight: '600' }, callback: v => fmtAxis(v, true) }, grid: { drawOnChartArea: false }, title: { display: true, text: 'Total cost', color: Explorer.METRIC_COLORS.total_cost, font: { size: 10, weight: '600' } } }
                            }
                        }, { label: (ctx) => ` ${ctx.dataset.label.replace(/ \((left|right) axis\)/, '')}: ${ctx.dataset.yAxisID === 'y' ? '$' + ctx.parsed.y.toFixed(2) : Explorer.fmtCurrency(ctx.parsed.y)}` })
                    });
                    document.getElementById('blurb-cost').textContent = `Running FOIA programs cost ${Explorer.fmtCurrency(latest.total_cost)} in FY${latest.year}, averaging ${Explorer.fmtCurrency(latest.cost_per_request)} per processed request. Litigation made up ${(latest.litigation_cost/latest.total_cost*100).toFixed(1)}% of that total.`;

                    // ---------- Disposition of Processed Requests ----------
                    const d = latest.disposition;
                    const totalDisp = d.total || 1;
                    const grantRate = (d.full_grants + d.partial_grants) / totalDisp * 100;
                    document.getElementById('disp-sub').textContent = `Across all federal agencies, FY ${latest.year}`;
                    document.getElementById('disp-summary').innerHTML = `
                        <div style="font-size:0.95em;color:#444;margin-bottom:10px;">${Explorer.fmtNum(d.full_grants + d.partial_grants)} requests received some records (${grantRate.toFixed(1)}%) &middot; ${Explorer.fmtNum(d.full_denials)} fully denied for exemptions (${(d.full_denials/totalDisp*100).toFixed(1)}%)</div>
                        <div class="disposition-bar">
                            <div style="width:${(d.full_grants/totalDisp*100).toFixed(2)}%;background:${Explorer.METRIC_COLORS.grant};" title="Full grant"></div>
                            <div style="width:${(d.partial_grants/totalDisp*100).toFixed(2)}%;background:${Explorer.METRIC_COLORS.partial};" title="Partial grant"></div>
                            <div style="width:${(d.full_denials/totalDisp*100).toFixed(2)}%;background:${Explorer.METRIC_COLORS.denial};" title="Full denial"></div>
                            <div style="width:${((totalDisp-d.full_grants-d.partial_grants-d.full_denials)/totalDisp*100).toFixed(2)}%;background:${Explorer.METRIC_COLORS.closed};" title="Closed, no records/other"></div>
                        </div>
                        <div class="disposition-legend">
                            <span><span class="dot" style="background:${Explorer.METRIC_COLORS.grant};"></span>Full grant &middot; ${Explorer.fmtNum(d.full_grants)} &middot; ${(d.full_grants/totalDisp*100).toFixed(1)}%</span>
                            <span><span class="dot" style="background:${Explorer.METRIC_COLORS.partial};"></span>Partial grant &middot; ${Explorer.fmtNum(d.partial_grants)} &middot; ${(d.partial_grants/totalDisp*100).toFixed(1)}%</span>
                            <span><span class="dot" style="background:${Explorer.METRIC_COLORS.denial};"></span>Full denial (exemption) &middot; ${Explorer.fmtNum(d.full_denials)} &middot; ${(d.full_denials/totalDisp*100).toFixed(1)}%</span>
                            <span><span class="dot" style="background:${Explorer.METRIC_COLORS.closed};"></span>Closed, no records/other &middot; ${Explorer.fmtNum(totalDisp-d.full_grants-d.partial_grants-d.full_denials)} &middot; ${((totalDisp-d.full_grants-d.partial_grants-d.full_denials)/totalDisp*100).toFixed(1)}%</span>
                        </div>
                    `;
                    document.getElementById('blurb-disposition').textContent = `${grantRate.toFixed(1)}% of processed requests got at least some records back in FY${latest.year}; ${(d.full_denials/totalDisp*100).toFixed(1)}% were fully denied under a FOIA exemption.`;
                    const closureTotal = CLOSURE_KEYS.reduce((s,k) => s + (d[k]||0), 0);
                    const closureEntries = CLOSURE_KEYS.map(k => [DISP_LABELS[k], d[k]||0]).sort((a,b) => b[1]-a[1]);
                    const closureMax = closureEntries[0][1];
                    document.getElementById('disp-closure-reasons').innerHTML = closureEntries.map(([label,v]) => `
                        <div class="bar-list-row">
                            <div class="bar-list-label-row"><span class="name">${label}</span><span class="count">${Explorer.fmtNum(v)} &middot; ${closureTotal ? (v/closureTotal*100).toFixed(1) : 0}%</span></div>
                            <div class="bar-list-track"><div class="bar-list-fill" style="width:${(v/closureMax*100).toFixed(1)}%;"></div></div>
                        </div>
                    `).join('');

                    // ---------- Appeals Workflow ----------
                    const apB = latest.appeals_backlog, apBPrev = prev.appeals_backlog;
                    document.getElementById('appeals-kpis').innerHTML = `
                        <div class="kpi-card" style="box-shadow:none;">
                            <div class="kpi-label">Received</div>
                            <div class="kpi-value">${Explorer.fmtNum(latest.appeals_received)}</div>
                            <div class="chart-sub" style="margin:4px 0 0;">FY${latest.year} appeals</div>
                        </div>
                        <div class="kpi-card" style="box-shadow:none;">
                            <div class="kpi-label">Processed</div>
                            <div class="kpi-value">${Explorer.fmtNum(latest.appeals_processed)}</div>
                            <div class="chart-sub" style="margin:4px 0 0;">${latest.appeals_received ? (latest.appeals_processed/latest.appeals_received*100).toFixed(1) : '0'}% of received</div>
                        </div>
                        <div class="kpi-card" style="box-shadow:none;">
                            <div class="kpi-label">Backlog</div>
                            <div class="kpi-value">${Explorer.fmtNum(apB)}</div>
                            ${delta(apB, apBPrev, 'badIfUp')}
                        </div>
                    `;
                    const appealsTotal = (latest.appeals_affirmed||0) + (latest.appeals_partially_reversed||0) + (latest.appeals_reversed||0);
                    let appealsBlurb = '';
                    if (appealsTotal) {
                        new Chart(document.getElementById('chart-appeals-donut'), {
                            type: 'doughnut',
                            data: { labels: ['Affirmed', 'Partially reversed', 'Reversed'], datasets: [{ data: [latest.appeals_affirmed, latest.appeals_partially_reversed, latest.appeals_reversed], backgroundColor: [Explorer.METRIC_COLORS.denial, Explorer.METRIC_COLORS.partial, Explorer.METRIC_COLORS.grant] }] },
                            options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: LEGEND, tooltip: Object.assign({}, Explorer.baseChartOptions().plugins.tooltip, { callbacks: { label: (ctx) => ` ${ctx.label}: ${Explorer.fmtNum(ctx.parsed)} (${(ctx.parsed / appealsTotal * 100).toFixed(1)}%)` } }) } }
                        });
                        appealsBlurb = `${(latest.appeals_affirmed/appealsTotal*100).toFixed(0)}% of appeal decisions were affirmed in FY${latest.year}; ${((latest.appeals_reversed+latest.appeals_partially_reversed)/appealsTotal*100).toFixed(0)}% were reversed in whole or part. `;
                    }
                    new Chart(document.getElementById('chart-appeals-backlog'), {
                        type: 'line',
                        data: { labels: years, datasets: [solidLine('Appeals backlog', rows.map(r => r.appeals_backlog), Explorer.METRIC_COLORS.appeals_backlog, { pointRadius: 3 })] },
                        options: chartOpts({
                            scales: {
                                x: { ticks: { color: '#666', font: { size: 10 }, callback: function(v) { return this.getLabelForValue(v).replace('FY20', 'FY'); } }, grid: { color: '#F5F5F5' } },
                                y: { ticks: { color: '#666', font: { size: 10 }, callback: v => fmtAxis(v) }, grid: { color: '#F5F5F5' }, beginAtZero: true }
                            }
                        }, { label: (ctx) => ` Appeals backlog: ${Explorer.fmtNum(ctx.parsed.y)}` })
                    });
                    if (apB !== undefined && apBPrev) {
                        const apChg = (apB - apBPrev) / apBPrev * 100;
                        const multiple = apB / apBPrev;
                        const sizeTxt = multiple >= 2 ? `more than doubled` : `${apChg >= 0 ? 'grew' : 'fell'} ${Math.abs(apChg).toFixed(0)}%`;
                        appealsBlurb += `The appeals backlog ${sizeTxt} to ${Explorer.fmtNum(apB)} (from ${Explorer.fmtNum(apBPrev)} in FY${prev.year}), as agencies processed ${Explorer.fmtNum(latest.appeals_processed)} appeals against ${Explorer.fmtNum(latest.appeals_received)} received.`;
                    }
                    document.getElementById('blurb-appeals').textContent = appealsBlurb;
                });

                // ---------- Exemptions Snapshot ----------
                Explorer.loadExemptions().then(data => {
                    const latestYr = data.by_year.find(r => r.year === data.by_agency_latest_fy);
                    const exKeys = Object.keys(data.labels);
                    const entries = exKeys.map(k => [data.labels[k], latestYr[k]]).filter(([,v]) => v > 0).sort((a,b) => b[1]-a[1]).slice(0, 5);
                    const total = exKeys.reduce((s,k) => s + latestYr[k], 0);
                    const max = entries[0][1];
                    document.getElementById('ex-snap-title').textContent = `Exemptions Snapshot, FY${data.by_agency_latest_fy}`;
                    document.getElementById('ex-snapshot-list').innerHTML = entries.map(([label,v]) => `
                        <div class="bar-list-row">
                            <div class="bar-list-label-row"><span class="name">${label}</span><span class="count">${Explorer.fmtNum(v)} &middot; ${(v/total*100).toFixed(1)}%</span></div>
                            <div class="bar-list-track"><div class="bar-list-fill" style="width:${(v/max*100).toFixed(1)}%;"></div></div>
                        </div>
                    `).join('');
                    document.getElementById('blurb-exemptions').textContent = `${entries[0][0]} was the most-cited exemption in FY${data.by_agency_latest_fy}, invoked ${Explorer.fmtNum(entries[0][1])} times.`;
                });

                Promise.all([Explorer.loadAgencyScores(), Explorer.loadSlugMap()]).then(([scores, slugs]) => {
                    const latestYear = Math.max(...scores.map(r => r.year));
                    const latestScores = scores.filter(r => r.year === latestYear);
                    const topVol = latestScores.filter(r => r.requests_received).sort((a,b) => b.requests_received - a.requests_received).slice(0, 10);
                    document.getElementById('ov-top-volume').innerHTML = '<ol class="lb-list">' + topVol.map(r => { const slug = slugs[r.agency] || slugs[r.abbrev]; const name = Explorer.esc(r.abbrev || r.agency); const full = Explorer.esc(r.agency); return `<li>${slug ? `<a href="agency.html?a=${encodeURIComponent(slug)}" title="${full}">${name}</a>` : `<a title="${full}" style="cursor:default;">${name}</a>`}<span>${Explorer.fmtNum(r.requests_received)}</span></li>`; }).join('') + '</ol>';
                    if (topVol.length) {
                        const share = topVol[0].requests_received / latestScores.reduce((s,r)=>s+(r.requests_received||0),0) * 100;
                        document.getElementById('blurb-volume-top').textContent = `${topVol[0].abbrev || topVol[0].agency} alone accounted for ${share.toFixed(0)}% of all requests received government-wide in FY${latestYear}.`;
                    }
                });

                // ---------- Storylines ----------
                Promise.all([Explorer.loadTrends(), Explorer.loadExemptions()]).then(([rows, exData]) => {
                    const latest = rows[rows.length - 1];
                    const prev = rows[rows.length - 2];
                    const first = rows[0];
                    const maxReceived = Math.max(...rows.map(r=>r.requests_received));
                    const maxProcessed = Math.max(...rows.map(r=>r.requests_processed));
                    const maxBacklog = Math.max(...rows.map(r=>r.backlog));
                    const minBacklog = Math.min(...rows.map(r=>r.backlog));
                    const maxCost = Math.max(...rows.map(r=>r.total_cost));

                    const ICONS = {
                        up: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 17 9 11 13 15 21 6"/><polyline points="15 6 21 6 21 12"/></svg>',
                        down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 7 9 13 13 9 21 18"/><polyline points="21 11 21 18 14 18"/></svg>',
                        flag: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
                        dollar: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
                        scale: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="3" x2="12" y2="21"/><path d="M5 8l-3 6a4 4 0 0 0 6 0z"/><path d="M19 8l-3 6a4 4 0 0 0 6 0z"/><path d="M5 8h14M12 3L5 8m7-5l7 5"/></svg>',
                    };

                    const candidates = [];
                    if (latest.requests_received >= maxReceived && latest.requests_processed >= maxProcessed) {
                        candidates.push({ p: 10, icon: ICONS.flag, text: `FY${latest.year} set records for both requests received (${Explorer.fmtNum(latest.requests_received)}) and processed (${Explorer.fmtNum(latest.requests_processed)}), the most in the 13-year history of this data.` });
                    } else {
                        if (latest.requests_received >= maxReceived) candidates.push({ p: 9, icon: ICONS.up, text: `FY${latest.year} saw the most requests received in the 13-year record: ${Explorer.fmtNum(latest.requests_received)}.` });
                        if (latest.requests_processed >= maxProcessed) candidates.push({ p: 9, icon: ICONS.up, text: `Agencies processed a record ${Explorer.fmtNum(latest.requests_processed)} requests in FY${latest.year}, the most since FY${first.year}.` });
                    }
                    if (latest.backlog >= maxBacklog) {
                        candidates.push({ p: 9, icon: ICONS.up, text: `The government-wide backlog hit a 13-year high of ${Explorer.fmtNum(latest.backlog)} requests in FY${latest.year}.` });
                    } else if (latest.backlog <= minBacklog) {
                        candidates.push({ p: 8, icon: ICONS.down, text: `The backlog is at its lowest point in 13 years: ${Explorer.fmtNum(latest.backlog)} requests pending at FY${latest.year} end.` });
                    }
                    if (latest.total_cost >= maxCost) {
                        candidates.push({ p: 8, icon: ICONS.dollar, text: `Running federal FOIA programs cost a record ${Explorer.fmtCurrency(latest.total_cost)} in FY${latest.year}.` });
                    }
                    const litShareLatest = latest.litigation_cost/latest.total_cost*100;
                    const litShareFirst = first.litigation_cost/first.total_cost*100;
                    candidates.push({ p: 6, icon: ICONS.scale, text: `Litigation now accounts for ${litShareLatest.toFixed(1)}% of FOIA spending, ${litShareLatest >= litShareFirst ? 'up' : 'down'} from ${litShareFirst.toFixed(1)}% in FY${first.year}.` });

                    const grantLatest = (latest.disposition.full_grants+latest.disposition.partial_grants)/latest.disposition.total*100;
                    const grantFirst = (first.disposition.full_grants+first.disposition.partial_grants)/first.disposition.total*100;
                    candidates.push({ p: 6, icon: grantLatest >= grantFirst ? ICONS.up : ICONS.down, text: `${grantLatest.toFixed(1)}% of requests got at least some records in FY${latest.year}, ${grantLatest >= grantFirst ? 'up' : 'down'} from ${grantFirst.toFixed(1)}% in FY${first.year}.` });

                    if (latest.simple_pct_under_20 !== null && first.simple_pct_under_20 !== null) {
                        candidates.push({ p: 6, icon: latest.simple_pct_under_20 >= first.simple_pct_under_20 ? ICONS.up : ICONS.down, text: `${latest.simple_pct_under_20}% of simple-track requests were completed within the 20-day statutory window in FY${latest.year}, vs ${first.simple_pct_under_20}% in FY${first.year}.` });
                    }

                    const appealRateLatest = latest.appeals_received/latest.requests_received*100;
                    candidates.push({ p: 5, icon: ICONS.scale, text: `${appealRateLatest.toFixed(2)}% of FY${latest.year} requests resulted in an administrative appeal.` });

                    const staffGrowth = (latest.staff-first.staff)/first.staff*100;
                    const volGrowth = (latest.requests_received-first.requests_received)/first.requests_received*100;
                    candidates.push({ p: 5, icon: ICONS.scale, text: `FOIA staffing grew ${staffGrowth.toFixed(0)}% since FY${first.year}, while incoming request volume grew ${volGrowth.toFixed(0)}%.` });

                    const exKeys = Object.keys(exData.labels);
                    const latestExYr = exData.by_year.find(r => r.year === latest.year);
                    const firstExYr = exData.by_year[0];
                    const topExKey = exKeys.reduce((a,b) => latestExYr[a] > latestExYr[b] ? a : b);
                    if (firstExYr[topExKey]) {
                        const exGrowth = (latestExYr[topExKey]-firstExYr[topExKey])/firstExYr[topExKey]*100;
                        candidates.push({ p: 4, icon: exGrowth >= 0 ? ICONS.up : ICONS.down, text: `${exData.labels[topExKey]} citations have ${exGrowth >= 0 ? 'grown' : 'fallen'} ${Math.abs(exGrowth).toFixed(0)}% since FY${firstExYr.year}, now the most-cited exemption.` });
                    }

                    const top = candidates.sort((a,b) => b.p - a.p).slice(0, 8);
                    document.getElementById('insights-year').textContent = latest.year;
                    document.getElementById('insights-grid').innerHTML = top.map(c => `
                        <div class="insight-card"><div class="insight-icon">${c.icon}</div><p>${Explorer.esc(c.text)}</p></div>
                    `).join('');
                    document.getElementById('insights-panel').style.display = 'block';
                });
            })();
            
