// يحول Issue إلى إعلان في manual.json. ينشر المسمى والجهة والمدينة ورابط التقديم فقط، بدون نص الإعلان.
const fs = require('fs'), path = require('path'), SA = require('../js/regions.js');
function toJob(issue, owner, now = new Date()) {
  const body = String(issue.body || '').replace(/[\u0000-\u0009\u000b-\u001f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 8000), f = k => ((body.match(new RegExp(`^${k}:[ \\t]*(.*)$`, 'm')) || [])[1] || '').trim(), form = !!f('المسمى'), p = SA.parseAd(body);
  const v = form ? { title: f('المسمى'), company: f('الجهة'), city: f('المدينة'), url: f('الرابط'), email: f('الإيميل') } : p;
  const url = /^https?:\/\/[^\s<>"]+$/.test(v.url || '') ? v.url : '', email = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(v.email || '') ? v.email : '';
  if (!v.title || (!url && !email)) return null;
  const where = `${v.city || ''} ${v.title} ${form ? '' : body}`, all = SA.everywhere(where), regions = all ? SA.REGIONS.map(r => r.id) : SA.findRegions(where);
  return { id: `i:${issue.number}`, title: v.title.slice(0, 140), company: (v.company || '').slice(0, 80), city: all ? 'جميع المناطق' : regions.length > 1 ? 'عدة مناطق' : (v.city || SA.findCity(where)).slice(0, 40), regions, url, email, date: now.toISOString().slice(0, 10), field: SA.fieldOf(v.title), fresh: SA.isFresh(v.title + ' ' + (form ? '' : body)), src: 'submitted', by: issue.user.login === owner ? 'owner' : 'visitor' };
}
module.exports = { toJob };
if (require.main === module) {
  const e = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH)), file = path.join(__dirname, '..', 'manual.json'), j = toJob(e.issue, e.repository.owner.login);
  const old = (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : []).filter(x => (Date.now() - new Date(x.date)) / 864e5 <= 30 && x.id !== `i:${e.issue.number}`);
  if (j) fs.writeFileSync(file, '[\n' + [j, ...old].map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `ok=${j ? 'yes' : 'no'}\n`);
}
