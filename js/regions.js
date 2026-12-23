/* المناطق والمدن وقراءة نص الإعلان. يستخدمه الموقع وسكربت التحديث اليومي معًا. */
(root => {
const REGIONS = [
  ['riyadh', 'الرياض', 'Riyadh', 'الرياض|الخرج|الدرعية|المجمعة|الدوادمي|الزلفي|وادي الدواسر|شقراء|عفيف|القويعية|الأفلاج|حوطة بني تميم|riyadh|kharj|diriyah|majmaah|dawadmi|zulfi'],
  ['makkah', 'مكة المكرمة', 'Makkah', 'مكة|جدة|الطائف|رابغ|القنفذة|الليث|ثول|makkah|mecca|jeddah|jiddah|taif|rabigh|thuwal|kaec|qunfudhah'],
  ['eastern', 'الشرقية', 'Eastern Province', 'الشرقية|الدمام|الخبر|الظهران|الجبيل|الأحساء|الهفوف|القطيف|حفر الباطن|الخفجي|رأس تنورة|بقيق|راس الخير|eastern province|dammam|khobar|dhahran|jubail|ahsa|hofuf|qatif|hafar|khafji|tanura|abqaiq|ras al[- ]khair'],
  ['madinah', 'المدينة المنورة', 'Madinah', 'المدينة المنورة|ينبع|العلا|madinah|medina|yanbu|alula|al-ula'],
  ['qassim', 'القصيم', 'Qassim', 'القصيم|بريدة|عنيزة|الرس|البكيرية|البدائع|البدايع|المذنب|qassim|buraydah|buraidah|unaizah|al[- ]?rass'],
  ['asir', 'عسير', 'Asir', 'عسير|أبها|خميس مشيط|بيشة|محايل|النماص|asir|aseer|abha|khamis|bisha'],
  ['tabuk', 'تبوك', 'Tabuk', 'تبوك|نيوم|ضباء|أملج|البحر الأحمر|tabuk|neom|duba|umluj|red sea project'],
  ['hail', 'حائل', 'Hail', "حائل|hail|ha'il"],
  ['jazan', 'جازان', 'Jazan', 'جازان|جيزان|صبيا|أبو عريش|بيش|jazan|jizan|sabya|gizan'],
  ['najran', 'نجران', 'Najran', 'نجران|شرورة|najran|sharurah'],
  ['baha', 'الباحة', 'Al Baha', 'الباحة|بلجرشي|al[- ]?baha|albaha'],
  ['jouf', 'الجوف', 'Al Jouf', 'الجوف|سكاكا|القريات|دومة الجندل|al[- ]?jouf|sakaka|qurayyat'],
  ['northern', 'الحدود الشمالية', 'Northern Borders', 'الحدود الشمالية|عرعر|رفحاء|طريف|arar|rafha|turaif|northern borders'],
].map(([id, ar, en, c]) => ({ id, ar, en, cities: c.split('|') }));

const norm = s => String(s || '').toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const esc = s => norm(s).replace(/[.*+?^${}()|]/g, '\\$&');
for (const r of REGIONS) r.re = new RegExp('(?<![a-z\\u0621-\\u064a])(?:[وبل]|في )?(' + r.cities.map(c => /[a-z]/.test(c) ? c : esc(c)).join('|') + ')(?![a-z\\u0621-\\u064a])');
const REMOTE = /عن بعد|remote|work from home/;
const SAUDI = /السعوديه|المملكه|saudi|ksa/;

/** يرجع رموز المناطق المذكورة في النص */
function findRegions(text) { const t = norm(text), out = REGIONS.filter(r => r.re.test(t)).map(r => r.id); if (REMOTE.test(t)) out.push('remote'); return out; }
const EVERY = /جميع (ال)?مناطق|جميع مدن|مختلف (ال)?مناطق|كافه (ال)?مناطق/;
/** إعلان لكل مناطق المملكة */
const everywhere = t => EVERY.test(norm(t));
function findCity(text) { const t = norm(text); for (const r of REGIONS) { const m = t.match(r.re); if (m) return r.cities.find(c => norm(c) === m[1]) || m[1]; } return ''; }
const AR = { riyadh: 'الرياض', kharj: 'الخرج', diriyah: 'الدرعية', makkah: 'مكة', mecca: 'مكة', jeddah: 'جدة', jiddah: 'جدة', taif: 'الطائف', rabigh: 'رابغ', thuwal: 'ثول', dammam: 'الدمام', khobar: 'الخبر', dhahran: 'الظهران', jubail: 'الجبيل', ahsa: 'الأحساء', hofuf: 'الهفوف', qatif: 'القطيف', madinah: 'المدينة المنورة', medina: 'المدينة المنورة', yanbu: 'ينبع', alula: 'العلا', 'al-ula': 'العلا', qassim: 'القصيم', buraydah: 'بريدة', buraidah: 'بريدة', unaizah: 'عنيزة', abha: 'أبها', khamis: 'خميس مشيط', tabuk: 'تبوك', neom: 'نيوم', hail: 'حائل', jazan: 'جازان', jizan: 'جازان', najran: 'نجران', arar: 'عرعر', sakaka: 'سكاكا' };
const cityAr = t => { const c = findCity(t); return AR[c] || c; };
const isSaudi = t => SAUDI.test(norm(t)) || findRegions(t).some(r => r !== 'remote');
const isFresh = t => /حديث[يى]? التخرج|حديثي تخرج|خريج|تمهير|متدرب|تدريب|بدون خبره|لا تتطلب خبره|\bintern(ship)?\b|trainee|tamheer|graduate|co-?op|fresh|builders program/.test(norm(t));

const FIELDS = [
  ['tech', 'تقنية وبيانات', /مبرمج|مطور|تقنيه معلومات|امن سيبراني|بيانات|software|developer|devops|data|cyber|cloud|backend|frontend|network|solutions? architect|system|\bot security|\bsoc\b|forensic|digital|\bai\b|machine learning|application support|applications|\bit\b|\bf5\b/],
  ['eng', 'هندسة', /مهندس|هندس|(?<!software |data |devops |backend |product )engineer|autocad|solidworks|mechanic|electric|civil|architect(?! *-? *(cloud|solution))|surveyor|inspector|estimator|\bbim\b|qa\/qc|commissioning|welding|piping|hvac|construction|foreman/],
  ['sales', 'مبيعات وتسويق', /مبيعات|تسويق|مندوب|sales|marketing|merchant|acquisition|account manager|business development|commercial/],
  ['fin', 'مالية ومحاسبة', /محاسب|ماليه|مراجع|بنك|accountant|accounting|finance|credit|collections|audit|risk|anti-money|treasury/],
  ['hr', 'موارد بشرية وإدارة', /موارد بشريه|اداري|سكرتير|توظيف|human resources|\bhr\b|people |recruit|talent|admin|office/],
  ['care', 'خدمة عملاء', /خدمه (ال)?عملاء|كول سنتر|استقبال|customer|call center|care advisor|support|reception/],
  ['hosp', 'ضيافة ومطاعم', /فندق|مطعم|شيف|باريستا|ضيافه|chef|commis|cook|waiter|waitress|barista|hotel|\bspa\b|restaurant|kitchen|housekeep|hospitality|guest|f&b|food/],
  ['design', 'تصميم ومحتوى', /مصمم|محتوي|تصوير|graphic|designer|content|creative|video|photograph|copywriter|media|editor/],
  ['health', 'صحة', /طبيب|ممرض|صيدلي|تمريض|مختبر|صحي|nurse|doctor|physician|pharmac|medical|clinical|registrar|therapist|psycholog|dental|radiolog|health/],
  ['edu', 'تعليم', /معلم|مدرس|محاضر|teacher|lecturer|tutor|trainer|training specialist|instructor/],
  ['ops', 'تشغيل ولوجستيات', /مستودع|سائق|فني|مشغل|سلامه|لوجست|warehouse|driver|technician|operator|logistics|supply|safety|hse|operations|workforce|procurement|buyer|store|valve|production|maintenance|fleet|delivery|cashier/],
  ['mgmt', 'إدارة مشاريع واستشارات', /مدير مشروع|مشاريع|استشار|project|program|consult|analyst|strategy|governance|compliance|legal|contracts|investor|investment|pmo|process/],
];
const fieldOf = t => { const n = norm(t); return (FIELDS.find(f => f[2].test(n)) || ['other'])[0]; };

/** يقرأ نص إعلان منسوخ من تويتر أو لنكدن أو واتساب ويطلع منه الخانات */
function parseAd(text) {
  const raw = String(text || ''), lines = raw.split(/\n+/).map(l => l.replace(/[^\p{L}\p{N}\s@.,:;/+()&#_%'"!?\-–،؛؟]/gu, '').trim()).filter(Boolean);
  const pick = re => { for (const l of lines) { const m = l.match(re); if (m && m[1].trim().length > 2) return m[1].trim().replace(/[.:،,!]+$/, ''); } return ''; };
  let title = pick(/(?:المسمى الوظيفي|مسمى الوظيفة|الوظيفة|الشاغر|job title|position|role)\s*[:：\-–]\s*(.+)/i)
    || pick(/(?:مطلوب|نبحث عن|نوظف|نعلن عن توفر وظيفة|وظيفة شاغرة|فرصة وظيفية|توظيف|hiring(?: for)?(?: an?)?|looking for(?: an?)?)\s*[:：\-–]?\s*(.+)/i) || lines[0] || '';
  title = title.split(/\s+(?:في مدينة|بمدينة|للعمل|لدى|لشركة|في شركة|based in|to join)\s*|[،,.!|]| - /)[0].replace(/#/g, '').replace(/_/g, ' ').trim().slice(0, 90);
  title = title.replace(/\s+(?:في\s+|ب(?=ال)|- )(\S+(?:\s\S+)?)$/, (m, c) => findRegions(c).length ? '' : m);
  const company = pick(/(?:اسم الشركة|الشركة|الجهة|company)\s*[:：\-–]\s*(.+)/i) || ((raw.match(/(?:لدى|تعلن|في|at)\s+(شركة[ ]+[^\s،.,]+(?:[ ]+[^\s،.,]+)?|مجموعة[ ]+[^\s،.,\n]+)/) || [])[1] || '');
  const email = (raw.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [])[0] || '';
  const url = (raw.match(/https?:\/\/[^\s)]+/) || [])[0] || '';
  const phone = (raw.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/(?:\+?966|0)5\d{8}/) || [])[0] || '';
  const n = norm(raw), warn = [];
  if (/رسوم|دفع مبلغ|تحويل مبلغ|حوال[هة]|ايداع/.test(n)) warn.push('الإعلان يذكر رسوم أو تحويل مبلغ. الوظيفة الحقيقية ما تطلب منك فلوس.');
  if (/صوره (ال)?هويه|رقم (ال)?هويه|رقم (ال)?حساب|رمز التحقق/.test(n)) warn.push('الإعلان يطلب بيانات حساسة (هوية أو حساب). لا ترسلها قبل ما تتأكد من الجهة.');
  if (!email && !url && phone) warn.push('التقديم عن طريق رقم جوال فقط. تأكد من الجهة قبل ترسل بياناتك.');
  return { title, company, city: cityAr(raw), regions: findRegions(raw), email, url, phone, warn, fresh: isFresh(raw), field: fieldOf(title + ' ' + raw.slice(0, 200)) };
}
const rawCity = t => { const c = findCity(t); return /[a-z]/.test(c) ? c.replace(/\b[a-z]/g, x => x.toUpperCase()) : c; };
const api = { everywhere, rawCity, REGIONS, FIELDS, norm, findRegions, findCity: cityAr, isSaudi, isFresh, fieldOf, parseAd };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SA = api;
})(typeof window !== 'undefined' ? window : globalThis);
