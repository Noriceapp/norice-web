/* Norice wallet check: open token permissions on Robinhood Chain, with revoke from your own wallet. */
(function () {
  'use strict';
  var EXP = 'https://robinhoodchain.blockscout.com';
  var RPC = 'https://rpc.mainnet.chain.robinhood.com';
  var CHAIN = '0x1237'; // 4663
  var T_APPROVAL = '0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925';
  var T_ALL = '0x17307eab39ab6107e8899845ad3d59bd9653f200f220920489ca2b5937696c31';
  var BIG = 10n ** 40n;
  var NORICE = '0x5f7e8a0675498baeddf29e004d44b31c4f436500'; // the only official $NORICE
  function lookalike(sym, name) { return /n[o0]r[i1l]ce/i.test(String(sym || '') + ' ' + String(name || '')); }
  var doc = document, $ = function (id) { return doc.getElementById(id); };
  var form = $('wf'), input = $('wa'), out = $('w-out'), riskEl = $('w-risk');
  if (!form || !out) return;

  function el(tag, attrs, kids) {
    var n = doc.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); });
    (Array.isArray(kids) ? kids : kids == null ? [] : [kids]).forEach(function (c) { if (c == null) return; n.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return n;
  }
  function shortA(a) { return a ? a.slice(0, 6) + '…' + a.slice(-4) : '?'; }
  function pad(a) { return '0x000000000000000000000000' + a.slice(2).toLowerCase(); }
  function units(v, dec) {
    try {
      var b = BigInt(v), d = BigInt(dec == null ? 18 : dec), base = 10n ** d, w = b / base, f = b % base, s = w.toLocaleString('en-US');
      if (f > 0n) { var fs = f.toString().padStart(Number(d), '0').slice(0, 4).replace(/0+$/, ''); if (fs) s += '.' + fs; else if (w === 0n) s = '< 0.0001'; }
      return s;
    } catch (e) { return String(v); }
  }
  function clean(s, max) { s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim(); return s.length > max ? s.slice(0, max - 1) + '…' : s; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function fetchT(url, opts, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms || 30000);
    try { return await fetch(url, Object.assign({ signal: c.signal }, opts || {})); } finally { clearTimeout(t); }
  }
  // explorer calls: wait and retry when the explorer says "too many requests"
  async function getJ(p, tries) {
    for (var i = 0; i < (tries || 4); i++) {
      var r = await fetchT(EXP + p);
      if (r.status === 429) { await wait(1500 * (i + 1)); continue; }
      if (!r.ok) throw new Error('explorer ' + r.status);
      return r.json();
    }
    throw new Error('busy');
  }
  async function rpc(method, params) {
    var r = await fetchT(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: method, params: params }) }, 15000);
    var j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result;
  }
  // many eth_calls in one request; returns results in order (null on error)
  async function calls(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 25) {
      var chunk = list.slice(i, i + 25);
      var body = chunk.map(function (c, k) { return { jsonrpc: '2.0', id: k, method: 'eth_call', params: [{ to: c[0], data: c[1] }, 'latest'] }; });
      var r = await fetchT(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, 20000);
      var j = await r.json(), byId = {};
      (Array.isArray(j) ? j : []).forEach(function (x) { byId[x.id] = x.result && x.result !== '0x' ? x.result : null; });
      chunk.forEach(function (c, k) { out.push(byId[k] == null ? null : byId[k]); });
    }
    return out;
  }
  async function pool(items, n, fn) {
    var i = 0, res = new Array(items.length);
    async function worker() { while (i < items.length) { var k = i++; try { res[k] = await fn(items[k]); } catch (e) { res[k] = null; } } }
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
    return res;
  }
  async function logs(topic0, owner) {
    var all = [], seen = {}, from = 0, partial = false;
    for (var page = 0; page < 3; page++) {
      var j;
      try { j = await getJ('/api?module=logs&action=getLogs&fromBlock=' + from + '&toBlock=latest&topic0=' + topic0 + '&topic1=' + pad(owner) + '&topic0_1_opr=and', 2); }
      catch (e) { if (page > 0) return { logs: all, partial: true }; throw e; }
      var res = Array.isArray(j.result) ? j.result : [];
      res.forEach(function (l) { var k = l.transactionHash + ':' + l.logIndex; if (!seen[k]) { seen[k] = 1; all.push(l); } });
      if (res.length < 1000) return { logs: all, partial: false };
      from = parseInt(res[res.length - 1].blockNumber, 16);
      partial = true;
    }
    return { logs: all, partial: partial };
  }

  // backup source when the explorer's log search is busy: the wallet's own approve transactions
  async function fromHistory(owner) {
    var pairs = {}, params = '', partial = false;
    for (var page = 0; page < 10; page++) {
      var j = await getJ('/api/v2/addresses/' + owner + '/transactions?filter=from' + params);
      (j.items || []).forEach(function (t) {
        var raw = (t.raw_input || '').toLowerCase(), sel = raw.slice(0, 10), to = t.to && t.to.hash ? t.to.hash.toLowerCase() : '';
        if (!to || raw.length < 74 || t.status !== 'ok') return;
        var sp = '0x' + raw.slice(34, 74);
        if (sel === '0x095ea7b3' || sel === '0x39509351') pairs[to + '|' + sp] = { kind: 'erc20', token: to, spender: sp };
        else if (sel === '0xa22cb465') pairs[to + '|' + sp + '|all'] = { kind: 'all', token: to, spender: sp };
      });
      if (!j.next_page_params) return { pairs: pairs, partial: false };
      params = '&' + Object.keys(j.next_page_params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(j.next_page_params[k]); }).join('&');
      partial = true;
    }
    return { pairs: pairs, partial: partial };
  }

  var busy = false, last = null;
  async function check(addr) {
    if (busy) return;
    addr = (addr || '').trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) { render({ err: 'That doesn’t look like a wallet address. It starts with 0x and has 42 characters.' }); return; }
    busy = true; render({ loading: 'Looking up every permission this wallet ever gave…' });
    try {
      var owner = addr.toLowerCase();
      var pairs = {}, partial = false;
      try {
        var res = await Promise.all([logs(T_APPROVAL, owner), logs(T_ALL, owner)]);
        function third(l) { return l.topics.filter(function (t) { return t; }).length === 3; } // ERC-20 style: owner and spender only
        res[0].logs.forEach(function (l) { if (!third(l)) return; var sp = '0x' + l.topics[2].slice(26); pairs[l.address.toLowerCase() + '|' + sp] = { kind: 'erc20', token: l.address.toLowerCase(), spender: sp }; });
        res[1].logs.forEach(function (l) { if (!third(l)) return; var op = '0x' + l.topics[2].slice(26); pairs[l.address.toLowerCase() + '|' + op + '|all'] = { kind: 'all', token: l.address.toLowerCase(), spender: op }; });
        partial = res[0].partial || res[1].partial;
      } catch (e) {
        render({ loading: 'The explorer’s log search is busy. Reading this wallet’s own transactions instead…' });
        var h = await fromHistory(owner); pairs = h.pairs; partial = h.partial;
      }
      var list = Object.keys(pairs).map(function (k) { return pairs[k]; });
      render({ loading: 'Found ' + list.length + ' permission' + (list.length === 1 ? '' : 's') + ' in the history. Checking which are still open…' });
      // current state on chain
      var now = await calls(list.map(function (p) { return [p.token, (p.kind === 'erc20' ? '0xdd62ed3e' : '0xe985e9c5') + pad(owner).slice(2) + pad(p.spender).slice(2)]; }));
      list.forEach(function (p, i) {
        var v = 0n; try { v = BigInt(now[i] || '0x0'); } catch (e) {}
        if (p.kind === 'erc20') { p.amount = v; p.open = v > 0n; } else p.open = v === 1n;
      });
      var open = list.filter(function (p) { return p.open; });
      var tokens = {}, spenders = {};
      open.forEach(function (p) { tokens[p.token] = 1; spenders[p.spender] = 1; });
      var tk = Object.keys(tokens), sp = Object.keys(spenders);
      var tInfo = await pool(tk, 3, function (a) { return getJ('/api/v2/tokens/' + a); });
      var sInfo = await pool(sp, 3, function (a) { return getJ('/api/v2/addresses/' + a); });
      var bal = await calls(tk.map(function (a) { return [a, '0x70a08231' + pad(owner).slice(2)]; }));
      var TI = {}, SI = {};
      tk.forEach(function (a, i) { TI[a] = { info: tInfo[i] || {}, bal: bal[i] ? BigInt(bal[i]) : null }; });
      sp.forEach(function (a, i) { SI[a] = sInfo[i] || { unknown: true }; });
      // explorer didn't answer for some spenders: ask the chain whether they are contracts
      var miss = sp.filter(function (a) { return SI[a].unknown; });
      if (miss.length) {
        try {
          var cr = await fetchT(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(miss.map(function (a, k) { return { jsonrpc: '2.0', id: k, method: 'eth_getCode', params: [a, 'latest'] }; })) }, 15000);
          var cj = await cr.json();
          (Array.isArray(cj) ? cj : []).forEach(function (x) { if (typeof x.result === 'string') SI[miss[x.id]].is_contract = x.result.length > 2; });
        } catch (e) {}
      }
      open.forEach(function (p) {
        var t = TI[p.token], s = SI[p.spender];
        p.sym = clean(t.info.symbol || shortA(p.token), 14); p.dec = t.info.decimals != null ? Number(t.info.decimals) : 18;
        p.tname = clean(t.info.name || '', 40); p.bal = t.bal; p.rate = t.info.exchange_rate ? Number(t.info.exchange_rate) : null;
        p.sname = clean(s.name || (s.implementations && s.implementations[0] && s.implementations[0].name) || '', 32);
        // unknown and the chain check also failed: don't call it a plain wallet, treat it as an unverified contract
        p.isContract = s.is_contract === true || (!!s.unknown && s.is_contract == null); p.verified = !!s.is_verified;
        p.unlimited = p.kind === 'all' || p.amount >= BIG;
        p.level = !p.isContract ? 'bad' : (!p.verified && p.unlimited) ? 'bad' : (p.unlimited || !p.verified) ? 'warn' : 'ok';
        p.official = p.token === NORICE; p.fake = !p.official && lookalike(t.info.symbol, t.info.name);
        if (p.fake) p.level = 'bad';
      });
      // tokens this wallet holds: mark the official $NORICE and any copies that use its name
      var held = { official: null, fakes: [] };
      try {
        var tb = await getJ('/api/v2/addresses/' + owner + '/token-balances', 2);
        (Array.isArray(tb) ? tb : []).forEach(function (b) {
          var t = b.token || {}, a = String(t.address_hash || t.address || '').toLowerCase();
          if (!a) return;
          if (a === NORICE) held.official = b.value || '0';
          else if (lookalike(t.symbol, t.name)) held.fakes.push({ addr: a, sym: clean(t.symbol || t.name || shortA(a), 14) });
        });
      } catch (e) {}
      var rank = { bad: 0, warn: 1, ok: 2 };
      open.sort(function (a, b) { return rank[a.level] - rank[b.level]; });
      last = { addr: addr, owner: owner, items: open, total: list.length, partial: partial, held: held };
      try { var u = new URL(location.href); u.searchParams.delete('tx'); u.searchParams.set('wallet', addr); u.hash = 'check'; history.replaceState(null, '', u); } catch (e) {}
      render(last);
    } catch (e) {
      render({ err: e && e.message === 'busy' ? 'The Robinhood Chain explorer is busy right now. Try again in a minute.' : 'Couldn’t reach the Robinhood Chain explorer just now. Try again in a minute.' });
    }
    busy = false;
  }

  function render(s) {
    out.textContent = ''; riskEl.textContent = ''; riskEl.style.color = '';
    if (s.loading) { out.appendChild(el('p', { class: 'w-msg' }, [el('span', { class: 'w-spin', 'aria-hidden': 'true' }), s.loading])); return; }
    if (s.err) { out.appendChild(el('div', { class: 'verdict bad' }, '✕ ' + s.err)); return; }
    if (!s.items) {
      out.appendChild(el('p', { class: 'w-msg' }, 'Paste a wallet address on the left. Norice lists every app that can still move your tokens, and which ones look risky.'));
      out.appendChild(el('div', { class: 'w-legend' }, [el('span', { class: 'flag ok' }, '✓ EXACT · VERIFIED'), el('span', { class: 'flag warn' }, '! UNLIMITED'), el('span', { class: 'flag bad' }, '✕ PLAIN WALLET OR RISKY')]));
      return;
    }
    var bad = s.items.filter(function (p) { return p.level === 'bad'; }).length, warn = s.items.filter(function (p) { return p.level === 'warn'; }).length;
    var lvl = bad ? 'bad' : warn ? 'warn' : 'ok';
    riskEl.textContent = !s.items.length ? 'ALL CLEAR' : bad ? bad + ' RISKY' : warn ? warn + ' TO REVIEW' : 'LOOKS NORMAL';
    riskEl.style.color = 'var(--' + lvl + ')';
    var head = el('div', { class: 'w-sum' }, [
      el('div', null, [el('b', null, String(s.items.length)), el('span', null, ' open')]),
      el('div', null, [el('b', { style: 'color:var(--bad)' }, String(bad)), el('span', null, ' risky')]),
      el('div', null, [el('b', { style: 'color:var(--warn)' }, String(warn)), el('span', null, ' to review')]),
      el('div', { class: 'w-addr m' }, shortA(s.addr))
    ]);
    out.appendChild(head);
    var h = s.held || {}, tf = [];
    if (h.official != null) tf.push(el('span', { class: 'flag ok' }, '✓ HOLDS OFFICIAL $NORICE · ' + units(h.official, 18)));
    (h.fakes || []).forEach(function (f) { tf.push(el('a', { class: 'flag bad', href: EXP + '/token/' + f.addr, target: '_blank', rel: 'noopener', title: 'Not the official $NORICE contract' }, '✕ FAKE ' + f.sym + ' · ' + shortA(f.addr))); });
    if (tf.length) out.appendChild(el('div', { class: 'w-tokflags' }, tf));
    if ((h.fakes || []).length) out.appendChild(el('p', { class: 'micro', style: 'margin:0 0 12px;color:var(--bad)' }, 'This wallet holds a token that copies the Norice name. It is not ours: don’t buy it, approve it or interact with it. The only official contract is 0x5F7E…6500.'));
    if (!s.items.length) {
      out.appendChild(el('div', { class: 'verdict ok' }, [el('div', null, ['✓ No open permissions', el('small', null, s.total ? s.total + ' past permissions were all used up or revoked.' : 'This wallet never gave any app permission to move its tokens.')])]));
    } else {
      var listEl = el('div', { class: 'w-list' });
      s.items.forEach(function (p) { listEl.appendChild(row(p, s)); });
      out.appendChild(listEl);
    }
    if (s.partial) out.appendChild(el('p', { class: 'micro' }, 'Very busy wallet: only the most recent permissions were checked.'));
    var foot = el('div', { class: 'w-foot' });
    var share = el('button', { type: 'button', class: 'btn btn-sm btn-blue' }, 'Share result');
    share.addEventListener('click', function () { shareCard(s, bad, warn, share); });
    foot.appendChild(share);
    var copy = el('button', { type: 'button', class: 'btn btn-sm' }, 'Copy link');
    copy.addEventListener('click', function () { copyLink(copy); });
    foot.appendChild(copy);
    foot.appendChild(el('a', { href: EXP + '/address/' + s.addr, target: '_blank', rel: 'noopener', class: 'btn btn-sm' }, 'Explorer ↗'));
    out.appendChild(foot);
  }

  function row(p, s) {
    var amount = p.kind === 'all' ? 'ALL ITEMS' : p.unlimited ? 'UNLIMITED' : units(p.amount.toString(), p.dec);
    var who = p.sname || shortA(p.spender);
    var badge = !p.isContract ? ['bad', '✕ PLAIN WALLET'] : p.verified ? ['ok', '✓ VERIFIED'] : ['warn', '! UNVERIFIED'];
    var risk = p.unlimited ? ['warn', '! UNLIMITED'] : ['ok', '✓ EXACT'];
    var exposure = '';
    if (p.bal != null && p.kind === 'erc20') {
      var cap = p.unlimited ? p.bal : (p.amount < p.bal ? p.amount : p.bal);
      exposure = 'Can move up to ' + units(cap.toString(), p.dec) + ' ' + p.sym;
      if (p.rate && cap > 0n) { var usd = Number(units(cap.toString(), p.dec).replace(/,/g, '')) * p.rate; if (isFinite(usd)) exposure += ' (≈ $' + usd.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ')'; }
      exposure += ' right now';
    } else if (p.kind === 'all') exposure = 'Can move every item you hold in this collection';
    var btn = el('button', { type: 'button', class: 'btn btn-sm' + (p.level === 'bad' ? ' btn-bad' : '') }, 'Revoke');
    btn.addEventListener('click', function () { revoke(p, s, btn, note); });
    var note = el('span', { class: 'w-note micro' });
    return el('div', { class: 'w-row ' + p.level }, [
      el('div', { class: 'w-main' }, [
        el('div', { class: 'w-tok' }, [el('b', null, p.sym), el('span', { class: 'm' }, amount)]),
        el('div', { class: 'w-who' }, ['→ ', el('a', { href: EXP + '/address/' + p.spender, target: '_blank', rel: 'noopener' }, who)]),
        el('div', { class: 'flags' }, [p.official ? el('span', { class: 'flag ok' }, '✓ OFFICIAL $NORICE') : null, p.fake ? el('span', { class: 'flag bad' }, '✕ FAKE NORICE') : null, el('span', { class: 'flag ' + badge[0] }, badge[1]), el('span', { class: 'flag ' + risk[0] }, risk[1])]),
        exposure ? el('div', { class: 'w-exp' }, exposure) : null,
        note
      ]),
      btn
    ]);
  }

  async function revoke(p, s, btn, note) {
    var eth = window.ethereum;
    if (!eth) { note.textContent = 'To revoke, open this page in your wallet app’s browser (MetaMask, Rabby, Coinbase Wallet…).'; return; }
    try {
      btn.disabled = true; note.textContent = 'Asking your wallet…';
      var acc = (await eth.request({ method: 'eth_requestAccounts' }) || [])[0] || '';
      if (acc.toLowerCase() !== s.owner) { note.textContent = 'Your wallet is connected as ' + shortA(acc) + '. Switch to ' + shortA(s.addr) + ' in your wallet, then press Revoke again.'; btn.disabled = false; return; }
      var cid = await eth.request({ method: 'eth_chainId' });
      if (String(cid).toLowerCase() !== CHAIN) {
        try { await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN }] }); }
        catch (e) {
          if (e && (e.code === 4902 || /unrecognized|not added|unknown chain/i.test(e.message || ''))) {
            await eth.request({ method: 'wallet_addEthereumChain', params: [{ chainId: CHAIN, chainName: 'Robinhood Chain', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: [RPC], blockExplorerUrls: [EXP] }] });
          } else throw e;
        }
      }
      var data = p.kind === 'all' ? '0xa22cb465' + pad(p.spender).slice(2) + '0'.repeat(64) : '0x095ea7b3' + pad(p.spender).slice(2) + '0'.repeat(64);
      note.textContent = 'Check the request in your wallet: it should set the ' + p.sym + ' permission for ' + (p.sname || shortA(p.spender)) + ' to zero.';
      var hash = await eth.request({ method: 'eth_sendTransaction', params: [{ from: acc, to: p.token, data: data }] });
      note.textContent = 'Sent. Waiting for Robinhood Chain to confirm…';
      for (var i = 0; i < 40; i++) {
        await new Promise(function (r) { setTimeout(r, 1500); });
        var rc = await rpc('eth_getTransactionReceipt', [hash]).catch(function () { return null; });
        if (rc) {
          if (rc.status === '0x1') { note.textContent = '✓ Revoked. ' + (p.sname || shortA(p.spender)) + ' can no longer move your ' + p.sym + '.'; btn.textContent = 'Revoked'; btn.className = 'btn btn-sm'; return; }
          note.textContent = '✕ The revoke transaction failed. Nothing changed; you can try again.'; btn.disabled = false; return;
        }
      }
      note.textContent = 'Still pending. Check it on the explorer in a minute.'; btn.disabled = false;
    } catch (e) {
      btn.disabled = false;
      note.textContent = e && e.code === 4001 ? 'Cancelled in your wallet. Nothing was sent.' : 'Your wallet didn’t complete the request. Nothing was sent.';
    }
  }

  // a shareable picture of the result, drawn in the visitor's browser (no server)
  function wrapText(ctx, text, max) {
    var words = text.split(' '), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }
  async function drawCard(s, bad, warn) {
    try { if (doc.fonts && doc.fonts.ready) await doc.fonts.ready; } catch (e) {}
    var W = 1200, H = 630, c = doc.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(260, 200, 40, 260, 200, 900); g.addColorStop(0, '#16202F'); g.addColorStop(1, '#0B0D11');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(160,175,200,0.06)'; x.lineWidth = 1;
    for (var i = 0; i < W; i += 48) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); }
    for (i = 0; i < H; i += 48) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); }
    var path = doc.querySelector('#star path');
    if (path && window.Path2D) {
      var p2 = new Path2D(path.getAttribute('d'));
      x.save(); x.translate(64, 56); x.scale(0.56, 0.56); x.fillStyle = '#5A7DB2'; x.fill(p2, 'evenodd'); x.restore();
      x.save(); x.globalAlpha = 0.08; x.translate(820, 170); x.scale(5, 5); x.fillStyle = '#5A7DB2'; x.fill(p2, 'evenodd'); x.restore();
    }
    x.fillStyle = '#E9ECF1'; x.font = '700 34px Sora, Inter, sans-serif'; x.fillText('norice', 128, 94);
    x.fillStyle = '#9DB2D3'; x.font = '600 20px "JetBrains Mono", monospace'; x.fillText('WALLET CHECK · ROBINHOOD CHAIN', 64, 168);
    x.fillStyle = '#9BA2AE'; x.font = '400 24px "JetBrains Mono", monospace'; x.fillText(shortA(s.addr), 64, 208);
    var head = !s.items.length ? 'No open token permissions.' : bad ? bad + ' risky permission' + (bad === 1 ? '' : 's') + ' still open.' : warn ? warn + ' permission' + (warn === 1 ? '' : 's') + ' worth a look.' : 'Open permissions look normal.';
    x.fillStyle = '#E9ECF1'; x.font = '700 58px Sora, Inter, sans-serif';
    wrapText(x, head, 1060).slice(0, 2).forEach(function (l, k) { x.fillText(l, 64, 290 + k * 68); });
    var stats = [[String(s.items.length), 'open', '#E9ECF1'], [String(bad), 'risky', '#E0606F'], [String(warn), 'to review', '#FFC857']], sx = 64;
    stats.forEach(function (st) {
      x.fillStyle = st[2]; x.font = '700 64px Sora, Inter, sans-serif'; x.fillText(st[0], sx, 470);
      var w = x.measureText(st[0]).width; x.fillStyle = '#9BA2AE'; x.font = '400 26px Inter, sans-serif'; x.fillText(st[1], sx + w + 12, 470);
      sx += w + 12 + x.measureText(st[1]).width + 56;
    });
    x.fillStyle = '#4A6A9C'; x.fillRect(0, H - 92, W, 92);
    x.fillStyle = '#FFFFFF'; x.font = '600 30px Inter, sans-serif'; x.fillText('Check yours free → norice.netlify.app', 64, H - 34);
    return new Promise(function (res) { c.toBlob(function (b) { res(b); }, 'image/png'); });
  }
  async function shareCard(s, bad, warn, btn) {
    var url = location.href;
    var text = !s.items.length ? 'My Robinhood Chain wallet has no open token permissions. Check yours free:' : 'My Robinhood Chain wallet has ' + s.items.length + ' open token permission' + (s.items.length === 1 ? '' : 's') + (bad ? ', ' + bad + ' risky' : '') + '. Check yours free:';
    btn.disabled = true; var old = btn.textContent; btn.textContent = 'Making image…';
    try {
      var blob = await drawCard(s, bad, warn);
      var file = blob && window.File ? new File([blob], 'norice-wallet-check.png', { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], text: text + ' ' + url }); btn.textContent = old; btn.disabled = false; return; } catch (e) { if (e && e.name === 'AbortError') { btn.textContent = old; btn.disabled = false; return; } }
      }
      if (blob) { var a = doc.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'norice-wallet-check.png'; doc.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
      try { await navigator.clipboard.writeText(text + ' ' + url); btn.textContent = 'Image saved · text copied ✓'; } catch (e) { btn.textContent = 'Image saved ✓'; }
    } catch (e) { btn.textContent = 'Couldn’t make the image'; }
    setTimeout(function () { btn.textContent = old; btn.disabled = false; }, 2600);
  }
  window.noriceDrawCard = drawCard;

  // copy the page link; no pop-up dialogs (some in-app browsers can't show them)
  function copyLink(btn) {
    var url = location.href;
    var done = function () { btn.textContent = 'Link copied ✓'; setTimeout(function () { btn.textContent = 'Copy link'; }, 1800); };
    function showBox() {
      var box = btn.parentNode.querySelector('.w-linkbox');
      if (!box) { box = el('input', { class: 'w-linkbox m', readonly: '', 'aria-label': 'Link to this result' }); btn.parentNode.appendChild(box); }
      box.value = url; box.focus(); box.select();
      btn.textContent = 'Copy the link below';
      setTimeout(function () { btn.textContent = 'Copy link'; }, 2600);
    }
    function fallback() {
      var t = doc.createElement('textarea'), ok = false;
      t.value = url; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '0'; t.style.opacity = '0';
      doc.body.appendChild(t); t.select();
      try { ok = doc.execCommand('copy'); } catch (e) {}
      t.remove();
      if (ok) done(); else showBox();
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, fallback);
      else fallback();
    } catch (e) { fallback(); }
  }
  window.noriceCopyLink = copyLink;

  form.addEventListener('submit', function (e) { e.preventDefault(); check(input.value); });
  var mine = $('w-mine');
  if (mine) {
    if (!window.ethereum) mine.hidden = true;
    mine.addEventListener('click', async function () {
      try { var a = (await window.ethereum.request({ method: 'eth_requestAccounts' }) || [])[0]; if (a) { input.value = a; check(a); } } catch (e) {}
    });
  }
  render({});
  // "Check your wallet" buttons: land on the box ready to type (desktop; phones skip the keyboard pop)
  var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  Array.prototype.forEach.call(doc.querySelectorAll('a[href="#check"]'), function (a) {
    a.addEventListener('click', function () { if (fine) setTimeout(function () { input.focus({ preventScroll: true }); }, 450); });
  });
  try {
    var q = new URLSearchParams(location.search).get('wallet');
    if (q) { input.value = q; check(q); }
  } catch (e) {}
})();
