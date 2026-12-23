/* قراءة سيرة قديمة (PDF أو Word) وكتابة ملف Word. كله داخل المتصفح. */
(() => {
const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('ما قدرنا نحمّل ' + src)); document.head.append(s); });

async function readPdf(buf) {
  if (!window.pdfjsLib) { await load('vendor/pdf.min.js'); await load('vendor/pdf.worker.min.js'); }
  const doc = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise; let out = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent(), rows = [];
    for (const it of tc.items) {
      if (!it.str) continue; const y = it.transform[5], x = it.transform[4];
      let r = rows.find(r => Math.abs(r.y - y) < 3); if (!r) rows.push(r = { y, items: [] }); r.items.push({ x, w: it.width, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      const ar = (r.items.map(i => i.s).join('').match(/[\u0600-\u06ff]/g) || []).length, la = (r.items.map(i => i.s).join('').match(/[a-z]/gi) || []).length;
      r.items.sort((a, b) => ar > la ? b.x - a.x : a.x - b.x);
      let line = '', prev = null;
      for (const it of r.items) { if (prev) { const gap = ar > la ? prev.x - (it.x + it.w) : it.x - (prev.x + prev.w); if (gap > 14) line += '\t'; else if (gap > 1 && !/\s$/.test(line)) line += ' '; } line += it.s; prev = it; }
      out += line.normalize('NFKC').replace(/ +/g, ' ').trim() + '\n';
    }
  }
  return out;
}

async function readDocx(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('الملف مو Word صالح');
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n--;) {
    const nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    if (name === 'word/document.xml') {
      const off = v.getUint32(p + 42, true), st = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), data = u.subarray(st, st + v.getUint32(p + 20, true));
      const xml = v.getUint16(p + 10, true) ? await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(data);
      const d = new DOMParser().parseFromString(xml, 'text/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
      return [...d.getElementsByTagNameNS(W, 'p')].map(p => (p.getElementsByTagNameNS(W, 'numPr').length ? '• ' : '') + [...p.getElementsByTagName('*')].map(n => n.localName === 't' ? n.textContent : n.localName === 'tab' && n.parentNode.localName === 'r' ? '\t' : n.localName === 'br' ? '\n' : '').join('')).join('\n');
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  throw new Error('ما لقينا نص داخل ملف Word');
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
  ['summary', /^(نبذة|الملخص|نبذة (شخصية|تعريفية|مهنية|عني)|الملخص المهني|الهدف الوظيفي|الهدف|summary|professional summary|profile|about( me)?|objective|career objective)$/i],
  ['exp', /^(الخبرات?|الخبرات? (العملية|المهنية|الوظيفية)|التدريب|الخبرات والتدريب|(work |professional )?experience|employment( history)?|work history|internships?|training)$/i],
  ['edu', /^(التعليم|المؤهلات?( العلمية| الدراسية)?|المؤهل (العلمي|الدراسي)|education|academic background|qualifications)$/i],
  ['projects', /^(المشاريع|مشاريع|المشاريع والأعمال|projects|academic projects|selected projects)$/i],
  ['skills', /^(المهارات|المهارات (التقنية|الشخصية|الفنية)|skills|technical skills|core skills|key skills|software|soft skills)$/i],
  ['langs', /^(اللغات|languages?)$/i],
  ['certs', /^(الدورات( والشهادات)?|الشهادات( والدورات)?|الشهادات المهنية|الأنشطة|العضويات|certifications?|certificates|courses|courses (&|and) certifications|activities|volunteering|leadership( & activities)?|memberships?)$/i],
];
const MON = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?|يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|محرم|صفر|رجب|شعبان|رمضان|شوال', DT = `(?:(?:${MON})\\s+)?(?:\\d{1,2}\\/)?(?:19|20|14)\\d{2}`, DATE = new RegExp(`(${DT})\\s*(?:[-–—]|to|إلى|الى)*\\s*(${DT}|present|current|now|حتى الآن|حتى الان|الآن|الان|حاليا|حالياً)`, 'i');
function parseCv(text) {
  const cv = { name: '', title: '', city: '', phone: '', email: '', linkedin: '', link: '', summary: '', exp: [], edu: [], projects: [], skills: '', langs: '', certs: '' };
  const t = text.replace(/\r/g, '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  cv.email = (t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [''])[0];
  cv.phone = (t.match(/(?:\+|00)?\d[\d\s\-()]{7,15}\d/g) || []).map(s => s.trim()).find(s => { const d = s.replace(/\D/g, ''); return d.length >= 9 && d.length <= 14 && !/^(19|20)\d{2}\s*[-–]/.test(s); }) || '';
  cv.linkedin = (t.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[^\s|،,]+/i) || [''])[0];
  cv.link = (t.match(/(?:https?:\/\/)?(?:www\.)?(?:github\.com|behance\.net|gitlab\.com)\/[^\s|،,]+/i) || [''])[0];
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
  cv.city = window.SA ? SA.findCity(buckets.head.join(' ')) : '';
  cv.summary = [...head.slice(cv.title ? 2 : 1).filter(l => l.length > 60), ...(buckets.summary || [])].join(' ');
  const isB = l => /^[•\-–*▪●◦·o]\s+/.test(l), un = l => l.replace(/^[•\-–*▪●◦·o]\s+/, '').trim();
  const items = (ls = []) => {
    const out = []; let it = null;
    for (let l of ls) {
      l = l.replace(new RegExp(`(حتى الآن|الآن|present|now)\\s*[-–—]\\s*(${DT})`, 'i'), '$2 – $1');
      const d = l.match(DATE);
      if (d || !it || (!isB(l) && it.pts.length && l.length < 80 && !/[.،,]$/.test(it.pts.at(-1) === undefined ? '' : l))) {
        if (d && it && !it.d && !it.pts.length) { it.d = d; const r = l.replace(DATE, '').replace(/[()|\t]+/g, ' ').trim(); if (r) it.h.push(r); continue; }
        const r = l.replace(DATE, '').replace(/[()|]+\s*$/g, '').trim(); out.push(it = { h: r ? [un(r)] : [], d, pts: [] }); continue;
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
window.cvFiles = { makeDocx, parseCv, async read(file) { const buf = await file.arrayBuffer(), n = file.name.toLowerCase(); if (n.endsWith('.pdf')) return readPdf(buf); if (n.endsWith('.docx')) return readDocx(buf); if (n.endsWith('.doc')) throw new Error('صيغة doc القديمة ما تنقرأ. احفظ الملف بصيغة docx أو PDF.'); return new TextDecoder().decode(buf); } };
})();
