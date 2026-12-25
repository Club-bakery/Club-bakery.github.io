/**
 * مخبوزات النادي — استقبال طلبات المنيو
 * Club Bakery — order receiver (Google Apps Script)
 *
 * خطوات النشر مرة واحدة (من الموبايل):
 *  1) افتح https://script.new
 *  2) امسح اللي في المحرر، والصق هذا الملف كله، واضغط 💾 (Save)
 *  3) Deploy ▸ New deployment ▸ نوعها Web app
 *       Execute as: Me
 *       Who has access: Anyone
 *     ثم Deploy ▸ Authorize access ▸ اختار حسابك ▸ Advanced ▸ Go to …
 *  4) انسخ الـ Web app URL (بينتهي بـ /exec) والصقه في لوحة التحكم ▸ الطلبات ▸ رابط استقبال الطلبات
 *
 * الشيت بيتعمل لوحده في أول طلب باسم «طلبات مخبوزات النادي» وجوه درايف،
 * ومحدش يقدر يقراه غير صاحب الحساب.
 *
 * GET  ?a=list&token=…   → يرجع الطلبات (بيتحقق من كود جيت هَب بتاع اللوحة)
 * POST {a:'add', …}      → يسجل طلب جديد
 */

var BRANCHES = ['العبور', 'حلمية الزيتون'];
var SHEET_NAME = 'طلبات مخبوزات النادي';
var HEAD = ['الوقت', 'رقم الطلب', 'الفرع', 'الطريقة', 'عدد الأصناف', 'الإجمالي', 'الأصناف', 'معرّف'];
var MAX_TOTAL = 100000;   // سقف منطقي لأي طلب
var MAX_ITEMS = 400;

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.a === 'list' && p.token) {
    var out = listOrders_({ token: p.token, days: p.days });
    var body = out.getContent();
    if (p.cb && /^[A-Za-z_$][A-Za-z0-9_$.]{0,60}$/.test(p.cb)) {
      return ContentService.createTextOutput(p.cb + '(' + body + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return out;
  }
  return ContentService.createTextOutput('OK — خدمة طلبات مخبوزات النادي شغالة')
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, e: 'json' });
  }
  if (body && body.a === 'list') return listOrders_(body);
  return addOrder_(body || {});
}

/* ---------- الكتابة ---------- */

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
      var name = String(r[0] || '').slice(0, 90);
      var qty = Number(r[1]);
      var line = Number(r[2]);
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
    sh.appendRow([
      new Date(ts), String(b.no || ''), branch, String(b.m || ''),
      count, Math.round(total * 100) / 100, JSON.stringify(clean), id
    ]);
    cache.put('o_' + id, '1', 21600);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

/* ---------- القراءة (للّوحة بس) ---------- */

function listOrders_(b) {
  if (!isAdmin_(String(b.token || ''))) return json_({ ok: false, e: 'auth' });
  var days = Math.min(400, Math.max(1, Number(b.days) || 90));
  var sh = sheet_();
  var last = sh.getLastRow();
  if (last < 2) return json_({ ok: true, rows: [], count: 0, updated: new Date().toISOString() });

  var start = Math.max(2, last - 8000 + 1);
  var vals = sh.getRange(start, 1, last - start + 1, HEAD.length).getValues();
  var cutoff = Date.now() - days * 86400000;
  var rows = [];
  for (var i = 0; i < vals.length; i++) {
    var v = vals[i];
    var ms = (v[0] instanceof Date) ? v[0].getTime() : Date.parse(v[0]);
    if (!ms || ms < cutoff) continue;
    var it = [];
    try { it = JSON.parse(v[6] || '[]'); } catch (err) { it = []; }
    rows.push({
      ts: new Date(ms).toISOString(),
      no: String(v[1] || ''),
      b: String(v[2] || ''),
      m: String(v[3] || ''),
      n: Number(v[4]) || 0,
      t: Number(v[5]) || 0,
      it: it
    });
  }
  return json_({ ok: true, rows: rows, count: rows.length, days: days, updated: new Date().toISOString() });
}

/**
 * اللوحة بتثبت إن اللي بيقرأ عنده صلاحية تعديل على ريبو الموقع،
 * وده نفس الكود اللي بيستخدمه في تعديل المنيو — يعني مفيش باسورد تاني.
 */
function isAdmin_(token) {
  if (!token || token.length < 20) return false;
  var cache = CacheService.getScriptCache();
  var ck = 'adm_' + token.slice(-16);
  if (cache.get(ck) === '1') return true;
  try {
    var r = UrlFetchApp.fetch('https://api.github.com/repos/Club-bakery/Club-bakery.github.io', {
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
