// يشتغل يوميًا على GitHub Actions: يقرأ صفحات التوظيف الرسمية ويكتب jobs.json. بدون مفاتيح وبدون مكتبات.
const fs = require('fs'), path = require('path'), SA = require('../js/regions.js'), KW = require('../js/keywords.js');
const root = path.join(__dirname, '..'), file = path.join(root, 'jobs.json');
const KEEP_SUBMITTED_DAYS = 30, today = new Date().toISOString().slice(0, 10);
const day = v => { const d = new Date(v); return v && !isNaN(d) ? d.toISOString().slice(0, 10) : ''; };

const gh = host => async b => (await get(`https://${host}/v1/boards/${b.id}/jobs`)).jobs.map(j => ({ key: j.id, title: j.title, loc: j.location?.name, url: j.absolute_url, date: day(j.first_published || j.updated_at) }));
const lever = host => async b => (await get(`https://${host}/v0/postings/${b.id}?mode=json`)).map(j => ({ key: j.id, title: j.text, loc: [j.categories?.location, ...(j.categories?.allLocations || []), j.country === 'SA' ? 'Saudi Arabia' : ''].join(' '), url: j.hostedUrl, date: day(j.createdAt) }));
const TYPES = {
  greenhouse: gh('boards-api.greenhouse.io'), 
  lever: lever('api.lever.co'), 'lever-eu': lever('api.eu.lever.co'),
  ashby: async b => (await get(`https://api.ashbyhq.com/posting-api/job-board/${b.id}`)).jobs.map(j => ({ key: j.id, title: j.title, loc: [j.location, ...(j.secondaryLocations || []).map(l => l.location)].join(' '), url: j.jobUrl, date: day(j.publishedAt) })),
  smartrecruiters: async b => { const out = []; for (let o = 0; o < 1000; o += 100) { const r = await get(`https://api.smartrecruiters.com/v1/companies/${b.id}/postings?country=sa&limit=100&offset=${o}`); out.push(...r.content.map(j => ({ key: j.id, title: j.name, loc: `${j.location?.city || ''} Saudi Arabia`, url: `https://jobs.smartrecruiters.com/${b.id}/${j.id}`, date: day(j.releasedDate) }))); if (o + 100 >= r.totalFound) break; } return out; },
};
let get = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { accept: 'application/json' } }); if (!r.ok) throw new Error(`${r.status}`); return r.json(); };

/* ملف Workable الرسمي (https://help.workable.com/hc/en-us/articles/4420464031767).
   حجمه بعد فك الضغط مئات الميجا، فنقرأه قطعة قطعة ونحتفظ بوظايف السعودية فقط. الحد المسموح: مرة كل ساعة. الروابط تبقى كما هي. */
const MAX_AGE = 45;
/* رمز غلط أو حروف تحكم مخفية (تعكس اتجاه النص وتموّه العنوان) ما توقف التحديث ولا توصل للموقع */
const chr = n => n > 31 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
const strip = s => s.replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ');
const onHost = (u, h) => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && (x.hostname === h || x.hostname.endsWith('.' + h)); } catch { return false; } };
const ent = s => strip(s.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[e.toLowerCase()] ?? chr(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)))));
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))\\s*</${t}>`)); return m ? (m[1] ?? ent(m[2] || '')).trim() : ''; };
function workableJob(x) {
  if (!/^(sa|saudi arabia)$/i.test(tag(x, 'country'))) return null;
  const date = day(tag(x, 'date')), url = tag(x, 'url'), title = ent(tag(x, 'title')).slice(0, 140); if (!title || !onHost(url, 'workable.com') || (Date.now() - new Date(date)) / 864e5 > MAX_AGE) return null;
  const city = tag(x, 'city'), state = tag(x, 'state'), r = SA.findRegions(city), regions = r.length ? r : SA.findRegions(state); if (/true/i.test(tag(x, 'remote')) && !regions.includes('remote')) regions.push('remote');
  const text = ent(tag(x, 'description').replace(/<[^>]+>/g, ' ')), exp = tag(x, 'experience');
  return { id: `w:${tag(x, 'referencenumber') || url}:${city}`, title, company: ent(tag(x, 'company')).slice(0, 80), city: SA.findCity(city) || city, regions, url, date, field: SA.fieldOf(title), fresh: SA.isFresh(title) || /intern|entry/i.test(exp), k: KW.strong(text, tag(x, 'company')).slice(0, 14), src: 'workable' };
}
async function workable(stream) {
  if (!stream) { const r = await fetch('https://www.workable.com/boards/workable.xml', { signal: AbortSignal.timeout(20 * 60e3), headers: { 'accept-encoding': 'gzip', 'user-agent': 'qaddim-jobs (+https://github.com/mansouer-dev/qaddim)' } }); if (!r.ok) throw new Error(`${r.status}`); stream = r.body; }
  const dec = new TextDecoder(), out = []; let buf = '', total = 0, end = false;
  for await (const c of stream) {
    buf += dec.decode(c, { stream: true }); let at = 0, i;
    while ((i = buf.indexOf('</job>', at)) >= 0) { total++; const j = workableJob(buf.slice(at, i)); if (j) out.push(j); at = i + 6; }
    if (at) buf = buf.slice(at); if (buf.includes('</source>')) end = true;
  }
  if (!end || !total) throw new Error('الملف وصل ناقص'); console.log(`Workable: ${total} وظيفة بالعالم، ${out.length} بالسعودية`); return out;
}

/* خلاصات RSS العامة لمواقع الوظايف. ناخذ العنوان والتاريخ والتصنيف فقط، والرابط يودي لصفحة الموقع الأصلي. ما ننسخ نص الإعلان. */
const FEED_DAYS = 30, NOT_JOB = /دبلوم|قبول|دراسات عليا|ماجستير|اختبار|ابتعاث|دوره |دورات|مواعيد|نتائج|عروض/, IS_JOB = /وظيف|وظائف|توظيف|تدريب تعاوني|التدريب التعاوني|تمهير|شاغر|فرص|تدريب منتهي/;
function readFeed(xml, f, area) {
  const out = [];
  for (const x of xml.split(/<item>/).slice(1)) {
    const title = ent(tag(x, 'title')).replace(/\s+/g, ' ').trim().slice(0, 170), url = ent(tag(x, 'link')), date = day(tag(x, 'pubDate')), n = SA.norm(title);
    if (!title || !onHost(url, new URL(f.page).hostname.replace(/^www\./, '')) || !date || (NOT_JOB.test(n) && !IS_JOB.test(n))) continue;
    const cats = [...x.matchAll(/<category>(?:<!\[CDATA\[)?([^\]<]*)/g)].map(m => ent(m[1]).replace(/_/g, ' ')), where = [title, ...cats].join(' | ');
    const all = SA.everywhere(title), regions = all ? SA.REGIONS.map(r => r.id) : SA.findRegions(where), field = SA.fieldOf(title);
    // الإعلان ذكر المنطقة بنصه، حتى لو عنوانه ما ذكرها
    const inside = area && !regions.includes(area); if (inside) regions.push(area);
    out.push({ id: 'f:' + url, title, company: (title.match(/^(.{3,70}?)\s+(?:تعلن|يعلن|توفر|يوفر|تطرح|يطرح|تفتح|يفتح|تطلق|يطلق)/) || [])[1] || '', city: all ? 'جميع المناطق' : regions.length > 1 ? 'عدة مناطق' : inside ? `يشمل ${SA.REGIONS.find(r => r.id === area).ar}` : SA.findCity(title) || SA.findCity(where), regions, url, date, field: field === 'other' ? SA.fieldOf(cats.filter(c => !/بكالوريوس|ثانويه|دبلوم/.test(SA.norm(c))).join(' ')) : field, fresh: SA.isFresh(where), src: 'feed', via: f.name });
  }
  return out;
}
/* نفس الإعلان ينزل بأكثر من موقع بعنوان مختلف شوي. نعتبرها وحدة إذا: عدد الوظايف نفسه، وأغلب الكلمات المهمة نفسها، وبينهم خمسة أيام بالكثير */
const COMMON = new Set('شركه مجموعه مؤسسه جمعيه وظائف وظيفه وظايف شاغره شاغر تعلن يعلن توفر يوفر تطرح تفتح عن في من على الى مع عده مدن بعده مدينه مناطق بالمملكه المملكه السعوديه لحمله حمله فاعلي فأعلي الثانويه الدبلوم والدبلوم البكالوريوس والبكالوريوس بالمؤهل والخبره المؤهل الخبره للجنسين رجال نساء جديده اخري ووظائف مختلف جميع التقديم الان عبر'.split(' '));
const sign = j => { const n = SA.norm(j.title).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean); return { num: n.filter(w => /^\d+$/.test(w)).join(), words: new Set(n.filter(w => !/^\d+$/.test(w) && w.length > 2 && !COMMON.has(w)).map(w => w.replace(/^(و|ل|ب)?ال/, ''))) }; };
function same(a, b) { const x = sign(a), y = sign(b); if (x.num !== y.num || Math.abs(new Date(a.date) - new Date(b.date)) > 5 * 864e5) return false; const [s, l] = x.words.size <= y.words.size ? [x.words, y.words] : [y.words, x.words], hit = [...s].filter(w => l.has(w)).length; return s.size > 0 && hit / s.size >= (x.num ? .6 : .8) && (x.num || s.size > 2); }
// الموقع أحيانًا ما يرد من أول مرة، فنعيد مرتين بهدوء. إذا رد برفض (403 أو 404) ما نعيد
const getText = async (url, again = 2, rest = 5000) => {
  let r; try { r = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { accept: 'application/rss+xml', 'user-agent': 'qaddim-jobs (+https://github.com/mansouer-dev/qaddim)' } }); if (r.ok) return await r.text(); } catch (e) { if (!again) throw new Error(e.cause?.code || e.message); }
  if (r && !r.ok && (r.status < 500 || !again)) throw new Error(`${r.status}`); await new Promise(ok => setTimeout(ok, rest)); return getText(url, again - 1, rest * 2);
};

async function run(cfg, old, getter, feed, text = getText) {
  if (getter) get = getter;
  const jobs = [], sources = [], seen = new Map(old.jobs.map(j => [j.id, j]));
  for (const b of cfg.boards) {
    try {
      const rows = (await TYPES[b.type](b)).filter(j => j.title && /^https:\/\//.test(j.url || '') && SA.isSaudi(j.loc || ''));
      for (const j of rows) { const id = `${b.type}:${b.id}:${j.key}`; jobs.push({ id, title: j.title.trim(), company: b.name, city: SA.findCity(j.loc), regions: SA.findRegions(j.loc), url: j.url, date: j.date || seen.get(id)?.date || today, field: SA.fieldOf(j.title), fresh: SA.isFresh(j.title), src: 'official' }); }
      sources.push({ name: b.name, page: b.page, ok: true, count: rows.length, checked: today });
    } catch (e) { // المصدر تعطل: نخلي آخر نسخة ونبيّن إنه ما تحدّث
      const keep = old.jobs.filter(j => j.id.startsWith(`${b.type}:${b.id}:`)); jobs.push(...keep);
      const prev = old.sources.find(s => s.name === b.name);
      sources.push({ name: b.name, page: b.page, ok: false, count: keep.length, checked: prev?.checked || '' });
      console.log(`::warning::المصدر ${b.name} ما تحدّث: ${e.message}`);
    }
  }
  if (cfg.workable) {
    const last = old.sources.find(s => s.name === 'Workable');
    if (!feed && last?.ok && Date.now() - last.at < 5.5 * 36e5) { jobs.push(...old.jobs.filter(j => j.src === 'workable')); sources.push(last); console.log('Workable: القائمة حديثة، نحدّثها كل ست ساعات'); }
    else try { const at = Date.now(), w = await workable(feed); jobs.push(...w); sources.push({ name: 'Workable', page: 'https://jobs.workable.com', ok: true, count: w.length, checked: today, at }); }
    catch (e) { const keep = old.jobs.filter(j => j.src === 'workable' && (Date.now() - new Date(j.date)) / 864e5 <= MAX_AGE + 7); jobs.push(...keep); sources.push({ name: 'Workable', page: 'https://jobs.workable.com', ok: false, count: keep.length, checked: old.sources.find(s => s.name === 'Workable')?.checked || '' }); console.log(`::warning::Workable ما تحدّث: ${e.message}`); }
  }
  for (const f of cfg.feeds || []) { // نضيف الجديد على إعلانات آخر 30 يوم، لأن الخلاصة تعرض آخر عشرة فقط
    const before = old.jobs.filter(j => j.via === f.name && (Date.now() - new Date(j.date)) / 864e5 <= FEED_DAYS); let ok = true, now = [];
    try { const xml = await text(f.url); if (!xml.includes('</rss>')) throw new Error('الخلاصة ناقصة'); now = readFeed(xml, f); } catch (e) { ok = false; console.log(`::warning::${f.name} ما تحدّث: ${e.message}`); }
    // بحث نفس الموقع عن مدن المنطقة، كل ست ساعات بالكثير: يطلع الإعلانات اللي ذكرتها بنصها وما ذكرتها بعنوانها
    const was = old.sources.find(s => s.name === f.name), due = cfg.areas?.length && Date.now() - (was?.searched || 0) > 5.5 * 36e5; let searched = was?.searched || 0;
    if (ok && due) { searched = Date.now(); for (const a of cfg.areas) for (const q of a.search) for (let p = 1; p <= 3; p++) {
      try { const xml = await text(`${f.page}/?s=${encodeURIComponent(q)}&feed=rss2${p > 1 ? `&paged=${p}` : ''}`); if (!xml.includes('</rss>')) break; const L = readFeed(xml, f, a.region), D = [...xml.matchAll(/<pubDate>([^<]+)/g)].map(m => Date.parse(m[1])); now.push(...L.filter(j => (Date.now() - new Date(j.date)) / 864e5 <= FEED_DAYS)); if (D.length < 10 || Date.now() - Math.min(...D) > FEED_DAYS * 864e5) break; }
      catch (e) { console.log(`${f.name}، بحث «${q}»: ${e.message}`); break; } } }
    const by = new Map(); for (const j of [...now, ...before]) { const x = by.get(j.id); if (!x) by.set(j.id, j); else { const more = j.regions.filter(r => !x.regions.includes(r)); if (more.length) { x.regions = [...x.regions, ...more]; if (x.city !== 'جميع المناطق') x.city = x.regions.length > 1 ? 'عدة مناطق' : j.city; } } } const both = [...by.values()]; jobs.push(...both);
    sources.push({ name: f.name, page: f.page, ok, count: both.length, checked: ok ? today : was?.checked || '', searched });
  }
  if (cfg.submissions) {
    try {
      for (const j of await get(cfg.submissions)) {
        if (!j.title || (Date.now() - new Date(j.date)) / 864e5 > KEEP_SUBMITTED_DAYS) continue;
        const text = `${j.title} ${j.city} ${j.text || ''}`;
        jobs.push({ id: `sub:${j.id}`, title: String(j.title).slice(0, 120), company: String(j.company || '').slice(0, 80), city: String(j.city || '').slice(0, 40), regions: SA.findRegions(`${j.city}`), url: /^https?:\/\//.test(j.url || '') ? j.url : '', email: /^[\w.+-]+@[\w.-]+$/.test(j.email || '') ? j.email : '', date: day(j.date), field: SA.fieldOf(j.title), fresh: SA.isFresh(text), src: 'submitted' });
      }
    } catch (e) { jobs.push(...old.jobs.filter(j => j.src === 'submitted')); console.log(`::warning::وظايف الزوار ما تحدّثت: ${e.message}`); }
  }
  for (const j of cfg.manual || []) if ((Date.now() - new Date(j.date)) / 864e5 <= KEEP_SUBMITTED_DAYS) jobs.push(j); // إعلانات انلصقت يدويًا
  const uniq = new Map(); // يحذف المكرر: نفس المسمى والشركة والمدينة
  for (const j of jobs) { const k = SA.norm([j.title, j.company, j.city].join('|')); if (!uniq.has(k) || uniq.get(k).date < j.date) uniq.set(k, j); }
  const feeds = [...uniq].filter(([, j]) => j.src === 'feed').sort((a, b) => b[1].date.localeCompare(a[1].date)), kept = []; // والمتشابه بين مواقع الإعلانات
  for (const [k, j] of feeds) { const x = kept.find(y => y.via !== j.via && same(y, j)); if (!x) { kept.push(j); continue; } const more = j.regions.filter(r => !x.regions.includes(r)); if (more.length) { x.regions = [...x.regions, ...more]; if (x.city !== 'جميع المناطق' && x.regions.length > 1) x.city = 'عدة مناطق'; } uniq.delete(k); }
  return { updated: new Date().toISOString(), sources, jobs: [...uniq.values()].sort((a, b) => b.date.localeCompare(a.date)) };
}
module.exports = { run, same, getText };
if (require.main === module) (async () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'sources.json'))), man = path.join(root, 'manual.json'); cfg.manual = fs.existsSync(man) ? JSON.parse(fs.readFileSync(man)) : []; const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : { jobs: [], sources: [] };
  const out = await run(cfg, old); fs.writeFileSync(file, `{"updated":${JSON.stringify(out.updated)},"sources":${JSON.stringify(out.sources)},"jobs":[\n${out.jobs.map(j => JSON.stringify(j)).join(',\n')}\n]}\n`); console.log(`${out.jobs.length} وظيفة`, Object.fromEntries([...SA.REGIONS.map(r => r.id), 'remote'].map(r => [r, out.jobs.filter(j => j.regions.includes(r)).length])), 'بدون منطقة', out.jobs.filter(j => !j.regions.length).length, out.sources);
})();
