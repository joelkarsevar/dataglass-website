/* Homepage "FOIA in the News" carousel. Reads data/news.json (written daily by
   scripts/fetch_news.py) and builds the cards with createElement/textContent only:
   headlines come from outside sites, so nothing from the data is ever parsed as HTML.
   Links must start with https://; logos must be our own files in assets/news/.
   Styles: "FOIA in the News" block in site.css. */
(function () {
    var section = document.getElementById('news');
    if (!section) return;

    var SHOW = 10, PER_SOURCE = 3;
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var SVGNS = 'http://www.w3.org/2000/svg';
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var LINE = { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function svg(paths, attrs) {
        var s = document.createElementNS(SVGNS, 'svg');
        s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
        Object.keys(attrs || {}).forEach(function (k) { s.setAttribute(k, attrs[k]); });
        paths.forEach(function (d) { var p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', d); s.appendChild(p); });
        return s;
    }
    function navy(s) { s.setAttribute('stroke', '#1B365D'); return s; }
    // Generic document badge for sources without a usable logo.
    function docIcon() { return navy(svg(['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M8 13h8', 'M8 17h5'], LINE)); }
    // Capitol dome for congressional items (bills, member releases).
    function capitolIcon() { return navy(svg(['M3 21h18', 'M4 18h16', 'M6 18v-6', 'M10 18v-6', 'M14 18v-6', 'M18 18v-6', 'M4 12h16', 'M7 12a5 5 0 0 1 10 0', 'M12 7V3', 'M12 3h2'], LINE)); }
    // X mark (drawn, not downloaded), used only for posts that link to x.com.
    function xIcon() { return svg(['M18.9 2H22l-7.6 8.7L23.3 22h-7l-5.5-7.2L4.5 22H1.4l8.1-9.3L1 2h7.2l5 6.6L18.9 2zm-1.2 18h1.7L7.4 3.9H5.6L17.7 20z'], { fill: '#111' }); }
    function logoEl(item) {
        if (item.kind === 'post' && /^https:\/\/(www\.)?(x|twitter)\.com\//.test(item.url)) return xIcon();
        if (item.icon === 'capitol') return capitolIcon();
        if (item.logo && /^assets\/news\/[a-z0-9-]+\.(png|svg)$/.test(item.logo)) {
            var img = el('img'); img.src = item.logo; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
            return img;
        }
        return docIcon();
    }
    function host(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
    function fmtDate(iso) { var p = iso.split('-'); return MONTHS[+p[1] - 1] + ' ' + (+p[2]); }
    function isDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }

    // Pinned first, then newest; at most PER_SOURCE per source unless sources run short.
    function pick(items, n, perSource) {
        var out = [], count = {};
        items.forEach(function (i) { if (out.length < n && (i.pinned || (count[i.source] || 0) < perSource)) { out.push(i); count[i.source] = (count[i.source] || 0) + 1; } });
        items.forEach(function (i) { if (out.length < n && out.indexOf(i) === -1) out.push(i); });
        return out.sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.date || '').localeCompare(a.date || ''); });
    }

    function card(item, index) {
        var isPost = item.kind === 'post', isBill = item.kind === 'bill';
        var li = el('li'); li.style.setProperty('--i', Math.min(index, 5));
        var a = el('a', 'nc' + (isPost ? ' post' : ''));
        a.href = item.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.draggable = false;

        var thumb = el('div', 'nc-thumb');
        var badge = el('span', 'nc-badge'); badge.appendChild(logoEl(item)); thumb.appendChild(badge);
        if (isDate(item.date)) thumb.appendChild(el('span', 'nc-pill date', fmtDate(item.date)));
        var tag = isPost ? 'Post on X' : isBill ? 'Bill' : item.pinned ? 'Featured' : null;
        if (tag) thumb.appendChild(el('span', 'nc-pill tag', tag));
        a.appendChild(thumb);

        var body = el('div', 'nc-body');
        body.appendChild(el('div', 'nc-source', item.source || host(item.url)));
        body.appendChild(el(isPost ? 'p' : 'h3', 'nc-title', isPost ? '“' + item.title + '”' : item.title));
        if (isBill && item.action) body.appendChild(el('p', 'nc-action', 'Latest: ' + item.action));
        var foot = el('div', 'nc-foot');
        foot.appendChild(el('span', 'nc-host', host(item.url)));
        var read = el('span', 'nc-read', isPost ? 'View post' : isBill ? 'View bill' : 'Read');
        read.appendChild(svg(['M7 17L17 7', 'M8 7h9v9'], LINE));
        foot.appendChild(read);
        body.appendChild(foot);
        a.appendChild(body);
        if (isDate(item.date)) {
            var d = new Date(item.date + 'T12:00:00');
            a.setAttribute('aria-label', (isPost ? 'Post: ' : '') + item.title + '. ' + (item.source || '') + ', ' +
                d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '. Opens in a new tab.');
        }
        li.appendChild(a);
        return li;
    }

    var track = document.getElementById('news-track'), viewport = document.getElementById('news-viewport');
    var prev = document.getElementById('news-prev'), next = document.getElementById('news-next');
    var count = document.getElementById('news-count'), bar = document.getElementById('news-progress');
    var scrollbar = document.getElementById('news-scrollbar');
    var atStart = true, atEnd = false, moved = false, settleTimer = null, anim = null;

    function maxLeft() { return track.scrollWidth - track.clientWidth; }
    function cardStarts() { return Array.prototype.map.call(track.children, function (c) { return c.offsetLeft - track.offsetLeft - 2; }); }
    function update() {
        var left = track.scrollLeft, w = track.clientWidth, total = track.scrollWidth || 1;
        var cards = track.children, first = 0, last = 0;
        for (var k = 0; k < cards.length; k++) {
            var cl = cards[k].offsetLeft - track.offsetLeft, cr = cl + cards[k].offsetWidth;
            if (!first && cl >= left - 6) first = k + 1;
            if (cr <= left + w + 6) last = k + 1;
        }
        var a1 = first || 1, a2 = Math.max(last, a1);
        count.textContent = (a1 === a2 ? a1 : a1 + '-' + a2) + ' of ' + cards.length;
        bar.style.width = (w / total * 100) + '%';
        bar.style.left = (left / total * 100) + '%';
        var s = left <= 4, e = left >= maxLeft() - 4;
        prev.disabled = s; next.disabled = e;
        viewport.classList.toggle('more-left', !s);
        viewport.classList.toggle('more-right', !e);
        return { start: s, end: e };
    }
    // Once scrolling settles at an end the visitor just moved to, play the small elastic nudge.
    function settle() {
        var st = update();
        if (moved && !reduce) {
            if (st.end && !atEnd) bounce('bounce-end');
            else if (st.start && !atStart) bounce('bounce-start');
        }
        atStart = st.start; atEnd = st.end; moved = false;
    }
    function bounce(cls) {
        track.classList.remove('bounce-end', 'bounce-start');
        void track.offsetWidth; // restart the animation
        track.classList.add(cls);
    }
    track.addEventListener('animationend', function () { track.classList.remove('bounce-end', 'bounce-start'); });

    // Eased glide to a position (arrows and drag release). Snapping is paused while it runs.
    function glideTo(target) {
        target = Math.max(0, Math.min(maxLeft(), target));
        if (anim) cancelAnimationFrame(anim);
        if (reduce) { track.scrollLeft = target; return; }
        var from = track.scrollLeft, dist = target - from;
        if (Math.abs(dist) < 1) return;
        var dur = Math.min(800, Math.max(420, Math.abs(dist) * 0.6)), t0 = null;
        track.classList.add('animating');
        function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; } // ease-in-out cubic
        function step(ts) {
            if (t0 === null) t0 = ts;
            var t = Math.min(1, (ts - t0) / dur);
            track.scrollLeft = from + dist * ease(t);
            if (t < 1) anim = requestAnimationFrame(step);
            else { anim = null; track.classList.remove('animating'); }
        }
        anim = requestAnimationFrame(step);
    }
    function pageTarget(dir) {
        var starts = cardStarts(), left = track.scrollLeft, w = track.clientWidth, i;
        if (dir > 0) { for (i = 0; i < starts.length; i++) if (starts[i] >= left + w - 8) return starts[i]; return maxLeft(); }
        var goal = left - w;
        for (i = starts.length - 1; i >= 0; i--) if (starts[i] <= goal + 8) return starts[i];
        return 0;
    }
    function nearestStart(x) { return cardStarts().reduce(function (best, s) { return Math.abs(s - x) < Math.abs(best - x) ? s : best; }, 0); }
    prev.addEventListener('click', function () { glideTo(pageTarget(-1)); });
    next.addEventListener('click', function () { glideTo(pageTarget(1)); });

    track.addEventListener('scroll', function () {
        moved = true;
        requestAnimationFrame(update);
        clearTimeout(settleTimer); settleTimer = setTimeout(settle, 140);
    }, { passive: true });
    window.addEventListener('resize', update);

    // Scroll bar under the cards: drag the thumb to scrub, click the bar to glide there.
    var scrub = null;
    scrollbar.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        var rect = scrollbar.getBoundingClientRect(), ratio = track.scrollWidth / rect.width;
        if (e.target === bar) {
            if (anim) { cancelAnimationFrame(anim); anim = null; track.classList.remove('animating'); }
            scrub = { x: e.clientX, left: track.scrollLeft, ratio: ratio, id: e.pointerId };
            scrollbar.setPointerCapture(e.pointerId);
            scrollbar.classList.add('dragging'); track.classList.add('animating'); // no snapping mid-scrub
        } else {
            // Center the visible window on the click point.
            glideTo((e.clientX - rect.left) * ratio - track.clientWidth / 2);
        }
        e.preventDefault();
    });
    scrollbar.addEventListener('pointermove', function (e) {
        if (!scrub || e.pointerId !== scrub.id) return;
        track.scrollLeft = scrub.left + (e.clientX - scrub.x) * scrub.ratio;
    });
    function endScrub(e) {
        if (!scrub || e.pointerId !== scrub.id) return;
        scrub = null;
        scrollbar.classList.remove('dragging'); track.classList.remove('animating');
        glideTo(nearestStart(track.scrollLeft));
    }
    scrollbar.addEventListener('pointerup', endScrub);
    scrollbar.addEventListener('pointercancel', endScrub);

    // Click-and-drag with momentum for mouse users (touch and trackpads scroll natively).
    var drag = null, suppressClick = false;
    track.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        if (anim) { cancelAnimationFrame(anim); anim = null; track.classList.remove('animating'); }
        drag = { x: e.clientX, left: track.scrollLeft, lastX: e.clientX, lastT: performance.now(), v: 0, moved: false, id: e.pointerId };
    });
    track.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; track.classList.add('dragging'); track.setPointerCapture(e.pointerId); }
        if (!drag.moved) return;
        track.scrollLeft = drag.left - dx;
        var now = performance.now(), dt = now - drag.lastT;
        if (dt > 0) drag.v = 0.8 * ((e.clientX - drag.lastX) / dt) + 0.2 * drag.v;
        drag.lastX = e.clientX; drag.lastT = now;
    });
    function endDrag(e) {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        var d = drag; drag = null;
        if (!d.moved) return;
        suppressClick = true; setTimeout(function () { suppressClick = false; }, 0);
        track.classList.remove('dragging');
        glideTo(nearestStart(track.scrollLeft - d.v * 260)); // momentum, then settle on a card
    }
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    // A drag must not open the card it started on.
    track.addEventListener('click', function (e) { if (suppressClick) { e.preventDefault(); e.stopPropagation(); } }, true);

    fetch('data/news.json').then(function (r) {
        if (!r.ok) throw new Error('news.json ' + r.status);
        return r.json();
    }).then(function (data) {
        var items = (data.items || []).filter(function (i) {
            return i && typeof i.title === 'string' && i.title && typeof i.url === 'string' && /^https:\/\//.test(i.url);
        });
        if (!items.length) throw new Error('no items');
        pick(items, SHOW, PER_SOURCE).forEach(function (item, n) { track.appendChild(card(item, n)); });

        // Logo stack and credit line: every feed source in the list (pinned posts and bills excluded).
        var seen = {}, stack = document.getElementById('news-stack'), names = [];
        items.forEach(function (i) {
            if (i.kind === 'post' || i.kind === 'bill' || i.pinned || i.hand_picked || !i.source || seen[i.source]) return;
            seen[i.source] = 1; names.push(i.source);
            if (stack.children.length < 6) { var s = el('span'); s.title = i.source; s.appendChild(logoEl(i)); stack.appendChild(s); }
        });
        var hasBills = items.some(function (i) { return i.kind === 'bill'; });
        document.getElementById('news-sources-label').textContent = 'From ' + names.length + ' sources' + (hasBills ? ' and Congress.gov' : '');
        document.getElementById('news-credit').textContent = 'Headlines link to the original publishers. Sources: ' + names.join(', ') +
            (hasBills ? ', Congress.gov' : '') + '. Updated daily.';

        update();
        if (reduce || !('IntersectionObserver' in window)) { track.classList.add('in'); return; }
        var io = new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting) { track.classList.add('in'); io.disconnect(); }
        }, { threshold: 0.2 });
        io.observe(track);
    }).catch(function () {
        section.hidden = true; // never show an empty or broken section
    });
})();
