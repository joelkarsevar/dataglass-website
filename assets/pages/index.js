/* index.html page script: "The state of FOIA" columns and "Explore for yourself" search.
   Every number, sentence and chart is recalculated from data/govtwide_trends.json, so the
   section rolls forward when a new fiscal year is added. The HTML holds the FY2025 text as a
   fallback. Visitors can switch between the five most recent fiscal years.
   Sentences pick the strongest context for the selected year (records, double/triple an earlier year,
   rank on record, highest/lowest since); the change vs the prior year is labelled on each chart instead.
   Text goes in with textContent only (CLAUDE.md section 9). No Chart.js: the lines are inline SVG. */
(function () {
    'use strict';
    var NS = 'http://www.w3.org/2000/svg';
    var SPAN = 5;          // years shown in the charts and the year buttons
    var COLORS = { received: '#8FB8EA', backlog: '#FF9C94', cost: '#7FD3A8' };
    var FIELDS = { received: 'requests_received', backlog: 'backlog', cost: 'total_cost' };
    var LABELS = { received: 'Requests received', backlog: 'Requests past the legal deadline', cost: 'Total FOIA cost' };

    function $(id) { return document.getElementById(id); }
    function setText(id, text) { var n = $(id); if (n) n.textContent = text; }
    function pct(cur, prev) { return (cur - prev) / prev * 100; }
    function signed(p) { return (p > 0 ? '+' : p < 0 ? '-' : '') + Math.abs(p).toFixed(1) + '%'; }
    function fy(y) { return 'FY' + y; }
    function fyShort(y) { return 'FY' + String(y).slice(2); }
    function count(v) { return Math.round(v).toLocaleString('en-US'); }
    function money(v) { return '$' + (v / 1e6).toFixed(1) + 'M'; }
    var FMT = { received: count, backlog: count, cost: money };

    // ---- Context sentences ----
    // Each year gets the strongest comparison the history offers, in this order:
    // 1. a record (and, if possible, "double/triple" the most recent year it multiplied,
    //    otherwise how far above the previous high), 2. second or third highest/lowest on record,
    // 3. "the most/fewest since FYxxxx". The year-over-year change is on the chart, so it is not repeated.
    var ORD = { 2: 'second', 3: 'third' };
    function series(rows, i, get) { return rows.slice(0, i + 1).map(get); }
    function rankHigh(vals) { var v = vals[vals.length - 1]; return 1 + vals.slice(0, -1).filter(function (x) { return x > v; }).length; }
    function rankLow(vals) { var v = vals[vals.length - 1]; return 1 + vals.slice(0, -1).filter(function (x) { return x < v; }).length; }
    // Most recent earlier year at or above (dir 1) / at or below (dir -1) this year's value.
    function since(vals, dir) {
        var v = vals[vals.length - 1];
        for (var j = vals.length - 2; j >= 0; j--) if (dir > 0 ? vals[j] >= v : vals[j] <= v) return j;
        return -1;
    }
    // Most recent earlier year this value is at least double.
    function multipleOf(vals) {
        var v = vals[vals.length - 1];
        for (var j = vals.length - 2; j >= 0; j--) if (vals[j] > 0 && v / vals[j] >= 2) return j;
        return -1;
    }
    function multWord(ratio) {
        if (ratio >= 3.05) return 'more than triple';
        if (ratio >= 2.95) return 'triple';
        if (ratio >= 2.1) return 'more than double';
        return 'double';
    }
    // Tail for a record high: "double the volume of FY2021" / "7% above the previous high in FY2018" / "70% more than FY2013".
    function recordTail(rows, vals, noun) {
        var i = vals.length - 1, v = vals[i], j = multipleOf(vals);
        if (j >= 0) return multWord(v / vals[j]) + ' ' + (noun ? noun + ' of ' : '') + fy(rows[j].year);
        var p = 0;
        for (var k = 1; k < i; k++) if (vals[k] > vals[p]) p = k;
        if (p < i - 1) return Math.round(pct(v, vals[p])) + '% above the previous high in ' + fy(rows[p].year);
        return Math.round(pct(v, vals[0])) + '% more than ' + fy(rows[0].year);
    }

    function sentence(key, rows, i) {
        var r = rows[i], first = rows[0].year, yearsOfData = r.year - first + 1;
        var onRecord = 'on record since ' + fy(first);
        if (key === 'received' || key === 'backlog') {
            var f = FIELDS[key], vals = series(rows, i, function (x) { return x[f]; }), v = vals[i];
            var hi = rankHigh(vals), lo = rankLow(vals), up = i > 0 && v > vals[i - 1];
            if (key === 'received') {
                var amount = v >= 1e6 ? (v / 1e6).toFixed(1) + ' million' : count(v);
                var lead = amount + ' requests in ' + fy(r.year);
                if (i === 0) return lead + '.';
                if (hi === 1) return 'A record ' + lead + ', ' + recordTail(rows, vals, 'the volume') + '.';
                if (ORD[hi] && i >= 3) return lead + ', the ' + ORD[hi] + '-highest ' + onRecord + '.';
                if (lo === 1) return lead + ', the fewest ' + onRecord + '.';
                var j = since(vals, up ? 1 : -1);
                return lead + ', the ' + (up ? 'most' : 'fewest') + ' since ' + fy(rows[j].year) + '.';
            }
            var waiting = count(v) + ' requests were still waiting past the legal deadline at year end';
            if (i === 0) return waiting + '.';
            if (hi === 1) return 'The highest year-end backlog ' + onRecord + ', ' + recordTail(rows, vals, '') + '.';
            if (ORD[hi] && i >= 3) return waiting + ', the ' + ORD[hi] + '-highest ' + onRecord + '.';
            if (lo === 1) return waiting + ', the lowest ' + onRecord + '.';
            var jb = since(vals, up ? 1 : -1);
            return waiting + ', the ' + (up ? 'most' : 'fewest') + ' since ' + fy(rows[jb].year) + '.';
        }
        // Total cost: put spending in perspective with the cost per processed request.
        var start = 'Agencies spent $' + (r.total_cost / 1e6).toFixed(1) + ' million on FOIA in ' + fy(r.year);
        if (typeof r.cost_per_request !== 'number') return start + '.';
        var cprs = series(rows, i, function (x) { return x.cost_per_request; });
        var per = start + ', or $' + Math.round(r.cost_per_request) + ' per processed request';
        if (i === 0 || cprs.some(function (x) { return typeof x !== 'number'; })) return per + '.';
        var cl = rankLow(cprs), ch = rankHigh(cprs), down = cprs[i] < cprs[i - 1];
        if (cl === 1) return per + ', the lowest in ' + yearsOfData + ' years of data.';
        if (ch === 1) return per + ', the highest in ' + yearsOfData + ' years of data.';
        if (ORD[cl] && i >= 3) return per + ', the ' + ORD[cl] + '-lowest in ' + yearsOfData + ' years of data.';
        if (ORD[ch] && i >= 3) return per + ', the ' + ORD[ch] + '-highest in ' + yearsOfData + ' years of data.';
        var jc = since(cprs, down ? -1 : 1);
        return per + ', the ' + (down ? 'lowest' : 'highest') + ' since ' + fy(rows[jc].year) + '.';
    }
    function svgEl(tag, attrs, parent, text) {
        var n = document.createElementNS(NS, tag);
        for (var k in attrs) n.setAttribute(k, attrs[k]);
        if (text != null) n.textContent = text;
        parent.appendChild(n);
        return n;
    }

    // Five-year line with the selected year highlighted. Its change vs the prior year is labelled
    // above the line (above the higher of the two points, so it never sits in the shaded area).
    function drawChart(box, key, recent, act, idx) {
        if (!box) return;
        var f = FIELDS[key], color = COLORS[key];
        var vals = recent.map(function (r) { return r[f]; });
        if (vals.some(function (v) { return typeof v !== 'number'; })) return;
        var W = 360, H = 150, pl = 6, pr = 16, pt = 34, pb = 26, last = vals.length - 1;
        // To scale: the vertical axis starts at zero, so the height of each point
        // is proportional to its value (a line twice as high means twice as much).
        var min = 0, max = (Math.max.apply(null, vals) || 1) * 1.04;
        var x = function (j) { return pl + j * (W - pl - pr) / last; };
        var y = function (v) { return pt + (1 - (v - min) / (max - min)) * (H - pt - pb); };
        while (box.firstChild) box.removeChild(box.firstChild);
        var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img',
            'aria-label': LABELS[key] + ', ' + fy(recent[0].year) + ' to ' + fy(recent[last].year) }, box);
        var gid = 'fs-grad-' + idx, lg = svgEl('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, svgEl('defs', {}, svg));
        svgEl('stop', { offset: '0', 'stop-color': color, 'stop-opacity': '.3' }, lg);
        svgEl('stop', { offset: '1', 'stop-color': color, 'stop-opacity': '0' }, lg);
        var pts = vals.map(function (v, j) { return x(j) + ',' + y(v); });
        svgEl('polygon', { points: x(0) + ',' + (H - pb) + ' ' + pts.join(' ') + ' ' + x(last) + ',' + (H - pb), fill: 'url(#' + gid + ')', 'class': 'fs-fade' }, svg);
        svgEl('line', { x1: x(act), x2: x(act), y1: pt - 6, y2: H - pb, stroke: 'rgba(255,255,255,.22)', 'stroke-dasharray': '3 4', 'class': 'fs-fade' }, svg);
        svgEl('polyline', { points: pts.join(' '), fill: 'none', stroke: color, 'stroke-width': 3, 'stroke-linejoin': 'round',
            'stroke-linecap': 'round', pathLength: 1, 'class': 'fs-draw' }, svg);
        if (act > 0) svgEl('polyline', { points: pts[act - 1] + ' ' + pts[act], fill: 'none', stroke: color, 'stroke-width': 4.5, 'stroke-linecap': 'round', 'class': 'fs-fade' }, svg);
        vals.forEach(function (v, j) {
            svgEl('circle', { cx: x(j), cy: y(v), r: j === act ? 6 : 3, fill: j === act ? color : '#0D1D35', stroke: color, 'stroke-width': 2, 'class': 'fs-fade' }, svg);
        });
        if (act > 0) {
            // Above the highest nearby point (the year before, this year and the year after).
            var top = Math.min(y(vals[act]), y(vals[act - 1]), act < last ? y(vals[act + 1]) : Infinity);
            var anchor = act === last ? 'end' : 'middle';
            svgEl('text', { x: x(act) + (act === last ? 4 : 0), y: top - 14, 'text-anchor': anchor, fill: color, 'font-size': 14, 'font-weight': 700, 'class': 'fs-fade' }, svg,
                signed(pct(vals[act], vals[act - 1])) + ' vs ' + fyShort(recent[act - 1].year));
        }
        recent.forEach(function (r, j) {
            svgEl('text', { x: x(j), y: H - 5, 'text-anchor': j === 0 ? 'start' : j === last ? 'end' : 'middle', 'font-size': 12,
                fill: j === act ? '#E8EEF6' : '#6F86A6', 'font-weight': j === act ? 700 : 400 }, svg, fyShort(r.year));
        });
    }

    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var countRun = 0; // bumped on every render so an older count-up stops writing
    function countUp(node, fmt, target) {
        if (!node) return;
        var run = countRun;
        if (reduceMotion || !window.requestAnimationFrame) { node.textContent = fmt(target); return; }
        var t0 = null;
        function tick(now) {
            if (run !== countRun) return;
            if (t0 === null) t0 = now;
            var k = Math.min(1, (now - t0) / 1100), e = 1 - Math.pow(1 - k, 3);
            node.textContent = fmt(target * e);
            if (k < 1) window.requestAnimationFrame(tick);
        }
        window.requestAnimationFrame(tick);
    }

    function story(rows) {
        rows = rows.filter(function (r) { return r && typeof r.year === 'number'; }).sort(function (a, b) { return a.year - b.year; });
        if (rows.length < SPAN) return;
        var sec = $('data-explorer-feature'), yearBox = $('fs-years');
        var first = rows.length - SPAN, recent = rows.slice(first), sel = SPAN - 1;

        function render(animate) {
            countRun++;
            var i = first + sel, r = rows[i];
            var yr = $('fs-year');
            if (yr && yr.textContent !== fy(r.year)) {
                yr.textContent = fy(r.year);
                yr.classList.remove('fs-swap');
                void yr.offsetWidth; // restart the glide-in
                yr.classList.add('fs-swap');
            }
            ['received', 'backlog', 'cost'].forEach(function (key, idx) {
                var v = r[FIELDS[key]];
                if (animate) countUp($('fs-' + key + '-big'), FMT[key], v); else setText('fs-' + key + '-big', FMT[key](v));
                setText('fs-' + key + '-text', sentence(key, rows, i));
                drawChart($('fs-' + key + '-chart'), key, recent, sel, idx);
            });
            if (yearBox) Array.prototype.forEach.call(yearBox.children, function (b, j) { b.setAttribute('aria-pressed', String(j === sel)); });
        }

        if (yearBox) {
            recent.forEach(function (r, j) {
                var b = document.createElement('button');
                b.type = 'button';
                b.textContent = fyShort(r.year);
                b.setAttribute('aria-label', 'Fiscal year ' + r.year);
                b.addEventListener('click', function () {
                    if (j === sel) return;
                    sel = j;
                    sec.classList.add('fs-instant');
                    render(false);
                });
                yearBox.appendChild(b);
            });
        }
        render(false);

        // One motion moment: when the section first comes into view, the numbers count up and the lines draw in.
        var started = false;
        function start() {
            if (started) return;
            started = true;
            render(true);
            void sec.offsetWidth; // let the browser see the hidden state first so the transition runs
            sec.classList.add('fs-in');
        }
        var rect = sec.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.8) { setTimeout(start, 300); return; }
        if (!('IntersectionObserver' in window)) { start(); return; }
        var io = new IntersectionObserver(function (es) {
            es.forEach(function (e) { if (e.isIntersecting) { start(); io.disconnect(); } });
        }, { threshold: 0.25 });
        io.observe(sec);
    }

    // "Look up an agency": names come from agency_detail.json; links use the short slug (CLAUDE.md section 11).
    function agencySearch() {
        var form = $('fx-search'), input = $('fx-search-input'), list = $('fx-agency-list');
        if (!form || !input) return;
        var slugs = {}, lower = {}, items = [], shown = [], active = -1, MAX = 8;
        Explorer.loadAgencyDetail().then(function (agencies) {
            Object.keys(agencies).forEach(function (k) {
                var a = agencies[k];
                if (!a || !a.slug) return;
                slugs[a.agency] = a.slug; lower[String(a.agency).toLowerCase()] = a.slug;
                if (a.abbrev) { slugs[a.abbrev] = a.slug; lower[String(a.abbrev).toLowerCase()] = a.slug; }
                items.push({ name: String(a.agency), abbrev: a.abbrev ? String(a.abbrev) : '', slug: a.slug });
            });
            items.sort(function (a, b) { return a.name.localeCompare(b.name); });
        }).catch(function () {});

        // Custom suggestion list (a native datalist cannot be styled, it always shows white).
        function close() {
            if (!list) return;
            list.hidden = true; active = -1;
            input.setAttribute('aria-expanded', 'false');
            input.removeAttribute('aria-activedescendant');
        }
        function highlight(j) {
            active = j;
            Array.prototype.forEach.call(list.children, function (li, k) { li.setAttribute('aria-selected', String(k === j)); });
            if (j >= 0) { input.setAttribute('aria-activedescendant', list.children[j].id); list.children[j].scrollIntoView({ block: 'nearest' }); }
            else input.removeAttribute('aria-activedescendant');
        }
        function choose(item) { window.location.href = 'agency.html?a=' + encodeURIComponent(item.slug); }
        function update() {
            if (!list) return;
            var q = input.value.trim().toLowerCase();
            while (list.firstChild) list.removeChild(list.firstChild);
            if (!q) { close(); return; }
            var starts = [], has = [];
            items.forEach(function (it) {
                var n = it.name.toLowerCase(), ab = it.abbrev.toLowerCase();
                if (n.indexOf(q) === 0 || ab.indexOf(q) === 0) starts.push(it);
                else if (n.indexOf(q) > -1) has.push(it);
            });
            shown = starts.concat(has).slice(0, MAX);
            if (!shown.length) {
                var none = document.createElement('li');
                none.className = 'fx-suggest-none';
                none.textContent = 'No agency profile matches that name.';
                list.appendChild(none);
            }
            shown.forEach(function (it, j) {
                var li = document.createElement('li');
                li.id = 'fx-opt-' + j;
                li.setAttribute('role', 'option');
                li.setAttribute('aria-selected', 'false');
                var nm = document.createElement('span');
                nm.textContent = it.name;
                li.appendChild(nm);
                if (it.abbrev && it.abbrev !== it.name) {
                    var ab = document.createElement('small');
                    ab.textContent = it.abbrev;
                    li.appendChild(ab);
                }
                li.addEventListener('mousedown', function (e) { e.preventDefault(); choose(it); });
                li.addEventListener('mousemove', function () { if (active !== j) highlight(j); });
                list.appendChild(li);
            });
            list.hidden = false; active = -1;
            input.setAttribute('aria-expanded', 'true');
        }
        input.addEventListener('input', update);
        input.addEventListener('focus', function () { if (input.value.trim()) update(); });
        input.addEventListener('blur', close);
        input.addEventListener('keydown', function (e) {
            if (!list || list.hidden || !shown.length) {
                if (e.key === 'ArrowDown' && input.value.trim()) { update(); e.preventDefault(); }
                if (e.key === 'Escape') close();
                return;
            }
            if (e.key === 'ArrowDown') { e.preventDefault(); highlight((active + 1) % shown.length); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active <= 0 ? shown.length - 1 : active - 1); }
            else if (e.key === 'Escape') { e.preventDefault(); close(); }
            else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(shown[active]); }
        });

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var v = input.value.trim();
            if (!v) { input.focus(); return; }
            var slug = slugs[v] || lower[v.toLowerCase()];
            if (slug) { window.location.href = 'agency.html?a=' + encodeURIComponent(slug); return; }
            if (shown.length === 1) { choose(shown[0]); return; } // one match left: go there
            input.setCustomValidity('No agency profile by that name. Pick a name from the list.');
            input.reportValidity();
        });
        input.addEventListener('input', function () { input.setCustomValidity(''); });
    }

    Explorer.loadTrends().then(story).catch(function () {
        var sec = $('data-explorer-feature');
        if (sec) sec.classList.add('fs-in');
    });
    agencySearch();
})();
