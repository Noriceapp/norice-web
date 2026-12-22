/* Norice v4 interactions, no dependencies */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) { if (k === 'class') n.className = attrs[k]; else n.setAttribute(k, attrs[k]); }
    if (text != null) n.textContent = text;
    return n;
  }
  function sv(tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function seg(box, labels, sel, pick) {
    if (!box) return; box.textContent = '';
    labels.forEach(function (l, i) {
      var b = el('button', { type: 'button', 'aria-pressed': String(i === sel) }, l);
      b.addEventListener('click', function () { pick(i); });
      box.appendChild(b);
    });
  }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- hero network ---------- */
  var C = { x: 260, y: 200 };
  var src = [{ id: 'a1', x: 78, y: 100, t: 'agent · claude' }, { id: 'a2', x: 64, y: 180, t: 'agent · gpt' }, { id: 'a3', x: 78, y: 260, t: 'bot · python' }];
  var dst = [{ id: 'd1', x: 442, y: 100, t: 'dex · amm' }, { id: 'd2', x: 456, y: 200, t: 'lending' }, { id: 'd3', x: 442, y: 310, t: 'bridge' }];
  var bad = { id: 'x1', x: 150, y: 360, t: 'drainer · 0x91c…' };
  var wires = {};
  function setupNet() {
    var W = $('wires'), N = $('nodes'); if (!W) return;
    src.concat(dst, [bad]).forEach(function (n) {
      var w = sv('line', { x1: n.x, y1: n.y, x2: C.x, y2: C.y, class: 'wire' });
      W.appendChild(w); wires[n.id] = w;
      var g = sv('g', { class: 'node ' + (n === bad ? 'bad' : (src.indexOf(n) >= 0 ? 'src' : 'dst')) });
      var wd = n.t.length * 6.8 + 22;
      g.appendChild(sv('rect', { x: n.x - wd / 2, y: n.y - 15, width: wd, height: 30, rx: 2 }));
      var tx = sv('text', { x: n.x, y: n.y + 4, 'text-anchor': 'middle' }); tx.textContent = n.t; g.appendChild(tx);
      N.appendChild(g);
    });
  }
  function travel(a, b, color, ms, done) {
    var D = $('dots'), dot = sv('circle', { r: 5, fill: color, cx: a.x, cy: a.y });
    D.appendChild(dot);
    var t0 = null;
    function f(ts) {
      if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / ms), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      dot.setAttribute('cx', a.x + (b.x - a.x) * e); dot.setAttribute('cy', a.y + (b.y - a.y) * e);
      if (p < 1) requestAnimationFrame(f); else { D.removeChild(dot); done && done(); }
    }
    if (reduce) { D.removeChild(dot); done && done(); } else requestAnimationFrame(f);
  }
  function burst(color) {
    var D = $('dots');
    for (var i = 0; i < 10; i++) {
      (function (i) {
        var ang = i / 10 * Math.PI * 2, c = sv('circle', { r: 3, fill: color, cx: C.x, cy: C.y });
        D.appendChild(c); var t0 = null;
        function f(ts) { if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / 600);
          c.setAttribute('cx', C.x + Math.cos(ang) * 70 * p); c.setAttribute('cy', C.y + Math.sin(ang) * 70 * p); c.setAttribute('opacity', 1 - p);
          if (p < 1) requestAnimationFrame(f); else D.removeChild(c); }
        if (reduce) D.removeChild(c); else requestAnimationFrame(f);
      })(i);
    }
  }
  var stats = { ok: 0, bad: 0, kept: 0 }, busy = false, toastTimer;
  function toast(color, t, s) {
    $('toast-dot').style.background = color; $('toast-t').textContent = t; $('toast-s').textContent = s;
    var T = $('toast'); T.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { T.classList.remove('on'); }, 3200);
  }
  function flash(cls) { var c = $('core'); c.classList.remove('ok', 'bad'); void c.getBBox(); c.classList.add(cls); setTimeout(function () { c.classList.remove(cls); }, 900); }
  function lit(ids, on) { ids.forEach(function (i) { wires[i].classList.toggle('live', on); }); }
  var swaps = [['0.42 ETH → USDC', 'sim 1.6s · slippage 0.3% · inside your rules'], ['300 USDC → ETH', 'sim 1.4s · exact approval · under daily cap'], ['repay 120 USDC', 'sim 1.2s · known contract · 2 years old']];
  var drains = [['approve(MAX) to a fresh wallet', 'spender has no code · blocked by default'], ['setApprovalForAll on all NFTs', 'operator over whole collection · blocked'], ['send 3 ETH to unknown address', 'not on allowlist · over per-send cap']];
  function runSwap() {
    if (busy) return; busy = true;
    var a = src[Math.floor(Math.random() * 3)], b = dst[Math.floor(Math.random() * 3)], s = swaps[Math.floor(Math.random() * 3)];
    lit([a.id], true);
    travel(a, C, '#9DB2D3', 700, function () {
      flash('ok'); lit([a.id], false); lit([b.id], true);
      travel(C, b, '#5CC79A', 700, function () {
        lit([b.id], false); stats.ok++; render(); busy = false;
        toast('#5CC79A', 'Signed by you · ' + s[0], s[1]);
      });
    });
  }
  function runDrain() {
    if (busy) return; busy = true;
    var s = drains[Math.floor(Math.random() * 3)];
    lit([bad.id], true);
    travel(bad, C, '#E0606F', 800, function () {
      flash('bad'); burst('#E0606F'); lit([bad.id], false);
      stats.bad++; stats.kept += 1200 + Math.floor(Math.random() * 8000); render(); busy = false;
      toast('#E0606F', 'Blocked · ' + s[0], s[1]);
    });
  }
  function render() { $('c-ok').textContent = stats.ok; $('c-bad').textContent = stats.bad; $('c-kept').textContent = '$' + stats.kept.toLocaleString('en-US'); }

  /* ---------- marquee ---------- */
  function setupMarquee() {
    var items = [['Bitcoin', 'CHAIN'], ['Ethereum', 'CHAIN'], ['Robinhood Chain', 'CHAIN'], ['Base', 'CHAIN'], ['Arbitrum', 'CHAIN'], ['Claude', 'MODEL'], ['GPT', 'MODEL'], ['Llama', 'LOCAL'], ['Qwen', 'LOCAL'], ['Mistral', 'MODEL'], ['AMM pools', 'DEX'], ['Order books', 'CLOB'], ['Lending', 'DEFI'], ['Bridges', 'INFRA'], ['Price oracles', 'DATA'], ['MCP agents', 'AGENT'], ['Python bots', 'AGENT'], ['Smart accounts', 'WALLET'], ['Hardware wallets', 'WALLET']];
    var T = $('track'); if (!T) return;
    for (var r = 0; r < 2; r++) items.forEach(function (it) {
      var c = el('div', { class: 'chip' }); c.appendChild(el('i')); c.appendChild(document.createTextNode(it[0])); c.appendChild(el('span', null, it[1]));
      if (r) c.setAttribute('aria-hidden', 'true'); T.appendChild(c);
    });
  }

  /* ---------- steps ---------- */
  var steps = [
    ['01', 'Plan', 'The model turns your goal into steps, filtered by your rules first.', 'norice://plan', [['k', '› goal: "bring my wallet back to 60/40"'], ['', '  model   hermes-405b'], ['', '  draft   swap 0.42 ETH → USDC on an allowlisted DEX'], ['g', '  ✓ allowed by policy · no new contracts']]],
    ['02', 'Read', 'Read-only calls: balances, oracle prices, pool depth. Nothing is written.', 'norice://read', [['k', '› read_chain(wallet, pools, oracle)'], ['', '  ETH 71%  ·  USDC 29%'], ['', '  pool depth 4.2M · oracle 1 ETH = 3,601 USDC'], ['q', '  0 writes · 0 signatures']]],
    ['03', 'Simulate', 'Code replays the exact transaction on the live chain and writes the receipt.', 'norice://simulate', [['k', '› simulate(tx) at head block'], ['', '  − 0.42 ETH'], ['', '  + 1,505.10 USDC  (worst case 1,497.60)'], ['g', '  ✓ approval exact · slippage 0.3% · gas $0.04']]],
    ['04', 'Sign', 'The receipt goes to your wallet. You sign, reject, or let a small allowance handle it.', 'norice://sign', [['k', '› request_sig → 0x7a…c91'], ['q', '  waiting for the owner…'], ['g', '  ✓ signed by owner · confirmed in 1 block'], ['', '  logged: receipt #4413']]]
  ];
  var stepIdx = 0, stepTimer;
  function renderSteps() {
    var box = $('steps'); if (!box) return; box.textContent = '';
    steps.forEach(function (s, i) {
      var b = el('button', { type: 'button', class: 'step', 'aria-pressed': String(i === stepIdx) });
      b.appendChild(el('span', { class: 'n' }, s[0] + ' / 04')); b.appendChild(el('h3', null, s[1])); b.appendChild(el('p', null, s[2]));
      b.addEventListener('click', function () { stepIdx = i; clearInterval(stepTimer); renderSteps(); });
      box.appendChild(b);
    });
    $('term-title').textContent = steps[stepIdx][3];
    var T = $('term'); T.textContent = '';
    steps[stepIdx][4].forEach(function (l) { T.appendChild(el('span', { class: l[0] }, l[1])); });
  }

  /* ---------- receipt ---------- */
  var scen = [
    { n: 'Clean swap', risk: ['LOW RISK', 'var(--ok)'], say: '“Sells 0.42 ETH for USDC to bring your wallet back to 60/40. Nothing else is touched.”', send: '0.42 ETH', back: '1,497.60 USDC', who: 'DEX router · verified · 2 years old', appr: 'exact · 0.42 ETH', flags: [['ok', '✓ VERIFIED'], ['ok', '✓ ALLOWLISTED'], ['ok', '✓ UNDER CAP'], ['ok', '✓ NO NEW APPROVALS']], v: ['ok', '✓ Matches what you asked for', 'Safe to sign.'], can: true },
    { n: 'Drain attempt', risk: ['BLOCKED', 'var(--bad)'], say: '“Gives an unknown address permission to spend all of your USDC, forever.”', send: '0 now · everything later', back: 'nothing', who: 'plain wallet · no code · 2 hours old', appr: 'UNLIMITED · never expires', flags: [['bad', '✕ UNLIMITED APPROVAL'], ['bad', '✕ SPENDER HAS NO CODE'], ['bad', '✕ NOT ALLOWLISTED']], v: ['bad', '✕ Blocked before it reached you', 'Your agent was told to approve only what the trade needs.'], can: false },
    { n: 'Fresh token', risk: ['NEEDS YOU', 'var(--warn)'], say: '“Buys 200 USDC of a token launched yesterday. Sell tax unknown.”', send: '200 USDC', back: '≈ 41,200 NEW', who: 'token contract · 19 hours old', appr: 'exact · 200 USDC', flags: [['ok', '✓ UNDER CAP'], ['warn', '! CONTRACT UNDER 7 DAYS'], ['warn', '! LOW LIQUIDITY']], v: ['warn', '! Held for your decision', 'Your rule holds tokens younger than 7 days.'], can: true }
  ];
  var sIdx = 0;
  function renderScen() {
    seg($('scen'), scen.map(function (s) { return s.n; }), sIdx, function (i) { sIdx = i; renderScen(); });
    var s = scen[sIdx];
    var r = $('r-risk'); r.textContent = s.risk[0]; r.style.color = s.risk[1];
    $('r-say').textContent = s.say; $('r-send').textContent = s.send; $('r-back').textContent = s.back; $('r-who').textContent = s.who; $('r-appr').textContent = s.appr;
    var F = $('r-flags'); F.textContent = ''; s.flags.forEach(function (f) { F.appendChild(el('span', { class: 'flag ' + f[0] }, f[1])); });
    var V = $('r-verdict'); V.className = 'verdict ' + s.v[0]; V.textContent = ''; var d = el('div', null, s.v[1]); d.appendChild(el('small', null, s.v[2])); V.appendChild(d);
    $('r-acts').hidden = !s.can; $('r-done').hidden = true;
  }
  function decide(yes) {
    var D = $('r-done'); D.hidden = false; $('r-acts').hidden = true;
    D.className = 'verdict ' + (yes ? 'ok' : 'bad'); D.textContent = yes ? '✓ Signed · confirmed · logged (demo)' : '✕ Rejected · nothing was sent';
    var again = el('button', { type: 'button', class: 'btn btn-sm', style: 'margin-left:auto' }, 'Replay');
    again.addEventListener('click', renderScen); D.appendChild(again);
  }

  /* ---------- guardrail builder ---------- */
  var rules = { exact: true, young: true, allow: false, cap: 2 };
  var caps = [100, 500, 1000, 5000];
  var reqs = [
    { t: 'Swap 0.4 ETH → USDC on known DEX', usd: 1440, exact: true, age: 700, listed: true, code: true },
    { t: 'approve(MAX) for a new router', usd: 0, exact: false, age: 400, listed: false, code: true },
    { t: 'Buy 200 USDC of a 1-day-old token', usd: 200, exact: true, age: 1, listed: false, code: true },
    { t: 'Repay 120 USDC on lending market', usd: 120, exact: true, age: 900, listed: true, code: true },
    { t: 'Send 2,000 USDC to a plain wallet', usd: 2000, exact: true, age: 0, listed: false, code: false }
  ];
  function judge(q) {
    if (!q.code && q.usd > 0) return ['block', 'Plain wallet as receiver: always held for you to send yourself'];
    if (rules.exact && !q.exact) return ['block', 'Unlimited approval'];
    if (rules.allow && !q.listed) return ['block', 'Contract not on your allowlist'];
    if (rules.young && q.age < 7) return ['hold', 'Contract younger than 7 days'];
    if (q.usd > caps[rules.cap]) return ['hold', 'Over your $' + caps[rules.cap].toLocaleString('en-US') + ' auto-sign cap'];
    return ['pass', 'Inside your rules'];
  }
  function renderRules() {
    var L = $('rule-list'); if (!L) return; L.textContent = '';
    [['exact', 'Block unlimited approvals', 'Agents may only approve the exact amount a trade needs.'], ['young', 'Hold young contracts', 'Anything deployed in the last 7 days waits for you.'], ['allow', 'Allowlist only', 'Agents can call only contracts you have approved.']].forEach(function (r) {
      var row = el('div', { class: 'rule' }), t = el('div'); t.appendChild(el('b', null, r[1])); t.appendChild(el('small', null, r[2])); row.appendChild(t);
      var sw = el('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(rules[r[0]]), 'aria-label': r[1] });
      sw.addEventListener('click', function () { rules[r[0]] = !rules[r[0]]; renderRules(); }); row.appendChild(sw); L.appendChild(row);
    });
    var row = el('div', { class: 'rule' }), t = el('div'); t.appendChild(el('b', null, 'Auto-sign cap per day')); t.appendChild(el('small', null, 'Small moves under this run inside an allowance. Bigger ones wait.')); row.appendChild(t);
    var cb = el('div', { class: 'caps', role: 'group', 'aria-label': 'Auto-sign cap' });
    caps.forEach(function (c, i) { var b = el('button', { type: 'button', 'aria-pressed': String(i === rules.cap) }, '$' + c.toLocaleString('en-US')); b.addEventListener('click', function () { rules.cap = i; renderRules(); }); cb.appendChild(b); });
    row.appendChild(cb); L.appendChild(row);
    var J = $('json'); J.textContent = '';
    var pairs = [['block_unlimited_approvals', rules.exact], ['hold_contracts_younger_than_days', rules.young ? 7 : 0], ['allowlist_only', rules.allow], ['auto_sign_under_usd_per_day', caps[rules.cap]], ['allowance_expires', '"7d"']];
    J.appendChild(document.createTextNode('{\n'));
    pairs.forEach(function (p, i) { J.appendChild(document.createTextNode('  ')); J.appendChild(el('span', { class: 'k' }, '"' + p[0] + '"')); J.appendChild(document.createTextNode(': ')); J.appendChild(el('span', { class: 'v' }, String(p[1]))); J.appendChild(document.createTextNode(i < pairs.length - 1 ? ',\n' : '\n')); });
    J.appendChild(document.createTextNode('}'));
    var B = $('tests'); B.textContent = ''; var n = { pass: 0, hold: 0, block: 0 };
    reqs.forEach(function (q) {
      var v = judge(q); n[v[0]]++;
      var tr = el('tr'), td = el('td', null, q.t); td.appendChild(el('span', { class: 'why' }, v[1])); tr.appendChild(td);
      var r = el('td'); r.appendChild(el('span', { class: 'res ' + v[0] }, v[0].toUpperCase())); tr.appendChild(r); B.appendChild(tr);
    });
    $('rule-sum').textContent = n.pass + ' pass · ' + n.hold + ' hold · ' + n.block + ' block';
  }

  /* ---------- models ---------- */
  var models = [
    { n: 'Hermes 405B', j: 'Planning, long reasoning', c: '128K', need: 150, k: 'reason' },
    { n: 'Llama 70B', j: 'General chat, research', c: '128K', need: 42, k: 'reason' },
    { n: 'Mistral Large', j: 'Multilingual answers', c: '128K', need: 70, k: 'reason' },
    { n: 'Qwen 32B', j: 'Private strategy, code', c: '32K', need: 22, k: 'fast' },
    { n: 'Llama 8B', j: 'Quick answers, summaries', c: '128K', need: 8, k: 'fast' },
    { n: 'Watcher 8B', j: '24/7 price watching, alerts', c: '16K', need: 6, k: 'fast' }
  ];
  var mf = 0, ri = 1, rams = [16, 32, 64, 128];
  function renderModels() {
    seg($('mfilter'), ['All', 'Reasoning', 'Fast'], mf, function (i) { mf = i; renderModels(); });
    seg($('ram'), rams.map(function (r) { return r + ' GB'; }), ri, function (i) { ri = i; renderModels(); });
    var B = $('mbody'); if (!B) return; B.textContent = '';
    models.filter(function (m) { return mf === 0 || (mf === 1 ? m.k === 'reason' : m.k === 'fast'); }).forEach(function (m) {
      var tr = el('tr'); tr.appendChild(el('td', null, m.n)); tr.appendChild(el('td', null, m.j)); tr.appendChild(el('td', { class: 'm' }, m.c)); tr.appendChild(el('td', { class: 'm' }, 'at launch'));
      var ok = m.need <= rams[ri] * .75, td = el('td'); td.appendChild(el('span', { class: 'fit ' + (ok ? 'y' : 'n') }, ok ? '✓ YES · ~' + m.need + ' GB' : 'NEEDS ~' + m.need + ' GB')); tr.appendChild(td); B.appendChild(tr);
    });
  }

  /* ---------- code ---------- */
  var codes = [
    ['CURL', 'curl $NORICE_API_URL/v1/chat/completions \\\n  -H "Authorization: Bearer $NORICE_KEY" \\\n  -d \'{\n    "model": "hermes-405b",\n    "messages": [{"role": "user", "content": "Rebalance to 60/40"}]\n  }\''],
    ['JS', 'import OpenAI from "openai";\n\nconst norice = new OpenAI({\n  baseURL: process.env.NORICE_API_URL + "/v1",\n  apiKey: process.env.NORICE_KEY,\n});\n\nconst res = await norice.chat.completions.create({\n  model: "qwen-32b",\n  messages: [{ role: "user", content: "Watch ETH for me" }],\n});'],
    ['MCP', '{\n  "mcpServers": {\n    "norice": { "url": "YOUR_NORICE_MCP_URL" }\n  }\n}\n\n// tools: read_chain · plan · simulate · request_sig · get_policy\n// your MCP URL is shown in the dashboard at launch\n// there is no signing tool, by design']
  ];
  var ci = 0;
  function renderCode() {
    var T = $('ctabs'); if (!T) return; T.textContent = '';
    codes.forEach(function (c, i) { var b = el('button', { type: 'button', role: 'tab', 'aria-selected': String(i === ci) }, c[0]); b.addEventListener('click', function () { ci = i; renderCode(); }); T.appendChild(b); });
    var cp = el('button', { type: 'button', class: 'copy' }, 'COPY');
    cp.addEventListener('click', function () { try { navigator.clipboard.writeText(codes[ci][1]).catch(function () {}); } catch (e) {} cp.textContent = 'COPIED ✓'; });
    T.appendChild(cp);
    $('code').textContent = codes[ci][1];
  }

  /* ---------- waitlist ---------- */
  function setupForm() {
    var f = $('waitlist'); if (!f) return; var err = $('wl-error');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = f.email.value.trim(), wallet = f.wallet.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Please enter a valid email address.'; f.email.focus(); return; }
      if (wallet && !/^0x[a-fA-F0-9]{40}$/.test(wallet)) { err.textContent = 'A wallet address starts with 0x and has 42 characters.'; f.wallet.focus(); return; }
      err.textContent = '';
      var btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Sending…';
      fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(f)).toString() })
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          var box = f.parentNode; box.textContent = '';
          var d = el('div', { class: 'verdict ok', style: 'margin:26px' }); var t = el('div', null, "✓ You're on the list"); t.appendChild(el('small', null, "We'll email " + email + ' when your wave opens.')); d.appendChild(t); box.appendChild(d);
        })
        .catch(function () { btn.disabled = false; btn.textContent = 'Join the waitlist'; err.textContent = "Couldn't send that. Please try again in a minute."; });
    });
  }

  function init() {
    setupNet(); setupMarquee(); renderSteps(); renderScen(); renderRules(); renderModels(); renderCode(); setupForm(); render();
    $('run-swap').addEventListener('click', runSwap); $('run-drain').addEventListener('click', runDrain);
    $('r-sign').addEventListener('click', function () { decide(true); }); $('r-reject').addEventListener('click', function () { decide(false); });
    if (!reduce) stepTimer = setInterval(function () { stepIdx = (stepIdx + 1) % 4; renderSteps(); }, 4200);
    setTimeout(runSwap, 900);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
