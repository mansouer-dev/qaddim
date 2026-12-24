/* قراءة سيرة قديمة (PDF أو Word) وكتابة ملف Word. كله داخل المتصفح. */
(() => {
const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('ما قدرنا نحمّل ' + src)); document.head.append(s); });

/* كل قارئ يرجع النص مع info: وش في التنسيق ممكن يلخبط أنظمة الفرز */
const count = (s, re) => (s.match(re) || []).length;
/* يدور على فراغ عمودي يفصل عمودين فيهم نص فعلي، مو مجرد تواريخ على الطرف */
function gutter(items, width) {
  const chars = L => L.reduce((n, i) => n + i.s.trim().length, 0), rows = L => new Set(L.map(i => Math.round(i.y / 4))).size, total = chars(items); let best = null;
  for (let x = width * .25; x <= width * .75; x += 4) {
    const L = items.filter(i => i.x + i.w <= x), R = items.filter(i => i.x >= x), cross = items.filter(i => i.x < x && i.x + i.w > x);
    const a = Math.min(chars(L), chars(R)) / total;
    if (a < .15 || Math.min(rows(L), rows(R)) < 6 || rows(cross) > Math.max(4, rows(items) * .12)) continue;
    const score = a - chars(cross) / total; if (!best || score > best.score) best = { x, score };
  }
  return best && best.x;
}
async function readPdf(buf) {
  if (!window.pdfjsLib) { await load('vendor/pdf.min.js'); await load('vendor/pdf.worker.min.js'); }
  const doc = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise, info = { type: 'pdf', pages: doc.numPages, cols: false, images: 0, shaped: false, links: [] }; let out = '', raw = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), tc = await page.getTextContent(), [x0, , x1] = page.view;
    const items = tc.items.filter(t => t.str).map(t => ({ x: t.transform[4], y: t.transform[5], w: t.width, s: t.str, h: Math.hypot(t.transform[2], t.transform[3]) }));
    raw += items.map(t => t.s).join('');
    try { const ops = await page.getOperatorList(), O = pdfjsLib.OPS; info.images += ops.fnArray.filter(f => f === O.paintImageXObject || f === O.paintJpegXObject || f === O.paintInlineImageXObject).length; info.links.push(...(await page.getAnnotations()).map(a => a.url).filter(Boolean)); } catch {}
    const text = L => {
      const rows = []; let out = '';
      for (const it of L) { let r = rows.find(r => Math.abs(r.y - it.y) < 3); if (!r) rows.push(r = { y: it.y, items: [] }); r.items.push(it); }
      rows.sort((a, b) => b.y - a.y);
      for (const r of rows) {
        const s = r.items.map(i => i.s).join(''), ar = count(s, /[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufeff]/g), la = count(s, /[a-z]/gi);
        r.items.sort((a, b) => ar > la ? b.x - a.x : a.x - b.x);
        let line = '', prev = null;
        for (const it of r.items) { if (prev) { const gap = ar > la ? prev.x - (it.x + it.w) : it.x - (prev.x + prev.w); if (gap > 14) line += '\t'; else if (gap > 1 && !/\s$/.test(line)) line += ' '; } line += it.s; prev = it; }
        out += line.normalize('NFKC').replace(/ +(?=[\u064b-\u0652])/g, '').replace(/ +/g, ' ').trim() + '\n';
      }
      return out;
    };
    const real = items.filter(t => t.s.trim()), g = real.length > 12 && gutter(real, x1 - x0);
    if (!g) { out += text(items); continue; }
    info.cols = true;
    const cross = real.filter(t => t.x < g && t.x + t.w > g), low = cross.length ? Math.min(...cross.map(t => t.y)) : Infinity, mid = real.reduce((s, t) => s + t.y, 0) / real.length, head = low > mid ? real.filter(t => t.y >= low - 2) : cross, rest = real.filter(t => !head.includes(t)), big = L => Math.max(...L.map(t => t.h), 0);
    const A = rest.filter(t => t.x + t.w / 2 < g), B = rest.filter(t => t.x + t.w / 2 >= g), arabic = count(real.map(t => t.s).join(''), /[\u0600-\u06ff\ufb50-\ufeff]/g) > real.length;
    /* العمود اللي فيه أكبر خط (الاسم غالبًا) ينقرأ أول */
    const first = Math.abs(big(A) - big(B)) > 1 ? big(A) > big(B) : !arabic;
    out += text(head) + (first ? text(A) + text(B) : text(B) + text(A));
  }
  info.shaped = count(raw, /[\ufb50-\ufdff\ufe70-\ufefc]/g) > 10; info.broken = count(raw, /[\ufffd\ue000-\uf8ff]/g) > raw.length * .08;
  return { text: out, info };
}

async function readDocx(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('الملف مو Word صالح');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', info = { type: 'docx', cols: false, tables: 0, boxes: 0, images: 0, header: false, links: [] }; let p = v.getUint32(e + 16, true), body = null, head = '';
  const paras = d => [...d.getElementsByTagNameNS(W, 'p')].filter(p => !p.closest('Fallback')).map(p => (p.getElementsByTagNameNS(W, 'numPr').length ? '• ' : '') + [...p.getElementsByTagName('*')].filter(n => n.parentNode.closest('p') === p).map(n => n.localName === 't' ? n.textContent : n.localName === 'tab' && n.parentNode.localName === 'r' ? '\t' : n.localName === 'br' ? '\n' : '').join('')).join('\n');
  for (let n = v.getUint16(e + 10, true); n--;) {
    const nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    if (/^word\/(document|header\d*|footer\d*)\.xml$|^word\/_rels\/document\.xml\.rels$/.test(name)) {
      const off = v.getUint32(p + 42, true), st = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), data = u.subarray(st, st + v.getUint32(p + 20, true));
      const xml = v.getUint16(p + 10, true) ? await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(data), d = new DOMParser().parseFromString(xml, 'text/xml'), N = t => d.getElementsByTagNameNS(W, t);
      if (name.endsWith('.rels')) info.links.push(...[...d.getElementsByTagName('Relationship')].map(r => r.getAttribute('Target')).filter(t => /^https?:/.test(t)));
      else if (name === 'word/document.xml') { body = paras(d); info.tables = N('tbl').length; info.boxes = [...N('txbxContent')].filter(b => !b.closest('Fallback')).length; info.images = d.getElementsByTagName('pic:pic').length; info.cols = [...N('cols')].some(c => +c.getAttributeNS(W, 'num') > 1); }
      else { const t = paras(d).trim(); if (/@|\d{7}/.test(t.replace(/[\s-]/g, '')) || (name.includes('header') && /\p{L}{3}/u.test(t))) { info.header = true; head += t + '\n'; } }
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  if (body === null) throw new Error('ما لقينا نص داخل ملف Word');
  return { text: head + body, info };
}

/* ---------- كتابة Word ---------- */
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 8; k--;) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  for (const [n, s] of files) {
    const name = enc.encode(n), d = enc.encode(s), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), k = crc(d);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x5b21, true); h.setUint32(14, k, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, name.length, true);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x5b21, true); c.setUint32(16, k, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    parts.push(h, name, d); cd.push(c, name); off += 30 + name.length + d.length;
  }
  const size = cd.reduce((t, x) => t + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cd, e], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
const x = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function makeDocx(blocks, opt) {
  const rtl = opt.lang === 'ar', rels = [], ar = s => /[\u0600-\u06ff]/.test(s);
  const run = (r, size) => {
    const t = `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${r.b ? '<w:b/><w:bCs/>' : ''}<w:sz w:val="${size * 2}"/><w:szCs w:val="${size * 2}"/>${ar(r.t) ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${x(r.t)}</w:t></w:r>`;
    if (!r.link) return t; rels.push(r.link); return `<w:hyperlink r:id="rL${rels.length}">${t}</w:hyperlink>`;
  };
  const body = blocks.map(b => {
    const size = b.type === 'heading' ? 13 : Math.round(b.size || 11), runs = b.type === 'heading' ? [{ t: b.text, b: 1 }] : b.runs, bd = rtl && b.dir !== 'ltr';
    const pr = `<w:pPr>${b.type === 'heading' ? '<w:pStyle w:val="Heading1"/><w:keepNext/>' : ''}${b.type === 'bullet' ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : ''}${b.type === 'heading' ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="222222"/></w:pBdr>' : ''}${b.type === 'row' ? '<w:tabs><w:tab w:val="end" w:pos="9900"/></w:tabs>' : ''}${bd ? '<w:bidi/>' : '<w:bidi w:val="0"/>'}<w:spacing w:before="${b.type === 'heading' ? 200 : 0}" w:after="${b.type === 'heading' ? 80 : 30}"/>${b.align === 'center' ? '<w:jc w:val="center"/>' : ''}</w:pPr>`;
    return `<w:p>${pr}${runs.map(r => run(r, size)).join('')}${b.side ? '<w:r><w:tab/></w:r>' + run({ t: b.side }, 10) : ''}</w:p>`;
  }).join('');
  const N = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006';
  return zip([
    ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/document.xml', `${H}<w:document ${N}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="960" w:right="1000" w:bottom="960" w:left="1000" w:header="0" w:footer="0" w:gutter="0"/>${rtl ? '<w:bidi/>' : ''}</w:sectPr></w:body></w:document>`],
    ['word/styles.xml', `${H}<w:styles ${N}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style></w:styles>`],
    ['word/numbering.xml', `${H}<w:numbering ${N}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="start"/><w:pPr><w:ind w:start="360" w:hanging="260"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`],
    ['word/_rels/document.xml.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="s1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="n1" Type="${R}/numbering" Target="numbering.xml"/>${rels.map((l, i) => `<Relationship Id="rL${i + 1}" Type="${R}/hyperlink" Target="${x(l)}" TargetMode="External"/>`).join('')}</Relationships>`],
  ]);
}

/* ---------- يوزع نص السيرة القديمة على الأقسام ---------- */
const HEADS = [
  ['contact', /^(التواصل|تواصل معي|(بيانات|معلومات) (التواصل|الاتصال|شخصية)|(البيانات|المعلومات) الشخصية|contact( me| info| information| details)?|personal (info|information|details))$/i],
  ['other', /^(الهوايات|الاهتمامات|المراجع|المعرفون|hobbies|interests|references)$/i],
  ['summary', /^(نبذة|الملخص|نبذة (شخصية|تعريفية|مهنية|عني)|الملخص المهني|الهدف الوظيفي|الهدف|summary|professional summary|profile|about( me)?|objective|career objective)$/i],
  ['exp', /^(الخبرات?|الخبرات? (العملية|المهنية|الوظيفية)|التدريب|الخبرات والتدريب|(work |professional )?experience|employment( history)?|work history|internships?|training)$/i],
  ['edu', /^(التعليم|المؤهلات?( العلمية| الدراسية)?|المؤهل (العلمي|الدراسي)|education|academic background|qualifications)$/i],
  ['projects', /^(المشاريع|مشاريع|المشاريع والأعمال|projects|academic projects|selected projects)$/i],
  ['skills', /^(المهارات|المهارات (التقنية|الشخصية|الفنية)|skills|technical skills|core skills|key skills|software|soft skills)$/i],
  ['langs', /^(اللغات|languages?)$/i],
  ['certs', /^(الدورات( والشهادات)?|الشهادات( والدورات)?|الشهادات المهنية|الأنشطة|العضويات|certifications?|certificates|courses|courses (&|and) certifications|activities|volunteering|leadership( & activities)?|memberships?|الجوائز|الإنجازات|العمل التطوعي|awards|honors( (&|and) awards)?|achievements|volunteer( experience| work)?)$/i],
];
const MON = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?|يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|محرم|صفر|رجب|شعبان|رمضان|شوال', DT = `(?:(?:${MON})\\s+)?(?:\\d{1,2}\\/)?(?:19|20|14)\\d{2}`, DATE = new RegExp(`(${DT})\\s*(?:[-–—]|to|إلى|الى)*\\s*(${DT}|present|current|now|حتى الآن|حتى الان|الآن|الان|حاليا|حالياً)`, 'i');
function parseCv(text, links = []) {
  const cv = { name: '', title: '', city: '', phone: '', email: '', linkedin: '', link: '', summary: '', exp: [], edu: [], projects: [], skills: '', langs: '', certs: '' };
  const t = text.replace(/\r/g, '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  cv.email = (t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [''])[0];
  cv.phone = (t.match(/(?:\+|00)?\d[\d\s\-()]{7,15}\d/g) || []).map(s => s.trim()).find(s => { const d = s.replace(/\D/g, ''); return d.length >= 9 && d.length <= 14 && !/^(19|20)\d{2}\s*[-–]/.test(s); }) || '';
  cv.linkedin = (t.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[^\s|،,]+/i) || [''])[0];
  cv.link = (t.match(/(?:https?:\/\/)?(?:www\.)?(?:github\.com|behance\.net|gitlab\.com)\/[^\s|،,]+/i) || [''])[0];
  cv.linkedin ||= links.find(l => /linkedin\.com\/in\/./i.test(l)) || ''; cv.link ||= links.find(l => /(github\.com|behance\.net|gitlab\.com)\/./i.test(l)) || '';
  const buckets = { head: [] }; let cur = 'head';
  for (let l of t.split('\n')) {
    l = l.trim(); if (!l) continue;
    const h = l.replace(/[:：\-–_•*#|]+$/g, '').replace(/^[#*•\-–\s]+/, '').replace(/\s+/g, ' ').trim(), hit = h.length < 40 && HEADS.find(x => x[1].test(h));
    if (hit) { cur = hit[0]; buckets[cur] ||= []; continue; }
    (buckets[cur] ||= []).push(l);
  }
  const contact = l => /@|linkedin|github|\+?\d[\d\s-]{8,}/i.test(l), head = buckets.head.filter(l => !contact(l));
  cv.name = (head[0] || '').replace(/^(الاسم|name)\s*[:：]\s*/i, '').slice(0, 60);
  cv.title = (head[1] || '').length < 70 ? head[1] || '' : '';
  const tc = cv.title.split(/\s+[–—|-]\s+/); if (tc.length > 1 && window.SA && SA.findRegions(tc.at(-1)).length) cv.title = tc.slice(0, -1).join(' – ');
  cv.city = window.SA ? SA.rawCity([...buckets.head, ...(buckets.contact || [])].join(' ')) : '';
  cv.summary = [...head.slice(cv.title ? 2 : 1).filter(l => l.length > 60), ...(buckets.summary || [])].join(' ');
  const isB = l => /^[•\-–*▪●◦·o]\s+/.test(l), un = l => l.replace(/^[•\-–*▪●◦·o]\s+/, '').trim();
  const items = (ls = []) => {
    const out = [], full = Math.max(0, ...ls.map(l => l.length)) * .75; let it = null;
    for (let [i, l] of ls.entries()) {
      /* سطر قصير بعد سطر واصل للطرف = تكملة نقطة انكسرت، مو وظيفة جديدة */
      const wrapped = i && ls[i - 1].length >= full && !/\s[–—|-]\s|\t/.test(l) && !DATE.test(ls[i + 1] || '');
      l = l.replace(new RegExp(`(حتى الآن|الآن|present|now)\\s*[-–—]\\s*(${DT})`, 'i'), '$2 – $1');
      const d = l.match(DATE);
      if (d || !it || (!isB(l) && !wrapped && it.pts.length && l.length < 80 && !/[.،,]$/.test(it.pts.at(-1) === undefined ? '' : l))) {
        if (d && it && !it.d && !it.pts.length) { it.d = d; const r = l.replace(DATE, '').replace(/[()|\t]+/g, ' ').replace(/^[\s–—-]+|[\s–—-]+$/g, ''); if (r) it.h.push(r); continue; }
        const r = l.replace(DATE, '').replace(/[()|]+\s*$/g, '').replace(/\s+[–—-]+\s*$/, '').trim(); out.push(it = { h: r ? [un(r)] : [], d, pts: [] }); continue;
      }
      if (isB(l)) it.pts.push(un(l)); else if (it.pts.length) it.pts[it.pts.length - 1] += ' ' + l; else if (it.h.length < 2 && l.length < 80) it.h.push(l); else it.pts.push(l);
    }
    return out.map(i => { const p = i.h.join(' | ').split(/\s*(?:\t|\s\|\s|\s[–—-]\s|،\s|,\s)\s*/).filter(Boolean); const yr = x => +(x.match(/\d{4}/) || [0])[0]; if (i.d && yr(i.d[2]) && yr(i.d[1]) > yr(i.d[2])) [i.d[1], i.d[2]] = [i.d[2], i.d[1]];
      return { a: p[0] || '', b: p.slice(1).join('، '), from: i.d ? i.d[1] : '', to: i.d ? i.d[2] : '', pts: i.pts.join('\n') }; });
  };
  cv.exp = items(buckets.exp).map(i => ({ role: i.a, org: i.b, from: i.from, to: i.to, points: i.pts }));
  cv.edu = items(buckets.edu).map(i => ({ degree: i.a, school: i.b, from: i.from, to: i.to, note: i.pts.replace(/\n/g, '، ') }));
  cv.projects = items(buckets.projects).map(i => ({ name: [i.a, i.b].filter(Boolean).join(' – '), link: '', points: i.pts }));
  const list = k => (buckets[k] || []).map(un).join('\n');
  cv.skills = list('skills').split(/[\n,،•|]+/).map(s => s.trim()).filter(Boolean).join('، '); cv.langs = list('langs').split(/[\n,،•|]+/).map(s => s.trim()).filter(Boolean).join('، '); cv.certs = list('certs');
  return cv;
}
async function scan(file) {
  const buf = await file.arrayBuffer(), n = file.name.toLowerCase();
  if (n.endsWith('.pdf')) return readPdf(buf); if (n.endsWith('.docx')) return readDocx(buf);
  if (n.endsWith('.doc')) throw new Error('صيغة doc القديمة ما تنقرأ. احفظ الملف بصيغة docx أو PDF.');
  return { text: new TextDecoder().decode(buf), info: { type: 'txt', links: [] } };
}
/* سطور من الملف الأصلي ما وصلت للسيرة الجديدة، عشان ما يضيع شي بدون علم صاحبها */
function missing(text, out) {
  const W = s => (s.normalize('NFKC').toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').match(/[\p{L}\p{N}+#]{2,}/gu) || []), have = new Set(W(out)), seen = new Set();
  return text.split('\n').map(l => l.replace(/^[•\-–*▪●◦·\s]+/, '').replace(/\s+/g, ' ').trim()).filter(l => {
    const h = l.replace(/[:：\-–_•*#|]+$/g, '').trim(), w = W(l); if (!w.length || l.length < 3 || seen.has(l) || HEADS.some(x => x[1].test(h)) || /@|linkedin|github|\+?\d[\d\s-]{8,}/i.test(l)) return false;
    seen.add(l); return w.filter(x => have.has(x)).length < w.length * .6;
  });
}
window.cvFiles = { makeDocx, parseCv, scan, missing, read: async f => (await scan(f)).text };
})();
