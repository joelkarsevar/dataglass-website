/* exemptions.html page script (rebuilt Dec 31, 2026; second pass Jan 1, 2027). Explains the nine
   FOIA exemptions and shows how often each is cited: a selectable list with a detail panel
   (figures, citations by year, a treemap of the agencies citing it), the share of all citations
   by year with the selected exemption highlighted, and a heat map where readers pick the
   agencies and components to compare. Government-wide counts come from exemptions.json
   (by_year); agency counts from agency_detail.json, component counts from data/components/.
   Loaded with ?v= cache-busting. */
(function () {
    Explorer.initChrome('exemptions');
    const esc = Explorer.esc;
    const $ = id => document.getElementById(id);
    const n0 = v => Math.round(v).toLocaleString('en-US');
    const pct = v => v > 0 && v < 0.05 ? '<0.1%' : (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10) + '%';
    const START = 2015; // same decade view as Trends

    // Plain-language summaries of 5 U.S.C. 552(b) and the DOJ Guide to the FOIA.
    const EX = {
        exemptions_ex_1: { code: '1', name: 'National security', fam: 'other',
            desc: 'Information properly classified under an executive order to protect national defense or foreign policy (currently Executive Order 13526).',
            uses: 'military plans, intelligence sources and methods, information from foreign governments.' },
        exemptions_ex_2: { code: '2', name: 'Internal personnel rules', fam: 'other',
            desc: 'Records related solely to an agency\'s internal personnel rules and practices.',
            uses: 'internal rules on staff matters such as leave, pay and conduct.',
            law: 'Milner v. Department of the Navy (2011) narrowed it to employee relations and human resources matters.' },
        exemptions_ex_3: { code: '3', name: 'Barred by another law', fam: 'statute',
            desc: 'Information that another federal law specifically bars from release.',
            uses: 'tax return information, visa records, grand jury material, census responses.',
            law: 'Since the OPEN FOIA Act of 2009, a new law must cite Exemption 3 expressly to qualify.' },
        exemptions_ex_4: { code: '4', name: 'Business information', fam: 'business',
            desc: 'Trade secrets, and commercial or financial information obtained from outside the government that is privileged or confidential.',
            uses: 'contract pricing, proprietary designs, company financial data given to regulators.',
            law: 'Since Food Marketing Institute v. Argus Leader Media (2019), information counts as confidential when its owner customarily keeps it private.' },
        exemptions_ex_5: { code: '5', name: 'Internal deliberations and legal advice', fam: 'privilege',
            desc: 'Internal and inter-agency records that would be privileged in a lawsuit: the deliberative process privilege, attorney work product and attorney-client communications.',
            uses: 'drafts, internal recommendations and debate before a decision, legal advice to the agency.',
            law: 'Since 2016, the deliberative process privilege cannot be used for records 25 years old or older.' },
        exemptions_ex_6: { code: '6', name: 'Personal privacy', fam: 'privacy',
            desc: 'Personnel, medical and similar files when release would be a clearly unwarranted invasion of personal privacy. Agencies weigh the privacy interest against the public interest in knowing what the government is doing.',
            uses: 'names, home addresses, Social Security numbers and medical details of employees and members of the public.' },
        exemptions_ex_7a: { code: '7(A)', name: 'Open enforcement proceedings', fam: 'law',
            desc: 'Law enforcement records whose release could reasonably be expected to interfere with enforcement proceedings.',
            uses: 'files in open investigations, evidence, witness lists.' },
        exemptions_ex_7b: { code: '7(B)', name: 'Fair trial', fam: 'law',
            desc: 'Law enforcement records whose release would deprive a person of a right to a fair trial or an impartial hearing.',
            uses: 'prejudicial material ahead of a trial. Rarely used.' },
        exemptions_ex_7c: { code: '7(C)', name: 'Privacy in law enforcement records', fam: 'privacy',
            desc: 'Law enforcement records whose release could reasonably be expected to be an unwarranted invasion of personal privacy.',
            uses: 'names and details of suspects, witnesses, informants and officers in investigative files.',
            law: 'The bar is lower than Exemption 6: "unwarranted" rather than "clearly unwarranted".' },
        exemptions_ex_7d: { code: '7(D)', name: 'Confidential sources', fam: 'law',
            desc: 'Law enforcement records that could reasonably be expected to reveal a confidential source and, in criminal or national security investigations, what the source provided.',
            uses: 'informant identities and their statements.' },
        exemptions_ex_7e: { code: '7(E)', name: 'Law enforcement techniques', fam: 'law',
            desc: 'Law enforcement records that would reveal techniques, procedures or guidelines for investigations or prosecutions, where release could risk people getting around the law.',
            uses: 'database codes, screening and targeting criteria, surveillance methods.' },
        exemptions_ex_7f: { code: '7(F)', name: 'Personal safety', fam: 'law',
            desc: 'Law enforcement records whose release could reasonably be expected to endanger anyone\'s life or physical safety.',
            uses: 'identities of agents, witnesses or others who could be put at risk.' },
        exemptions_ex_8: { code: '8', name: 'Financial institution reports', fam: 'other',
            desc: 'Reports prepared by or for the agencies that regulate or supervise banks and other financial institutions.',
            uses: 'bank examination and condition reports.' },
        exemptions_ex_9: { code: '9', name: 'Wells', fam: 'other',
            desc: 'Geological and geophysical information and data, including maps, about wells.',
            uses: 'oil, gas and water well data.' },
    };
    const KEYS = Object.keys(EX);
    const FAMS = [
        { id: 'privacy', label: 'Privacy (6, 7(C))', color: '#1B365D' },
        { id: 'law', label: 'Law enforcement (7(A), (B), (D), (E), (F))', color: '#5B8AC4' },
        { id: 'statute', label: 'Barred by another law (3)', color: '#2A9D8F' },
        { id: 'privilege', label: 'Deliberations and legal advice (5)', color: '#F4A100' },
        { id: 'business', label: 'Business information (4)', color: '#C2185B' },
        { id: 'other', label: 'Other (1, 2, 8, 9)', color: '#94A3B8' },
    ];
    const HEAT_MAX = 6, HEAT_START = 5;

    let govt = [], detail = {}, year = null, current = 'exemptions_ex_6', heatMode = 'share';
    let trendChart = null, mixChart = null;
    let tmStart = 0; // first agency shown in the detail treemap (moves when 'N other agencies' is selected)
    let heatCols = null; // null = the year's top 5; otherwise the reader's picks [{ id, name, abbrev, href, years }]
    let compList = [];   // every component in components.json, for the add box
    const label = k => 'Ex. ' + EX[k].code;

    const yearRow = y => govt.find(r => r.year === +y);
    const total = r => KEYS.reduce((s, k) => s + (r[k] || 0), 0);
    function agencies(y) {
        const out = [];
        Object.values(detail).forEach(a => {
            const r = (a.years || []).find(x => x.year === +y);
            if (!r || !r.exemptions) return;
            const ex = {}; let t = 0;
            KEYS.forEach(k => { ex[k] = r.exemptions[k] || 0; t += ex[k]; });
            if (t > 0) out.push({ agency: a.agency, abbrev: a.abbrev || a.agency, slug: a.slug, ex, total: t });
        });
        return out.sort((a, b) => b.total - a.total);
    }
    function link(a, text) {
        return a.slug ? `<a href="agency.html?a=${encodeURIComponent(a.slug)}" title="${esc(a.agency)}">${esc(text)}</a>` : `<span title="${esc(a.agency)}">${esc(text)}</span>`;
    }
    function change(now, then) {
        if (!then) return null;
        const r = now / then;
        if (r >= 2.9) return Math.round(r) + ' times';
        if (r >= 2) return 'more than double';
        if (r >= 1.85) return 'nearly double';
        const p = Math.round((r - 1) * 100);
        return p === 0 ? 'about the same as' : (p > 0 ? 'up ' : 'down ') + Math.abs(p) + '% from';
    }

    // ---------- Lede ----------
    function renderLede() {
        const r = yearRow(year), t = total(r);
        const base = yearRow(START);
        const sorted = KEYS.slice().sort((a, b) => r[b] - r[a]);
        let top3 = sorted.slice(0, 3), s3 = top3.reduce((s, k) => s + r[k], 0) / t * 100;
        const ag = agencies(year);
        const lead = ag[0];
        let txt = `Agencies cited exemptions ${n0(t)} times in FY${year}`;
        if (base && +year > START) {
            const c = change(t, total(base));
            if (c) txt += c.startsWith('up') || c.startsWith('down') || c.startsWith('about') ? `, ${c} FY${START}` : `, ${c} the FY${START} count`;
        }
        txt += `. Three exemptions made up ${Math.round(s3)}% of all citations: ` +
            top3.map(k => `${EX[k].name.toLowerCase()} (${label(k)})`).join(', ').replace(/, ([^,]*)$/, ' and $1') + '.';
        if (lead) txt += ` ${lead.agency} alone accounted for ${pct(lead.total / t * 100)}.`;
        $('exm-lede').textContent = txt;
    }

    // ---------- Exemption list ----------
    function famColor(k) { return FAMS.find(f => f.id === EX[k].fam).color; }
    // Lighter step of a hex color toward white (t = 0 keeps it, 1 is white).
    function tint(hex, t) {
        const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * t));
        return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
    }
    function renderList() {
        const r = yearRow(year), t = total(r);
        let html = '';
        KEYS.forEach(k => {
            const sub = EX[k].code.startsWith('7');
            if (k === 'exemptions_ex_7a') html += '<div class="exm-group">Exemption 7: law enforcement records</div>';
            const on = k === current;
            html += `<button type="button" role="option" class="exm-row${sub ? ' sub' : ''}${on ? ' active' : ''}" data-k="${k}" aria-selected="${on}" style="--c:${famColor(k)};--ct:${tint(famColor(k), 0.9)}">
                <span class="exm-code">${esc(EX[k].code)}</span>
                <span class="exm-name">${esc(EX[k].name)}</span>
                <span class="exm-share">${pct(r[k] / t * 100)}</span>
            </button>`;
        });
        $('exm-list').innerHTML = html;
        $('exm-list').querySelectorAll('.exm-row').forEach(b => b.addEventListener('click', () => select(b.dataset.k, window.innerWidth < 1000)));
    }
    function select(k, scroll) {
        current = k; tmStart = 0; renderList(); renderDetail(); renderMix();
        if (scroll) $('exm-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    $('exm-list').addEventListener('keydown', e => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const i = KEYS.indexOf(current) + (e.key === 'ArrowDown' ? 1 : -1);
        if (i < 0 || i >= KEYS.length) return;
        select(KEYS[i]);
        $('exm-list').querySelector('.exm-row.active').focus();
    });

    // ---------- Detail ----------
    function renderDetail() {
        const m = EX[current], r = yearRow(year), t = total(r), col = famColor(current);
        $('exm-d-code').textContent = label(current);
        $('exm-d-code').style.background = col;
        $('exm-d-code').style.color = Explorer.inkFor ? Explorer.inkFor(col) : '#fff';
        $('exm-d-name').textContent = m.name;
        $('exm-d-desc').textContent = m.desc;
        $('exm-d-uses').textContent = m.uses.charAt(0).toUpperCase() + m.uses.slice(1);
        $('exm-d-law').textContent = m.law || '';
        $('exm-d-law').hidden = !m.law;

        const v = r[current];
        const rank = KEYS.slice().sort((a, b) => r[b] - r[a]).indexOf(current) + 1;
        const ag = agencies(year).filter(a => a.ex[current] > 0).sort((a, b) => b.ex[current] - a.ex[current]);
        const figs = [
            { big: n0(v), small: `citations in FY${year}` },
            { big: pct(v / t * 100), small: `of all citations, ${rank === 1 ? 'the most used' : 'rank ' + rank + ' of 14'}` },
            { big: String(ag.length), small: `agenc${ag.length === 1 ? 'y' : 'ies'} cited it` },
        ];
        $('exm-d-figs').innerHTML = figs.map(f => `<div><b>${esc(f.big)}</b><span>${esc(f.small)}</span></div>`).join('');

        // Trend, to scale from zero, selected year highlighted.
        const rows = govt.filter(x => x.year >= START);
        if (trendChart) trendChart.destroy();
        trendChart = new Chart($('exm-d-trend'), {
            type: 'bar',
            data: { labels: rows.map(x => x.year), datasets: [{ data: rows.map(x => x[current]), backgroundColor: rows.map(x => x.year === +year ? col : tint(col, 0.6)), hoverBackgroundColor: col, borderRadius: 2 }] },
            options: Explorer.baseChartOptions({
                plugins: { legend: { display: false }, tooltip: Object.assign({}, Explorer.baseChartOptions().plugins.tooltip, { callbacks: { title: it => 'FY' + it[0].label, label: c => ' ' + n0(c.raw) + ' citations' } }) },
                scales: {
                    x: { grid: { display: false }, ticks: { color: '#4A5568', maxRotation: 0, autoSkip: false, callback: function (val, i) { const l = String(this.getLabelForValue(val)); return i % 2 === 0 ? "'" + l.slice(2) : ''; } } },
                    y: { beginAtZero: true, grid: { color: '#EEF1F5' }, ticks: { color: '#4A5568', maxTicksLimit: 5, callback: v => v >= 1e6 ? (v / 1e6) + 'M' : v >= 1e3 ? (v / 1e3) + 'K' : v } }
                }
            })
        });

        renderTree(ag, col);
    }

    // Treemap of the agencies citing it, one hue: darkest for the biggest user. The last tile
    // groups the smaller agencies; selecting it shows the next agencies down the list.
    function renderTree(ag, col) {
        const wrap = $('exm-d-agencies');
        if (!ag.length) { wrap.innerHTML = `<p class="exm-hint">No agency cited it in FY${year}.</p>`; return; }
        const all = ag.reduce((s, a) => s + a.ex[current], 0);
        const slice = ag.slice(tmStart), sliceTotal = slice.reduce((s, a) => s + a.ex[current], 0);
        let big = slice.filter((a, i) => i < 8 && a.ex[current] / sliceTotal >= 0.025);
        if (!big.length) big = slice.slice(0, Math.min(8, slice.length));
        const rest = slice.slice(big.length);
        const items = big.map((a, i) => ({ name: a.agency, abbrev: a.abbrev, value: a.ex[current], href: a.slug ? 'agency.html?a=' + encodeURIComponent(a.slug) : null, color: tint(col, big.length > 1 ? i / (big.length - 1) * 0.62 : 0) }));
        if (rest.length) items.push({ name: rest.length + ' other agenc' + (rest.length === 1 ? 'y' : 'ies'), abbrev: rest.length + ' more', value: rest.reduce((s, a) => s + a.ex[current], 0), color: tint(col, 0.8),
            onClick: () => { tmStart += big.length; renderTree(ag, col); } });
        const from = tmStart + 1, to = tmStart + big.length;
        wrap.innerHTML = (tmStart ? `<p class="exm-tm-crumb">Agencies ranked ${from} to ${to} of ${ag.length}, with their share of all ${esc(label(current))} citations. <button type="button" class="exm-tm-back">Back to the top agencies</button></p>` : '') +
            '<div class="ex-treemap exm-tm"></div>';
        Explorer.treemap(wrap.querySelector('.exm-tm'), items, { unit: 'citations', total: all });
        const back = wrap.querySelector('.exm-tm-back');
        if (back) back.addEventListener('click', () => { tmStart = 0; renderTree(ag, col); });
    }

    // ---------- Share of all citations, selected exemption marked in place ----------
    // Groups keep their colors and order; the selected exemption is split out of its group and
    // drawn with light stripes. When its slice is too thin to see, a leader line names it.
    function famShare(r, f) { const t = total(r); return KEYS.filter(k => EX[k].fam === f).reduce((s, k) => s + r[k], 0) / t * 100; }
    function stripes(ctx, color) {
        const c = document.createElement('canvas'); c.width = c.height = 8;
        const g = c.getContext('2d');
        g.fillStyle = color; g.fillRect(0, 0, 8, 8);
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(-2, 10); g.lineTo(10, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(6, 10); g.lineTo(10, 6); g.stroke();
        return ctx.createPattern(c, 'repeat');
    }
    const leader = {
        id: 'exmLeader',
        afterDatasetsDraw(chart) {
            const d = chart.data.datasets.findIndex(x => x._sel);
            if (d < 0) return;
            const meta = chart.getDatasetMeta(d), i = meta.data.length - 1, el = meta.data[i];
            const v = chart.data.datasets[d].data[i];
            if (!el || v >= 2.5) return;
            const ctx = chart.ctx, y = (el.y + el.base) / 2, x0 = el.x + el.width / 2 + 2, x1 = x0 + 16;
            ctx.save();
            ctx.strokeStyle = '#33445C'; ctx.lineWidth = 1.25;
            const ly = Math.min(Math.max(y, chart.chartArea.top + 16), chart.chartArea.bottom - 16); // keep the label inside the chart
            ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + 8, y); ctx.lineTo(x1, ly); ctx.lineTo(x1 + 2, ly); ctx.stroke();
            ctx.beginPath(); ctx.arc(x0, y, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#33445C'; ctx.fill();
            ctx.fillStyle = '#1B365D'; ctx.font = '700 12.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
            ctx.fillText(label(current), x1 + 6, ly - 8);
            ctx.font = '500 12px Inter, system-ui, sans-serif'; ctx.fillStyle = '#4A5568';
            ctx.fillText(pct(v) + ' in FY' + chart.data.labels[i].slice(2), x1 + 6, ly + 8);
            ctx.restore();
        }
    };
    function renderMix() {
        const rows = govt.filter(x => x.year >= START && x.year <= +year);
        const cf = EX[current].fam, col = famColor(current);
        const sel = rows.map(x => x[current] / total(x) * 100);
        const small = sel[sel.length - 1] < 2.5;
        const sets = [];
        FAMS.forEach(f => {
            if (f.id !== cf) { sets.push({ label: f.label, data: rows.map(x => famShare(x, f.id)), color: f.color }); return; }
            sets.push({ label: label(current) + ' ' + EX[current].name + ' (selected)', data: sel, color: col, sel: true });
            if (KEYS.some(k => k !== current && EX[k].fam === cf)) sets.push({ label: f.label.replace(/\((.*)\)/, '(rest)'), data: rows.map((x, i) => famShare(x, cf) - sel[i]), color: col });
        });
        $('exm-mix-legend').innerHTML = Explorer.legendHtml(FAMS.map(f => ({ label: f.label, color: f.color, type: 'box' })), true)
            .replace('<div class="ex-legend top">', `<div class="ex-legend top"><span class="ex-lg exm-lg-sel"><i class="ex-lg-box" style="--c:${col}"></i>Selected: ${esc(label(current))} ${esc(EX[current].name)}</span>`);
        if (mixChart) mixChart.destroy();
        const ctx = $('exm-mix').getContext('2d');
        mixChart = new Chart($('exm-mix'), {
            type: 'bar',
            data: {
                labels: rows.map(x => 'FY' + x.year),
                datasets: sets.map(d => ({ label: d.label, data: d.data, _sel: !!d.sel,
                    backgroundColor: d.sel ? stripes(ctx, d.color) : d.color, hoverBackgroundColor: d.sel ? stripes(ctx, d.color) : d.color,
                    borderColor: d.sel ? '#0F1B2D' : 'transparent', borderWidth: d.sel ? 1.5 : 0, borderSkipped: false,
                    barPercentage: 0.82, categoryPercentage: 0.9 }))
            },
            plugins: [leader],
            options: Explorer.baseChartOptions({
                layout: { padding: { right: small ? 132 : 6 } },
                plugins: { legend: { display: false }, tooltip: Object.assign({}, Explorer.baseChartOptions().plugins.tooltip, { itemSort: (a, b) => b.datasetIndex - a.datasetIndex, callbacks: { label: c => ' ' + c.dataset.label.replace(/ \((?!selected|rest).*\)$/, '') + ': ' + pct(c.raw) } }) },
                scales: {
                    x: { stacked: true, grid: { display: false }, ticks: { color: '#4A5568', maxRotation: 0, callback: Explorer.yearTick } },
                    y: { stacked: true, min: 0, max: 100, grid: { color: '#EEF1F5' }, ticks: { color: '#4A5568', stepSize: 25, callback: v => v + '%' } }
                }
            })
        });
    }

    // ---------- Heat map: exemptions down the side, the reader's agencies across ----------
    const yearEx = (ent, y) => {
        const r = (ent.years || []).find(x => x.year === +y);
        if (!r || !r.exemptions) return null;
        const ex = {}; let t = 0;
        KEYS.forEach(k => { ex[k] = r.exemptions[k] || 0; t += ex[k]; });
        return { ex, total: t };
    };
    const agencyEnt = a => ({ id: a.slug, name: a.agency, abbrev: a.abbrev || a.agency, href: 'agency.html?a=' + encodeURIComponent(a.slug), years: a.years });
    function defaultCols() {
        return agencies(year).slice(0, HEAT_START).map(a => agencyEnt(detail[a.slug]));
    }
    function renderHeat() {
        const cols = heatCols || defaultCols();
        const data = cols.map(c => yearEx(c, year));
        $('exm-heat-hint').textContent = (heatCols ? '' : `The ${cols.length} agencies that cited exemptions most in FY${year}. `) +
            (heatMode === 'share' ? 'Each cell is the share of that agency\'s own citations, so agencies of any size can be compared.' : 'Each cell is the number of citations; darker means more.');
        $('exm-add-count').textContent = cols.length + ' of ' + HEAT_MAX;
        $('exm-add').disabled = cols.length >= HEAT_MAX;
        $('exm-add').placeholder = cols.length >= HEAT_MAX ? 'Remove a column to add another' : 'Type a name, for example FBI';
        $('exm-reset').hidden = !heatCols;
        if (!cols.length) { $('exm-heat').innerHTML = '<tbody><tr><td class="exm-heat-empty">Add an agency or component above to fill the table.</td></tr></tbody>'; return; }
        const maxCount = Math.max(1, ...data.map(d => d ? Math.max(...KEYS.map(k => d.ex[k])) : 0));
        let h = '<thead><tr><th scope="col" class="exm-heat-ex">Exemption</th>' + cols.map((c, i) => `
            <th scope="col" class="exm-heat-col">
                <div class="exm-heat-colhead">
                    ${c.href ? `<a href="${c.href}" title="${esc(c.name)}">${esc(c.abbrev)}</a>` : `<span title="${esc(c.name)}">${esc(c.abbrev)}</span>`}
                    <button type="button" class="exm-heat-x" data-i="${i}" aria-label="Remove ${esc(c.name)}" title="Remove">&times;</button>
                </div>
                <span class="exm-heat-sub">${data[i] ? n0(data[i].total) + ' cited' : 'no FY' + esc(String(year)) + ' data'}</span>
            </th>`).join('') + '</tr></thead><tbody>';
        KEYS.forEach(k => {
            h += `<tr${EX[k].code.startsWith('7') ? ' class="sub"' : ''}><th scope="row" class="exm-heat-ex"><b>${esc(EX[k].code)}</b> ${esc(EX[k].name)}</th>`;
            cols.forEach((c, i) => {
                const d = data[i];
                if (!d || !d.total) { h += '<td class="exm-heat-na">-</td>'; return; }
                const v = d.ex[k], sh = v / d.total * 100;
                const t = heatMode === 'share' ? sh / 100 : Math.sqrt(v / maxCount);
                const bg = v === 0 ? '#fff' : `rgba(27,54,93,${(t < 0.01 ? 0.04 : 0.08 + Math.pow(t, 0.85) * 0.9).toFixed(3)})`;
                const fg = t > 0.45 ? '#fff' : '#1B365D';
                const txt = v === 0 ? '' : heatMode === 'share' ? (sh < 0.5 ? '<1%' : Math.round(sh) + '%') : (v >= 1e4 ? Math.round(v / 1e3) + 'K' : n0(v));
                h += `<td style="background:${bg};color:${fg}" title="${esc(c.abbrev)}, ${esc(label(k))}: ${n0(v)} citations (${sh.toFixed(1)}% of its citations)">${txt}</td>`;
            });
            h += '</tr>';
        });
        $('exm-heat').innerHTML = h + '</tbody>';
        $('exm-heat').querySelectorAll('.exm-heat-x').forEach(b => b.addEventListener('click', () => {
            heatCols = cols.slice(); heatCols.splice(+b.dataset.i, 1); renderHeat();
        }));
    }
    document.querySelectorAll('.exm-seg-btn').forEach(b => b.addEventListener('click', () => {
        heatMode = b.dataset.mode;
        document.querySelectorAll('.exm-seg-btn').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        renderHeat();
    }));
    $('exm-reset').addEventListener('click', () => { heatCols = null; renderHeat(); });

    // Add box: agencies and components, names or abbreviations.
    const input = $('exm-add'), list = $('exm-suggest');
    let matches = [], active = -1;
    function options() {
        const shown = new Set((heatCols || defaultCols()).map(c => c.id));
        const ags = Object.values(detail).map(a => ({ id: a.slug, name: a.agency, abbrev: a.abbrev || '', note: '', kind: 'agency', a }));
        return ags.concat(compList).filter(o => !shown.has(o.id));
    }
    function suggest() {
        const q = input.value.trim().toLowerCase();
        if (!q) { closeList(); return; }
        const starts = [], contains = [];
        options().forEach(o => {
            const a = o.abbrev.toLowerCase(), l = o.name.toLowerCase();
            if (a === q || a.startsWith(q) || l.startsWith(q) || l.includes(' ' + q)) starts.push(o);
            else if (l.includes(q)) contains.push(o);
        });
        // Exact abbreviation first, then a whole-word name match ("state" finds the Department of State before "United States"), agencies before components.
        const word = new RegExp('(^|\\W)' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|\\W)');
        const rank = o => (o.abbrev.toLowerCase() === q ? 0 : word.test(o.name.toLowerCase()) ? 1 : 2) + (o.kind === 'agency' ? 0 : 0.5);
        matches = starts.sort((x, y) => rank(x) - rank(y)).concat(contains).slice(0, 8);
        active = matches.length ? 0 : -1;
        list.innerHTML = matches.length ? matches.map((o, i) => `<li role="option" id="exm-opt-${i}" data-i="${i}" aria-selected="${i === active}"><span>${esc(o.name)}</span> <em>${esc(o.abbrev)}${o.note ? ', ' + esc(o.note) : ''}</em></li>`).join('')
            : '<li class="cmp-none">Nothing matches "' + esc(input.value.trim()) + '"</li>';
        list.hidden = false; input.setAttribute('aria-expanded', 'true');
        input.setAttribute('aria-activedescendant', active >= 0 ? 'exm-opt-' + active : '');
    }
    function closeList() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    function highlight(i) {
        active = i;
        list.querySelectorAll('li[role=option]').forEach(li => li.setAttribute('aria-selected', String(+li.dataset.i === i)));
        input.setAttribute('aria-activedescendant', 'exm-opt-' + i);
    }
    function choose(i) {
        const o = matches[i];
        if (!o) return;
        input.value = ''; closeList();
        const add = ent => { heatCols = (heatCols || defaultCols()).concat([ent]).slice(0, HEAT_MAX); renderHeat(); input.focus(); };
        if (o.kind === 'agency') return add(agencyEnt(o.a));
        Explorer.loadComponents(o.parent).then(d => {
            const c = d && Object.values(d.components).find(x => x.abbrev === o.abbrev);
            if (!c) return;
            add({ id: o.id, name: c.name + ' (' + (d.parent.abbrev || d.parent.agency) + ')', abbrev: c.abbrev, href: 'agency.html?a=' + encodeURIComponent(o.parent) + '&c=' + encodeURIComponent(c.slug), years: c.years });
        });
    }
    input.addEventListener('input', suggest);
    input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown' && matches.length) { e.preventDefault(); if (list.hidden) suggest(); else highlight((active + 1) % matches.length); }
        else if (e.key === 'ArrowUp' && matches.length) { e.preventDefault(); highlight((active - 1 + matches.length) % matches.length); }
        else if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) choose(active); }
        else if (e.key === 'Escape') closeList();
    });
    list.addEventListener('mousedown', e => { const li = e.target.closest('li[role=option]'); if (li) { e.preventDefault(); choose(+li.dataset.i); } });
    document.addEventListener('click', e => { if (!e.target.closest('.exm-combo')) closeList(); });

    function render() {
        year = $('exm-year-select').value; tmStart = 0;
        document.querySelectorAll('.exm-yr').forEach(el => { el.textContent = year; });
        renderLede(); renderList(); renderDetail(); renderMix(); renderHeat();
    }
    $('exm-year-select').addEventListener('change', render);

    Promise.all([Explorer.loadExemptions(), Explorer.loadAgencyDetail(), fetch('data/components.json').then(r => r.json()).catch(() => ({ rows: [] }))]).then(([data, det, comps]) => {
        govt = data.by_year.slice().sort((a, b) => a.year - b.year);
        detail = det;
        Object.entries(detail).forEach(([k, a]) => { if (!a.slug) a.slug = k; });
        compList = comps.rows.filter(r => r.level === 'component' && det[r.slug]).map(r => ({ id: r.slug + '/' + r.abbrev, name: r.name, abbrev: r.abbrev || '', note: 'part of ' + r.parent_abbrev, kind: 'component', parent: r.slug }));
        const years = govt.map(r => r.year).filter(y => y >= START).reverse();
        $('exm-year-select').innerHTML = years.map(y => `<option value="${y}">FY${y}</option>`).join('');
        render();
    }).catch(() => { $('exm-lede').textContent = 'The exemption data could not be loaded. Refresh the page to try again.'; });
})();
