/* lapus.me — motion and small behaviours. No dependencies. */
(function () {
  var root = document.documentElement;
  var page = document.getElementById('page');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- clock (visitor's local time, like the original) ---------- */
  var clock = document.getElementById('clock');
  function tick() {
    clock.textContent = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
  tick();
  setInterval(tick, 1000);
  document.getElementById('year').textContent = new Date().getFullYear();

  /* ---------- hero paragraph: split into words, stagger by line ---------- */
  var heroP = document.getElementById('hero-text');
  var words = heroP.textContent.trim().split(/\s+/);
  heroP.textContent = '';
  words.forEach(function (w, i) {
    var s = document.createElement('span');
    s.className = 'w';
    s.textContent = w;
    heroP.appendChild(s);
    if (i < words.length - 1) heroP.appendChild(document.createTextNode(' '));
  });
  function markLines() {
    var line = -1, lastTop = null;
    heroP.querySelectorAll('.w').forEach(function (s) {
      if (s.offsetTop !== lastTop) { line++; lastTop = s.offsetTop; }
      s.style.setProperty('--line', line);
    });
  }
  markLines();

  /* ---------- intro timeline ---------- */
  var intro = document.getElementById('intro');
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      page.classList.add('is-ready');
      setTimeout(function () { intro.classList.add('is-out'); }, reduce ? 0 : 1700);
    });
  });

  /* ---------- scroll-driven pieces ---------- */
  var reveals = [].slice.call(document.querySelectorAll('.rv, .rv-s'));
  var track = document.getElementById('track');
  var trigger = document.getElementById('trigger');
  var footerFx = document.getElementById('footer-fx');
  var metrics = { tops: [], heights: [], trigTop: 0, footTop: 0, footH: 1, hx: 0, vh: 0 };

  function absTop(el) {
    var y = 0;
    while (el) { y += el.offsetTop; el = el.offsetParent; }
    return y;
  }
  function measure() {
    metrics.vh = window.innerHeight;
    metrics.tops = reveals.map(absTop);
    metrics.heights = reveals.map(function (el) { return el.offsetHeight; });
    metrics.trigTop = absTop(trigger);
    metrics.footTop = absTop(footerFx);
    metrics.footH = footerFx.offsetHeight || 1;
    metrics.hx = parseFloat(getComputedStyle(root).getPropertyValue('--hx')) || 0;
    markLines();
  }

  var xTarget = 0, xNow = 0, lastT = 0, rafId = 0;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function onScroll() {
    var y = window.scrollY, vh = metrics.vh;
    // in-view reveals (play in, and reset when fully out of view)
    for (var i = 0; i < reveals.length; i++) {
      var top = metrics.tops[i] - y;
      var inView = top < vh && top + metrics.heights[i] > 0;
      reveals[i].classList.toggle('in', inView);
    }
    // horizontal process track
    if (metrics.hx) {
      var start = metrics.trigTop - vh + 119;
      xTarget = -metrics.hx * clamp((y - start) / 2500);
      if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(stepTrack); }
    }
    // footer reveal
    var p = clamp((y + vh - metrics.footTop) / metrics.footH);
    footerFx.style.opacity = p;
    footerFx.style.transform = 'translateY(' + (-280 * (1 - p)) + 'px)';
  }
  function stepTrack(t) {
    var dt = Math.min((t - lastT) / 1000, .1); lastT = t;
    // overdamped spring (stiffness 400, damping 50, mass .1) ≈ exponential approach at 8.1/s
    xNow += (xTarget - xNow) * (reduce ? 1 : 1 - Math.exp(-8.1 * dt));
    if (Math.abs(xTarget - xNow) < .05) xNow = xTarget;
    track.style.transform = 'translate3d(' + xNow + 'px,0,0)';
    rafId = xNow === xTarget ? 0 : requestAnimationFrame(stepTrack);
  }

  function refresh() { measure(); if (!metrics.hx) { track.style.transform = ''; xNow = xTarget = 0; } onScroll(); }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  refresh();

  /* ---------- back to top ---------- */
  document.getElementById('to-top').addEventListener('click', function (e) {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  });

  /* ---------- selected work: hover preview + video viewer ---------- */
  var list = document.getElementById('work-list');
  var peek = document.getElementById('peek');
  if (list && peek && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var pImg = peek.querySelector('img'), px = 0, py = 0, ptx = 0, pty = 0, pRaf = 0, pLast = 0, pOn = false;
    function pStep(t) {
      var dt = Math.min((t - pLast) / 1000, .1); pLast = t;
      var k = reduce ? 1 : 1 - Math.exp(-9 * dt);
      px += (ptx - px) * k; py += (pty - py) * k;
      if (Math.abs(ptx - px) < .1 && Math.abs(pty - py) < .1) { px = ptx; py = pty; }
      peek.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)';
      pRaf = (px === ptx && py === pty) ? 0 : requestAnimationFrame(pStep);
    }
    function peekOff() {
      pOn = false; peek.classList.remove('is-on'); list.classList.remove('is-hot');
      [].forEach.call(list.children, function (li) { li.classList.remove('is-hot'); });
    }
    list.addEventListener('mousemove', function (e) {
      var li = e.target.closest && e.target.closest('.proj');
      if (!li) { peekOff(); return; }
      var vw = window.innerWidth;
      ptx = Math.max(vw * .62, Math.min(vw * .73, e.clientX + peek.offsetWidth * .2)); pty = e.clientY;
      if (!pOn) { pOn = true; px = ptx; py = pty; }
      if (!li.classList.contains('is-hot')) {
        [].forEach.call(list.children, function (o) { o.classList.toggle('is-hot', o === li); });
        var src = li.querySelector('.proj__link').getAttribute('data-peek');
        if (pImg.getAttribute('src') !== src) pImg.setAttribute('src', src);
      }
      list.classList.add('is-hot'); peek.classList.add('is-on');
      if (!pRaf) { pLast = performance.now(); pRaf = requestAnimationFrame(pStep); }
    }, { passive: true });
    list.addEventListener('mouseleave', peekOff);
    window.addEventListener('scroll', function () { if (pOn) peekOff(); }, { passive: true });
  }

  var viewer = document.getElementById('viewer');
  var dataEl = document.getElementById('work-data');
  if (viewer && dataEl && list) {
    var work = JSON.parse(dataEl.textContent);
    var vVideo = document.getElementById('viewer-video');
    var vClips = document.getElementById('viewer-clips');
    var vClose = document.getElementById('viewer-close');
    var cur = null, curIdx = 0, opener = null;
    function play(i, auto) {
      curIdx = i;
      var c = cur.clips[i];
      vVideo.poster = 'assets/img/work/' + c.id + '.jpg';
      vVideo.src = 'assets/video/' + c.id + '.mp4';
      [].forEach.call(vClips.querySelectorAll('button'), function (b, n) {
        if (n === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      if (auto) { var p = vVideo.play(); if (p && p.catch) p.catch(function () {}); }
    }
    function openViewer(slug, from) {
      cur = work[slug]; if (!cur) return;
      opener = from || null;
      document.getElementById('viewer-sub').textContent = cur.sub;
      document.getElementById('viewer-title').textContent = cur.title;
      document.getElementById('viewer-desc').textContent = cur.desc;
      vClips.textContent = '';
      vClips.hidden = cur.clips.length < 2;
      cur.clips.forEach(function (c, i) {
        var li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), tm = document.createElement('time');
        b.type = 'button'; b.setAttribute('data-cursor', 'link');
        s.textContent = c.title; tm.textContent = c.dur;
        b.appendChild(s); b.appendChild(tm); li.appendChild(b); vClips.appendChild(li);
        b.addEventListener('click', function () { play(i, true); });
      });
      viewer.hidden = false; root.classList.add('is-locked'); viewer.scrollTop = 0;
      requestAnimationFrame(function () { viewer.classList.add('is-open'); });
      play(0, true);
      vClose.focus({ preventScroll: true });
      if (location.hash !== '#work/' + slug) history.pushState({ work: slug }, '', '#work/' + slug);
    }
    function closeViewer(fromPop) {
      if (viewer.hidden) return;
      vVideo.pause(); vVideo.removeAttribute('src'); vVideo.load();
      viewer.classList.remove('is-open'); viewer.hidden = true; root.classList.remove('is-locked');
      if (!fromPop && location.hash.indexOf('#work/') === 0) history.pushState(null, '', location.pathname + location.search);
      if (opener) opener.focus({ preventScroll: true });
      cur = null;
    }
    list.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-project]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      openViewer(a.getAttribute('data-project'), a);
    });
    vClose.addEventListener('click', function () { closeViewer(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeViewer(); });
    vVideo.addEventListener('ended', function () { if (cur && curIdx < cur.clips.length - 1) play(curIdx + 1, true); });
    function fromHash() {
      var m = /^#work\/([\w-]+)$/.exec(location.hash);
      if (m && work[m[1]]) { if (!cur) openViewer(m[1]); } else closeViewer(true);
    }
    window.addEventListener('popstate', fromHash);
    if (/^#work\//.test(location.hash)) setTimeout(fromHash, reduce ? 0 : 2600);
  }

  /* ---------- custom cursor ---------- */
  var cursor = document.getElementById('cursor');
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var cx = 0, cy = 0, tx = 0, ty = 0, seen = false, cRaf = 0, cLast = 0;
    function cStep(t) {
      var dt = Math.min((t - cLast) / 1000, .1); cLast = t;
      // spring (stiffness 400, damping 30, mass .1) ≈ exponential approach at 14/s
      var k = 1 - Math.exp(-14 * dt);
      cx += (tx - cx) * k; cy += (ty - cy) * k;
      if (Math.abs(tx - cx) < .05 && Math.abs(ty - cy) < .05) { cx = tx; cy = ty; }
      cursor.style.transform = 'translate3d(' + cx + 'px,' + cy + 'px,0)';
      cRaf = (cx === tx && cy === ty) ? 0 : requestAnimationFrame(cStep);
    }
    window.addEventListener('mousemove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!seen) { seen = true; cx = tx; cy = ty; root.classList.add('has-cursor'); cursor.style.opacity = 1; }
      var hit = e.target.closest && e.target.closest('[data-cursor]');
      var kind = hit ? hit.getAttribute('data-cursor') : '';
      cursor.classList.toggle('is-link', kind === 'link');
      cursor.classList.toggle('is-email', kind === 'email');
      if (!cRaf) { cLast = performance.now(); cRaf = requestAnimationFrame(cStep); }
    }, { passive: true });
    document.addEventListener('mouseleave', function () { cursor.style.opacity = 0; });
    document.addEventListener('mouseenter', function () { if (seen) cursor.style.opacity = 1; });
  }
})();
