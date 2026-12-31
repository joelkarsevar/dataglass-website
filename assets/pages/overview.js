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
                    labels: { color: '#555', font: { size: 12.5, weight: '600' }, usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: 14 }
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
                // Front face: a faint five-year line along the bottom of the card, to scale
                // (axis starts at zero), in the metric's colour. A hint of what the flip shows.
                function frontTrend(rows, key, color) {
                    const v = rows.slice(-5).map(r => r[key]);
                    const hi = Math.max(...v) || 1, n = v.length - 1;
                    const pts = v.map((x, i) => `${(i / n * 100).toFixed(2)},${(40 - x / hi * 36).toFixed(2)}`).join(' ');
                    return `<svg class="kf-trend" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
                        <polygon points="0,40 ${pts} 100,40" fill="${color}" fill-opacity="0.08"></polygon>
                        <polyline points="${pts}" fill="none" stroke="${color}" stroke-opacity="0.45" stroke-width="2" vector-effect="non-scaling-stroke"></polyline></svg>`;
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
                            <div class="kpi-label">Requests received, FY${latest.year}</div>
                            <div class="kpi-value">${Explorer.fmtNum(latest.requests_received)}</div>
                            ${delta(latest.requests_received, prev.requests_received, 'neutral')}
                            <div class="kpi-flip-hint">Hover or tap for the trend</div>${frontTrend(rows, 'requests_received', Explorer.METRIC_COLORS.received)}`,
                        trendTitle, trendChart(rows, 'requests_received', '#FFFFFF', fmtK));

                    const cardProcessed = flipCard(`
                            <div class="kpi-label">Requests processed</div>
                            <div class="kpi-value">${Explorer.fmtNum(latest.requests_processed)}</div>
                            ${delta(latest.requests_processed, prev.requests_processed, 'neutral')}
                            <div class="kpi-flip-hint">Hover or tap for the trend</div>${frontTrend(rows, 'requests_processed', Explorer.METRIC_COLORS.processed)}`,
                        trendTitle, trendChart(rows, 'requests_processed', '#FFFFFF', fmtK));

                    const cardBacklog = flipCard(`
                            <div class="kpi-label">Year-end backlog</div>
                            <div class="kpi-value">${Explorer.fmtNum(latest.backlog)}</div>
                            ${delta(latest.backlog, prev.backlog, 'badIfUp')}
                            <div class="kpi-flip-hint">Hover or tap for the trend</div>${frontTrend(rows, 'backlog', Explorer.METRIC_COLORS.backlog)}`,
                        trendTitle, trendChart(rows, 'backlog', '#FF9C94', fmtK));

                    // Total Program Cost (no FY2013 comparisons; FY-only figures)
                    const procShare = latest.processing_cost / latest.total_cost * 100;
                    const litShare = latest.litigation_cost / latest.total_cost * 100;
                    const feeShare = latest.fees_collected / latest.total_cost * 100;
                    const cardCost = flipCard(`
                            <div class="kpi-label">Total FOIA cost</div>
                            <div class="kpi-value">${Explorer.fmtCurrency(latest.total_cost)}</div>
                            ${delta(latest.total_cost, prev.total_cost, 'badIfUp')}
                            <div class="kpi-flip-hint">${Explorer.fmtCurrency(latest.cost_per_request)} per processed request</div>${frontTrend(rows, 'total_cost', Explorer.METRIC_COLORS.total_cost)}`,
                        `Where the Money Goes, FY${latest.year}`, `
                            <div class="kb-stats" style="grid-template-columns:1fr;">
                                ${stat('$' + latest.cost_per_request.toFixed(2), 'cost per processed request')}
                            </div>
                            <div class="kb-range">
                                <div class="kb-range-cap"><span>Cost split</span></div>
                                <div class="kb-split">
                                    <div style="width:${procShare.toFixed(1)}%;background:${Explorer.METRIC_COLORS.processing_cost};" title="Processing ${Explorer.fmtCurrency(latest.processing_cost)}"></div>
                                    <div style="width:${litShare.toFixed(1)}%;background:${Explorer.METRIC_COLORS.litigation_cost};" title="Litigation ${Explorer.fmtCurrency(latest.litigation_cost)}"></div>
                                </div>
                                <div class="kb-split-legend">
                                    <span><span class="dot" style="background:${Explorer.METRIC_COLORS.processing_cost};"></span>Processing ${procShare.toFixed(1)}%</span>
                                    <span><span class="dot" style="background:${Explorer.METRIC_COLORS.litigation_cost};"></span>Litigation ${litShare.toFixed(1)}%</span>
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
                                x: { ticks: { color: '#4A5568', font: { size: 12.5 }, maxRotation: 0, callback: Explorer.yearTick }, grid: { color: '#F5F5F5' } },
                                y: { ticks: { color: '#4A5568', font: { size: 12.5 }, callback: v => fmtAxis(v) }, grid: { color: '#F5F5F5' } }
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
                                x: { ticks: { color: '#4A5568', font: { size: 12.5 }, maxRotation: 0, callback: Explorer.yearTick }, grid: { color: '#F5F5F5' } },
                                y: { ticks: { color: '#4A5568', font: { size: 12.5 }, callback: v => fmtAxis(v) }, grid: { color: '#F5F5F5' } }
                            }
                        }, { label: (ctx) => ` Backlog: ${Explorer.fmtNum(ctx.parsed.y)}` })
                    });
                    const backlogDir = latest.backlog >= prev.backlog ? 'grew' : 'shrank';
                    document.getElementById('blurb-backlog').textContent = `The government-wide backlog ${backlogDir} to ${Explorer.fmtNum(latest.backlog)} requests in FY${latest.year}, ${Math.abs((latest.backlog-prev.backlog)/prev.backlog*100).toFixed(1)}% ${latest.backlog >= prev.backlog ? 'higher' : 'lower'} than FY${prev.year}.`;

                    // ---------- The Cost of Transparency ----------
                    document.getElementById('cost-tile-sub').textContent = `Processing + litigation cost, FY${latest.year}`;
                    // Donut with the total in the middle; the figures sit beside it as its key.
                    const feeShareTxt = latest.total_cost ? (latest.fees_collected / latest.total_cost * 100).toFixed(1) : '0';
                    const cprMin = Math.min(...rows.map(r => r.cost_per_request).filter(v => typeof v === 'number'));
                    const cprNote = latest.cost_per_request <= cprMin ? `, the lowest in ${rows.length} years of data` : '';
                    document.getElementById('cost-donut-center').innerHTML = `<b>${Explorer.fmtCurrency(latest.total_cost)}</b><span>total, FY${latest.year}</span>`;
                    document.getElementById('cost-key').innerHTML = `
                        <table class="ov-key">
                            <tr><td><span class="dot" style="background:${Explorer.METRIC_COLORS.processing_cost};"></span>Processing requests</td><td class="pct">${procShare.toFixed(1)}%</td><td class="amt">${Explorer.fmtCurrency(latest.processing_cost)}</td></tr>
                            <tr><td><span class="dot" style="background:${Explorer.METRIC_COLORS.litigation_cost};"></span>Litigation</td><td class="pct">${litShare.toFixed(1)}%</td><td class="amt">${Explorer.fmtCurrency(latest.litigation_cost)}</td></tr>
                            <tr class="total"><td>Total</td><td class="pct"></td><td class="amt">${Explorer.fmtCurrency(latest.total_cost)}</td></tr>
                        </table>
                        <div class="ov-key-extra">
                            <div><b>${Explorer.fmtCurrency(latest.cost_per_request)}</b><span>per processed request${cprNote}</span></div>
                            <div><b>${Explorer.fmtCurrency(latest.fees_collected)}</b><span>collected in fees, ${feeShareTxt}% of the cost
                                <span class="ov-tipwrap"><button type="button" class="ov-info" aria-label="Where FOIA fees go" aria-describedby="fee-note">i</button><span class="ov-tip" role="tooltip" id="fee-note">Federal agencies deposit FOIA fees in the U.S. Treasury's General Fund. The agency or FOIA office that processed the request does not keep them.</span></span></span></div>
                        </div>`;
                    new Chart(document.getElementById('chart-cost-donut'), {
                        type: 'doughnut',
                        data: { labels: ['Processing cost', 'Litigation cost'], datasets: [{ data: [latest.processing_cost, latest.litigation_cost], backgroundColor: [Explorer.METRIC_COLORS.processing_cost, Explorer.METRIC_COLORS.litigation_cost], borderWidth: 0 }] },
                        options: { responsive: true, maintainAspectRatio: false, cutout: '70%', plugins: { legend: { display: false }, tooltip: Object.assign({}, Explorer.baseChartOptions().plugins.tooltip, { callbacks: { label: (ctx) => ` ${ctx.label}: ${Explorer.fmtCurrency(ctx.parsed)} (${(ctx.parsed / latest.total_cost * 100).toFixed(1)}%)` } }) } }
                    });
                    new Chart(document.getElementById('chart-cost-line'), {
                        type: 'line',
                        data: { labels: years, datasets: [
                            solidLine('Cost per request (left axis)', rows.map(r=>r.cost_per_request), Explorer.METRIC_COLORS.cost_per_request, { yAxisID: 'y', pointRadius: 3 }),
                            solidLine('Total cost (right axis)', rows.map(r=>r.total_cost), Explorer.METRIC_COLORS.total_cost, { yAxisID: 'y1', pointRadius: 3 }),
                        ]},
                        options: chartOpts({
                            scales: {
                                x: { ticks: { color: '#4A5568', font: { size: 12.5 }, maxRotation: 0, callback: Explorer.yearTick }, grid: { color: '#F5F5F5' } },
                                y: { position: 'left', ticks: { color: '#2D8A5F', font: { size: 12, weight: '600' }, callback: v => Explorer.fmtCurrency(v) }, grid: { color: '#F5F5F5' }, title: { display: true, text: 'Cost per request', color: '#2D8A5F', font: { size: 12, weight: '600' } } },
                                y1: { position: 'right', ticks: { color: Explorer.METRIC_COLORS.total_cost, font: { size: 12, weight: '600' }, callback: v => fmtAxis(v, true) }, grid: { drawOnChartArea: false }, title: { display: true, text: 'Total cost', color: Explorer.METRIC_COLORS.total_cost, font: { size: 12, weight: '600' } } }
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
                        <div><div class="k">Appeals received</div><div class="v">${Explorer.fmtNum(latest.appeals_received)}</div><div class="s">FY${latest.year}</div></div>
                        <div><div class="k">Appeals processed</div><div class="v">${Explorer.fmtNum(latest.appeals_processed)}</div><div class="s">${latest.appeals_received ? (latest.appeals_processed/latest.appeals_received*100).toFixed(1) : '0'}% of received</div></div>
                        <div><div class="k">Appeals backlog</div><div class="v">${Explorer.fmtNum(apB)}</div>${delta(apB, apBPrev, 'badIfUp')}</div>
                    `;
                    const appealsTotal = (latest.appeals_affirmed||0) + (latest.appeals_partially_reversed||0) + (latest.appeals_reversed||0);
                    let appealsBlurb = '';
                    if (appealsTotal) {
                        new Chart(document.getElementById('chart-appeals-donut'), {
                            type: 'doughnut',
                            data: { labels: ['Affirmed', 'Partially reversed', 'Reversed'], datasets: [{ data: [latest.appeals_affirmed, latest.appeals_partially_reversed, latest.appeals_reversed], backgroundColor: [Explorer.METRIC_COLORS.denial, Explorer.METRIC_COLORS.partial, Explorer.METRIC_COLORS.grant] }] },
                            options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: Object.assign({}, LEGEND, { position: window.innerWidth > 600 ? 'right' : 'bottom', labels: Object.assign({}, LEGEND.labels, { generateLabels: (chart) => Chart.overrides.doughnut.plugins.legend.labels.generateLabels(chart).map(l => Object.assign(l, { text: `${l.text}: ${Explorer.fmtNum(chart.data.datasets[0].data[l.index])}` })) }) }), tooltip: Object.assign({}, Explorer.baseChartOptions().plugins.tooltip, { callbacks: { label: (ctx) => ` ${ctx.label}: ${Explorer.fmtNum(ctx.parsed)} (${(ctx.parsed / appealsTotal * 100).toFixed(1)}%)` } }) } }
                        });
                        appealsBlurb = `${(latest.appeals_affirmed/appealsTotal*100).toFixed(0)}% of appeal decisions were affirmed in FY${latest.year}; ${((latest.appeals_reversed+latest.appeals_partially_reversed)/appealsTotal*100).toFixed(0)}% were reversed in whole or part. `;
                    }
                    new Chart(document.getElementById('chart-appeals-backlog'), {
                        type: 'line',
                        data: { labels: years, datasets: [solidLine('Appeals backlog', rows.map(r => r.appeals_backlog), Explorer.METRIC_COLORS.appeals_backlog, { pointRadius: 3 })] },
                        options: chartOpts({
                            scales: {
                                x: { ticks: { color: '#4A5568', font: { size: 12.5 }, maxRotation: 0, callback: Explorer.yearTick }, grid: { color: '#F5F5F5' } },
                                y: { ticks: { color: '#4A5568', font: { size: 12.5 }, callback: v => fmtAxis(v) }, grid: { color: '#F5F5F5' }, beginAtZero: true }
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

                    // ---------- How fast requests close (Chapter 2) ----------
                    const speedRows = [['Simple requests', 'simple'], ['Complex requests', 'complex']].filter(([, k]) => typeof latest[k + '_pct_under_20'] === 'number');
                    if (speedRows.length) {
                        document.getElementById('ov-speed').innerHTML = speedRows.map(([label, k]) => `
                            <div class="ov-speed-row">
                                <div class="bar-list-label-row"><span class="name">${label}</span><span class="count">${latest[k + '_pct_under_20']}% on time</span></div>
                                <div class="bar-list-track"><div class="bar-list-fill" style="width:${Math.min(100, latest[k + '_pct_under_20'])}%;"></div></div>
                                ${typeof latest[k + '_median_days'] === 'number' ? `<div class="ov-speed-sub">Median ${latest[k + '_median_days']} days, average ${latest[k + '_average_days']} days</div>` : ''}
                            </div>`).join('') + (latest.requests_processed ? `
                            <div class="ov-clear"><b>${(latest.backlog / (latest.requests_processed / 12)).toFixed(1)} months</b>
                                <span>of work to clear the backlog at the FY${latest.year} pace (${Explorer.fmtNum(Math.round(latest.requests_processed / 12))} requests closed a month), if no new requests arrived.</span></div>` : '');
                        if (typeof prev.simple_pct_under_20 === 'number') {
                            const sNow = latest.simple_pct_under_20, sPrev = prev.simple_pct_under_20;
                            document.getElementById('blurb-speed').textContent = `${sNow}% of simple requests closed within 20 days in FY${latest.year}, ${sNow >= sPrev ? 'up' : 'down'} from ${sPrev}% in FY${prev.year}. Complex requests took a median of ${latest.complex_median_days} days.`;
                        }
                    } else {
                        document.getElementById('ov-speed').closest('.chart-panel').style.display = 'none';
                    }

                    // ---------- Chapter answers: one line each, written from the data ----------
                    const setAns = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
                    const b = s => `<strong>${s}</strong>`;
                    const pctChg = (a, c) => Math.abs((a - c) / c * 100).toFixed(1) + '%';
                    const isMax = key => latest[key] >= Math.max(...rows.map(r => r[key] || 0));
                    // most recent earlier year that the latest value at least doubles
                    let dbl = '';
                    for (let i = rows.length - 2; i >= 0; i--) {
                        const ratio = latest.requests_received / rows[i].requests_received;
                        if (ratio >= 2) { dbl = `, and ${ratio >= 2.1 ? 'more than double' : 'double'} FY${rows[i].year}`; break; }
                    }
                    setAns('ans-demand', `${isMax('requests_received') ? 'A record ' : ''}${b(Explorer.fmtNum(latest.requests_received) + ' requests')} in FY${latest.year}, ${latest.requests_received >= prev.requests_received ? 'up' : 'down'} ${pctChg(latest.requests_received, prev.requests_received)} from FY${prev.year}${dbl}.`);

                    const gap = latest.requests_received - latest.requests_processed;
                    const blUp = latest.backlog >= prev.backlog;
                    const blTxt = `the backlog ${blUp ? 'grew' : 'fell'} ${pctChg(latest.backlog, prev.backlog)} to ${isMax('backlog') ? 'a record ' : ''}${b(Explorer.fmtNum(latest.backlog))}`;
                    setAns('ans-keeping', gap > 0
                        ? `${blUp ? 'Not yet' : 'Not quite'}. They processed ${b(Explorer.fmtNum(gap) + ' fewer')} requests than came in, and ${blTxt}.`
                        : `Yes. They processed ${b(Explorer.fmtNum(-gap) + ' more')} requests than came in, and ${blTxt}.`);

                    const closedPct = 100 - grantRate - d.full_denials / totalDisp * 100;
                    const WHY = { no_records: 'no records were found', improper: 'the request was not proper', duplicate: 'it was a duplicate', withdrawn: 'the requester withdrew it', referred: 'it was referred elsewhere', not_agency_record: 'it was not an agency record', not_described: 'it was not reasonably described' };
                    const topWhy = CLOSURE_KEYS.slice().sort((x, y) => (d[y] || 0) - (d[x] || 0))[0];
                    setAns('ans-outcomes', `${b(grantRate.toFixed(1) + '%')} got at least some records. ${(d.full_denials / totalDisp * 100).toFixed(1)}% were fully denied under an exemption, and ${closedPct.toFixed(1)}% were closed for other reasons${WHY[topWhy] ? ', most often because ' + WHY[topWhy] : ''}.`);

                    if (latest.appeals_received) {
                        const oneIn = Math.round(latest.requests_received / latest.appeals_received);
                        const revPct = appealsTotal ? (latest.appeals_reversed + latest.appeals_partially_reversed) / appealsTotal * 100 : 0;
                        const revWords = revPct > 50 && revPct < 60 ? 'just over half' : revPct >= 60 ? 'most' : revPct < 50 && revPct > 40 ? 'just under half' : '';
                        setAns('ans-appeals', `There were ${b(Explorer.fmtNum(latest.appeals_received) + ' appeals')} in FY${latest.year}, about 1 in ${oneIn} requests.` +
                            (appealsTotal ? ` Of the ${Explorer.fmtNum(appealsTotal)} appeals that reached a decision, ${revWords ? revWords + ' (' + b(revPct.toFixed(0) + '%') + ')' : b(revPct.toFixed(0) + '%')} were reversed in whole or in part.` : ''));
                    }

                    setAns('ans-cost', `${b(Explorer.fmtCurrency(latest.total_cost))}, or ${b(Explorer.fmtCurrency(latest.cost_per_request))} per processed request${cprNote}. Litigation made up ${litShare.toFixed(1)}% of the total.`);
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
                    document.getElementById('ex-total').textContent = `Agencies cited exemptions ${Explorer.fmtNum(total)} times in FY${data.by_agency_latest_fy}; these five account for ${(entries.reduce((s, e) => s + e[1], 0) / total * 100).toFixed(0)}%.`;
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

                    // Headlines: what is new this year, not what is true every year. Each rule
                    // only fires when the data shows a real change; the strongest 4 to 6 are shown.
                    const pc = (a, c) => (a - c) / c * 100;
                    const n0 = v => Explorer.fmtNum(Math.round(v));
                    const ord = n => ({ 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', 6: 'sixth', 7: 'seventh' }[n] || n + 'th');
                    const times = r => r >= 2.1 ? 'more than double' : r >= 1.9 ? 'about double' : r >= 1.4 ? `${r.toFixed(1)} times` : '';
                    const candidates = [];

                    // Appeals: a big jump in one year
                    if (latest.appeals_received && prev.appeals_received) {
                        const g = pc(latest.appeals_received, prev.appeals_received);
                        if (Math.abs(g) >= 20) {
                            let back = '';
                            if (latest.appeals_backlog && prev.appeals_backlog) {
                                const r = latest.appeals_backlog / prev.appeals_backlog;
                                const rec = latest.appeals_backlog >= Math.max(...rows.map(x => x.appeals_backlog || 0));
                                back = r >= 2 ? `, and the appeals backlog more than doubled to ${rec ? 'a record ' : ''}${n0(latest.appeals_backlog)}` : `, and the appeals backlog ${r >= 1 ? 'grew' : 'fell'} to ${n0(latest.appeals_backlog)}`;
                            }
                            candidates.push({ p: 10 + Math.abs(g) / 10, h: g > 0 ? 'Appeals surge' : 'Appeals drop', t: `Appeals ${g > 0 ? 'jumped' : 'fell'} ${Math.abs(g).toFixed(0)}% in one year to ${n0(latest.appeals_received)}${back}.` });
                        }
                    }

                    // Share of requests that got at least some records: a run of drops or rises, or a low/high
                    const gr = rows.map(r => (r.disposition.full_grants + r.disposition.partial_grants) / r.disposition.total * 100);
                    const gNow = gr[gr.length - 1];
                    let run = 0;
                    for (let i = gr.length - 1; i > 0 && (gr[i] - gr[i - 1]) * (gNow - gr[gr.length - 2]) > 0; i--) run++;
                    const gLow = gNow <= Math.min(...gr), gHigh = gNow >= Math.max(...gr);
                    if (gLow || gHigh || run >= 3) {
                        const down = gNow < gr[gr.length - 2];
                        const parts = [];
                        if (gLow) parts.push(`the lowest in ${rows.length} years of data`); else if (gHigh) parts.push(`the highest in ${rows.length} years of data`);
                        if (run >= 2) parts.push(`the ${ord(run)} ${down ? 'drop' : 'rise'} in a row`);
                        candidates.push({ p: 9 + run / 2, h: down ? 'Less released' : 'More released', t: `${gNow.toFixed(1)}% of processed requests got at least some records, ${parts.join(' and ')}.` });
                    }

                    // Cost per processed request at a low or high
                    const cpr = rows.map(r => r.cost_per_request);
                    if (latest.cost_per_request <= Math.min(...cpr) || latest.cost_per_request >= Math.max(...cpr)) {
                        const low = latest.cost_per_request <= Math.min(...cpr);
                        const sp = pc(latest.total_cost, prev.total_cost), pr = pc(latest.requests_processed, prev.requests_processed);
                        const why = sp < 0 && pr > 0 ? `: agencies spent ${Math.abs(sp).toFixed(1)}% less while closing ${pr.toFixed(1)}% more requests` : '';
                        candidates.push({ p: 8.5, h: low ? 'Cheaper per request' : 'Costlier per request', t: `${Explorer.fmtCurrency(latest.cost_per_request)} per processed request, the ${low ? 'lowest' : 'highest'} in ${rows.length} years of data${why}.` });
                    }

                    // Backlog growing much faster (or slower) than demand
                    const bg = pc(latest.backlog, prev.backlog), dg = pc(latest.requests_received, prev.requests_received);
                    if (bg > 10 && dg > 0 && bg / dg >= 1.5) {
                        const rec = latest.backlog >= Math.max(...rows.map(r => r.backlog));
                        const ratio = bg / dg;
                        candidates.push({ p: 8.8, h: 'Backlog outpaces demand', t: `The year-end backlog grew ${bg.toFixed(1)}% to ${rec ? 'a record ' : ''}${n0(latest.backlog)}, ${ratio >= 1.8 && ratio < 2.5 ? 'about twice as fast as' : ratio.toFixed(1) + ' times as fast as'} requests (up ${dg.toFixed(1)}%).` });
                    } else if (bg < -10) {
                        candidates.push({ p: 8.8, h: 'Backlog shrinks', t: `The year-end backlog fell ${Math.abs(bg).toFixed(1)}% to ${n0(latest.backlog)}.` });
                    }

                    // Processing time: simple and complex moving apart, or together
                    if (typeof latest.simple_median_days === 'number' && typeof prev.simple_median_days === 'number' && prev.simple_median_days && prev.complex_median_days) {
                        const s = pc(latest.simple_median_days, prev.simple_median_days), c = pc(latest.complex_median_days, prev.complex_median_days);
                        const sTxt = `simple requests took a median of ${latest.simple_median_days} days (${prev.simple_median_days} in FY${prev.year})`;
                        const cTxt = `complex requests ${latest.complex_median_days} days (${prev.complex_median_days} in FY${prev.year})`;
                        if (s > 15 && c < -10) candidates.push({ p: 8, h: 'Simple slower, complex faster', t: `Opposite directions: ${sTxt}, while ${cTxt}.` });
                        else if (s < -15 && c > 10) candidates.push({ p: 8, h: 'Simple faster, complex slower', t: `Opposite directions: ${sTxt}, while ${cTxt}.` });
                        else if (s > 15 && c > 15) candidates.push({ p: 7.5, h: 'Slower across the board', t: `Both tracks slowed: ${sTxt}; ${cTxt}.` });
                        else if (s < -15 && c < -15) candidates.push({ p: 7.5, h: 'Faster across the board', t: `Both tracks sped up: ${sTxt}; ${cTxt}.` });
                    }

                    // A new most-cited exemption
                    const exKeys = Object.keys(exData.labels);
                    const exNow = exData.by_year.find(r => r.year === latest.year), exPrev = exData.by_year.find(r => r.year === prev.year);
                    if (exNow && exPrev) {
                        const topOf = yr => exKeys.reduce((a, b) => (yr[a] || 0) >= (yr[b] || 0) ? a : b);
                        const tNow = topOf(exNow), tPrev = topOf(exPrev);
                        const EXN = { ex_1: 'national security', ex_2: 'internal agency rules', ex_3: 'other statutes', ex_4: 'trade secrets', ex_5: 'privileged communications', ex_6: 'personal privacy', ex_7a: 'interference with enforcement', ex_7b: 'fair trial rights', ex_7c: 'law-enforcement privacy', ex_7d: 'confidential sources', ex_7e: 'law-enforcement techniques', ex_7f: 'personal safety', ex_8: 'financial institutions', ex_9: 'wells data' };
                        const nice = k => { const s = k.replace(/^exemptions_/, ''); const code = 'Ex ' + s.replace(/^ex_/, '').toUpperCase(); return EXN[s] ? `${EXN[s]} (${code})` : exData.labels[k]; };
                        const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
                        if (tNow !== tPrev) {
                            candidates.push({ p: 8.2, h: 'A new top exemption', t: `${cap(nice(tNow))} overtook ${nice(tPrev)} as the most-cited exemption, up ${pc(exNow[tNow], exPrev[tNow]).toFixed(1)}% to ${n0(exNow[tNow])} citations.` });
                        }
                    }

                    // Fallbacks so a quiet year still has headlines
                    if (latest.requests_received >= maxReceived) {
                        let dbl = '';
                        for (let i = rows.length - 2; i >= 0; i--) { const r = latest.requests_received / rows[i].requests_received; if (r >= 2) { dbl = `, ${times(r)} FY${rows[i].year}`; break; } }
                        candidates.push({ p: 6, h: 'Record demand', t: `A record ${n0(latest.requests_received)} requests, up ${dg.toFixed(1)}% from FY${prev.year}${dbl}.` });
                    }
                    if (latest.litigation_cost && prev.litigation_cost && Math.abs(pc(latest.litigation_cost, prev.litigation_cost)) >= 5) {
                        const lg = pc(latest.litigation_cost, prev.litigation_cost);
                        candidates.push({ p: 5, h: lg > 0 ? 'Litigation costs rise' : 'Litigation costs ease', t: `Litigation cost ${lg > 0 ? 'rose' : 'fell'} ${Math.abs(lg).toFixed(1)}% to ${Explorer.fmtCurrency(latest.litigation_cost)}.` });
                    }

                    const top = candidates.sort((a, b) => b.p - a.p).slice(0, 6);
                    document.getElementById('insights-year').textContent = latest.year;
                    document.getElementById('insights-grid').innerHTML = top.map(c => `<li><b>${Explorer.esc(c.h)}.</b> ${Explorer.esc(c.t)}</li>`).join('');
                    document.getElementById('insights-panel').style.display = 'block';
                });
                // ---------- Chapter list: highlight the chapter on screen ----------
                (function () {
                    const rail = document.getElementById('ov-rail');
                    if (!rail || !('IntersectionObserver' in window)) return;
                    const links = Array.from(rail.querySelectorAll('a'));
                    const byId = {};
                    links.forEach(a => { byId[a.getAttribute('href').slice(1)] = a; });
                    const seen = {};
                    const io = new IntersectionObserver(entries => {
                        entries.forEach(e => { seen[e.target.id] = e.isIntersecting; });
                        const current = Object.keys(byId).find(id => seen[id]);
                        if (!current) return;
                        links.forEach(a => {
                            const on = a === byId[current];
                            a.classList.toggle('on', on);
                            if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
                        });
                    }, { rootMargin: '-35% 0px -55% 0px' });
                    Object.keys(byId).forEach(id => { const s = document.getElementById(id); if (s) io.observe(s); });
                })();
            })();
            
