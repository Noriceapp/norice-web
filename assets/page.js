/* Norice sub-pages: mobile menu */
(function () {
  'use strict';
  var mb = document.getElementById('menu-btn'), ml = document.getElementById('main-links');
  if (!mb || !ml) return;
  function set(open) { ml.classList.toggle('open', open); mb.setAttribute('aria-expanded', String(open)); mb.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
  mb.addEventListener('click', function () { set(!ml.classList.contains('open')); });
  ml.addEventListener('click', function (e) { if (e.target.tagName === 'A') set(false); });
})();
