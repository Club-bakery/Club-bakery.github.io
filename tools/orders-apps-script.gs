/**
 * مخبوزات النادي — خدمة المنيو: تسجيل الطلبات + تعديل التوفر للمديرين
 * Club Bakery — orders receiver + branch-manager write proxy (Google Apps Script)
 *
 * خطوات النشر مرة واحدة (من الموبايل):
 *  1) افتح https://script.new
 *  2) امسح اللي في المحرر، والصق هذا الملف كله، واضغط 💾 (Save)
 *  3) Deploy ▸ New deployment ▸ نوعها Web app
 *       Execute as: Me
 *       Who has access: Anyone
 *     ثم Deploy ▸ Authorize access ▸ اختار حسابك ▸ Advanced ▸ Go to …
 *  4) انسخ الـ Web app URL (بينتهي بـ /exec) والصقه في لوحة التحكم ▸ الطلبات ▸ رابط استقبال الطلبات
 *  5) من لوحة التحكم بصفتك صاحب المكان: الطلبات ▸ أكواد المديرين ▸ «تفعيل دخول المديرين»
 *     (ده اللي بيحفظ كود جيت هَب هنا في السكربت عشان يعدّل التوفر بدل المديرين)
 *
 * GET  ?a=list&token=…        → كل الطلبات (صاحب المكان)
 * GET  ?a=list&code=…         → طلبات فرع واحد (المدير)
 * POST {a:'add', …}           → تسجيل طلب جديد
 * POST {a:'who', code}        → يتأكد من كود المدير ويرجّع فرعه
 * POST {a:'set', code, op,…}  → المدير يعدّل التوفر في فرعه بس
 * POST {a:'codes'|'newcode'|'settoken', token} → صاحب المكان يدير أكواد المديرين
 */

var BRANCHES = ['العبور', 'حلمية الزيتون'];
var SHEET_NAME = 'طلبات مخبوزات النادي';
var HEAD = ['الوقت', 'رقم الطلب', 'الفرع', 'الطريقة', 'عدد الأصناف', 'الإجمالي', 'الأصناف', 'معرّف'];
var MAX_TOTAL = 100000;
var MAX_ITEMS = 400;

var BUILD = '2026-12-26a';                        // بيتطبع في رد الخدمة عشان نتأكد إن النسخة الجديدة هي الشغالة
var REPO = 'Club-bakery/Club-bakery.github.io';
var AVAIL_PATH = 'data/availability.json';
var MGRS_KEY = 'MGRS';                           // أكواد المديرين: [{c:الكود, b:الفرع, l:الاسم}]
var CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';  // من غير 0 و 1 و I و O

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.a === 'list' && (p.token || p.code)) {
    var out = listOrders_({ token: p.token, code: p.code, days: p.days });
    var body = out.getContent();
    if (p.cb && /^[A-Za-z_$][A-Za-z0-9_$.]{0,60}$/.test(p.cb)) {
      return ContentService.createTextOutput(p.cb + '(' + body + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return out;
  }
  return ContentService.createTextOutput('OK — خدمة مخبوزات النادي شغالة · build ' + BUILD)
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  var b;
  try {
    b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, e: 'json' });
  }
  b = b || {};
  switch (b.a) {
    case 'list': return listOrders_(b);
    case 'who': return who_(b);
    case 'set': return setState_(b);
    case 'state': return stateFor_(b);
    case 'codes': return codes_(b);
    case 'addcode': return addCode_(b);
    case 'revoke': return revokeCode_(b);
    case 'settoken': return saveToken_(b);
    case 'del': return delOrders_(b);
    case 'visit': return visit_(b);
    case 'visits': return visits_(b);
    default: return addOrder_(b);
  }
}

/* ---------- الطلبات ---------- */

function addOrder_(b) {
  var id = String(b.id || '');
  var branch = String(b.b || '');
  var total = Number(b.t);
  var count = Number(b.n);
  var items = b.it;

  if (!id || id.length > 64) return json_({ ok: false, e: 'id' });
  if (BRANCHES.indexOf(branch) < 0) return json_({ ok: false, e: 'branch' });
  if (!isFinite(total) || total <= 0 || total > MAX_TOTAL) return json_({ ok: false, e: 'total' });
  if (!isFinite(count) || count <= 0 || count > MAX_ITEMS) return json_({ ok: false, e: 'count' });

  var ts = Date.parse(b.ts);
  var now = Date.now();
  if (!ts || Math.abs(now - ts) > 3 * 86400000) ts = now;

  var clean = [];
  if (Object.prototype.toString.call(items) === '[object Array]') {
    for (var i = 0; i < items.length && i < 200; i++) {
      var r = items[i];
      if (!r || !r.length) continue;
      // [name, qty, line] — older builds sent [name, option, qty, line]
      var q = r.length >= 4 ? r[2] : r[1];
      var ln = r.length >= 4 ? r[3] : r[2];
      var name = String(r[0] || '').slice(0, 90);
      var qty = Number(q);
      var line = Number(ln);
      if (!name || !isFinite(qty) || qty <= 0 || qty > 999) continue;
      if (!isFinite(line) || line < 0) line = 0;
      clean.push([name, qty, Math.round(line * 100) / 100]);
    }
  }

  var cache = CacheService.getScriptCache();
  if (cache.get('o_' + id)) return json_({ ok: true, dup: true });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return json_({ ok: false, e: 'busy' });
  try {
    var sh = sheet_();
    var row = sh.getLastRow() + 1;
    // the order number looks like a date (2512-01), so it is stored with a
    // leading # to keep Sheets from turning it into one
    sh.getRange(row, 2).setNumberFormat('@');
    sh.getRange(row, 1, 1, HEAD.length).setValues([[
      new Date(ts), '#' + String(b.no || ''), branch, String(b.m || ''),
      count, Math.round(total * 100) / 100, JSON.stringify(clean), id
    ]]);
    cache.put('o_' + id, '1', 21600);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

function listOrders_(b) {
  var branch = '';
  if (b.code) {
    var info = codeInfo_(b.code);
    if (!info) return json_({ ok: false, e: 'auth' });
    if (info.role !== 'owner') branch = info.branch;
  } else if (!isAdmin_(String(b.token || ''))) {
    return json_({ ok: false, e: 'auth' });
  }

  var days = Math.min(400, Math.max(1, Number(b.days) || 90));
  var sh = sheet_();
  var last = sh.getLastRow();
  if (last < 2) return json_({ ok: true, rows: [], count: 0, branch: branch, updated: new Date().toISOString() });

  var start = Math.max(2, last - 8000 + 1);
  var vals = sh.getRange(start, 1, last - start + 1, HEAD.length).getValues();
  var cutoff = Date.now() - days * 86400000;
  var rows = [];
  for (var i = 0; i < vals.length; i++) {
    var v = vals[i];
    var ms = (v[0] instanceof Date) ? v[0].getTime() : Date.parse(v[0]);
    if (!ms || ms < cutoff) continue;
    if (branch && String(v[2] || '') !== branch) continue;
    var it = [];
    try { it = JSON.parse(v[6] || '[]'); } catch (err) { it = []; }
    rows.push({
      ts: new Date(ms).toISOString(),
      id: String(v[7] || ''),
      no: String(v[1] || '').replace(/^#/, ''),
      b: String(v[2] || ''),
      m: String(v[3] || ''),
      n: Number(v[4]) || 0,
      t: Number(v[5]) || 0,
      it: it
    });
  }
  return json_({ ok: true, rows: rows, count: rows.length, branch: branch, days: days, updated: new Date().toISOString() });
}

/**
 * صاحب المكان بس: يمسح طلب أو أكتر من الشيت (طلبات تجربة أو طلبات مش حقيقية).
 * بيتمسح بالمعرّف اللي بيرجع مع كل طلب في القايمة.
 */
function delOrders_(b) {
  if (!isAdmin_(String(b.token || ''))) return json_({ ok: false, e: 'auth' });
  var ids = b.ids;
  if (Object.prototype.toString.call(ids) !== '[object Array]') ids = b.id ? [String(b.id)] : [];
  ids = ids.map(function (x) { return String(x); }).filter(function (x) { return x; });
  // match: صفوف اتكتبت قبل ما عمود «معرّف» يبقى موجود، فبتتمسح بوقتها وفرعها
  var mt = [];
  if (Object.prototype.toString.call(b.match) === '[object Array]') {
    for (var m = 0; m < b.match.length; m++) {
      var mm = b.match[m];
      var ts = mm ? Date.parse(mm.ts) : 0;
      if (ts) mt.push({ ts: ts, b: String(mm.b || '') });
    }
  }
  if (!ids.length && !mt.length) return json_({ ok: false, e: 'ids' });

  var sh = sheet_();
  var removed = 0;
  for (var r = sh.getLastRow(); r >= 2; r--) {
    var id = String(sh.getRange(r, 8).getValue() || '');
    var hit = id ? ids.indexOf(id) >= 0 : false;
    if (!hit && !id && mt.length) {
      var c1 = sh.getRange(r, 1).getValue();
      var ms = (c1 instanceof Date) ? c1.getTime() : Date.parse(c1);
      var br = String(sh.getRange(r, 3).getValue() || '');
      for (var j = 0; j < mt.length; j++) {
        if (mt[j].b && mt[j].b !== br) continue;
        if (ms && Math.abs(ms - mt[j].ts) <= 3000) { hit = true; break; }
      }
    }
    if (hit) { sh.deleteRow(r); removed++; }
  }
  return json_({ ok: true, removed: removed });
}

/* ---------- دخول المديرين ---------- */

function who_(b) {
  var info = codeInfo_(b.code);
  if (!info) return json_({ ok: false, e: 'code' });
  return json_({
    ok: true,
    role: info.role,
    branch: info.branch,
    label: info.label,
    branches: BRANCHES,
    build: BUILD,
    ready: ready_()
  });
}

function stateFor_(b) {
  var info = codeInfo_(b.code);
  if (!info) return json_({ ok: false, e: 'code' });
  var tok = PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
  if (!tok) return json_({ ok: false, e: 'notoken' });
  var cur = ghGet_(tok);
  if (!cur.ok) return json_({ ok: false, e: 'read ' + cur.status });
  var data;
  try { data = JSON.parse(cur.text); } catch (err) { return json_({ ok: false, e: 'parse' }); }
  return json_({ ok: true, branch: info.branch, role: info.role, avail: data });
}

/**
 * المدير بيعدّل فرعه بس. السكربت هو اللي بيمسك التوكن،
 * وبيقرا الملف من جيت هَب ويعدّل جزء فرع المدير وبس ويرجّعه.
 */
function setState_(b) {
  var info = codeInfo_(b.code);
  if (!info) return json_({ ok: false, e: 'code' });
  var branch = info.branch;
  if (info.role === 'owner') {
    branch = String(b.branch || '');
    if (BRANCHES.indexOf(branch) < 0) return json_({ ok: false, e: 'branch' });
  }
  var tok = PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
  if (!tok) return json_({ ok: false, e: 'notoken' });

  var op = String(b.op || '');
  if (['item', 'delivery', 'pickup', 'hours'].indexOf(op) < 0) return json_({ ok: false, e: 'op' });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(12000)) return json_({ ok: false, e: 'busy' });
  try {
    for (var attempt = 0; attempt < 3; attempt++) {
      var cur = ghGet_(tok);
      if (!cur.ok) return json_({ ok: false, e: 'read ' + cur.status });
      var data;
      try { data = JSON.parse(cur.text); } catch (err) { return json_({ ok: false, e: 'parse' }); }
      if (!data || typeof data !== 'object') return json_({ ok: false, e: 'shape' });

      var err = applyOp_(data, branch, op, b);
      if (err) return json_({ ok: false, e: err });

      data.v = Math.max(Number(data.v) || 3, 4);
      data.updated = new Date().toISOString();

      var put = ghPut_(tok, JSON.stringify(data), cur.sha, 'Availability (' + branch + '): ' + op);
      if (put.ok) return json_({ ok: true, branch: branch, avail: data });
      if (put.status !== 409) return json_({ ok: false, e: 'write ' + put.status });
      Utilities.sleep(200 + attempt * 300);
    }
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: false, e: 'conflict' });
}

function onOf_(v) {
  return !(v === false || v === 'false' || v === 0 || v === '0');
}

function applyOp_(data, branch, op, b) {
  data.offByBranch = data.offByBranch || {};
  BRANCHES.forEach(function (x) {
    if (!Array.isArray(data.offByBranch[x])) data.offByBranch[x] = [];
  });

  if (op === 'item') {
    var key = String(b.key || '');
    if (!key) return 'key';
    var list = data.offByBranch[branch].filter(function (k) { return k !== key; });
    if (!onOf_(b.on)) list.push(key);
    data.offByBranch[branch] = list.sort();
    var union = {};
    BRANCHES.forEach(function (x) {
      data.offByBranch[x].forEach(function (k) { union[k] = true; });
    });
    data.off = Object.keys(union).sort();
    return '';
  }

  if (op === 'delivery') {
    data.delivery = data.delivery || {};
    data.delivery.branches = data.delivery.branches || {};
    data.delivery.branches[branch] = onOf_(b.on);
    return '';
  }

  if (op === 'pickup') {
    data.pickup = data.pickup || {};
    data.pickup.branches = data.pickup.branches || {};
    data.pickup.branches[branch] = onOf_(b.on);
    return '';
  }

  var from = String(b.from || ''), to = String(b.to || '');
  if (!/^\d{1,2}:\d{2}$/.test(from) || !/^\d{1,2}:\d{2}$/.test(to)) return 'hours';
  data.delivery = data.delivery || {};
  data.delivery.hoursByBranch = data.delivery.hoursByBranch || {};
  data.delivery.hoursByBranch[branch] = { from: from, to: to };
  return '';
}

/* ---------- صاحب المكان: التوكن وأكواد المديرين ---------- */

function saveToken_(b) {
  var tok = String(b.token || '');
  if (!isAdmin_(tok)) return json_({ ok: false, e: 'auth' });
  PropertiesService.getScriptProperties().setProperty('GH_TOKEN', tok);
  return json_({ ok: true });
}

function mgrList_() {
  var raw = PropertiesService.getScriptProperties().getProperty(MGRS_KEY);
  if (!raw) return [];
  try {
    var a = JSON.parse(raw);
    if (Object.prototype.toString.call(a) !== '[object Array]') return [];
    return a.filter(function (m) {
      return m && m.c && (m.r === 'owner' || m.b);
    }).map(function (m) {
      return {
        c: String(m.c),
        b: String(m.b || ''),
        l: String(m.l || '').slice(0, 40),
        r: (m.r === 'owner' ? 'owner' : 'branch')
      };
    });
  } catch (err) { return []; }
}

function mgrSave_(list) {
  PropertiesService.getScriptProperties().setProperty(MGRS_KEY, JSON.stringify(list));
}

function ready_() {
  return !!PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
}

function newCode_(list) {
  for (var k = 0; k < 20; k++) {
    var s = '';
    for (var i = 0; i < 6; i++) s += CODE_ALPHABET.charAt(Math.floor(Math.random() * CODE_ALPHABET.length));
    var clash = false;
    for (var j = 0; j < list.length; j++) if (list[j].c === s) { clash = true; break; }
    if (!clash) return s;
  }
  return '';
}

function codeInfo_(code) {
  var c = String(code || '').trim().toUpperCase();
  if (!c) return null;
  var list = mgrList_();
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].c).toUpperCase() === c) {
      return {
        code: list[i].c,
        label: list[i].l,
        role: (list[i].r === 'owner' ? 'owner' : 'branch'),
        branch: list[i].b || ''
      };
    }
  }
  return null;
}

function branchOfCode_(code) {
  var info = codeInfo_(code);
  return (info && info.role === 'branch') ? info.branch : '';
}

/**
 * صاحب المكان بالتوكن بتاعه، أو حد داخل بكود صاحب مكان.
 * كود الداخل بييجي في k (مش code) عشان code محجوز للكود اللي بيتعمله مسح.
 */
function isOwnerCall_(b) {
  if (b.token && isAdmin_(String(b.token))) return true;
  var info = b.k ? codeInfo_(b.k) : null;
  return !!(info && info.role === 'owner');
}

function codes_(b) {
  if (!isOwnerCall_({ token: b.token, k: b.k || b.code })) return json_({ ok: false, e: 'auth' });
  return json_({ ok: true, managers: mgrList_(), ready: ready_() });
}

function addCode_(b) {
  if (!isOwnerCall_(b)) return json_({ ok: false, e: 'auth' });
  var role = (b.role === 'owner') ? 'owner' : 'branch';
  var branch = String(b.branch || '');
  if (role === 'branch' && BRANCHES.indexOf(branch) < 0) return json_({ ok: false, e: 'branch' });
  var label = String(b.label || '').trim().slice(0, 40);
  if (!label) return json_({ ok: false, e: 'label' });
  var list = mgrList_();
  if (list.length >= 20) return json_({ ok: false, e: 'full' });
  // كود صاحب المكان ممكن يختار كوده بنفسه (صاحب المكان بس اللي يقدر)
  var want = String(b.code || '').trim().toUpperCase();
  var code = '';
  if (want) {
    if (!/^[0-9A-Z]{4,12}$/.test(want)) return json_({ ok: false, e: 'code' });
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].c).toUpperCase() === want) return json_({ ok: false, e: 'dup' });
    }
    code = want;
  } else {
    code = newCode_(list);
  }
  if (!code) return json_({ ok: false, e: 'code' });
  var entry = { c: code, l: label, r: role };
  if (role === 'branch') entry.b = branch;
  list.push(entry);
  mgrSave_(list);
  return json_({ ok: true, managers: mgrList_(), ready: ready_() });
}

function revokeCode_(b) {
  if (!isOwnerCall_(b)) return json_({ ok: false, e: 'auth' });
  var code = String(b.code || '').trim().toUpperCase();
  if (!code) return json_({ ok: false, e: 'code' });
  var list = mgrList_().filter(function (m) { return String(m.c).toUpperCase() !== code; });
  mgrSave_(list);
  return json_({ ok: true, managers: mgrList_(), ready: ready_() });
}

/**
 * صاحب المكان: بنتأكد إن اللي بيقرا أو بيكتب عنده صلاحية تعديل على ريبو الموقع.
 * المديرين مالهمش علاقة بالدالة دي — كل شغلهم بيمر من setState_.
 */
function isAdmin_(token) {
  if (!token || token.length < 20) return false;
  var cache = CacheService.getScriptCache();
  var ck = 'adm_' + token.slice(-16);
  if (cache.get(ck) === '1') return true;
  try {
    var r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      muteHttpExceptions: true
    });
    if (r.getResponseCode() !== 200) return false;
    var d = JSON.parse(r.getContentText());
    if (d && d.permissions && d.permissions.push) {
      cache.put(ck, '1', 900);
      return true;
    }
  } catch (err) { return false; }
  return false;
}

/* ---------- جيت هَب ---------- */

function ghGet_(token) {
  try {
    var r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + '/contents/' + AVAIL_PATH + '?ref=main&t=' + Date.now(), {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      muteHttpExceptions: true
    });
    var code = r.getResponseCode();
    if (code !== 200) return { ok: false, status: code };
    var d = JSON.parse(r.getContentText());
    var text = Utilities.newBlob(Utilities.base64Decode(String(d.content).replace(/\s/g, ''))).getDataAsString('UTF-8');
    return { ok: true, status: 200, text: text, sha: d.sha };
  } catch (err) {
    return { ok: false, status: 'net' };
  }
}

function ghPut_(token, text, sha, message) {
  try {
    var body = { message: message, content: Utilities.base64Encode(text, Utilities.Charset.UTF_8), branch: 'main' };
    if (sha) body.sha = sha;
    var r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + '/contents/' + AVAIL_PATH, {
      method: 'put',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    });
    var code = r.getResponseCode();
    if (code !== 200 && code !== 201) return { ok: false, status: code };
    return { ok: true, status: code };
  } catch (err) {
    return { ok: false, status: 'net' };
  }
}

/* ---------- helpers ---------- */

var _ss = null;
function sheet_() {
  if (_ss) return _ss.getSheets()[0];
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (id) {
    try { _ss = SpreadsheetApp.openById(id); } catch (err) { _ss = null; }
  }
  if (!_ss) {
    _ss = SpreadsheetApp.create(SHEET_NAME);
    props.setProperty('SHEET_ID', _ss.getId());
  }
  var sh = _ss.getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
  }
  return sh;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- زيارات الموقع ---------- */
function visit_(b) {
  var props = PropertiesService.getScriptProperties();
  var day = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var kd = 'VISIT_D_' + day;
  var total = Number(props.getProperty('VISIT_TOTAL') || '0') + 1;
  var today = Number(props.getProperty(kd) || '0') + 1;
  props.setProperty('VISIT_TOTAL', String(total));
  props.setProperty(kd, String(today));
  return json_({ ok: true });
}

function visits_(b) {
  if (!isOwnerCall_({ token: b.token, k: b.k || b.code })) return json_({ ok: false, e: 'auth' });
  var all = PropertiesService.getScriptProperties().getProperties();
  var day = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var month = day.slice(0, 7);
  var m = 0, k;
  for (k in all) {
    if (k.indexOf('VISIT_D_' + month) === 0) m += Number(all[k] || 0);
  }
  return json_({ ok: true, today: Number(all['VISIT_D_' + day] || 0), month: m, total: Number(all.VISIT_TOTAL || 0), day: day });
}
