/* Norice Approval Checker — read-only scan of ERC-20 and NFT approvals on Ethereum and Robinhood Chain */
(function () {
  'use strict';
  var CHAINS = {
    eth: { name: 'Ethereum', hex: '0x1', rpc: 'https://ethereum-rpc.publicnode.com', bs: 'https://eth.blockscout.com', add: null },
    rh: { name: 'Robinhood Chain', hex: '0x1237', rpc: 'https://rpc.mainnet.chain.robinhood.com', bs: 'https://robinhoodchain.blockscout.com', add: true }
  };
  var chain = 'eth', RPC = CHAINS.eth.rpc, BS = CHAINS.eth.bs, CHAIN_HEX = CHAINS.eth.hex;
  function setChain(k) { if (!CHAINS[k]) k = 'eth'; chain = k; RPC = CHAINS[k].rpc; BS = CHAINS[k].bs; CHAIN_HEX = CHAINS[k].hex; cache = {}; var s = $('chain'); if (s) s.value = k; }
  var T_APPROVAL = '0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925';
  var T_FORALL = '0x17307eab39ab6107e8899845ad3d59bd9653f200f220920489ca2b5937696c31';
  var BIG = BigInt('0x' + 'f'.repeat(64));
  var $ = function (id) { return document.getElementById(id); };
  var account = null, current = null, scanning = false;

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) { if (k === 'class') n.className = attrs[k]; else n.setAttribute(k, attrs[k]); }
    if (text != null) n.textContent = text;
    return n;
  }
  function short(a) { return a.slice(0, 6) + '…' + a.slice(-4); }
  function pad(a) { return a.toLowerCase().replace('0x', '').padStart(64, '0'); }
  function isAddr(a) { return /^0x[a-fA-F0-9]{40}$/.test(a); }
  function msg(t, bad) { var m = $('msg'); m.textContent = t; m.style.color = bad ? 'var(--bad)' : ''; }
  function progress(p) { var b = $('bar'); b.hidden = p == null; $('bar-i').style.width = Math.round((p || 0) * 100) + '%'; }

  async function rpcBatch(calls) {
    var out = [];
    for (var i = 0; i < calls.length; i += 40) {
      var chunk = calls.slice(i, i + 40).map(function (c, j) { return { jsonrpc: '2.0', id: i + j, method: c[0], params: c[1] }; });
      var r = await fetch(RPC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(chunk) });
      var j = await r.json();
      if (!Array.isArray(j)) j = [j];
      j.sort(function (a, b) { return a.id - b.id; }).forEach(function (x) { out.push(x.result); });
    }
    return out;
  }
  async function logs(topic0, owner) {
    var all = [];
    for (var page = 1; page <= 10; page++) {
      var u = BS + '/api?module=logs&action=getLogs&fromBlock=0&toBlock=latest&topic0=' + topic0 + '&topic1=0x' + pad(owner) + '&topic0_1_opr=and&page=' + page + '&offset=1000';
      var j = await (await fetch(u, { signal: tmo() })).json();
      var res = Array.isArray(j.result) ? j.result : [];
      all = all.concat(res);
      if (res.length < 1000) break;
    }
    return all;
  }
  var cache = {};
  function tmo() { return window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined; }
  async function bsGet(path) {
    if (cache[path]) return cache[path];
    try { var r = await fetch(BS + path); cache[path] = r.ok ? await r.json() : {}; } catch (e) { cache[path] = {}; }
    return cache[path];
  }
  async function pool(items, n, fn) {
    var i = 0, out = new Array(items.length);
    async function w() { while (i < items.length) { var k = i++; out[k] = await fn(items[k], k); } }
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, w));
    return out;
  }
  function fmt(v, dec) {
    if (v >= BIG / 2n || v > 10n ** 40n) return 'Unlimited';
    var d = BigInt(dec || 0), base = 10n ** d, whole = v / base, frac = v % base;
    var s = whole.toLocaleString('en-US');
    if (frac && d > 0n) { var f = frac.toString().padStart(Number(d), '0').slice(0, 4).replace(/0+$/, ''); if (f) s += '.' + f; }
    if (whole > 10n ** 15n) s = '> 10^15';
    return s;
  }

  async function scan(owner) {
    if (scanning) return; scanning = true;
    owner = owner.toLowerCase(); current = owner;
    $('scan').disabled = true; $('results').hidden = true; progress(0.05);
    msg('Reading approval history for ' + short(owner) + ' on ' + CHAINS[chain].name + '…');
    try {
      var both = await Promise.all([logs(T_APPROVAL, owner), logs(T_FORALL, owner)]);
      progress(0.3);
      var pairs = {};
      both[0].forEach(function (l) {
        var t = l.topics.filter(Boolean); if (t.length !== 3) return; // ERC-20 only (ERC-721 single-token approvals have 4 topics)
        var k = l.address.toLowerCase() + '|' + ('0x' + t[2].slice(26));
        pairs[k] = { kind: 'erc20', token: l.address.toLowerCase(), spender: '0x' + t[2].slice(26), last: parseInt(l.timeStamp, 16) };
      });
      both[1].forEach(function (l) {
        var t = l.topics.filter(Boolean); if (t.length < 3) return;
        var k = l.address.toLowerCase() + '|' + ('0x' + t[2].slice(26)) + '|all';
        pairs[k] = { kind: 'nft', token: l.address.toLowerCase(), spender: '0x' + t[2].slice(26), last: parseInt(l.timeStamp, 16) };
      });
      var list = Object.keys(pairs).map(function (k) { return pairs[k]; });
      if (!list.length) { progress(null); render(owner, []); msg('No approvals found for this address. Nothing can spend its tokens.'); return; }
      msg('Checking ' + list.length + ' approvals against the live chain…');
      var res = await rpcBatch(list.map(function (p) {
        var data = p.kind === 'erc20' ? '0xdd62ed3e' + pad(owner) + pad(p.spender) : '0xe985e9c5' + pad(owner) + pad(p.spender);
        return ['eth_call', [{ to: p.token, data: data }, 'latest']];
      }));
      progress(0.55);
      var live = [];
      list.forEach(function (p, i) {
        var r = res[i]; if (!r || r === '0x') return;
        var v = BigInt(r.length > 66 ? r.slice(0, 66) : r);
        if (v > 0n) { p.amount = v; live.push(p); }
      });
      msg('Looking up ' + live.length + ' active approvals…');
      await pool(live, 5, async function (p, i) {
        var tk = await bsGet('/api/v2/tokens/' + p.token), sp = await bsGet('/api/v2/addresses/' + p.spender);
        p.symbol = tk.symbol || '?'; p.tname = tk.name || ''; p.dec = tk.decimals; p.ttype = tk.type || (p.kind === 'nft' ? 'NFT' : 'ERC-20');
        p.rate = tk.exchange_rate ? Number(tk.exchange_rate) : null;
        p.isContract = !!sp.is_contract; p.verified = !!sp.is_verified; p.scam = !!(sp.is_scam || tk.is_scam);
        p.sname = sp.name || (sp.implementations && sp.implementations[0] && sp.implementations[0].name) || (sp.public_tags && sp.public_tags[0] && sp.public_tags[0].display_name) || '';
        progress(0.55 + 0.45 * (i + 1) / live.length);
      });
      live.forEach(score);
      live.sort(function (a, b) { return b.rank - a.rank || b.last - a.last; });
      render(owner, live);
      progress(null);
      msg('Scan finished: ' + live.length + ' active approval' + (live.length === 1 ? '' : 's') + '. Results are read-only and not stored.');
      try { history.replaceState(null, '', '?chain=' + chain + '&address=' + owner); } catch (e) {}
    } catch (e) {
      progress(null); msg('Could not reach ' + CHAINS[chain].name + ' data right now. Very busy wallets can take longer; please try again in a minute.', true);
    } finally { scanning = false; $('scan').disabled = false; }
  }

  function score(p) {
    p.unlimited = p.kind === 'erc20' && (p.amount >= BIG / 2n || p.amount > 10n ** 40n);
    p.tags = [];
    if (p.scam) p.tags.push(['bad', 'FLAGGED AS SCAM']);
    if (!p.isContract) p.tags.push(['bad', 'NOT A CONTRACT']);
    else if (!p.verified) p.tags.push(['warn', 'UNVERIFIED']);
    else p.tags.push(['ok', 'VERIFIED']);
    if (p.unlimited) p.tags.push(['warn', 'UNLIMITED']);
    if (p.kind === 'nft') p.tags.push(['warn', 'ALL NFTS']);
    var high = p.scam || !p.isContract || (p.unlimited && !p.verified) || (p.kind === 'nft' && !p.verified);
    var med = !high && (p.unlimited || !p.verified || p.kind === 'nft');
    p.risk = high ? 'high' : med ? 'med' : 'low'; p.rank = high ? 2 : med ? 1 : 0;
  }

  function render(owner, live) {
    $('results').hidden = false;
    $('r-wallet').textContent = CHAINS[chain].name + ' · ' + short(owner);
    $('s-total').textContent = live.length;
    $('s-high').textContent = live.filter(function (p) { return p.risk === 'high'; }).length;
    $('s-unl').textContent = live.filter(function (p) { return p.unlimited || p.kind === 'nft'; }).length;
    $('s-tok').textContent = new Set(live.map(function (p) { return p.token; })).size;
    var B = $('rows'); B.textContent = '';
    if (!live.length) { var tr = el('tr'), td = el('td', { colspan: '5', class: 'state' }, '✓ No active approvals. Nothing can spend tokens from this wallet.'); tr.appendChild(td); B.appendChild(tr); return; }
    live.forEach(function (p) {
      var tr = el('tr');
      var t1 = el('td'), a1 = el('a', { href: BS + '/token/' + p.token, target: '_blank', rel: 'noopener' }, p.symbol);
      t1.appendChild(a1); t1.appendChild(el('span', { class: 'sub' }, (p.tname && p.tname !== p.symbol ? p.tname + ' · ' : '') + p.ttype)); tr.appendChild(t1);
      var t2 = el('td'), a2 = el('a', { href: BS + '/address/' + p.spender, target: '_blank', rel: 'noopener' }, p.sname || short(p.spender));
      t2.appendChild(a2); if (p.sname) t2.appendChild(el('span', { class: 'sub' }, short(p.spender)));
      var tg = el('div'); p.tags.forEach(function (t) { tg.appendChild(el('span', { class: 'tagx ' + t[0] }, t[1])); }); t2.appendChild(tg); tr.appendChild(t2);
      var amt = p.kind === 'nft' ? 'Every NFT in collection' : fmt(p.amount, p.dec) + (p.unlimited ? '' : ' ' + p.symbol);
      tr.appendChild(el('td', { class: 'm' }, amt));
      var t4 = el('td'); t4.appendChild(el('span', { class: 'risk ' + p.risk }, p.risk === 'high' ? 'HIGH' : p.risk === 'med' ? 'MEDIUM' : 'LOW')); tr.appendChild(t4);
      var t5 = el('td', { style: 'text-align:right' }), b = el('button', { type: 'button', class: 'btn' + (p.risk === 'high' ? ' btn-bad' : '') }, 'Revoke');
      b.addEventListener('click', function () { revoke(p, b); }); t5.appendChild(b); tr.appendChild(t5);
      B.appendChild(tr);
    });
  }

  /* ---------- wallet ---------- */
  function eth() { return window.ethereum; }
  async function connect() {
    if (!eth()) { msg('No browser wallet found. Install a wallet extension (for example MetaMask or Rabby), or just paste an address to scan.', true); return null; }
    try {
      var acc = await eth().request({ method: 'eth_requestAccounts' });
      account = (acc[0] || '').toLowerCase();
      $('connect').textContent = short(account);
      if (!$('addr').value) $('addr').value = account;
      return account;
    } catch (e) { msg('Wallet connection was cancelled.', true); return null; }
  }
  async function ensureChain() {
    var id = await eth().request({ method: 'eth_chainId' });
    if (id === CHAIN_HEX) return true;
    try { await eth().request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_HEX }] }); return true; }
    catch (e) {
      if (e && e.code === 4902 && CHAINS[chain].add) {
        await eth().request({ method: 'wallet_addEthereumChain', params: [{ chainId: CHAIN_HEX, chainName: CHAINS[chain].name, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: [RPC], blockExplorerUrls: [BS] }] });
        return true;
      }
      throw e;
    }
  }
  async function revoke(p, btn) {
    var me = account || await connect(); if (!me) return;
    if (me !== current) { msg('Connect the wallet you scanned (' + short(current) + ') to revoke. The connected wallet is ' + short(me) + '.', true); return; }
    try {
      await ensureChain();
      var data = p.kind === 'erc20' ? '0x095ea7b3' + pad(p.spender) + '0'.repeat(64) : '0xa22cb465' + pad(p.spender) + '0'.repeat(64);
      btn.disabled = true; btn.textContent = 'Check wallet…';
      var hash = await eth().request({ method: 'eth_sendTransaction', params: [{ from: me, to: p.token, data: data }] });
      btn.textContent = 'Sent';
      msg('Revoke sent. ');
      var a = el('a', { href: BS + '/tx/' + hash, target: '_blank', rel: 'noopener' }, 'View transaction');
      $('msg').appendChild(a);
      $('msg').appendChild(document.createTextNode(' · rescanning in 20 seconds.'));
      setTimeout(function () { scan(current); }, 20000);
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Revoke';
      msg(e && e.code === 4001 ? 'You rejected the transaction in your wallet. Nothing changed.' : 'The wallet could not send the revoke. Nothing changed.', true);
    }
  }

  function init() {
    $('ck-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var a = $('addr').value.trim();
      if (!isAddr(a)) { msg('That doesn’t look like a wallet address. It should start with 0x and have 42 characters.', true); $('addr').focus(); return; }
      scan(a);
    });
    $('connect').addEventListener('click', async function () { var a = await connect(); if (a) scan(a); });
    if (eth() && eth().on) eth().on('accountsChanged', function (acc) { account = (acc[0] || '').toLowerCase() || null; $('connect').textContent = account ? short(account) : 'Connect wallet'; });
    var sp = new URLSearchParams(location.search), q = sp.get('address');
    setChain(sp.get('chain') || 'eth');
    $('chain').addEventListener('change', function () { setChain(this.value); var a = $('addr').value.trim(); if (isAddr(a)) scan(a); });
    if (q && isAddr(q)) { $('addr').value = q; scan(q); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
