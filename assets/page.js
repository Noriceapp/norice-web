/* Norice: menu drawer, scroll and swipe motion. Shared by every page. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  /* ---------- menu drawer (three lines, top right) ---------- */
  var btn = doc.getElementById('menu-btn'), links = doc.getElementById('main-links');
  if (btn && links) {
    var onHome = location.pathname === '/' || /index\.html$/.test(location.pathname);
    var home = onHome ? '' : '/';
    var drawer = doc.createElement('aside');
    drawer.className = 'drawer'; drawer.id = 'drawer'; drawer.setAttribute('aria-label', 'Menu'); drawer.hidden = true;
    var items = Array.prototype.map.call(links.querySelectorAll('a'), function (a, i) {
      return '<a href="' + a.getAttribute('href') + '" style="--i:' + i + '"><span class="dn">' + String(i + 1).padStart(2, '0') + '</span>' + a.textContent + '<span class="da">→</span></a>';
    }).join('');
    drawer.innerHTML =
      '<div class="drawer-scrim" data-close></div>' +
      '<div class="drawer-panel" role="dialog" aria-modal="true" aria-label="Menu">' +
      '<div class="drawer-top"><span class="flabel">MENU</span><button type="button" class="drawer-x" data-close aria-label="Close menu">✕</button></div>' +
      '<nav class="drawer-links">' + items + '</nav>' +
      '<a href="' + home + '#list" class="btn btn-blue drawer-cta">Join the waitlist →</a>' +
      '<div class="drawer-foot"><a href="/terms.html">Terms</a><a href="/privacy.html">Privacy</a><span class="micro">Swipe right to close</span></div>' +
      '</div>';
    doc.body.appendChild(drawer);
    var panel = drawer.querySelector('.drawer-panel'); panel.tabIndex = -1;
    function setOpen(open) {
      if (open) { drawer.hidden = false; requestAnimationFrame(function () { drawer.classList.add('open'); }); }
      else { drawer.classList.remove('open'); setTimeout(function () { if (!drawer.classList.contains('open')) drawer.hidden = true; }, 380); panel.style.transform = ''; }
      root.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (open) setTimeout(function () { panel.focus({ preventScroll: true }); }, 60);
      else btn.focus({ preventScroll: true });
    }
    btn.setAttribute('aria-controls', 'drawer');
    btn.addEventListener('click', function () { setOpen(!drawer.classList.contains('open')); });
    drawer.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]') || e.target.closest('a')) setOpen(false);
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('open')) setOpen(false); });
    // swipe right to close
    var sx = null, dx = 0;
    panel.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; dx = 0; panel.style.transition = 'none'; }, { passive: true });
    panel.addEventListener('touchmove', function (e) { if (sx === null) return; dx = Math.max(0, e.touches[0].clientX - sx); panel.style.transform = 'translateX(' + dx + 'px)'; }, { passive: true });
    panel.addEventListener('touchend', function () { panel.style.transition = ''; if (dx > 70) setOpen(false); else panel.style.transform = ''; sx = null; });
  }

  /* ---------- 3D compass star in the hero demo ---------- */
  var wrap = doc.getElementById('net-wrap'), core = doc.getElementById('core');
  if (wrap && doc.getElementById('star')) (function () {
    var N = 14, DEPTH = 1.15; // layers and px between them
    var box = doc.createElement('div'); box.className = 'star3d'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<div class="star3d-glow"></div>';
    var rig = doc.createElement('div'); rig.className = 'star3d-rig'; box.appendChild(rig);
    var html = '';
    for (var i = 0; i < N; i++) {
      var z = (i - (N - 1) / 2) * DEPTH, k = i / (N - 1);
      var cls = i === N - 1 ? 'face front' : i === 0 ? 'face back' : 'side';
      var col = i === N - 1 ? '' : i === 0 ? '#3E5A88' : 'rgb(' + Math.round(24 + 18 * k) + ',' + Math.round(33 + 26 * k) + ',' + Math.round(52 + 40 * k) + ')';
      html += '<svg class="' + cls + '" viewBox="0 0 100 100" style="transform:translateZ(' + z.toFixed(2) + 'px)"' + (col ? ' fill="' + col + '"' : '') + '><use href="#star"/></svg>';
    }
    rig.innerHTML = html;
    wrap.appendChild(box);
    wrap.classList.add('has-3d');
    
    // compass physics: the heading swings to a new bearing with a little overshoot
    var head = 0, hv = 0, target = 0, yaw = 0, yv = 0.35, pitch = 22, pv = 0, t0 = performance.now(), last = t0, nextSwing = t0 + 2600;
    var drag = null, scrollKick = 0, lastY = window.scrollY;
    function swing(amount) { target = head + amount; }
    function frame(now) {
      var dt = Math.min(48, now - last) / 16.67; last = now;
      if (!reduce) {
        if (now > nextSwing && !drag) { swing((Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 110)); nextSwing = now + 3200 + Math.random() * 2200; }
        // spring toward the bearing (compass needle)
        hv += ((target - head) * 0.018 - hv * 0.085) * dt; head += hv * dt;
        if (!drag) {
          yv += (0.35 - yv) * 0.02 * dt;                    // ease back to a slow turn
          pv += ((22 + Math.sin((now - t0) / 1900) * 9 - pitch) * 0.03 - pv * 0.12) * dt;
        }
        yaw += (yv + scrollKick) * dt; pitch += pv * dt; scrollKick *= Math.pow(0.9, dt);
      }
      rig.style.transform = 'rotateX(' + pitch.toFixed(2) + 'deg) rotateY(' + yaw.toFixed(2) + 'deg) rotateZ(' + head.toFixed(2) + 'deg)';
      if (!reduce) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // drag to spin (mouse or finger), with inertia
    box.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, t: performance.now() }; box.setPointerCapture(e.pointerId); box.classList.add('grab'); });
    box.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y, dtm = Math.max(8, performance.now() - drag.t);
      yaw += dx * 0.9; pitch = Math.max(-60, Math.min(70, pitch - dy * 0.6));
      yv = dx * 0.9 / (dtm / 16.67); pv = 0;
      drag.x = e.clientX; drag.y = e.clientY; drag.t = performance.now();
      if (reduce) requestAnimationFrame(frame);
    });
    function endDrag() { if (!drag) return; drag = null; box.classList.remove('grab'); yv = Math.max(-25, Math.min(25, yv)); }
    box.addEventListener('pointerup', endDrag); box.addEventListener('pointercancel', endDrag);
    // scrolling gives it a push
    window.addEventListener('scroll', function () { var y = window.scrollY; scrollKick = Math.max(-12, Math.min(12, scrollKick + (y - lastY) * 0.06)); lastY = y; }, { passive: true });
    // the demo's sign / block events: glow and a quick swing
    if (core && 'MutationObserver' in window) new MutationObserver(function () {
      var ok = core.classList.contains('ok'), bad = core.classList.contains('bad');
      box.classList.toggle('ok', ok); box.classList.toggle('bad', bad);
      if (ok) { swing(180); yv += 6; } if (bad) { hv += (Math.random() < 0.5 ? -1 : 1) * 9; pv -= 3; }
    }).observe(core, { attributes: true, attributeFilter: ['class'] });
  })();

  if (reduce || !('IntersectionObserver' in window)) return;
  root.classList.add('motion');

  /* ---------- scroll progress line ---------- */
  var bar = doc.createElement('div'); bar.className = 'progress'; doc.body.appendChild(bar);

  /* ---------- reveal on scroll, in 3D ---------- */
  var sel = '.sec-head,.hero-copy>*,.stage,.card,.price,.step,.panel,.faq details,.coin,.final .wrap>*,.doc>*,.doc section,.fgrid>*';
  var els = Array.prototype.filter.call(doc.querySelectorAll(sel), function (el) {
    return !el.closest('.drawer') && !(el.parentElement && el.parentElement.closest('.rv'));
  });
  els.forEach(function (el) {
    el.classList.add('rv');
    var sib = Array.prototype.indexOf.call(el.parentElement.children, el);
    el.style.setProperty('--d', Math.min(sib, 6) * 70 + 'ms');
  });
  function show(el) {
    if (el.classList.contains('in')) return;
    el.classList.add('in'); if (io) io.unobserve(el);
    setTimeout(function () { el.classList.add('settled'); }, 1000 + (parseInt(el.style.getPropertyValue('--d'), 10) || 0));
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var row = e.target.parentElement && e.target.parentElement.classList.contains('swipe') ? e.target.parentElement.children : [e.target];
      Array.prototype.forEach.call(row, show);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  els.forEach(function (el) { io.observe(el); });

  /* ---------- 3D tilt: follows the mouse on desktop ---------- */
  if (!coarse) {
    Array.prototype.forEach.call(doc.querySelectorAll('.card,.price,.stage'), function (el) {
      el.classList.add('tilt');
      var max = el.classList.contains('stage') ? 5 : 7;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty('--ry', (x * max).toFixed(2) + 'deg');
        el.style.setProperty('--rx', (-y * max).toFixed(2) + 'deg');
        el.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(1) + '%');
        el.classList.add('tilting');
      });
      el.addEventListener('pointerleave', function () {
        el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.classList.remove('tilting');
      });
    });
  }

  /* ---------- scroll-linked 3D (works while swiping on a phone) ---------- */
  var stage = doc.querySelector('.stage');
  var flow = coarse ? Array.prototype.slice.call(doc.querySelectorAll('.card,.price,.step')) : [];
  var ticking = false;
  function frame() {
    ticking = false;
    var vh = window.innerHeight, max = root.scrollHeight - vh;
    if (window.scrollY >= max - 60) els.forEach(show);
    bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')';
    if (stage) {
      var t = Math.min(1, Math.max(0, window.scrollY / (vh * 0.9)));
      stage.style.setProperty('--sx', (t * 16).toFixed(2) + 'deg');
      stage.style.setProperty('--ss', (1 - t * 0.06).toFixed(3));
    }
    for (var i = 0; i < flow.length; i++) {
      var el = flow[i]; if (!el.classList.contains('in')) continue;
      var r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) continue;
      var c = (r.top + r.height / 2) / vh - 0.5; // -0.5 top .. 0.5 bottom
      el.style.setProperty('--rx', (c * 14).toFixed(2) + 'deg');
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  frame();

  /* ---------- swipe cards on phones, with dots ---------- */
  Array.prototype.forEach.call(doc.querySelectorAll('.road,.prices'), function (row) {
    row.classList.add('swipe');
    var kids = Array.prototype.slice.call(row.children);
    var dots = doc.createElement('div'); dots.className = 'dots'; dots.setAttribute('aria-hidden', 'true');
    kids.forEach(function (k, i) {
      var b = doc.createElement('button'); b.type = 'button'; b.tabIndex = -1;
      b.addEventListener('click', function () { row.scrollTo({ left: k.offsetLeft - row.offsetLeft - 24, behavior: 'smooth' }); });
      dots.appendChild(b);
    });
    row.parentNode.insertBefore(dots, row.nextSibling);
    function mark() {
      var mid = row.scrollLeft + row.clientWidth / 2, best = 0, bd = 1e9;
      kids.forEach(function (k, i) { var d = Math.abs(k.offsetLeft - row.offsetLeft + k.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
      Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i === best); });
      kids.forEach(function (k, i) { k.classList.toggle('focus', i === best); });
      if (row.scrollWidth > row.clientWidth + 4) kids.forEach(function (k) {
        var off = (k.offsetLeft - row.offsetLeft + k.offsetWidth / 2 - mid) / row.clientWidth;
        k.style.setProperty('--ry', Math.max(-30, Math.min(30, -off * 40)).toFixed(2) + 'deg');
      });
    }
    row.addEventListener('scroll', function () { requestAnimationFrame(mark); }, { passive: true });
    window.addEventListener('resize', mark);
    mark();
  });
})();
