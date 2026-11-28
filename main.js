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
