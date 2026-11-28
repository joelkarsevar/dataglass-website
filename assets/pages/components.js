/* components.html page script. Moved out of the HTML so the Content-Security-Policy does not need 'unsafe-inline'. Loaded with ?v= cache-busting. */
            (function() {
                Explorer.initChrome('components');
                let allRows = [];
                let sortKey = 'cost';
                let sortDir = -1;

                function render() {
                    const show = document.getElementById('comp-show-select').value;
                    const q = document.getElementById('comp-search-input').value.trim().toLowerCase();
                    let rows = allRows.filter(r => show === 'both' || r.level === show);
                    if (q) {
                        rows = rows.filter(r => (r.name||'').toLowerCase().includes(q) || (r.abbrev||'').toLowerCase().includes(q) || (r.parent_abbrev||'').toLowerCase().includes(q));
                    }
                    rows = rows.slice().sort((a,b) => {
                        const av = a[sortKey], bv = b[sortKey];
                        if (av === null || av === undefined) return 1;
                        if (bv === null || bv === undefined) return -1;
                        if (typeof av === 'string') return av.localeCompare(bv) * sortDir;
                        return (av - bv) * sortDir;
                    });

                    document.getElementById('comp-count-note').textContent = `${rows.length} of ${allRows.filter(r => show==='both'||r.level===show).length} shown`;

                    const tbody = document.getElementById('comp-tbody');
                    if (!rows.length) {
                        tbody.innerHTML = '<tr><td colspan="8" class="loading-msg">No matches.</td></tr>';
                        return;
                    }
                    tbody.innerHTML = rows.slice(0, 300).map(r => `
                        <tr>
                            <td><a href="agency.html?a=${encodeURIComponent(r.slug || '')}" title="${Explorer.esc(r.parent_name||'')}" style="color:#1B365D;text-decoration:none;font-weight:600;">${Explorer.esc(r.parent_abbrev||'-')}</a></td>
                            <td>${Explorer.esc(r.name)}${r.level==='agency' ? ' <span style=\'color:#999;font-size:0.85em;\'>(agency total)</span>' : ''}</td>
                            <td>${Explorer.fmtNum(r.received)}</td>
                            <td>${Explorer.fmtNum(r.processed)}</td>
                            <td>${Explorer.fmtNum(r.backlog)}</td>
                            <td>${r.grant_rate !== null && r.grant_rate !== undefined ? r.grant_rate.toFixed(1)+'%' : '-'}</td>
                            <td>${r.simple_median !== null && r.simple_median !== undefined ? r.simple_median+'d' : '-'}</td>
                            <td>${Explorer.fmtCurrency(r.cost)}</td>
                        </tr>
                    `).join('');
                    if (rows.length > 300) {
                        tbody.innerHTML += `<tr><td colspan="8" class="loading-msg">Showing first 300 of ${rows.length} matches. Refine your search to narrow further.</td></tr>`;
                    }
                }

                document.querySelectorAll('#comp-table thead th[data-key]').forEach(th => {
                    th.addEventListener('click', () => {
                        const key = th.dataset.key;
                        if (sortKey === key) { sortDir *= -1; } else { sortKey = key; sortDir = (key === 'name' || key === 'parent_abbrev') ? 1 : -1; }
                        document.querySelectorAll('#comp-table thead th').forEach(x => x.classList.remove('sorted'));
                        th.classList.add('sorted');
                        render();
                    });
                });

                document.getElementById('comp-show-select').addEventListener('change', render);
                document.getElementById('comp-search-input').addEventListener('input', render);

                fetch('data/components.json').then(r => r.json()).then(data => {
                    allRows = data.rows;
                    document.getElementById('comp-year-label').textContent = data.year;
                    render();
                });
            })();
            
