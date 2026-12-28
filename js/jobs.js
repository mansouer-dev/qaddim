/* صفحة الوظايف */
{
const { $, esc, store, toast, tailor } = QDUI; let data = { jobs: [], sources: [] }, mine = store.get('qd.mine', []), reg = store.get('qd.reg', ''), shown = 25, state = 'load', town = '';
/* رابط لمنطقة وحدة، مثل ?r=qassim: القائمة تبدأ عليها وتنقسم على مدنها */
const home = SA.REGIONS.find(r => r.id === new URLSearchParams(location.search).get('r')) || null;
$('fld').insertAdjacentHTML('beforeend', SA.FIELDS.map(f => `<option value="${f[0]}">${f[1]}</option>`).join('') + '<option value="other">أخرى</option>');
const all = () => [...mine, ...data.jobs], fits = j => { const q = SA.norm($('q').value).trim(), f = $('fld').value; return (!f || j.field === f) && (!$('fresh').checked || j.fresh) && q.split(/\s+/).every(w => SA.norm([j.title, j.company, j.city, (SA.FIELDS.find(x => x[0] === j.field) || [])[1]].join(' ')).includes(w)); };
const date = d => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); return m ? new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long' }).format(new Date(+m[1], m[2] - 1, +m[3])) : ''; };
const NAMES = Object.fromEntries([...SA.REGIONS.map(r => [r.id, r.ar]), ['remote', 'عن بعد'], ['none', 'كل السعودية']]);
const TOWNS = home ? home.cities.filter(c => /[\u0600-\u06ff]/.test(c) && c !== home.ar && c !== 'البدايع') : [], RE = Object.fromEntries(TOWNS.map(c => [c, new RegExp(`(?<![\\u0621-\\u064a])(?:[وبل]|في )?${SA.norm(c)}(?![\\u0621-\\u064a])`)])), at = (j, t) => !t || (t === '*' ? !TOWNS.some(c => RE[c].test(SA.norm(`${j.city} ${j.title}`))) : RE[t].test(SA.norm(`${j.city} ${j.title}`)));
/* مصادر محلية نفتحها لك، وما نسحب منها */
const LOCAL = { qassim: [['قناة مهند وظائف القصيم', 'https://t.me/MOHNADJOB']] };
if (home) { reg = home.id; document.title = `وظايف ${home.ar}`; document.querySelector('#v-jobs h1').textContent = `وظايف ${home.ar}`; $('here').hidden = false; }
function live() {
  const r = SA.REGIONS.find(x => x.id === reg), q = $('q').value.trim(), f = q || ($('fld').value && $('fld').value !== 'other' ? $('fld').selectedOptions[0].text.split(' ')[0] : ''), fr = $('fresh').checked;
  const place = r ? '(' + r.cities.filter(c => /[\u0600-\u06ff]/.test(c)).slice(0, 5).map(c => c.includes(' ') ? `"${c}"` : c).join(' OR ') + ')' : reg === 'remote' ? '"عن بعد" السعودية' : 'السعودية', d = new Date(Date.now() - 864e5), since = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const x = `(${fr ? 'تدريب OR تمهير OR "حديثي التخرج"' : 'مطلوب OR نوظف OR وظيفة OR "إرسال السيرة" OR hiring'}) ${place} ${f} since:${since} -filter:replies`.replace(/ +/g, ' '), li = `${fr ? 'تدريب' : 'وظيفة'} ${f} ${r ? r.ar : reg === 'remote' ? 'عن بعد' : 'السعودية'}`.replace(/ +/g, ' ');
  const L = [['إعلانات تويتر الآن', `https://x.com/search?q=${encodeURIComponent(x)}&f=live`], ['منشورات HR في لنكدن', `https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(li)}&datePosted=%22past-24h%22&sortBy=%22date_posted%22`], ['وظايف لنكدن', `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent([f, fr ? 'internship' : ''].join(' ').trim())}&location=${encodeURIComponent((r ? r.en + ', ' : '') + 'Saudi Arabia')}&f_TPR=r86400${reg === 'remote' ? '&f_WT=2' : ''}`]];
  $('live-t').textContent = 'إعلانات اليوم: ' + (NAMES[reg] || 'كل السعودية'); if (LOCAL[reg]) L.push(...LOCAL[reg]); if (reg) L.push(['منصة جدارات', 'https://jadarat.sa']); $('live').innerHTML = L.map(([t, u], i) => `<a class="btn${i ? '' : ' main'}" target="_blank" rel="noopener" href="${esc(u)}">${t}</a>`).join('');
}
function draw() {
  const base = all().filter(fits), inR = (j, id) => !id || (id === 'none' ? !j.regions.length : j.regions.includes(id)), n = id => base.filter(j => inR(j, id)).length;
  const near = base.filter(j => inR(j, reg));
  if (home) $('regs').innerHTML = [['', 'الكل'], ...TOWNS.map(c => [c, c]), ['*', 'أكثر من مدينة']].map(([id, t]) => { const k = near.filter(j => at(j, id)).length; return `<button data-t="${id}" aria-pressed="${town === id}" class="${k ? '' : 'z'}"><span>${t}</span><b>${k}</b></button>`; }).join('');
  else $('regs').innerHTML = [['', 'الكل'], ...SA.REGIONS.map(r => [r.id, r.ar]), ['remote', 'عن بعد'], ['none', 'بدون مدينة محددة']].map(([id, t]) => `<button data-r="${id}" aria-pressed="${reg === id}" class="${n(id) ? '' : 'z'}"><span>${t}</span><b>${n(id)}</b></button>`).join('');
  const L = near.filter(j => !home || at(j, town));
  $('jobs-t').textContent = state === 'load' ? 'نحمّل الوظايف…' : `عدد الوظايف: ${L.length.toLocaleString('en')}`;
  $('jl').innerHTML = L.slice(0, shown).map(j => { const link = /^https?:\/\//.test(j.url || '') ? j.url : j.email ? `mailto:${j.email}` : ''; return `<li><div><h3>${esc(j.title)}</h3><p>${[j.src === 'feed' ? '' : j.company, j.city || (j.regions[0] && NAMES[j.regions[0]]) || 'السعودية', date(j.date)].filter(Boolean).map(x => `<bdi>${esc(x)}</bdi>`).join('، ')}</p><p class="row" style="gap:8px;margin-top:4px">${j.fresh ? '<span class="tag">تدريب أو مبتدئ</span>' : ''}<span class="s">${esc(j.src === 'official' ? 'من صفحة توظيف الشركة' : j.src === 'workable' ? 'عبر Workable' : j.src === 'feed' ? 'عبر ' + j.via : j.src === 'mine' ? 'أضفتها أنت، على جهازك فقط' : j.by === 'owner' ? 'أضافها فريق قدّم' : 'أضافها زائر، تأكد من الجهة')}</span></p></div><div class="row">${link ? `<a class="btn main" target="_blank" rel="noopener" href="${esc(link)}">${j.src === 'feed' ? 'التفاصيل والتقديم' : 'قدّم'}</a>` : ''}<button data-t="${esc(j.id)}">جهّز سيرتي لها</button>${j.src === 'mine' ? `<button class="plain" data-rm="${esc(j.id)}">احذف</button>` : ''}</div>${!/^https?/.test(j.url || '') && j.email ? `<p class="s" dir="ltr" style="text-align:right">${esc(j.email)}</p>` : ''}</li>`; }).join('') || (state === 'load' ? '' : `<li><p>${state === 'err' ? 'ما قدرنا نحمّل القائمة. حدّث الصفحة، أو استخدم أزرار إعلانات اليوم.' : 'ما فيه وظايف محفوظة بهذا الاختيار الحين. جرب أزرار إعلانات اليوم فوق، فهي تبحث في تويتر ولنكدن مباشرة.'}</p></li>`);
  $('b-more').hidden = L.length <= shown; live();
}
for (const id of ['q', 'fld', 'fresh']) $(id).addEventListener('input', () => { shown = 25; draw(); });
$('regs').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (home) { town = b.dataset.t; shown = 25; draw(); return $('regs').querySelector(`[data-t="${town}"]`).focus(); } reg = b.dataset.r; store.set('qd.reg', reg); shown = 25; draw(); $('regs').querySelector(`[data-r="${reg}"]`).focus(); };
$('b-more').onclick = () => { shown += 25; draw(); };
$('jl').onclick = e => { const d = e.target.dataset, j = all().find(x => x.id === (d.t || d.rm)); if (!j) return; if (d.rm) { const old = mine; mine = mine.filter(x => x !== j); store.set('qd.mine', mine); draw(); toast('انحذفت', 'تراجع', () => { mine = old; store.set('qd.mine', mine); draw(); }); } else { tailor(j.text || `${j.title}\n${j.company}\n${(j.k || []).join('، ')}`); toast(j.text || j.k?.length ? 'قارنّا سيرتك بأهم كلمات الإعلان. للدقة الصق نصه كامل.' : 'افتح الإعلان وانسخ المتطلبات والصقها هنا للمقارنة'); } };
const A = ['title', 'company', 'city', 'url', 'email'];
$('b-add').onclick = () => { $('a-note').textContent = QD.submitUrl ? 'ينزل للجميع بعد المراجعة.' : 'النشر للجميع يفتح لك صفحة قيت هوب معبّاة، وتحتاج حساب مجاني. إعلانات الزوار تنزل بعد المراجعة.'; $('dlg').showModal(); $('a-text').focus(); };
$('a-pub').onclick = () => {
  const v = Object.fromEntries(A.map(k => [k, $('a-' + k).value.trim()])); if (!v.title) { $('a-warn').textContent = 'اكتب المسمى الوظيفي'; return $('a-title').focus(); }
  if (!v.url && !v.email) { $('a-warn').textContent = 'أضف رابط أو إيميل للتقديم، عشان الناس تقدر تقدّم'; return $('a-url').focus(); }
  const body = `المسمى: ${v.title}\nالجهة: ${v.company}\nالمدينة: ${v.city}\nالرابط: ${v.url}\nالإيميل: ${v.email}`, u = `https://github.com/${QD.repo}/issues/new?title=${encodeURIComponent('إعلان: ' + v.title)}&body=${encodeURIComponent(body)}`;
  const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); $('dlg').close(); toast('كمّل من صفحة قيت هوب: اضغط Create');
};
$('a-x').onclick = () => $('dlg').close();
$('a-text').oninput = () => { const p = SA.parseAd($('a-text').value); A.forEach(k => $('a-' + k).value = p[k] || ''); $('a-warn').textContent = p.warn.join(' '); };
$('addf').addEventListener('submit', async e => {
  e.preventDefault();
  const v = Object.fromEntries(A.map(k => [k, $('a-' + k).value.trim()])), text = $('a-text').value.trim(); if (!v.title) { $('a-warn').textContent = 'اكتب المسمى الوظيفي'; return $('a-title').focus(); }
  if (v.url && !/^https?:\/\//.test(v.url)) v.url = 'https://' + v.url; if (!v.url && !v.email && !text) { $('a-warn').textContent = 'أضف رابط أو إيميل للتقديم'; return; }
  if (QD.submitUrl) { $('a-save').disabled = true; try { const r = await fetch(QD.submitUrl, { method: 'POST', body: JSON.stringify({ ...v, text }) }); if (!(await r.json()).ok) throw 0; toast('وصلنا الإعلان، وينزل بعد المراجعة'); } catch { $('a-save').disabled = false; $('a-warn').textContent = 'ما انرسل. تأكد من الاتصال وجرب مرة ثانية.'; return; } $('a-save').disabled = false; }
  else { const n = new Date(), all = v.title + ' ' + text; mine = [{ id: 'mine:' + n.getTime(), ...v, text, regions: SA.findRegions(v.city || text), date: `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`, field: SA.fieldOf(v.title), fresh: SA.isFresh(all), src: 'mine' }, ...mine]; store.set('qd.mine', mine); toast('انضاف الإعلان في منطقته'); }
  $('addf').reset(); $('a-warn').textContent = ''; $('dlg').close(); draw();
});
draw();
fetch('jobs.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { data = d; state = 'ok'; const old = d.sources.filter(s => !s.ok).map(s => s.name); $('upd').textContent = `آخر تحديث ${new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh' }).format(new Date(d.updated))}${old.length ? '، ما تحدّث: ' + old.join('، ') : ''}`; draw(); }).catch(() => { state = 'err'; draw(); });
}
