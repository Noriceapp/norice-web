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
    var items = [['Claude', 'MODEL'], ['GPT', 'MODEL'], ['Llama', 'LOCAL'], ['Qwen', 'LOCAL'], ['Mistral', 'MODEL'], ['AMM pools', 'DEX'], ['Order books', 'CLOB'], ['Lending', 'DEFI'], ['Bridges', 'INFRA'], ['Price oracles', 'DATA'], ['MCP agents', 'AGENT'], ['Python bots', 'AGENT'], ['Smart accounts', 'WALLET'], ['Hardware wallets', 'WALLET']];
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
    { n: 'Fresh token', risk: ['NEEDS YOU', 'var(--warn)'], say: '“Buys 200 USDC of a token launched yesterday. Sell tax unknown.”', send: '200 USDC', back: '≈ 41,200 NEW', who: 'token contract · 19 hours old', appr: 'exact · 200 USDC', flags: [['ok', '✓ UNDER CAP'], ['warn', '! CONTRACT UNDER 7 DAYS'], ['warn', '! LOW LIQUIDITY']], v: ['warn', '! Held for your decision', 'Your rule holds tokens younger than 7 days.'], can: true },
    { n: 'Paste a real tx', live: true }
  ];
  var sIdx = 0;
  function renderScen() {
    seg($('scen'), scen.map(function (s) { return s.n; }), sIdx, function (i) { sIdx = i; renderScen(); });
    var s = scen[sIdx];
    $('txf').hidden = !s.live; $('scen-note').textContent = s.live ? 'Read-only. Data comes straight from the Robinhood Chain explorer.' : 'Demo only. No real transaction is sent.';
    setLabels(!!s.live);
    if (s.live) { renderReal(); return; }
    var r = $('r-risk'); r.textContent = s.risk[0]; r.style.color = s.risk[1];
    $('r-say').textContent = s.say; $('r-send').textContent = s.send; $('r-back').textContent = s.back; $('r-who').textContent = s.who; $('r-appr').textContent = s.appr;
    var F = $('r-flags'); F.textContent = ''; s.flags.forEach(function (f) { F.appendChild(el('span', { class: 'flag ' + f[0] }, f[1])); });
    var V = $('r-verdict'); V.className = 'verdict ' + s.v[0]; V.textContent = ''; var d = el('div', null, s.v[1]); d.appendChild(el('small', null, s.v[2])); V.appendChild(d);
    $('r-acts').hidden = !s.can; $('r-done').hidden = true;
  }
  /* ---------- real transaction receipt (read-only, Robinhood Chain) ---------- */
  var EXP = 'https://robinhoodchain.blockscout.com';
  var real = null, realBusy = false;
  function setLabels(live) {
    var L = live ? ['What left the wallet', 'What came back', 'Other side', 'Approval'] : ['You send', 'Worst case back', 'Other side', 'Approval'];
    ['l-send', 'l-back', 'l-who', 'l-appr'].forEach(function (id, i) { $(id).textContent = L[i]; });
  }
  function units(v, dec) {
    try {
      var b = BigInt(v || '0'), d = BigInt(dec == null ? 18 : dec), base = 10n ** d, w = b / base, f = b % base;
      var s = w.toLocaleString('en-US');
      if (f > 0n) { var fs = f.toString().padStart(Number(d), '0').slice(0, 6).replace(/0+$/, ''); if (fs) s += '.' + fs; else if (w === 0n) s = '< 0.000001'; }
      return s;
    } catch (e) { return String(v); }
  }
  function shortA(a) { return a ? a.slice(0, 6) + '…' + a.slice(-4) : '?'; }
  async function getJ(p) { var r = await fetch(EXP + p); if (!r.ok) throw new Error(r.status); return r.json(); }
  async function readTx(h) {
    if (realBusy) return;
    if (!/^0x[a-fA-F0-9]{64}$/.test(h)) { real = { err: 'That doesn’t look like a transaction hash. It starts with 0x and has 66 characters.' }; renderReal(); return; }
    realBusy = true; real = { loading: true }; renderReal();
    try {
      var res = await Promise.all([getJ('/api/v2/transactions/' + h), getJ('/api/v2/transactions/' + h + '/token-transfers').catch(function () { return { items: [] }; }), getJ('/api/v2/transactions/' + h + '/internal-transactions').catch(function () { return { items: [] }; })]);
      var tx = res[0], tts = res[1].items || [], its = res[2].items || [];
      var me = (tx.from && tx.from.hash || '').toLowerCase();
      var O = {}, I = {};
      function add(m, sym, v, dec) { if (!m[sym]) m[sym] = { v: 0n, d: dec }; try { m[sym].v += BigInt(v || '0'); } catch (e) {} }
      if (tx.value && tx.value !== '0') add(O, 'ETH', tx.value, 18);
      tts.forEach(function (t) {
        var sym = (t.token && t.token.symbol) || '?', v = t.total && t.total.value != null ? t.total.value : '1', d = t.total && t.total.decimals != null ? t.total.decimals : 0;
        if (t.from && t.from.hash.toLowerCase() === me) add(O, sym, v, d);
        if (t.to && t.to.hash.toLowerCase() === me) add(I, sym, v, d);
      });
      its.forEach(function (t) { if (t.to && t.to.hash.toLowerCase() === me && t.value && t.value !== '0') add(I, 'ETH', t.value, 18); });
      function list(m) { return Object.keys(m).map(function (k) { return units(m[k].v.toString(), m[k].d) + ' ' + k; }); }
      var out = list(O), inn = list(I);
      var to = tx.to || {}, raw = (tx.raw_input || '').toLowerCase(), sel = raw.slice(0, 10);
      var appr = null;
      if (sel === '0x095ea7b3' && raw.length >= 138) {
        var spender = '0x' + raw.slice(34, 74), amt = BigInt('0x' + raw.slice(74, 138));
        var tk = await getJ('/api/v2/tokens/' + to.hash).catch(function () { return {}; });
        var sp = await getJ('/api/v2/addresses/' + spender).catch(function () { return {}; });
        appr = { spender: spender, sname: sp.name || '', spContract: !!sp.is_contract, spVerified: !!sp.is_verified, unlimited: amt > 10n ** 40n, zero: amt === 0n, amount: units(amt.toString(), tk.decimals), sym: tk.symbol || '?' };
      } else if (sel === '0xa22cb465' && raw.length >= 138) {
        appr = { spender: '0x' + raw.slice(34, 74), sname: '', all: raw.slice(-1) === '1', nft: true };
      }
      real = { tx: tx, out: out, inn: inn, appr: appr, to: to, hash: h };
      try { var u = new URL(location.href); u.searchParams.delete('wallet'); u.searchParams.set('tx', h); u.hash = 'receipt'; history.replaceState(null, '', u); } catch (e) {}
    } catch (e) { real = { err: 'Couldn’t find that transaction on Robinhood Chain. Check the hash, or try again in a minute.' }; }
    realBusy = false; renderReal();
  }
  function renderReal() {
    var F = $('r-flags'), V = $('r-verdict'), r = $('r-risk');
    $('r-acts').hidden = true; $('r-done').hidden = true; F.textContent = ''; V.textContent = ''; V.className = 'verdict';
    ['r-send', 'r-back', 'r-who', 'r-appr'].forEach(function (id) { $(id).textContent = '—'; });
    r.textContent = ''; r.style.color = '';
    if (!real) { $('r-say').textContent = 'Paste a Robinhood Chain transaction hash on the left and Norice turns it into a receipt you can read.'; return; }
    if (real.loading) { $('r-say').textContent = 'Reading the transaction from Robinhood Chain…'; return; }
    if (real.err) { $('r-say').textContent = real.err; V.className = 'verdict bad'; V.textContent = '✕ ' + real.err; return; }
    var tx = real.tx, to = real.to, a = real.appr, failed = tx.status !== 'ok';
    var who = to.name || shortA(to.hash);
    var say;
    if (failed) say = 'This transaction failed. Nothing moved except the network fee.';
    else if (a && a.nft) say = (a.all ? 'Lets ' : 'Removes permission for ') + (a.sname || shortA(a.spender)) + (a.all ? ' move every NFT in this collection from the wallet.' : ' to move NFTs in this collection.');
    else if (a) say = a.zero ? 'Removes ' + (a.sname || shortA(a.spender)) + '’s permission to spend ' + a.sym + '. Good housekeeping.' : 'Lets ' + (a.sname || shortA(a.spender)) + ' spend ' + (a.unlimited ? 'an unlimited amount of ' : a.amount + ' ') + a.sym + ' from the wallet, until it is revoked.';
    else if (real.out.length || real.inn.length) say = (real.out.length ? 'Sends ' + real.out.join(' + ') : 'Sends nothing') + (real.inn.length ? ' and gets back ' + real.inn.join(' + ') : '') + ', through ' + who + '.';
    else say = 'Calls ' + (tx.method || 'a function') + ' on ' + who + '. No tokens moved in or out of the wallet.';
    $('r-say').textContent = '“' + say + '”';
    $('r-send').textContent = real.out.length ? real.out.join(' + ') : 'nothing';
    $('r-back').textContent = real.inn.length ? real.inn.join(' + ') : 'nothing';
    $('r-who').textContent = who + (to.is_contract ? (to.is_verified ? ' · verified' : ' · unverified') : ' · wallet');
    $('r-appr').textContent = a ? (a.nft ? (a.all ? 'ALL NFTs' : 'removed') : (a.zero ? 'revoked' : (a.unlimited ? 'UNLIMITED' : 'exact · ' + a.amount + ' ' + a.sym))) : 'none';
    var flags = [], level = 'ok';
    if (failed) { flags.push(['bad', '✕ FAILED']); level = 'bad'; }
    if (to.is_contract) flags.push(to.is_verified ? ['ok', '✓ VERIFIED CONTRACT'] : ['warn', '! UNVERIFIED CONTRACT']);
    if (to.is_contract && !to.is_verified && level === 'ok') level = 'warn';
    if (a && !a.zero && (a.unlimited || a.all)) { flags.push(['bad', '✕ UNLIMITED APPROVAL']); level = 'bad'; }
    if (a && !a.nft && !a.zero && a.spContract === false) { flags.push(['bad', '✕ SPENDER HAS NO CODE']); level = 'bad'; }
    if (!a) flags.push(['ok', '✓ NO NEW APPROVALS']);
    flags.forEach(function (f) { F.appendChild(el('span', { class: 'flag ' + f[0] }, f[1])); });
    r.textContent = level === 'ok' ? 'LOOKS NORMAL' : level === 'warn' ? 'CHECK THIS' : 'RISKY';
    r.style.color = level === 'ok' ? 'var(--ok)' : level === 'warn' ? 'var(--warn)' : 'var(--bad)';
    V.className = 'verdict ' + level;
    var d = el('div', null, level === 'ok' ? '✓ Nothing unusual found' : level === 'warn' ? '! Worth a second look' : '✕ This one deserves attention');
    var fee = tx.fee && tx.fee.value ? units(tx.fee.value, 18) + ' ETH fee' : '';
    d.appendChild(el('small', null, [fee, tx.timestamp ? new Date(tx.timestamp).toLocaleString() : ''].filter(Boolean).join(' · ')));
    V.appendChild(d);
    var copy = el('button', { type: 'button', class: 'btn btn-sm', style: 'margin-left:auto' }, 'Copy link');
    copy.addEventListener('click', function () { if (window.noriceCopyLink) window.noriceCopyLink(copy); });
    V.appendChild(copy);
    var link = el('a', { href: EXP + '/tx/' + real.hash, target: '_blank', rel: 'noopener', class: 'btn btn-sm' }, 'Explorer ↗');
    V.appendChild(link);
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
    $('txf').addEventListener('submit', function (e) { e.preventDefault(); readTx($('txh').value.trim()); });
    try {
      var qtx = new URLSearchParams(location.search).get('tx');
      if (qtx) { sIdx = scen.length - 1; renderScen(); $('txh').value = qtx; readTx(qtx.trim()); }
    } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll('[data-live-receipt]'), function (a) {
      a.addEventListener('click', function () { sIdx = scen.length - 1; renderScen(); setTimeout(function () { var i = $('txh'); if (i) i.focus({ preventScroll: true }); }, 400); });
    });
    $('r-sign').addEventListener('click', function () { decide(true); }); $('r-reject').addEventListener('click', function () { decide(false); });
    if (!reduce) stepTimer = setInterval(function () { stepIdx = (stepIdx + 1) % 4; renderSteps(); }, 4200);
    setTimeout(runSwap, 900);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
