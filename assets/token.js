/* $NORICE token panel: add to wallet, copy address, live supply holders. */
(function () {
  'use strict';
  var TOKEN = '0x5F7E8a0675498BaEDdF29E004D44B31C4F436500';
  var EXP = 'https://robinhoodchain.blockscout.com';
  var RPC = 'https://rpc.mainnet.chain.robinhood.com';
  var CHAIN = '0x1237'; // 4663
  var SUPPLY = 1000000000n * 10n ** 18n;
  var doc = document, $ = function (id) { return doc.getElementById(id); };
  window.NORICE_TOKEN = TOKEN;

  function shortA(a) { return a ? a.slice(0, 6) + '…' + a.slice(-4) : '?'; }
  function el(tag, attrs, kids) {
    var n = doc.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); });
    (Array.isArray(kids) ? kids : kids == null ? [] : [kids]).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return n;
  }
  function fmt(v) { return (v / 10n ** 18n).toLocaleString('en-US'); }
  function pct(v) { var p = Number((v * 10000n) / SUPPLY) / 100; return (p >= 0.01 ? p.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '< 0.01') + '%'; }

  async function toChain(eth) {
    var cid = await eth.request({ method: 'eth_chainId' });
    if (String(cid).toLowerCase() === CHAIN) return;
    try { await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN }] }); }
    catch (e) {
      if (e && (e.code === 4902 || /unrecognized|not added|unknown chain/i.test(e.message || ''))) {
        await eth.request({ method: 'wallet_addEthereumChain', params: [{ chainId: CHAIN, chainName: 'Robinhood Chain', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: [RPC], blockExplorerUrls: [EXP] }] });
      } else throw e;
    }
  }

  async function addToWallet(btn) {
    var note = btn.parentNode.querySelector('.t-note') || btn.parentNode.parentNode.querySelector('.t-note');
    function say(t) { if (note) note.textContent = t; }
    var eth = window.ethereum;
    if (!eth) { say('Open this page in your wallet app’s browser (MetaMask, Rabby, Coinbase Wallet…), or add the token by hand with the address above.'); return; }
    btn.disabled = true;
    try {
      say('Asking your wallet…');
      await eth.request({ method: 'eth_requestAccounts' });
      await toChain(eth);
      var ok = await eth.request({ method: 'wallet_watchAsset', params: { type: 'ERC20', options: { address: TOKEN, symbol: 'NORICE', decimals: 18, image: location.origin + '/assets/norice-token.png' } } });
      say(ok === false ? 'Not added. Nothing changed.' : '✓ $NORICE is in your wallet. Check that the address matches ' + shortA(TOKEN) + '.');
    } catch (e) {
      say(e && e.code === 4001 ? 'Cancelled in your wallet. Nothing changed.' : 'Your wallet didn’t add it. You can add it by hand with the address above.');
    }
    btn.disabled = false;
  }

  function copyAddr(btn) {
    function done() { var t = btn.textContent; btn.textContent = 'Copied ✓'; setTimeout(function () { btn.textContent = t; }, 1600); }
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(TOKEN).then(done, fallback); } else fallback();
    function fallback() {
      try { var ta = el('textarea', { readonly: '', style: 'position:fixed;opacity:0' }); ta.value = TOKEN; doc.body.appendChild(ta); ta.select(); var ok = doc.execCommand('copy'); ta.remove(); if (ok) return done(); } catch (e) {}
      var box = $('t-addr'); if (box && window.getSelection) { var r = doc.createRange(); r.selectNodeContents(box); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    }
  }

  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-add-token]');
    if (a) { e.preventDefault(); addToWallet(a); return; }
    var c = e.target.closest && e.target.closest('[data-copy-token]');
    if (c) { e.preventDefault(); copyAddr(c); }
  });

  // live holders straight from the explorer, so this list can't go stale
  async function holders() {
    var box = $('t-holders'); if (!box) return;
    try {
      var r = await fetch(EXP + '/api/v2/tokens/' + TOKEN + '/holders');
      if (!r.ok) throw new Error(r.status);
      var j = await r.json(), items = (j.items || []).slice(0, 5);
      if (!items.length) throw new Error('empty');
      box.textContent = '';
      items.forEach(function (h) {
        var a = h.address && h.address.hash, v = BigInt(h.value || '0');
        var label = h.address && h.address.name ? h.address.name : shortA(a);
        box.appendChild(el('tr', null, [
          el('th', { scope: 'row' }, [el('a', { href: EXP + '/address/' + a, target: '_blank', rel: 'noopener' }, label)]),
          el('td', null, fmt(v) + ' NORICE · ' + pct(v))
        ]));
      });
    } catch (e) {
      box.textContent = '';
      box.appendChild(el('tr', null, el('td', { colspan: '2' }, ['Couldn’t load holders just now. ', el('a', { href: EXP + '/token/' + TOKEN + '?tab=holders', target: '_blank', rel: 'noopener' }, 'See them on Blockscout ↗')])));
    }
  }
  if ('IntersectionObserver' in window && $('t-holders')) {
    var io = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); holders(); } }, { rootMargin: '400px' });
    io.observe($('t-holders'));
  } else holders();
})();
