/* FNP Flower – flower inventory · standalone web / phone app */
(function () {
  'use strict';
  var CFG = window.APP_CONFIG || {};
  var DEMO = !CFG.API_URL || /PASTE|YOUR/i.test(CFG.API_URL);
  var APP_V = '3.0.1';   // must match APP_VERSION in Code.gs
  var S = { token: null, profile: null, settings: null, locations: [], route: '', data: {}, finals: {}, ui: {} };
  var $app = document.getElementById('app');

  // ------------------------------------------------------------ utils
  function esc(v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n0(v) { return v === null || v === undefined || isNaN(v) ? '–' : Math.round(v).toLocaleString('en-US'); }
  function n1(v) { return v === null || v === undefined || isNaN(v) ? '–' : Number(v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function n2(v) { return v === null || v === undefined || isNaN(v) ? '–' : Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dohCls(doh, par) { if (doh === null || doh === undefined) return 'd-na'; if (doh <= par * 0.6) return 'd-red'; if (doh < par) return 'd-amb'; return 'd-grn'; }
  function dohTxt(doh, par) { if (doh === null || doh === undefined) return ['No DRR', 'c-gry']; if (doh <= par * 0.6) return ['Critical', 'c-red']; if (doh < par) return ['Below PAR', 'c-amb']; return ['OK', 'c-grn']; }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function today() { var d = new Date(); return d.toISOString().slice(0, 10); }
  function tomorrow() { var d = new Date(); d.setDate(d.getDate() + 1); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function nm(n) { return '<span class="nm" title="' + esc(n) + '">' + esc(n) + '</span>'; }
  function z0(v) { return v ? n0(v) : '<span class="zero">0</span>'; }
  function img(src, alt, cls) { return src ? '<img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy" onerror="this.outerHTML=\'<div class=&quot;noimg ' + (cls || '') + '&quot;>No photo</div>\'">' : '<div class="noimg ' + (cls || '') + '">Photo to be replaced</div>'; }
  function toast(msg, kind) {
    var t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, kind === 'err' ? 5000 : 3000);
  }
  function isNative() { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); }
  /** Android app: save the file to the app cache and open the share sheet (Drive, WhatsApp, email, Files…). */
  function nativeSave(name, b64) {
    var P = window.Capacitor.Plugins;
    return P.Filesystem.writeFile({ path: name, data: b64, directory: 'CACHE' })
      .then(function (r) { return P.Share.share({ title: name, url: r.uri, dialogTitle: 'Save or share ' + name }); })
      .catch(function (e) { if (!/cancel/i.test(String(e && e.message))) toast('Could not save ' + name + ': ' + (e && e.message || e), 'err'); });
  }
  function csv(name, head, rows) {
    var q = function (v) { v = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var txt = '\ufeff' + [head].concat(rows).map(function (r) { return r.map(q).join(','); }).join('\r\n');
    if (isNative()) return nativeSave(name, btoa(unescape(encodeURIComponent(txt))));
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function textFile(name, txt, type) {
    if (isNative()) return nativeSave(name, btoa(unescape(encodeURIComponent(txt))));
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: type || 'text/csv;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function copyText(txt, what) {
    var done = function () { toast((what || 'Text') + ' copied', 'ok'); };
    var old = function () { var t = document.createElement('textarea'); t.value = txt; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Copy failed – select the text and copy it', 'err'); } t.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, old); else old();
  }
  var IC = {
    waste: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
    db: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5',
    home: 'M3 11l9-7 9 7v9H3zM9 20v-6h6v6', dash: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z', plan: 'M9 4h6v3H9zM6 6h12v14H6zM9 11h6M9 15h4',
    store: 'M4 9l1-5h14l1 5M4 9v11h16V9M4 9h16M9 20v-6h6v6', soh: 'M5 20V10M12 20V4M19 20v-7', count: 'M10 6h10M10 12h10M10 18h10M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17',
    control: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4', users: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 1 0 0-5M21 20c0-2-1.5-3.5-4-4',
    me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6', menu: 'M4 6h16M4 12h16M4 18h16', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', cal: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h3M8 17h6', truck: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4'
  };
  function ico(k, s) { return '<svg width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[k] + '"/></svg>'; }

  // ------------------------------------------------------------ API
  var demoReady = null;
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Could not load ' + src)); }; document.head.appendChild(s); }); }
  function ensureDemo() {
    if (!demoReady) demoReady = loadScript('demo/shim.js').then(function () { return loadScript('demo/backend.js'); }).then(function () {
      var saved = store('ih_demo_book');
      if (saved) { window.__loadDemoBook(saved); return; }
      return loadScript('demo/demo-data.js').then(function () { window.__loadDemoBook(window.DEMO_DATA); });
    });
    return demoReady;
  }
  // Short-lived answer cache: going back to a screen within 45 s shows it at once; any change clears it.
  var READS = { me: 1, dashboard: 1, orderPlan: 1, sohReport: 1, skuHistory: 1, myLocation: 1, countSheet: 1, control: 1, users: 1, transfers: 1, transferPlan: 1, report: 1, grnSetup: 1, grns: 1, grnSummary: 1, rejections: 1 };
  var AC = {}, AC_TTL = 45000;
  function api(action, payload) {
    var key = action + '|' + JSON.stringify(payload || {});
    if (READS[action]) {
      var hit = AC[key];
      if (hit && !S.fresh && Date.now() - hit.t < AC_TTL) return Promise.resolve(hit.d);
    } else if (action !== 'countProgress') AC = {};
    return apiNet(action, payload).then(function (d) { if (READS[action]) AC[key] = { t: Date.now(), d: d }; return d; });
  }
  function apiNet(action, payload) {
    var body = JSON.stringify({ action: action, token: S.token, payload: payload || {} });
    var p;
    if (DEMO) {
      p = ensureDemo().then(function () {
        var out = JSON.parse(window.doPost({ postData: { contents: body } }).getContent());
        if (out.ok && /^(grnRefill|countProgress|postGrn|cancelGrn|createTransfers|dispatchTransfer|receiveTransfer|cancelTransfer|login|submitCount|approvePlan|saveControl|uploadDrr|uploadStanding|updateUser|resetPin|requestAccess|changePin)$/.test(action)) {
          try { localStorage.setItem('ih_demo_book', JSON.stringify(window.__dumpDemoBook())); } catch (e) { }
        }
        return out;
      });
    } else {
      p = fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body, redirect: 'follow' })
        .then(function (r) { if (!r.ok) throw new Error('Server error ' + r.status); return r.json(); });
    }
    return p.then(function (out) {
      if (!out.ok) { if (out.auth) { signOut(true); } throw new Error(out.error || 'Request failed'); }
      return out.data;
    });
  }

  // ------------------------------------------------------------ auth
  // Refresh keeps you signed in: the last profile opens the app at once, then the server confirms it in the background.
  // Only a real sign-in problem (expired or revoked session) shows the sign-in screen; a slow or unreachable server
  // shows a retry screen and keeps the session.
  function boot() {
    S.token = store('ih_token');
    if (!S.token) return renderLogin();
    var cached = store('ih_me');
    if (cached && cached.profile) { setMe(cached); route(); meCheck(0); return; }
    $app.innerHTML = '<div class="loading"><div class="spin"></div>Loading…</div>';
    meCheck(0, true);
  }
  function meCheck(tries, first) {
    api('me').then(function (d) {
      var changed = !S.profile || JSON.stringify(S.profile) !== JSON.stringify(d.profile);
      setMe(d); if (first || changed) route();
    }).catch(function (e) {
      if (!S.token) return;   // sign-in problem: signOut() already showed the sign-in screen
      if (tries < 2) return setTimeout(function () { meCheck(tries + 1, first); }, 1500 * (tries + 1));
      if (first) renderOffline(e.message); else toast('Server not reachable – showing the last loaded data.', 'err');
    });
  }
  function renderOffline(msg) {
    $app.innerHTML = '<div class="login"><div class="card" style="max-width:420px;margin:12vh auto;padding:28px;text-align:center"><h2 style="margin:0 0 8px">Can\'t reach the server</h2>' +
      '<p class="t-mut">You are still signed in. ' + esc(msg || '') + '</p><button class="btn pri" id="retry-boot">Try again</button> <button class="btn" id="out-boot">Sign out</button></div></div>';
    document.getElementById('retry-boot').onclick = boot;
    document.getElementById('out-boot').onclick = function () { signOut(); };
  }
  function setMe(d) { S.profile = d.profile; S.settings = d.settings; S.locations = d.locations; store('ih_me', { profile: d.profile, settings: d.settings, locations: d.locations }); }
  function signOut(expired) {
    if (S.token && !expired) api('logout').catch(function () { });
    S.token = null; S.profile = null; store('ih_token', null); store('ih_me', null);
    renderLogin(expired ? 'Your session ended. Please sign in again.' : '');
  }
  function can(screen, lvl) { return S.profile && (S.profile.perms[screen] || 0) >= (lvl || 1); }

  function renderLogin(msg) {
    S.ui.ltab = S.ui.ltab || 'in';
    var demo = DEMO ? '<div class="status-box warn">Demo mode – the app runs on sample data saved in this browser only. Tap an account to try a role.</div>' +
      '<div class="demo-accts">' + [['admin@demo.app', '111111', 'Admin'], ['planning@demo.app', '222222', 'Planning'], ['inventory@demo.app', '333333', 'Inventory'], ['jvc@demo.app', '444444', 'Store Lead · JVC']]
        .map(function (a) { return '<button type="button" data-act="demo-login" data-e="' + a[0] + '" data-p="' + a[1] + '"><b>' + a[2] + '</b>' + a[0] + ' · PIN ' + a[1] + '</button>'; }).join('') + '</div>' : '';
    var inForm = '<form id="f-login" style="display:flex;flex-direction:column;gap:14px">' +
      '<label class="field">Work email<input name="email" type="email" autocomplete="username" required></label>' +
      '<label class="field">6-digit PIN<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="current-password" required></label>' +
      '<button class="btn pri" type="submit">Sign in</button></form>' + demo;
    var joinForm = '<form id="f-join" style="display:flex;flex-direction:column;gap:12px">' +
      '<p class="note">An admin approves each new user and assigns a role: Admin, Inventory, Planning or Store Lead.</p>' +
      '<label class="field">Full name<input name="name" required></label>' +
      '<label class="field">Work email<input name="email" type="email" required></label>' +
      '<label class="field">Your location<select name="location" id="join-loc"><option value="">Select…</option></select></label>' +
      '<label class="field">Choose a 6-digit PIN<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>' +
      '<label class="field">Repeat PIN<input name="pin2" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>' +
      '<button class="btn pri" type="submit">Send request</button></form>';
    $app.innerHTML = '<div class="login"><section class="art"><div class="brand" style="border:0;padding:0">' + brandHtml('FNP Flower') + '</div>' +
      '<h1>Stock, DOH and ordering for every store in one place.</h1><ul><li>Store SOH, DOH and value after every count</li><li>Daily ordering plan: PAR − SOH, Hold / Order, priority delivery</li><li>Stock take with flower photos, on phone or desktop</li><li>Each role sees only its own menu</li></ul>' +
      '<p class="note" style="color:var(--side2);margin-top:auto">Install: open this page on your phone and choose “Add to Home screen”.</p></section>' +
      '<section class="form"><div class="box"><div class="tabs" role="tablist"><button type="button" role="tab" data-act="ltab" data-t="in" class="' + (S.ui.ltab === 'in' ? 'on' : '') + '">Sign in</button><button type="button" role="tab" data-act="ltab" data-t="join" class="' + (S.ui.ltab === 'join' ? 'on' : '') + '">New user</button></div>' +
      (msg ? '<div class="status-box info">' + esc(msg) + '</div>' : '') + (S.ui.ltab === 'in' ? inForm : joinForm) + '</div></section></div>';
    if (S.ui.ltab === 'join') api('publicInfo').then(function (d) {
      var sel = document.getElementById('join-loc'); if (!sel) return;
      sel.innerHTML = '<option value="">Select…</option>' + d.locations.concat(['Head office']).map(function (l) { return '<option>' + esc(l) + '</option>'; }).join('');
    }).catch(function () { });
  }
  function doLogin(email, pin) {
    api('login', { email: email, pin: pin, device: navigator.userAgent.slice(0, 80) }).then(function (d) {
      S.token = d.token; store('ih_token', d.token);
      return api('me');
    }).then(function (d) { setMe(d); location.hash = ''; route(); }).catch(function (e) { toast(e.message, 'err'); });
  }

  // ------------------------------------------------------------ menu & shell
  function menu() {
    var p = S.profile, g = [];
    var items = [
      ['Overview', [['home', 'Home', 'home', true], ['dashboard', 'Dashboard', 'dash', can('Dashboard'), 'below']]],
      ['Planning', [['plan', 'Ordering plan', 'plan', can('Ordering Plan'), 'order'], ['control', 'Control · DRR & PAR', 'control', can('Control')]]],
      ['Operations', [['transfers', 'Transfers', 'truck', can('Transfers'), 'drafts'], ['grn', 'Vendor GRN', 'box', can('Vendor GRN')], ['count', 'Stock take', 'count', can('Stock Take', 2), 'count'], ['waste', 'Wastage', 'waste', can('Stock Take')], ['myloc', 'My location', 'store', can('My Location')]]],
      ['Insights', [['soh', 'SOH & DOH', 'soh', can('SOH & DOH Report')], ['reports', 'Reports', 'cal', repAllowed().length > 0]]],
      ['Admin', [['setup', 'Stores & data', 'db', can('Control')], ['users', 'Users & access', 'users', can('Users & Access')]]],
      ['Account', [['profile', 'My profile', 'me', true]]]
    ];
    items.forEach(function (grp) { var it = grp[1].filter(function (x) { return x[3]; }); if (it.length) g.push([grp[0], it]); });
    return g;
  }
  var TITLES = { reports: ['History reports', 'Reports'], grn: ['Vendor GRN & rejection', 'Operations'], transfers: ['Transfers · plan & register', 'Operations'], home: ['Home', 'Home'], dashboard: ['Flower dashboard', 'Overview'], plan: ['Ordering plan', 'Planning'], control: ['Control · DRR, PAR & standing orders', 'Planning'], setup: ['Stores & data', 'Admin'],
    count: ['Stock take', 'Operations'], waste: ['Wastage', 'Operations'], myloc: ['My location · SOH, DOH & value', 'Reports'], soh: ['SOH & DOH by location', 'Reports'], users: ['Users & access', 'Administration'], profile: ['My profile', 'Account'] };
  function brandHtml(name) {
    name = !name || /^(Inventory Hub|CircletOS)$/.test(String(name)) ? 'FNP Flower' : String(name);
    return '<div class="logo"><img src="icons/mark.svg" alt=""></div><div><b>' + esc(name) + '</b><span>Inventory · UAE</span></div>';
  }
  function shell(view, tools, body) {
    if (!S.profile || !S.token) return;   // signed out meanwhile: the sign-in screen is already showing
    var g = menu();
    var side = sideHtml(view);
    var flat = []; g.forEach(function (grp) { grp[1].forEach(function (x) { flat.push(x); }); });
    var bn = [flat[0]].concat(flat.filter(function (x) { return x[0] !== 'home' && x[0] !== 'profile'; }).slice(0, 2)).concat([flat[flat.length - 1]]);
    var t = TITLES[view] || [view, ''];
    var srvV = (S.settings || {}).version || '';
    var verBar = !DEMO && srvV !== APP_V ? '<div class="status-box err" style="border-radius:0;margin:0">The server (Apps Script) is ' + (srvV ? 'version ' + esc(srvV) : 'an older version') + ' but the app is ' + APP_V + ', so new features will not work. ' +
      'Apps Script → <b>Deploy → Manage deployments → ✎ Edit → Version: New version → Deploy</b> (not “New deployment”), then reload this page.</div>' : '';
    $app.innerHTML = '<div class="shell">' + side + '<div class="main">' + (DEMO ? '<div class="demo-bar">Demo mode · sample data stored in this browser. Connect the Google Sheet backend in config.js to go live.</div>' : '') + verBar +
      '<header class="top"><div style="display:flex;gap:10px;align-items:center"><button class="menu-btn" type="button" data-act="menu" aria-label="Open menu">' + ico('menu', 20) + '</button><div><div class="crumb">' + esc(t[1]) + ' / ' + esc(t[0]) + '</div><h1>' + esc(t[0]) + '</h1></div></div><div class="tools">' + (tools || '') + '</div></header>' +
      '<main class="content" id="content">' + body + '</main></div></div>' +
      '<nav class="bnav" aria-label="Quick menu">' + bn.map(function (x) { return '<a href="#' + x[0] + '" class="' + (x[0] === view ? 'on' : '') + '">' + ico(x[2], 22) + esc(x[1].split(' ·')[0]) + '</a>'; }).join('') + '</nav>';
    navRefresh();
  }
  function loading(view) { shell(view, '', '<div class="loading"><div class="spin"></div>Loading…</div>'); }
  function fail(view, e) { shell(view, '', '<div class="status-box err">' + esc(e.message) + '</div>'); }

  function landing() {
    if (window.matchMedia('(max-width: 900px)').matches) return 'home';
    if (can('Dashboard')) return 'dashboard';
    if (can('Ordering Plan')) return 'plan';
    if (can('My Location')) return 'myloc';
    return 'home';
  }
  function route() {
    if (!S.profile) return renderLogin();
    var v = (location.hash.replace(/^#\/?/, '') || landing()).split('?')[0];
    var allowed = { home: true, profile: true, dashboard: can('Dashboard'), plan: can('Ordering Plan'), control: can('Control'), count: can('Stock Take', 2), waste: can('Stock Take'), myloc: can('My Location'), soh: can('SOH & DOH Report'), users: can('Users & Access'), transfers: can('Transfers'), grn: can('Vendor GRN'), reports: repAllowed().length > 0, setup: can('Control') };
    if (!allowed[v]) { v = landing(); if (location.hash) history.replaceState(null, '', '#' + v); }
    S.route = v;
    window.scrollTo(0, 0);
    ({ home: vHome, dashboard: vDash, plan: vPlan, control: vControl, count: vCount, waste: vWaste, myloc: vMyLoc, soh: vSoh, users: vUsers, profile: vProfile, transfers: vTransfers, grn: vGrn, reports: vReports, setup: vSetup })[v]();
  }

  // ------------------------------------------------------------ Wastage (v3.0)
  function vWaste() {
    loading('waste');
    var u = S.ui.waste = S.ui.waste || (function () { var dr = store('ih_waste_draft') || {}; return { tab: '', loc: dr.loc || '', lines: dr.lines || [], note: dr.note || '', from: '', to: '', floc: '' }; })();
    api('wasteSetup').then(function (st) {
      S.data.wasteSetup = st;
      if (!u.tab) u.tab = st.can.post ? 'new' : 'register';
      if (!u.loc || st.locations.indexOf(u.loc) < 0) u.loc = st.locations[0] || '';
      if (u.tab === 'register') return api('wastes', { from: u.from, to: u.to, location: u.floc }).then(function (d) { S.data.wastes = d; u.from = d.from; u.to = d.to; drawWaste(); });
      drawWaste();
    }).catch(function (e) { fail('waste', e); });
  }
  function drawWaste() {
    var u = S.ui.waste, st = S.data.wasteSetup, f = S.profile.fields;
    var tabs = '<div class="seg" role="tablist">' + (st.can.post ? '<button class="' + (u.tab === 'new' ? 'on' : '') + '" data-act="w-tab" data-v="new">New entry</button>' : '') + '<button class="' + (u.tab === 'register' ? 'on' : '') + '" data-act="w-tab" data-v="register">Wastage report</button></div>';
    if (u.tab === 'new') {
      var tot = u.lines.reduce(function (a, l) { return a + (Number(l.stems) || 0); }, 0);
      var body = '<div class="bar">' + tabs + '</div><section class="card"><div class="bd grn-head">' +
        '<label class="field">Location *<select class="inp" data-act="w-loc">' + st.locations.map(function (l) { return '<option ' + (l === u.loc ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></label>' +
        '<label class="field">Note<input class="inp" data-act="w-note" value="' + esc(u.note) + '" placeholder="Optional"></label></div></section>' +
        '<div class="bar"><input class="inp" list="w-skus" id="w-add" placeholder="Add a flower…" style="min-width:240px"><datalist id="w-skus">' + st.skus.map(function (x) { return '<option value="' + esc(x.name) + '">'; }).join('') + '</datalist><button class="btn" data-act="w-add">Add</button>' +
        '<span class="t-mut" style="font-size:13px">' + u.lines.length + ' flower(s) · <b>' + n0(tot) + '</b> stems</span></div>' +
        (u.lines.length ? '<section class="card"><div class="tw"><table class="t"><thead><tr><th>Flower</th><th>Wasted stems</th><th>Reason</th><th></th></tr></thead><tbody>' +
          u.lines.map(function (l, i) { return '<tr><td>' + nm(l.name) + '</td><td><input class="inp num" style="width:100px;height:30px" type="number" inputmode="numeric" min="0" step="1" data-act="w-qty" data-i="' + i + '" value="' + (l.stems === '' || l.stems === undefined ? '' : l.stems) + '" aria-label="Stems"></td>' +
            '<td><select class="inp" style="height:30px" data-act="w-r" data-i="' + i + '" aria-label="Reason"><option value="">Reason…</option>' + st.reasons.map(function (r) { return '<option ' + (l.reason === r ? 'selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select></td>' +
            '<td><button class="btn sm" data-act="w-del" data-i="' + i + '" aria-label="Remove">×</button></td></tr>'; }).join('') + '</tbody></table></div></section>'
          : '<section class="card"><div class="empty" style="padding:28px">Add the wasted flowers, the stems and a reason. Posting takes the stems off ' + esc(u.loc) + ' stock straight away.</div></section>') +
        '<p class="note calc">Wastage is taken off the stock position when posted, so the Daily view, Basis view and ordering plan see it at once. A super user can reverse a wrong entry with a reason; if the location was counted after the entry, reversing changes the record only.</p>';
      return shell('waste', '<button class="btn" data-act="w-clear">Clear</button><button class="btn pri" data-act="w-post">Post wastage</button>', body);
    }
    var d = S.data.wastes;
    var td = function (v, r, c) { return '<td class="' + (r ? 'r ' : '') + (c || '') + '">' + v + '</td>'; };
    var body2 = '<div class="bar">' + tabs + '<label class="field" style="flex-direction:row;align-items:center;gap:6px">From<input class="inp" type="date" id="w-from" value="' + esc(d.from) + '"></label><label class="field" style="flex-direction:row;align-items:center;gap:6px">To<input class="inp" type="date" id="w-to" value="' + esc(d.to) + '"></label>' +
      '<select class="inp" id="w-floc" aria-label="Location"><option value="">All my locations</option>' + d.locations.map(function (l) { return '<option ' + (l === u.floc ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></div>' +
      '<div class="kpis kmini">' + [['Wasted stems', n0(d.total.stems)], ['Entries', d.rows.filter(function (x) { return x.status === 'Active'; }).length], ['Flowers', d.items.length]].concat(d.total.value === null ? [] : [['Value AED', n0(d.total.value)]]).map(function (x) { return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
      '<div class="grid2"><section class="card"><div class="hd"><h2>By flower</h2></div><div class="tw"><table class="t"><thead><tr><th>Flower</th><th class="r">Stems</th><th class="r">Entries</th>' + (d.total.value === null ? '' : '<th class="r">Value AED</th>') + '</tr></thead><tbody>' +
        (d.items.length ? d.items.map(function (x) { return '<tr>' + td(nm(x.name)) + td('<b>' + n0(x.stems) + '</b>', 1) + td(x.entries, 1) + (x.value === null ? '' : td(n0(x.value), 1)) + '</tr>'; }).join('') : '<tr><td colspan="4" class="empty">No wastage in this period.</td></tr>') + '</tbody></table></div></section>' +
      '<section class="card"><div class="hd"><h2>By day and location</h2></div><div class="tw"><table class="t"><thead><tr><th>Date</th><th>Location</th><th class="r">Stems</th><th class="r">Lines</th>' + (d.total.value === null ? '' : '<th class="r">Value AED</th>') + '</tr></thead><tbody>' +
        (d.days.length ? d.days.map(function (x) { return '<tr>' + td(esc(fmtD(x.date))) + td(esc(x.loc)) + td('<b>' + n0(x.stems) + '</b>', 1) + td(x.lines, 1) + (x.value === null ? '' : td(n0(x.value), 1)) + '</tr>'; }).join('') : '<tr><td colspan="5" class="empty">–</td></tr>') + '</tbody></table></div></section></div>' +
      '<section class="card"><div class="hd"><h2>Entries</h2></div><div class="tw"><table class="t"><thead><tr><th>Entry</th><th>Entered</th><th>Location</th><th>Flower</th><th class="r">Stems</th><th>Reason</th><th>By</th><th>Status</th><th></th></tr></thead><tbody>' +
        (d.rows.length ? d.rows.map(function (x) { return '<tr' + (x.status !== 'Active' ? ' class="t-mut"' : '') + '>' + td(esc(x.id)) + td(esc(x.at)) + td(esc(x.loc)) + td(nm(x.name)) + td(n0(x.stems), 1) + td(esc(x.reason)) + td(esc(x.by)) +
          td(x.status === 'Active' ? '<span class="chip c-grn">Active</span>' : '<span class="chip c-gry" title="' + esc(x.revBy + ': ' + x.revReason) + '">Reversed</span>') + td(st.can.reverse && x.status === 'Active' ? '<button class="btn sm" data-act="w-rev" data-v="' + esc(x.id) + '">Reverse</button>' : '') + '</tr>'; }).join('') : '<tr><td colspan="9" class="empty">No entries.</td></tr>') + '</tbody></table></div></section>';
    shell('waste', f.export ? '<button class="btn" data-act="w-xlsx">Export Excel</button>' : '', body2);
  }
  function wasteSave() { var u = S.ui.waste; store('ih_waste_draft', { loc: u.loc, lines: u.lines, note: u.note }); }
  function wasteAct(a, el) {
    var u = S.ui.waste, st = S.data.wasteSetup;
    if (a === 'w-tab') { u.tab = el.getAttribute('data-v'); vWaste(); return true; }
    if (a === 'w-add') { var v = ((document.getElementById('w-add') || {}).value || '').trim().toLowerCase(), x = st.skus.filter(function (k) { return String(k.name).toLowerCase() === v; })[0];
      if (!x) { toast('Pick a flower from the list.', 'err'); return true; } if (u.lines.some(function (l) { return l.code === x.code; })) { toast(x.name + ' is already in the list.'); return true; }
      u.lines.push({ code: x.code, name: x.name, stems: '', reason: '' }); wasteSave(); drawWaste(); return true; }
    if (a === 'w-del') { u.lines.splice(Number(el.getAttribute('data-i')), 1); wasteSave(); drawWaste(); return true; }
    if (a === 'w-clear') { u.lines = []; u.note = ''; wasteSave(); drawWaste(); return true; }
    if (a === 'w-post') {
      var lines = u.lines.filter(function (l) { return Number(l.stems) > 0; });
      if (!lines.length) { toast('Enter the wasted stems for at least one flower.', 'err'); return true; }
      var bad = lines.filter(function (l) { return !l.reason; })[0]; if (bad) { toast(bad.name + ': choose a reason.', 'err'); return true; }
      var tot = lines.reduce(function (a2, l) { return a2 + Number(l.stems); }, 0);
      modal('Post wastage', '<p><b>' + esc(u.loc) + '</b> · ' + lines.length + ' flower(s) · <b>' + n0(tot) + '</b> stems will be taken off stock now.</p>', '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="do-waste">Post</button>');
      document.getElementById('do-waste').onclick = function () { this.disabled = true;
        api('postWaste', { location: u.loc, note: u.note, lines: lines.map(function (l) { return { code: l.code, stems: Number(l.stems), reason: l.reason }; }) }).then(function (r) {
          closeModal(); u.lines = []; u.note = ''; wasteSave(); toast(r.id + ' posted · ' + n0(r.stems) + ' stems off ' + u.loc + ' stock', 'ok'); u.tab = 'register'; vWaste();
        }).catch(function (e) { closeModal(); toast(e.message, 'err'); }); };
      return true;
    }
    if (a === 'w-rev') { var id = el.getAttribute('data-v');
      modal('Reverse ' + id, '<label class="field">Reason *<input class="inp" id="w-rev-why" placeholder="e.g. entered twice"></label><p class="note">The stems go back to stock, unless the location was counted after the entry.</p>', '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="do-wrev">Reverse</button>');
      document.getElementById('do-wrev').onclick = function () { var why = document.getElementById('w-rev-why').value.trim(); if (!why) { toast('Enter the reason.', 'err'); return; } this.disabled = true;
        api('reverseWaste', { id: id, reason: why }).then(function (r) { closeModal(); toast(id + ' reversed' + (r.stockChanged ? '' : ' (record only – counted since)'), 'ok'); vWaste(); }).catch(function (e) { closeModal(); toast(e.message, 'err'); }); };
      return true; }
    if (a === 'w-xlsx') { var d = S.data.wastes; xlsxOut('Wastage_' + d.from + '_' + d.to, [{ name: 'Entries', head: ['Entry', 'Date', 'Entered at', 'Location', 'Item No', 'Flower', 'Stems', 'Reason', 'Note', 'By', 'Status', 'Value AED'], rows: d.rows.map(function (x) { return [x.id, x.date, x.at, x.loc, x.code, x.name, x.stems, x.reason, x.note, x.by, x.status, x.value === null ? '' : x.value]; }) },
      { name: 'By flower', head: ['Item No', 'Flower', 'Stems', 'Entries', 'Value AED'], rows: d.items.map(function (x) { return [x.code, x.name, x.stems, x.entries, x.value === null ? '' : x.value]; }) },
      { name: 'By day', head: ['Date', 'Location', 'Stems', 'Lines', 'Value AED'], rows: d.days.map(function (x) { return [x.date, x.loc, x.stems, x.lines, x.value === null ? '' : x.value]; }) }]); return true; }
    return false;
  }

  // ------------------------------------------------------------ Home (tiles)
  function vHome() {
    var tiles = [];
    menu().forEach(function (grp) { grp[1].forEach(function (x) { if (x[0] !== 'home') tiles.push(x); }); });
    var body = '<div class="hello"><div><div style="font-size:13px;color:var(--side)">Welcome</div><div style="font-size:20px;font-weight:600">' + esc(S.profile.name) + '</div></div>' +
      '<span class="role">' + esc(S.profile.role) + ' · ' + (S.profile.allLocations ? 'All locations' : esc(S.profile.locations.join(', '))) + '</span><div class="mk" id="home-k"><div><span>…</span><b>…</b></div><div><span>…</span><b>…</b></div><div><span>…</span><b>…</b></div></div></div>' +
      '<div class="tiles">' + tiles.map(function (x) { return '<a class="tile" href="#' + x[0] + '"><span class="ic">' + ico(x[2], 22) + '</span><b>' + esc(x[1]) + '</b></a>'; }).join('') + '</div>';
    shell('home', '', body);
    var k = document.getElementById('home-k');
    var put = function (a) { if (k) k.innerHTML = a.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join(''); };
    if (can('Dashboard')) api('dashboard').then(function (d) { var k = d.kpi; put([['SOH stems', n0(k.soh)], [(d.view === 'full' ? 'UAE' : 'Store') + ' DOH', k.doh === null ? '–' : n1(k.doh) + ' d'], k.order !== null ? ['SKUs to order', n0(k.order)] : ['Value AED', k.value === null ? '–' : n0(k.value)]]); }).catch(function () { put([]); });
    else if (can('My Location')) api('myLocation', { location: S.profile.locations[0] }).then(function (d) {
      var s = 0, dr = 0, v = 0; d.items.forEach(function (i) { s += i.soh; dr += (i.drr || 0); v += (i.value || 0); });
      var dd = 0; d.items.forEach(function (i) { if (i.doh !== null && i.soh) dd += i.soh / i.doh; });
      put([['SOH · ' + d.location, n0(s)], ['DOH', dd ? n1(s / dd) + ' d' : '–'], ['Value AED', d.fields.Value ? n0(v) : '–']]);
    }).catch(function () { put([]); });
    else put([]);
  }

  // ------------------------------------------------------------ Dashboard
  function ddmm(s) { var m = String(s || '').match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); return m ? m[3] + '-' + m[2] + ', ' + m[4] + '.' + m[5] : (s || '–'); }
  /** v3.0 stock view: Daily (last update − DRR used hourly) or Basis (opening date closing + movements − DRR). */
  function stockView() { var v = S.ui.sv = S.ui.sv || { view: 'daily', opening: '' }; return v; }
  function viewBar(page) {
    var v = stockView(), month = new Date(Date.now() + 4 * 36e5).toISOString().slice(0, 8) + '01';
    return '<div class="seg" role="tablist" aria-label="Stock view">' + [['daily', 'Daily'], ['basis', 'Basis']].map(function (x) { return '<button class="' + (v.view === x[0] ? 'on' : '') + '" data-act="sv-view" data-p="' + page + '" data-v="' + x[0] + '" title="' + (x[0] === 'daily' ? 'Last stock update (upload / count) + GRN + transfers − wastage − DRR used hourly' : 'Opening stock + GRN + transfers − wastage − DRR since the opening date') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (v.view === 'basis' ? '<label class="field" style="flex-direction:row;align-items:center;gap:6px">Opening<input class="inp" type="date" id="sv-open" data-p="' + page + '" max="' + month.slice(0, 8) + new Date(Date.now() + 4 * 36e5).toISOString().slice(8, 10) + '" value="' + esc(v.opening || month) + '"></label>' : '');
  }
  function viewNote(d) {
    var st = S.settings || {}, hh = function (h) { return ('0' + (h === undefined ? 0 : h)).slice(-2) + ':00'; }, hrs = hh(st.drrFrom === undefined ? 6 : st.drrFrom) + '–' + hh(st.drrTo === undefined ? 24 : st.drrTo), span = (st.drrTo === undefined ? 24 : st.drrTo) - (st.drrFrom === undefined ? 6 : st.drrFrom);
    return d && d.view === 'basis' ? 'Basis view: closing stock ' + (d.openFrom ? 'of ' + esc(fmtD(d.openFrom)) : '(none before the opening – starts at 0)') + ' + accepted GRN + transfers in − transfers out − wastage since then − DRR used hourly (' + hrs + '). Later stock takes do not reset it; compare it with the Daily view to see the gap.'
      : 'Daily view: last stock update (stock take or closing upload) + accepted GRN + transfers in − transfers out − wastage after it − DRR used hourly since then (DRR ÷ ' + span + ' per hour, ' + hrs + '). Negative = shortfall. The ordering plan uses the stock position without the DRR deduction.';
  }
  function vDash() {
    loading('dashboard');
    var sv = stockView();
    api('dashboard', { view: sv.view, opening: sv.view === 'basis' ? sv.opening : '' }).then(function (d) {
      S.nav = null; navFrom(d);
      var k = d.kpi, full = d.view === 'full', f = S.profile.fields;
      var aed = function (v) { return v === null || v === undefined ? '' : 'AED ' + n0(v); };
      var vv = function (label, vol, val) { return '<div class="kpi vv"><span>' + label + '</span><div class="vvr"><i>Vol</i><b>' + n0(vol) + '</b></div>' + (val === null || val === undefined ? '' : '<div class="vvr"><i>Value</i><b>' + n0(val) + '</b></div>') + '</div>'; };
      var tile = function (label, big, unit, sub, cls) { return '<div class="kpi ' + (cls || '') + '"><span>' + label + '</span><b>' + big + (unit ? ' <em>' + unit + '</em>' : '') + '</b><small>' + (sub || '&nbsp;') + '</small></div>'; };
      var dohSt = function (doh, par) { return doh === null || doh === undefined ? 'c-gry' : par && doh <= par * 0.6 ? 'c-red' : par && doh < par ? 'c-amb' : 'c-grn'; };
      var hubN = S.settings.hub, hubRow = d.locations.filter(function (l) { return l.name === hubN; })[0], sepK = k.sep;
      var hubShare = hubRow && k.value ? hubRow.value / k.value : null, trig = ((S.settings || {}).tr || {}).shortTrigger || 1.5;
      var kt = function (label, big, unit, sub, bar) { return '<div class="kpi"><span>' + label + '</span><div class="kx"><b>' + big + '</b>' + (unit ? '<em>' + unit + '</em>' : '') + '</div><div class="ksub">' + (sub || '&nbsp;') + '</div>' + (bar !== undefined && bar !== null ? '<div class="kbar"><div style="width:' + Math.round(Math.min(1, bar) * 100) + '%"></div></div>' : '') + '</div>'; };
      var tiles = [
        kt(full ? 'Stock on hand · UAE' : 'Stock on hand', n0(k.soh), 'stems', full ? (sepK ? esc(sepK.names.join(', ')) + ' <b>' + n0(sepK.soh) + '</b> separate · all ' + n0(d.all.soh) : d.locations.length + ' locations') : esc(d.scope.join(', '))),
        kt(full ? 'Cover · UAE' : 'Cover', k.doh === null ? '–' : n2(k.doh), 'days', (k.drr !== null ? 'DRR <b>' + n0(k.drr) + '</b>/day' : '') + (sepK && sepK.doh !== null ? ' · ' + esc(sepK.names[0]) + ' ' + n2(sepK.doh) + ' d' : '')),
        k.value === null ? '' : kt(full ? 'Stock value · UAE' : 'Stock value', 'AED ' + n0(k.value), '', hubShare !== null && full ? esc(hubN) + ' <b>' + Math.round(hubShare * 100) + '%</b>' + (sepK && sepK.value !== null ? ' · ' + esc(sepK.names[0]) + ' AED ' + n0(sepK.value) + ' separate' : '') : (k.drrValue ? 'DRR value AED ' + n0(k.drrValue) + '/day' : ''), full ? hubShare : null),
        k.order === null ? '' : kt('SKUs to order', n0(k.order), 'of ' + n0(k.skus), 'UAE ' + n0(k.qty) + ' stems' + (k.auhQty ? ' · AUH local ' + n0(k.auhQty) + ' (' + k.auhSkus + ' SKUs)' : '') + ' · ' + k.prio + ' priority'),
        kt('Lines below PAR', n0(k.below), '', 'SKU × location')
      ].join('');
      var maxCov = Math.max(3, Math.max.apply(null, d.locations.map(function (l) { return Math.max(l.doh || 0, l.par || 0); }).concat([0])) * 1.05);
      var covBar = function (l) {
        if (l.doh === null) return '<span class="t-mut">No DRR</span>';
        var cls = l.par && l.doh <= l.par * 0.6 ? 'red' : l.par && l.doh < l.par ? 'amb' : '';
        return '<div class="cov" title="DOH ' + n2(l.doh) + ' vs PAR ' + n2(l.par) + '"><div class="' + cls + '" style="width:' + Math.min(100, l.doh / maxCov * 100) + '%"></div>' + (l.par ? '<i style="left:' + Math.min(100, l.par / maxCov * 100) + '%"></i>' : '') + '</div>';
      };
      var locTable = '<section class="card"><div class="hd"><h2>Cover vs PAR by location</h2>' + (can('SOH & DOH Report') ? '<a href="#soh">SKU detail →</a>' : '') + '</div><div class="tw"><table class="t"><thead><tr><th>Location</th><th class="r">SOH (stems)</th>' +
        (f.Value ? '<th class="r">Value AED</th>' : '') + (f.DRR ? '<th class="r">DRR</th>' : '') + '<th style="min-width:160px">Cover vs PAR <span class="t-mut" style="font-weight:400">(marker)</span></th><th class="r">DOH</th><th class="r">PAR</th><th class="r">Below PAR</th><th>Stock as of</th></tr></thead><tbody>' +
        (function () {
          var U = d.uae, uaeLocs = d.locations.filter(function (l) { return !l.separate; }), sepLocs = d.locations.filter(function (l) { return l.separate; });
          var line = function (l, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + (l.uae ? '<b>UAE · combined</b><br><small class="t-mut">' + uaeLocs.length + ' locations' + (sepLocs.length ? ', excl. ' + esc(sepLocs.map(function (x) { return x.name; }).join(', ')) : '') + '</small>' : '<b style="font-weight:500">' + esc(l.name) + '</b>' + (l.name === hubN ? ' <span class="chip c-gry" title="Vendor GRN for UAE is received here; stores are supplied from here">GRN</span>' : '') + (l.separate ? ' <span class="chip c-blu">Separate</span>' : '')) + '</td>' +
            '<td class="r">' + n0(l.soh) + '</td>' + (f.Value ? '<td class="r">' + n0(l.value) + '</td>' : '') + (f.DRR ? '<td class="r">' + n0(l.drr) + '</td>' : '') +
            '<td>' + covBar(l) + '</td><td class="r"><span class="chip ' + dohSt(l.doh, l.par) + '">' + (l.doh === null ? '–' : n2(l.doh)) + '</span></td><td class="r t-mut">' + (l.par ? n1(l.par) : '–') + '</td><td class="r">' + l.below + '</td><td class="t-mut">' + (l.uae ? '' : esc(ddmm(l.lastCount))) + '</td></tr>'; };
          return (U ? line(U, 'uae') : '') + uaeLocs.map(function (l) { return line(l); }).join('') + (sepLocs.length ? '<tr class="grp"><td colspan="9">Separate</td></tr>' + sepLocs.map(function (l) { return line(l); }).join('') : '');
        })() +
        (d.uae ? '<tr class="sum"><td>All locations</td><td class="r">' + n0(d.all.soh) + '</td>' + (f.Value ? '<td class="r">' + n0(d.all.value) + '</td>' : '') + (f.DRR ? '<td class="r">' + n0(d.all.drr) + '</td>' : '') + '<td></td><td class="r">' + (d.all.doh === null ? '–' : n2(d.all.doh)) + '</td><td></td><td class="r">' + n0(d.all.below) + '</td><td></td></tr>' : '') +
        (d.uae ? '' : d.locations.map(function (l) { return '<tr><td><b style="font-weight:500">' + esc(l.name) + '</b>' + (l.name === hubN ? ' <span class="chip c-gry">GRN</span>' : '') + '</td><td class="r">' + n0(l.soh) + '</td>' + (f.Value ? '<td class="r">' + n0(l.value) + '</td>' : '') + (f.DRR ? '<td class="r">' + n0(l.drr) + '</td>' : '') +
          '<td>' + covBar(l) + '</td><td class="r"><span class="chip ' + dohSt(l.doh, l.par) + '">' + (l.doh === null ? '–' : n2(l.doh)) + '</span></td><td class="r t-mut">' + (l.par ? n1(l.par) : '–') + '</td><td class="r">' + l.below + '</td><td class="t-mut">' + esc(ddmm(l.lastCount)) + '</td></tr>'; }).join('')) +
        (!d.uae && d.locations.length > 1 ? '<tr class="sum"><td>Total</td><td class="r">' + n0(k.soh) + '</td>' + (f.Value ? '<td class="r">' + n0(k.value) + '</td>' : '') + (f.DRR ? '<td class="r">' + n0(k.drr) + '</td>' : '') + '<td></td><td class="r">' + (k.doh === null ? '–' : n2(k.doh)) + '</td><td></td><td class="r">' + n0(k.below) + '</td><td></td></tr>' : '') +
        '</tbody></table></div></section>';
      var dec = [];
      if (k.order) dec.push(['amb', '<b>' + n0(k.order) + ' SKUs to order</b> for ' + esc(d.day), n0(k.qty) + ' stems · ' + k.prio + ' priority delivery', can('Ordering Plan') ? '#plan' : '', 'Review plan']);
      if (full && hubRow && hubRow.doh !== null) dec.push(hubRow.doh < trig ? ['red', '<b>Hub in shortage mode</b> · cover ' + n2(hubRow.doh) + ' d', 'Below ' + trig + ' d: stores below the refill trigger only', can('Transfers') ? '#transfers' : '', 'Transfer plan'] : ['', '<b>Hub cover ' + n2(hubRow.doh) + ' d</b> · normal transfers', 'Shortage mode starts below ' + trig + ' d', can('Transfers') ? '#transfers' : '', 'Transfer plan']);
      var lowLocs = d.locations.filter(function (l) { return l.name !== hubN && l.doh !== null && l.par && l.doh < l.par; });
      if (lowLocs.length) dec.push([lowLocs.some(function (l) { return l.doh <= l.par * 0.6; }) ? 'red' : 'amb', '<b>' + lowLocs.length + ' location' + (lowLocs.length > 1 ? 's' : '') + ' below PAR</b>', esc(lowLocs.slice(0, 4).map(function (l) { return l.name + ' ' + n1(l.doh) + ' d'; }).join(' · ')), can('SOH & DOH Report') ? '#soh' : '', 'Detail']);
      var notC = (d.counting || []).filter(function (x) { return x.status !== 'Completed'; });
      if ((d.counting || []).length) dec.push(notC.length ? ['red', '<b>' + notC.length + ' location' + (notC.length > 1 ? 's' : '') + ' not counted today</b>', esc(notC.slice(0, 5).map(function (x) { return x.loc + (x.status === 'In progress' ? ' (in progress)' : ''); }).join(' · ')), can('Stock Take', 2) ? '#count' : '', 'Stock take'] : ['', '<b>All locations counted today</b>', '', '', '']);
      if (d.low && d.low[0]) dec.push(['red', '<b>Lowest cover:</b> ' + esc(d.low[0].name), (d.low[0].loc === 'UAE' ? 'UAE ' : esc(d.low[0].loc) + ' ') + n1(d.low[0].doh) + ' d vs PAR ' + n1(d.low[0].par), can('SOH & DOH Report') ? '#soh' : '', 'Detail']);
      var decCard = '<section class="card"><div class="hd"><h2>Decisions today</h2><span class="t-mut" style="font-size:12px">' + esc(d.day) + '</span></div><div class="dec">' +
        (dec.length ? dec.map(function (x) { var inner = '<span class="dt ' + x[0] + '"></span><span style="min-width:0"><span>' + x[1] + '</span>' + (x[2] ? '<small>' + x[2] + '</small>' : '') + '</span>' + (x[3] ? '<span class="go">' + x[4] + ' →</span>' : '');
          return x[3] ? '<a href="' + x[3] + '">' + inner + '</a>' : '<div class="it">' + inner + '</div>'; }).join('') : '<div class="empty">Nothing needs attention.</div>') + '</div></section>';
      var list = function (title, rows, note) {
        return '<section class="card"><div class="hd"><h2>' + title + '</h2><span class="t-mut" style="font-size:12px">' + note + '</span></div><div class="tw"><table class="t"><thead><tr><th>SKU</th>' + (d.listLevel === 'location' && d.scope.length > 1 ? '<th>Location</th>' : '') +
          '<th class="r">SOH</th>' + (f.DRR ? '<th class="r">DRR</th>' : '') + '<th class="r">DOH</th><th class="r">PAR</th>' + (f.Value ? '<th class="r">Value AED</th>' : '') + '</tr></thead><tbody>' +
          (rows.length ? rows.map(function (r) { return '<tr><td>' + nm(r.name) + '</td>' + (d.listLevel === 'location' && d.scope.length > 1 ? '<td>' + esc(r.loc) + '</td>' : '') + '<td class="r">' + n0(r.soh) + '</td>' + (f.DRR ? '<td class="r">' + n1(r.drr) + '</td>' : '') +
            '<td class="r"><span class="chip ' + dohSt(r.doh, r.par) + '">' + n1(r.doh) + '</span></td><td class="r">' + n1(r.par) + '</td>' + (f.Value ? '<td class="r">' + n0(r.value) + '</td>' : '') + '</tr>'; }).join('') : '<tr><td colspan="7" class="empty">No SKUs with DRR.</td></tr>') +
          '</tbody></table></div></section>';
      };
      var cst = { 'Completed': 'c-grn', 'In progress': 'c-amb', 'Not started': 'c-gry' };
      var countTable = (d.counting || []).length ? '<section class="card"><div class="hd"><h2>Counting progress · today</h2>' + (can('Stock Take', 2) ? '<a href="#count">Stock take</a>' : '') + '</div><div class="tw"><table class="t"><thead><tr><th>Location</th><th>Status</th><th class="r">SKUs counted</th><th>Started</th><th>Completed</th><th class="r">Duration</th><th>Type</th><th>By</th></tr></thead><tbody>' +
        d.counting.map(function (c) { return '<tr><td><b style="font-weight:500">' + esc(c.loc) + '</b></td><td><span class="chip ' + (cst[c.status] || 'c-gry') + '">' + esc(c.status) + '</span></td>' +
          '<td class="r">' + (c.total ? n0(c.counted) + ' / ' + n0(c.total) : '–') + '</td><td>' + esc(c.started ? ddmm(c.started).split(', ')[1] : '–') + '</td><td>' + esc(c.completed ? ddmm(c.completed).split(', ')[1] : '–') + '</td>' +
          '<td class="r">' + (c.minutes === null ? '–' : n0(c.minutes) + ' min') + '</td><td>' + esc(c.type || '–') + '</td><td class="t-mut">' + esc(c.by || '–') + '</td></tr>'; }).join('') + '</tbody></table></div></section>' : '';
      var stale = d.histLatest ? d.locations.filter(function (l) { return !l.lastCount || l.lastCount.slice(0, 10) < d.histLatest; }) : [];
      var staleBox = stale.length ? '<div class="status-box warn" style="display:flex;gap:12px;align-items:center;justify-content:space-between;margin-bottom:12px"><span>Current stock of <b>' + stale.length + ' location' + (stale.length > 1 ? 's' : '') + '</b> (' + esc(stale.slice(0, 5).map(function (l) { return l.name; }).join(', ')) + (stale.length > 5 ? '…' : '') + ') is older than the latest closing in the app (<b>' + esc(fmtD(d.histLatest)) + '</b>).</span>' +
        (can('Control', 2) ? '<button class="btn pri sm" data-act="live-hist">Set current stock from ' + esc(fmtD(d.histLatest)) + ' closing</button>' : '') + '</div>' : '';
      var body = staleBox + '<div class="kpis kdash">' + tiles + '</div><div class="grid-dash">' + locTable + decCard + '</div>' + countTable +
        '<div class="grid2 dl">' + list('Lowest DOH · ' + (d.listLevel === 'uae' ? 'UAE combined' : 'location level'), d.low, 'stock-out risk first · Top 30 & 30 to 50') + list('Highest DOH · ' + (d.listLevel === 'uae' ? 'UAE combined' : 'location level'), d.high, 'overstock first · Top 30 & 30 to 50') + '</div>' +
        '<p class="note calc">' + (full ? 'UAE · combined = all locations except ' + esc((d.separate || []).join(', ') || '–') + ' (separate city). UAE DOH = UAE SOH ÷ UAE DRR; UAE PAR = Σ location PAR stock ÷ UAE DRR. Vendor GRN for UAE is received at ' + esc(S.settings.hub) + '.' : 'Store view: ' + esc(d.scope.join(', ')) + ' only.') +
        ' Location DOH colour compares with the weighted PAR of that location (≤ 60% red, below PAR amber). Lowest / highest lists cover Top 30 and 30 to 50 priority SKUs with an uploaded DRR' + (d.listLevel === 'uae' ? ', on combined SOH and DRR of all locations.' : ', on each location\'s own SOH and DRR.') + '</p>';
      shell('dashboard', viewBar('dashboard') + '<button class="btn" data-act="reload">Refresh</button>', body + '<p class="note calc">' + viewNote({ view: d.stockView, openFrom: d.openFrom }) + '</p>');
    }).catch(function (e) { fail('dashboard', e); });
  }

  // ------------------------------------------------------------ Ordering plan
  function vPlan() {
    S.ui.plan = S.ui.plan || { date: tomorrow(), f: 'all', dept: '', prio: '', q: '' };
    loading('plan');
    api('orderPlan', { deliveryDate: S.ui.plan.date }).then(function (d) { S.data.plan = d; drawPlan(); }).catch(function (e) { fail('plan', e); });
  }
  function planRows() {
    var u = S.ui.plan, d = S.data.plan;
    return d.items.filter(function (i) {
      if (u.f === 'order' && i.status !== 'Order') return false;
      if (u.f === 'hold' && i.status !== 'Hold') return false;
      if (u.f === 'prio' && i.delivery !== 'Priority delivery') return false;
      if (u.dept && i.dept !== u.dept) return false;
      if (u.prio && i.prio !== u.prio) return false;
      if (u.q && i.name.toLowerCase().indexOf(u.q.toLowerCase()) < 0) return false;
      return true;
    });
  }
  function finalOf(i) { return S.finals[i.code] !== undefined ? S.finals[i.code] : (i.status === 'Order' ? Math.round(i.orderQty * 10) / 10 : 0); }
  function auhOf(i) { S.finalsAuh = S.finalsAuh || {}; return S.finalsAuh[i.code] !== undefined ? S.finalsAuh[i.code] : Math.round((i.auhOrder || 0) * 10) / 10; }
  function planTiles() {
    var d = S.data.plan, soh = 0, sohV = 0, req = 0, reqV = 0, nItems = 0, nStd = 0, nPrio = 0, nNorm = 0, hasCost = false, auhQ = 0, auhN = 0;
    d.items.forEach(function (i) {
      var c = i.cost === undefined || i.cost === null ? null : Number(i.cost); if (c !== null) hasCost = true;
      soh += i.citySoh || 0; sohV += (i.citySoh || 0) * (c || 0);
      var q = Number(finalOf(i)) || 0, qa = Number(auhOf(i)) || 0; auhQ += qa; if (qa > 0) auhN++;
      if (q > 0) { nItems++; req += q; reqV += q * (c || 0); if (i.delivery === 'Priority delivery') nPrio++; else nNorm++; }
      if (i.standing > 0) nStd++;
    });
    var row = function (k, v) { return '<div class="vvr"><i>' + k + '</i><b>' + v + '</b></div>'; };
    var t = function (label, rows, sub) { return '<div class="kpi vv"><span>' + label + '</span>' + rows.join('') + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; };
    return '<div class="kpis kplan">' +
      t('Current SOH · UAE combined', [row('Vol', n0(soh)), row('Value', hasCost ? n0(sohV) : '–')]) +
      t('UAE order · final qty', [row('Vol', n0(req)), row('Value', hasCost ? n0(reqV) : '–')], 'incl. Abu Dhabi Transfer items') +
      t('AUH local purchase', [row('Vol', n0(auhQ)), row('SKUs', n0(auhN))], 'delivered at Abu Dhabi') +
      t('Items in order', [row('SKUs', n0(nItems) + ' / ' + d.items.length)], (d.items.length - nItems) + ' on hold or zero') +
      t('Delivery mix · ' + esc(d.day), [row('Standing', n0(nStd)), row('Priority', n0(nPrio)), row('Normal', n0(nNorm))]) + '</div>';
  }
  function drawPlan() {
    var d = S.data.plan, u = S.ui.plan, f = S.profile.fields, appr = can('Ordering Plan', 3);
    var rows = planRows();
    var tot = 0, nO = 0, nP = 0, nH = 0;
    d.items.forEach(function (i) { tot += Number(finalOf(i)) || 0; if (i.status === 'Order') nO++; else nH++; if (i.delivery === 'Priority delivery') nP++; });
    var depts = Array.from(new Set(d.items.map(function (i) { return i.dept; }))).filter(Boolean).sort();
    var tools = '<label class="field" style="flex-direction:row;align-items:center;gap:6px">Delivery<input class="inp" type="date" id="plan-date" value="' + esc(u.date) + '"></label>' +
      (appr ? '<label class="btn" title="Excel with Item No.2 and UAE (or Final Qty) columns">Upload qty<input type="file" accept=".xlsx,.xls,.csv" data-act="plan-upload" hidden></label>' : '') +
      (f.export ? '<button class="btn" data-act="plan-val">Export validation</button><button class="btn" data-act="plan-csv">Export order</button>' : '') + (appr ? '<button class="btn pri" data-act="plan-approve">Approve plan</button>' : '');
    var body = planTiles() +
      '<div class="bar"><div class="pills">' + [['all', 'All'], ['order', 'Order'], ['prio', 'Priority'], ['hold', 'Hold']].map(function (p) { return '<button class="pill ' + (u.f === p[0] ? 'on' : '') + '" data-act="plan-f" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<select class="inp" data-act="plan-prio" aria-label="Priority"><option value="">All priorities</option>' + ['Top 30', '30 to 50', '51 to 100', 'Above 100'].map(function (x) { return '<option ' + (u.prio === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
      '<input class="inp" type="search" placeholder="Search flower" data-act="plan-q" value="' + esc(u.q) + '" aria-label="Search">' +
      '<span class="t-mut" style="font-size:12px">Standing orders for ' + esc(d.day) + ' shown as notice only</span></div>' +
      '<section class="card"><div class="tw"><table class="t"><thead><tr><th>SKU</th><th>Priority</th>' + (f.DRR ? '<th class="r">DRR</th>' : '') + '<th class="r">UAE SOH</th><th class="r">UAE DOH</th><th class="r">UAE PAR</th>' + (f.DRR ? '<th class="r">PAR stock</th>' : '') +
      '<th class="r">Standing notice</th><th class="r" title="UAE requirement + Abu Dhabi requirement of Transfer items">UAE order</th><th>Final qty</th><th class="r">AUH need</th><th>AUH supply</th><th title="Local Purchase items: ordered for Abu Dhabi, delivered at the store">AUH local qty</th><th>Status</th><th>Delivery</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (i) {
        var nt = i.notice === null ? '–' : (i.delivery === 'Priority delivery' ? '<span class="t-red" title="DRR × ' + d.settings.mult + '">' + n1(i.notice) + ' ⚑</span>' : '<span style="color:var(--blu)">' + n0(i.notice) + '</span>');
        return '<tr><td>' + nm(i.name) + '</td><td>' + esc(i.prio) + '</td>' +
          (f.DRR ? '<td class="r">' + n1(i.cityDrr) + '</td>' : '') + '<td class="r">' + n0(i.citySoh) + '</td><td class="r"><span class="chip ' + dohTxt(i.cityDoh, i.cityParDays || i.par)[1] + '">' + n2(i.cityDoh) + '</span></td><td class="r">' + n1(i.cityParDays || i.par) + '</td>' +
          (f.DRR ? '<td class="r">' + n1(i.parStock) + '</td>' : '') + '<td class="r">' + nt + '</td><td class="r"><b>' + n1(i.orderQty) + '</b></td>' +
          '<td>' + (appr ? '<input class="inp num" style="width:96px;height:28px" type="number" min="0" step="0.1" data-act="final" data-code="' + esc(i.code) + '" value="' + finalOf(i) + '" aria-label="Final qty ' + esc(i.name) + '">' : n1(finalOf(i))) + '</td>' +
          '<td class="r">' + (i.auhNeed ? n1(i.auhNeed) : '<span class="zero">–</span>') + '</td><td><span class="chip ' + (i.auhSupply === 'Local Purchase' ? 'c-blu' : 'c-gry') + '">' + (i.auhSupply === 'Local Purchase' ? 'Local' : 'Transfer') + '</span></td>' +
          '<td>' + (i.auhSupply !== 'Local Purchase' ? '<span class="zero">in UAE order</span>' : appr ? '<input class="inp num" style="width:86px;height:28px" type="number" min="0" step="0.1" data-act="final-auh" data-code="' + esc(i.code) + '" value="' + auhOf(i) + '" aria-label="AUH local qty ' + esc(i.name) + '">' : n1(auhOf(i))) + '</td>' +
          '<td><span class="chip ' + (i.status === 'Order' ? 'c-grn' : 'c-gry') + '">' + i.status + '</span></td><td><span class="chip ' + (i.delivery === 'Priority delivery' ? 'c-red' : 'c-gry') + '">' + (i.delivery === 'Priority delivery' ? 'Priority' : 'Normal') + '</span></td>' +
          '<td><button class="btn sm" data-act="plan-loc" data-code="' + esc(i.code) + '">Detail</button></td></tr>';
      }).join('') : '<tr><td colspan="16" class="empty">No SKUs match the filters.</td></tr>') + '</tbody></table></div></section>' +
      '<p class="note calc">Per location: requirement = PAR stock − SOH when DOH &lt; PAR flag (PAR stock = DRR × PAR flag of that location; Sharjah and other location flags in Control). <b>UAE order</b> = Σ requirement of the UAE locations (' + esc(d.locations.filter(function (l) { return (d.settings.separate || []).indexOf(l) < 0; }).join(', ')) + ') + Abu Dhabi requirement of <b>Transfer</b> items; delivered to ' + esc(d.settings.hub) + '. <b>Local Purchase</b> items: the Abu Dhabi requirement is ordered separately and delivered at the store. Hold when UAE DOH &gt; PAR flag and ' + esc(d.settings.hub) + ' SOH ≠ 0, or nothing to order. Priority delivery when ' + esc(d.settings.hub) + ' DOH ≤ ' + Math.round(d.settings.trigger * 100) + '% of PAR. Approved plans are saved as UAE lines (Region DXB) and AUH local lines (Region AUH).</p>';
    shell('plan', tools, body);
  }
  function planLocModal(code) {
    var i = S.data.plan.items.filter(function (x) { return x.code === code; })[0]; if (!i) return;
    var f = S.profile.fields;
    modal(esc(i.name), '<div class="kpis">' + [['UAE SOH', n0(i.citySoh)], ['UAE DOH', n2(i.cityDoh)], ['UAE PAR', n1(i.cityParDays)], ['UAE order', n1(i.orderQty)], ['AUH · ' + (i.auhSupply === 'Local Purchase' ? 'local' : 'transfer'), n1(i.auhNeed)]].map(function (x) { return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
      '<div class="tw"><table class="t"><thead><tr><th>Location</th>' + (f.DRR ? '<th class="r">DRR</th>' : '') + '<th class="r">SOH</th><th class="r">DOH</th>' + (f.DRR ? '<th class="r">PAR stock</th>' : '') + '<th class="r">Need</th></tr></thead><tbody>' +
      i.loc.map(function (x) { return '<tr><td>' + esc(x.l) + (x.sep ? ' <span class="chip c-blu">Separate</span>' : '') + (x.par !== i.par ? ' <small class="t-mut">PAR ' + n1(x.par) + '</small>' : '') + '</td>' + (f.DRR ? '<td class="r">' + n1(x.drr) + '</td>' : '') + '<td class="r">' + n0(x.soh) + '</td><td class="r cell ' + dohCls(x.doh, x.par || i.par) + '">' + n2(x.doh) + '</td>' + (f.DRR ? '<td class="r">' + n1(x.parStock) + '</td>' : '') + '<td class="r"><b>' + n1(x.need) + '</b></td></tr>'; }).join('') +
      '</tbody></table></div><p class="note">' + (i.standing ? 'Standing order on file for ' + esc(S.data.plan.day) + ': ' + n0(i.standing) + ' stems (notice only). ' : 'No standing order for ' + esc(S.data.plan.day) + '. ') + (i.delivery === 'Priority delivery' ? 'Priority delivery – notice qty = DRR × ' + S.data.plan.settings.mult + ' = ' + n1(i.notice) + '.' : '') + '</p>');
  }
  function planCsv() {
    var d = S.data.plan, dt = S.ui.plan.date;
    var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], p = dt.split('-');
    var day = new Date(dt + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
    var date = p[2] + '-' + M[Number(p[1]) - 1] + '-' + p[0].slice(2);
    var rows = d.items.filter(function (i) { return (Number(finalOf(i)) || 0) > 0; }).map(function (i) {
      return [day, date, i.code, i.name, i.prio, Math.round(Number(finalOf(i))), i.delivery === 'Priority delivery' ? 'Priority Delivery' : 'Normal Delivery', 'DXB'];
    }).concat(d.items.filter(function (i) { return (Number(auhOf(i)) || 0) > 0; }).map(function (i) {
      return [day, date, i.code, i.name, i.prio, Math.round(Number(auhOf(i))), 'Normal Delivery', 'AUH'];
    }));
    var head = ['Day', 'Date', 'Item No.2', 'BOM Item Description', 'Priority', 'UAE', 'Type', 'Location'];
    var name = 'Order_Plan_' + dt;
    withXlsx().then(function (X) {
      var ws = X.utils.aoa_to_sheet([head].concat(rows));
      ws['!cols'] = [{ wch: 6 }, { wch: 11 }, { wch: 22 }, { wch: 44 }, { wch: 11 }, { wch: 8 }, { wch: 18 }, { wch: 9 }];
      var wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Order Plan');
      if (isNative()) return nativeSave(name + '.xlsx', X.write(wb, { type: 'base64', bookType: 'xlsx' }));
      X.writeFile(wb, name + '.xlsx');
    }).catch(function () { csv(name + '.csv', head, rows); });
  }
  function planValidation() {
    var d = S.data.plan, hub = d.settings.hub, dt = S.ui.plan.date;
    var head = ['Item No.2', 'BOM Item Description', 'Priority', 'SOH UAE', 'DOH UAE', 'PAR UAE (days)', 'PAR Qty UAE', 'UAE order (final)', 'SOH ' + hub, 'DOH ' + hub, 'SOH AUH', 'AUH need', 'AUH supply', 'AUH local (final)'];
    var r2 = function (v) { return v === null || v === undefined || isNaN(v) ? '' : Math.round(v * 100) / 100; };
    var rows = d.items.map(function (i) {
      var h = i.loc.filter(function (x) { return x.l === hub; })[0] || {};
      return [i.code, i.name, i.prio, i.citySoh, r2(i.cityDoh), r2(i.cityParDays), r2(i.parStock), Math.round(Number(finalOf(i)) || 0), h.soh === undefined ? '' : h.soh, r2(h.doh), i.auhSoh, r2(i.auhNeed), i.auhSupply, Math.round(Number(auhOf(i)) || 0)];
    });
    var name = 'Order_Plan_Validation_' + dt;
    withXlsx().then(function (X) {
      var ws = X.utils.aoa_to_sheet([head].concat(rows));
      ws['!cols'] = [{ wch: 22 }, { wch: 44 }, { wch: 11 }, { wch: 10 }, { wch: 9 }, { wch: 9 }, { wch: 12 }, { wch: 16 }, { wch: 14 }, { wch: 14 }];
      var wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Validation');
      if (isNative()) return nativeSave(name + '.xlsx', X.write(wb, { type: 'base64', bookType: 'xlsx' }));
      X.writeFile(wb, name + '.xlsx');
    }).catch(function () { csv(name + '.csv', head, rows); });
  }
  /** Rows of the workbook's data sheet: the sheet with the most item codes (a summary or pivot sheet first in the file is skipped). */
  function bestSheet(X, buf) {
    var wb = X.read(buf, { type: 'array' }), pick = null, best = -1;
    wb.SheetNames.forEach(function (n) {
      var r = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }), hits = 0;
      r.slice(0, 300).forEach(function (row) { if (row.some(function (v) { return /^(RMT|XXX)\w{6,}$/i.test(String(v).trim()); })) hits++; });
      if (hits > best) { best = hits; pick = r; }
    });
    return pick || [];
  }
  /** Bulk change of final qty: Excel/CSV with Item No.2 (or Item No) and UAE (or Final Qty). Only listed items change. */
  function planUpload(file) {
    var d = S.data.plan, byCode = {};
    d.items.forEach(function (i) { byCode[String(i.code).trim().toUpperCase()] = i; });
    withXlsx().then(function (X) { return file.arrayBuffer().then(function (buf) {
        return bestSheet(X, buf);
      }); })
      .then(function (rows) {
        var norm = function (v) { return String(v).trim().toLowerCase().replace(/\s+/g, ' '); };
        var hr = -1, ci = -1, qi = -1;
        for (var r = 0; r < Math.min(rows.length, 10) && hr < 0; r++) {
          var h = rows[r].map(norm);
          var c = h.indexOf('item no.2'); if (c < 0) c = h.indexOf('item no'); if (c < 0) c = h.indexOf('rmt code');
          var q = h.indexOf('uae'); if (q < 0) q = h.indexOf('final qty'); if (q < 0) q = h.indexOf('qty');
          if (c >= 0 && q >= 0) { hr = r; ci = c; qi = q; }
        }
        if (hr < 0) throw new Error('Header not found. The file needs an "Item No.2" column and a "UAE" (or "Final Qty") column.');
        var ok = 0, unknown = [], bad = 0, seen = {}, next = {};
        rows.slice(hr + 1).forEach(function (r) {
          var code = String(r[ci] || '').trim().toUpperCase(); if (!code) return;
          var v = r[qi] === '' ? null : Number(r[qi]);
          if (!byCode[code]) { unknown.push(code); return; }
          if (v === null || isNaN(v) || v < 0) { bad++; return; }
          next[byCode[code].code] = v; if (!seen[code]) { ok++; seen[code] = 1; }
        });
        var tot = 0; Object.keys(next).forEach(function (k) { tot += next[k]; });
        modal('Upload final qty · ' + esc(file.name), '<div class="status-box ' + (unknown.length || bad ? 'warn' : 'info') + '">Matched <b>' + ok + '</b> SKUs · total <b>' + n0(tot) + '</b> stems' +
          (unknown.length ? '<br>Unknown codes (' + unknown.length + '): ' + esc(unknown.slice(0, 8).join(', ')) + (unknown.length > 8 ? '…' : '') : '') + (bad ? '<br>Rows with a blank or invalid qty skipped: ' + bad : '') + '</div>' +
          '<p class="note">Only the SKUs in the file get the uploaded qty; all other SKUs keep their current final qty. A qty above 0 on a Hold SKU puts it in the order. Nothing is saved until you approve the plan.</p>',
          '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="do-plan-up"' + (ok ? '' : ' disabled') + '>Apply to plan</button>');
        document.getElementById('do-plan-up').onclick = function () { Object.keys(next).forEach(function (k) { S.finals[k] = next[k]; }); closeModal(); drawPlan(); toast(ok + ' final quantities updated from ' + file.name, 'ok'); };
      }).catch(function (e) { toast(e.message, 'err'); });
  }
  function planApprove() {
    var d = S.data.plan, lines = 0, tot = 0, finals = {}, fa = {}, al = 0, at = 0; S.finalsAuh = S.finalsAuh || {};
    d.items.forEach(function (i) { var q = Number(finalOf(i)) || 0; if (S.finals[i.code] !== undefined) finals[i.code] = q; if (q > 0) { lines++; tot += q; }
      var a = Number(auhOf(i)) || 0; if (S.finalsAuh[i.code] !== undefined) fa[i.code] = a; if (a > 0) { al++; at += a; } });
    modal('Approve ordering plan', '<p>Delivery <b>' + esc(S.ui.plan.date) + '</b> (' + esc(d.day) + '):</p><p>UAE order (delivered to ' + esc(d.settings.hub) + '): <b>' + lines + '</b> lines, <b>' + n1(tot) + '</b> stems.<br>AUH local purchase (delivered at Abu Dhabi): <b>' + al + '</b> lines, <b>' + n1(at) + '</b> stems.</p><p class="note">Lines are written to the Order_Plan tab with RMT codes and Region DXB / AUH.</p>',
      '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="do-approve">Approve</button>');
    document.getElementById('do-approve').onclick = function () {
      this.disabled = true;
      api('approvePlan', { deliveryDate: S.ui.plan.date, finals: finals, finalsAuh: fa }).then(function (r) { closeModal(); toast('Plan ' + r.planId + ' approved · UAE ' + r.lines + ' lines' + (r.auhLines ? ' · AUH local ' + r.auhLines + ' lines' : ''), 'ok'); S.finals = {}; S.finalsAuh = {}; vPlan(); })
        .catch(function (e) { closeModal(); toast(e.message, 'err'); });
    };
  }

  // ------------------------------------------------------------ SOH & DOH report
  function vSoh() {
    S.ui.soh = S.ui.soh || { m: 'doh', q: '', prio: '', date: '' };
    loading('soh');
    var sv = stockView();
    api('sohReport', { date: S.ui.soh.date, view: sv.view, opening: sv.view === 'basis' ? sv.opening : '' }).then(function (d) { S.data.soh = d; drawSoh(); }).catch(function (e) {
      if (S.ui.soh.date && S.data.soh) { S.ui.soh.date = S.data.soh.live ? '' : S.data.soh.asOf; drawSoh(); toast(e.message, 'err'); } else fail('soh', e);
    });
  }
  function drawSoh() {
    var d = S.data.soh, u = S.ui.soh;
    var rows = d.items.filter(function (i) { return (!u.q || i.name.toLowerCase().indexOf(u.q.toLowerCase()) >= 0) && (!u.prio || i.prio === u.prio); });
    var ms = [['doh', 'DOH (days)'], ['soh', 'SOH (stems)']].concat(d.fields.DRR ? [['drr', 'DRR']] : []);
    var cellv = function (c, par, tot) { var raw = u.m === 'doh' ? c.doh : u.m === 'soh' ? c.soh : c.drr; var v = raw === null || raw === undefined ? '–' : !raw ? '0' : u.m === 'soh' ? n0(raw) : n1(raw); return '<td class="cell ' + (u.m === 'doh' ? dohCls(c.doh, par) : 'plain') + (c.counted === false && u.m !== 'drr' ? ' est' : '') + (tot ? ' tot' : '') + (!raw && u.m !== 'doh' ? ' is0' : '') + '">' + v + (c.inc && u.m !== 'drr' && !tot ? '<small class="inc" title="Incoming ' + n0(c.inc) + ' (' + (c.transit ? 'in transit' : 'requested') + ')">+' + n0(c.inc) + '</small>' : '') + '</td>'; };
    var body = '<div class="bar"><div class="seg">' + ms.map(function (m) { return '<button class="' + (u.m === m[0] ? 'on' : '') + '" data-act="soh-m" data-v="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>' +
      '<select class="inp" data-act="soh-prio" aria-label="Priority"><option value="">All priorities</option>' + ['Top 30', '30 to 50', '51 to 100', 'Above 100'].map(function (x) { return '<option ' + (u.prio === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
      '<input class="inp" type="search" placeholder="Search flower" data-act="soh-q" value="' + esc(u.q) + '" aria-label="Search">' +
      (u.m !== 'doh' ? '' : '<div class="legend"><span><i class="d-red"></i>≤ 60% of PAR</span><span><i class="d-amb"></i>Below PAR</span><span><i class="d-grn"></i>At / above PAR</span><span><i class="d-na"></i>No DRR</span></div>') + (d.live && u.m !== 'drr' ? '<div class="legend"><span><em class="est-k">12</em> estimated · not counted today</span></div>' : '') + '</div>' +
      '<section class="card"><div class="tw"><table class="t mx"><thead><tr><th>SKU</th><th>Priority</th><th class="r">PAR</th>' + (d.store ? '' : '<th class="r tot" title="' + (d.totLabel === 'UAE' ? 'UAE combined, excl. ' + esc((d.separate || []).join(', ')) : 'All your locations') + '">' + esc(d.totLabel || 'Total') + '</th>') + (d.live ? '<th class="r" title="Requested + in transit from the hub">Incoming</th>' : '') + d.locations.map(function (l) { return '<th class="r loc">' + esc(l) + '</th>'; }).join('') + (d.fields.Value ? '<th class="r">Value AED</th>' : '') + '</tr></thead><tbody>' +
      rows.map(function (i) { return '<tr><td><a href="#soh" class="nm-link" data-act="soh-hist" data-code="' + esc(i.code) + '" title="Day-by-day history">' + nm(i.name) + '</a></td><td>' + esc(i.prio) + '</td><td class="r">' + n1(i.par) + '</td>' +
        (d.store ? '' : cellv({ soh: i.totSoh, drr: i.totDrr, doh: i.totDoh }, i.uaePar || i.par, true)) + (d.live ? '<td class="r">' + (i.totInc ? '<b class="t-acc">' + n0(i.totInc) + '</b>' : '<span class="zero">–</span>') + '</td>' : '') + i.cells.map(function (c) { return cellv(c, i.par); }).join('') + (d.fields.Value ? '<td class="r">' + n2(i.value) + '</td>' : '') + '</tr>'; }).join('') +
      '</tbody></table></div></section><p class="note calc">' + (d.live ? 'Live stock: latest stock take per store, adjusted by transfers.' : 'Closing stock saved on ' + esc(fmtD(d.asOf)) + ' (nightly snapshot, about 23:45). PAR flags are today\'s settings.') + ' DOH = SOH ÷ DRR. Click a flower to see its day-by-day stock. CSV export includes RMT codes.</p>';
    var asOf = '<label class="field" style="flex-direction:row;align-items:center;gap:6px">Stock as of<input class="inp" type="date" id="soh-date" max="' + esc(d.today) + '" ' + (d.dates.length ? 'min="' + esc(d.dates[0]) + '"' : '') + ' value="' + esc(d.asOf) + '"></label>' + (d.live ? '' : '<button class="btn" data-act="soh-today">Back to today</button>');
    if (!d.live) body = '<div class="status-box info">Showing closing stock on <b>' + esc(fmtD(d.asOf)) + '</b>. ' + d.dates.length + ' days of history available' + (d.dates.length ? ' from ' + esc(fmtD(d.dates[0])) : '') + '.</div>' + body;
    if (d.live) body += '<p class="note calc">' + viewNote(d) + '</p>';
    shell('soh', (d.live ? viewBar('soh') : '') + asOf + (S.profile.fields.export ? '<button class="btn" data-act="soh-csv">Export CSV</button>' : ''), body);
  }
  function fmtD(iso) { var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; var p = String(iso).split('-'); return p.length === 3 ? p[2] + '-' + m[Number(p[1]) - 1] + '-' + p[0] : iso; }
  function sohHist(code, days) {
    S.ui.hist = { code: code, days: days || (S.ui.hist && S.ui.hist.days) || 14, m: S.ui.soh.m === 'doh' ? 'doh' : 'soh' };
    modal('Stock history', '<div class="loading"><div class="spin"></div>Loading…</div>');
    document.querySelector('#modal .modal').classList.add('wide');
    api('skuHistory', { code: code, days: S.ui.hist.days }).then(function (h) { S.data.hist = h; drawHist(); }).catch(function (e) { closeModal(); toast(e.message, 'err'); });
  }
  function drawHist() {
    var h = S.data.hist, u = S.ui.hist;
    var cv = function (c, tot) { var raw = u.m === 'doh' ? c.doh : c.soh; var v = raw === null || raw === undefined ? '–' : !raw ? '0' : u.m === 'doh' ? n1(raw) : n0(raw);
      return '<td class="cell ' + (u.m === 'doh' ? dohCls(c.doh, h.par) : 'plain') + (tot ? ' tot' : '') + (!raw && u.m !== 'doh' ? ' is0' : '') + '">' + v + '</td>'; };
    var body = '<div class="bar" style="padding:0;border:0;box-shadow:none"><div class="seg">' + [['soh', 'SOH (stems)'], ['doh', 'DOH (days)']].map(function (m) { return '<button class="' + (u.m === m[0] ? 'on' : '') + '" data-act="hist-m" data-v="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>' +
      '<div class="seg">' + [7, 14, 30].map(function (n) { return '<button class="' + (u.days === n ? 'on' : '') + '" data-act="hist-days" data-v="' + n + '">' + n + ' days</button>'; }).join('') + '</div><span class="t-mut" style="font-size:12px">PAR ' + n1(h.par) + ' days</span></div>' +
      '<div class="tw" style="margin-top:10px"><table class="t mx"><thead><tr><th>Date</th><th class="r tot">' + esc(h.totLabel || 'Total') + '</th>' + h.locations.map(function (l) { return '<th class="r loc">' + esc(l) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      h.rows.map(function (r) { return '<tr><td>' + esc(fmtD(r.date)) + (r.live ? ' <span class="chip c-blu">Now</span>' : '') + '</td>' + cv({ soh: r.totSoh, doh: r.totDoh }, true) + r.cells.map(function (c) { return cv(c); }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>' + (h.rows.length < 2 ? '<p class="note">History builds up from the nightly snapshot; earlier days appear here from tomorrow.</p>' : '<p class="note">Past days show closing stock from the nightly snapshot.</p>');
    var m = document.getElementById('modal');
    if (m) { m.querySelector('h3').textContent = h.name; m.querySelector('.bd').innerHTML = body; }
  }
  function sohCsv() {
    var d = S.data.soh;
    var head = ['Item No', 'Description', 'Dept', 'Priority', 'PAR Flag', 'Total SOH', 'Total DOH', 'Incoming'];
    d.locations.forEach(function (l) { head.push(l + ' SOH', l + ' DOH', l + ' Incoming'); });
    csv('SOH_DOH_' + d.asOf + '.csv', head, d.items.map(function (i) {
      var r = [i.code, i.name, i.dept, i.prio, i.par, i.totSoh, i.totDoh === null ? '' : i.totDoh.toFixed(2), i.totInc || 0];
      i.cells.forEach(function (c) { r.push(c.soh, c.doh === null ? '' : c.doh.toFixed(2), c.inc || 0); }); return r;
    }));
  }

  // ------------------------------------------------------------ My location
  function vMyLoc() {
    S.ui.myloc = S.ui.myloc || { loc: S.profile.locations[0], f: 'all', q: '' };
    loading('myloc');
    api('myLocation', { location: S.ui.myloc.loc }).then(function (d) { S.data.myloc = d; drawMyLoc(); }).catch(function (e) { fail('myloc', e); });
  }
  function myTransfers(d) {
    var tos = d.transfers || [];
    if (!tos.length) return '';
    var stc = { 'Draft': ['Requested', 'c-gry'], 'In transit': ['In transit', 'c-blu'], 'Confirmed': ['Received', 'c-grn'], 'Short': ['Received short', 'c-red'], 'Cancelled': ['Cancelled', 'c-gry'] };
    var canRecv = can('Transfers', 2) && d.poSource !== 'PO tool';
    return '<section class="card"><div class="hd"><h2>Transfers to ' + esc(d.location) + '</h2><span class="t-mut" style="font-size:12px">Open requests and the last 7 days</span></div><div class="tw"><table class="t"><thead><tr><th>Transfer no.</th><th>Date</th><th>From</th><th>Status</th><th class="r">SKUs</th><th class="r">Requested</th><th class="r">Sent</th><th class="r">Received</th><th></th></tr></thead><tbody>' +
      tos.map(function (t) { var sc = stc[t.status] || [t.status, 'c-gry'];
        return '<tr><td><b style="font-weight:500">' + esc(t.no) + '</b></td><td>' + esc(fmtD(t.date)) + '</td><td>' + esc(t.from) + '</td><td><span class="chip ' + sc[1] + '">' + sc[0] + '</span>' + (t.refill ? ' <span class="chip c-amb">Refill</span>' : '') + '</td>' +
          '<td class="r">' + t.lines + '</td><td class="r">' + n0(t.planned) + '</td><td class="r">' + (t.sent === null ? '–' : n0(t.sent)) + '</td><td class="r">' + (t.recv === null ? '–' : n0(t.recv)) + '</td>' +
          '<td>' + (t.status === 'In transit' && canRecv ? '<a class="btn sm pri" href="#transfers" data-act="go-receive">Receive</a>' : t.status === 'In transit' && d.poSource === 'PO tool' ? '<span class="chip c-blu">GRN in PO tool' + (t.poNo ? ' · ' + esc(t.poNo) : '') + '</span>' : t.poNo ? '<small class="t-mut">' + esc(t.poNo) + '</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></section>' +
      (d.poSource === 'PO tool' ? '<p class="note">Receive transfers in the PO tool (GRN against the PO). The received qty comes into FNP Flower with the next procurement sync.</p>' : '');
  }
  function drawMyLoc() {
    var d = S.data.myloc, u = S.ui.myloc;
    var s = 0, v = 0, dr = 0, below = 0;
    d.items.forEach(function (i) { s += i.soh; v += i.value || 0; if (i.doh !== null) { dr += i.soh / Math.max(i.doh, 1e-9); if (i.doh < i.par) below++; } });
    var cityDoh = 0, drrSum = 0; d.items.forEach(function (i) { if (i.doh !== null && i.soh > 0) drrSum += i.soh / i.doh; });
    var rows = d.items.filter(function (i) { var st = dohTxt(i.doh, i.par)[0]; return (u.f === 'all' || (u.f === 'low' && (st === 'Critical' || st === 'Below PAR')) || (u.f === 'ok' && st === 'OK') || (u.f === 'in' && i.incoming > 0)) && (!u.q || i.name.toLowerCase().indexOf(u.q.toLowerCase()) >= 0); });
    var tools = S.profile.locations.length > 1 ? '<select class="inp" data-act="myloc-loc" aria-label="Location">' + S.profile.locations.map(function (l) { return '<option ' + (l === d.location ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>' : '';
    var body = '<div class="kpis">' + [['SOH · ' + d.location, n0(s), 'stems'], ['Stock value', d.fields.Value ? 'AED ' + n0(v) : 'Hidden', 'at unit cost'], ['SKUs below PAR', below + ' / ' + d.items.length, ''], ['Incoming', n0(d.items.reduce(function (a, i) { return a + (i.incoming || 0); }, 0)), d.items.filter(function (i) { return i.incoming; }).length + ' SKUs requested / in transit'], ['Last count', ddmm(d.lastCount), '']].map(function (x) { return '<div class="kpi"><span>' + x[0] + '</span><b style="font-size:' + (x[0] === 'Last count' ? '16px' : '22px') + '">' + esc(x[1]) + '</b><small>' + x[2] + '</small></div>'; }).join('') + '</div>' +
      '<div class="bar"><div class="pills">' + [['all', 'All'], ['low', 'Below PAR'], ['ok', 'OK'], ['in', 'Incoming']].map(function (p) { return '<button class="pill ' + (u.f === p[0] ? 'on' : '') + '" data-act="myloc-f" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div><input class="inp" type="search" placeholder="Search flower" data-act="myloc-q" value="' + esc(u.q) + '" aria-label="Search">' +
      (can('Stock Take', 2) ? '<a class="btn pri" href="#count">Start stock take</a>' : '') + '</div>' + myTransfers(d) +
      '<section class="card"><div class="tw"><table class="t"><thead><tr><th>SKU</th><th>Priority</th><th class="r">SOH</th><th class="r">Incoming</th>' + (d.fields.DRR ? '<th class="r">DRR</th>' : '') + '<th class="r">DOH</th><th>Status</th>' + (d.fields.Value ? '<th class="r">Value AED</th>' : '') + '</tr></thead><tbody>' +
      rows.map(function (i) { var st = dohTxt(i.doh, i.par); return '<tr><td>' + nm(i.name) + '</td><td>' + esc(i.prio) + '</td><td class="r"><b>' + n0(i.soh) + '</b></td><td class="r">' + (i.incoming ? '<span class="chip ' + (i.inStatus === 'In transit' ? 'c-blu' : 'c-gry') + '" title="' + esc(i.inStatus) + '">' + n0(i.incoming) + ' · ' + (i.inStatus === 'In transit' ? 'in transit' : 'requested') + '</span>' : '<span class="zero">–</span>') + '</td>' +
        (d.fields.DRR ? '<td class="r">' + n1(i.drr) + '</td>' : '') + '<td class="r cell ' + dohCls(i.doh, i.par) + '">' + n1(i.doh) + '</td><td><span class="chip ' + st[1] + '">' + st[0] + '</span></td>' + (d.fields.Value ? '<td class="r">' + n2(i.value) + '</td>' : '') + '</tr>'; }).join('') +
      '</tbody></table></div></section>';
    shell('myloc', tools, body);
  }

  // ------------------------------------------------------------ Stock take
  function draftKey() { return 'ih_count_' + S.ui.count.loc + '_' + today(); }
  function isGeneral() { return S.profile.role === 'Store Lead'; }
  function countTypes() { return isGeneral() ? ['Mid day count'] : ['Mid day count', 'Spot check']; }
  function vCount() {
    S.ui.count = S.ui.count || { loc: S.profile.locations[0], type: 'Mid day count', f: 'all', q: '' };
    if (countTypes().indexOf(S.ui.count.type) < 0) S.ui.count.type = 'Mid day count';
    loading('count');
    api('countSheet', { location: S.ui.count.loc }).then(function (d) {
      S.data.count = d; S.ui.count.lines = store(draftKey()) || {}; S.ui.count.meta = store(draftKey() + '_meta') || null; drawCount();
    }).catch(function (e) { fail('count', e); });
  }
  function countStats() {
    var L = S.ui.count.lines, d = S.data.count, done = 0, nv = 0, w = 0;
    d.items.forEach(function (i) { var x = L[i.code]; if (x && x.c !== '' && x.c !== undefined) { done++; nv += Number(x.c) - i.system; } if (x && x.w) w += Number(x.w); });
    return { done: done, total: d.items.length, nv: nv, w: w };
  }
  var progTimer = null;
  /** Tells the server counting started / progressed (for the dashboard status and productivity report). */
  function countPing(force) {
    var u = S.ui.count;
    if (!u.meta) { u.meta = { session: 'S-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6), startedAt: new Date().toISOString() }; store(draftKey() + '_meta', u.meta); force = true; }
    clearTimeout(progTimer);
    var send = function () { var st = countStats(); api('countProgress', { session: u.meta.session, location: u.loc, countType: u.type, startedAt: u.meta.startedAt, counted: st.done, total: st.total }).catch(function () { }); };
    if (force) send(); else progTimer = setTimeout(send, 30000);
  }
  function drawCount() {
    var d = S.data.count, u = S.ui.count, L = u.lines, st = countStats();
    var rows = d.items.filter(function (i) { var x = L[i.code]; var has = x && x.c !== '' && x.c !== undefined; if (u.f === 'todo' && has) return false; if (u.f === 'var' && !(has && Number(x.c) !== i.system)) return false; return !u.q || i.name.toLowerCase().indexOf(u.q.toLowerCase()) >= 0; });
    var types = countTypes();
    var tools = (S.profile.locations.length > 1 ? '<select class="inp" data-act="count-loc" aria-label="Location">' + S.profile.locations.map(function (l) { return '<option ' + (l === u.loc ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>' : '') +
      (types.length > 1 ? '<select class="inp" data-act="count-type" aria-label="Count type">' + types.map(function (t) { return '<option ' + (t === u.type ? 'selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' : '<span class="chip c-blu">Mid day count</span>') +
      '<button class="btn pri" data-act="count-submit">Submit count</button>';
    var started = u.meta ? new Date(u.meta.startedAt) : null;
    var body = '<div class="bar"><div style="flex:1 1 240px;display:flex;flex-direction:column;gap:6px"><span>Counted <b>' + st.done + ' of ' + st.total + '</b> SKUs · ' + esc(u.loc) + (started ? ' · started ' + ('0' + started.getHours()).slice(-2) + '.' + ('0' + started.getMinutes()).slice(-2) : '') + '</span><div class="progress"><div style="width:' + Math.round(st.done / Math.max(st.total, 1) * 100) + '%"></div></div></div>' +
      '<span>Net variance <b class="' + (st.nv < 0 ? 't-red' : '') + '">' + (st.nv > 0 ? '+' : '') + n0(st.nv) + '</b></span><span>Wastage <b>' + n0(st.w) + '</b></span>' +
      '<div class="pills">' + [['all', 'All'], ['todo', 'Not counted'], ['var', 'With variance']].map(function (p) { return '<button class="pill ' + (u.f === p[0] ? 'on' : '') + '" data-act="count-f" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<input class="inp" type="search" placeholder="Search flower" data-act="count-q" value="' + esc(u.q) + '" aria-label="Search">' + (u.type === 'Mid day count' ? '<button class="btn sm" data-act="count-zero">Fill blanks with 0</button>' : '') + '</div>' +
      '<section class="card table-count"><div class="tw"><table class="t tcount"><thead><tr><th></th><th>Flower</th><th class="r">Prev day SOH</th><th class="r" title="Stock position (last stock update + GRN + transfers − wastage) − DRR used hourly since the last update">System SOH<br><small class="t-mut" style="font-weight:400">− DRR used ' + (d.drrShare ? '(' + d.drrShare + ' d)' : '') + '</small></th><th class="c">Today\'s count</th><th class="c">Wastage</th><th class="r">Variance</th><th class="r">DOH after</th></tr></thead><tbody>' +
      rows.map(function (i) { var x = L[i.code] || {}; var has = x.c !== '' && x.c !== undefined; var v = has ? Number(x.c) - i.system : null; var doh = has && i.drr > 0 ? Number(x.c) / i.drr : null;
        return '<tr class="count-row ' + (has ? 'done' : 'todo') + '"><td class="ph">' + img(i.img, i.name) + '</td><td>' + nm(i.name) + '</td><td class="r t-mut">' + n0(i.prev) + '</td><td class="r"><b>' + n0(i.system) + '</b></td>' +
          '<td class="c"><input class="inp num cnt" type="number" inputmode="numeric" min="0" data-act="cnt" data-code="' + esc(i.code) + '" value="' + (has ? x.c : '') + '" aria-label="Today\'s count ' + esc(i.name) + '"></td>' +
          '<td class="c"><input class="inp num wst" type="number" inputmode="numeric" min="0" data-act="wst" data-code="' + esc(i.code) + '" value="' + (x.w || '') + '" aria-label="Wastage ' + esc(i.name) + '"></td>' +
          '<td class="r ' + (v < 0 ? 't-red' : v > 0 ? 't-grn' : '') + '"><b>' + (v === null ? '–' : (v > 0 ? '+' : '') + n0(v)) + '</b></td><td class="r cell ' + (doh === null ? 'd-na' : dohCls(doh, i.par)) + '">' + (doh === null ? '–' : n1(doh)) + '</td></tr>'; }).join('') +
      '</tbody></table></div></section>' +
      '<div class="cards">' + rows.map(function (i) { var x = L[i.code] || {}; var has = x.c !== '' && x.c !== undefined; var v = has ? Number(x.c) - i.system : null;
        return '<div class="ccard ' + (has ? 'done' : 'todo') + '"><div class="top2">' + img(i.img, i.name) + '<div style="flex:1;min-width:0"><b>' + esc(i.name) + '</b>' +
          '<div class="cmeta"><span>Prev day <b>' + n0(i.prev) + '</b></span><span>System <b>' + n0(i.system) + '</b></span>' + (v === null ? '' : '<span>Variance <b class="' + (v < 0 ? 't-red' : '') + '">' + (v > 0 ? '+' : '') + n0(v) + '</b></span>') + '</div></div></div>' +
          '<div class="g2"><label class="field">Today\'s count<input class="inp num" type="number" inputmode="numeric" min="0" data-act="cnt" data-code="' + esc(i.code) + '" value="' + (has ? x.c : '') + '"></label>' +
          '<label class="field">Wastage<input class="inp num" type="number" inputmode="numeric" min="0" data-act="wst" data-code="' + esc(i.code) + '" value="' + (x.w || '') + '"></label></div></div>'; }).join('') + '</div>' +
      '<p class="note">Counts save on this device as you type. ' + (u.type === 'Spot check' ? 'A spot check updates only the flowers you count.' : 'On submit, today\'s counts become the SOH for ' + esc(u.loc) + '.') + '</p>';
    shell('count', tools, body);
  }
  function setLine(code, key, val) {
    var L = S.ui.count.lines; L[code] = L[code] || {};
    L[code][key] = val === '' ? '' : Math.max(0, Number(val) || 0);
    store(draftKey(), L);
    countPing(false);
  }
  function countSubmit() {
    var st = countStats(), u = S.ui.count;
    if (!st.done) { toast('Enter at least one count.', 'err'); return; }
    if (u.type === 'Mid day count' && st.done < st.total) { toast((st.total - st.done) + ' SKUs not counted. Enter 0 for items with no stock, or use “Fill blanks with 0”.', 'err'); return; }
    modal('Submit stock take', '<p><b>' + esc(u.loc) + '</b> · ' + esc(u.type) + ' · ' + st.done + ' SKUs counted. Net variance vs system ' + n0(st.nv) + ', wastage ' + n0(st.w) + '.</p><p class="note">The counted quantities replace the SOH for these flowers.</p>',
      '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="do-count">Submit</button>');
    document.getElementById('do-count').onclick = function () {
      this.disabled = true;
      var L = u.lines;
      if (!u.meta) countPing(true);
      var lines = S.data.count.items.map(function (i) { var x = L[i.code] || {}; return { code: i.code, counted: x.c, wastage: x.w || 0 }; });
      clearTimeout(progTimer);
      api('submitCount', { location: u.loc, countType: u.type, lines: lines, session: u.meta.session, startedAt: u.meta.startedAt, total: st.total }).then(function (r) {
        closeModal(); store(draftKey(), null); store(draftKey() + '_meta', null); u.meta = null; toast('Count ' + r.countId + ' submitted · ' + r.lines + ' lines', 'ok'); vCount();
      }).catch(function (e) { closeModal(); toast(e.message, 'err'); });
    };
  }

  // ------------------------------------------------------------ Control
  function vControl() {
    loading('control');
    api('control').then(function (d) { S.data.control = d; drawControl(); }).catch(function (e) { fail('control', e); });
  }
  function drawControl() {
    var d = S.data.control, ed = d.canEdit, st = d.settings;
    var par = '<section class="card"><div class="hd"><h2>PAR flag by priority</h2><span class="t-mut" style="font-size:12px">Control tab</span></div><div class="tw"><table class="t"><thead><tr><th>Priority</th><th>PAR flag (days)</th><th class="r">SKUs</th></tr></thead><tbody>' +
      ['Top 30', '30 to 50', '51 to 100', 'Above 100'].map(function (k) { return '<tr><td><b style="font-weight:500">' + k + '</b></td><td>' + (ed ? '<input class="inp num" style="width:100px;height:32px" type="number" step="0.5" min="0.5" data-par="' + k + '" value="' + (st.par[k] || '') + '" aria-label="PAR flag ' + k + '">' : n1(st.par[k])) + '</td><td class="r">' + (d.prioCounts[k] || 0) + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="bd" style="display:flex;flex-wrap:wrap;gap:12px;align-items:end;border-top:1px solid var(--line)">' +
      '<label class="field">Priority delivery when ' + esc(st.hub) + ' DOH ≤ (share of PAR)<input class="inp" id="c-trig" type="number" step="0.05" min="0.1" max="1" value="' + st.trigger + '" ' + (ed ? '' : 'disabled') + '></label>' +
      '<label class="field">Priority standing notice = DRR ×<input class="inp" id="c-mult" type="number" step="0.1" min="0.5" max="5" value="' + st.mult + '" ' + (ed ? '' : 'disabled') + '></label>' +
      '<label class="field">DRR deducted hourly from<input class="inp" style="width:90px" id="c-drrfrom" type="number" min="0" max="23" step="1" value="' + (st.drrFrom === undefined ? 6 : st.drrFrom) + '" ' + (ed ? '' : 'disabled') + '></label>' +
      '<label class="field">… to (hour)<input class="inp" style="width:90px" id="c-drrto" type="number" min="1" max="24" step="1" value="' + (st.drrTo === undefined ? 24 : st.drrTo) + '" ' + (ed ? '' : 'disabled') + '></label>' +
      (ed ? '<button class="btn pri" data-act="ctl-save">Save &amp; recalculate</button>' : '') + '</div></section>';
    var engine = '<div class="bar" style="font-size:13px"><b>Ordering engine</b><code style="background:var(--head);border:1px solid var(--line);border-radius:6px;padding:5px 9px">Order qty = max(0, DRR × PAR flag − SOH)</code><span>per location (its own PAR flags) · UAE order = Σ UAE locations + ' + esc((st.separate || []).join(', ') || 'separate city') + ' Transfer items · Local Purchase items ordered for ' + esc((st.separate || [])[0] || 'Abu Dhabi') + ' separately · Hold when UAE DOH &gt; PAR and ' + esc(st.hub) + ' SOH ≠ 0 · standing order = notice only</span></div>';
    var up = function (kind, title, info, fmt) {
      return '<section class="card"><div class="hd"><h2>' + title + '</h2>' + (ed ? '<button class="btn sm" data-act="tpl" data-k="' + kind + '">Download template</button>' : '') + '</div><div class="bd" style="display:flex;flex-direction:column;gap:12px">' + info +
        '<p class="note">Format: ' + fmt + '</p>' + (ed ? '<div class="drop"><b>Upload Excel or CSV</b><br><input type="file" accept=".xlsx,.xls,.csv" data-act="up-' + kind + '" aria-label="' + title + ' file"></div><div id="up-' + kind + '-res"></div>' : '') + '</div></section>';
    };
    var days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    var drrInfo = '<div style="display:flex;flex-wrap:wrap;gap:6px 20px;font-size:13px"><span>SKUs <b>' + d.drrRows + '</b></span><span>Locations <b>' + d.drrLocations.length + '</b></span><span>' + Object.keys(d.prioCounts).map(function (k) { return esc(k) + ' ' + d.prioCounts[k]; }).join(' · ') + '</span></div>';
    var soInfo = '<div style="display:flex;flex-wrap:wrap;gap:6px 20px;font-size:13px"><span>Lines <b>' + d.soRows + '</b></span><span>' + Object.keys(d.soStores).map(function (k) { return esc(k) + ' ' + d.soStores[k]; }).join(' · ') + '</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px">' + days.map(function (x) { return '<div style="background:var(--head);border:1px solid var(--line);border-radius:8px;padding:6px;text-align:center"><div class="t-mut" style="font-size:11px">' + x.slice(0, 3) + '</div><b>' + (d.soByDay[x] || 0) + '</b></div>'; }).join('') + '</div>';
    var hist = '<section class="card"><div class="hd"><h2>Upload history</h2></div><div class="tw"><table class="t"><thead><tr><th>When</th><th>Type</th><th>File</th><th class="r">Rows</th><th>By</th><th>Notes</th></tr></thead><tbody>' +
      (d.uploads.length ? d.uploads.map(function (u) { return '<tr><td>' + esc(u.time) + '</td><td>' + esc(u.type) + '</td><td>' + esc(u.file) + '</td><td class="r">' + esc(u.rows) + '</td><td>' + esc(u.by) + '</td><td class="t-mut" style="white-space:normal">' + esc(u.notes) + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="empty">No uploads yet.</td></tr>') + '</tbody></table></div></section>';
    var tr = st.tr || { shortTrigger: 1.5, shortKeep: 0.5, storeTrigger: 1, storeUpTo: 1.5 };
    var tin = function (id, v, step) { return '<input class="inp num" style="width:90px;height:32px" type="number" step="' + (step || 0.5) + '" min="0" max="10" id="' + id + '" value="' + v + '" ' + (ed ? '' : 'disabled') + '>'; };
    var hub = esc(st.hub);
    var trCard = '<section class="card"><div class="hd"><h2>Store transfer logic</h2><span class="t-mut" style="font-size:12px">Transfer plan · ' + hub + ' → stores · per SKU</span></div><div class="tw"><table class="t"><thead><tr><th>Mode</th><th>Rule</th><th>Days</th><th>How it works</th></tr></thead><tbody>' +
      '<tr><td><span class="chip c-grn">Normal</span></td><td>' + hub + ' keeps (days of its own DRR)</td><td>' + tin('c-keep', st.hubKeep) + '</td><td class="t-mut" style="white-space:normal">When ' + hub + ' DOH ≥ the shortage trigger: stores are refilled up to PAR (DRR × PAR flag − SOH − open transfers).</td></tr>' +
      '<tr><td><span class="chip c-amb">Trigger</span></td><td>Shortage when ' + hub + ' DOH is below</td><td>' + tin('tr-shortTrigger', tr.shortTrigger) + '</td><td class="t-mut" style="white-space:normal">Checked per SKU on ' + hub + ' SOH ÷ ' + hub + ' DRR.</td></tr>' +
      '<tr><td><span class="chip c-red">Shortage</span></td><td>' + hub + ' keeps (days of its own DRR)</td><td>' + tin('tr-shortKeep', tr.shortKeep) + '</td><td class="t-mut" style="white-space:normal">Stock above this is released to stores even though ' + hub + ' is short.</td></tr>' +
      '<tr><td><span class="chip c-red">Shortage</span></td><td>Refill only stores with DOH below</td><td>' + tin('tr-storeTrigger', tr.storeTrigger) + '</td><td class="t-mut" style="white-space:normal">Store DOH includes stock already on its way.</td></tr>' +
      '<tr><td><span class="chip c-red">Shortage</span></td><td>Refill those stores up to (days of store DRR)</td><td>' + tin('tr-storeUpTo', tr.storeUpTo) + '</td><td class="t-mut" style="white-space:normal">Instead of full PAR, so the available stock reaches more stores.</td></tr>' +
      '<tr><td><span class="chip c-gry">Split</span></td><td>When ' + hub + ' cannot cover all stores</td><td>Pro rata</td><td class="t-mut" style="white-space:normal">Shared in proportion to each store\'s need, whole stems. Abu Dhabi and other locations in “Exclude from transfers” are not supplied.</td></tr>' +
      '</tbody></table></div>' + (ed ? '<div class="bd" style="border-top:1px solid var(--line);display:flex;justify-content:flex-end"><button class="btn pri" data-act="ctl-save">Save &amp; recalculate</button></div>' : '') + '</section>';
    var P = d.po || { fac: {} }, canPo = can('Transfers', 2) && S.profile.allLocations;
    var poCard = '<section class="card"><div class="hd"><h2>PO tool link</h2><a class="btn sm" href="' + esc(P.url || '#') + '" target="_blank" rel="noopener">Open PO tool</a></div><div class="grid2" style="gap:0">' +
      '<div class="tw"><table class="t"><thead><tr><th>Location</th><th>PO tool facility</th></tr></thead><tbody>' + Object.keys(P.fac).map(function (l) { return '<tr><td>' + esc(l) + (l === P.hub ? ' <span class="chip c-gry">Hub · supplier</span>' : '') + '</td><td>' + (P.fac[l] ? '<b style="font-weight:500">' + esc(P.fac[l]) + '</b>' : '<span class="t-red">Not mapped</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="bd" style="display:flex;flex-direction:column;gap:12px;padding:14px 18px"><p class="note" style="margin:0">Change a facility in the Locations tab, column <b>PO Facility</b>.</p>' +
      '<label class="field">Store receipt is done in<select class="inp" id="c-posrc" ' + (ed ? '' : 'disabled') + '>' + [['CircletOS', 'FNP Flower (store confirms here)'], ['PO tool', 'PO tool (GRN there, sync posts it)']].map(function (o) { return '<option value="' + o[0] + '" ' + (P.source === o[0] ? 'selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      (ed ? '<div><button class="btn" data-act="po-src-save">Save</button></div>' : '') +
      '<div style="font-size:13px">Last procurement sync <b>' + (P.last ? esc(ddmm(P.last.at)) + '</b> · ' + P.last.pos + ' POs · ' + P.last.matched + ' matched' + (P.last.posted ? ' · ' + P.last.posted + ' receipts' : '') : 'none yet</b>') + '</div>' +
      (canPo ? '<div><button class="btn sm" data-act="tpl" data-k="po">Report layout</button></div><div class="drop"><b>Upload SO Transactions report</b><br><input type="file" accept=".xlsx,.xls,.csv" data-act="up-po" aria-label="SO Transactions report"></div><div id="up-po-res"></div>' : '') + '</div></div></section>';
    var body = '<div class="grid2">' + par + up('so', 'Standing order upload', soInfo, 'Store (UAE / AUH) · RMT Code · Item · Qty · Day. Vendor Name is optional – the vendor is entered on the GRN. Notice only – order qty stays PAR − SOH.') + '</div>' + trCard +
      up('drr', 'Location-level DRR upload', drrInfo, 'Item No.2 · BOM Item Description · Dept · Priority · one DRR column per location (' + esc(d.drrLocations.join(', ')) + '). Other columns such as XXX are ignored. Stays in use until the next upload.') +
      '<div class="grid2">' + up('sales', 'Daily sales upload', '<div style="display:flex;flex-wrap:wrap;gap:6px 20px;font-size:13px"><span>Days loaded <b>' + (d.salesDays || 0) + '</b></span><span>Latest <b>' + (d.salesLast ? esc(fmtD(d.salesLast)) : '–') + '</b></span></div>',
        'Date · Store · Product Code · Product Name · Qty Sold (converted to flower stems with the BOM), or Date · Store · Item No.2 · BOM Qty (flower level). Re-uploading a date and store replaces it.') +
      up('bom', 'BOM master upload', '<div style="font-size:13px">Products <b>' + (d.bomProducts || 0) + '</b></div>', 'Product Code · Product Name · Item No.2 · BOM Item Description · Stems per Unit. One row per product and flower. Replaces the whole BOM.') + '</div>' + poCard + protectCard(d) + hist;
    // v2.9 · UAE structure: which locations make UAE combined, PAR flags per location, AUH supply type
    var all = d.allLocations || [], sep = st.separate || [], pl = st.parLoc || {}, P4 = ['Top 30', '30 to 50', '51 to 100', 'Above 100'];
    var uaeCard = '<section class="card"><div class="hd"><h2>UAE structure</h2><span class="t-mut" style="font-size:12px">UAE · combined = all locations not ticked as separate</span></div><div class="bd" style="display:flex;flex-direction:column;gap:12px">' +
      '<div class="chk">' + all.map(function (l) { return '<label><input type="checkbox" data-sep="' + esc(l) + '" ' + (sep.indexOf(l) >= 0 ? 'checked' : '') + (ed ? '' : ' disabled') + '> ' + esc(l) + ' separate</label>'; }).join('') + '</div>' +
      '<p class="note">A separate location (Abu Dhabi) is shown on its own: outside the UAE combined SOH / DOH / value, and only its <b>Transfer</b> items join the UAE order.</p></div>' +
      '<div class="hd" style="border-top:1px solid var(--line)"><h2>PAR flags by location</h2><span class="t-mut" style="font-size:12px">blank = the PAR flags above</span></div><div class="tw"><table class="t"><thead><tr><th>Location</th>' + P4.map(function (k) { return '<th>' + k + '</th>'; }).join('') + '</tr></thead><tbody>' +
      all.map(function (l) { var o = pl[l] || {}; return '<tr><td>' + esc(l) + '</td>' + P4.map(function (k) { return '<td><input class="inp num" style="width:80px;height:30px" type="number" step="0.25" min="0.25" data-parloc="' + esc(l) + '" data-prio="' + k + '" value="' + (o[k] === undefined ? '' : o[k]) + '" placeholder="' + (st.par[k] || '') + '"' + (ed ? '' : ' disabled') + '></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>' + (ed ? '<div class="bd" style="border-top:1px solid var(--line)"><button class="btn pri" data-act="uae-save">Save UAE structure</button></div>' : '') + '</section>';
    var auhInfo = '<div style="display:flex;gap:6px 20px;font-size:13px"><span>AUH Transfer <b>' + n0((d.auhSupply || {}).Transfer) + '</b></span><span>AUH Local Purchase <b>' + n0((d.auhSupply || {})['Local Purchase']) + '</b></span><span>Item PAR overrides <b>' + n0((d.auhSupply || {}).par) + '</b></span></div>';
    var exInfo = '<div style="font-size:13px">' + (Object.keys(d.parExtra || {}).length ? Object.keys(d.parExtra).map(function (k) { return esc(k) + ' <b>' + d.parExtra[k] + '</b> items'; }).join(' · ') : 'None') + '</div>';
    body += '<div class="grid2">' + up('extra', 'Extra PAR stock per store × item', exInfo, 'Store · Item No.2 · Extra Stems. Added to the PAR stock of that item at that store (the “Additional” columns of the base structure, e.g. Umm Ramool / JVC display stock, Al - Quoz fixed qty). Counts only when the location is below its PAR flag. The upload replaces the whole list.') + '<div></div></div>';
    body += '<div class="grid2">' + uaeCard + up('auh', 'SKU settings · AUH supply & item PAR', auhInfo, 'Item No.2 · AUH Tranfer Type (Transfer or Local Purchase) · PAR Override (days, optional). Transfer = ordered with the UAE order, delivered to ' + esc(st.hub) + ' and transferred; Local Purchase = ordered for Abu Dhabi, delivered at the store. PAR Override replaces the priority PAR flag for that item at every location that has no location-specific flags (e.g. 8 days); blank = none. SKUs not listed keep their settings.') + '</div>';
    shell('control', '', body);
  }
  function protectCard(d) {
    var b = d.backup, g = d.guard, admin = can('Users & Access', 3);
    var gs = !g ? '<span class="chip c-gry">First check tonight</span>' : g.issues.length ? '<span class="chip c-red">' + g.issues.length + ' issue(s)</span> <span class="t-mut" style="font-size:12px">' + esc(g.issues.join('; ')) + '</span>' : '<span class="chip c-grn">All tabs normal</span>';
    return '<section class="card"><div class="hd"><h2>Data protection</h2>' + (admin ? '<button class="btn sm" data-act="backup-now">Back up now</button>' : '') + '</div><div class="bd" style="display:flex;flex-wrap:wrap;gap:8px 28px;font-size:13px;align-items:center">' +
      '<span>Last backup <b>' + (b ? esc(b.at) : 'none yet') + '</b>' + (b ? ' · ' + esc(b.source) : '') + '</span>' +
      (b && admin ? '<a href="' + esc(b.folder) + '" target="_blank" rel="noopener">Open backup folder</a>' : '') +
      '<span>Nightly check ' + (g ? '<b>' + esc(g.at) + '</b> ' : '') + gs + '</span>' +
      '<span class="t-mut">A full copy of the Sheet is saved every night at about 23:45 and kept ' + esc(String((d.settings && d.settings.backupDays) || 30)) + ' days.</span></div></section>';
  }
  var XLSX_URL = 'lib/xlsx.full.min.js';
  function withXlsx() { return window.XLSX ? Promise.resolve(window.XLSX) : loadScript(XLSX_URL).then(function () { return window.XLSX; }); }
  function handleUpload(kind, file) {
    var res = document.getElementById('up-' + kind + '-res');
    res.innerHTML = '<div class="loading" style="padding:12px"><div class="spin"></div>Reading ' + esc(file.name) + '…</div>';
    withXlsx().then(function (X) { return file.arrayBuffer().then(function (buf) { return bestSheet(X, buf); }); })
      .then(function (rows) {
        var act = { drr: 'uploadDrr', so: 'uploadStanding', sales: 'uploadSales', bom: 'uploadBom', po: 'uploadPoSync', min: 'uploadMinQty', auh: 'uploadAuhSupply', extra: 'uploadParExtra' }[kind];
        if (kind === 'po') rows = rows.filter(function (r, i) { return i < 25 || r.some(function (c) { return /^RMTFLWNTR/i.test(String(c)); }); });   // natural flowers only – keeps the upload small
        return api(act, { rows: rows, commit: false, fileName: file.name }).then(function (s) {
          var bad = s.errorCount > 0;
          var lines = kind === 'po' ? ['POs <b>' + s.pos + '</b> (' + s.lines + ' lines)', 'Matched to transfers <b>' + s.matched + '</b>' + (s.matched ? ' (TO no. in notes ' + s.method.notes + ' · PO no. ' + s.method.po + ' · store + date ' + s.method.date + ')' : ''),
              s.unmatched ? '<span class="t-amb">Without a transfer <b>' + s.unmatched + '</b>: ' + esc(s.unmatchedList.join(', ')) + '</span>' : '', 'By store: ' + Object.keys(s.stores).map(function (k) { return esc(k) + ' ' + s.stores[k]; }).join(' · '),
              s.source === 'PO tool' ? 'Store receipts to post <b>' + s.receipts + '</b>' : 'Store receipt stays in FNP Flower – PO qty shown for comparison',
              s.skippedSupplier ? 'Other suppliers skipped ' + s.skippedSupplier : '', s.skippedItems ? 'Non-flower lines skipped ' + n0(s.skippedItems) : '', s.skippedStores ? 'Lines for stores outside FNP Flower skipped ' + n0(s.skippedStores) + (s.otherStores.length ? ' (' + esc(s.otherStores.join(', ')) + ')' : '') : '', s.unknownFac.length ? '<span class="t-red">Buyer facility not mapped: ' + esc(s.unknownFac.join(', ')) + '</span>' : '',
              s.unknownItems ? '<span class="t-amb">Item codes not in SKU master <b>' + s.unknownItems + '</b> (' + esc(s.unknownItemList.join(', ')) + ')</span>' : '',
              s.draftDispatched.length ? '<span class="t-red">Dispatched in the PO tool but still Draft here: ' + esc(s.draftDispatched.join(', ')) + '</span>' : '',
              '<br><span class="t-mut" style="font-size:12px">Columns used: ' + Object.keys(s.cols).filter(function (k) { return s.cols[k]; }).map(function (k) { return k + ' = ' + esc(s.cols[k]); }).join(' · ') + '</span>']
            : kind === 'sales' ? [(s.mode === 'product' ? 'Product sales × BOM' : 'Flower-level BOM qty'), 'Days <b>' + s.dates.length + '</b>' + (s.dates.length ? ' (' + esc(fmtD(s.dates[0])) + (s.dates.length > 1 ? ' to ' + esc(fmtD(s.dates[s.dates.length - 1])) : '') + ')' : ''), 'Stores <b>' + s.stores.length + '</b>', 'Flower lines <b>' + s.lines + '</b>', 'Stems <b>' + n0(s.stems) + '</b>',
              s.productsNoBom ? '<span class="t-red">Products without BOM <b>' + s.productsNoBom + '</b> (' + esc(s.noBomList.join(', ')) + ') – not counted</span>' : '', s.unknownStores.length ? '<span class="t-red">Stores not matched: ' + esc(s.unknownStores.join(', ')) + '</span>' : '', s.unknownFlowers ? 'Flower codes not in SKU master <b>' + s.unknownFlowers + '</b>' : '']
            : kind === 'bom' ? ['Products <b>' + s.products + '</b>', 'Lines <b>' + s.lines + '</b>', s.unknownCodes ? '<span class="t-red">Flower codes not in SKU master <b>' + s.unknownCodes + '</b>: ' + esc(s.unknownList.join(', ')) + '</span>' : '']
            : kind === 'extra' ? ['Rows <b>' + s.lines + '</b>', Object.keys(s.stores || {}).map(function (k) { return esc(k) + ' <b>' + s.stores[k] + '</b>'; }).join(' · ')]
            : kind === 'auh' ? ['SKUs <b>' + s.lines + '</b>', 'Transfer <b>' + s.transfer + '</b>', 'Local Purchase <b>' + s.local + '</b>', 'PAR overrides <b>' + (s.parOverrides || 0) + '</b>']
            : kind === 'min' ? ['Rows <b>' + s.lines + '</b>', 'Store minimums <b>' + s.storeRows + '</b>', 'Item exceptions <b>' + s.itemRows + '</b>']
            : kind === 'drr' ? ['SKUs <b>' + s.skus + '</b>', 'Locations matched <b>' + s.locations + '</b>', 'Zero-DRR cells <b>' + s.zeroCells + '</b>', s.missingLocations.length ? 'Missing location columns: <b>' + esc(s.missingLocations.join(', ')) + '</b> (DRR 0)' : '', s.ignoredColumns.length ? 'Ignored columns: ' + esc(s.ignoredColumns.join(', ')) : '']
            : ['Lines <b>' + s.lines + '</b>', 'Unknown RMT codes <b>' + s.unknownCodes + '</b>', 'By store: ' + Object.keys(s.stores).map(function (k) { return esc(k) + ' ' + s.stores[k]; }).join(' · ')];
          res.innerHTML = '<div class="status-box ' + (bad ? 'err' : 'info') + '">' + lines.filter(Boolean).join(' · ') + (bad ? '<br><b>' + s.errorCount + ' error(s):</b> ' + esc(s.errors.join('; ')) : '') + '</div>' +
            (bad ? '' : '<div style="display:flex;gap:8px;margin-top:8px"><button class="btn pri" id="commit-' + kind + '">' + ({ drr: 'Replace current DRR', so: 'Replace current standing orders', sales: 'Save sales', bom: 'Replace current BOM', po: 'Update transfers' })[kind] + '</button></div>');
          var b = document.getElementById('commit-' + kind);
          if (b) b.onclick = function () { b.disabled = true; api(act, { rows: rows, commit: true, fileName: file.name }).then(function (r) { toast(kind === 'po' ? 'Procurement sync saved · ' + r.matched + ' transfers updated' + (r.posted ? ' · ' + r.posted + ' receipts posted' : '') : kind === 'sales' || kind === 'bom' ? 'Upload saved.' : 'Upload saved. Plans recalculate from now.', 'ok'); closeModal(); if (location.hash.indexOf('transfers') >= 0) vTransfers(); else vControl(); }).catch(function (e) { b.disabled = false; toast(e.message, 'err'); }); };
        });
      }).catch(function (e) { res.innerHTML = '<div class="status-box err">' + esc(e.message) + '</div>'; });
  }
  // [file name, header, example rows, sheet name, notes]
  var TEMPLATES = {
    extra: ['Extra_PAR_Stock_Template.xlsx', ['Store', 'Item No.2', 'BOM Item Description', 'Extra Stems'], [['Umm Ramool', 'RMTFLWNTRLROS000005', 'Red Rose Flower 50/60 CM', 5], ['JVC', 'RMTFLWNTRLROS000005', 'Red Rose Flower 50/60 CM', 5]], 'Extra PAR',
      ['Extra Stems: stems added to the PAR stock of the item at the store (display / minimum stock).', 'Counts only when the store is below its PAR flag, as in the base structure.', 'The upload replaces the whole list.']],
    auh: ['SKU_Settings_Template.xlsx', ['Item No.2', 'BOM Item Description', 'AUH Tranfer Type', 'PAR Override (days)', 'Pack Size (stems)'], [['RMTFLWNTRLROS000005', 'Red Rose Flower 50/60 CM', 'Local Purchase', '', 50], ['RMTFLWNTRLXXX000096', 'Example item with a fixed PAR', 'Transfer', 8, '']], 'SKU settings',
      ['AUH Tranfer Type: Transfer (ordered with UAE, delivered to the hub, transferred to Abu Dhabi) or Local Purchase (ordered for Abu Dhabi, delivered at the store).', 'PAR Override (days): optional fixed PAR for the item (blank = priority flag).', 'Only the SKUs in the file change.']],
    min: ['Min_Transfer_Qty_Template.xlsx', ['Store', 'Min Qty', 'Item No'], [['JVC', 10, ''], ['Ajman', 5, ''], ['Sharjah', 20, 'RMTFLWNTRLROS000005']], 'Min Qty',
      ['Store: the store name as in FNP Flower. Min Qty: minimum stems per transfer line.', 'Leave Item No blank for the store minimum; fill it for an item exception at that store.', 'Stores not listed use the default minimum (Stores & data → Minimum transfer qty).', 'The upload replaces the whole list. Delete the example rows.']],
    po: ['SO_Transactions_Layout.xlsx', ['salesOrderId', 'status', 'fromFacilityName', 'toFacilityName', 'linkedPurchaseOrderId', 'Item Code (RMT/FGD)', 'Item Name', 'UOM', 'PO Qty', 'Dispatched Qty', 'GRN Qty', 'assignedPicker', 'createdAt', 'updatedAt', 'Remarks'],
      [['SO-0001', 'Closed', 'B2C-DXB 2', 'MKP-JVC', 'PO-0001', 'RMTFLWNTRLROS000005', 'Red Rose 50/60 cm', 'STEM', 100, 100, 98, '', '2026-12-01T05:30:00Z', '', '']], 'SO Transactions',
      ['Download this report from the PO tool: Reports → SO Transactions (any date range). Upload it as it is – columns are detected automatically.', 'Only natural-flower lines (RMTFLWNTR…) with the hub as supplier are kept.']],
    'imp-soh': ['Import_Closing_SOH_Template.xlsx', ['Date', 'Location', 'Item No', 'Description', 'SOH (stems)'], [['2026-10-01', 'Al - Quoz', 'RMTFLWNTRLROS000005', 'Red Rose 50/60 cm', 1200]], 'Closing SOH',
      ['One row per day × location × item: day-end closing stock in stems.', 'Location names as in FNP Flower (DXB, AUH, UMM, RAK, AL-Ain are also understood).', 'Wrong or negative entries are loaded as 0. Today and future dates are skipped.']],
    'imp-vorder': ['Import_Vendor_Orders_Template.xlsx', ['Date', 'Item No.2', 'BOM Item Description', 'Priority', 'UAE', 'Location', 'Type', 'Delivery'], [['2026-10-01', 'RMTFLWNTRLROS000005', 'Red Rose 50/60 cm', 'Top 30', 500, 'DXB', 'Normal Delivery', 'Normal']], 'Vendor orders',
      ['Date = delivery date. UAE = order qty in stems. Location = DXB (incl. AUH transfer items) or AUH (local purchase delivered at the store).', 'Saved as one order plan per day (HIST-yymmdd); days with a plan approved in the app are kept unless you tick Replace.']],
    'imp-tplan': ['Import_Store_Transfer_Plan_Template.xlsx', ['Date', 'Location', 'RMT', 'BOM Item Description', 'Plan qty (rounded up)'], [['2026-10-01', 'JVC', 'RMTFLWNTRLROS000005', 'Red Rose 50/60 cm', 40]], 'Store transfer plan',
      ['Date = transfer date. One row per store × item with the system plan qty in stems (rounded up).', 'Hub rows (Al - Quoz) are skipped.']],
    'imp-grn': ['Import_Vendor_GRN_Template.xlsx', ['Date', 'Location', 'Vendor', 'DO / invoice no.', 'Item No', 'Description', 'Order qty (final)', 'Received (to stock)', 'Rejected (separate)', 'Reason'],
      [['2026-10-01', 'Abu Dhabi', '', '', 'RMTFLWNTRLROS000005', 'Red Rose 50/60 cm', 300, 280, 20, 'Quality issue']], 'GRN lines',
      ['Received = stems that went to stock. Rejected is recorded separately and never changes stock.', 'Vendor and DO no. may be blank for history. If the file has no Location column, choose the location on the import screen.', 'Other layouts work when they have a date, item code and received qty column.']]
  };
  function grnMaxDate(st) { var d = new Date(st.today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + (st.fwdDays === undefined ? 0 : st.fwdDays)); return d.toISOString().slice(0, 10); }
  function grnMinDate(st) { var d = new Date(st.today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (st.backDays || 1)); return d.toISOString().slice(0, 10); }
  function template(kind) {
    withXlsx().then(function (X) {
      var d = S.data.control;
      var T2 = TEMPLATES[kind];
      if (T2) { var wb2 = X.utils.book_new(); X.utils.book_append_sheet(wb2, X.utils.aoa_to_sheet([T2[1]].concat(T2[2] || [])), T2[3] || 'Data'); X.utils.book_append_sheet(wb2, X.utils.aoa_to_sheet(T2[4].map(function (x) { return [x]; })), 'How to fill');
        if (isNative()) return nativeSave(T2[0], X.write(wb2, { type: 'base64', bookType: 'xlsx' })); return X.writeFile(wb2, T2[0]); }
      d = d || { drrLocations: S.locations.filter(function (l) { return l !== (S.settings || {}).hub; }) };
      var aoa = kind === 'drr' ? [[], ['Item No.2', 'BOM Item Description', 'Dept', 'Priority'].concat(d.drrLocations)] : kind === 'sales' ? [['Date', 'Store', 'Product Code', 'Product Name', 'Qty Sold']]
        : kind === 'bom' ? [['Product Code', 'Product Name', 'Item No.2', 'BOM Item Description', 'Stems per Unit']] : [['Store', 'RMT Code', 'Item', 'Qty', 'Day']];
      var wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(aoa), ({ drr: 'DRR', sales: 'Sales', bom: 'BOM' })[kind] || 'Standing Order');
      if (kind === 'sales') X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Alternative: flower-level BOM consumption (upload this layout as the first sheet instead)'], ['Date', 'Store', 'Item No.2', 'BOM Item Description', 'BOM Qty']]), 'Flower level option');
      var fname = ({ drr: 'DRR_Uploader_Template.xlsx', sales: 'Sales_Upload_Template.xlsx', bom: 'BOM_Master_Template.xlsx' })[kind] || 'Standing_Order_Template.xlsx';
      if (isNative()) return nativeSave(fname, X.write(wb, { type: 'base64', bookType: 'xlsx' }));
      X.writeFile(wb, fname);
    }).catch(function (e) { toast(e.message, 'err'); });
  }

  // ------------------------------------------------------------ Users
  function vUsers() {
    loading('users');
    api('users').then(function (d) { S.data.users = d; drawUsers(); }).catch(function (e) { fail('users', e); });
  }
  function drawUsers() {
    var d = S.data.users, admin = can('Users & Access', 3);
    var pend = d.users.filter(function (u) { return u.status === 'Pending'; });
    var rest = d.users.filter(function (u) { return u.status !== 'Pending'; });
    var chip = function (r) { return { 'Admin': 'c-blu', 'Inventory': 'c-amb', 'Planning': 'c-grn', 'Store Lead': 'c-gry' }[r] || 'c-gry'; };
    var body = '<section class="card"><div class="hd"><h2>Join requests · ' + pend.length + ' pending</h2><span class="t-mut" style="font-size:12px">From the app sign-up form</span></div><div class="tw"><table class="t"><thead><tr><th>Name</th><th>Email</th><th>Requested location</th><th>Requested</th><th>Via</th><th></th></tr></thead><tbody>' +
      (pend.length ? pend.map(function (u) { return '<tr><td><b style="font-weight:500">' + esc(u.name) + '</b></td><td>' + esc(u.email) + '</td><td>' + esc(u.requested) + '</td><td>' + esc(u.requestedAt) + '</td><td>' + esc(u.via) + '</td><td>' + (admin ? '<button class="btn sm pri" data-act="user-edit" data-e="' + esc(u.email) + '" data-new="1">Review &amp; approve</button> <button class="btn sm danger" data-act="user-reject" data-e="' + esc(u.email) + '">Reject</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="empty">No pending requests.</td></tr>') +
      '</tbody></table></div></section><section class="card"><div class="hd"><h2>Users · ' + rest.length + '</h2></div><div class="tw"><table class="t"><thead><tr><th>User</th><th>Role</th><th>Locations</th><th>Status</th><th>Last seen</th><th></th></tr></thead><tbody>' +
      rest.map(function (u) { return '<tr><td><b style="font-weight:500">' + esc(u.name) + '</b><br><small class="t-mut">' + esc(u.email) + '</small></td><td><span class="chip ' + chip(u.role) + '">' + esc(u.role || '–') + '</span>' + (u.superUser ? ' <span class="chip c-gry" title="Can edit / reverse GRN, back-date GRN 7 days, remove stock counts, import history">Super user</span>' : '') + '</td><td style="white-space:normal;max-width:260px">' + esc(u.locations || '–') + '</td><td>' + esc(u.status) + '</td><td class="t-mut">' + esc(u.lastSeen || '–') + '</td><td>' + (admin ? '<button class="btn sm" data-act="user-edit" data-e="' + esc(u.email) + '">Edit access</button>' : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div></section><p class="note">Roles: Admin – everything · Inventory – GRN, stock take, transfers · Planning – ordering plan, control · Store Lead – own store SOH, DOH, value and stock take. Screen access per role is set in the Roles tab of the backend sheet.</p>';
    shell('users', '', body);
  }
  function userModal(email, isNew) {
    var d = S.data.users, u = d.users.filter(function (x) { return x.email === email; })[0]; if (!u) return;
    var cur = String(u.locations || (isNew ? u.requested : '') || '').split(',').map(function (s) { return s.trim(); });
    var all = cur.indexOf('All') >= 0;
    modal((isNew ? 'Approve ' : 'Access for ') + esc(u.name),
      '<p class="note">' + esc(u.email) + (u.requested ? ' · requested ' + esc(u.requested) : '') + '</p>' +
      '<label class="field">Role<select class="inp" id="u-role">' + d.roles.map(function (r) { return '<option ' + (r === (u.role || (isNew ? 'Store Lead' : '')) ? 'selected' : '') + '>' + r + '</option>'; }).join('') + '</select></label>' +
      '<div class="field">Locations<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="u-all" ' + (all ? 'checked' : '') + '> All locations</label><div class="chk">' +
      d.locations.map(function (l) { return '<label><input type="checkbox" class="u-loc" value="' + esc(l) + '" ' + (all || cur.indexOf(l) >= 0 ? 'checked' : '') + '> ' + esc(l) + '</label>'; }).join('') + '</div></div>' +
      '<label style="display:flex;gap:8px;align-items:center;font-size:13px"><input type="checkbox" id="u-super" ' + (u.superUser ? 'checked' : '') + '> <span><b>Super user</b> – edit / reverse GRN, enter GRN up to 7 days back, remove a wrong stock count, import history (Admin is always a super user)</span></label>' +
      '<label class="field">Status<select class="inp" id="u-status">' + ['Active', 'Suspended', 'Pending', 'Rejected'].map(function (s) { return '<option ' + (s === (isNew ? 'Active' : u.status) ? 'selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
      (isNew ? '' : '<div id="u-pin"></div>'),
      (isNew ? '' : '<button class="btn" id="u-reset">Reset PIN</button>') + '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="u-save">' + (isNew ? 'Approve' : 'Save') + '</button>');
    document.getElementById('u-save').onclick = function () {
      var locs = document.getElementById('u-all').checked ? 'All' : Array.prototype.filter.call(document.querySelectorAll('.u-loc'), function (c) { return c.checked; }).map(function (c) { return c.value; }).join(', ');
      if (!locs) { toast('Choose at least one location.', 'err'); return; }
      this.disabled = true;
      api('updateUser', { email: email, role: document.getElementById('u-role').value, locations: locs, status: document.getElementById('u-status').value, superUser: document.getElementById('u-super').checked })
        .then(function () { closeModal(); toast('Access saved for ' + u.name, 'ok'); vUsers(); }).catch(function (e) { toast(e.message, 'err'); document.getElementById('u-save').disabled = false; });
    };
    var rb = document.getElementById('u-reset');
    if (rb) rb.onclick = function () { rb.disabled = true; api('resetPin', { email: email }).then(function (r) { document.getElementById('u-pin').innerHTML = '<div class="status-box warn">Temporary PIN: <b style="font-size:18px;letter-spacing:2px">' + r.tempPin + '</b> – share it with the user privately; they can change it in My profile.</div>'; }).catch(function (e) { toast(e.message, 'err'); }); };
  }

  // ------------------------------------------------------------ Transfers (plan + register on one page)
  var TR_STATUS = { 'Draft': 'c-gry', 'In transit': 'c-blu', 'Confirmed': 'c-grn', 'Short': 'c-red', 'Cancelled': 'c-gry' };
  function vTransfers() {
    var u = S.ui.tr = S.ui.tr || { tab: null, date: tomorrow(), q: '', f: 'all', from: '', to: '', branch: '', status: '' };
    loading('transfers');
    var wantPlan = (u.tab === 'plan' || !u.tab) && S.profile.allLocations && can('Transfers', 2);
    Promise.all([api('transfers', { from: u.from, to: u.to, branch: u.branch, status: u.status }), wantPlan ? api('transferPlan', { date: u.date }).catch(function () { return null; }) : null]).then(function (res) {
      var d = res[0], pl = res[1];
      S.data.trReg = d; u.from = d.from; u.to = d.to;
      if (!u.tab) u.tab = d.can.plan ? 'plan' : 'register';
      if (u.tab === 'plan' && d.can.plan && pl) { S.data.trPlan = pl; S.trEdit = {}; return drawTransfers(); }
      if (u.tab === 'plan' && d.can.plan) return api('transferPlan', { date: u.date }).then(function (p) { S.data.trPlan = p; S.trEdit = {}; drawTransfers(); });
      if (u.tab === 'fill') { var fr = trFillRange(u.fp || '7'); return api('report', { type: 'trfill', from: fr[0], to: fr[1] }).then(function (x) { S.data.trFill = x; drawTransfers(); }); }
      drawTransfers();
    }).catch(function (e) { fail('transfers', e); });
  }
  function trQ(i, c) { var e = (S.trEdit || {})[i.code]; return e && e[c.l] !== undefined ? e[c.l] : c.qty; }
  function drawTransfers() {
    var u = S.ui.tr, R = S.data.trReg;
    var tabs = '<div class="seg" role="tablist">' + (R.can.plan ? '<button class="' + (u.tab === 'plan' ? 'on' : '') + '" data-act="tr-tab" data-v="plan">Transfer plan</button>' : '') +
      '<button class="' + (u.tab === 'register' ? 'on' : '') + '" data-act="tr-tab" data-v="register">Register' + (R.receive.length ? ' · ' + R.receive.length + ' to receive' : '') + '</button>' +
      '<button class="' + (u.tab === 'fill' ? 'on' : '') + '" data-act="tr-tab" data-v="fill">Fulfilment</button></div>';
    if (u.tab === 'plan' && R.can.plan) return drawTrPlan(tabs);
    if (u.tab === 'fill' && S.data.trFill) return drawTrFill(tabs);
    drawTrRegister(tabs);
  }
  function trFillRange(k) {
    var t = new Date(), tm = new Date(t); tm.setDate(t.getDate() + 1);
    if (k === 'month') return [isoD(new Date(t.getFullYear(), t.getMonth(), 1)), isoD(tm)];
    if (k === 'lmonth') return [isoD(new Date(t.getFullYear(), t.getMonth() - 1, 1)), isoD(new Date(t.getFullYear(), t.getMonth(), 0))];
    var a = new Date(t); a.setDate(t.getDate() - 6); return [isoD(a), isoD(tm)];
  }
  function pctC(a, b) {
    if (!b) return '<span class="zero">–</span>';
    var f = a / b, c = f >= 0.95 ? 'c-grn' : f >= 0.8 ? 'c-amb' : 'c-red';
    return '<span class="chip ' + c + '">' + (f * 100).toFixed(1) + '%</span>';
  }
  function pctT(a, b) { return b ? (a / b * 100).toFixed(1) + '%' : '–'; }
  /** Store-level fulfilment: requested plan vs fulfilment, hub-based plan (Al - Quoz status) vs fulfilment, split by mode. */
  function trFillHtml(d, daily) {
    var K = d.kpi, hub = esc(d.hub), tg = d.trigger;
    var tot = function (rows) { var o = {}; rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (typeof r[k] === 'number') o[k] = (o[k] || 0) + r[k]; }); }); return o; };
    var T = tot(d.stores);
    var h = '<div class="kpis">' +
      '<div class="kpi"><span>Requested plan</span><b>' + n0(K.raised) + '</b><small>' + (K.tos - (K.pos || 0)) + ' TOs' + (K.pos ? ' + ' + K.pos + ' PO-tool POs' : '') + ' · ' + n0(K.open) + ' stems open</small></div>' +
      '<div class="kpi"><span>Received in stores</span><b>' + n0(K.recv) + '</b><small>Sent ' + n0(K.sent) + ' · ' + K.short + ' short receipts</small></div>' +
      '<div class="kpi"><span>Plan fulfilment</span><b>' + pctT(K.recv, K.raised) + '</b><small>Received ÷ requested · dispatch ' + pctT(K.sent, K.raised) + '</small></div>' +
      '<div class="kpi"><span>Hub-based plan</span><b>' + n0(K.sys) + '</b><small>' + hub + ' below ' + tg + ' d on ' + K.below + ' of ' + K.days + ' days</small></div>' +
      '<div class="kpi"><span>Hub-plan fulfilment</span><b>' + pctT(K.recv, K.sys) + '</b><small>Received ÷ hub-based plan · need cover ' + pctT(K.recv, K.need) + '</small></div></div>';
    var sumRow = function (cells) { return '<tr class="sum">' + cells.join('') + '</tr>'; };
    h += '<h3 class="rep-h">Requested plan vs fulfilment · by store</h3>' + tbl([['Store'], ['TOs / POs', 1], ['Requested', 1], ['Sent', 1], ['Received', 1], ['Open', 1], ['Dispatch fill', 1], ['Plan fulfilment', 1], ['Short receipts', 1]],
      d.stores.map(function (s) { return '<tr>' + td(esc(s.store)) + td(s.tos, 1) + td(n0(s.raised), 1) + td(n0(s.sent), 1) + td('<b>' + n0(s.recv) + '</b>', 1) + td(z0(s.open), 1) + td(pctT(s.sent, s.raised), 1) + td(pctC(s.recv, s.raised), 1) + td(s.short, 1, s.short ? 't-red' : '') + '</tr>'; })
        .concat(d.stores.length > 1 ? [sumRow([td('Total'), td(T.tos, 1), td(n0(T.raised), 1), td(n0(T.sent), 1), td(n0(T.recv), 1), td(n0(T.open), 1), td(pctT(T.sent, T.raised), 1), td(pctT(T.recv, T.raised), 1), td(T.short, 1)])] : []), 'No transfers in this period.');
    h += '<h3 class="rep-h">Hub-based plan (' + hub + ' stock status) vs fulfilment · by store</h3>' + tbl([['Store'], ['Need to PAR', 1], ['Hub-based plan', 1], ['Plan ÷ need', 1], ['Requested', 1], ['Received', 1], ['Hub-plan fulfilment', 1], ['Need cover', 1], ['Days not raised', 1]],
      d.stores.map(function (s) { return '<tr>' + td(esc(s.store)) + td(n0(s.need), 1) + td(n0(s.sys), 1) + td(pctT(s.sys, s.need), 1) + td(n0(s.raised), 1) + td('<b>' + n0(s.recv) + '</b>', 1) + td(pctC(s.recv, s.sys), 1) + td(pctT(s.recv, s.need), 1) + td(s.missed, 1, s.missed ? 't-amb' : '') + '</tr>'; })
        .concat(d.stores.length > 1 ? [sumRow([td('Total'), td(n0(T.need), 1), td(n0(T.sys), 1), td(pctT(T.sys, T.need), 1), td(n0(T.raised), 1), td(n0(T.recv), 1), td(pctT(T.recv, T.sys), 1), td(pctT(T.recv, T.need), 1), td(T.missed, 1)])] : []), 'No hub-based plan saved for this period yet.');
    h += '<h3 class="rep-h">By ' + hub + ' status · Normal (' + hub + ' ≥ ' + tg + ' d) vs Shortage (below ' + tg + ' d)</h3>' + tbl([['Store'], ['Normal · plan', 1], ['Normal · requested', 1], ['Normal · received', 1], ['Normal · fill', 1], ['Shortage · plan', 1], ['Shortage · requested', 1], ['Shortage · received', 1], ['Shortage · fill', 1]],
      d.stores.map(function (s) { return '<tr>' + td(esc(s.store)) + td(n0(s.sysN), 1) + td(n0(s.raisedN), 1) + td(n0(s.recvN), 1) + td(pctC(s.recvN, s.sysN), 1) + td(z0(s.sysS), 1) + td(z0(s.raisedS), 1) + td(z0(s.recvS), 1) + td(pctC(s.recvS, s.sysS), 1) + '</tr>'; })
        .concat(d.stores.length > 1 ? [sumRow([td('Total'), td(n0(T.sysN), 1), td(n0(T.raisedN), 1), td(n0(T.recvN), 1), td(pctT(T.recvN, T.sysN), 1), td(n0(T.sysS), 1), td(n0(T.raisedS), 1), td(n0(T.recvS), 1), td(pctT(T.recvS, T.sysS), 1)])] : []), 'No data in this period.');
    if (K.pos) h += '<p class="note">Includes ' + K.pos + ' POs raised directly in the PO tool (from the procurement sync): requested = PO qty, sent = dispatched, received = GRN qty. Their transfer date is the PO date + 1 day, as the PO tool report has no delivery date.</p>';
    if (daily) h += '<h3 class="rep-h">Date-wise by store</h3>' + tbl([['Transfer date'], ['Store'], [hub + ' DOH', 1], ['Need to PAR', 1], ['Hub-based plan', 1], ['Requested', 1], ['Sent', 1], ['Received', 1], ['Plan fulfilment', 1], ['Hub-plan fulfilment', 1], ['Status']],
      d.daily.map(function (r) {
        var st = r.raised === 0 ? (r.sys > 0 ? '<span class="chip c-amb">Not raised</span>' : '<span class="chip c-gry">No need</span>') : r.open ? '<span class="chip c-blu">Open</span>' : r.short ? '<span class="chip c-red">Short</span>' : '<span class="chip c-grn">Received</span>';
        var hd = r.hubDoh === null ? '–' : '<span class="' + (r.hubDoh < tg ? 't-red' : '') + '">' + n1(r.hubDoh) + '</span>';
        return '<tr>' + td(esc(fmtD(r.date))) + td(esc(r.store)) + td(hd, 1) + td(r.snap ? n0(r.need) : '–', 1) + td(r.snap ? n0(r.sys) : '–', 1) + td(z0(r.raised), 1) + td(z0(r.sent), 1) + td('<b>' + z0(r.recv) + '</b>', 1) + td(pctC(r.recv, r.raised), 1) + td(r.snap ? pctC(r.recv, r.sys) : '–', 1) + td(st) + '</tr>';
      }), 'No transfers in this period.');
    return h;
  }
  function drawTrFill(tabs) {
    var u = S.ui.tr, d = S.data.trFill, fp = u.fp || '7';
    var body = '<div class="bar">' + tabs + '<div class="pills">' + [['7', 'Last 7 days + tomorrow'], ['month', 'This month'], ['lmonth', 'Last month']].map(function (p) { return '<button class="pill ' + (fp === p[0] ? 'on' : '') + '" data-act="tr-fp" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<span class="t-mut" style="font-size:12px">Transfer dates ' + esc(fmtD(d.from)) + ' to ' + esc(fmtD(d.to)) + '</span></div>' + trFillHtml(d, false) +
      '<p class="note">Hub-based plan = quantities the transfer logic suggested from ' + esc(d.hub) + ' stock, saved at the first request for each transfer date (or overnight if nothing was raised). Normal mode: ' + esc(d.hub) + ' at or above ' + d.trigger + ' days. Open transfers count as not yet received.</p>';
    shell('transfers', can('Transfers') && repAllowed().some(function (r) { return r[0] === 'trfill'; }) ? '<button class="btn" data-act="tr-fill-rep">Date-wise report</button>' : '', body);
  }
  function drawTrPlan(tabs) {
    var u = S.ui.tr, d = S.data.trPlan, f = S.profile.fields;
    var sum = {}; d.branches.forEach(function (b) { sum[b] = { q: 0, n: 0 }; });
    var short = 0;
    d.items.forEach(function (i) { var t = 0; i.cells.forEach(function (c) { var q = Number(trQ(i, c)) || 0; if (q > 0) { sum[c.l].q += q; sum[c.l].n++; } t += q; }); i._plan = t; if (i.need > 0 && t < i.need - 0.5) short++; });
    var rows = d.items.filter(function (i) { return (u.f !== 'short' || i._plan < i.need - 0.5) && (u.f !== 'mode' || i.mode === 'Shortage') && (u.f !== 'send' || i._plan > 0) && (!u.q || i.name.toLowerCase().indexOf(u.q.toLowerCase()) >= 0); });
    var tot = 0; d.branches.forEach(function (b) { tot += sum[b].q; });
    var tools = '<label class="field" style="flex-direction:row;align-items:center;gap:6px">Transfer date<input class="inp" type="date" id="tr-date" value="' + esc(u.date) + '"></label>' +
      (f.export ? '<button class="btn" data-act="tr-plan-csv">Export CSV</button>' : '');
    var body = '<div class="bar">' + tabs + '<span class="t-mut" style="font-size:12px">From ' + esc(d.hub) + '</span></div>' +
      '<div class="kpis trb">' + d.branches.map(function (b) {
        var op = openTo(b);
        return '<div class="kpi"><span>' + esc(b) + '</span><b>' + n0(sum[b].q) + '</b><small>' + sum[b].n + ' SKUs to send</small>' +
          (op.length ? '<div class="trst">' + op.map(function (t) { return '<span class="chip ' + (t.status === 'In transit' ? 'c-blu' : 'c-gry') + '" title="' + esc(t.no) + '">' + (t.status === 'In transit' ? 'In transit' : 'Requested') + ' · ' + n0(t.status === 'In transit' ? t.sent : t.planned) + '</span>'; }).join('') + '</div>' : '') +
          '<button class="btn sm ' + (sum[b].q > 0 ? 'pri' : '') + '" data-act="tr-raise" data-b="' + esc(b) + '" ' + (sum[b].q > 0 ? '' : 'disabled') + '>Raise request</button></div>';
      }).join('') +
      '<div class="kpi" style="background:var(--navy);color:#fff"><span style="color:#cfe3f0">Total to send</span><b>' + n0(tot) + '</b><small style="color:#cfe3f0">' + short + ' SKUs short of need</small>' +
      '<button class="btn sm" style="margin-top:8px" data-act="tr-create" ' + (tot > 0 ? '' : 'disabled') + '>Raise all stores</button></div></div>' +
      '<div class="bar"><div class="pills">' + [['all', 'All with need'], ['send', 'Sending'], ['mode', 'Hub short mode'], ['short', 'Not fully covered']].map(function (p) { return '<button class="pill ' + (u.f === p[0] ? 'on' : '') + '" data-act="tr-f" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<input class="inp" type="search" placeholder="Search flower" data-act="tr-q" value="' + esc(u.q) + '" aria-label="Search"><button class="btn sm" data-act="tr-reset">Reset to suggested</button></div>' +
      '<section class="card"><div class="tw"><table class="t"><thead><tr><th>SKU</th><th class="r">Hub SOH</th>' + (f.DRR ? '<th class="r">Hub keeps</th>' : '') + '<th class="r">Available</th><th class="r">Branch need</th><th class="r">Plan</th><th class="r">Fill</th>' +
      d.branches.map(function (b) { return '<th class="r">' + esc(b) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.map(function (i) {
        var fill = i.need > 0 ? i._plan / i.need : null;
        return '<tr><td>' + nm(i.name) + (i.mode === 'Shortage' ? ' <span class="chip c-red" title="' + esc(d.hub) + ' DOH ' + n1(i.hubDoh) + ' < ' + d.tr.shortTrigger + ': shortage rule">Hub short</span>' : '') + '</td><td class="r">' + n0(i.hubSoh) + '</td>' +
          (f.DRR ? '<td class="r">' + n0(i.hubKeep) + '</td>' : '') + '<td class="r">' + n0(i.avail) + '</td><td class="r">' + n0(i.need) + '</td><td class="r"><b>' + n0(i._plan) + '</b></td>' +
          '<td class="r"><span class="chip ' + (fill === null ? 'c-gry' : fill >= 0.999 ? 'c-grn' : fill >= 0.5 ? 'c-amb' : 'c-red') + '">' + (fill === null ? '–' : Math.round(fill * 100) + '%') + '</span></td>' +
          i.cells.map(function (c) { var q = trQ(i, c); return '<td class="r" style="padding:6px 8px">' + (c.need > 0 || q > 0 ? '<input class="inp num" style="width:68px;height:26px;font-size:12px;padding:0 6px" type="number" min="0" step="1" data-act="tr-qty" data-code="' + esc(i.code) + '" data-l="' + esc(c.l) + '" value="' + q + '" aria-label="' + esc(i.name) + ' to ' + esc(c.l) + '">' +
            (c.minRule && !(S.trEdit && S.trEdit[i.code] && S.trEdit[i.code][c.l] !== undefined) ? '<span class="mr ' + (/^Skipped/.test(c.minRule) ? 'skip' : /^Rounded/.test(c.minRule) ? 'up' : 'short') + '" title="' + esc(c.minRule + (c.qtyBeforeMin !== undefined ? ' · calculated ' + c.qtyBeforeMin : '')) + '">•</span>' : '') +
            '' : '<span class="t-mut">–</span>') + '</td>'; }).join('') + '</tr>';
      }).join('') : '<tr><td colspan="' + (8 + d.branches.length) + '" class="empty">No branch needs stock from the hub right now.</td></tr>') + '</tbody></table></div></section>' +
      (d.minRule ? '<p class="note">Minimum per line: ' + d.minRule.dflt + ' stems (store / item minimums in Stores &amp; data). Below ' + d.minRule.pct + '% of the minimum skipped' + (d.minEffect ? ' (' + n0(d.minEffect.skipped) + ' lines, ' + n0(d.minEffect.skippedQty) + ' stems)' : '') + '; from ' + d.minRule.pct + '% rounded up' + (d.minEffect ? ' (' + n0(d.minEffect.rounded) + ' lines, +' + n0(d.minEffect.added) + ' stems)' : '') + '. Marked cells: <span class="mr skip">•</span> skipped · <span class="mr up">•</span> rounded up.</p>' : '') +
      '<p class="note calc">Normal: branch need = max(0, DRR × PAR flag − SOH − open transfers) and ' + esc(d.hub) + ' keeps ' + d.hubKeep + ' days of its own DRR. Hub short (' + esc(d.hub) + ' DOH below ' + d.tr.shortTrigger + ' days): ' + esc(d.hub) + ' keeps ' + d.tr.shortKeep + ' days and only stores below ' + d.tr.storeTrigger + ' day DOH are refilled, up to ' + d.tr.storeUpTo + ' days of their DRR (Control → Store transfer logic). Hub available also deducts stock already in Draft transfers. When the hub is short, stems are shared pro rata. Under each box: branch SOH · need (· already open). Raise request creates a transfer request (Draft) for that store – or use Raise all stores; Inventory dispatches it from the Register and the store sees it as Incoming on My location. Exports and transfer orders include RMT codes.</p>';
    shell('transfers', tools, body);
  }
  function trPlanCsv() {
    var d = S.data.trPlan, head = ['Transfer Date', 'Item No', 'Description', 'Priority', 'Hub SOH', 'Hub Available', 'Branch Need', 'Plan Qty'];
    d.branches.forEach(function (b) { head.push(b + ' SOH', b + ' Need', b + ' Qty'); });
    csv('Transfer_Plan_' + S.ui.tr.date + '.csv', head, d.items.map(function (i) {
      var r = [S.ui.tr.date, i.code, i.name, i.prio, i.hubSoh, i.avail.toFixed(2), i.need.toFixed(2), i._plan];
      i.cells.forEach(function (c) { r.push(c.soh, c.need.toFixed(2), trQ(i, c)); }); return r;
    }));
  }
  function openTo(b) { var R = S.data.trReg || { rows: [], drafts: [] }; var seen = {}; return R.rows.concat(R.drafts || []).filter(function (t) { if (seen[t.no] || t.to !== b || (t.status !== 'Draft' && t.status !== 'In transit')) return false; seen[t.no] = 1; return true; }); }
  function trCreate(only) {
    var d = S.data.trPlan, qty = {}, sum = {}, n = 0;
    d.items.forEach(function (i) { qty[i.code] = {}; i.cells.forEach(function (c) { var q = Math.max(0, Math.round(Number(trQ(i, c)) || 0)); qty[i.code][c.l] = q; if (q > 0 && (!only || c.l === only)) { sum[c.l] = (sum[c.l] || 0) + q; n++; } }); });
    var bs = Object.keys(sum);
    if (!bs.length) { toast('Nothing to transfer.', 'err'); return; }
    modal(only ? 'Raise transfer request · ' + esc(only) : 'Raise transfer requests · all stores', '<p>Transfer date <b>' + esc(S.ui.tr.date) + '</b> from <b>' + esc(d.hub) + '</b>: ' + bs.length + ' transfer request' + (bs.length > 1 ? 's' : '') + ', ' + n + ' lines.</p><div class="tw"><table class="t"><thead><tr><th>To</th><th class="r">Stems</th></tr></thead><tbody>' +
      bs.map(function (b) { return '<tr><td>' + esc(b) + '</td><td class="r">' + n0(sum[b]) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="note">Hub stock moves when Inventory dispatches each order; the branch receives it on confirmation.</p>',
      '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="do-tr-create">Create</button>');
    document.getElementById('do-tr-create').onclick = function () {
      this.disabled = true;
      api('createTransfers', { date: S.ui.tr.date, qty: qty, only: only ? [only] : null }).then(function (r) { closeModal(); toast(r.created.map(function (c) { return c.to + ' ' + c.no; }).join(' · ') + ' raised', 'ok'); if (!only) S.ui.tr.tab = 'register'; vTransfers(); })
        .catch(function (e) { closeModal(); toast(e.message, 'err'); });
    };
  }
  function drawTrRegister(tabs) {
    var u = S.ui.tr, R = S.data.trReg, k = R.kpi, f = S.profile.fields;
    var P = R.po || {}, toolRecv = P.source === 'PO tool';
    var noPo = R.rows.filter(function (r) { return !r.poNo && r.status !== 'Cancelled' && r.poQueue !== 'Queued'; });
    var tools = (R.can.po && noPo.length ? '<button class="btn" data-act="pq-all">Send to PO tool (' + noPo.length + ')</button>' : '') + (R.can.po ? '<button class="btn" data-act="po-sync">Procurement sync</button>' : '') + (f.export ? '<button class="btn" data-act="tr-reg-csv">Export CSV</button>' : '') + (R.can.dispatch && R.drafts.length ? '<button class="btn pri" data-act="tr-dispatch-all">Dispatch all drafts (' + R.drafts.length + ')</button>' : '');
    var row = function (r, act) {
      var fill = r.recv !== null && r.sent ? r.recv / r.sent : null;
      var btn = '<button class="btn sm" data-act="tr-open" data-no="' + esc(r.no) + '">' + (act || 'Lines') + '</button>';
      var poc = r.poNo ? '<span class="chip ' + poCls(r.poStatus) + '" title="' + esc(r.poStatus || 'PO number saved') + '">' + esc(r.poNo) + '</span>' + (r.poRecv !== null && r.poRecv !== undefined ? '<br><small class="t-mut">GRN ' + n0(r.poRecv) + (r.poDisp !== null ? ' · disp ' + n0(r.poDisp) : '') + '</small>' : '')
        : r.status === 'Cancelled' ? '<span class="zero">–</span>' : '<span class="zero">No PO</span>';
      if (r.poNo) poc += ' ' + poCheck(r);
      poc += poQueueChip(r);
      if (R.can.po && r.status !== 'Cancelled') poc += ' <button class="btn sm" data-act="tr-po" data-no="' + esc(r.no) + '" title="Copy this transfer into the PO tool">' + (r.poNo ? 'PO' : 'Raise PO') + '</button>' +
        (!r.poNo && r.poQueue !== 'Queued' ? ' <button class="btn sm" data-act="pq-send" data-no="' + esc(r.no) + '" title="Raise automatically with the CircletOS Sync extension">Send</button>' : '');
      return '<tr><td><b style="font-weight:500">' + esc(r.no) + '</b><br><small class="t-mut">' + esc(r.date) + '</small></td><td>' + esc(r.from) + ' → <b style="font-weight:500">' + esc(r.to) + '</b></td><td class="r">' + r.lines + '</td>' +
        '<td class="r">' + n0(r.planned) + '</td><td class="r">' + (r.sent === null ? '–' : n0(r.sent)) + '</td><td class="r">' + (r.recv === null ? '–' : n0(r.recv)) + '</td>' +
        '<td class="r">' + (fill === null ? '–' : '<span class="chip ' + (fill >= 0.999 ? 'c-grn' : 'c-red') + '">' + (fill * 100).toFixed(1) + '%</span>') + '</td>' + (f.Value ? '<td class="r">' + n2(r.value) + '</td>' : '') +
        '<td><span class="chip ' + (TR_STATUS[r.status] || 'c-gry') + '">' + (r.status === 'Draft' ? 'Requested' : esc(r.status)) + '</span>' + (r.refill ? ' <span class="chip c-amb">Refill</span>' : '') + '</td><td style="white-space:nowrap">' + poc + '</td><td>' + btn + '</td></tr>';
    };
    var head = '<thead><tr><th>Transfer no.</th><th>Route</th><th class="r">SKUs</th><th class="r">Planned</th><th class="r">Sent</th><th class="r">Received</th><th class="r">Fill</th>' + (f.Value ? '<th class="r">Value AED</th>' : '') + '<th>Status</th><th>PO tool</th><th></th></tr></thead>';
    var recv = R.receive.length ? '<section class="card" style="border-color:var(--accent)"><div class="hd"><h2>' + (toolRecv ? 'On the way to your store · ' : 'To receive at your store · ') + R.receive.length + '</h2><span class="t-mut" style="font-size:12px">' + (toolRecv ? 'Do the GRN in the PO tool; FNP Flower updates after the procurement sync' : 'Check the stems and confirm what arrived') + '</span></div><div class="tw"><table class="t">' + head + '<tbody>' + R.receive.map(function (r) { return row(r, toolRecv ? 'Lines' : 'Receive'); }).join('') + '</tbody></table></div></section>' : '';
    var body = '<div class="bar">' + tabs + '</div>' + recv +
      '<div class="kpis">' + [['Transfers', k.count], ['Draft', k.draft], ['In transit', k.transit], ['Short receipts', k.short], ['Fill rate (received)', k.fill === null ? '–' : (k.fill * 100).toFixed(1) + '%']].map(function (x) { return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
      '<form class="bar" id="f-tr-filter"><label class="field">From<input class="inp" type="date" name="from" value="' + esc(u.from) + '"></label><label class="field">To<input class="inp" type="date" name="to" value="' + esc(u.to) + '"></label>' +
      '<label class="field">Branch<select class="inp" name="branch"><option value="">All</option>' + R.branches.map(function (b) { return '<option ' + (u.branch === b ? 'selected' : '') + '>' + esc(b) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field">Status<select class="inp" name="status"><option value="">All</option>' + Object.keys(TR_STATUS).map(function (s) { return '<option ' + (u.status === s ? 'selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label><button class="btn" type="submit">Apply</button></form>' +
      '<section class="card"><div class="tw"><table class="t">' + head + '<tbody>' + (R.rows.length ? R.rows.map(function (r) { return row(r, r.status === 'Draft' && R.can.dispatch ? 'Dispatch' : null); }).join('') : '<tr><td colspan="11" class="empty">No transfers in this period.</td></tr>') + '</tbody></table></div></section>' +
      (R.can.po ? '<p class="note">PO tool: ' + (P.last ? 'last procurement sync <b>' + esc(ddmm(P.last.at)) + '</b> · ' + P.last.pos + ' POs, ' + P.last.matched + ' matched' + (P.last.posted ? ', ' + P.last.posted + ' receipts posted' : '') : 'no procurement sync yet') +
        ' · hub facility <b>' + esc(P.hubFac || '–') + '</b> · store receipt in <b>' + esc(P.source === 'PO tool' ? 'PO tool' : 'FNP Flower') + '</b>.</p>' : '') +
      '<p class="note calc">Draft → In transit when Inventory dispatches (hub SOH reduces) → Confirmed or Short when ' + (toolRecv ? 'the procurement sync brings the store GRN from the PO tool' : 'the store confirms receipt') + ' (branch SOH increases by the received qty). Short lines are flagged for refill. Exports include RMT codes.</p>';
    shell('transfers', tools, body);
  }
  function trFind(no) { var R = S.data.trReg; return R.rows.concat(R.receive, R.drafts).filter(function (r) { return r.no === no; })[0]; }
  function trOpen(no) {
    var r = trFind(no), R = S.data.trReg; if (!r) return;
    var mode = r.status === 'Draft' && R.can.dispatch ? 'dispatch' : r.status === 'In transit' && R.can.receive && S.profile.locations.indexOf(r.to) >= 0 && (R.po || {}).source !== 'PO tool' ? 'receive' : 'view';
    var lines = r.items.map(function (i) {
      var right;
      if (mode === 'dispatch') right = '<label class="field" style="flex-direction:row;align-items:center;gap:6px">Send<input class="inp num" style="width:84px" type="number" min="0" step="1" data-sent="' + esc(i.code) + '" value="' + i.planned + '"></label>';
      else if (mode === 'receive') right = '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><label class="field" style="flex-direction:row;align-items:center;gap:6px">Received<input class="inp num" style="width:84px" type="number" inputmode="numeric" min="0" max="' + i.sent + '" step="1" data-recv="' + esc(i.code) + '" value="' + i.sent + '"></label>' +
        '<select class="inp" data-reason="' + esc(i.code) + '" style="display:none" aria-label="Reason"><option value="">Reason…</option>' + R.reasons.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select></div>';
      else right = '<div class="t-mut" style="font-size:12px;text-align:right">Sent ' + (i.sent === null ? '–' : n0(i.sent)) + ' · Recd ' + (i.recv === null ? '–' : n0(i.recv)) + (i.variance ? ' · <b class="t-red">' + n0(i.variance) + '</b>' : '') + (i.reason ? '<br>' + esc(i.reason) : '') + (i.poRecv !== null && i.poRecv !== undefined ? '<br>PO tool · disp ' + n0(i.poDisp) + ' · GRN ' + n0(i.poRecv) : '') + '</div>';
      return '<div class="rline"><div class="sku">' + img(i.img, i.name) + '<div><b>' + esc(i.name) + '</b><small>' + (mode === 'receive' ? 'Sent ' + n0(i.sent) : 'Planned ' + n0(i.planned)) + ' ' + esc(String(i.uom || '').toLowerCase()) + '</small></div></div>' + right + '</div>';
    }).join('');
    var title = esc(r.no) + ' · ' + esc(r.from) + ' → ' + esc(r.to);
    var foot = mode === 'dispatch' ? '<button class="btn danger" id="tr-cancel">Cancel draft</button><button class="btn" data-act="close">Close</button><button class="btn pri" id="tr-go">Dispatch</button>'
      : mode === 'receive' ? '<button class="btn" data-act="close">Close</button><button class="btn pri" id="tr-go">Confirm receipt</button>' : '<button class="btn" data-act="close">Close</button>';
    modal(title, '<p class="note">' + esc(r.status) + ' · ' + r.lines + ' SKUs · ' + (mode === 'receive' ? 'enter what actually arrived; a reason is needed for any shortage.' : mode === 'dispatch' ? 'adjust the sent qty if the pick is short, then dispatch.' : (r.receivedBy ? 'received by ' + esc(r.receivedBy) + ' ' + esc(r.receivedAt) : r.status === 'In transit' && (R.po || {}).source === 'PO tool' ? 'the store does the GRN in the PO tool; the received qty comes in with the procurement sync.' : '')) +
      (r.poNo ? ' · PO <b>' + esc(r.poNo) + '</b>' + (r.poStatus ? ' ' + esc(r.poStatus) : '') : '') + '</p><div class="rlines">' + lines + '</div>', foot);
    if (mode === 'receive') document.querySelectorAll('[data-recv]').forEach(function (inp) {
      inp.addEventListener('input', function () { var c = inp.getAttribute('data-recv'); var it = r.items.filter(function (x) { return x.code === c; })[0]; var sel = document.querySelector('[data-reason="' + c + '"]'); sel.style.display = Number(inp.value) < it.sent ? '' : 'none'; });
    });
    var go = document.getElementById('tr-go');
    if (go && mode === 'dispatch') go.onclick = function () {
      var sent = {}; document.querySelectorAll('[data-sent]').forEach(function (x) { sent[x.getAttribute('data-sent')] = Number(x.value) || 0; });
      go.disabled = true; api('dispatchTransfer', { toNo: r.no, sent: sent }).then(function (d) { closeModal(); toast(r.no + ' dispatched · ' + n0(d.dispatched[0].qty) + ' stems', 'ok'); vTransfers(); }).catch(function (e) { go.disabled = false; toast(e.message, 'err'); });
    };
    if (go && mode === 'receive') go.onclick = function () {
      var lines = {}; document.querySelectorAll('[data-recv]').forEach(function (x) { var c = x.getAttribute('data-recv'); lines[c] = { recv: x.value === '' ? '' : Number(x.value), reason: document.querySelector('[data-reason="' + c + '"]').value }; });
      go.disabled = true; api('receiveTransfer', { toNo: r.no, lines: lines }).then(function (d) { closeModal(); toast(r.no + ' ' + d.status.toLowerCase() + ' · ' + n0(d.received) + ' of ' + n0(d.sent) + ' stems', d.status === 'Short' ? '' : 'ok'); vTransfers(); }).catch(function (e) { go.disabled = false; toast(e.message, 'err'); });
    };
    var cb = document.getElementById('tr-cancel');
    if (cb) cb.onclick = function () { cb.disabled = true; api('cancelTransfer', { toNo: r.no }).then(function () { closeModal(); toast(r.no + ' cancelled'); vTransfers(); }).catch(function (e) { cb.disabled = false; toast(e.message, 'err'); }); };
  }
  function trDispatchAll() {
    var R = S.data.trReg, q = 0; R.drafts.forEach(function (r) { q += r.planned; });
    modal('Dispatch all drafts', '<p>' + R.drafts.length + ' transfer orders, ' + n0(q) + ' stems at planned qty. Hub SOH reduces now.</p>', '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="do-tr-all">Dispatch</button>');
    document.getElementById('do-tr-all').onclick = function () {
      this.disabled = true;
      api('dispatchTransfer', { toNos: R.drafts.map(function (r) { return r.no; }) }).then(function (d) { closeModal(); toast(d.dispatched.length + ' transfers dispatched', 'ok'); vTransfers(); }).catch(function (e) { closeModal(); toast(e.message, 'err'); });
    };
  }
  function trRegCsv() {
    var R = S.data.trReg, rows = [];
    R.rows.forEach(function (r) { r.items.forEach(function (i) { rows.push([r.no, r.date, r.from, r.to, r.status, i.code, i.name, i.planned, i.sent === null ? '' : i.sent, i.recv === null ? '' : i.recv, i.variance === null ? '' : i.variance, i.reason, i.value === null ? '' : i.value, r.refill,
      r.poNo, r.poStatus, i.poDisp === null || i.poDisp === undefined ? '' : i.poDisp, i.poRecv === null || i.poRecv === undefined ? '' : i.poRecv]); }); });
    csv('Transfer_Register_' + R.from + '_' + R.to + '.csv', ['TO No', 'Transfer Date', 'From', 'To', 'Status', 'Item No', 'Description', 'Planned Qty', 'Sent Qty', 'Received Qty', 'Variance', 'Reason', 'Value', 'Refill', 'PO No', 'PO Status', 'PO Dispatched', 'PO GRN Qty'], rows);
  }

  // ------------------------------------------------------------ PO tool link (no API: copy / upload)
  function poCls(st) { st = String(st || '').toUpperCase(); return /^(RECEIVED|CLOSED)$/.test(st) ? 'c-grn' : /PARTIAL/.test(st) ? 'c-amb' : /CANCEL/.test(st) ? 'c-red' : st ? 'c-blu' : 'c-gry'; }
  function poLines(r) { var useSent = r.status !== 'Draft'; return r.items.map(function (i) { return [i.code, useSent ? (i.sent || 0) : i.planned, i.name]; }).filter(function (x) { return x[1] > 0; }); }
  function poCsvText(r) { return 'itemNumber,quantity\r\n' + poLines(r).map(function (x) { return x[0] + ',' + x[1]; }).join('\r\n') + '\r\n'; }
  function trPo(no) {
    var r = trFind(no), R = S.data.trReg, P = R.po || {}; if (!r) return;
    var ls = poLines(r), q = 0; ls.forEach(function (x) { q += x[1]; });
    var buyer = (P.fac || {})[r.to] || '', fld = function (label, v, key) { return '<div class="kpi" style="min-width:150px"><span>' + label + '</span><b style="font-size:15px;word-break:break-all">' + esc(v || '–') + '</b>' + (v ? '<small><a href="#" data-act="po-copy" data-k="' + key + '">Copy</a></small>' : '<small class="t-red">Not mapped – add it in Locations → PO Facility</small>') + '</div>'; };
    var dmy = r.date.split('-').reverse().join('-');
    modal('PO for tool · ' + esc(r.no) + ' · ' + esc(r.to),
      '<p class="note">In the PO tool: <b>Purchase orders → Bulk CSV</b>. Choose the buyer and supplier below, set the expected date, paste the TO number in Notes, then paste or upload the lines and create the PO. One PO per store.</p>' +
      '<div class="kpis">' + fld('Buyer (store)', buyer, 'buyer') + fld('Supplier (hub)', P.hubFac, 'sup') + fld('Expected delivery', dmy, 'date') + fld('Notes', r.no, 'note') + '</div>' +
      '<p style="margin:6px 0 4px;font-size:13px"><b>' + ls.length + ' lines · ' + n0(q) + ' stems</b> <span class="t-mut">(' + (r.status === 'Draft' ? 'requested qty' : 'sent qty') + ')</span></p>' +
      '<textarea class="inp" id="po-txt" readonly style="width:100%;height:140px;font-family:monospace;font-size:12px">' + esc(poCsvText(r)) + '</textarea>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn pri" data-act="po-copy" data-k="lines">Copy lines</button><button class="btn" data-act="po-dl">Download CSV</button><a class="btn" href="' + esc(P.url || '#') + '" target="_blank" rel="noopener">Open PO tool</a></div>' +
      '<div class="bar" style="margin-top:14px;padding:10px 0 0;border:0;border-top:1px solid var(--line);box-shadow:none;border-radius:0"><label class="field">PO number the tool gave (e.g. PO-6D069ED9)<input class="inp" id="po-no" maxlength="40" value="' + esc(r.poNo) + '" placeholder="e.g. PO-…"></label><button class="btn" id="po-save">Save PO number</button></div>' +
      '<p class="note">Item codes are sent as <b>itemNumber</b> (RMT code). Saving the PO number links the PO exactly; without it the procurement sync links it by store and date (one transfer per store per day).</p>',
      '<button class="btn" data-act="close">Close</button>');
    document.querySelector('#modal .modal').classList.add('wide');
    S.poCur = { no: r.no, buyer: buyer, sup: P.hubFac, date: dmy, note: r.no, lines: poCsvText(r), file: 'PO_' + r.no + '_' + (buyer || r.to).replace(/[^A-Za-z0-9-]+/g, '') + '.csv' };
    document.getElementById('po-save').onclick = function () {
      var b = this; b.disabled = true;
      api('setPoNo', { toNo: r.no, poNo: document.getElementById('po-no').value }).then(function (d) { toast(d.poNo ? r.no + ' linked to ' + d.poNo : 'PO number cleared', 'ok'); closeModal(); vTransfers(); }).catch(function (e) { b.disabled = false; toast(e.message, 'err'); });
    };
  }
  function poSyncModal() {
    var P = (S.data.trReg || {}).po || (S.data.control || {}).po || {};
    modal('Procurement sync', '<p class="note">In the PO tool open <b>Reports → SO Transactions</b>, tick all stores, choose the last 7 days, generate and download. Upload that file here. FNP Flower keeps the store-transfer POs (supplier ' + esc(P.hubFac || 'hub') + '), links them to transfers and updates dispatched and GRN qty' + (P.source === 'PO tool' ? ', and posts the store receipts' : '') + '.</p>' +
      '<div class="drop"><b>Upload Excel or CSV</b><br><input type="file" accept=".xlsx,.xls,.csv" data-act="up-po" aria-label="SO Transactions report"></div><div id="up-po-res"></div>', '<button class="btn" data-act="close">Close</button>');
  }

  // ------------------------------------------------------------ Vendor GRN & rejection
  // ---- GRN summary & rejection tracker (sub tabs)
  function fillChip(o) { if (!o.ord) return o.dq ? '<span class="chip c-blu" title="Received without order">No order</span>' : '<span class="zero">–</span>'; var f = o.dq / o.ord;
    return '<span class="chip ' + (f > 1.005 ? 'c-blu' : f >= 0.95 ? 'c-grn' : f >= 0.8 ? 'c-amb' : 'c-red') + '" title="Received ' + n0(o.dq) + ' of ' + n0(o.ord) + ' ordered">' + (f * 100).toFixed(1) + '%</span>'; }
  function drawGrnSummary() {
    var u = S.ui.grn, d = S.data.grnSum;
    S.ui.grnsum = S.ui.grnsum || { q: '' }; var sq = S.ui.grnsum.q; u.scls = u.scls || '';
    var tot = { ftd: { ord: 0, dq: 0, acc: 0, rej: 0 }, mtd: { ord: 0, dq: 0, acc: 0, rej: 0 } };
    d.classes.forEach(function (c) { ['ftd', 'mtd'].forEach(function (k) { ['ord', 'dq', 'acc', 'rej'].forEach(function (f) { tot[k][f] += c[k][f]; }); }); });
    var items = d.items.filter(function (i) { return (!u.scls || i.prio === u.scls) && (!sq || i.name.toLowerCase().indexOf(sq.toLowerCase()) >= 0); })
      .sort(function (a, b) { var fa = a.mtd.ord ? a.mtd.dq / a.mtd.ord : 9, fb = b.mtd.ord ? b.mtd.dq / b.mtd.ord : 9; return fa - fb || b.mtd.ord - a.mtd.ord; });
    var fr = function (o) { return o.ord ? (o.dq / o.ord * 100).toFixed(1) + '%' : '–'; };
    var q3 = function (o) { return '<td class="r">' + (o.ord ? n0(o.ord) : '<span class="zero">–</span>') + '</td><td class="r">' + (o.dq ? n0(o.dq) : '<span class="zero">–</span>') + '</td><td class="c">' + fillChip(o) + '</td>'; };
    var tools = '<label class="field" style="flex-direction:row;align-items:center;gap:6px">Location<select class="inp" id="g-sum-loc"><option value="">All</option>' + (d.locations || []).map(function (l) { return '<option ' + (u.sloc === l ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field" style="flex-direction:row;align-items:center;gap:6px">FTD date<input class="inp" type="date" id="g-sum-date" value="' + esc(d.date) + '"></label>' + (S.profile.fields.export ? '<button class="btn" data-act="g-sum-exp">Export Excel</button>' : '');
    var miss = d.missing || [];
    var warn = miss.length ? '<div class="status-box warn"><b>No order qty for ' + miss.length + ' receiving day' + (miss.length > 1 ? 's' : '') + '</b> (' + esc(miss.slice(0, 8).map(function (x) { var p = x.split(' '); return fmtD(p[0]) + ' ' + x.slice(11); }).join(' · ')) + (miss.length > 8 ? ' …' : '') + '). ' +
      'Fill rate needs the ordered qty: import the vendor orders' + (isSuper() ? ' in <a href="#setup">Stores &amp; data → Historical data import</a>' : ' (super user, Stores &amp; data)') + ', approve the ordering plan for the day, or enter the PR qty on the GRN lines. Received stems are counted already.</div>' : '';
    var dayRows = (d.days || []).map(function (y) { return '<tr><td>' + esc(fmtD(y.date)) + '</td><td>' + esc(y.location) + '</td><td class="r">' + (y.ord ? n0(y.ord) : '<span class="t-amb">No order</span>') + '</td><td class="r">' + n0(y.received) + '</td><td class="c">' + fillChip({ ord: y.ord, dq: y.received }) + '</td><td class="t-mut">' + (y.prLines ? 'GRN PR qty' + (y.planSkus ? ' + plan' : '') : y.planSkus ? 'Vendor order plan' : '–') + '</td></tr>'; });
    var body = '<div class="bar">' + grnTabs() + '<span class="t-mut" style="font-size:12px">FTD ' + esc(fmtD(d.date)) + ' · MTD ' + esc(fmtD(d.mtdFrom)) + ' to ' + esc(fmtD(d.date)) + (d.location ? ' · ' + esc(d.location) : ' · all receiving locations') + '</span></div>' + warn +
      kp([['Fill rate · FTD', fr(tot.ftd), n0(tot.ftd.dq) + ' received of ' + n0(tot.ftd.ord) + ' ordered'], ['Fill rate · MTD', fr(tot.mtd), n0(tot.mtd.dq) + ' received of ' + n0(tot.mtd.ord) + ' ordered'],
        ['Rejected · MTD', n0(tot.mtd.rej), tot.mtd.dq ? (tot.mtd.rej / tot.mtd.dq * 100).toFixed(1) + '% of received' : ''], ['Accepted to stock · MTD', n0(tot.mtd.acc), '']]) +
      '<section class="card"><div class="hd"><h2>Priority class fill rate</h2></div><div class="tw"><table class="t"><thead><tr><th>Priority class</th><th class="r">SKUs</th><th class="r">FTD ordered</th><th class="r">FTD received</th><th class="c">FTD fill</th><th class="r">MTD ordered</th><th class="r">MTD received</th><th class="c">MTD fill</th></tr></thead><tbody>' +
      d.classes.map(function (c) { return '<tr><td><b style="font-weight:500">' + esc(c.cls) + '</b></td><td class="r">' + c.skus + '</td>' + q3(c.ftd) + q3(c.mtd) + '</tr>'; }).join('') +
      '<tr class="sum"><td>Total</td><td class="r">' + d.items.length + '</td>' + q3(tot.ftd) + q3(tot.mtd) + '</tr></tbody></table></div></section>' +
      '<div class="bar"><select class="inp" data-act="g-sum-cls" aria-label="Class"><option value="">All classes</option>' + ['Top 30', '30 to 50', '51 to 100', 'Above 100'].map(function (x) { return '<option ' + (u.scls === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
      '<input class="inp" type="search" placeholder="Search flower" data-act="grnsum-q" value="' + esc(sq) + '"><span class="t-mut" style="font-size:12px">Lowest MTD fill first</span></div>' +
      '<section class="card"><div class="hd"><h2>Item wise fill rate</h2><span class="t-mut" style="font-size:12px">' + items.length + ' flowers</span></div><div class="tw"><table class="t"><thead><tr><th>Flower</th><th>Priority class</th><th class="r">FTD ordered</th><th class="r">FTD received</th><th class="c">FTD fill</th><th class="r">MTD ordered</th><th class="r">MTD received</th><th class="c">MTD fill</th><th class="r">MTD rejected</th></tr></thead><tbody>' +
      (items.length ? items.map(function (i) { return '<tr><td>' + nm(i.name) + '</td><td>' + esc(i.prio) + '</td>' + q3(i.ftd) + q3(i.mtd) + '<td class="r ' + (i.mtd.rej ? 't-red' : '') + '">' + (i.mtd.rej ? n0(i.mtd.rej) : '<span class="zero">–</span>') + '</td></tr>'; }).join('') : '<tr><td colspan="9" class="empty">No orders or GRNs this month.</td></tr>') +
      '</tbody></table></div></section>' +
      (dayRows.length ? '<section class="card"><div class="hd"><h2>By receiving day</h2><span class="t-mut" style="font-size:12px">Where the ordered qty comes from</span></div><div class="tw"><table class="t"><thead><tr><th>Date</th><th>Location</th><th class="r">Ordered</th><th class="r">Received</th><th class="c">Fill</th><th>Order source</th></tr></thead><tbody>' + dayRows.join('') + '</tbody></table></div></section>' : '') +
      '<p class="note">Fill rate = received (DO qty) ÷ ordered. Ordered qty per day, location and flower = the PR / order qty on the GRN lines; where a line has none, the vendor order of that day (imported vendor orders: AUH lines → Abu Dhabi, DXB lines → ' + esc(S.settings.hub) + '; plans approved in the app → ' + esc(S.settings.hub) + ').</p>';
    shell('grn', tools, body);
  }
  function grnSumExport() {
    var d = S.data.grnSum, r1 = function (v) { return Math.round(v * 10) / 10; }, pc = function (o) { return o.ord ? r1(o.dq / o.ord * 100) : ''; };
    xlsxOut('GRN_Fill_Rate_' + d.date, [
      { name: 'Item wise', head: ['Item No', 'Description', 'Priority Class', 'FTD Ordered', 'FTD Received', 'FTD Rejected', 'FTD Fill %', 'MTD Ordered', 'MTD Received', 'MTD Rejected', 'MTD Fill %'],
        rows: d.items.map(function (i) { return [i.code, i.name, i.prio, r1(i.ftd.ord), i.ftd.dq, i.ftd.rej, pc(i.ftd), r1(i.mtd.ord), i.mtd.dq, i.mtd.rej, pc(i.mtd)]; }) },
      { name: 'Priority class', head: ['Priority Class', 'SKUs', 'FTD Ordered', 'FTD Received', 'FTD Fill %', 'MTD Ordered', 'MTD Received', 'MTD Fill %'],
        rows: d.classes.map(function (c) { return [c.cls, c.skus, r1(c.ftd.ord), c.ftd.dq, pc(c.ftd), r1(c.mtd.ord), c.mtd.dq, pc(c.mtd)]; }) },
      { name: 'By day', head: ['Date', 'Location', 'Ordered', 'Received', 'Fill %', 'Order source'],
        rows: (d.days || []).map(function (y) { return [y.date, y.location, r1(y.ord), y.received, y.ord ? r1(y.received / y.ord * 100) : '', y.prLines ? 'GRN PR qty' + (y.planSkus ? ' + plan' : '') : y.planSkus ? 'Vendor order plan' : 'No order']; }) }]);
  }
  function drawRejTracker() {
    var u = S.ui.grn, d = S.data.rej, f = S.profile.fields, st = S.data.grnSetup;
    var rj = 0, val = 0, open = 0; d.rows.forEach(function (x) { rj += x.rejected; val += x.value || 0; if (x.refill === 'Open') open++; });
    var stc = { 'Open': 'c-amb', 'Received': 'c-grn', 'No refill': 'c-gry', 'Cancelled': 'c-gry' };
    var tools = S.profile.fields.export ? '<button class="btn" data-act="g-rej-exp">Export Excel</button>' : '';
    var body = '<div class="bar">' + grnTabs() + '</div>' +
      '<form class="bar" id="f-rej"><label class="field">From<input class="inp" type="date" name="from" value="' + esc(d.from) + '"></label><label class="field">To<input class="inp" type="date" name="to" value="' + esc(d.to) + '"></label>' +
      '<label class="field">Vendor<select class="inp" name="vendor"><option value="">All</option>' + st.vendors.map(function (v) { return '<option ' + (u.rv === v ? 'selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field">Reason<select class="inp" name="reason"><option value="">All</option>' + d.reasons.map(function (v) { return '<option ' + (u.rr === v ? 'selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field">Refill<select class="inp" name="status"><option value="">All</option>' + ['Open', 'Received', 'No refill'].map(function (v) { return '<option ' + (u.rs === v ? 'selected' : '') + '>' + v + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn pri" type="submit">Apply</button></form>' +
      kp([['Rejected stems', n0(rj), d.rows.length + ' lines'], ['Rejection %', d.doQty ? (rj / d.doQty * 100).toFixed(1) + '%' : '–', 'of ' + n0(d.doQty) + ' delivered'], ['Open refills', open, 'vendor to replace']].concat(f.Value ? [['Rejected value', n0(val), '']] : [])) +
      tbl([['Date'], ['GRN'], ['Vendor'], ['Location'], ['Flower'], ['DO', 1], ['Rejected', 1], ['Rej %', 1], ['Reason'], ['Refill'], ['']],
        d.rows.map(function (x) { return '<tr>' + td(esc(fmtD(x.date))) + td(esc(x.grnNo)) + td(esc(x.vendor)) + td(esc(x.loc)) + td(nm(x.name)) + td(n0(x.doQty), 1) + td('<b>' + n0(x.rejected) + '</b>', 1, 't-red') + td(x.doQty ? (x.rejected / x.doQty * 100).toFixed(1) + '%' : '–', 1) +
          td(esc(x.reason)) + td('<span class="chip ' + (stc[x.refill] || 'c-gry') + '">' + esc(x.refill) + '</span>' + (x.refillDate ? ' <small class="t-mut">' + esc(fmtD(x.refillDate)).slice(0, 6) + '</small>' : '')) +
          td(d.can.refill && x.refill === 'Open' ? '<button class="btn sm" data-act="g-refill" data-g="' + esc(x.grnNo) + '" data-c="' + esc(x.code) + '" data-s="Received">Mark received</button>' : d.can.refill && x.refill === 'Received' ? '<button class="btn sm" data-act="g-refill" data-g="' + esc(x.grnNo) + '" data-c="' + esc(x.code) + '" data-s="Open">Reopen</button>' : '') + '</tr>'; }), 'No rejections in this period.');
    shell('grn', tools, body);
  }
  function rejExport() {
    var d = S.data.rej;
    xlsxOut('Rejection_Tracker_' + d.from + '_' + d.to, [{ name: 'Rejections', head: ['Date', 'GRN No', 'DO No', 'Vendor', 'Location', 'Item No', 'Description', 'DO Qty', 'Rejected', 'Rejection %', 'Reason', 'Refill', 'Refill Date', 'Rejected Value'],
      rows: d.rows.map(function (x) { return [x.date, x.grnNo, x.doNo, x.vendor, x.loc, x.code, x.name, x.doQty, x.rejected, x.doQty ? Math.round(x.rejected / x.doQty * 1000) / 10 : '', x.reason, x.refill, x.refillDate, x.value === null ? '' : x.value]; }) }]);
  }

  function grnBlank() { return { h: { date: S.data.grnSetup.today, receivedAt: S.data.grnSetup.now || '', stock: 'add', location: S.data.grnSetup.locations[0] || '', vendor: '', doNo: '', prNo: '', type: 'Standing order', note: '' }, lines: [] }; }
  // v3.0 line maths: received = pack × packs + loose (unless stems typed directly); rejected = packs × pack + stems; order used = edited, else default
  function gN(v) { return v === '' || v === undefined || v === null ? null : Number(v) || 0; }
  function gRecv(l) { var p = gN(l.packs), lo = gN(l.loose); if (!l.direct && (p || lo)) return Math.round((gN(l.pack) || 0) * (p || 0) + (lo || 0)); return gN(l.doQty); }
  function gRej(l) { var rp = gN(l.rejPacks), rs = gN(l.rejStems); if (rp || rs) return Math.round((gN(l.pack) || 0) * (rp || 0) + (rs || 0)); return Number(l.rejected) || 0; }
  function gOrd(l) { var e = gN(l.ordEdit); return e !== null ? e : Number(l.pr) || 0; }
  function gVar(l) { var r = gRecv(l), o = gOrd(l); if (r === null || !o) return null; return { d: r - o, p: (r - o) / o, k: r > o ? 'over' : r < o ? 'short' : 'exact' }; }
  function gVarChip(v) { if (!v) return '<span class="t-mut">–</span>'; var cls = v.k === 'over' ? 'c-amb' : v.k === 'short' ? 'c-red' : 'c-grn', lab = v.k === 'over' ? 'Over' : v.k === 'short' ? 'Short' : 'Exact';
    return '<span class="chip ' + cls + '" title="Received − order">' + lab + (v.d ? ' ' + (v.d > 0 ? '+' : '') + n0(v.d) + ' (' + (v.p > 0 ? '+' : '') + (v.p * 100).toFixed(0) + '%)' : '') + '</span>'; }
  function grnSave() { store('ih_grn_draft', { h: S.ui.grn.h, lines: S.ui.grn.lines }); }
  function vGrn() {
    loading('grn');
    api('grnSetup').then(function (st) {
      S.data.grnSetup = st;
      var u = S.ui.grn = S.ui.grn || { tab: st.can.post ? 'new' : 'register', q: '', from: '', to: '', location: '', vendor: '' };
      if (!u.h) { var dr = store('ih_grn_draft'); var b = dr || grnBlank(); u.h = b.h; u.lines = b.lines; }
      if (!st.can.post && u.tab === 'new') u.tab = 'register';
      if (u.tab === 'summary') return api('grnSummary', { date: u.sdate || '', location: u.sloc || '' }).then(function (d) { S.data.grnSum = d; drawGrn(); });
      if (u.tab === 'reject') return api('rejections', { from: u.rf || '', to: u.rt || '', vendor: u.rv || '', reason: u.rr || '', status: u.rs || '' }).then(function (d) { S.data.rej = d; u.rf = d.from; u.rt = d.to; drawGrn(); });
      if (u.tab === 'register') return api('grns', { from: u.from, to: u.to, location: u.location, vendor: u.vendor }).then(function (d) { S.data.grnReg = d; u.from = d.from; u.to = d.to; drawGrn(); });
      drawGrn();
    }).catch(function (e) { fail('grn', e); });
  }
  function grnTabs() {
    var u = S.ui.grn, st = S.data.grnSetup;
    return '<div class="seg" role="tablist">' + (st.can.post ? '<button class="' + (u.tab === 'new' ? 'on' : '') + '" data-act="g-tab" data-v="new">New GRN</button>' : '') +
      '<button class="' + (u.tab === 'register' ? 'on' : '') + '" data-act="g-tab" data-v="register">GRN register</button>' +
      '<button class="' + (u.tab === 'summary' ? 'on' : '') + '" data-act="g-tab" data-v="summary">GRN summary</button>' +
      '<button class="' + (u.tab === 'reject' ? 'on' : '') + '" data-act="g-tab" data-v="reject">Rejection tracker</button></div>';
  }
  function drawGrn() { var t = S.ui.grn.tab; if (t === 'new') drawGrnNew(); else if (t === 'summary') drawGrnSummary(); else if (t === 'reject') drawRejTracker(); else drawGrnReg(); }
  function gTot(lines) {
    var t = { pr: 0, dq: 0, rj: 0, prDo: 0, over: 0, short: 0 };
    lines.forEach(function (l) { var dq = gRecv(l) || 0, o = gOrd(l), v = gVar(l); t.pr += o; t.dq += dq; t.rj += gRej(l); if (o) t.prDo += dq; if (v && v.k === 'over') t.over++; if (v && v.k === 'short') t.short++; });
    t.acc = t.dq - t.rj; t.rate = t.dq ? t.rj / t.dq : null; t.fill = t.pr ? t.prDo / t.pr : null; return t;
  }
  function pct(v) { return v === null || v === undefined ? '–' : (v * 100).toFixed(1) + '%'; }
  function drawGrnNew() {
    var u = S.ui.grn, st = S.data.grnSetup, h = u.h, t = gTot(u.lines);
    if (!h.receivedAt) h.receivedAt = st.now || '';
    var std = {}; st.skus.forEach(function (x) { std[x.code] = x.pack || 0; });
    var idx = u.lines.map(function (l, i) { return i; }).filter(function (i) { return !u.q || u.lines[i].name.toLowerCase().indexOf(u.q.toLowerCase()) >= 0; });
    var reasonSel = function (l, i) { return '<select class="inp" data-act="g-reason" data-i="' + i + '" aria-label="Reason" style="height:30px;' + (gRej(l) > 0 ? '' : 'visibility:hidden') + '"><option value="">Reason…</option>' + st.reasons.map(function (r) { return '<option ' + (l.reason === r ? 'selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>'; };
    var numIn = function (k, i, v, w, ph) { return '<input class="inp num" style="width:' + (w || 72) + 'px;height:30px" type="number" inputmode="numeric" min="0" step="1" data-act="g-f" data-k="' + k + '" data-i="' + i + '" value="' + (v === '' || v === undefined || v === null ? '' : v) + '"' + (ph !== undefined && ph !== '' ? ' placeholder="' + ph + '"' : '') + ' aria-label="' + k + '">'; };
    var ordCell = function (l, i, w) { var e = gN(l.ordEdit), ch = e !== null && e !== Math.round(Number(l.pr) || 0);
      return numIn('ordEdit', i, l.ordEdit, w || 72, l.pr ? Math.round(l.pr) : '') + (ch ? '<input class="inp" style="display:block;width:' + ((w || 72) + 50) + 'px;height:28px;margin-top:4px;font-size:12px" data-act="g-t" data-k="ordReason" data-i="' + i + '" placeholder="Reason *" value="' + esc(l.ordReason || '') + '">' : ''); };
    var packCell = function (l, i, w) { var chg = st.can.savePack && gN(l.pack) && gN(l.pack) !== (std[l.code] || 0);
      return numIn('pack', i, l.pack, w || 60) + (chg ? '<button class="btn sm" style="display:block;margin-top:4px" data-act="g-packstd" data-i="' + i + '" title="Save as the standard pack size of this flower">Set standard</button>' : ''); };
    var recvCell = function (l, i, w) { var r = gRecv(l), viaPack = !l.direct && (gN(l.packs) || gN(l.loose));
      return numIn('doQty', i, viaPack ? r : l.doQty, w || 76) + (viaPack ? '<div class="t-mut" style="font-size:11px">' + n0(gN(l.pack) || 0) + ' × ' + n0(gN(l.packs) || 0) + (gN(l.loose) ? ' + ' + n0(gN(l.loose)) : '') + '</div>' : l.direct && (gN(l.packs) || gN(l.loose)) ? '<button class="btn sm" data-act="g-usepack" data-i="' + i + '" title="Use pack size × packs again">Use packs</button>' : ''); };
    var tools = '<button class="btn" data-act="g-clear">Clear</button><button class="btn pri" data-act="g-post">Post GRN</button>';
    var f = function (label, html) { return '<label class="field">' + label + html + '</label>'; };
    var body = '<div class="bar">' + grnTabs() + '<span class="t-mut" style="font-size:12px">Draft saves on this device as you type</span></div>' +
      '<section class="card"><div class="bd grn-head">' +
      f('Receipt date *' + (st.backDays ? ' <span class="t-mut" style="font-weight:400">(up to ' + st.backDays + ' day' + (st.backDays > 1 ? 's' : '') + ' back)</span>' : ''), '<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><input class="inp" style="width:100%" type="date" data-act="g-h" data-k="date" min="' + esc(grnMinDate(st)) + '" max="' + esc(grnMaxDate(st)) + '" value="' + esc(h.date) + '">' +
        '<button type="button" class="btn sm' + (h.date === st.today ? ' pri' : '') + '" data-act="g-day" data-v="' + esc(st.today) + '">Today</button>' + (st.fwdDays ? '<button type="button" class="btn sm' + (h.date === grnMaxDate(st) ? ' pri' : '') + '" data-act="g-day" data-v="' + esc(grnMaxDate(st)) + '">D+1</button>' : '') + '</span>') +
      f('Received at *', '<input class="inp" type="datetime-local" data-act="g-h" data-k="receivedAt" max="' + esc(st.now || '') + '" value="' + esc(h.receivedAt || '') + '">') +
      f('Stock', '<select class="inp" data-act="g-h" data-k="stock">' + [['add', 'Add accepted stems to stock'], ['none', 'Record only (no stock change)']].map(function (o) { return '<option value="' + o[0] + '" ' + ((h.stock || 'add') === o[0] ? 'selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>') +
      (h.date && h.date > st.today ? '<p class="note" style="margin:0;grid-column:1/-1">D+1 receipt: booked for ' + esc(fmtD(h.date)) + ' (GRN summary and fill rate of that day).</p>' : '') +
      f('Receiving location *', '<select class="inp" data-act="g-h" data-k="location">' + st.locations.map(function (l) { return '<option ' + (l === h.location ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>') +
      f('Vendor *', '<input class="inp" list="g-vendors" data-act="g-h" data-k="vendor" value="' + esc(h.vendor) + '" placeholder="Select or type"><datalist id="g-vendors">' + st.vendors.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>') +
      f('DO / invoice no. *', '<input class="inp" data-act="g-h" data-k="doNo" value="' + esc(h.doNo) + '">') +
      f('PR no.', '<input class="inp" data-act="g-h" data-k="prNo" value="' + esc(h.prNo) + '">') +
      f('Order type', '<select class="inp" data-act="g-h" data-k="type">' + ['Standing order', 'Adhoc order', 'Refill'].map(function (x) { return '<option ' + (x === h.type ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>') +
      '</div></section>' +
      '<div class="bar"><button class="btn" data-act="g-load">' + (h.type === 'Refill' ? 'Load open refills' : 'Load vendor order lines') + '</button>' +
      '<input class="inp" list="g-skus" id="g-add" placeholder="Add a flower…" style="min-width:240px"><datalist id="g-skus">' + st.skus.map(function (x) { return '<option value="' + esc(x.name) + '">'; }).join('') + '</datalist><button class="btn" data-act="g-add">Add</button>' +
      (u.lines.length ? '<button class="btn sm" data-act="g-fill">Received = order for blanks</button><input class="inp" type="search" placeholder="Search lines" data-act="grn-q" value="' + esc(u.q) + '">' : '') + '</div>' +
      '<div class="kpis kmini">' + [['Lines', u.lines.length], ['Ordered', n0(t.pr)], ['Received', n0(t.dq)], ['Variance', (t.dq - t.pr > 0 ? '+' : '') + n0(t.dq - t.pr)], ['Over / short lines', t.over + ' / ' + t.short], ['Rejected', n0(t.rj)], ['Accepted (to SOH)', n0(t.acc)], ['Fill rate', pct(t.fill)]]
        .map(function (x) { return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
      (u.lines.length ? '<section class="card table-count"><div class="tw"><table class="t"><thead><tr><th>Flower</th><th class="r" title="Vendor order for the receipt date">Ordered</th><th title="Change only when the vendor confirmed a different qty (reason needed)">Edited order</th><th title="Stems per pack">Pack</th><th>Packs</th><th>Loose</th><th title="Pack × packs + loose, or type stems directly">Received</th><th>Rej. packs</th><th>Rej. stems</th><th class="r">Accepted</th><th>Received vs order</th><th>Reason</th><th>Refill</th><th></th></tr></thead><tbody>' +
        idx.map(function (i) { var l = u.lines[i], r = gRecv(l), rj = gRej(l);
          return '<tr><td>' + nm(l.name) + '</td><td class="r">' + (l.pr ? n0(l.pr) : '–') + '</td><td>' + ordCell(l, i, 64) + '</td><td>' + packCell(l, i, 56) + '</td><td>' + numIn('packs', i, l.packs, 52) + '</td><td>' + numIn('loose', i, l.loose, 52) + '</td>' +
            '<td>' + recvCell(l, i, 68) + '</td><td>' + numIn('rejPacks', i, l.rejPacks, 52) + '</td><td>' + numIn('rejStems', i, l.rejStems !== undefined && l.rejStems !== '' ? l.rejStems : (l.rejected || ''), 56) + '</td>' +
            '<td class="r"><b>' + (r === null ? '–' : n0(r - rj)) + '</b>' + (rj ? '<div class="t-red" style="font-size:11px">−' + n0(rj) + ' rej.</div>' : '') + '</td><td>' + gVarChip(gVar(l)) + '</td><td>' + reasonSel(l, i) + '</td>' +
            '<td><input type="checkbox" data-act="g-refill" data-i="' + i + '" ' + (l.refill !== false ? 'checked' : '') + ' ' + (rj > 0 ? '' : 'disabled') + ' aria-label="Refill"></td>' +
            '<td><button class="btn sm" data-act="g-del" data-i="' + i + '" aria-label="Remove line">×</button></td></tr>'; }).join('') +
        '<tr class="tot"><td><b>Total</b></td><td class="r"><b>' + n0(u.lines.reduce(function (a, l) { return a + (Number(l.pr) || 0); }, 0)) + '</b></td><td class="r"><b>' + n0(t.pr) + '</b></td><td colspan="3"></td><td class="r"><b>' + n0(t.dq) + '</b></td><td colspan="2" class="r t-red">' + (t.rj ? '−' + n0(t.rj) : '') + '</td><td class="r"><b>' + n0(t.acc) + '</b></td><td>' + gVarChip(t.pr ? { d: t.dq - t.pr, p: (t.dq - t.pr) / t.pr, k: t.dq > t.pr ? 'over' : t.dq < t.pr ? 'short' : 'exact' } : null) + '</td><td colspan="3"></td></tr>' +
        '</tbody></table></div></section>' +
        '<div class="cards">' + idx.map(function (i) { var l = u.lines[i], r = gRecv(l), rj = gRej(l);
          return '<div class="ccard"><div class="top2">' + img(l.img, l.name) + '<div style="flex:1"><b>' + esc(l.name) + '</b><div class="t-mut" style="font-size:12px">Ordered ' + (l.pr ? n0(l.pr) : '–') + ' · accepted ' + (r === null ? '–' : n0(r - rj)) + '</div><div style="margin-top:4px">' + gVarChip(gVar(l)) + '</div></div><button class="btn sm" data-act="g-del" data-i="' + i + '" aria-label="Remove">×</button></div>' +
            '<div class="g2"><label class="field">Pack (stems)' + packCell(l, i, 90) + '</label><label class="field">No. of packs' + numIn('packs', i, l.packs, 90) + '</label></div>' +
            '<div class="g2"><label class="field">Loose stems' + numIn('loose', i, l.loose, 90) + '</label><label class="field">Received stems' + recvCell(l, i, 90) + '</label></div>' +
            '<div class="g2"><label class="field">Rejected packs' + numIn('rejPacks', i, l.rejPacks, 90) + '</label><label class="field">Rejected stems' + numIn('rejStems', i, l.rejStems !== undefined && l.rejStems !== '' ? l.rejStems : (l.rejected || ''), 90) + '</label></div>' +
            '<div class="g2"><label class="field">Edited order' + ordCell(l, i, 90) + '</label>' + (rj > 0 ? '<div>' + reasonSel(l, i) + '<label style="display:flex;gap:6px;align-items:center;font-size:13px;margin-top:6px"><input type="checkbox" data-act="g-refill" data-i="' + i + '" ' + (l.refill !== false ? 'checked' : '') + '> Vendor to refill</label></div>' : '<span></span>') + '</div></div>'; }).join('') + '</div>'
        : '<section class="card"><div class="empty" style="padding:28px">Load the vendor order lines or add flowers one by one, then enter packs (or stems) received and any rejected stems.</div></section>') +
      '<p class="note calc">Ordered = the vendor order for the receipt date (uploaded vendor order, else the approved plan). Edit it only when the vendor confirmed another qty – the edited order is then used for the fill rate and variance, and the default stays on record. Received = pack size × packs + loose stems; type stems directly for items without a fixed pack. Rejected = rejected packs × pack size + rejected stems. Accepted = received − rejected; only accepted stems go to stock, unless the receipt was already in a stock take or closing upload taken after the "received at" time. Over (amber) = more than ordered, short (red) = less than ordered. GRN exports include RMT codes.</p>';
    shell('grn', tools, body);
  }
  function grnLoad() {
    var u = S.ui.grn;
    api('grnLoad', { type: u.h.type, location: u.h.location, vendor: u.h.vendor, date: u.h.date }).then(function (r) {
      if (!r.lines.length) { toast('No ' + (u.h.type === 'Refill' ? 'open refills' : 'vendor order or plan lines') + ' for ' + u.h.date + '.', 'err'); return; }
      var have = {}; u.lines.forEach(function (l) { have[l.code] = l; });
      var added = 0;
      r.lines.forEach(function (x) { if (have[x.code]) { have[x.code].pr = x.pr; if (!have[x.code].pack && x.pack) have[x.code].pack = x.pack; } else { u.lines.push({ code: x.code, name: x.name, uom: x.uom, img: x.img, pr: x.pr, pack: x.pack || '', packs: '', loose: '', doQty: '', ordEdit: '', ordReason: '', rejPacks: '', rejStems: '', rejected: 0, reason: '', refill: true }); added++; } });
      grnSave(); drawGrn(); toast(added + ' lines loaded · ' + r.source, 'ok');
    }).catch(function (e) { toast(e.message, 'err'); });
  }
  function grnAdd() {
    var v = (document.getElementById('g-add') || {}).value || '', st = S.data.grnSetup;
    var x = st.skus.filter(function (s) { return String(s.name).toLowerCase() === v.trim().toLowerCase(); })[0];
    if (!x) { toast('Pick a flower from the list.', 'err'); return; }
    if (S.ui.grn.lines.some(function (l) { return l.code === x.code; })) { toast(x.name + ' is already in the list.'); return; }
    S.ui.grn.lines.push({ code: x.code, name: x.name, uom: x.uom, img: x.img, pr: 0, pack: x.pack || '', packs: '', loose: '', doQty: '', ordEdit: '', ordReason: '', rejPacks: '', rejStems: '', rejected: 0, reason: '', refill: true });
    grnSave(); drawGrn();
  }
  function grnPost() {
    var u = S.ui.grn, h = u.h, t = gTot(u.lines);
    var miss = [];
    if (!h.location) miss.push('receiving location'); if (!String(h.vendor).trim()) miss.push('vendor'); if (!String(h.doNo).trim()) miss.push('DO / invoice no.');
    if (miss.length) { toast('Enter the ' + miss.join(', ') + '.', 'err'); return; }
    if (!h.receivedAt) { toast('Enter the "received at" time.', 'err'); return; }
    if (!t.dq) { toast('Enter the received packs or stems for at least one line.', 'err'); return; }
    var bad = u.lines.filter(function (l) { var rj = gRej(l); return rj > (gRecv(l) || 0) || (rj > 0 && !l.reason); })[0];
    if (bad) { toast(bad.name + ': rejected needs a reason and cannot exceed the received qty.', 'err'); return; }
    var noPack = u.lines.filter(function (l) { return !l.direct && (gN(l.packs) || gN(l.rejPacks)) && !gN(l.pack); })[0];
    if (noPack) { toast(noPack.name + ': enter the pack size (stems per pack).', 'err'); return; }
    var noWhy = u.lines.filter(function (l) { var e = gN(l.ordEdit); return e !== null && e !== Math.round(Number(l.pr) || 0) && !String(l.ordReason || '').trim(); })[0];
    if (noWhy) { toast(noWhy.name + ': enter the reason for the edited order.', 'err'); return; }
    var blank = u.lines.filter(function (l) { return l.pr && gRecv(l) === null; }).length;
    modal('Post GRN', '<p><b>' + esc(h.vendor) + '</b> · DO ' + esc(h.doNo) + ' · ' + esc(h.location) + ' · ' + esc(h.date) + '</p><div class="kpis">' +
      [['Ordered', n0(t.pr)], ['Received', n0(t.dq)], ['Rejected', n0(t.rj)], ['Accepted', n0(t.acc)], ['Fill rate', pct(t.fill)]].map(function (x) { return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
      (blank ? '<p class="note">' + blank + ' PR lines have no DO qty and will be recorded as not supplied (0).</p>' : '') + '<p class="note">' + (h.stock === 'none' ? 'Record only: stock is not changed.' : n0(t.acc) + ' accepted stems are added to ' + esc(h.location) + ' stock (received ' + esc(String(h.receivedAt).replace('T', ' ')) + '), except flowers counted or uploaded after that time.') + '</p>',
      '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="do-grn">Post GRN</button>');
    document.getElementById('do-grn').onclick = function () {
      this.disabled = true;
      var lines = u.lines.map(function (l) { var viaPack = !l.direct && (gN(l.packs) || gN(l.loose));
        return { code: l.code, name: l.name, pr: l.pr || 0, pack: gN(l.pack) || 0, packs: viaPack ? gN(l.packs) || 0 : '', loose: viaPack ? gN(l.loose) || 0 : '', direct: !viaPack,
          doQty: gRecv(l) || 0, rejPacks: gN(l.rejPacks) || 0, rejStems: gN(l.rejStems) !== null ? gN(l.rejStems) : (Number(l.rejected) || 0), rejected: gRej(l),
          ordEdit: gN(l.ordEdit) === null ? '' : gN(l.ordEdit), ordReason: l.ordReason || '', reason: l.reason, refill: l.refill !== false }; });
      api('postGrn', { header: h, lines: lines }).then(function (r) {
        closeModal(); store('ih_grn_draft', null); var b = grnBlank(); b.h.location = h.location; b.h.date = h.date; u.h = b.h; u.lines = [];
        toast(r.grnNo + ' posted · ' + n0(r.accepted) + ' stems accepted, ' + n0(r.rejected) + ' rejected' + stockMsg(r.stock), 'ok'); u.tab = 'register'; vGrn();
      }).catch(function (e) { closeModal(); toast(e.message, 'err'); });
    };
  }
  function drawGrnReg() {
    var u = S.ui.grn, d = S.data.grnReg, k = d.kpi, f = S.profile.fields;
    var tools = f.export ? '<button class="btn" data-act="g-csv">Export CSV</button>' : '';
    var body = '<div class="bar">' + grnTabs() + '</div>' +
      '<form class="bar" id="f-grn-filter"><label class="field">From<input class="inp" type="date" name="from" value="' + esc(u.from) + '"></label><label class="field">To<input class="inp" type="date" name="to" value="' + esc(u.to) + '"></label>' +
      '<label class="field">Location<select class="inp" name="location"><option value="">All</option>' + d.locations.map(function (l) { return '<option ' + (u.location === l ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field">Vendor<select class="inp" name="vendor"><option value="">All</option>' + S.data.grnSetup.vendors.map(function (v) { return '<option ' + (u.vendor === v ? 'selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></label><button class="btn" type="submit">Apply</button></form>' +
      '<div class="kpis">' + [['GRNs', k.grns], ['DO qty', n0(k.doQty)], ['Rejected', n0(k.rejected)], ['Rejection %', pct(k.rate)], ['Accepted', n0(k.accepted)], ['Fill rate vs PR', pct(k.fill)]].map(function (x) { return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
      '<section class="card"><div class="hd"><h2>Vendor rejection</h2><span class="t-mut" style="font-size:12px">' + esc(fmtD(d.from)) + ' to ' + esc(fmtD(d.to)) + '</span></div><div class="tw"><table class="t"><thead><tr><th>Vendor</th><th class="r">DOs</th><th class="r">DO qty</th><th class="r">Rejected</th><th class="r">Rejection %</th><th>Top reason</th></tr></thead><tbody>' +
      (d.vendors.length ? d.vendors.map(function (v) { return '<tr><td><b style="font-weight:500">' + esc(v.vendor) + '</b></td><td class="r">' + v.dos + '</td><td class="r">' + n0(v.doQty) + '</td><td class="r">' + n0(v.rejected) + '</td><td class="r"><span class="chip ' + (v.rate > 0.05 ? 'c-red' : v.rate > 0.02 ? 'c-amb' : 'c-grn') + '">' + pct(v.rate) + '</span></td><td>' + esc(v.top || '–') + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="empty">No GRNs in this period.</td></tr>') + '</tbody></table></div></section>' +
      '<section class="card"><div class="hd"><h2>GRNs · ' + d.rows.length + '</h2></div><div class="tw"><table class="t"><thead><tr><th>GRN no.</th><th>Location</th><th>Vendor</th><th>DO no.</th><th>Type</th><th class="r">SKUs</th><th class="r">PR</th><th class="r">DO</th><th class="r">Rejected</th><th class="r">Accepted</th><th class="r">Rej %</th>' + (f.Value ? '<th class="r">Value AED</th>' : '') + '<th>Status</th><th></th></tr></thead><tbody>' +
      (d.rows.length ? d.rows.map(function (r) { return '<tr><td><b style="font-weight:500">' + esc(r.no) + '</b><br><small class="t-mut">' + esc(fmtD(r.date)) + '</small></td><td>' + esc(r.location) + '</td><td>' + esc(r.vendor) + '</td><td>' + esc(r.doNo) + '</td><td>' + esc(String(r.type || '').replace(' order', '')) + '</td>' +
        '<td class="r">' + r.lines + '</td><td class="r">' + (r.pr === null ? '–' : n0(r.pr)) + '</td><td class="r">' + n0(r.doQty) + '</td><td class="r ' + (r.rejected ? 't-red' : '') + '">' + n0(r.rejected) + '</td><td class="r"><b>' + n0(r.accepted) + '</b></td><td class="r">' + pct(r.doQty ? r.rejected / r.doQty : null) + '</td>' +
        (f.Value ? '<td class="r">' + n2(r.value) + '</td>' : '') + '<td><span class="chip ' + (r.status === 'Posted' ? 'c-grn' : 'c-gry') + '">' + esc(r.status) + '</span></td><td><button class="btn sm" data-act="g-open" data-no="' + esc(r.no) + '">Lines</button></td></tr>'; }).join('') : '<tr><td colspan="14" class="empty">No GRNs in this period.</td></tr>') + '</tbody></table></div></section>' +
      '<p class="note calc">Only accepted stems entered stock. Super users can edit or reverse a GRN; the stock change applies up to the next stock count. Exports include RMT codes.</p>';
    shell('grn', tools, body);
  }
  function grnOpen(no) {
    var r = S.data.grnReg.rows.filter(function (x) { return x.no === no; })[0]; if (!r) return;
    var can = S.data.grnReg.can.cancel && r.status === 'Posted', canEdit = S.data.grnReg.can.edit && r.status === 'Posted';
    modal(esc(r.no) + ' · ' + esc(r.vendor), '<p class="note">' + esc(r.location) + ' · DO ' + esc(r.doNo) + (r.prNo ? ' · PR ' + esc(r.prNo) : '') + ' · ' + esc(r.type || '') + ' · posted by ' + esc(r.postedBy) + ' ' + esc(r.postedAt) + (r.note ? ' · ' + esc(r.note) : '') + '</p>' +
      '<div class="tw"><table class="t"><thead><tr><th>Flower</th><th class="r">PR</th><th class="r">DO</th><th class="r">Rejected</th><th class="r">Accepted</th><th>Reason</th><th>Refill</th></tr></thead><tbody>' +
      r.items.map(function (i) { return '<tr><td>' + nm(i.name) + '</td><td class="r">' + (i.pr === null ? '–' : n0(i.pr)) + '</td><td class="r">' + n0(i.doQty) + '</td><td class="r ' + (i.rejected ? 't-red' : '') + '">' + n0(i.rejected) + '</td><td class="r"><b>' + n0(i.accepted) + '</b></td><td>' + esc(i.reason || '') + '</td><td>' + esc(i.refill) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (can ? '<label class="field" style="margin-top:12px">Reason to reverse (super user)<input class="inp" id="g-cancel-r" placeholder="e.g. posted against wrong location"></label>' : ''),
      (can ? '<button class="btn danger" id="g-cancel">Reverse GRN</button>' : '') + (canEdit ? '<button class="btn" id="g-edit">Edit</button>' : '') + '<button class="btn" data-act="close">Close</button>');
    var eb = document.getElementById('g-edit'); if (eb) eb.onclick = function () { closeModal(); grnEdit(r.no); };
    document.querySelector('#modal .modal').classList.add('wide');
    var cb = document.getElementById('g-cancel');
    if (cb) cb.onclick = function () {
      var why = document.getElementById('g-cancel-r').value.trim(); if (!why) { toast('Enter a reason to cancel.', 'err'); return; }
      cb.disabled = true; api('cancelGrn', { grnNo: r.no, reason: why }).then(function () { closeModal(); toast(r.no + ' reversed'); vGrn(); }).catch(function (e) { cb.disabled = false; toast(e.message, 'err'); });
    };
  }
  function grnCsv() {
    var d = S.data.grnReg, rows = [];
    d.rows.forEach(function (r) { r.items.forEach(function (i) { rows.push([r.no, r.date, r.location, r.vendor, r.doNo, r.prNo, r.type, r.status, i.code, i.name, i.pr === null ? '' : i.pr, i.doQty, i.rejected, i.accepted, i.doQty ? (i.rejected / i.doQty * 100).toFixed(1) : '', i.reason, i.refill, i.value === null ? '' : i.value]); }); });
    csv('GRN_Register_' + d.from + '_' + d.to + '.csv', ['GRN No', 'Receipt Date', 'Location', 'Vendor', 'DO No', 'PR No', 'Order Type', 'Status', 'Item No', 'Description', 'PR Qty', 'DO Qty', 'Rejected', 'Accepted', 'Rejection %', 'Reason', 'Refill', 'Accepted Value'], rows);
  }

  // ------------------------------------------------------------ Reports (date filtered)
  var REPS = [
    ['consumption', 'Daily consumption', function () { return can('SOH & DOH Report'); }],
    ['stock', 'SOH & DOH by date', function () { return can('SOH & DOH Report'); }],
    ['saleswaste', 'Sales vs wastage', function () { return can('SOH & DOH Report'); }],
    ['orders', 'Order history', function () { return can('Ordering Plan'); }],
    ['stocktake', 'Stock take & variance', function () { return can('Stock Take'); }],
    ['counting', 'Counting productivity', function () { return can('Stock Take'); }],
    ['rejection', 'Rejections', function () { return can('Vendor GRN'); }],
    ['transfers', 'Transfers', function () { return can('Transfers'); }],
    ['trfill', 'Transfer fulfilment', function () { return can('Transfers'); }],
    ['sysadhoc', 'System vs adhoc transfers', function () { return can('Transfers'); }],
    ['posync', 'PO receiving status', function () { return can('Transfers'); }],
    ['log', 'Uploads & activity', function () { return can('Users & Access'); }]
  ];
  function repAllowed() { return REPS.filter(function (r) { return r[2](); }); }
  function isoD(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function presetRange(k) {
    var t = new Date(), y = new Date(t); y.setDate(t.getDate() - 1);
    if (k === 'today') return [isoD(t), isoD(t)];
    if (k === 'yday') return [isoD(y), isoD(y)];
    if (k === '7') { var a = new Date(t); a.setDate(t.getDate() - 6); return [isoD(a), isoD(t)]; }
    if (k === 'month') return [isoD(new Date(t.getFullYear(), t.getMonth(), 1)), isoD(t)];
    if (k === 'lmonth') return [isoD(new Date(t.getFullYear(), t.getMonth() - 1, 1)), isoD(new Date(t.getFullYear(), t.getMonth(), 0))];
  }
  function vReports() {
    var al = repAllowed();
    var u = S.ui.rep = S.ui.rep || { tab: al.length ? al[0][0] : '', from: '', to: '', location: '', code: '', view: 'date', all: false, preset: '7' };
    if (!al.some(function (r) { return r[0] === u.tab; })) u.tab = al.length ? al[0][0] : '';
    if (!u.from) { var pr = presetRange('7'); u.from = pr[0]; u.to = pr[1]; }
    loading('reports');
    api('report', { type: u.tab, from: u.from, to: u.to, location: u.location, code: u.code, all: u.all }).then(function (d) { S.data.rep = d; u.from = d.from; u.to = d.to; drawReport(); })
      .catch(function (e) { shell('reports', '', repBar() + '<div class="status-box err">' + esc(e.message) + '</div>'); });
  }
  function repBar() {
    var u = S.ui.rep, t = u.tab;
    var locSel = ['consumption', 'stock', 'saleswaste', 'stocktake', 'counting', 'rejection', 'transfers', 'trfill', 'posync', 'sysadhoc'].indexOf(t) >= 0;
    var sku = ['consumption', 'stock', 'saleswaste'].indexOf(t) >= 0;
    var views = { consumption: [['date', 'Date-wise by location'], ['sku', 'SKU summary']], saleswaste: [['date', 'Date-wise by location'], ['sku', 'SKU summary']] }[t];
    var locs = S.profile.allLocations ? S.locations : S.profile.locations;
    return '<div class="bar rep-tabs"><div class="seg">' + repAllowed().map(function (r) { return '<button class="' + (r[0] === t ? 'on' : '') + '" data-act="rep-tab" data-v="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div></div>' +
      '<form class="bar" id="f-rep"><label class="field">From<input class="inp" type="date" name="from" value="' + esc(u.from) + '"></label><label class="field">To<input class="inp" type="date" name="to" value="' + esc(u.to) + '"></label>' +
      '<div class="pills">' + [['today', 'Today'], ['yday', 'Yesterday'], ['7', 'Last 7 days'], ['month', 'This month'], ['lmonth', 'Last month']].map(function (p) { return '<button type="button" class="pill ' + (u.preset === p[0] ? 'on' : '') + '" data-act="rep-preset" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      (locSel ? '<label class="field">Location<select class="inp" name="location"><option value="">All</option>' + locs.map(function (l) { return '<option ' + (u.location === l ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></label>' : '') +
      (sku ? '<label class="field">Flower<input class="inp" name="sku" list="rep-skus" placeholder="All flowers" value="' + esc(u.skuName || '') + '"><datalist id="rep-skus"></datalist></label>' : '') +
      (t === 'orders' ? '<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" name="all" ' + (u.all ? 'checked' : '') + '> All approvals (not only latest)</label>' : '') +
      '<button class="btn pri" type="submit">Apply</button></form>' +
      (views ? '<div class="bar" style="padding:6px 12px"><div class="seg">' + views.map(function (v) { return '<button class="' + (u.view === v[0] ? 'on' : '') + '" data-act="rep-view" data-v="' + v[0] + '">' + v[1] + '</button>'; }).join('') + '</div></div>' : '');
  }
  function kp(arr) { return '<div class="kpis">' + arr.map(function (x) { return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b>' + (x[2] ? '<small>' + x[2] + '</small>' : '') + '</div>'; }).join('') + '</div>'; }
  function tbl(head, rows, empty) { return '<section class="card"><div class="tw"><table class="t">' + '<thead><tr>' + head.map(function (h) { return '<th' + (h[1] ? ' class="r"' : '') + '>' + h[0] + '</th>'; }).join('') + '</tr></thead><tbody>' + (rows.length ? rows.join('') : '<tr><td colspan="' + head.length + '" class="empty">' + (empty || 'No data for this period.') + '</td></tr>') + '</tbody></table></div></section>'; }
  function td(v, r, cls) { return '<td class="' + (r ? 'r ' : '') + (cls || '') + '">' + v + '</td>'; }
  function vsDrr(c, d) { if (!d) return '–'; var x = c / d - 1; return '<span class="' + (Math.abs(x) > 0.2 ? (x > 0 ? 't-red' : 't-amb') : '') + '">' + (x > 0 ? '+' : '') + (x * 100).toFixed(0) + '%</span>'; }
  function drawReport() {
    var u = S.ui.rep, d = S.data.rep, f = S.profile.fields, body = '', note = '';
    var range = esc(fmtD(d.from)) + (d.from === d.to ? '' : ' to ' + esc(fmtD(d.to)));
    if (u.tab === 'consumption') {
      var tot = { c: 0, v: 0, drr: 0, n: 0, g: 0, ti: 0, to: 0, w: 0 };
      d.daily.forEach(function (r) { tot.c += r.cons; tot.v += r.value || 0; tot.drr += r.drr || 0; tot.g += r.grn; tot.ti += r.tin; tot.to += r.tout; tot.w += r.waste; });
      var nd = Array.from(new Set(d.daily.map(function (r) { return r.date; }))).length;
      body += kp([['Consumption', n0(tot.c), (f.Value ? 'Value ' + n0(tot.v) + ' · ' : '') + range], ['Average per day', nd ? n0(tot.c / nd) : '–', nd + ' days'], ['vs DRR', f.DRR && tot.drr ? vsDrr(tot.c, tot.drr) : '–', f.DRR ? 'DRR total ' + n0(tot.drr) : ''],
        ['Stock in', n0(tot.g + tot.ti), 'GRN ' + n0(tot.g) + ' · transfers ' + n0(tot.ti)], ['Transfers out', n0(tot.to), 'Wastage recorded ' + n0(tot.w)]]);
      if (u.view === 'sku') {
        var rows = d.skus.slice().sort(function (a, b) { return b.cons - a.cons; });
        body += tbl([['SKU'], ['Location'], ['Opening', 1], ['GRN in', 1], ['Transfer in', 1], ['Transfer out', 1], ['Closing', 1], ['Consumption', 1], ['Avg / day', 1]].concat(f.DRR ? [['DRR', 1], ['vs DRR', 1]] : []).concat([['Wastage', 1]]).concat(f.Value ? [['Value', 1]] : []),
          rows.slice(0, 600).map(function (r) { return '<tr>' + td(nm(r.name)) + td(esc(r.loc)) + td(n0(r.opening), 1) + td(z0(r.grn), 1) + td(z0(r.tin), 1) + td(z0(r.tout), 1) + td(n0(r.closing), 1) + td('<b>' + n0(r.cons) + '</b>', 1, r.cons < 0 ? 't-red' : '') + td(n1(r.avg), 1) +
            (f.DRR ? td(n1(r.drr), 1) + td(vsDrr(r.avg, r.drr), 1) : '') + td(z0(r.waste), 1) + (f.Value ? td(n0(r.value), 1) : '') + '</tr>'; }));
        if (rows.length > 600) note += 'Showing the top 600 lines by consumption; the export has all ' + rows.length + '. ';
      } else {
        body += tbl([['Date'], ['Location'], ['Opening', 1], ['GRN in', 1], ['Transfer in', 1], ['Transfer out', 1], ['Closing', 1], ['Consumption', 1]].concat(f.DRR ? [['DRR', 1], ['vs DRR', 1]] : []).concat([['Wastage', 1]]).concat(f.Value ? [['Value', 1]] : []),
          d.daily.map(function (r) { return '<tr>' + td(esc(r.day) + ' ' + esc(fmtD(r.date)).slice(0, 6) + (r.provisional ? ' <span class="chip c-blu" title="Closing = live stock, final after tonight\'s snapshot">Live</span>' : '')) + td(esc(r.loc)) + td(n0(r.opening), 1) + td(z0(r.grn), 1) + td(z0(r.tin), 1) + td(z0(r.tout), 1) + td(n0(r.closing), 1) +
            td('<b>' + n0(r.cons) + '</b>', 1, r.cons < 0 ? 't-red' : '') + (f.DRR ? td(n0(r.drr), 1) + td(vsDrr(r.cons, r.drr), 1) : '') + td(z0(r.waste), 1) + (f.Value ? td(n0(r.value), 1) : '') + '</tr>'; }));
      }
      note += d.missing.length ? 'No stock snapshot for: ' + d.missing.map(fmtD).join(', ') + '.' : '';
    } else if (u.tab === 'saleswaste') {
      var K = d.kpi, sh = function (a, b) { return b > 0 ? (a / b * 100).toFixed(1) + '%' : '–'; };
      body += kp([['Actual consumption', n0(K.cons), 'Days with sales data ' + K.daysWithSales + ' of ' + K.days + ' store-days'], ['Sales (BOM stems)', n0(K.sales), sh(K.sales, K.cons) + ' of consumption'],
        ['Recorded wastage', n0(K.waste), sh(K.waste, K.cons) + ' of consumption'], ['Unexplained loss', n0(K.unexplained), sh(K.unexplained, K.cons) + ' · consumption − sales − wastage']]);
      var ux = function (v, c) { if (v === null) return '<span class="zero">–</span>'; var f = c > 0 ? v / c : 0; return '<span class="' + (f > 0.1 ? 't-red' : f < -0.05 ? 't-amb' : '') + '"><b>' + n0(v) + '</b></span>'; };
      if (u.view === 'sku') {
        var rs = d.skus.filter(function (x) { return x.sales || x.cons; }).sort(function (a, b) { return b.unexplained - a.unexplained; });
        body += tbl([['SKU'], ['Location'], ['Days', 1], ['Consumption', 1], ['Sales (BOM)', 1], ['Wastage', 1], ['Unexplained', 1], ['Unexplained %', 1]].concat(f.Value ? [['Unexplained value', 1]] : []),
          rs.slice(0, 600).map(function (x) { return '<tr>' + td(nm(x.name)) + td(esc(x.loc)) + td(x.days, 1) + td(n0(x.cons), 1) + td(z0(x.sales), 1) + td(z0(x.waste), 1) + td(ux(x.unexplained, x.cons), 1) + td(sh(x.unexplained, x.cons), 1) + (f.Value ? td(n0(x.value), 1) : '') + '</tr>'; }), 'No days with sales data in this period.');
        if (rs.length > 600) note += 'Showing the 600 lines with the largest unexplained loss; the export has all ' + rs.length + '. ';
        note += 'SKU totals cover only days with sales data. ';
      } else {
        body += tbl([['Date'], ['Location'], ['Consumption', 1], ['Sales (BOM)', 1], ['Sales %', 1], ['Wastage', 1], ['Wastage %', 1], ['Unexplained', 1], ['Unexplained %', 1]],
          d.daily.map(function (r) { return '<tr>' + td(esc(r.day) + ' ' + esc(fmtD(r.date)).slice(0, 6) + (r.provisional ? ' <span class="chip c-blu">Live</span>' : '')) + td(esc(r.loc)) + td(n0(r.cons), 1) +
            (r.hub && r.hasSales ? td('<span class="chip c-gry">Hub · no sales</span>', 1) + td('–', 1) : r.hasSales ? td(n0(r.sales), 1) + td(sh(r.sales, r.cons), 1) : td('<span class="chip c-gry">No sales file</span>', 1) + td('–', 1)) + td(z0(r.waste), 1) + td(sh(r.waste, r.cons), 1) + td(ux(r.unexplained, r.cons), 1) + td(r.hasSales ? sh(r.unexplained, r.cons) : '–', 1) + '</tr>'; }), 'No stock history for this period.');
      }
      note += 'Consumption = opening + GRN + transfers in − transfers out − closing (nightly snapshots). Sales = daily sales file converted to flower stems with the BOM. Unexplained = consumption − sales − wastage recorded in stock take (shrinkage, unrecorded wastage, BOM differences). ' + 'The hub sells nothing, so its consumption counts as loss on days with sales data.' + (d.missing.length ? ' No stock snapshot for: ' + d.missing.map(fmtD).join(', ') + '.' : '');
    } else if (u.tab === 'stock') {
      body += tbl([['Date'], ['Location'], ['SOH', 1]].concat(f.Value ? [['Value', 1]] : []).concat(f.DRR ? [['DRR', 1]] : []).concat([['DOH', 1]]),
        d.rows.map(function (r) { var t = r.loc === 'Total'; return '<tr class="' + (t ? 'sum' : '') + '">' + td(esc(fmtD(r.date)) + (r.provisional ? ' <span class="chip c-blu">Live</span>' : '')) + td(esc(r.loc)) + td(n0(r.soh), 1) + (f.Value ? td(n0(r.value), 1) : '') + (f.DRR ? td(n0(r.drr), 1) : '') + td(r.doh === null ? '–' : n1(r.doh), 1) + '</tr>'; }));
      note = d.missing.length ? 'No stock snapshot for: ' + d.missing.map(fmtD).join(', ') + '.' : '';
    } else if (u.tab === 'orders') {
      var q = 0, v = 0; d.plans.forEach(function (p) { q += p.qty; v += p.value || 0; });
      body += kp([['Delivery dates', d.plans.length, range], ['Ordered qty', n0(q), f.Value ? 'Value ' + n0(v) : ''], ['Lines', d.lines.length, '']]);
      body += tbl([['Delivery date'], ['Day'], ['Plan ID'], ['Approved by'], ['Approved'], ['SKUs', 1], ['Priority', 1], ['Normal', 1], ['Final qty', 1]].concat(f.Value ? [['Value', 1]] : []).concat([['']]),
        d.plans.map(function (p) { return '<tr>' + td('<b style="font-weight:500">' + esc(fmtD(p.date)) + '</b>') + td(esc(p.day.slice(0, 3))) + td(esc(p.planId)) + td(esc(p.approvedBy)) + td(esc(ddmm(p.approvedAt))) + td(p.skus, 1) + td(p.prio, 1) + td(p.normal, 1) + td('<b>' + n0(p.qty) + '</b>', 1) + (f.Value ? td(n0(p.value), 1) : '') +
          td('<button class="btn sm" data-act="rep-plan" data-k="' + esc(p.date + '|' + p.planId) + '">Lines</button>') + '</tr>'; }), 'No approved plans for these delivery dates.');
    } else if (u.tab === 'stocktake') {
      var vv = 0, ww = 0, nImp = 0; d.counts.forEach(function (c) { if (c.imported) { nImp++; return; } vv += c.variance || 0; ww += c.waste || 0; });
      body += kp([['Counts in the app', d.counts.length - nImp, range], ['Day-end closings (team file)', nImp, 'imported history'], ['Net variance (stems)', n0(vv), 'app counts'], ['Wastage (stems)', n0(ww), 'app counts']]);
      body += tbl([['Date'], ['Count ID'], ['Location'], ['Type'], ['By'], ['SKUs', 1], ['System', 1], ['Counted', 1], ['Variance', 1]].concat(f.Value ? [['Variance value', 1]] : []).concat([['Wastage', 1]]).concat(f.Value ? [['Wastage value', 1]] : []),
        d.counts.map(function (c) { return '<tr>' + td(esc(fmtD(c.date))) + td(esc(c.id)) + td(esc(c.loc)) + td(esc(c.type)) + td(esc(c.by)) + td(c.lines, 1) + td(n0(c.system), 1) + td(n0(c.counted), 1) + td('<b>' + n0(c.variance) + '</b>', 1, c.variance < 0 ? 't-red' : '') + (f.Value ? td(n0(c.varValue), 1) : '') + td(z0(c.waste), 1) + (f.Value ? td(n0(c.wasteValue), 1) : '') + '</tr>'; }), 'No stock takes in this period.');
    } else if (u.tab === 'rejection') {
      var dq = 0, rj = 0; d.rows.forEach(function (x) { dq += x.doQty; rj += x.rejected; });
      body += kp([['Delivered (DO)', n0(dq), range], ['Rejected', n0(rj), ''], ['Rejection %', dq ? (rj / dq * 100).toFixed(1) + '%' : '–', ''], ['Top reason', d.reasons.length ? esc(d.reasons[0].reason) : '–', d.reasons.length ? n0(d.reasons[0].qty) + ' stems' : '']]);
      body += '<h3 class="rep-h">Day-wise by vendor</h3>' + tbl([['Date'], ['Vendor'], ['GRNs', 1], ['DO qty', 1], ['Rejected', 1], ['Rejection %', 1], ['Top reason']].concat(f.Value ? [['Rejected value', 1]] : []),
        d.rows.map(function (x) { return '<tr>' + td(esc(fmtD(x.date))) + td(esc(x.vendor)) + td(x.grns, 1) + td(n0(x.doQty), 1) + td(z0(x.rejected), 1, x.rejected ? 't-red' : '') + td((x.rate * 100).toFixed(1) + '%', 1) + td(esc(x.top || '–')) + (f.Value ? td(n0(x.value), 1) : '') + '</tr>'; }), 'No GRNs in this period.') +
        '<h3 class="rep-h">By reason</h3>' + tbl([['Reason'], ['Rejected stems', 1], ['Share', 1]], d.reasons.map(function (x) { return '<tr>' + td(esc(x.reason)) + td(n0(x.qty), 1) + td(rj ? (x.qty / rj * 100).toFixed(1) + '%' : '–', 1) + '</tr>'; }), 'No rejections in this period.');
    } else if (u.tab === 'counting') {
      var done = d.rows.filter(function (x) { return x.status === 'Completed'; }), mins = 0, sk = 0; done.forEach(function (x) { mins += x.minutes || 0; sk += x.counted; });
      body += kp([['Counts completed', done.length, range], ['Average duration', done.length ? n0(mins / done.length) + ' min' : '–', ''], ['SKUs per minute', mins >= 1 ? n1(sk / mins) : '–', ''], ['Not completed', d.rows.length - done.length, 'started, not submitted']]);
      body += '<h3 class="rep-h">By location and user</h3>' + tbl([['Location'], ['Counted by'], ['Counts', 1], ['Avg duration', 1], ['SKUs / min', 1]],
        d.summary.map(function (x) { return '<tr>' + td(esc(x.loc)) + td(esc(x.by)) + td(x.counts, 1) + td(x.avgMin === null ? '–' : n0(x.avgMin) + ' min', 1) + td(x.perMin === null ? '–' : n1(x.perMin), 1) + '</tr>'; }), 'No completed counts in this period.') +
        '<h3 class="rep-h">Counting sessions</h3>' + tbl([['Date'], ['Location'], ['Type'], ['Counted by'], ['Start'], ['Completion'], ['Duration', 1], ['SKUs counted', 1], ['Status']],
        d.rows.map(function (x) { return '<tr>' + td(esc(fmtD(x.date))) + td(esc(x.loc)) + td(esc(x.type)) + td(esc(x.by)) + td(esc(ddmm(x.started))) + td(esc(x.completed ? ddmm(x.completed) : '–')) + td(x.minutes === null ? '–' : n0(x.minutes) + ' min', 1) +
          td(n0(x.counted) + ' / ' + n0(x.total), 1) + td('<span class="chip ' + (x.status === 'Completed' ? 'c-grn' : 'c-amb') + '">' + esc(x.status) + '</span>') + '</tr>'; }), 'No counting sessions in this period.');
    } else if (u.tab === 'transfers') {
      body += kp([['Transfers', d.kpi.count, range], ['In transit', d.kpi.transit, ''], ['Short receipts', d.kpi.short, ''], ['Fill rate (received)', d.kpi.fill === null ? '–' : (d.kpi.fill * 100).toFixed(1) + '%', '']]);
      body += tbl([['Date'], ['Branch'], ['TOs', 1], ['Planned', 1], ['Sent', 1], ['Received', 1], ['Fill', 1], ['Short', 1], ['Open', 1]],
        d.summary.map(function (r) { return '<tr>' + td(esc(fmtD(r.date))) + td(esc(r.to)) + td(r.tos, 1) + td(n0(r.planned), 1) + td(n0(r.sent), 1) + td(n0(r.recv), 1) + td(r.sent ? (r.recv / r.sent * 100).toFixed(1) + '%' : '–', 1) + td(r.short, 1, r.short ? 't-red' : '') + td(r.open, 1) + '</tr>'; }), 'No transfers in this period.');
    } else if (u.tab === 'sysadhoc') {
      body += sysAdhocHtml(d);
      note = 'System plan = the hub-based plan frozen for each store and day (or the imported store transfer plan). Actual = PO tool POs (from the procurement sync / extension backfill) and FNP Flower transfers without a PO. Per store × day × SKU, PO qty up to the plan is system; extra SKUs or qty above the plan are adhoc top-up. Picked and GRN qty are split in the same proportion. Hub excluded.';
    } else if (u.tab === 'trfill') {
      body += trFillHtml(d, true);
      note = 'Hub-based plan is saved at the first request for each transfer date, or overnight for tomorrow when nothing was raised. Dates before this feature have requested and received figures only.';
    } else if (u.tab === 'posync') {
      var K = d.kpi, pf = function (a, b) { return b ? (a / b * 100).toFixed(1) + '%' : '–'; };
      body += kp([['Store-transfer POs', K.pos, range], ['Fully received', K.full, ''], ['Part received', K.part, ''], ['Not received yet', K.open, ''], ['GRN fill', pf(K.recv, K.ord), n0(K.recv) + ' of ' + n0(K.ord) + ' ordered'], ['No FNP Flower transfer', K.noTo, 'raised directly in the PO tool']]);
      body += '<h3 class="rep-h">By store</h3>' + tbl([['Store'], ['POs', 1], ['Ordered', 1], ['Dispatched', 1], ['GRN qty', 1], ['GRN fill', 1], ['Not received', 1], ['No transfer', 1]],
        d.stores.map(function (x) { return '<tr>' + td(esc(x.store || '(not mapped)')) + td(x.pos, 1) + td(n0(x.ord), 1) + td(n0(x.disp), 1) + td(n0(x.recv), 1) + td(pf(x.recv, x.ord), 1) + td(x.open, 1, x.open ? 't-amb' : '') + td(x.noTo, 1) + '</tr>'; }), 'No POs in this period. Run a procurement sync on the Transfers page.') +
        '<h3 class="rep-h">POs</h3>' + tbl([['Expected'], ['Store'], ['PO no.'], ['PO status'], ['Transfer'], ['Lines', 1], ['Ordered', 1], ['Dispatched', 1], ['GRN qty', 1], ['Fill', 1]],
        d.pos.map(function (x) { return '<tr>' + td(esc(fmtD(x.date))) + td(esc(x.store)) + td('<b style="font-weight:500">' + esc(x.po) + '</b>') + td('<span class="chip ' + poCls(x.status) + '">' + esc(x.status || '–') + '</span>') +
          td(x.to ? esc(x.to) + '<br><small class="t-mut">' + esc(x.match) + '</small>' : '<span class="t-amb">' + esc(x.match || 'No transfer') + '</span>') + td(x.lines, 1) + td(n0(x.ord), 1) + td(n0(x.disp), 1) + td(n0(x.recv), 1) + td(pf(x.recv, x.ord), 1) + '</tr>'; }));
      note = 'From the PO tool “SO Transactions” report uploaded with Procurement sync' + (d.po && d.po.last ? ' (last ' + esc(ddmm(d.po.last.at)) + ')' : '') + '. Store-transfer POs = supplier ' + esc((d.po || {}).hubFac || 'hub') + '. Dates are the expected delivery date.';
    } else if (u.tab === 'log') {
      body += '<h3 class="rep-h">Uploads</h3>' + tbl([['Time'], ['Type'], ['File'], ['Rows', 1], ['By'], ['Notes']], d.uploads.map(function (x) { return '<tr>' + td(esc(ddmm(x.time))) + td(esc(x.type)) + td(esc(x.file)) + td(esc(x.rows), 1) + td(esc(x.by)) + td(esc(x.notes), 0, 't-mut') + '</tr>'; }), 'No uploads in this period.') +
        '<h3 class="rep-h">Activity</h3>' + tbl([['Time'], ['User'], ['Action'], ['Detail']], d.activity.map(function (x) { return '<tr>' + td(esc(ddmm(x.time))) + td(esc(x.user)) + td(esc(x.action)) + td(esc(x.detail), 0, 't-mut') + '</tr>'; }), 'No activity in this period.');
    }
    var exp = f.export ? (u.tab === 'orders' ? '<button class="btn" data-act="rep-exp" data-v="val">Export validation</button><button class="btn" data-act="rep-exp" data-v="order">Export order</button>' : '<button class="btn" data-act="rep-exp">Export Excel</button>') : '';
    shell('reports', exp, repBar() + body + (note ? '<p class="note">' + note + '</p>' : ''));
    repSkuList();
  }
  function repSkuList() {
    var dl = document.getElementById('rep-skus'); if (!dl) return;
    var fill = function (list) { S.data.skuList = list; dl.innerHTML = list.map(function (x) { return '<option value="' + esc(x.name) + '">'; }).join(''); };
    if (S.data.skuList) return fill(S.data.skuList);
    api('sohReport', {}).then(function (d) { fill(d.items.map(function (i) { return { code: i.code, name: i.name }; })); }).catch(function () { });
  }
  function xlsxOut(name, sheets) {
    withXlsx().then(function (X) {
      var wb = X.utils.book_new();
      sheets.forEach(function (s) { var ws = X.utils.aoa_to_sheet([s.head].concat(s.rows)); ws['!cols'] = s.head.map(function (h) { return { wch: Math.max(9, Math.min(44, String(h).length + 3)) }; }); X.utils.book_append_sheet(wb, ws, s.name.slice(0, 31)); });
      if (isNative()) return nativeSave(name + '.xlsx', X.write(wb, { type: 'base64', bookType: 'xlsx' }));
      X.writeFile(wb, name + '.xlsx');
    }).catch(function (e) { toast(e.message, 'err'); });
  }
  function repExport(kind) {
    var u = S.ui.rep, d = S.data.rep, f = S.profile.fields, sfx = '_' + d.from + '_' + d.to, r2 = function (v) { return v === null || v === undefined ? '' : Math.round(v * 100) / 100; };
    var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], dmy = function (iso) { var p = iso.split('-'); return p[2] + '-' + M[Number(p[1]) - 1] + '-' + p[0].slice(2); };
    if (u.tab === 'orders' && kind === 'order') return xlsxOut('Order_History' + sfx, [{ name: 'Order Plan', head: ['Day', 'Date', 'Item No.2', 'BOM Item Description', 'Priority', 'UAE', 'Type'],
      rows: d.lines.filter(function (l) { return l.finalQty > 0; }).map(function (l) { return [l.day.slice(0, 3), dmy(l.date), l.code, l.name, l.prio, Math.round(l.finalQty), l.delivery === 'Priority delivery' ? 'Priority Delivery' : 'Normal Delivery']; }) }]);
    if (u.tab === 'orders') return xlsxOut('Order_History_Validation' + sfx, [{ name: 'Validation', head: ['Date', 'Plan ID', 'Item No.2', 'BOM Item Description', 'Priority', 'SOH UAE', 'DOH UAE', 'PAR Flag', 'PAR Qty UAE', 'Requirement UAE', 'SOH ' + d.hub, 'DOH ' + d.hub],
      rows: d.lines.map(function (l) { return [dmy(l.date), l.planId, l.code, l.name, l.prio, l.citySoh, r2(l.cityDoh), l.par, r2(l.parStock), Math.round(l.finalQty), l.hubSoh === null ? '' : l.hubSoh, r2(l.hubDoh)]; }) }]);
    if (u.tab === 'consumption') return xlsxOut('Consumption' + sfx, [
      { name: 'Daily by location', head: ['Date', 'Day', 'Location', 'Opening', 'GRN in', 'Transfer in', 'Transfer out', 'Closing', 'Consumption', 'DRR', 'Wastage', 'Consumption value', 'Provisional'],
        rows: d.daily.map(function (r) { return [r.date, r.day, r.loc, r.opening, r.grn, r.tin, r.tout, r.closing, r.cons, r2(r.drr), r.waste, r2(r.value), r.provisional ? 'Yes' : '']; }) },
      { name: 'SKU summary', head: ['Item No', 'Description', 'Priority', 'Location', 'Opening', 'GRN in', 'Transfer in', 'Transfer out', 'Closing', 'Consumption', 'Days', 'Avg per day', 'Avg DRR', 'Wastage', 'Consumption value'],
        rows: d.skus.map(function (s) { return [s.code, s.name, s.prio, s.loc, s.opening, s.grn, s.tin, s.tout, s.closing, s.cons, s.days, r2(s.avg), r2(s.drr), s.waste, r2(s.value)]; }) }]);
    if (u.tab === 'stock') {
      toast('Preparing SKU-level SOH & DOH…');
      return api('report', { type: 'stock', from: d.from, to: d.to, location: u.location, code: u.code, detail: true }).then(function (x) {
        xlsxOut('SOH_DOH_' + d.from + '_' + d.to, [
          { name: 'SKU detail', head: ['Date', 'Item No', 'Description', 'Priority', 'Location', 'SOH', 'DRR', 'DOH', 'Value'], rows: x.detail || [] },
          { name: 'Location totals', head: ['Date', 'Location', 'SOH', 'Value', 'DRR', 'DOH'], rows: x.rows.map(function (r) { return [r.date, r.loc, r.soh, r2(r.value), r2(r.drr), r2(r.doh)]; }) }]);
      }).catch(function (e) { toast(e.message, 'err'); });
    }
    if (u.tab === 'saleswaste') return xlsxOut('Sales_vs_Wastage' + sfx, [
      { name: 'Date-wise', head: ['Date', 'Day', 'Location', 'Consumption', 'Sales (BOM stems)', 'Wastage', 'Unexplained', 'Sales %', 'Wastage %', 'Unexplained %', 'Sales file', 'Provisional'],
        rows: d.daily.map(function (r) { var pc = function (a) { return r.cons > 0 && a !== null ? Math.round(a / r.cons * 1000) / 10 : ''; }; return [r.date, r.day, r.loc, r.cons, r.hasSales ? r.sales : '', r.waste, r.unexplained === null ? '' : r.unexplained, r.hasSales ? pc(r.sales) : '', pc(r.waste), r.hasSales ? pc(r.unexplained) : '', r.hasSales ? 'Yes' : 'No', r.provisional ? 'Yes' : '']; }) },
      { name: 'SKU summary', head: ['Item No', 'Description', 'Priority', 'Location', 'Days', 'Consumption', 'Sales (BOM stems)', 'Wastage', 'Unexplained', 'Unexplained %', 'Unexplained value'],
        rows: d.skus.map(function (x) { return [x.code, x.name, x.prio, x.loc, x.days, x.cons, x.sales, x.waste, x.unexplained, x.cons > 0 ? Math.round(x.unexplained / x.cons * 1000) / 10 : '', x.value === null ? '' : r2(x.value)]; }) }]);
    if (u.tab === 'stocktake') return xlsxOut('Stock_Take' + sfx, [{ name: 'Lines', head: ['Count ID', 'Date', 'Location', 'Item No', 'Description', 'System SOH', 'Counted', 'Variance', 'Wastage', 'Variance value'],
      rows: d.lines.map(function (l) { return [l.id, l.date, l.loc, l.code, l.name, l.system, l.counted, l.variance, l.waste, r2(l.value)]; }) }]);
    if (u.tab === 'rejection') return xlsxOut('Rejections' + sfx, [
      { name: 'Day-wise', head: ['Date', 'Vendor', 'GRNs', 'DO Qty', 'Rejected', 'Rejection %', 'Top Reason', 'Rejected Value'], rows: d.rows.map(function (x) { return [x.date, x.vendor, x.grns, x.doQty, x.rejected, Math.round(x.rate * 1000) / 10, x.top, x.value === null ? '' : r2(x.value)]; }) },
      { name: 'Rejected lines', head: ['Date', 'GRN No', 'Location', 'Vendor', 'DO No', 'Item No', 'Description', 'DO Qty', 'Rejected', 'Reason', 'Refill', 'Refill Status'], rows: d.detail }]);
    if (u.tab === 'counting') return xlsxOut('Counting_Productivity' + sfx, [{ name: 'Sessions', head: ['Date', 'Location', 'Count Type', 'Counted By', 'Started', 'Completed', 'Duration Min', 'SKUs Counted', 'SKUs Total', 'Status', 'Count ID'],
      rows: d.rows.map(function (x) { return [x.date, x.loc, x.type, x.by, x.started, x.completed, x.minutes === null ? '' : x.minutes, x.counted, x.total, x.status, x.countId]; }) }]);
    if (u.tab === 'transfers') { var rows = []; d.rows.forEach(function (t) { t.items.forEach(function (i) { rows.push([t.no, t.date, t.from, t.to, t.status, i.code, i.name, i.planned, i.sent === null ? '' : i.sent, i.recv === null ? '' : i.recv, i.variance === null ? '' : i.variance, i.reason, t.refill]); }); });
      return xlsxOut('Transfers' + sfx, [{ name: 'Lines', head: ['TO No', 'Transfer Date', 'From', 'To', 'Status', 'Item No', 'Description', 'Planned Qty', 'Sent Qty', 'Received Qty', 'Variance', 'Reason', 'Refill'], rows: rows }]); }
    if (u.tab === 'trfill') {
      var pc = function (a, b) { return b ? Math.round(a / b * 1000) / 10 : ''; };
      var srow = function (s) { return [s.store, s.tos, s.need, s.sys, s.raised, s.sent, s.recv, s.open, pc(s.sent, s.raised), pc(s.recv, s.raised), pc(s.recv, s.sys), pc(s.recv, s.need), s.short, s.missed,
        s.sysN, s.raisedN, s.recvN, pc(s.recvN, s.sysN), s.sysS, s.raisedS, s.recvS, pc(s.recvS, s.sysS)]; };
      return xlsxOut('Transfer_Fulfilment' + sfx, [
        { name: 'Store summary', head: ['Store', 'TOs', 'Need to PAR', 'Hub-based plan', 'Requested', 'Sent', 'Received', 'Open', 'Dispatch fill %', 'Plan fulfilment %', 'Hub-plan fulfilment %', 'Need cover %', 'Short receipts', 'Days not raised',
          'Normal plan', 'Normal requested', 'Normal received', 'Normal fill %', 'Shortage plan', 'Shortage requested', 'Shortage received', 'Shortage fill %'], rows: d.stores.map(srow) },
        { name: 'Date-wise', head: ['Transfer Date', 'Store', d.hub + ' DOH', d.hub + ' status', 'Need to PAR', 'Hub-based plan', 'Normal plan', 'Shortage plan', 'Requested', 'Sent', 'Received', 'Open', 'TOs', 'Short receipts', 'Plan fulfilment %', 'Hub-plan fulfilment %'],
          rows: d.daily.map(function (r) { return [r.date, r.store, r.hubDoh === null ? '' : r.hubDoh, r.hubStatus, r.snap ? r.need : '', r.snap ? r.sys : '', r.snap ? r.sysN : '', r.snap ? r.sysS : '', r.raised, r.sent, r.recv, r.open, r.tos, r.short, pc(r.recv, r.raised), r.snap ? pc(r.recv, r.sys) : '']; }) },
        { name: 'Item lines', head: ['Transfer Date', 'Store', 'Item No', 'Description', 'Priority', 'Hub mode', 'Need to PAR', 'Hub-based plan', 'Requested', 'Sent', 'Received', 'Fulfilment %', 'TO status'],
          rows: d.lines.map(function (l) { return [l.date, l.store, l.code, l.name, l.prio, l.mode, l.need === null ? '' : l.need, l.sys, l.raised, l.sent, l.recv, pc(l.recv, l.raised || l.sys), l.status || 'Not raised']; }) }]);
    }
    if (u.tab === 'sysadhoc') return xlsxOut('System_vs_Adhoc' + sfx, [
      { name: 'POs', head: ['Expected Date', 'PO Date', 'Store', 'PO / Transfer', 'TO No', 'Type', 'Lines', 'PO Qty', 'System Qty', 'Adhoc Qty', 'Picked', 'GRN', 'Status', 'Remarks'],
        rows: d.pos.map(function (x) { return [x.exp, x.date, x.store, x.po, x.to, x.type, x.lines, x.ord, x.sys, x.adhoc, x.disp, x.recv, x.status, x.remark]; }) },
      { name: 'By store', head: ['Store', 'System plan', 'PO system', 'PO adhoc', 'Picked', 'Picked system', 'Picked adhoc', 'GRN', 'GRN system', 'GRN adhoc', 'Planned not ordered'],
        rows: d.stores.map(function (s) { return [s.store, s.plan, s.sys, s.adhoc, s.disp, s.sysDisp, s.adDisp, s.recv, s.sysRecv, s.adRecv, s.missed]; }) },
      { name: 'By day', head: ['Date', 'System plan', 'PO system', 'PO adhoc', 'Picked', 'GRN', 'Planned not ordered'], rows: d.daily.map(function (s) { return [s.date, s.plan, s.sys, s.adhoc, s.disp, s.recv, s.missed]; }) },
      { name: 'Top adhoc SKUs', head: ['Item No', 'Description', 'Adhoc Qty', 'Store-days', 'Stores'], rows: d.topAdhoc.map(function (t) { return [t.code, t.name, t.adhoc, t.days, t.stores]; }) }]);
    if (u.tab === 'posync') return xlsxOut('PO_Receiving_Status' + sfx, [
      { name: 'POs', head: ['Expected Date', 'PO Date', 'Store', 'PO No', 'PO Status', 'TO No', 'Match', 'Lines', 'Ordered Qty', 'Dispatched Qty', 'GRN Qty', 'GRN Fill %', 'Synced At'],
        rows: d.pos.map(function (x) { return [x.date, x.poDate, x.store, x.po, x.status, x.to, x.match, x.lines, x.ord, x.disp, x.recv, x.ord ? Math.round(x.recv / x.ord * 1000) / 10 : '', x.synced]; }) },
      { name: 'Lines', head: ['Expected Date', 'Store', 'PO No', 'PO Status', 'TO No', 'Item No', 'Description', 'Ordered Qty', 'Dispatched Qty', 'GRN Qty'],
        rows: d.lines.map(function (l) { return [l.date, l.store, l.po, l.status, l.to, l.code, l.name, l.ord, l.disp, l.recv]; }) },
      { name: 'By store', head: ['Store', 'POs', 'Ordered Qty', 'Dispatched Qty', 'GRN Qty', 'GRN Fill %', 'Not received', 'No transfer'],
        rows: d.stores.map(function (x) { return [x.store, x.pos, x.ord, x.disp, x.recv, x.ord ? Math.round(x.recv / x.ord * 1000) / 10 : '', x.open, x.noTo]; }) }]);
    if (u.tab === 'log') return xlsxOut('Activity' + sfx, [{ name: 'Uploads', head: ['Time', 'Type', 'File', 'Rows', 'By', 'Notes'], rows: d.uploads.map(function (x) { return [x.time, x.type, x.file, x.rows, x.by, x.notes]; }) },
      { name: 'Activity', head: ['Time', 'User', 'Action', 'Detail'], rows: d.activity.map(function (x) { return [x.time, x.user, x.action, x.detail]; }) }]);
  }
  function repPlanLines(k) {
    var d = S.data.rep, p = k.split('|'), f = S.profile.fields;
    var ls = d.lines.filter(function (l) { return l.date === p[0] && l.planId === p[1]; });
    modal('Order · ' + esc(fmtD(p[0])) + ' · ' + esc(p[1]), '<div class="tw"><table class="t"><thead><tr><th>SKU</th><th>Priority</th><th class="r">SOH UAE</th><th class="r">DOH UAE</th><th class="r">PAR</th><th class="r">Order qty</th><th class="r">Final qty</th><th>Status</th><th>Type</th></tr></thead><tbody>' +
      ls.map(function (l) { return '<tr><td>' + nm(l.name) + '</td><td>' + esc(l.prio) + '</td><td class="r">' + n0(l.citySoh) + '</td><td class="r">' + n2(l.cityDoh) + '</td><td class="r">' + n1(l.par) + '</td><td class="r">' + n1(l.orderQty) + '</td><td class="r"><b>' + n1(l.finalQty) + '</b></td><td>' + esc(l.status) + '</td><td>' + (l.delivery === 'Priority delivery' ? 'Priority' : 'Normal') + '</td></tr>'; }).join('') + '</tbody></table></div>');
    document.querySelector('#modal .modal').classList.add('wide');
  }

  // ------------------------------------------------------------ Profile
  function vProfile() {
    var p = S.profile;
    var lv = ['None', 'View', 'Edit', 'Approve'];
    var body = '<div class="grid2"><section class="card"><div class="hd"><h2>' + esc(p.name) + '</h2><span class="chip c-blu">' + esc(p.role) + '</span></div><div class="bd" style="display:flex;flex-direction:column;gap:10px">' +
      '<span>' + esc(p.email) + '</span><span>Locations: <b>' + (p.allLocations ? 'All' : esc(p.locations.join(', '))) + '</b></span><div class="tw"><table class="t"><thead><tr><th>Screen</th><th>Access</th></tr></thead><tbody>' +
      Object.keys(p.perms).map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + lv[p.perms[k]] + '</td></tr>'; }).join('') + '<tr><td>DRR / unit cost / value</td><td>' + (p.fields.DRR ? 'Visible' : 'Hidden') + ' / ' + (p.fields['Unit cost'] ? 'Visible' : 'Hidden') + ' / ' + (p.fields.Value ? 'Visible' : 'Hidden') + '</td></tr></tbody></table></div></div></section>' +
      '<section class="card"><div class="hd"><h2>Change PIN</h2></div><form id="f-pin" class="bd" style="display:flex;flex-direction:column;gap:10px"><label class="field">Current PIN<input class="inp" name="old" type="password" inputmode="numeric" maxlength="6" required></label><label class="field">New 6-digit PIN<input class="inp" name="n1" type="password" inputmode="numeric" maxlength="6" required></label><label class="field">Repeat new PIN<input class="inp" name="n2" type="password" inputmode="numeric" maxlength="6" required></label><button class="btn pri" type="submit">Change PIN</button></form></section></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn danger" data-act="signout">Sign out</button>' + (DEMO ? '<button class="btn" data-act="demo-reset">Reset demo data</button>' : '') + '</div>';
    shell('profile', '', body);
  }

  // ------------------------------------------------------------ modal
  function modal(title, body, foot) {
    closeModal();
    var m = document.createElement('div'); m.className = 'modal-bg'; m.id = 'modal';
    m.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + title.replace(/<[^>]+>/g, '') + '"><div class="hd"><h3>' + title + '</h3><button class="x" data-act="close" aria-label="Close">×</button></div><div class="bd">' + body + '</div>' + (foot ? '<div class="ft">' + foot + '</div>' : '') + '</div>';
    m.addEventListener('click', function (e) { if (e.target === m) closeModal(); });
    document.body.appendChild(m);
  }
  function closeModal() { var m = document.getElementById('modal'); if (m) m.remove(); }

  // ------------------------------------------------------------ v2.8 · navigation status (badges, hub card)
  function isSuper() { return !!(S.profile && (S.profile.role === 'Admin' || S.profile.superUser)); }
  function navRefresh(force) {
    if (!S.profile || !can('Dashboard')) return;
    if (!force && S.nav && Date.now() - S.nav.t < 300000) return;
    if (S.navBusy) return; S.navBusy = true;
    api('dashboard').then(function (d) { S.navBusy = false; navFrom(d); }).catch(function () { S.navBusy = false; });
  }
  function navFrom(d) {
    var hub = (S.settings || {}).hub || 'Al - Quoz', h = (d.locations || []).filter(function (l) { return l.name === hub; })[0];
    var due = (d.counting || []).filter(function (c) { return S.profile.locations.indexOf(c.loc) >= 0 && c.status !== 'Completed'; }).length;
    S.nav = { t: Date.now(), below: d.kpi.below, order: d.kpi.order, due: due, hub: h ? { name: hub, doh: h.doh, par: h.par, value: h.value, soh: h.soh } : null, value: d.kpi.value };
    var side = document.getElementById('side'); if (side && S.route) { var y = side.scrollTop; side.outerHTML = sideHtml(S.route); var ns = document.getElementById('side'); if (ns) ns.scrollTop = y; }
  }
  function badge(k) {
    var N = S.nav; if (!N) return '';
    if (k === 'below' && N.below) return '<em class="bdg">' + n0(N.below) + '</em>';
    if (k === 'order' && N.order) return '<em class="bdg amb">' + n0(N.order) + '</em>';
    if (k === 'count' && N.due) return '<em class="bdg red">Due</em>';
    if (k === 'drafts' && S.data.trReg && S.data.trReg.drafts && S.data.trReg.drafts.length) return '<em class="bdg amb">' + S.data.trReg.drafts.length + '</em>';
    return '';
  }
  function hubCard() {
    var N = S.nav; if (!N || !N.hub) return '';
    var h = N.hub, trig = ((S.settings || {}).tr || {}).shortTrigger || 1.5, max = Math.max(4, (h.par || 3) * 1.4);
    var short = h.doh !== null && h.doh < trig, low = h.doh !== null && h.par && h.doh < h.par;
    var w = h.doh === null ? 0 : Math.min(100, h.doh / max * 100), mk = Math.min(100, trig / max * 100);
    return '<section class="hubc" aria-label="Hub status"><div class="r1"><b>Hub · ' + esc(h.name) + '</b><span class="chip ' + (short ? 'c-red' : low ? 'c-amb' : 'c-grn') + '">' + (short ? 'Shortage' : low ? 'Below PAR' : 'Normal') + '</span></div>' +
      '<div class="r2"><span>Cover</span><b>' + (h.doh === null ? '–' : n2(h.doh) + ' d') + '</b></div><div class="hbar"><div style="width:' + w + '%" class="' + (short ? 'red' : low ? 'amb' : '') + '"></div><i style="left:' + mk + '%"></i></div>' +
      '<div class="t-mut">Shortage mode below ' + trig + ' d (marker)</div>' + (h.value !== null && h.value !== undefined ? '<div class="r2" style="border-top:1px solid var(--line);padding-top:6px"><span>Stock value</span><b>AED ' + n0(h.value) + '</b></div>' : '') + '</section>';
  }
  function sideHtml(view) {
    var g = menu();
    var groups = g.filter(function (grp) { return grp[0] !== 'Account'; }).map(function (grp) {
      return '<div class="navgrp"><span>' + grp[0] + '</span>' + grp[1].map(function (x) { return '<a href="#' + x[0] + '" data-nav="' + esc(x[1].toLowerCase()) + '" class="' + (x[0] === view ? 'on' : '') + '">' + ico(x[2], 16) + '<span class="lb">' + x[1] + '</span>' + badge(x[4]) + '</a>'; }).join('') + '</div>';
    }).join('');
    var p = S.profile, ini = String(p.name || p.email || '?').replace(/\(.*?\)/g, '').replace(/[^A-Za-z\s]/g, ' ').trim().split(/\s+/).map(function (s) { return s.charAt(0); }).join('').slice(0, 2).toUpperCase() || '?';
    return '<nav class="side" id="side" aria-label="Main menu"><a class="ws" href="#home">' + brandHtml(S.settings.appName) + '</a>' +
      '<label class="nsearch">' + ico('search', 14) + '<input id="nav-q" placeholder="Search page or flower" aria-label="Search" autocomplete="off"><kbd>/</kbd></label>' + groups + hubCard() +
      '<div class="sstat"><i class="' + (DEMO ? 'amb' : '') + '"></i>' + (DEMO ? 'Demo data in this browser' : 'Google Sheets · connected') + ' · v' + APP_V + (!DEMO && (S.settings || {}).version !== APP_V ? ' <b class="t-red">server ' + esc((S.settings || {}).version || 'old') + '</b>' : '') + '</div>' +
      '<a class="side-foot" href="#profile"><span class="av">' + esc(ini) + '</span><span><b>' + esc(p.name) + '</b><small>' + esc(p.role) + (isSuper() && p.role !== 'Admin' ? ' · super user' : '') + ' · ' + (p.allLocations ? 'all locations' : esc(p.locations.join(', '))) + '</small></span></a></nav>';
  }

  // ------------------------------------------------------------ v2.8 · Stores & data (stores, minimum transfer qty, historical import, count cleaner)
  function vSetup() {
    S.ui.setup = S.ui.setup || { tab: 'stores' };
    var t = S.ui.setup.tab;
    if ((t === 'import' || t === 'cleaner') && !isSuper()) t = S.ui.setup.tab = 'stores';
    loading('setup');
    var p = t === 'stores' ? api('stores') : t === 'min' ? Promise.all([api('minQty'), api('stores')]).then(function (a) { a[0].stores = a[1]; return a[0]; })
      : t === 'import' ? api('importStatus') : api('countList', { from: S.ui.setup.cf, to: S.ui.setup.ct, location: S.ui.setup.cl });
    p.then(function (d) { S.data.setup = d; drawSetup(); }).catch(function (e) { shell('setup', '', setupTabs() + '<div class="status-box err">' + esc(e.message) + '</div>'); });
  }
  function setupTabs() {
    var tabs = [['stores', 'Stores'], ['min', 'Minimum transfer qty']];
    if (isSuper()) tabs.push(['import', 'Historical data import'], ['cleaner', 'Stock count cleaner']);
    return '<div class="bar"><div class="seg">' + tabs.map(function (x) { return '<button class="' + (S.ui.setup.tab === x[0] ? 'on' : '') + '" data-act="su-tab" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div>';
  }
  function drawSetup() {
    var t = S.ui.setup.tab, d = S.data.setup, body = setupTabs(), tools = '';
    if (t === 'stores') {
      var ed = d.can.edit;
      tools = ed ? '<button class="btn pri" data-act="st-add">Add store</button>' : '';
      body += kp([['Stores', d.rows.filter(function (r) { return r.active && !r.hub; }).length, 'active, excl. hub'], ['In transfer plan', d.rows.filter(function (r) { return r.active && r.transfer; }).length, 'supplied from ' + esc(d.hub)],
        ['Receive vendor GRN', d.rows.filter(function (r) { return r.active && r.grn; }).length, ''], ['Inactive', d.rows.filter(function (r) { return !r.active; }).length, '']]) +
        tbl([['Store'], ['Code'], ['Type'], ['Region'], ['PO tool facility'], ['Transfer plan'], ['Vendor GRN'], ['DRR SKUs', 1], ['Status'], ['']], d.rows.map(function (r) {
          return '<tr>' + td('<b style="font-weight:500">' + esc(r.name) + '</b>' + (r.hub ? ' <span class="chip c-gry">Hub</span>' : '')) + td(esc(r.code)) + td(esc(r.type)) + td(esc(r.region || '–')) +
            td(r.poFac ? esc(r.poFac) : '<span class="t-red">Not mapped</span>') + td(r.hub ? '<span class="t-mut">Supplier</span>' : r.transfer ? '<span class="chip c-grn">Yes</span>' : '<span class="chip c-gry">No</span>') +
            td(r.grn ? '<span class="chip c-blu">Yes</span>' : '<span class="t-mut">–</span>') + td(r.hasDrr ? n0(r.drrSkus) : '<span class="t-red">No DRR</span>', 1) +
            td('<span class="chip ' + (r.active ? 'c-grn' : 'c-gry') + '">' + (r.active ? 'Active' : 'Inactive') + '</span>') + td(ed ? '<button class="btn sm" data-act="st-edit" data-n="' + esc(r.name) + '">Edit</button>' : '') + '</tr>';
        }), 'No stores.') +
        '<p class="note">A new store gets a DRR column copied from a similar store (× a factor), its PO tool facility, and the transfer / vendor GRN flags. Users with <b>All</b> locations see it at once; give other users access in Users &amp; access. ' +
        'The hub (' + esc(d.hub) + ') and any location of type Hub or Warehouse stay out of the store transfer plan and the fill-rate dashboards, and remain in stock views.</p>';
    } else if (t === 'min') {
      var by = {}; d.rows.forEach(function (r) { (by[r.store] = by[r.store] || { store: null, items: 0 }); if (r.code) by[r.store].items++; else by[r.store].store = r.min; });
      var stores = d.stores.rows.filter(function (r) { return r.active && r.transfer; });
      body += '<section class="card"><div class="hd"><h2>Rule</h2><span class="t-mut" style="font-size:12px">Applied to every store transfer line after the hub stock is shared</span></div><div class="bd" style="display:flex;flex-wrap:wrap;gap:12px 24px;align-items:end">' +
        '<label class="field">Default minimum (stems per line)<input class="inp num" style="width:110px" type="number" min="0" step="1" id="mq-def" value="' + d.rule.dflt + '"' + (can('Control', 2) ? '' : ' disabled') + '></label>' +
        '<label class="field">Round up from (% of minimum)<input class="inp num" style="width:110px" type="number" min="0" max="100" step="5" id="mq-pct" value="' + d.rule.pct + '"' + (can('Control', 2) ? '' : ' disabled') + '></label>' +
        (can('Control', 2) ? '<button class="btn pri" data-act="mq-save">Save</button>' : '') +
        '<div class="mqrule"><span class="chip c-gry">Below ' + d.rule.pct + '% of min</span> skipped · <span class="chip c-amb">' + d.rule.pct + '% up to min</span> rounded up to the minimum if the hub has the stock · <span class="chip c-grn">min or more</span> sent as planned</div></div></section>' +
        '<div class="grid2"><section class="card"><div class="hd"><h2>Minimum by store</h2><span class="t-mut" style="font-size:12px">Store rows of the upload; blank = default ' + d.rule.dflt + '</span></div><div class="tw"><table class="t"><thead><tr><th>Store</th><th class="r">Min stems / line</th><th class="r">Item exceptions</th></tr></thead><tbody>' +
        stores.map(function (s) { var b = by[s.name] || {}; return '<tr><td>' + esc(s.name) + '</td><td class="r">' + (b.store === null || b.store === undefined ? '<span class="t-mut">' + d.rule.dflt + ' (default)</span>' : '<b>' + n0(b.store) + '</b>') + '</td><td class="r">' + (b.items || '–') + '</td></tr>'; }).join('') + '</tbody></table></div></section>' +
        '<section class="card"><div class="hd"><h2>Bulk upload</h2>' + (can('Control', 2) ? '<button class="btn sm" data-act="tpl" data-k="min">Download template</button>' : '') + '</div><div class="bd" style="display:flex;flex-direction:column;gap:12px">' +
        '<p class="note">Columns: <b>Store</b> · <b>Min Qty</b> · Item No (optional). A row without Item No sets the store minimum; a row with Item No sets that item at that store. The upload replaces the whole list.</p>' +
        (can('Control', 2) ? '<div class="drop"><b>Upload Excel or CSV</b><br><input type="file" accept=".xlsx,.xls,.csv" data-act="up-min" aria-label="Minimum qty file"></div><div id="up-min-res"></div>' : '') + '</div></section></div>';
    } else if (t === 'import') {
      var u = S.ui.imp = S.ui.imp || { kind: 'soh', location: '', overwrite: false, setLive: true };
      var st = d, line = function (k, label, o) { return '<tr><td><b style="font-weight:500">' + label + '</b></td><td>' + (o && o.days ? esc(fmtD(o.from)) + ' → ' + esc(fmtD(o.to)) : '<span class="t-mut">none</span>') + '</td><td class="r">' + (o ? n0(o.days) : 0) + '</td></tr>'; };
      var grnRows = Object.keys(st.grn || {}).map(function (l) { return line('grn', 'Vendor GRN · ' + esc(l), st.grn[l]); }).join('');
      var kinds = [['soh', 'Closing SOH (day-end stock)'], ['vorder', 'Vendor orders (DXB / AUH)'], ['tplan', 'Store transfer plan (system plan)'], ['grn', 'Vendor GRN (DXB or AUH)']];
      var cov = st.coverage && st.coverage.length ? '<section class="card"><div class="hd"><h2>Closing stock history by location</h2><span class="t-mut" style="font-size:12px">Check that every location has history</span></div><div class="tw"><table class="t"><thead><tr><th>Location</th><th class="r">Days with stock</th><th class="r">Days from the team file</th><th>Last day with stock</th><th class="r">Stems on ' + esc(fmtD(st.coverage[0].latestDate)) + '</th></tr></thead><tbody>' +
        st.coverage.map(function (o) { var bad = !o.daysWithStock || o.latest <= 0; return '<tr><td>' + esc(o.location) + '</td><td class="r ' + (o.daysWithStock ? '' : 't-red') + '">' + n0(o.daysWithStock) + '</td><td class="r">' + n0(o.importedDays) + '</td><td>' + (o.lastDay ? esc(fmtD(o.lastDay)) : '<span class="t-red">none</span>') + '</td><td class="r ' + (bad ? 't-red' : '') + '">' + n0(o.latest) + '</td></tr>'; }).join('') +
        '</tbody></table></div></section>' : '';
      var curT = st.current ? '<section class="card"><div class="hd"><h2>Current stock now</h2><span class="t-mut" style="font-size:12px">What the dashboard uses · last change per location</span></div><div class="tw"><table class="t"><thead><tr><th>Location</th><th class="r">SOH (stems)</th><th>Last change</th><th>Source</th></tr></thead><tbody>' +
        st.current.map(function (o) { return '<tr><td>' + esc(o.location) + '</td><td class="r ' + (o.soh ? '' : 't-red') + '">' + n0(o.soh) + '</td><td>' + esc(o.at ? ddmm(o.at) : '–') + '</td><td class="t-mut">' + esc(o.source || '') + '</td></tr>'; }).join('') +
        '</tbody></table></div><div class="bd" style="border-top:1px solid var(--line)"><p class="note">To set it from the team\'s closing file: Data = Closing SOH, tick <b>Also set current stock</b>, upload the latest closing file (any day; app receipts and transfers after it are added back).</p></div></section>' : '';
      body += '<div class="grid2"><section class="card"><div class="hd"><h2>Data in the app</h2><span class="t-mut" style="font-size:12px">Days with data</span></div><div class="tw"><table class="t"><thead><tr><th>Data</th><th>Range</th><th class="r">Days</th></tr></thead><tbody>' +
        line('soh', 'Closing SOH (history)', st.soh) + line('vorder', 'Vendor orders', st.vorder) + line('tplan', 'Store transfer plan', st.tplan) + grnRows + line('po', 'PO tool lines (actual transfers)', st.po) + '</tbody></table></div></section>' +
        '<section class="card"><div class="hd"><h2>Import a file</h2><button class="btn sm" data-act="tpl" data-k="imp-' + u.kind + '">Download template</button></div><div class="bd" style="display:flex;flex-direction:column;gap:12px">' +
        '<label class="field">Data<select class="inp" id="imp-kind">' + kinds.map(function (k) { return '<option value="' + k[0] + '" ' + (u.kind === k[0] ? 'selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select></label>' +
        (u.kind === 'grn' ? '<label class="field">Receiving location (when the file has no location column)<select class="inp" id="imp-loc"><option value="">From the file</option>' + Object.keys(st.grn || {}).map(function (l) { return '<option ' + (u.location === l ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></label>' : '') +
        (u.kind !== 'grn' && u.kind !== 'vorder' ? '<label style="display:flex;gap:8px;align-items:center;font-size:13px"><input type="checkbox" id="imp-ow" ' + (u.overwrite ? 'checked' : '') + '> ' + (u.kind === 'soh' ? 'Also replace locations counted in the app on those days' : 'Replace days already in the app with the file') + '</label>' : '') +
        (u.kind === 'soh' ? '<label style="display:flex;gap:8px;align-items:flex-start;font-size:13px"><input type="checkbox" id="imp-live" ' + (u.setLive ? 'checked' : '') + ' style="margin-top:3px"> <span>Also set <b>current stock</b> from the last day in the file, per location. Items of that location not in the file become 0. Receipts and transfers entered in the app after that day are added back. Skipped only where the app already holds newer stock (a later count or a newer closing). The team&#39;s daily file (Date · BC-Code · DXB · AUH · UMM … columns) can be uploaded as it is.</span></label>' : '') +
        '<div class="drop"><b>Upload Excel or CSV</b><br><input type="file" accept=".xlsx,.xls,.csv" data-act="up-imp" aria-label="Import file"></div><div id="imp-res"></div>' +
        '<p class="note">' + ({ soh: 'Date · Location · Item No · SOH. Goes into the daily closing stock history (reports, DOH by date, consumption). Live stock is not changed.',
          vorder: 'Date · Item No · Qty (UAE) · Location (DXB / AUH) · Type · Delivery. Saved as the vendor order of record per delivery day (HIST-yymmdd): the GRN fill rate compares GRN against it, ahead of the plan approved in the app. Re-uploading a day replaces the earlier upload of that day.',
          tplan: 'Date · Location · Item No · Plan qty. Saved as the system transfer plan per store and day – the baseline for fulfilment and system vs adhoc. Hub rows are skipped.',
          grn: 'Date · Item No · Received · Rejected (optional) · Vendor, DO no., Reason, Order qty (optional). Column names are detected; a different layout (e.g. the AUH file) works when it has a date, item code and received qty. Stock is not changed – the closing SOH holds it. Days already entered in the app are never overwritten.' })[u.kind] + '</p></div></section></div>' +
        '<p class="note">Large files are sent month by month. Each import shows a preview first; nothing is saved until you confirm. Re-importing the same days replaces the earlier import (no duplicates). Closing SOH: on days the app already has, the file replaces every location that was not counted in the app that day (tick Replace to replace counted locations too).</p>' + cov + curT;
    } else if (t === 'cleaner') {
      var cu = S.ui.setup;
      body += '<form class="bar" id="f-clean"><label class="field">From<input class="inp" type="date" name="from" value="' + esc(d.from) + '"></label><label class="field">To<input class="inp" type="date" name="to" value="' + esc(d.to) + '"></label>' +
        '<label class="field">Location<select class="inp" name="location"><option value="">All</option>' + d.locations.map(function (l) { return '<option ' + (cu.cl === l ? 'selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></label><button class="btn" type="submit">Apply</button></form>' +
        tbl([['Count date'], ['Location'], ['Type'], ['Counted by'], ['Submitted'], ['SKUs', 1], ['Counted stems', 1], ['Variance', 1], ['Status'], ['']], d.rows.map(function (r) {
          return '<tr>' + td(esc(fmtD(r.date))) + td('<b style="font-weight:500">' + esc(r.loc) + '</b>') + td(esc(r.type)) + td(esc(r.by), 0, 't-mut') + td(esc(ddmm(r.at))) + td(n0(r.lines), 1) + td(n0(r.counted), 1) + td(n1(r.variance), 1, r.variance < 0 ? 't-red' : '') +
            td(r.status === 'Removed' ? '<span class="chip c-gry" title="' + esc((r.removedBy || '') + ': ' + (r.reason || '')) + '">Removed</span>' : '<span class="chip c-grn">Active</span>') +
            td(r.status === 'Removed' ? '' : '<button class="btn sm danger" data-act="cl-remove" data-id="' + esc(r.id) + '">Remove for recount</button>') + '</tr>';
        }), 'No stock counts in this period.') +
        '<p class="note">One full count (Mid day count) per location per day. Removing a wrong count takes it out of all reports, undoes its stock change (when no later count exists) and lets that location count again for that date. The count stays in the log as Removed, with your name and reason.</p>';
    }
    shell('setup', tools, body);
  }
  function storeModal(name) {
    var d = S.data.setup, r = name ? d.rows.filter(function (x) { return x.name === name; })[0] : null, isNew = !r;
    r = r || { name: '', code: '', type: 'Branch', region: 'DXB', poFac: '', transfer: true, grn: false, active: true };
    var others = d.rows.filter(function (x) { return x.hasDrr && !x.hub; });
    modal(isNew ? 'Add store' : 'Edit · ' + esc(r.name),
      '<div class="grn-head">' +
      '<label class="field">Store name *<input class="inp" id="st-name" value="' + esc(r.name) + '" ' + (isNew ? '' : 'disabled') + ' maxlength="40" placeholder="e.g. Fujairah"></label>' +
      '<label class="field">Code *<input class="inp" id="st-code" value="' + esc(r.code) + '" maxlength="8" placeholder="FUJ" style="text-transform:uppercase"></label>' +
      '<label class="field">Type<select class="inp" id="st-type">' + ['Branch', 'Dark store', 'Hub', 'Warehouse'].map(function (x) { return '<option ' + (x === r.type ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label class="field">Region<select class="inp" id="st-region">' + ['DXB', 'AUH', 'Northern'].map(function (x) { return '<option ' + (x === r.region ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label class="field">PO tool facility<input class="inp" id="st-fac" list="st-facs" value="' + esc(r.poFac) + '" placeholder="e.g. B2C-FUJ"><datalist id="st-facs">' + d.facilities.map(function (f) { return '<option value="' + esc(f) + '">'; }).join('') + '</datalist></label>' +
      (isNew ? '<label class="field">Copy DRR from<select class="inp" id="st-drr"><option value="">Start at 0</option>' + others.map(function (x) { return '<option>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
        '<label class="field">DRR factor<input class="inp num" id="st-fct" type="number" min="0" max="5" step="0.05" value="1"></label>' : '') + '</div>' +
      '<div class="chk" style="margin-top:4px"><label><input type="checkbox" id="st-tr" ' + (r.transfer ? 'checked' : '') + '> In store transfer plan</label><label><input type="checkbox" id="st-grn" ' + (r.grn ? 'checked' : '') + '> Receives vendor GRN</label>' +
      (isNew ? '' : '<label><input type="checkbox" id="st-act" ' + (r.active ? 'checked' : '') + '> Active</label>') + '</div>' +
      (isNew ? '<p class="note">DRR factor 0.5 = half of the source store’s DRR. Upload a proper DRR later as usual.</p>' : ''),
      '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="st-save">' + (isNew ? 'Add store' : 'Save') + '</button>');
    document.getElementById('st-save').onclick = function () {
      var b = this, v = function (id) { var e = document.getElementById(id); return e ? e.value : ''; }, c = function (id) { var e = document.getElementById(id); return e ? e.checked : undefined; };
      b.disabled = true;
      api('saveStore', { isNew: isNew, name: isNew ? v('st-name').trim() : r.name, code: v('st-code').trim(), type: v('st-type'), region: v('st-region'), poFac: v('st-fac').trim(), transfer: c('st-tr'), grn: c('st-grn'),
        active: isNew ? true : c('st-act'), drrFrom: v('st-drr'), drrFactor: v('st-fct') })
        .then(function (res) { closeModal(); toast(res.name + ' saved', 'ok'); api('me').then(function (m) { setMe(m); vSetup(); }).catch(vSetup); })
        .catch(function (e) { b.disabled = false; toast(e.message, 'err'); });
    };
  }
  function cleanerRemove(id) {
    var r = S.data.setup.rows.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    modal('Remove stock count', '<p><b>' + esc(r.loc) + '</b> · ' + esc(fmtD(r.date)) + ' · ' + esc(r.type) + ' by ' + esc(r.by) + ' · ' + n0(r.lines) + ' SKUs.</p>' +
      '<p class="note">The count is removed from reports and its stock change is undone (if no later count exists). ' + esc(r.loc) + ' can then count again for ' + esc(fmtD(r.date)) + '.</p>' +
      '<label class="field">Reason *<input class="inp" id="cl-r" placeholder="e.g. counted wrong store sheet"></label>',
      '<button class="btn" data-act="close">Cancel</button><button class="btn danger" id="cl-go">Remove count</button>');
    document.getElementById('cl-go').onclick = function () {
      var why = document.getElementById('cl-r').value.trim(); if (!why) { toast('Enter the reason.', 'err'); return; }
      var b = this; b.disabled = true;
      api('removeCount', { countId: id, reason: why }).then(function (x) { closeModal(); toast('Count removed · ' + x.location + ' can count again' + (x.live ? ' · stock change undone' : x.laterCount ? ' · a later count holds the current stock' : ''), 'ok'); vSetup(); })
        .catch(function (e) { b.disabled = false; toast(e.message, 'err'); });
    };
  }
  /** Reads the file, previews it (all parts), then imports it part by part after confirmation. */
  function importFile(file) {
    var u = S.ui.imp, res = document.getElementById('imp-res');
    var say = function (h) { if (res) res.innerHTML = h; };
    say('<div class="loading" style="padding:12px"><div class="spin"></div>Reading ' + esc(file.name) + '…</div>');
    withXlsx().then(function (X) { return file.arrayBuffer().then(function (buf) { return bestSheet(X, buf); }); })
      .then(function (rows) {
        var base = { kind: u.kind, location: u.location, overwrite: u.overwrite, setLive: u.kind === 'soh' && !!u.setLive, fileName: file.name };
        return api('importHist', Object.assign({ rows: rows.slice(0, 40), commit: false }, base)).then(function (h) {
          var head = rows.slice(0, h.headerRow + 1), body = rows.slice(h.headerRow + 1), groups = {}, order = [];
          body.forEach(function (r) { var k = String(r[h.dateCol]); if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(r); });
          var parts = [], cur = [];
          order.forEach(function (k) { if (cur.length && cur.length + groups[k].length > 25000) { parts.push(cur); cur = []; } cur = cur.concat(groups[k]); });
          if (cur.length) parts.push(cur);
          var run = function (commit, i, acc, onDone) {
            if (i >= parts.length) return onDone(acc);
            say('<div class="loading" style="padding:12px"><div class="spin"></div>' + (commit ? 'Importing' : 'Checking') + ' part ' + (i + 1) + ' of ' + parts.length + '…</div>');
            api('importHist', Object.assign({ rows: head.concat(parts[i]), commit: commit, chunk: (i + 1) + '/' + parts.length, sortNow: i === parts.length - 1 }, base)).then(function (r) {
              ['rowsRead', 'lines', 'unknownItems', 'zeroed', 'future', 'blank', 'totalQty', 'totalRej', 'written', 'storeDays', 'hubRows'].forEach(function (f) { acc[f] = (acc[f] || 0) + (r[f] || 0); });
              acc.dates = (acc.dates || []).concat(r.dates); acc.skipped = (acc.skipped || []).concat(r.skippedDates); acc.kept = (acc.kept || []).concat(r.keptLocDays || []); acc.replaced = (acc.replaced || []).concat(r.replacedDates);
              acc.unknownList = (acc.unknownList || []).concat(r.unknownItemList).filter(function (x, j, a) { return a.indexOf(x) === j; }).slice(0, 12);
              acc.errors = (acc.errors || []).concat(r.errors); acc.cols = r.cols; acc.basis = r.dateBasis || acc.basis;
              acc.orderDates = (acc.orderDates || []).concat(r.orderDates || []); acc.appPlan = (acc.appPlan || []).concat(r.appPlanDays || []);
              (r.live || []).forEach(function (o) { acc.live = (acc.live || {}); var cur = acc.live[o.location]; if (!cur || o.date >= cur.date) acc.live[o.location] = o; });
              ['byRegion', 'byLocation'].forEach(function (f) { if (r[f]) { acc[f] = acc[f] || {}; Object.keys(r[f]).forEach(function (k) { acc[f][k] = (acc[f][k] || 0) + r[f][k]; }); } });
              run(commit, i + 1, acc, onDone);
            }).catch(function (e) { say('<div class="status-box err">' + (commit ? 'Stopped at part ' + (i + 1) + ' of ' + parts.length + ' (earlier parts are saved; import the file again to finish): ' : '') + esc(e.message) + '</div>'); });
          };
          run(false, 0, {}, function (a) {
            if (base.setLive && !a.live) {
              var sv = (S.settings || {}).version || '';
              if (sv !== APP_V) { say('<div class="status-box err">The server runs ' + esc(sv || 'an older version') + ', the app v' + APP_V + ': current stock cannot be set. Deploy the new Code.gs as a new version (Deploy → Manage deployments → Edit → New version), reload, and try again.</div>'); return; }
              var why = ['Rows read <b>' + n0(a.rowsRead || 0) + '</b>', 'usable lines <b>' + n0(a.lines || 0) + '</b>', 'parts ' + parts.length];
              if (a.blank) why.push('<b>' + n0(a.blank) + '</b> row(s) without a readable date or item code');
              if (a.future) why.push('<b>' + n0(a.future) + '</b> row(s) dated after today');
              (a.errors || []).filter(function (x, j, arr) { return arr.indexOf(x) === j; }).forEach(function (e) { why.push(esc(e)); });
              say('<div class="status-box err"><b>No stock could be read from this file</b>, so current stock was not changed. ' + why.join(' · ') + '.<br>Columns found: ' + esc(Object.keys(a.cols || {}).map(function (k) { return k + ' = ' + a.cols[k]; }).join(' · ') || 'none') +
                '.<br>Expected: Date · BC-Code · one column per location (DXB, AUH, UMM …), or Date · Location · Item No · SOH. Send this file to the admin if it looks right.</div>');
              return;
            }
            var ds = a.dates.filter(function (x, j, arr) { return arr.indexOf(x) === j; }).sort(), sk = a.skipped.filter(function (x, j, arr) { return arr.indexOf(x) === j; }).sort(), rp = a.replaced.filter(function (x, j, arr) { return arr.indexOf(x) === j; }).sort();
            var mapCols = Object.keys(a.cols || {}).map(function (k) { return k + ' = ' + esc(a.cols[k]); }).join(' · ');
            var info = ['Rows read <b>' + n0(a.rowsRead) + '</b>', 'Lines <b>' + n0(a.lines) + '</b>', 'Days <b>' + ds.length + '</b>' + (ds.length ? ' (' + esc(fmtD(ds[0])) + ' → ' + esc(fmtD(ds[ds.length - 1])) + ')' : ''),
              u.kind === 'grn' ? 'Received <b>' + n0(a.totalQty) + '</b> · rejected <b>' + n0(a.totalRej) + '</b>' : 'Total qty <b>' + n0(a.totalQty) + '</b>',
              a.byRegion ? 'By region: ' + Object.keys(a.byRegion).map(function (k) { return esc(k) + ' ' + n0(a.byRegion[k]); }).join(' · ') : '', a.byLocation ? 'By location: ' + Object.keys(a.byLocation).map(function (k) { return esc(k) + ' ' + n0(a.byLocation[k]) + ' lines'; }).join(' · ') : '',
              u.kind === 'vorder' && a.appPlan && a.appPlan.length ? 'App plan also on ' + a.appPlan.filter(function (x, j, arr) { return arr.indexOf(x) === j; }).length + ' day(s) – kept, the vendor order is used for fill rate' : '',
              a.hubRows ? 'Hub rows skipped <b>' + n0(a.hubRows) + '</b>' : '', a.zeroed ? 'Negatives set to 0 <b>' + n0(a.zeroed) + '</b>' : '', a.future ? '<span class="t-amb">Today / future rows skipped ' + n0(a.future) + '</span>' : '',
              sk.length ? '<span class="t-amb">Days already in the app – kept <b>' + sk.length + '</b> (' + esc(sk.slice(0, 6).map(fmtD).join(', ')) + (sk.length > 6 ? '…' : '') + ')</span>' : '',
              rp.length ? (u.kind === 'soh' ? 'Days already in the app, refilled from the file <b>' + rp.length + '</b>' : 'Days replaced <b>' + rp.length + '</b>') : '',
              a.kept && a.kept.length ? 'Kept from the app (counted in the app that day) <b>' + a.kept.length + '</b> location-day(s): ' + esc(a.kept.slice(0, 6).join(', ')) + (a.kept.length > 6 ? '…' : '') : '',
              a.live && u.setLive ? 'Current stock: ' + Object.keys(a.live).sort().map(function (l) { var o = a.live[l]; return esc(l) + ' ' + (/^(Will be set|Set)$/.test(o.status) ? '<b>' + n0(o.stems) + '</b> (' + esc(fmtD(o.date)) + ')' : '<span class="t-amb">' + esc(o.status) + '</span>'); }).join(' · ') : '', a.unknownItems ? '<span class="t-amb">Item codes not in SKU master <b>' + a.unknownItems + '</b> (' + esc(a.unknownList.join(', ')) + ') – kept</span>' : ''].filter(Boolean);
            var errs = a.errors.filter(function (x, j, arr) { return arr.indexOf(x) === j; });
            var lv = a.live && u.setLive ? Object.keys(a.live).map(function (l) { return a.live[l]; }) : [], lvSet = lv.filter(function (o) { return /^(Will be set|Set)$/.test(o.status); }), lvSkip = lv.filter(function (o) { return !/^(Will be set|Set)$/.test(o.status); });
            var liveBox = !u.setLive ? '' : !lv.length ? '<div class="status-box err" style="margin-bottom:8px">Current stock will <b>not</b> change: no location in the file was recognised.</div>'
              : lvSkip.length ? '<div class="status-box ' + (lvSet.length ? 'warn' : 'err') + '" style="margin-bottom:8px">Current stock: <b>' + lvSet.length + ' of ' + lv.length + '</b> location(s) will be set. Not set: ' + lvSkip.map(function (o) { return '<b>' + esc(o.location) + '</b> – ' + esc(o.status.replace(/^Skipped: /, '')); }).join(' · ') + '</div>'
              : '<div class="status-box ok" style="margin-bottom:8px">Current stock will be set for all <b>' + lv.length + '</b> location(s) from the ' + esc(fmtD(lv[0].date)) + ' closing' + (lv.some(function (o) { return o.replay; }) ? ', with app receipts and transfers after that day added back' : '') + '.</div>';
            say(liveBox + '<div class="status-box ' + (errs.length ? 'warn' : 'info') + '">' + info.join(' · ') + (errs.length ? '<br>' + esc(errs.join('; ')) : '') + '<br><span class="t-mut" style="font-size:12px">Columns used: ' + mapCols + ' · ' + parts.length + ' part(s)</span></div>' +
              (a.lines ? '<div style="display:flex;gap:8px;margin-top:8px"><button class="btn pri" id="imp-go">Import ' + n0(a.lines) + ' lines</button><button class="btn" id="imp-cancel">Cancel</button></div>' : ''));
            var go = document.getElementById('imp-go'), cn = document.getElementById('imp-cancel');
            if (cn) cn.onclick = function () { say(''); };
            if (go) go.onclick = function () {
              go.disabled = true;
              run(true, 0, {}, function (b) { S.nav = null; var nSet = b.live ? Object.keys(b.live).filter(function (l) { return b.live[l].status === 'Set'; }).length : 0, nAll = b.live ? Object.keys(b.live).length : 0;
                toast('Imported ' + n0(b.lines) + ' lines' + (u.setLive ? ' · current stock set for ' + nSet + ' of ' + nAll + ' location(s)' : '') + (b.skipped && b.skipped.length ? ' · ' + b.skipped.filter(function (x, j, arr) { return arr.indexOf(x) === j; }).length + ' day(s) kept from the app' : ''), u.setLive && nSet < nAll ? 'err' : 'ok'); vSetup(); });
            };
          });
        });
      }).catch(function (e) { say('<div class="status-box err">' + esc(e.message) + '</div>'); });
  }

  // ------------------------------------------------------------ v2.8 · GRN edit / reverse (super user)
  function grnEdit(no) {
    api('grnDetail', { grnNo: no }).then(function (g) {
      var L = g.lines.map(function (l) { return Object.assign({}, l); });
      var row = function (l, i) { return '<tr><td>' + nm(l.name) + '</td><td class="r">' + (l.pr ? n0(l.pr) : '–') + '</td><td><input class="inp num" style="width:84px;height:30px" type="number" min="0" step="1" data-ge="do" data-i="' + i + '" value="' + l.doQty + '"></td>' +
        '<td><input class="inp num" style="width:72px;height:30px" type="number" min="0" step="1" data-ge="rej" data-i="' + i + '" value="' + l.rejected + '"></td><td><select class="inp" style="height:30px" data-ge="reason" data-i="' + i + '"><option value="">–</option>' + g.reasons.map(function (r) { return '<option ' + (r === l.reason ? 'selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select></td></tr>'; };
      modal('Edit ' + esc(g.grnNo), '<p class="note">' + esc(g.location) + ' · ' + esc(fmtD(g.date)) + (g.imported ? ' · historical import (stock is not changed)' : ' · the change in accepted stems updates stock up to the next stock count') + '</p>' +
        '<div class="grn-head"><label class="field">Vendor<input class="inp" id="ge-vendor" value="' + esc(g.vendor) + '"></label><label class="field">DO / invoice no.<input class="inp" id="ge-do" value="' + esc(g.doNo) + '"></label><label class="field">PR no.<input class="inp" id="ge-pr" value="' + esc(g.prNo) + '"></label></div>' +
        '<div class="tw"><table class="t"><thead><tr><th>Flower</th><th class="r">PR</th><th>DO qty</th><th>Rejected</th><th>Reason</th></tr></thead><tbody>' + L.map(row).join('') + '</tbody></table></div>' +
        '<label class="field">Reason for the change *<input class="inp" id="ge-why" placeholder="e.g. DO qty keyed as 500 instead of 50"></label>',
        '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="ge-save">Save changes</button>');
      document.querySelector('#modal .modal').classList.add('wide');
      document.getElementById('ge-save').onclick = function () {
        var why = document.getElementById('ge-why').value.trim(); if (!why) { toast('Enter the reason for the change.', 'err'); return; }
        document.querySelectorAll('[data-ge]').forEach(function (x) { var l = L[Number(x.getAttribute('data-i'))], k = x.getAttribute('data-ge'); if (k === 'do') l.doQty = Number(x.value) || 0; else if (k === 'rej') l.rejected = Number(x.value) || 0; else l.reason = x.value; });
        var b = this; b.disabled = true;
        api('editGrn', { grnNo: g.grnNo, reason: why, header: { vendor: document.getElementById('ge-vendor').value, doNo: document.getElementById('ge-do').value, prNo: document.getElementById('ge-pr').value }, lines: L })
          .then(function (r) { closeModal(); toast(g.grnNo + ' updated' + stockMsg(r.stock), 'ok'); vGrn(); }).catch(function (e) { b.disabled = false; toast(e.message, 'err'); });
      };
    }).catch(function (e) { toast(e.message, 'err'); });
  }
  function stockMsg(s) {
    if (!s) return '';
    if (s.recordOnly) return ' · recorded only, stock not changed';
    if (s.skipped && !s.added) return ' · stock not changed: already in a later stock update';
    if (s.live) return ' · stock updated' + (s.skipped ? ' (' + s.skipped + ' item(s) already in a later stock update)' : '') + (s.histDays ? ', ' + s.histDays + ' day-end figure(s) corrected' : '');
    if (s.countedOn) return ' · stock not changed: counted on ' + fmtD(s.countedOn) + (s.histDays ? ' (' + s.histDays + ' day-end figure(s) before the count corrected)' : '');
    return '';
  }

  // ------------------------------------------------------------ v2.8 · send to PO tool
  function poQueueModal(nos) {
    var R = S.data.trReg, P = R.po || {}, list = nos.map(trFind).filter(Boolean);
    var ok = list.filter(function (r) { return !r.poNo && r.status !== 'Cancelled' && (P.fac || {})[r.to]; });
    modal('Send to PO tool', '<p>' + ok.length + ' transfer' + (ok.length === 1 ? '' : 's') + ' will be raised in the PO tool by the <b>CircletOS Sync</b> extension on the computer where you are signed in to the PO tool (it checks every 2 minutes). Each PO gets the TO number in Notes, and the PO number comes back here.</p>' +
      '<div class="tw"><table class="t"><thead><tr><th>Transfer</th><th>Buyer</th><th class="r">SKUs</th><th class="r">Qty</th></tr></thead><tbody>' + ok.map(function (r) { return '<tr><td>' + esc(r.no) + '</td><td>' + esc(r.to) + ' · ' + esc(P.fac[r.to]) + '</td><td class="r">' + r.lines + '</td><td class="r">' + n0(r.sent === null ? r.planned : r.sent) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (list.length > ok.length ? '<p class="note">' + (list.length - ok.length) + ' skipped (already has a PO, cancelled, or no PO facility).</p>' : '') + '<p class="note">Supplier ' + esc(P.hubFac || 'hub') + '. If the extension cannot raise it, the transfer shows “Failed” with the reason; use Raise PO (copy / CSV) instead.</p>',
      '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="pq-go" ' + (ok.length ? '' : 'disabled') + '>Send ' + ok.length + '</button>');
    document.getElementById('pq-go').onclick = function () {
      var b = this; b.disabled = true;
      api('queuePo', { nos: ok.map(function (r) { return r.no; }) }).then(function (x) { closeModal(); toast(x.queued.length + ' queued for the PO tool' + (x.skipped.length ? ' · ' + x.skipped.length + ' skipped' : ''), 'ok'); vTransfers(); })
        .catch(function (e) { b.disabled = false; toast(e.message, 'err'); });
    };
  }
  function poCheck(r) {
    if (!r.poNo || r.poOrd === null || r.poOrd === undefined) return '';
    var want = r.sent === null ? r.planned : r.sent, diff = r.poOrd - want;
    return Math.abs(diff) < 0.5 ? '<span class="chip c-grn" title="PO qty matches the transfer">✓ qty</span>' : '<span class="chip c-amb" title="PO ' + n0(r.poOrd) + ' vs transfer ' + n0(want) + '">' + (diff > 0 ? '+' : '') + n0(diff) + '</span>';
  }
  function poQueueChip(r) {
    if (r.poQueue === 'Queued') return ' <span class="chip c-blu" title="Waiting for the CircletOS Sync extension">Queued</span> <button class="btn sm" data-act="pq-cancel" data-no="' + esc(r.no) + '">Undo</button>';
    if (r.poQueue === 'Failed') return ' <span class="chip c-red" title="' + esc(r.poError) + '">Failed</span>';
    if (r.poQueue === 'Sent' && !r.poNo) return ' <span class="chip c-blu" title="' + esc(r.poError) + '">PO raised</span>';
    return '';
  }

  // ------------------------------------------------------------ v2.8 · report: system vs adhoc transfers
  function sysAdhocHtml(d) {
    var K = d.kpi, pc = function (a, b) { return b ? (a / b * 100).toFixed(1) + '%' : '–'; };
    var funnel = [['System plan', K.plan, null, 'hub-based plan, store × day × SKU'], ['PO qty · system', K.sys, pc(K.sys, K.plan), 'of plan'], ['PO qty · adhoc', K.adhoc, pc(K.adhoc, K.ord), 'of all PO qty'],
      ['Picked (dispatched)', K.disp, pc(K.disp, K.ord), 'of PO qty'], ['GRN (received)', K.recv, pc(K.recv, K.disp), 'of picked']];
    var mx = Math.max(1, K.plan, K.ord);
    var html = '<section class="card"><div class="hd"><h2>System plan → PO → pick → GRN</h2><span class="t-mut" style="font-size:12px">' + esc(fmtD(d.from)) + ' to ' + esc(fmtD(d.to)) + '</span></div><div class="bd funnel">' +
      funnel.map(function (f, i) { return '<div class="fr"><span>' + f[0] + '</span><div class="fb"><div class="' + (i === 2 ? 'amb' : i === 0 ? 'gry' : '') + '" style="width:' + Math.max(1, f[1] / mx * 100) + '%"></div></div><b>' + n0(f[1]) + '</b><small>' + (f[2] && f[2] !== '–' ? f[2] + ' ' + f[3] : f[3].replace(/^of /, '')) + '</small></div>'; }).join('') +
      '<div class="fsplit"><span>Picked: system <b>' + n0(K.sysDisp) + '</b> · adhoc <b>' + n0(K.adDisp) + '</b></span><span>GRN: system <b>' + n0(K.sysRecv) + '</b> · adhoc <b>' + n0(K.adRecv) + '</b></span><span>Planned but not ordered <b class="t-amb">' + n0(K.missed) + '</b></span></div></div></section>' +
      kp([['POs', K.pos, ''], ['Adhoc POs', K.adhocPos, 'no system line'], ['System + top-up', K.mixedPos, 'extra SKUs or qty above plan'], ['Adhoc share', pc(K.adhoc, K.ord), 'of PO qty'], ['Plan → PO', pc(K.sys, K.plan), 'system qty ordered']]);
    html += '<h3 class="rep-h">By store</h3>' + tbl([['Store'], ['System plan', 1], ['PO system', 1], ['PO adhoc', 1], ['Adhoc %', 1], ['Picked', 1], ['GRN', 1], ['GRN ÷ picked', 1], ['Planned not ordered', 1]],
      d.stores.map(function (s) { return '<tr>' + td('<b style="font-weight:500">' + esc(s.store) + '</b>') + td(n0(s.plan), 1) + td(n0(s.sys), 1) + td(n0(s.adhoc), 1, s.adhoc ? 't-amb' : '') + td(pc(s.adhoc, s.ord), 1) + td(n0(s.disp), 1) + td(n0(s.recv), 1) + td(pc(s.recv, s.disp), 1) + td(n0(s.missed), 1) + '</tr>'; }), 'No data in this period.');
    html += '<h3 class="rep-h">POs</h3>' + tbl([['Expected'], ['Store'], ['PO / transfer'], ['Type'], ['Lines', 1], ['PO qty', 1], ['System', 1], ['Adhoc', 1], ['Picked', 1], ['GRN', 1], ['Remarks']],
      d.pos.map(function (x) {
        return '<tr>' + td(esc(fmtD(x.exp))) + td(esc(x.store)) + td('<b style="font-weight:500">' + esc(x.po) + '</b>' + (x.to && x.to !== x.po ? '<br><small class="t-mut">' + esc(x.to) + '</small>' : x.circlet ? '<br><small class="t-mut">FNP Flower only</small>' : '')) +
          td('<span class="chip ' + (x.type === 'System' ? 'c-grn' : x.type === 'Adhoc' ? 'c-amb' : 'c-blu') + '">' + esc(x.type) + '</span>') + td(x.lines, 1) + td(n0(x.ord), 1) + td(n0(x.sys), 1) + td(n0(x.adhoc), 1, x.adhoc ? 't-amb' : '') + td(n0(x.disp), 1) + td(n0(x.recv), 1) +
          td((x.remark ? '<span title="' + esc(x.remarkBy) + '">' + esc(x.remark) + '</span> ' : '') + (d.canRemark && !x.circlet ? '<button class="btn sm" data-act="po-remark" data-po="' + esc(x.po) + '">' + (x.remark ? 'Edit' : 'Add remark') + '</button>' : ''), 0, '" style="white-space:normal;min-width:180px') + '</tr>';
      }), 'No POs in this period.');
    if (d.topAdhoc.length) html += '<h3 class="rep-h">Most adhoc SKUs</h3>' + tbl([['SKU'], ['Adhoc qty', 1], ['Store-days', 1], ['Stores', 1]], d.topAdhoc.map(function (t) { return '<tr>' + td(nm(t.name)) + td(n0(t.adhoc), 1) + td(t.days, 1) + td(t.stores, 1) + '</tr>'; }), '');
    return html;
  }
  function poRemark(po) {
    var x = S.data.rep.pos.filter(function (p) { return p.po === po; })[0] || {};
    modal('Remark · ' + esc(po), '<p class="note">' + esc(x.store || '') + ' · ' + esc(x.type || '') + ' · adhoc ' + n0(x.adhoc) + ' stems</p><label class="field">Remark (why this transfer was raised)<input class="inp" id="pr-t" maxlength="300" value="' + esc(x.remark || '') + '" placeholder="e.g. corporate order, wedding, stock-out top-up"></label>',
      '<button class="btn" data-act="close">Cancel</button><button class="btn pri" id="pr-go">Save</button>');
    document.getElementById('pr-go').onclick = function () { var b = this; b.disabled = true; api('setPoRemark', { poNo: po, remark: document.getElementById('pr-t').value }).then(function () { closeModal(); toast('Remark saved', 'ok'); vReports(); }).catch(function (e) { b.disabled = false; toast(e.message, 'err'); }); };
  }

  // ------------------------------------------------------------ events
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) { if (!e.target.closest('#side') && !e.target.closest('.menu-btn')) { var sd = document.getElementById('side'); if (sd) sd.classList.remove('open'); } return; }
    var a = el.getAttribute('data-act');
    if (el.tagName === 'INPUT' || el.tagName === 'SELECT') return;
    if (a.indexOf('w-') === 0 && wasteAct(a, el)) return;
    switch (a) {
      case 'ltab': S.ui.ltab = el.getAttribute('data-t'); renderLogin(); break;
      case 'demo-login': doLogin(el.getAttribute('data-e'), el.getAttribute('data-p')); break;
      case 'menu': document.getElementById('side').classList.toggle('open'); break;
      case 'close': closeModal(); break;
      case 'reload': S.fresh = true; route(); S.fresh = false; break;
      case 'g-day': var gdv = el.getAttribute('data-v'), gdh = S.ui.grn.h; gdh.date = gdv; if (gdv < S.data.grnSetup.today) gdh.receivedAt = gdv + 'T12:00'; else if (!gdh.receivedAt || gdh.receivedAt.slice(0, 10) < S.data.grnSetup.today) gdh.receivedAt = S.data.grnSetup.now; grnSave(); drawGrn(); break;
      case 'g-usepack': S.ui.grn.lines[Number(el.getAttribute('data-i'))].direct = false; grnSave(); drawGrn(); break;
      case 'g-packstd': (function () { var pl = S.ui.grn.lines[Number(el.getAttribute('data-i'))]; api('setPackSize', { code: pl.code, pack: gN(pl.pack) }).then(function (r) { S.data.grnSetup.skus.forEach(function (x) { if (x.code === r.code) x.pack = r.pack; }); toast(pl.name + ': standard pack size ' + r.pack + ' stems', 'ok'); drawGrn(); }).catch(function (e) { toast(e.message, 'err'); }); })(); break;
      case 'live-hist': el.disabled = true; toast('Setting current stock from the latest closing…');
        api('liveFromHistory', { commit: true }).then(function (r) { var set = (r.live || []).filter(function (o) { return o.status === 'Set'; }), skip = (r.live || []).filter(function (o) { return o.status !== 'Set'; });
          toast('Current stock set for ' + set.length + ' location(s)' + (skip.length ? ' · not set: ' + skip.map(function (o) { return o.location + ' (' + o.status.replace(/^Skipped: /, '') + ')'; }).join(', ') : ''), skip.length ? 'err' : 'ok'); S.fresh = true; route(); S.fresh = false; })
          .catch(function (er) { el.disabled = false; toast(er.message, 'err'); }); break;
      case 'backup-now': el.disabled = true; toast('Making a backup copy…'); api('backupNow', {}).then(function (r) { toast('Backup saved: ' + r.name, 'ok'); vControl(); }).catch(function (er) { el.disabled = false; toast(er.message, 'err'); }); break;
      case 'signout': signOut(false); break;
      case 'demo-reset': store('ih_demo_book', null); Object.keys(localStorage).forEach(function (k) { if (k.indexOf('ih_count_') === 0) store(k, null); }); location.reload(); break;
      case 'plan-f': S.ui.plan.f = el.getAttribute('data-v'); drawPlan(); break;
      case 'plan-csv': planCsv(); break;
      case 'plan-val': planValidation(); break;
      case 'plan-approve': planApprove(); break;
      case 'plan-loc': planLocModal(el.getAttribute('data-code')); break;
      case 'soh-m': S.ui.soh.m = el.getAttribute('data-v'); drawSoh(); break;
      case 'soh-csv': sohCsv(); break;
      case 'soh-today': S.ui.soh.date = ''; vSoh(); break;
      case 'sv-view': stockView().view = el.getAttribute('data-v'); if (el.getAttribute('data-p') === 'soh') vSoh(); else vDash(); break;
      case 'soh-hist': e.preventDefault(); sohHist(el.getAttribute('data-code')); break;
      case 'hist-m': S.ui.hist.m = el.getAttribute('data-v'); drawHist(); break;
      case 'hist-days': sohHist(S.ui.hist.code, Number(el.getAttribute('data-v'))); break;
      case 'myloc-f': S.ui.myloc.f = el.getAttribute('data-v'); drawMyLoc(); break;
      case 'count-f': S.ui.count.f = el.getAttribute('data-v'); drawCount(); break;
      case 'count-submit': countSubmit(); break;
      case 'count-zero': S.data.count.items.forEach(function (i) { var x = S.ui.count.lines[i.code]; if (!x || x.c === '' || x.c === undefined) setLine(i.code, 'c', 0); }); drawCount(); break;
      case 'step': var c = el.getAttribute('data-code'), x = S.ui.count.lines[c] || {}; var base = x.c === '' || x.c === undefined ? (S.data.count.items.filter(function (i) { return i.code === c; })[0] || {}).system || 0 : Number(x.c);
        setLine(c, 'c', Math.max(0, base + Number(el.getAttribute('data-d')))); var inp = el.parentNode.querySelector('input'); if (inp) inp.value = S.ui.count.lines[c].c; el.closest('.ccard').classList.remove('todo'); break;
      case 'ctl-save': var par = {}; document.querySelectorAll('[data-par]').forEach(function (i) { par[i.getAttribute('data-par')] = Number(i.value); });
        api('saveControl', { par: par, trigger: Number(document.getElementById('c-trig').value), mult: Number(document.getElementById('c-mult').value), hubKeep: Number(document.getElementById('c-keep').value), drrHours: { from: Number(document.getElementById('c-drrfrom').value), to: Number(document.getElementById('c-drrto').value) }, tr: { shortTrigger: Number(document.getElementById('tr-shortTrigger').value), shortKeep: Number(document.getElementById('tr-shortKeep').value), storeTrigger: Number(document.getElementById('tr-storeTrigger').value), storeUpTo: Number(document.getElementById('tr-storeUpTo').value) } })
          .then(function (r) { toast(r.changes.length ? 'Saved: ' + r.changes.join('; ') : 'No changes', 'ok'); return api('me'); }).then(function (d) { setMe(d); vControl(); }).catch(function (er) { toast(er.message, 'err'); }); break;
      case 'tpl': template(el.getAttribute('data-k')); break;
      case 'go-receive': S.ui.tr = Object.assign({ tab: null, date: tomorrow(), q: '', f: 'all', from: '', to: '', branch: '', status: '' }, S.ui.tr || {}, { tab: 'register' }); break;
      case 'tr-tab': S.ui.tr.tab = el.getAttribute('data-v'); if (S.ui.tr.tab === 'plan' && !S.data.trPlan) vTransfers(); else if (S.ui.tr.tab === 'plan') { api('transferPlan', { date: S.ui.tr.date }).then(function (p) { S.data.trPlan = p; S.trEdit = {}; drawTransfers(); }).catch(function (er) { toast(er.message, 'err'); }); } else vTransfers(); break;
      case 'tr-f': S.ui.tr.f = el.getAttribute('data-v'); drawTransfers(); break;
      case 'tr-reset': S.trEdit = {}; drawTransfers(); break;
      case 'tr-create': trCreate(); break;
      case 'tr-raise': trCreate(el.getAttribute('data-b')); break;
      case 'tr-plan-csv': trPlanCsv(); break;
      case 'tr-reg-csv': trRegCsv(); break;
      case 'tr-open': trOpen(el.getAttribute('data-no')); break;
      case 'tr-po': trPo(el.getAttribute('data-no')); break;
      case 'po-sync': poSyncModal(); break;
      case 'po-copy': e.preventDefault(); var pk = el.getAttribute('data-k'), pc = S.poCur || {}; copyText({ buyer: pc.buyer, sup: pc.sup, date: pc.date, note: pc.note, lines: pc.lines }[pk] || '', { buyer: 'Buyer', sup: 'Supplier', date: 'Date', note: 'Notes', lines: 'Lines' }[pk]); break;
      case 'po-dl': if (S.poCur) textFile(S.poCur.file, S.poCur.lines); break;
      case 'po-src-save': el.disabled = true; api('saveControl', { poSource: document.getElementById('c-posrc').value }).then(function (r) { toast(r.changes.length ? 'Saved: ' + r.changes.join('; ') : 'No changes', 'ok'); vControl(); }).catch(function (er) { el.disabled = false; toast(er.message, 'err'); }); break;
      case 'tr-dispatch-all': trDispatchAll(); break;
      case 'tr-fp': S.ui.tr.fp = el.getAttribute('data-v'); vTransfers(); break;
      case 'tr-fill-rep': var rr = trFillRange(S.ui.tr.fp || '7'); S.ui.rep = Object.assign(S.ui.rep || {}, { tab: 'trfill', from: rr[0], to: rr[1], preset: '', location: '', view: 'date' }); location.hash = '#reports'; break;
      case 'rep-tab': S.ui.rep.tab = el.getAttribute('data-v'); S.ui.rep.view = 'date'; vReports(); break;
      case 'rep-view': S.ui.rep.view = el.getAttribute('data-v'); drawReport(); break;
      case 'rep-preset': var rp = presetRange(el.getAttribute('data-v')); S.ui.rep.from = rp[0]; S.ui.rep.to = rp[1]; S.ui.rep.preset = el.getAttribute('data-v'); vReports(); break;
      case 'rep-exp': repExport(el.getAttribute('data-v')); break;
      case 'rep-plan': repPlanLines(el.getAttribute('data-k')); break;
      case 'g-tab': S.ui.grn.tab = el.getAttribute('data-v'); vGrn(); break;
      case 'g-load': grnLoad(); break;
      case 'g-add': grnAdd(); break;
      case 'g-post': grnPost(); break;
      case 'g-clear': var keepLoc = S.ui.grn.h.location; var bl = grnBlank(); bl.h.location = keepLoc; S.ui.grn.h = bl.h; S.ui.grn.lines = []; store('ih_grn_draft', null); drawGrn(); break;
      case 'g-del': S.ui.grn.lines.splice(Number(el.getAttribute('data-i')), 1); grnSave(); drawGrn(); break;
      case 'g-fill': S.ui.grn.lines.forEach(function (l) { if (gRecv(l) === null && gOrd(l)) { l.doQty = Math.round(gOrd(l)); l.direct = true; } }); grnSave(); drawGrn(); break;
      case 'g-open': grnOpen(el.getAttribute('data-no')); break;
      case 'uae-save': (function () {
          var sepL = [], parLoc = {};
          document.querySelectorAll('[data-sep]').forEach(function (x) { if (x.checked) sepL.push(x.getAttribute('data-sep')); });
          document.querySelectorAll('[data-parloc]').forEach(function (x) { var l = x.getAttribute('data-parloc'); parLoc[l] = parLoc[l] || []; parLoc[l].push(x.value); });
          Object.keys(parLoc).forEach(function (l) { var v = parLoc[l]; parLoc[l] = v.every(function (q) { return q === ''; }) ? null : v.map(function (q, n) { return q === '' ? S.data.control.settings.par[['Top 30', '30 to 50', '51 to 100', 'Above 100'][n]] : Number(q); }); });
          el.disabled = true;
          api('saveControl', { separate: sepL, parLoc: parLoc }).then(function (r) { toast(r.changes.length ? 'Saved · ' + r.changes.length + ' change(s)' : 'No changes', 'ok'); S.nav = null; vControl(); }).catch(function (er) { el.disabled = false; toast(er.message, 'err'); });
        })(); break;
      case 'su-tab': S.ui.setup.tab = el.getAttribute('data-v'); vSetup(); break;
      case 'st-add': storeModal(null); break;
      case 'st-edit': storeModal(el.getAttribute('data-n')); break;
      case 'cl-remove': cleanerRemove(el.getAttribute('data-id')); break;
      case 'mq-save': el.disabled = true; api('saveControl', { minQty: document.getElementById('mq-def').value, minPct: document.getElementById('mq-pct').value }).then(function (r) { toast(r.changes.length ? 'Saved: ' + r.changes.join('; ') : 'No changes', 'ok'); vSetup(); }).catch(function (er) { el.disabled = false; toast(er.message, 'err'); }); break;
      case 'pq-send': poQueueModal([el.getAttribute('data-no')]); break;
      case 'pq-all': poQueueModal(S.data.trReg.rows.filter(function (r) { return !r.poNo && r.status !== 'Cancelled' && r.poQueue !== 'Queued'; }).map(function (r) { return r.no; })); break;
      case 'pq-cancel': api('queuePo', { nos: [el.getAttribute('data-no')], cancel: true }).then(function () { toast('Removed from the PO tool queue'); vTransfers(); }).catch(function (er) { toast(er.message, 'err'); }); break;
      case 'po-remark': poRemark(el.getAttribute('data-po')); break;
      case 'g-csv': grnCsv(); break;
      case 'g-sum-exp': grnSumExport(); break;
      case 'g-rej-exp': rejExport(); break;
      case 'g-refill': api('grnRefill', { grnNo: el.getAttribute('data-g'), code: el.getAttribute('data-c'), status: el.getAttribute('data-s') }).then(function (r) { toast('Refill ' + r.status.toLowerCase(), 'ok'); vGrn(); }).catch(function (er) { toast(er.message, 'err'); }); break;
      case 'user-edit': userModal(el.getAttribute('data-e'), el.getAttribute('data-new') === '1'); break;
      case 'user-reject': var re = el.getAttribute('data-e'); modal('Reject request', '<p>Reject the join request from <b>' + esc(re) + '</b>?</p>', '<button class="btn" data-act="close">Cancel</button><button class="btn danger" id="do-reject">Reject</button>');
        document.getElementById('do-reject').onclick = function () { api('updateUser', { email: re, status: 'Rejected' }).then(function () { closeModal(); toast('Request rejected'); vUsers(); }).catch(function (er) { toast(er.message, 'err'); }); }; break;
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target, a = el.getAttribute('data-act');
    if (a === 'g-h') { var gk = el.getAttribute('data-k'), gh = S.ui.grn.h, gt = S.data.grnSetup.today; gh[gk] = el.value;
      if (gk === 'date') { if (el.value < gt) gh.receivedAt = el.value + 'T12:00'; else if (!gh.receivedAt || gh.receivedAt.slice(0, 10) < gt) gh.receivedAt = S.data.grnSetup.now; }
      grnSave(); if (gk === 'type' || gk === 'location' || gk === 'date' || gk === 'stock') drawGrn(); return; }
    if (a === 'g-f') { var fl = S.ui.grn.lines[Number(el.getAttribute('data-i'))], fk = el.getAttribute('data-k'), fv = el.value === '' ? '' : Math.max(0, Number(el.value) || 0);
      if (fk !== 'packs' && fk !== 'rejPacks') fv = fv === '' ? '' : Math.round(fv);
      fl[fk] = fv; if (fk === 'doQty') fl.direct = true; if (fk === 'packs' || fk === 'loose') fl.direct = false; if (fk === 'rejStems') fl.rejected = fv === '' ? 0 : fv;
      grnSave(); grnRedraw(el); return; }
    if (a === 'g-t') { S.ui.grn.lines[Number(el.getAttribute('data-i'))][el.getAttribute('data-k')] = el.value; grnSave(); return; }
    if (a === 'g-do' || a === 'g-rej') { var gl = S.ui.grn.lines[Number(el.getAttribute('data-i'))]; var gv = el.value === '' ? '' : Math.max(0, Math.round(Number(el.value) || 0)); if (a === 'g-do') gl.doQty = gv; else gl.rejected = gv === '' ? 0 : gv; grnSave(); grnRedraw(el); return; }
    if (a === 'g-reason') { S.ui.grn.lines[Number(el.getAttribute('data-i'))].reason = el.value; grnSave(); return; }
    if (a === 'g-refill') { S.ui.grn.lines[Number(el.getAttribute('data-i'))].refill = el.checked; grnSave(); return; }
    if (a === 'w-loc') { S.ui.waste.loc = el.value; wasteSave(); return; }
    if (a === 'w-note') { S.ui.waste.note = el.value; wasteSave(); return; }
    if (a === 'w-qty' || a === 'w-r') { var wl = S.ui.waste.lines[Number(el.getAttribute('data-i'))]; if (a === 'w-qty') wl.stems = el.value === '' ? '' : Math.max(0, Math.round(Number(el.value) || 0)); else wl.reason = el.value; wasteSave(); return; }
    if (el.id === 'w-from' || el.id === 'w-to') { S.ui.waste[el.id === 'w-from' ? 'from' : 'to'] = el.value; vWaste(); return; }
    if (el.id === 'w-floc') { S.ui.waste.floc = el.value; vWaste(); return; }
    if (el.id === 'g-sum-date') { S.ui.grn.sdate = el.value; vGrn(); return; }
    if (el.id === 'g-sum-loc') { S.ui.grn.sloc = el.value; vGrn(); return; }
    if (a === 'g-sum-cls') { S.ui.grn.scls = el.value; drawGrnSummary(); return; }
    if (el.id === 'sv-open') { stockView().opening = el.value; if (el.getAttribute('data-p') === 'soh') vSoh(); else vDash(); return; }
    if (el.id === 'soh-date') { S.ui.soh.date = el.value && el.value < S.data.soh.today ? el.value : ''; vSoh(); return; }
    if (el.id === 'tr-date') { S.ui.tr.date = el.value; return; }
    if (a === 'tr-qty') { var tc = el.getAttribute('data-code'); S.trEdit[tc] = S.trEdit[tc] || {}; S.trEdit[tc][el.getAttribute('data-l')] = Math.max(0, Math.round(Number(el.value) || 0)); var yy = window.scrollY; drawTransfers(); window.scrollTo(0, yy); return; }
    if (el.id === 'plan-date') { S.ui.plan.date = el.value; S.finals = {}; vPlan(); return; }
    if (el.id === 'imp-kind') { S.ui.imp.kind = el.value; drawSetup(); return; }
    if (el.id === 'imp-loc') { S.ui.imp.location = el.value; return; }
    if (el.id === 'imp-ow') { S.ui.imp.overwrite = el.checked; return; }
    if (el.id === 'imp-live') { S.ui.imp.setLive = el.checked; return; }
    if (el.id === 'imp-basis') { S.ui.imp.basis = el.value; return; }
    if (el.id === 'u-all') { document.querySelectorAll('.u-loc').forEach(function (c) { c.checked = el.checked; }); return; }
    switch (a) {
      case 'plan-dept': S.ui.plan.dept = el.value; drawPlan(); break;
      case 'plan-prio': S.ui.plan.prio = el.value; drawPlan(); break;
      case 'final-auh': S.finalsAuh = S.finalsAuh || {}; S.finalsAuh[el.getAttribute('data-code')] = el.value === '' ? 0 : Math.max(0, Number(el.value)); var kpa = document.querySelector('.kpis.kplan'); if (kpa) kpa.outerHTML = planTiles(); break;
      case 'final': S.finals[el.getAttribute('data-code')] = el.value === '' ? 0 : Math.max(0, Number(el.value)); var kp = document.querySelector('.kpis.kplan'); if (kp) kp.outerHTML = planTiles(); break;
      case 'soh-prio': S.ui.soh.prio = el.value; drawSoh(); break;
      case 'myloc-loc': S.ui.myloc.loc = el.value; vMyLoc(); break;
      case 'count-loc': S.ui.count.loc = el.value; vCount(); break;
      case 'count-type': S.ui.count.type = el.value; drawCount(); break;
      case 'cnt': setLine(el.getAttribute('data-code'), 'c', el.value); drawCountSoon(); break;
      case 'wst': setLine(el.getAttribute('data-code'), 'w', el.value); drawCountSoon(); break;
      case 'plan-upload': if (el.files[0]) planUpload(el.files[0]); el.value = ''; break;
      case 'up-drr': if (el.files[0]) handleUpload('drr', el.files[0]); break;
      case 'up-so': if (el.files[0]) handleUpload('so', el.files[0]); break;
      case 'up-sales': if (el.files[0]) handleUpload('sales', el.files[0]); break;
      case 'up-bom': if (el.files[0]) handleUpload('bom', el.files[0]); break;
      case 'up-po': if (el.files[0]) handleUpload('po', el.files[0]); break;
      case 'up-min': if (el.files[0]) handleUpload('min', el.files[0]); break;
      case 'up-auh': if (el.files[0]) handleUpload('auh', el.files[0]); break;
      case 'up-extra': if (el.files[0]) handleUpload('extra', el.files[0]); break;
      case 'up-imp': if (el.files[0]) importFile(el.files[0]); el.value = ''; break;
    }
  });
  var qTimer;
  document.addEventListener('input', function (e) {
    var el = e.target, a = el.getAttribute('data-act');
    if (el.id === 'nav-q') { var q = el.value.trim().toLowerCase(); document.querySelectorAll('#side .navgrp a').forEach(function (x) { x.style.display = !q || x.getAttribute('data-nav').indexOf(q) >= 0 ? '' : 'none'; }); return; }
    if (!/-q$/.test(a || '')) return;
    clearTimeout(qTimer);
    qTimer = setTimeout(function () {
      var v = el.value, key = a.split('-')[0];
      S.ui[key].q = v;
      ({ plan: drawPlan, soh: drawSoh, myloc: drawMyLoc, count: drawCount, tr: drawTransfers, grn: drawGrn, grnsum: drawGrnSummary })[key]();
      var n = document.querySelector('[data-act="' + a + '"]'); if (n) { n.focus(); n.setSelectionRange(v.length, v.length); }
    }, 250);
  });
  var cTimer;
  function grnRedraw(el) {
    var y = window.scrollY, act = el.getAttribute('data-act'), i = el.getAttribute('data-i'), mob = window.matchMedia('(max-width:900px)').matches;
    drawGrn(); window.scrollTo(0, y);
    var k = el.getAttribute('data-k'), n = document.querySelector('.' + (mob ? 'cards' : 'table-count') + ' [data-act="' + act + '"][data-i="' + i + '"]' + (k ? '[data-k="' + k + '"]' : '')); if (n) n.focus();
  }
  function drawCountSoon() {
    clearTimeout(cTimer);
    cTimer = setTimeout(function () {
      if (S.route !== 'count') return;
      var y = window.scrollY, act = document.activeElement, code = act && act.getAttribute('data-code'), kind = act && act.getAttribute('data-act');
      drawCount(); window.scrollTo(0, y);
      if (code) { var n = document.querySelector('.' + (window.matchMedia('(max-width:900px)').matches ? 'cards' : 'table-count') + ' [data-act="' + kind + '"][data-code="' + code + '"]'); if (n) n.focus(); }
    }, 900);
  }
  document.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, v = function (n) { return (f.elements[n] || {}).value || ''; };
    if (f.id === 'f-login') doLogin(v('email').trim(), v('pin'));
    if (f.id === 'f-rep') {
      var ru = S.ui.rep; ru.from = v('from'); ru.to = v('to'); ru.location = v('location'); ru.preset = '';
      var sn = v('sku').trim(); ru.skuName = sn; var hit = (S.data.skuList || []).filter(function (x) { return x.name.toLowerCase() === sn.toLowerCase(); })[0]; ru.code = hit ? hit.code : '';
      if (sn && !hit) { toast('Pick a flower from the list, or clear the box for all flowers.', 'err'); return; }
      ru.all = !!(f.elements.all && f.elements.all.checked); vReports();
    }
    if (f.id === 'f-rej') { var gu2 = S.ui.grn; gu2.rf = v('from'); gu2.rt = v('to'); gu2.rv = v('vendor'); gu2.rr = v('reason'); gu2.rs = v('status'); vGrn(); }
    if (f.id === 'f-grn-filter') { var gu = S.ui.grn; gu.from = v('from'); gu.to = v('to'); gu.location = v('location'); gu.vendor = v('vendor'); vGrn(); }
    if (f.id === 'f-clean') { S.ui.setup.cf = v('from'); S.ui.setup.ct = v('to'); S.ui.setup.cl = v('location'); vSetup(); }
    if (f.id === 'f-tr-filter') { var tu = S.ui.tr; tu.from = v('from'); tu.to = v('to'); tu.branch = v('branch'); tu.status = v('status'); vTransfers(); }
    if (f.id === 'f-join') {
      if (v('pin') !== v('pin2')) { toast('PINs do not match.', 'err'); return; }
      api('requestAccess', { name: v('name'), email: v('email'), location: v('location'), pin: v('pin'), via: /Android|iPhone|iPad/i.test(navigator.userAgent) ? 'Phone app' : 'Web' })
        .then(function () { S.ui.ltab = 'in'; renderLogin('Request sent. You can sign in once the admin approves it.'); }).catch(function (er) { toast(er.message, 'err'); });
    }
    if (f.id === 'f-pin') {
      if (v('n1') !== v('n2')) { toast('New PINs do not match.', 'err'); return; }
      api('changePin', { oldPin: v('old'), newPin: v('n1') }).then(function () { toast('PIN changed', 'ok'); f.reset(); }).catch(function (er) { toast(er.message, 'err'); });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) { var nq = document.getElementById('nav-q'); if (nq) { e.preventDefault(); nq.focus(); } }
    if (e.key === 'Enter' && e.target.id === 'nav-q') {
      var q = e.target.value.trim(), hit = Array.prototype.filter.call(document.querySelectorAll('#side .navgrp a'), function (x) { return x.style.display !== 'none'; })[0];
      if (hit && hit.getAttribute('data-nav').indexOf(q.toLowerCase()) >= 0) location.hash = hit.getAttribute('href');
      else if (q && can('SOH & DOH Report')) { S.ui.soh = Object.assign({ m: 'doh', q: '', prio: '', date: '' }, S.ui.soh || {}, { q: q }); if (location.hash === '#soh') vSoh(); else location.hash = '#soh'; }
    }
  });
  window.addEventListener('hashchange', route);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
  boot();
})();
