/* exemptions.html page script. Moved out of the HTML so the Content-Security-Policy does not need 'unsafe-inline'. Loaded with ?v= cache-busting. */
            (function() {
                Explorer.initChrome('exemptions');

                const EX_META = {
                    exemptions_ex_1: { code: 'Ex. 1', name: 'National security', desc: 'Properly classified information concerning national defense or foreign policy.' },
                    exemptions_ex_2: { code: 'Ex. 2', name: 'Internal personnel rules', desc: 'Records related solely to internal personnel rules and practices of an agency.' },
                    exemptions_ex_3: { code: 'Ex. 3', name: 'Other statutes', desc: 'Information specifically exempted from disclosure by another federal statute.' },
                    exemptions_ex_4: { code: 'Ex. 4', name: 'Trade secrets / business info', desc: 'Trade secrets and commercial or financial information obtained from a person and privileged or confidential.' },
                    exemptions_ex_5: { code: 'Ex. 5', name: 'Privileged communications', desc: 'Inter-agency or intra-agency memoranda or letters that would not be available by law to a party in litigation (e.g., deliberative process, attorney-client).' },
                    exemptions_ex_6: { code: 'Ex. 6', name: 'Personal privacy', desc: 'Personnel and medical files whose disclosure would be a clearly unwarranted invasion of personal privacy.' },
                    exemptions_ex_7a: { code: 'Ex. 7(A)', name: 'Interfere with proceedings', desc: 'Records compiled for law enforcement purposes, disclosure of which could reasonably be expected to interfere with enforcement proceedings.' },
                    exemptions_ex_7b: { code: 'Ex. 7(B)', name: 'Fair trial', desc: 'Law enforcement records that would deprive a person of a right to a fair trial or impartial adjudication.' },
                    exemptions_ex_7c: { code: 'Ex. 7(C)', name: 'Personal privacy (law enforcement)', desc: 'Law enforcement records that could reasonably be expected to constitute an unwarranted invasion of personal privacy.' },
                    exemptions_ex_7d: { code: 'Ex. 7(D)', name: 'Confidential source', desc: 'Law enforcement records that could reasonably be expected to disclose the identity of a confidential source.' },
                    exemptions_ex_7e: { code: 'Ex. 7(E)', name: 'Law enforcement techniques', desc: 'Records that would disclose techniques, procedures, or guidelines for law enforcement investigations if disclosure could risk circumvention of the law.' },
                    exemptions_ex_7f: { code: 'Ex. 7(F)', name: 'Safety of individuals', desc: 'Law enforcement records that could reasonably be expected to endanger the life or physical safety of any individual.' },
                    exemptions_ex_8: { code: 'Ex. 8', name: 'Financial institutions', desc: 'Information contained in or related to examination, operating, or condition reports for regulated financial institutions.' },
                    exemptions_ex_9: { code: 'Ex. 9', name: 'Geological info', desc: 'Geological and geophysical information and data, including maps, concerning wells.' },
                };

                let currentKey = 'exemptions_ex_6';
                let slugs = {};
                const esc = Explorer.esc;

                function renderPills(data) {
                    const exKeys = Object.keys(data.labels);
                    const totals = {};
                    exKeys.forEach(k => { totals[k] = data.by_agency.reduce((s,a) => s + (a[k]||0), 0); });
                    document.getElementById('ex-pill-grid').innerHTML = exKeys.map(k => `
                        <div class="ex-pill ${k===currentKey?'active':''}" data-key="${k}">
                            <div class="ex-pill-code">${EX_META[k] ? EX_META[k].code : k}</div>
                            <div class="ex-pill-count">${Explorer.fmtNum(totals[k])}</div>
                        </div>
                    `).join('');
                    document.querySelectorAll('.ex-pill').forEach(p => {
                        p.addEventListener('click', () => {
                            currentKey = p.dataset.key;
                            document.querySelectorAll('.ex-pill').forEach(x => x.classList.remove('active'));
                            p.classList.add('active');
                            renderDetail(data);
                        });
                    });
                }

                function renderDetail(data) {
                    const meta = EX_META[currentKey] || { code: currentKey, name: '', desc: '' };
                    document.getElementById('ex-detail-code').textContent = meta.code;
                    document.getElementById('ex-detail-name').textContent = meta.name;
                    document.getElementById('ex-detail-desc').textContent = meta.desc;

                    const total = data.by_agency.reduce((s,a) => s + (a[currentKey]||0), 0);
                    document.getElementById('ex-detail-total').textContent = Explorer.fmtNum(total);

                    const top = data.by_agency.filter(a => a[currentKey] > 0).sort((a,b) => b[currentKey]-a[currentKey]).slice(0, 20);
                    if (!top.length) {
                        document.getElementById('ex-agency-list').innerHTML = '<div class="loading-msg">No agencies cited this exemption in FY' + data.by_agency_latest_fy + '.</div>';
                        return;
                    }
                    const max = top[0][currentKey];
                    document.getElementById('ex-agency-list').innerHTML = top.map(a => {
                        // Profile slugs are short keys ("va", "doj"); plain text when an agency has no profile.
                        const slug = slugs[a.agency] || slugs[a.abbrev];
                        const label = esc(a.abbrev || a.agency);
                        const nameHtml = slug
                            ? `<a href="agency.html?a=${encodeURIComponent(slug)}" title="${esc(a.agency)}" style="color:#1B365D;text-decoration:none;">${label}</a>`
                            : `<span title="${esc(a.agency)}">${label}</span>`;
                        return `
                        <div class="bar-list-row">
                            <div class="bar-list-label-row"><span class="name">${nameHtml}</span><span class="count">${Explorer.fmtNum(a[currentKey])} \u00b7 ${(a[currentKey]/total*100).toFixed(1)}%</span></div>
                            <div class="bar-list-track"><div class="bar-list-fill" style="width:${(a[currentKey]/max*100).toFixed(1)}%;"></div></div>
                        </div>
                    `;
                    }).join('');
                }

                Promise.all([Explorer.loadExemptions(), Explorer.loadSlugMap()]).then(([data, slugMap]) => {
                    slugs = slugMap;
                    const years = data.by_year.map(r => 'FY' + r.year);
                    const exKeys = Object.keys(data.labels);
                    const colors = ['#1B365D','#CD6E27','#A28F1F','#27963E','#2B9668','#1F6AA2','#374ABD','#6A2FA2','#9E27CD','#CD2790','#CD276E','#A2271F','#7A7A2B','#4A4A4A'];

                    // Default to the 5 most-cited categories so the chart isn't cluttered on load
                    const totals = {};
                    exKeys.forEach(k => { totals[k] = data.by_year.reduce((s,r) => s + (r[k]||0), 0); });
                    const sortedByTotal = exKeys.slice().sort((a,b) => totals[b]-totals[a]);
                    let activeKeys = new Set(sortedByTotal.slice(0, 5));
                    let trendChart = null;

                    function renderToggleRow() {
                        document.getElementById('ex-trend-toggle').innerHTML = exKeys.map((k,i) => `
                            <button class="ex-trend-pill ${activeKeys.has(k)?'active':''}" data-key="${k}" style="${activeKeys.has(k) ? `background:${colors[i%colors.length]};border-color:${colors[i%colors.length]};` : ''}">${EX_META[k] ? EX_META[k].code : k}</button>
                        `).join('');
                        document.querySelectorAll('.ex-trend-pill').forEach(btn => {
                            btn.addEventListener('click', () => {
                                const k = btn.dataset.key;
                                if (activeKeys.has(k)) activeKeys.delete(k); else activeKeys.add(k);
                                renderToggleRow();
                                renderTrendChart();
                            });
                        });
                    }

                    function renderTrendChart() {
                        const keys = exKeys.filter(k => activeKeys.has(k));
                        if (trendChart) trendChart.destroy();
                        trendChart = new Chart(document.getElementById('chart-ex-trend'), {
                            type: 'line',
                            data: {
                                labels: years,
                                datasets: keys.map((k) => ({
                                    label: EX_META[k] ? EX_META[k].code : k,
                                    data: data.by_year.map(r => r[k]),
                                    borderColor: colors[exKeys.indexOf(k) % colors.length],
                                    fill: false, tension: 0.25, pointRadius: 2,
                                }))
                            },
                            options: Explorer.baseChartOptions()
                        });
                    }

                    renderToggleRow();
                    renderTrendChart();

                    document.getElementById('ex-latest-year-label').textContent = data.by_agency_latest_fy;
                    renderPills(data);
                    renderDetail(data);
                });
            })();
            
