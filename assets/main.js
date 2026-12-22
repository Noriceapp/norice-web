/* Norice landing — small, dependency-free interactions */
(function () {
  'use strict';

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'style') n.style.cssText = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    if (text != null) n.textContent = text;
    return n;
  }

  function pillGroup(container, labels, selected, onPick) {
    if (!container) return;
    container.textContent = '';
    labels.forEach(function (label, i) {
      var b = el('button', { type: 'button', class: 'pill', 'aria-pressed': String(i === selected) }, label);
      b.addEventListener('click', function () { onPick(i); });
      container.appendChild(b);
    });
  }

  /* ---------- Roster ---------- */
  var roster = [
    { name: 'Hermes 405B', job: 'Planning, long reasoning', ctx: '128K', where: 'HOSTED', k: ['reason'] },
    { name: 'Llama 70B', job: 'General chat, research', ctx: '128K', where: 'HOSTED + LOCAL', k: ['reason', 'local'] },
    { name: 'Qwen 32B', job: 'Private strategy, code', ctx: '32K', where: 'HOSTED + LOCAL', k: ['fast', 'local'] },
    { name: 'Mistral Large', job: 'Multilingual answers', ctx: '128K', where: 'HOSTED', k: ['reason'] },
    { name: 'Watcher 8B', job: '24/7 monitoring, alerts', ctx: '16K', where: 'HOSTED + LOCAL', k: ['fast', 'local'] }
  ];
  var filters = [['all', 'ALL'], ['reason', 'REASONING'], ['fast', 'FAST'], ['local', 'ALSO LOCAL']];
  var filterIdx = 0;
  function renderRoster() {
    pillGroup(document.getElementById('roster-filters'), filters.map(function (f) { return f[1]; }), filterIdx, function (i) { filterIdx = i; renderRoster(); });
    var body = document.getElementById('roster-body');
    if (!body) return;
    body.textContent = '';
    var id = filters[filterIdx][0];
    roster.filter(function (r) { return id === 'all' || r.k.indexOf(id) >= 0; }).forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(el('th', { scope: 'row' }, r.name));
      tr.appendChild(el('td', { style: 'color:var(--muted)' }, r.job));
      tr.appendChild(el('td', { class: 'm', style: 'color:var(--muted);font-size:13px' }, r.ctx));
      tr.appendChild(el('td', { class: 'm', style: 'color:var(--muted);font-size:13px' }, '[PRICE]'));
      var td = el('td', { style: 'text-align:right' });
      td.appendChild(el('span', { class: 'tag ' + (r.where === 'HOSTED' ? 'tag-hosted' : 'tag-local') }, r.where));
      tr.appendChild(td);
      body.appendChild(tr);
    });
  }

  /* ---------- Chat demo ---------- */
  var models = ['HERMES 405B', 'LLAMA 70B', 'QWEN 32B · LOCAL', 'WATCHER 8B'];
  var chats = [
    ['REBALANCE ME', 'Rebalance my wallet to 60/40.', "You're at 71/29. One swap fixes it: 0.42 ETH → USDC, simulated and inside your rules. I've sent it to the Gate. Sign when you're ready."],
    ['EXPLAIN THIS TX', 'What does this approval actually do?', "It lets that contract spend unlimited USDC from your wallet, with no end date. I'd reject it, or cap it at the amount you're actually swapping."],
    ['WATCH ETH', 'Keep an eye on ETH for me.', "Watching. If ETH drops 10% from here I'll draft a sell to USDC and ping you to sign. I won't move anything on my own."],
    ['ROAST MY BAGS', 'Be honest about my portfolio.', 'Seven tokens, four under a month old, and most of your gains came from one lucky week. Your own guardrails would have blocked three of these buys.']
  ];
  var modelIdx = 0, chatIdx = 0;
  function renderChat() {
    pillGroup(document.getElementById('chat-models'), models, modelIdx, function (i) { modelIdx = i; renderChat(); });
    pillGroup(document.getElementById('chat-chips'), chats.map(function (c) { return c[0]; }), chatIdx, function (i) { chatIdx = i; renderChat(); });
    var q = document.getElementById('chat-q'), a = document.getElementById('chat-a'), t = document.getElementById('chat-tag');
    if (q) q.textContent = chats[chatIdx][1];
    if (a) a.textContent = chats[chatIdx][2];
    if (t) t.textContent = 'ANSWERED BY ' + models[modelIdx];
  }

  /* ---------- Cellar ---------- */
  var rams = [16, 32, 64, 128], ramIdx = 1;
  var cellar = [
    { name: 'Watcher 8B', meta: 'GGUF · Q4 · ~6 GB · Apache 2.0', need: 6 },
    { name: 'Llama 8B Instruct', meta: 'MLX · Q4 · ~8 GB · Community', need: 8 },
    { name: 'Qwen 32B', meta: 'GGUF · Q4 · ~22 GB · Apache 2.0', need: 22 },
    { name: 'Llama 70B', meta: 'GGUF · Q4 · ~42 GB · Community', need: 42 },
    { name: 'Hermes 405B', meta: 'GGUF · Q2 · ~150 GB · Community', need: 150 }
  ];
  function renderCellar() {
    pillGroup(document.getElementById('ram-pills'), rams.map(function (g) { return g + ' GB'; }), ramIdx, function (i) { ramIdx = i; renderCellar(); });
    var list = document.getElementById('cellar-list');
    if (!list) return;
    list.textContent = '';
    var ram = rams[ramIdx], fits = 0;
    cellar.forEach(function (c) {
      var ok = c.need <= ram * 0.75;
      if (ok) fits++;
      var row = el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 16px;border:1px solid ' + (ok ? '#3A3127' : '#221D17') + ';background:' + (ok ? '#110F0C' : '#0D0B09') + ';color:' + (ok ? '#EDE6DA' : '#7D7366') });
      var left = el('div', { style: 'display:flex;flex-direction:column;gap:2px;min-width:0' });
      left.appendChild(el('span', { style: 'font-weight:600' }, c.name));
      left.appendChild(el('span', { class: 'm', style: 'font-size:12px;color:#9C9284' }, c.meta));
      row.appendChild(left);
      row.appendChild(el('span', { class: 'tag ' + (ok ? 'tag-ok' : 'tag-no') }, ok ? '[✓] FITS' : '[ ] TOO BIG'));
      list.appendChild(row);
    });
    var s = document.getElementById('fit-summary');
    if (s) s.textContent = fits + ' OF ' + cellar.length + ' MODELS FIT IN ' + ram + ' GB';
  }

  /* ---------- Gate demo ---------- */
  function setupGate() {
    var open = document.getElementById('gate-open'), done = document.getElementById('gate-done'), text = document.getElementById('gate-text');
    if (!open || !done) return;
    function finish(signed) {
      text.textContent = signed ? '[✓] SIGNED · CONFIRMED · LOGGED' : '[✕] REJECTED · NOTHING SENT';
      text.className = 'tag ' + (signed ? 'tag-ok' : '');
      if (!signed) { text.style.background = 'var(--red-bg)'; text.style.color = 'var(--red)'; } else { text.style.background = ''; text.style.color = ''; }
      open.hidden = true; done.hidden = false;
    }
    document.getElementById('gate-sign').addEventListener('click', function () { finish(true); });
    document.getElementById('gate-reject').addEventListener('click', function () { finish(false); });
    document.getElementById('gate-reset').addEventListener('click', function () { open.hidden = false; done.hidden = true; });
  }

  /* ---------- Tabs (terminal + code) ---------- */
  function tabs(container, labels, selected, onPick) {
    if (!container) return;
    container.textContent = '';
    labels.forEach(function (label, i) {
      var on = i === selected;
      var b = el('button', { type: 'button', role: 'tab', 'aria-selected': String(on), class: 'm',
        style: 'padding:12px 16px;font-size:12px;letter-spacing:.08em;border:0;border-right:1px dashed #3A3127;background:' + (on ? '#1A150E' : 'transparent') + ';color:' + (on ? '#FFB347' : '#9C9284') }, label);
      b.addEventListener('click', function () { onPick(i); });
      container.appendChild(b);
    });
  }
  var P = '#FFB347', O = '#D9CFC0', Q = '#7D7366', G = '#8FD9AE';
  var term = [
    [['agent → list_models(filter: "reasoning")', P], ['  hermes-405b · llama-70b · mistral-large', O], ['agent → chat(model: "hermes-405b", …)', P], ['  plan: rebalance 71/29 → 60/40, 1 swap', O], ['agent → simulate(plan)', P], ['  worst case ok · inside policy', G], ['agent → request_sig(plan)', P], ['  sent to 0x7a…c91 · waiting for the owner', Q]],
    [['$ norice check', P], ['  64 GB unified memory · fits up to ~48 GB models', O], ['$ norice list --fits', P], ['  watcher-8b · llama-8b · qwen-32b · llama-70b', O], ['$ norice run qwen-32b', P], ['  downloading 21.8 GB … done', Q], ['  serving on localhost:8080 · offline ready', G], ['  chats stay on this machine', Q]]
  ];
  var termIdx = 0;
  function renderTerm() {
    tabs(document.getElementById('term-tabs'), ['MCP · YOUR AGENT', 'CLI · YOUR MACHINE'], termIdx, function (i) { termIdx = i; renderTerm(); });
    var body = document.getElementById('term-body');
    if (!body) return;
    body.textContent = '';
    term[termIdx].forEach(function (l) { body.appendChild(el('span', { style: 'white-space:pre-wrap;color:' + l[1] }, l[0])); });
  }

  var codes = [
    'curl https://api.[your-domain]/v1/chat/completions \\\n  -H "Authorization: Bearer $NORICE_KEY" \\\n  -d \'{\n    "model": "hermes-405b",\n    "messages": [{"role": "user", "content": "Rebalance to 60/40"}]\n  }\'',
    'import OpenAI from "openai";\n\nconst norice = new OpenAI({\n  baseURL: "https://api.[your-domain]/v1",\n  apiKey: process.env.NORICE_KEY,\n});\n\nconst res = await norice.chat.completions.create({\n  model: "qwen-32b",\n  messages: [{ role: "user", content: "Watch ETH for me" }],\n});',
    'import os\nfrom openai import OpenAI\n\nnorice = OpenAI(\n    base_url="https://api.[your-domain]/v1",\n    api_key=os.environ["NORICE_KEY"],\n)\n\nres = norice.chat.completions.create(\n    model="llama-70b",\n    messages=[{"role": "user", "content": "Explain this tx"}],\n)'
  ];
  var langIdx = 0;
  function renderCode() {
    tabs(document.getElementById('lang-tabs'), ['CURL', 'JS', 'PYTHON'], langIdx, function (i) { langIdx = i; renderCode(); });
    var pre = document.getElementById('code');
    if (pre) pre.textContent = codes[langIdx];
    var btn = document.getElementById('copy-btn');
    if (btn) btn.textContent = 'COPY';
  }
  function setupCopy() {
    var btn = document.getElementById('copy-btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(codes[langIdx]).catch(function () {}); } catch (e) {}
      btn.textContent = 'COPIED ✓';
    });
  }

  /* ---------- Waitlist (Netlify Forms) ---------- */
  function setupWaitlist() {
    var form = document.getElementById('waitlist');
    if (!form) return;
    var err = document.getElementById('wl-error');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = form.email.value.trim(), wallet = form.wallet.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Please enter a valid email address.'; form.email.focus(); return; }
      if (wallet && !/^0x[a-fA-F0-9]{40}$/.test(wallet)) { err.textContent = 'That wallet address should start with 0x and have 42 characters.'; form.wallet.focus(); return; }
      err.textContent = '';
      var btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = 'SENDING…';
      fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString()
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var box = form.parentNode;
        box.textContent = '';
        box.appendChild(el('span', { class: 'tag tag-ok', style: 'display:inline-block;padding:6px 12px;font-size:12px' }, "✓ YOU'RE ON THE LIST"));
        var p = el('p', { style: 'margin:14px 0 0;color:var(--muted)', role: 'status' });
        p.textContent = "We'll email " + email + ' when your wave opens.';
        box.appendChild(p);
      }).catch(function () {
        btn.disabled = false; btn.textContent = 'JOIN THE WAITLIST';
        err.textContent = "Couldn't send that. Please try again in a minute.";
      });
    });
  }

  function init() {
    renderRoster(); renderChat(); renderCellar(); setupGate();
    renderTerm(); renderCode(); setupCopy(); setupWaitlist();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
