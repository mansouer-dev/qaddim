/* صفحة السيرة */
{
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
let tt; const toast = (m, act, fn) => { const t = $('toast'); t.textContent = m; if (act) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); } t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, act ? 8000 : 4500); };
const EMPTY = () => ({ lang: 'ar', name: '', title: '', city: '', phone: '', email: '', linkedin: '', link: '', summary: '', exp: [], edu: [], projects: [], skills: '', langs: '', certs: '' });
const SAMPLE = { ar: { lang: 'ar', name: 'سارة محمد الأحمد', title: 'مهندسة ميكانيكية حديثة التخرج', city: 'بريدة', phone: '0555550100', email: 'sara@example.com', linkedin: 'linkedin.com/in/example', link: '', summary: 'مهندسة ميكانيكية حديثة التخرج، خبرتها في التصميم والصيانة من تدريب صيفي ومشروع تخرج. تبحث عن فرصة في الصيانة أو التصنيع.', exp: [{ role: 'متدربة صيانة', org: 'مصنع المثال', from: '06/2026', to: '08/2026', points: 'تابعت الصيانة الوقائية لـ 14 آلة إنتاج أسبوعيًا\nأعددت نموذج Excel لتسجيل الأعطال، وقلّل وقت كتابة التقرير من ساعة إلى 20 دقيقة' }], edu: [{ degree: 'بكالوريوس الهندسة الميكانيكية', school: 'جامعة المثال', from: '2022', to: '2026', note: '' }], projects: [{ name: 'تصميم نظام تكييف لمبنى صغير', link: '', points: 'حسبت الأحمال الحرارية واخترت المعدات المناسبة' }], skills: 'SolidWorks، AutoCAD، Excel، الصيانة الوقائية، العمل ضمن فريق', langs: 'العربية (اللغة الأم)، الإنجليزية (متوسط)', certs: 'السلامة المهنية OSHA 30' } };
SAMPLE.en = { lang: 'en', name: 'Sara Alahmad', title: 'Mechanical Engineer, Fresh Graduate', city: 'Buraydah', phone: '0555550100', email: 'sara@example.com', linkedin: 'linkedin.com/in/example', link: '', summary: 'Mechanical engineering graduate with hands-on maintenance and design experience from a summer internship and a capstone project. Seeking an entry-level role in maintenance or manufacturing.', exp: [{ role: 'Maintenance Intern', org: 'Example Factory', from: '06/2026', to: '08/2026', points: 'Supported weekly preventive maintenance on 14 production machines\nBuilt an Excel fault log that cut report writing from one hour to 20 minutes' }], edu: [{ degree: 'BSc in Mechanical Engineering', school: 'Example University', from: '2022', to: '2026', note: '' }], projects: [{ name: 'HVAC Design for a Small Building', link: '', points: 'Calculated thermal loads and selected suitable equipment' }], skills: 'SolidWorks, AutoCAD, Excel, Preventive Maintenance, Teamwork', langs: 'Arabic (Native), English (Intermediate)', certs: 'OSHA 30 Occupational Safety' };
const HEAD = { ar: { summary: 'النبذة', exp: 'الخبرات', edu: 'التعليم', projects: 'المشاريع', skills: 'المهارات', langs: 'اللغات', certs: 'الدورات والشهادات', now: 'حتى الآن' }, en: { summary: 'Summary', exp: 'Work Experience', edu: 'Education', projects: 'Projects', skills: 'Skills', langs: 'Languages', certs: 'Certifications', now: 'Present' } };
const VERBS = { ar: ['صمّمت', 'طوّرت', 'خفّضت', 'رفعت', 'أشرفت على', 'نظّمت', 'حلّلت', 'أنجزت', 'درّبت', 'تابعت'], en: ['Designed', 'Developed', 'Reduced', 'Increased', 'Led', 'Organized', 'Analyzed', 'Delivered', 'Trained', 'Supported'] };
const LISTS = { exp: [['role', 'المسمى'], ['org', 'الجهة'], ['from', 'من', '06/2025'], ['to', 'إلى', 'اتركها فاضية إذا مستمر'], ['points', 'وش سويت؟ كل إنجاز في سطر، وحاول تحط رقم', '', 1]], edu: [['degree', 'المؤهل والتخصص'], ['school', 'الجامعة أو الجهة'], ['from', 'من', '2024'], ['to', 'إلى أو المتوقع', '2028'], ['note', 'المعدل أو ملاحظة (اختياري)']], projects: [['name', 'اسم المشروع'], ['link', 'رابط (اختياري)'], ['points', 'وش سويت؟ كل نقطة في سطر', '', 1]] };
let cv = { ...EMPTY(), ...store.get('qd.cv', {}) }, lastPts = null;
const filled = () => ['name', 'title', 'summary', 'skills', 'email', 'phone', 'certs'].some(k => String(cv[k]).trim()) || ['exp', 'edu', 'projects'].some(k => cv[k].some(o => Object.values(o).some(Boolean)));

const phone = s => { let d = String(s).replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[^\d+]/g, ''); if (d.startsWith('00')) d = '+' + d.slice(2); if (/^05\d{8}$/.test(d)) d = '+966' + d.slice(1); else if (/^5\d{8}$/.test(d)) d = '+966' + d; else if (/^966\d{9}$/.test(d)) d = '+' + d; return d; };
const bare = u => String(u).trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, ''), href = u => 'https://' + bare(u);
const lines = s => String(s || '').split('\n').map(l => l.replace(/^[•\-–*▪●]\s*/, '').trim()).filter(Boolean), list = s => String(s || '').split(/[\n,،]+/).map(x => x.trim()).filter(Boolean);

/* يحول البيانات إلى كتل، ومنها تطلع المعاينة وPDF وWord بنفس المحتوى */
function blocks(c) {
  const H = HEAD[c.lang], B = [], sep = c.lang === 'ar' ? '، ' : ', ', contact = [], add = (t, link) => { if (contact.length) contact.push({ t: '  |  ' }); contact.push({ t, link }); };
  if (c.name) B.push({ type: 'p', align: 'center', size: 20, nm: 1, runs: [{ t: c.name.trim(), b: 1 }] });
  const sub = [c.title, c.city].map(s => s.trim()).filter(Boolean).join(' – '); if (sub) B.push({ type: 'p', align: 'center', size: 11, runs: [{ t: sub }] });
  if (c.phone) { const p = phone(c.phone); add(p, 'tel:' + p); } if (c.email) add(c.email.trim(), 'mailto:' + c.email.trim());
  if (c.linkedin.trim()) add(bare(c.linkedin), href(c.linkedin)); if (c.link.trim()) add(bare(c.link), href(c.link));
  if (c.lang === 'ar') contact.filter(x => x.link).forEach(x => B.push({ type: 'p', align: 'center', dir: 'ltr', size: 10, runs: [x] })); else if (contact.length) B.push({ type: 'p', align: 'center', dir: 'ltr', size: 10, runs: contact });
  const head = k => B.push({ type: 'heading', text: H[k], gap: 8 }), range = o => { const a = o.from?.trim(), z = o.to?.trim() || (a ? H.now : ''); return [a, z].filter(Boolean).join(' – '); };
  /* تاريخ كله أرقام ينكتب من اليسار لليمين، وإلا طلع معكوس في أغلب القارئات */
  const date = t => t && B.push({ type: 'p', size: 10, runs: [{ t }], ...(c.lang === 'ar' && !/[\u0600-\u06ff]/.test(t) ? { dir: 'ltr' } : {}) });
  const has = k => c[k].filter(o => Object.values(o).some(v => String(v || '').trim()));
  const sec = {
    summary() { if (c.summary.trim()) { head('summary'); B.push({ type: 'p', runs: [{ t: c.summary.trim() }] }); } },
    exp() { const L = has('exp'); if (!L.length) return; head('exp'); L.forEach((o, i) => { B.push({ type: 'row', gap: i ? 5 : 0, runs: [{ t: o.role || '', b: 1 }, ...(o.org ? [{ t: (o.role ? ' – ' : '') + o.org }] : [])] }); date(range(o)); lines(o.points).forEach(t => B.push({ type: 'bullet', runs: [{ t }] })); }); },
    edu() { const L = has('edu'); if (!L.length) return; head('edu'); L.forEach((o, i) => { const s = [o.from, o.to].map(x => (x || '').trim()).filter(Boolean).join(' – '); B.push({ type: 'row', gap: i ? 5 : 0, runs: [{ t: o.degree || '', b: 1 }, ...(o.school ? [{ t: (o.degree ? ' – ' : '') + o.school }] : [])] }); date(s); if (o.note?.trim()) B.push({ type: 'p', runs: [{ t: o.note.trim() }] }); }); },
    projects() { const L = has('projects'); if (!L.length) return; head('projects'); L.forEach((o, i) => { B.push({ type: 'row', gap: i ? 5 : 0, runs: [{ t: o.name || '', b: 1 }] }); if (o.link?.trim()) B.push({ type: 'p', dir: 'ltr', runs: [{ t: bare(o.link), link: href(o.link) }] }); lines(o.points).forEach(t => B.push({ type: 'bullet', runs: [{ t }] })); }); },
    skills() { const L = list(c.skills); if (L.length) { head('skills'); if (c.lang === 'ar') { const la = L.filter(x => !/[\u0600-\u06ff]/.test(x)), ar = L.filter(x => !la.includes(x)); if (la.length) B.push({ type: 'p', dir: 'ltr', runs: [{ t: la.join(', ') }] }); if (ar.length) B.push({ type: 'p', runs: [{ t: ar.join(sep) }] }); } else B.push({ type: 'p', runs: [{ t: L.join(sep) }] }); } },
    langs() { const L = list(c.langs); if (L.length) { head('langs'); B.push({ type: 'p', runs: [{ t: L.join(sep) }] }); } },
    certs() { const L = lines(c.certs); if (L.length) { head('certs'); L.forEach(t => B.push({ type: 'bullet', runs: [{ t }] })); } },
  };
  (has('exp').length ? ['summary', 'exp', 'projects', 'edu', 'skills', 'certs', 'langs'] : ['summary', 'edu', 'projects', 'skills', 'certs', 'langs']).forEach(k => sec[k]());
  return B;
}
const plain = c => blocks(c).map(b => b.type === 'heading' ? '\n' + b.text : (b.type === 'bullet' ? '• ' : '') + b.runs.map(r => r.t).join('') + (b.side ? '  (' + b.side + ')' : '')).join('\n').trim();

const { keywords, words, inCv } = KW;

/* ---------- الفحص ---------- */
/* الأساسيات قليلة: اسم، وسيلة تواصل، وشي تقدّم فيه. الباقي اقتراحات، والخانة الفاضية ما تنحسب خطأ. */
function checks(c) {
  const pts = [...c.exp, ...c.projects].flatMap(o => lines(o.points)), num = pts.filter(p => /[\d٠-٩]/.test(p)).length, weak = pts.filter(p => /^(مسؤول|كنت|قمت ب|responsible for|worked on|helped)/i.test(p)).length, txt = plain(c), ar = (txt.match(/[\u0600-\u06ff]/g) || []).length, la = (txt.match(/[a-z]/gi) || []).length, must = [], tips = [];
  const t = (ok, y, n) => must.push([ok, ok ? y : n]), tip = (ok, m) => ok || tips.push(m), has = k => c[k].some(o => Object.values(o).some(v => String(v || '').trim()));
  const ph = c.phone.trim(), em = c.email.trim(), phOk = /^\+\d{10,14}$/.test(phone(ph)), emOk = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(em);
  t(!!c.name.trim(), 'الاسم موجود', 'اكتب اسمك');
  if (!ph && !em) t(false, '', 'اكتب جوالك أو إيميلك عشان يقدرون يوصلون لك');
  if (ph) t(phOk, 'الجوال صحيح وينضغط', 'الجوال ناقص أو فيه خطأ، اكتبه مثل 05xxxxxxxx');
  if (em) t(emOk, 'الإيميل صحيح وينضغط', 'الإيميل ناقص أو فيه خطأ');
  t(has('exp') || has('edu') || has('projects'), 'فيه خبرة أو تعليم أو مشروع', 'أضف وحدة على الأقل: خبرة، تعليم، أو مشروع');
  if (c.lang === 'en') t(ar < 6, 'السيرة كلها إنجليزي', 'فيه نص عربي داخل السيرة الإنجليزية'); else t(ar > la * .5, 'لغة السيرة متناسقة', 'أغلب النص إنجليزي، حوّل لغة السيرة إلى English');
  if (c.linkedin.trim()) t(/linkedin\.com\/in\/./i.test(c.linkedin), 'رابط لنكدن صحيح', 'رابط لنكدن مو كامل. صححه أو امسحه، هو اختياري');
  tip(c.summary.length <= 600, 'النبذة طويلة، اختصرها إلى أربعة أسطر'); tip(c.summary.trim(), 'نبذة من سطرين تعرّف فيها عن نفسك');
  tip(!pts.length || num, 'رقم حقيقي في نقطة من نقاطك: عدد، نسبة، أو مدة'); tip(!weak, `فيه نقاط (${weak}) تبدأ بـ«مسؤول عن» أو مثلها. الأقوى تبدأ بفعل: صمّمت، خفّضت، نظّمت`);
  const ds = c.exp.flatMap(o => [o.from, o.to]).filter(x => /\d/.test(x || '')); tip(ds.every(x => /\d{1,2}\/\d{4}|\p{L}{3,}\s+\d{4}/u.test(x)), 'تواريخ الخبرات بالشهر والسنة، مثل 06/2025');
  tip(list(c.skills).length >= 5, 'خمس مهارات أو أكثر تتقنها فعلًا، لأن الفرز كثير ما يعتمد عليها'); tip(txt.length < 3600, 'السيرة طويلة وممكن تتعدى صفحتين، اختصر الأقدم');
  return { must, tips };
}

const tick = ok => `<svg viewBox="0 0 20 20" fill="none" stroke="${ok ? 'var(--ok)' : 'var(--bad)'}" stroke-width="2.6" aria-hidden="true"><path d="${ok ? 'M3 11l5 5L17 4' : 'M10 3v9M10 15.5v1.5'}"/></svg>`;
/* ---------- العرض ---------- */
function paper() {
  const on = filled(), c = on ? cv : SAMPLE[cv.lang], ks = on ? keywords($('ad').value).sort((a, b) => b.length - a.length) : [], P = $('paper');
  const re = ks.length ? new RegExp('(' + ks.map(k => esc(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi') : null, hl = t => re ? esc(t).replace(re, '<mark>$1</mark>') : esc(t);
  const R = r => { const s = r.b ? `<b>${hl(r.t)}</b>` : hl(r.t); return r.link ? `<a href="${esc(r.link)}">${esc(r.t)}</a>` : s; };
  P.dir = c.lang === 'ar' ? 'rtl' : 'ltr'; P.lang = c.lang; P.classList.toggle('ex', !on); $('exnote').hidden = on;
  $('ar-note').hidden = !on || c.lang !== 'ar';
  P.innerHTML = blocks(c).map(b => b.type === 'heading' ? `<h4>${esc(b.text)}</h4>` : b.type === 'row' ? `<div class="rw"><span>${b.runs.map(R).join('')}</span><span>${esc(b.side || '')}</span></div>` : `<div class="${b.type === 'bullet' ? 'bl' : ''}${b.nm ? 'nm' : ''}"${b.dir ? ` dir="${b.dir}"` : ''}${b.align ? ' style="text-align:center"' : b.dir && c.lang === 'ar' ? ' style="text-align:right"' : ''}>${b.runs.map(R).join('')}</div>`).join('');
  $('chk').hidden = !on; if (!on) { $('conv').hidden = true; return; }
  const { must, tips } = checks(cv), bad = must.filter(x => !x[0]).length;
  $('chk-t').textContent = bad ? `الأساسيات: باقي ${bad}` : 'الأساسيات مكتملة';
  $('checks').innerHTML = [...must].sort((a, b) => a[0] - b[0]).map(([ok, m]) => `<li>${tick(ok)}<span>${esc(m)}</span></li>`).join('');
  $('tips').innerHTML = tips.length ? `<p style="margin-top:14px"><b>اقتراحات تقويها، وكلها اختيارية</b></p><ul style="margin:6px 0 0;padding-inline-start:20px">${tips.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : '';
}
function match() {
  const ad = $('ad').value; if (ad.trim().length < 15) { $('kw').innerHTML = '<p class="s">بنظلل الكلمات اللي في سيرتك، ونوريك الناقصة.</p>'; return; }
  const ks = keywords(ad), t = words(plain(cv)), a = ks.filter(k => inCv(k, t)), b = ks.filter(k => !inCv(k, t)), ul = (L, c) => `<ul class="kw">${L.map(k => `<li class="${c}">${esc(k)}</li>`).join('')}</ul>`;
  $('kw').innerHTML = !ks.length ? '<p>ما لقينا مهارات واضحة في النص. الصق قسم المتطلبات كامل.</p>' : `<p><b>موجودة في سيرتك: ${a.length} من ${ks.length}</b></p>${ul(a, 'in')}${b.length ? `<p style="margin-top:12px"><b>ناقصة</b></p>${ul(b, '')}<p class="s" style="margin-top:8px">أضف منها اللي تتقنه فعلًا فقط، لأنهم بيسألونك عنه في المقابلة.</p>` : ''}`;
}
function drawList(k) {
  $('L-' + k).innerHTML = cv[k].map((o, i) => `<div class="item"><div class="g2">${LISTS[k].map(([f, l, ph, area]) => { const id = `${k}-${i}-${f}`, a = `id="${id}" data-l="${k}" data-i="${i}" data-f="${f}" placeholder="${esc(ph || '')}"`; return `<label${area ? ' style="grid-column:1/-1"' : ''}>${l}${area ? `<textarea ${a} rows="3">${esc(o[f])}</textarea>` : `<input ${a} value="${esc(o[f])}"${f === 'link' ? ' dir="ltr"' : ''}>`}</label>`; }).join('')}</div><div class="tools">${i ? `<button type="button" data-up="${k}" data-i="${i}">ارفعها فوق</button>` : ''}<button type="button" data-del="${k}" data-i="${i}">احذف</button></div></div>`).join('');
}
function form() {
  document.querySelectorAll('[data-k]').forEach(e => e.value = cv[e.dataset.k] || ''); Object.keys(LISTS).forEach(drawList);
  for (const l of ['ar', 'en']) $('l-' + l).setAttribute('aria-pressed', cv.lang === l);
  $('verbs').innerHTML = VERBS[cv.lang].map(v => `<button type="button" data-v="${v}">${v}</button>`).join('');
}
const changed = () => { store.set('qd.cv', cv); window.claude?.hot?.snapshot(() => ({ cv, ad: $('ad').value })); paper(); match(); };
const setCv = c => { cv = { ...EMPTY(), ...c }; form(); changed(); };

$('form').addEventListener('submit', e => e.preventDefault());
$('form').addEventListener('input', e => {
  const d = e.target.dataset; if (d.k) cv[d.k] = e.target.value; else if (d.l) cv[d.l][d.i][d.f] = e.target.value; else if (e.target.id === 'ad') store.set('qd.ad', e.target.value); changed();
});
$('form').addEventListener('focusin', e => { if (e.target.dataset.f === 'points') lastPts = e.target.id; });
$('form').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, i = +d.i;
  if (d.add) { cv[d.add].push(Object.fromEntries(LISTS[d.add].map(f => [f[0], '']))); drawList(d.add); changed(); $(`${d.add}-${cv[d.add].length - 1}-${LISTS[d.add][0][0]}`).focus(); }
  if (d.del) { const [o] = cv[d.del].splice(i, 1); drawList(d.del); changed(); toast('انحذفت', 'تراجع', () => { cv[d.del].splice(i, 0, o); drawList(d.del); changed(); }); }
  if (d.up) { const L = cv[d.up]; [L[i - 1], L[i]] = [L[i], L[i - 1]]; drawList(d.up); changed(); }
  if (d.v) { const t = $(lastPts) || document.querySelector('#L-exp textarea'); if (!t) return toast('أضف خبرة أول، وبعدها اضغط الفعل'); t.value = (t.value.trim() ? t.value.trimEnd() + '\n' : '') + d.v + ' '; t.dispatchEvent(new Event('input', { bubbles: true })); t.focus(); }
});
for (const l of ['ar', 'en']) $('l-' + l).onclick = () => { cv.lang = l; form(); changed(); if (filled()) toast(l === 'en' ? 'العناوين صارت إنجليزي. محتواك اكتبه أنت بالإنجليزي.' : 'العناوين صارت عربي'); };
$('b-clear').onclick = () => { const old = cv; setCv({ lang: cv.lang }); toast('انمسحت السيرة', 'تراجع', () => setCv(old)); };
$('b-new').onclick = () => { if (!cv.exp.length && !cv.edu.length) { cv.edu.push({ degree: '', school: '', from: '', to: '', note: '' }); cv.exp.push({ role: '', org: '', from: '', to: '', points: '' }); form(); } $('f-name').focus(); $('form').scrollIntoView(); };
$('b-paste').onclick = () => { $('pastebox').hidden = !$('pastebox').hidden; if (!$('pastebox').hidden) $('cv-paste').focus(); };
const LOOK = [['cols', 'عمودين. بعض الأنظمة تقرأهم سطر بسطر وتخلط الكلام، فخليناهم عمود واحد'], ['tables', 'جداول. ممكن يضيع ترتيب اللي داخلها، فحولناها نص عادي'], ['boxes', 'مربعات نص. أنظمة كثيرة تتجاهلها، فطلعنا النص منها'], ['header', 'معلومات في ترويسة الصفحة أو تذييلها، وممكن ما تنقرأ. نقلناها داخل الصفحة'], ['images', 'صور أو أيقونات. ما تنقرأ، فما نقلناها'], ['shaped', 'حروف عربية محفوظة كأشكال، والبحث ما يلقاها. رجعناها حروف عادية'], ['broken', 'خط ما ينقرأ نصه صح. راجع كل خانة بعناية، أو الصق النص بنفسك']];
let left = [];
const drawLeft = () => { $('conv-left').innerHTML = left.length ? `<h3>سطور ما عرفنا وين نحطها (${left.length})</h3><p class="s">مو موجودة في سيرتك الجديدة. أضف اللي تحتاجه، والباقي تجاهله.</p><ul>${left.map((l, i) => `<li><bdi>${esc(l)}</bdi><button type="button" data-left="${i}">أضفه للدورات والأنشطة</button></li>`).join('')}</ul>` : ''; };
function take(text, info = { type: 'paste', links: [] }) {
  if (text.replace(/\s/g, '').length < 40) return toast(info.images ? 'ملفك صورة وما فيه نص، وهذا سبب إن الأنظمة ما تقرأه. اكتب بياناتك من الصفر أو الصق نصها.' : 'ما لقينا نص كافي. الصق نص سيرتك أو اكتبها من الصفر.');
  const old = cv, p = cvFiles.parseCv(text, info.links), ar = (text.match(/[\u0600-\u06ff]/g) || []).length, la = (text.match(/[a-z]/gi) || []).length; p.lang = ar > la * .6 ? 'ar' : 'en'; setCv(p); $('pastebox').hidden = true;
  const found = LOOK.filter(([k]) => info[k]), n = k => p[k].length, got = [[n('exp'), 'الخبرات'], [n('edu'), 'التعليم'], [n('projects'), 'المشاريع'], [list(p.skills).length, 'المهارات'], [list(p.langs).length, 'اللغات'], [lines(p.certs).length, 'الدورات والأنشطة']].filter(x => x[0]);
  left = cvFiles.missing(text, plain(cv)); drawLeft();
  $('conv-was').innerHTML = info.type === 'paste' || info.type === 'txt' ? '' : found.length ? `<h3>وش لقينا في ملفك القديم</h3><ul>${found.map(x => `<li>${x[1]}</li>`).join('')}</ul>` : '<p>تنسيق ملفك القديم ما فيه مشكلة واضحة، ورتبناه بنفس محتواه.</p>';
  $('conv-got').textContent = (got.length ? 'نقلنا: ' + got.map(([k, l]) => `${l} (${k})`).join('، ') + '. ' : '') + 'ما غيرنا كلامك. راجع الخانات قبل ترسلها، خصوصًا التواريخ والمسميات.';
  $('conv').hidden = false; $('conv').scrollIntoView(); $('conv-t').focus({ preventScroll: true }); toast('حوّلنا سيرتك', 'تراجع', () => { setCv(old); $('conv').hidden = true; });
}
$('conv-left').onclick = e => { const i = e.target.dataset?.left; if (i === undefined) return; cv.certs = (cv.certs.trim() ? cv.certs.trimEnd() + '\n' : '') + left.splice(+i, 1)[0]; form(); changed(); drawLeft(); toast('انضاف'); };
$('b-edit').onclick = () => $('form').scrollIntoView();
$('b-parse').onclick = () => take($('cv-paste').value);
$('b-up').onclick = () => $('cv-file').click();
$('cv-file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 15e6) return toast('الملف أكبر من 15 ميجا'); toast('نقرأ الملف…'); try { const r = await cvFiles.scan(f); take(r.text, r.info); } catch (x) { console.error(x); toast(/[\u0600-\u06ff]/.test(x.message) ? x.message : 'ما قدرنا نقرأ الملف. جرب نسخ النص ولصقه.'); } };
$('b-see').onclick = () => $('preview').scrollIntoView();
$('b-prompt').onclick = async () => {
  if (!filled()) return toast('اكتب سيرتك أول');
  const ad = $('ad').value.trim(), p = `أنت خبير سير ذاتية. حسّن صياغة سيرتي ${cv.lang === 'en' ? 'واكتبها بالإنجليزية' : 'واكتبها بالعربية الفصحى'}.\nالشروط:\n- لا تضف أي خبرة أو مهارة أو رقم غير موجود في سيرتي. إذا كان الرقم سيقوي نقطة، اسألني عنه.\n- ابدأ كل نقطة بفعل، واجعلها في سطر واحد.\n- حافظ على نفس الأقسام، بدون جداول أو رموز.\n${ad ? '- استخدم كلمات الإعلان التي تنطبق علي فعلًا، واذكر لي في النهاية المتطلبات الناقصة عندي.\n' : ''}\n--- سيرتي ---\n${plain(cv)}${ad ? '\n\n--- إعلان الوظيفة ---\n' + ad : ''}`;
  try { await navigator.clipboard.writeText(p); toast('انتسخ الطلب. الصقه في أداة الذكاء الاصطناعي عندك.'); } catch { toast('المتصفح منع النسخ. جرب من متصفح ثاني.'); }
};

/* ---------- التحميل ---------- */
const need = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
let libs; const loadLibs = () => libs ||= Promise.all(['vendor/pdf-lib.min.js', 'vendor/fontkit.min.js', 'vendor/bidi.min.js', 'vendor/fonts.js'].map(need)).then(() => need('js/cv-pdf.js')).catch(e => { libs = null; throw e; });
async function save(name, blob) {
  if (window.claude?.use) { const d = await claude.use('downloads'); if (!d) throw new Error('هذا العرض ما يسمح بالتحميل'); await d.save({ filename: name, data: blob }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
document.querySelectorAll('[data-dl]').forEach(b => b.onclick = async () => {
  if (!filled()) { toast('اكتب بياناتك أول، اللي قدامك مثال'); $('f-name').focus(); return; }
  if (!cv.name.trim()) { toast('اكتب اسمك أول'); $('f-name').focus(); return; }
  b.disabled = true;
  try {
    const B = blocks(cv), opt = { lang: cv.lang, title: `${cv.name.trim()} – ${cv.lang === 'ar' ? 'السيرة الذاتية' : 'CV'}`, author: cv.name.trim() }, base = cv.name.trim().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/\s+/g, '_') + '_CV';
    if (b.dataset.dl === 'docx') await save(base + '.docx', cvFiles.makeDocx(B, opt));
    else { toast('نجهز الملف…'); await loadLibs(); const r = await cvPdf(B, opt); await save(base + '.pdf', new Blob([r.bytes], { type: 'application/pdf' })); toast(r.pages > 2 ? `الملف ${r.pages} صفحات. الأفضل صفحة أو صفحتين.` : 'ملفك جاهز. افتحه وراجعه قبل ترسله.'); }
  } catch (e) { console.error(e); toast(e?.code === 'declined' ? 'التحميل انلغى' : 'ما انحفظ الملف. جرب مرة ثانية أو حمّل Word.'); }
  b.disabled = false;
});

/* ---------- وش يقرأ النظام؟ نطلع الـPDF ونقرأه من جديد ---------- */
$('b-read').onclick = async e => {
  if (!filled()) return toast('اكتب بياناتك أول');
  const b = e.target, box = $('readout'); b.disabled = true; box.textContent = 'نقرأ ملفك…';
  try {
    await loadLibs(); const r = await cvPdf(blocks(cv), { lang: cv.lang, title: 'CV', author: cv.name }), text = await cvFiles.read(new File([r.bytes], 'cv.pdf')), p = cvFiles.parseCv(text), n = k => cv[k].filter(o => Object.values(o).some(Boolean)).length, same = (a, z) => SA.norm(a).replace(/\s/g, '') === SA.norm(z).replace(/\s/g, '');
    const rows = [['الاسم', p.name, same(p.name, cv.name)], ['الجوال', p.phone, same(p.phone, phone(cv.phone))], ['الإيميل', p.email, same(p.email, cv.email)], ['الخبرات', `${p.exp.length} من ${n('exp')}`, p.exp.length === n('exp')], ['التعليم', `${p.edu.length} من ${n('edu')}`, p.edu.length === n('edu')], ['المهارات', `${list(p.skills).length} من ${list(cv.skills).length}`, list(p.skills).length === list(cv.skills).length], ['حجم الملف', Math.ceil(r.bytes.length / 1024) + ' كيلوبايت', r.bytes.length < 2.5e6]];
    box.innerHTML = `<ul class="checks">${rows.map(([k, v, ok]) => `<li>${tick(ok)}<span><b>${k}:</b> <bdi>${esc(v || 'ما انقرأ')}</bdi></span></li>`).join('')}</ul><details><summary style="min-height:44px;cursor:pointer;padding-top:10px">النص اللي طلع من الملف</summary><pre style="white-space:pre-wrap;font:14px/1.7 inherit;font-family:inherit;margin:0">${esc(text)}</pre></details>`;
  } catch (x) { console.error(x); box.textContent = 'ما قدرنا نشغل الاختبار. جرب مرة ثانية.'; }
  b.disabled = false;
};

/* ---------- التنقل ---------- */
const go = () => { const j = location.hash === '#jobs'; if (location.hash && !['#jobs', '#cv'].includes(location.hash)) return; $('v-jobs').hidden = !j; $('v-cv').hidden = j; $('n-jobs').toggleAttribute('aria-current', j); $('n-cv').toggleAttribute('aria-current', !j); scrollTo(0, 0); };
addEventListener('hashchange', go);
window.QDUI = { $, esc, store, toast, tailor(text) { $('ad').value = text; store.set('qd.ad', text); location.hash = '#cv'; go(); changed(); setTimeout(() => { $('match').scrollIntoView(); $('ad').focus(); }, 60); }, _: { blocks, checks, keywords, plain } };
const start = d => { if (d?.cv) cv = { ...EMPTY(), ...d.cv }; $('ad').value = d?.ad ?? store.get('qd.ad', ''); form(); paper(); match(); };
start(); window.claude?.hot?.ready?.(d => d?.cv && start(d)); go(); addEventListener('load', () => setTimeout(() => loadLibs().catch(() => {}), 1500));
}
