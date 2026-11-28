/* index.html page script. Moved out of the HTML so the Content-Security-Policy does not need 'unsafe-inline'. Loaded with ?v= cache-busting. */
        (function() {
            Explorer.loadTrends().then(rows => {
                const latest = rows[rows.length - 1];
                document.getElementById('def-stats').innerHTML = `
                    <div class="def-stat">
                        <div class="def-stat-value">${Explorer.fmtNum(latest.requests_received)}</div>
                        <div class="def-stat-label">Requests Received, FY${latest.year}</div>
                    </div>
                    <div class="def-stat">
                        <div class="def-stat-value">${Explorer.fmtNum(latest.backlog)}</div>
                        <div class="def-stat-label">Backlog at FY${latest.year} End</div>
                    </div>
                    <div class="def-stat">
                        <div class="def-stat-value">${Explorer.fmtCurrency(latest.total_cost)}</div>
                        <div class="def-stat-label">Total Program Cost</div>
                    </div>
                `;

                new Chart(document.getElementById('def-chart'), {
                    type: 'line',
                    data: {
                        labels: rows.map(r => 'FY' + String(r.year).slice(2)),
                        datasets: [{
                            data: rows.map(r => r.requests_received),
                            borderColor: '#FFFFFF',
                            backgroundColor: 'rgba(255,255,255,0.12)',
                            fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2.5,
                        }]
                    },
                    options: {
                        responsive: true, maintainAspectRatio: false,
                        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => Explorer.fmtNum(ctx.parsed.y) + ' requests' } } },
                        scales: {
                            x: { ticks: { color: 'rgba(255,255,255,0.7)', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.08)' } },
                            y: { ticks: { color: 'rgba(255,255,255,0.7)', font: { size: 11 }, callback: v => Explorer.fmtNum(v) }, grid: { color: 'rgba(255,255,255,0.08)' } }
                        }
                    }
                });
            }).catch(() => {
                document.getElementById('def-stats').innerHTML = '';
            });
        })();
        
