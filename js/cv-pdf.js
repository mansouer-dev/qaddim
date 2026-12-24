/* يبني ملف PDF بنص حقيقي (يقدر ATS يقرأه) وروابط قابلة للضغط، بالعربي والإنجليزي. كله داخل المتصفح. */
(() => {
const A4 = [595.28, 841.89], M = 48;
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bidi = bidi_js();

async function loadFont(doc, data) {
  const f = await doc.embedFont(b64(data), { subset: false });
  const e = f.embedder, used = new Map();
  // نسجل كل شكل حرف استخدمناه مع الحرف الأصلي، عشان النسخ والقراءة الآلية يطلعون صح
  e.glyphCache = { access: () => [...used.values()].sort((a, b) => a.id - b.id), invalidate() {} };
  const blank = e.font.glyphForCodePoint(0x200c), LAM = 0x644, h4 = n => n.toString(16).padStart(4, '0');
  const shape = (str, rtl) => {
    str = str.replace(/[\u2066\u2069]/g, '');
    const run = rtl ? e.font.layout(str, { liga: false, dlig: false }, 'arab', undefined, 'rtl') : e.font.layout(str, { liga: false }, 'latn', undefined, 'ltr');
    let w = 0, hex = '';
    for (const g of run.glyphs) {
      const cp = g.codePoints, la = cp.length === 2 && cp[0] === LAM;
      // «لا» شكل واحد لحرفين، وبرامج كثيرة تقرأه «ال». نسجله ألف وبعده لام غير مرئية فينقرأ صح في كل مكان
      if (!used.has(g.id)) used.set(g.id, { id: g.id, codePoints: la ? [cp[1]] : cp, advanceWidth: g.advanceWidth });
      hex += h4(g.id); w += g.advanceWidth;
      if (la) { used.set(blank.id, { id: blank.id, codePoints: [LAM], advanceWidth: 0 }); hex += h4(blank.id); }
    }
    return { hex, w: w * 1000 / e.font.unitsPerEm / 1000 };
  };
  return { f, shape, has: c => e.font.hasGlyphForCodePoint(c) };
}

const uri = u => { try { u = decodeURI(u); } catch {} return encodeURI(u).replace(/[()\\]/g, c => '%' + c.charCodeAt(0).toString(16)); };
const isAr = s => /[\u0600-\u06ff]/.test(s);

async function build(blocks, opt) {
  const { PDFDocument, rgb, PDFName, PDFString, PDFHexString, PDFOperator, PDFNumber } = PDFLib;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const F = { r: await loadFont(doc, CV_FONTS.r), b: await loadFont(doc, CV_FONTS.b) };
  const rtl = opt.lang === 'ar', W = A4[0] - 2 * M;
  let page, y, keys, pages = 0;
  const newPage = () => { page = doc.addPage(A4); pages++; y = A4[1] - M; keys = { r: page.node.newFontDictionary('Fr', F.r.f.ref), b: page.node.newFontDictionary('Fb', F.b.f.ref) }; };
  newPage();
  const clean = s => [...String(s).normalize('NFC').replace(/[\t\n\r\u00a0]+/g, ' ').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')].filter(c => F.r.has(c.codePointAt(0))).join('');
  const width = (runs, size) => runs.reduce((t, r) => t + F[r.b ? 'b' : 'r'].shape(r.t, isAr(r.t)).w * size, 0);

  // يقسم الفقرة إلى أسطر حسب العرض
  function wrap(runs, size, max) {
    const words = [];
    for (const r of runs) for (const t of r.ltr ? ['\u2066' + clean(r.t) + '\u2069'] : clean(r.t).split(/(?<= )/)) if (t) words.push({ ...r, t });
    const lines = [[]]; let w = 0;
    for (const x of words) {
      let ww = width([x], size); const trimmed = width([{ ...x, t: x.t.trimEnd() }], size);
      if (w + trimmed > max && lines.at(-1).length) { lines.push([]); w = 0; }
      if (trimmed > max) { // كلمة أطول من السطر (رابط مثلًا)
        let part = '';
        for (const c of x.t) { if (width([{ ...x, t: part + c }], size) > max) { lines.at(-1).push({ ...x, t: part }); lines.push([]); part = ''; } part += c; }
        lines.at(-1).push({ ...x, t: part }); w = width([{ ...x, t: part }], size); continue;
      }
      lines.at(-1).push(x); w += ww;
    }
    return lines.filter(l => l.length);
  }

  // يرتب السطر من اليمين لليسار مع الأرقام والكلمات الإنجليزية
  function segments(line, dir) {
    const text = line.map(r => r.t).join('').trimEnd(), attr = [];
    line.forEach((r, i) => { for (let k = 0; k < r.t.length; k++) attr.push(i); });
    if (!text) return [];
    const lv = bidi.getEmbeddingLevels(text, dir), order = bidi.getReorderedIndices(text, lv), out = [];
    const same = (a, b) => lv.levels[a] === lv.levels[b] && !!line[attr[a]].b === !!line[attr[b]].b && line[attr[a]].link === line[attr[b]].link && line[attr[a]].c === line[attr[b]].c;
    for (let i = 0; i < order.length;) {
      let j = i; while (j + 1 < order.length && Math.abs(order[j + 1] - order[j]) === 1 && same(order[i], order[j + 1])) j++;
      const a = Math.min(order[i], order[j]), z = Math.max(order[i], order[j]), odd = lv.levels[a] & 1;
      let t = text.slice(a, z + 1); if (!t.replace(/[\u2066\u2069]/g, '')) { i = j + 1; continue; } if (odd) t = [...t].map(c => bidi.getMirroredCharacter(c) || c).join('');
      out.push({ t, odd, r: line[attr[a]] }); i = j + 1;
    }
    return out;
  }
  function drawLine(line, size, x0, max, align, dir) {
    const segs = segments(line, dir).map(s => ({ ...s, ...F[s.r.b ? 'b' : 'r'].shape(s.t, s.odd) }));
    const total = segs.reduce((t, s) => t + s.w * size, 0);
    let x = align === 'center' ? x0 + (max - total) / 2 : align === 'right' ? x0 + max - total : x0;
    for (const s of segs) { s.x = x; x += s.w * size; }
    for (const s of segs) {
      const x = s.x;
      const c = s.r.c || [0.08, 0.08, 0.08], n = v => PDFNumber.of(v), k = keys[s.r.b ? 'b' : 'r'];
      const op = (o, ...a) => PDFOperator.of(o, a);
      page.pushOperators(op('BT'), op('rg', ...c.map(n)), op('Tf', k, n(size)), op('Td', n(x), n(y)), op('Tj', PDFHexString.of(s.hex)), op('ET'));
      if (s.r.link) {
        const a = doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, y - size * .35, x + s.w * size, y + size], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(uri(s.r.link)) } }));
        page.node.addAnnot(a);
      }
    }
    return total;
  }
  const need = h => { if (y - h < M) newPage(); };

  for (const b of blocks) {
    const size = b.size || 10.5, lh = size * 1.55;
    if (b.gap) y -= b.gap;
    if (b.type === 'heading') {
      need(lh + 44); y -= lh;
      drawLine([{ t: clean(b.text), b: 1 }], 12.5, M, W, rtl ? 'right' : 'left', opt.lang === 'ar' ? 'rtl' : 'ltr');
      y -= 6; page.drawLine({ start: { x: M, y }, end: { x: A4[0] - M, y }, thickness: .8, color: rgb(.1, .1, .1) }); y -= 2;
      continue;
    }
    if (b.type === 'row') { // عنوان من جهة وتاريخ من الجهة الثانية
      const side = b.side ? [{ t: clean(b.side) }] : null, sw = side ? width(side, 9.5) + 14 : 0;
      const lines = wrap(b.runs, size, W - sw); need(lh * lines.length + 16);
      lines.forEach((l, i) => {
        y -= lh; drawLine(l, size, rtl ? M + sw : M, W - sw, rtl ? 'right' : 'left', rtl ? 'rtl' : 'ltr');
        if (!i && side) drawLine(side, 9.5, M, W, rtl ? 'left' : 'right', rtl ? 'rtl' : 'ltr');
      });
      continue;
    }
    const ind = b.type !== 'bullet' ? 0 : rtl ? width([{ t: '• ' }], size) : 13;
    const lines = wrap(b.runs, size, W - ind);
    lines.forEach((l, i) => {
      need(lh); y -= lh;
      // بالعربي النقطة جزء من السطر نفسه، لأن بعض القارئات تفصلها عنه وتلخبط الترتيب
      if (rtl && ind && !i) return drawLine([{ t: '• ' }, ...l], size, M, W, 'right', 'rtl');
      if (ind && !i) drawLine([{ t: '•' }], size, M, W, 'left', 'ltr');
      drawLine(l, size, rtl ? M : M + ind, W - ind, b.align || (rtl ? 'right' : 'left'), b.dir || (rtl ? 'rtl' : 'ltr'));
    });
  }
  doc.setTitle(opt.title); doc.setAuthor(opt.author); doc.setLanguage(opt.lang); doc.setCreator('Qaddim'); doc.setProducer('Qaddim');
  // لا تضف ViewerPreferences R2L: يخلي PDFium يعكس الإيميل والروابط
  return { bytes: await doc.save(), pages };
}
window.cvPdf = build;
})();
