/* components.html page script (rebuilt Dec 31, 2026): pick a parent agency and a year, see how
   its requests split across its components (treemap) and open any component's own page.
   Choice kept in the URL (?a=doj&y=2025). Loaded with ?v= cache-busting. */
(function () {
    Explorer.initChrome('components');
    const esc = Explorer.esc;
    const $ = id => document.getElementById(id);
    const params = new URLSearchParams(location.search);
    let current = null;

    function years(data) {
        const ys = new Set();
        Object.values(data.components).forEach(c => c.years.forEach(y => ys.add(y.year)));
        return [...ys].sort((a, b) => b - a);
    }
    function show(slug, wantYear) {
        Explorer.loadComponents(slug).then(data => {
            if (!data) { $('cmpn-block').innerHTML = '<p class="ex-cb-empty">This agency does not report components separately.</p>'; return; }
            current = data;
            const ys = years(data);
            $('cmpn-year').innerHTML = ys.map(y => `<option value="${y}">FY${y}</option>`).join('');
            const y = wantYear && ys.includes(+wantYear) ? +wantYear : ys[0];
            $('cmpn-year').value = y;
            draw();
        });
    }
    function draw() {
        const y = $('cmpn-year').value;
        $('cmpn-title').textContent = 'Inside the ' + current.parent.agency;
        Explorer.componentBlock($('cmpn-block'), current, y);
        history.replaceState(null, '', location.pathname + '?a=' + encodeURIComponent(current.parent.slug) + '&y=' + y);
    }

    Promise.all([Explorer.loadAgencyDetail(), fetch('data/components.json').then(r => r.json())]).then(([detail, comp]) => {
        // Agencies with two or more components in the latest year, busiest first.
        const counts = {};
        comp.rows.filter(r => r.level === 'component').forEach(r => { counts[r.slug] = (counts[r.slug] || 0) + 1; });
        const parents = comp.rows.filter(r => r.level === 'agency' && counts[r.slug] >= 2 && detail[r.slug]).sort((a, b) => b.received - a.received);
        $('cmpn-agency').innerHTML = parents.map(p => `<option value="${esc(p.slug)}">${esc(p.name)} (${counts[p.slug]})</option>`).join('');
        const want = params.get('a');
        const start = parents.some(p => p.slug === want) ? want : (parents.some(p => p.slug === 'doj') ? 'doj' : parents[0].slug);
        $('cmpn-agency').value = start;
        show(start, params.get('y'));
    }).catch(() => { $('cmpn-block').innerHTML = '<p class="ex-cb-empty">The component data could not be loaded. Refresh the page to try again.</p>'; });

    $('cmpn-agency').addEventListener('change', e => show(e.target.value, $('cmpn-year').value));
    $('cmpn-year').addEventListener('change', draw);
})();
