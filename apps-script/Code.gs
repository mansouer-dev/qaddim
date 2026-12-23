/* يستقبل وظايف الزوار في جدول Google. ما ينشر شي إلا إذا كتبت «نعم» في عمود «موافق». مجاني.
   التركيب: جدول جديد ← الإضافات ← Apps Script ← الصق الملف ← نشر كتطبيق ويب (التنفيذ باسمك، الوصول: أي شخص). */
var COLS = ['موافق', 'id', 'date', 'title', 'company', 'city', 'url', 'email', 'text'];
function sheet_() { var s = SpreadsheetApp.getActive().getSheets()[0]; if (!s.getLastRow()) s.appendRow(COLS); return s; }
function safe_(v, n) { v = String(v || '').slice(0, n); return /^[=+\-@]/.test(v) ? "'" + v : v; }
function doPost(e) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var d = JSON.parse(e.postData.contents), s = sheet_();
    if (d.website || !d.title || s.getLastRow() > 5000) return out_({ ok: false });
    s.appendRow(['', Utilities.getUuid(), new Date().toISOString(), safe_(d.title, 120), safe_(d.company, 80), safe_(d.city, 40), safe_(d.url, 500), safe_(d.email, 120), safe_(d.text, 4000)]);
    return out_({ ok: true });
  } finally { lock.releaseLock(); }
}
function doGet() {
  var rows = sheet_().getDataRange().getValues().slice(1).filter(function (r) { return String(r[0]).trim() === 'نعم'; });
  return out_(rows.map(function (r) { var o = {}; COLS.forEach(function (c, i) { if (i) o[c] = r[i]; }); return o; }));
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
