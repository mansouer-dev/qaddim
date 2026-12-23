/* يطلع الكلمات المهمة من نص الإعلان. يستخدمه الموقع والتحديث اليومي. */
(root => {
const SA = root.SA || require('./regions.js');
const DICT = 'autocad|solidworks|revit|matlab|ansys|excel|power bi|word|powerpoint|microsoft office|sap|oracle|erp|crm|salesforce|python|java|javascript|sql|react|aws|azure|linux|git|figma|photoshop|illustrator|hvac|plc|scada|cnc|iso 9001|osha|nebosh|hse|pmp|primavera|lean|six sigma|kaizen|qa/qc|quality control|quality assurance|preventive maintenance|project management|supply chain|logistics|procurement|customer service|account management|negotiation|data analysis|financial analysis|accounting|budgeting|ifrs|socpa|cma|cpa|recruitment|payroll|talent acquisition|social media|seo|content creation|digital marketing|google ads|teamwork|communication|leadership|problem solving|time management|presentation|reporting|english|bachelor|diploma|driving license|رخصة قيادة|خدمة العملاء|المبيعات|التسويق|المحاسبة|التقارير|الصيانة الوقائية|الصيانة|إدارة المشاريع|إدارة الوقت|العمل ضمن فريق|العمل تحت الضغط|التواصل|القيادة|حل المشكلات|التفاوض|تحليل البيانات|الجودة|السلامة|سلاسل الإمداد|المشتريات|المستودعات|الموارد البشرية|التوظيف|الرواتب|الإنجليزية|الحاسب الآلي|الهيئة السعودية للمهندسين|بكالوريوس|دبلوم|التخطيط|الميزانية|خدمة ما بعد البيع|تحقيق المستهدفات|إدارة الحسابات|إدارة المخزون|التسويق الرقمي|كتابة المحتوى'.split('|');
const STOP = new Set('the and for with you our are will have that this from your job work role team who all can must new more than years year experience required requirements responsibilities skills ability strong good knowledge within into their they has been any other including such about apply company position candidate saudi arabia riyadh jeddah dammam hiring looking join based time full what well across plus preferred related using use send email please http https www com'.split(' '));
const words = t => ' ' + SA.norm(t).replace(/(?<![\p{L}\p{N}])(?:وال|بال|كال|لل|ال)(?=\p{L}{3})/gu, '').replace(/[^\p{L}\p{N}+#./]+/gu, ' ') + ' ';
const inCv = (k, t) => { const w = words(k).trim(); return t.includes(' ' + w + ' ') || t.includes(' و' + w + ' '); };
const cased = (k, ad) => { const i = ad.toLowerCase().indexOf(k); return i < 0 ? k : ad.slice(i, i + k.length); };
function keywords(ad) {
  const n = words(ad), out = DICT.filter(k => inCv(k, n)).map(k => cased(k, ad)), cnt = {};
  for (const w of ad.replace(/https?:\S+|\S+@\S+/g, '').match(/[A-Za-z][A-Za-z+#]{2,}/g) || []) { const l = w.toLowerCase(); if (!STOP.has(l) && !out.some(o => o.toLowerCase().includes(l))) { (cnt[l] ||= [0, w])[0]++; if (/^[A-Z]{3,}$/.test(w) || /[a-z][A-Z]/.test(w)) cnt[l][0]++; } }
  return [...out, ...Object.values(cnt).filter(c => c[0] > 1).sort((a, b) => b[0] - a[0]).slice(0, 10).map(c => c[1])].filter((k, i, a) => !a.some((o, j) => j !== i && o.length > k.length && SA.norm(o).includes(SA.norm(k)))).slice(0, 28);
}



/* للقائمة اليومية: مهارات معروفة واختصارات فقط، بدون كلمات عامة */
const NOISE = /^(usa|uae|ksa|sar|gcc|mena|eoe|llc|ltd|ceo|cfo|hr|kpi|kpis|the|and|key|our|you|who|all|we|not|job|must|note)$/i;
const strong = (ad, company = '') => { const c = company.toLowerCase(), d = new Set(DICT.map(SA.norm)); return keywords(ad).filter(k => d.has(SA.norm(k)) || (/^(?:[A-Z][A-Z+#]{1,7}|[A-Z]?[a-z]+[A-Z]\w*)$/.test(k) && !NOISE.test(k) && !c.includes(k.toLowerCase()))); };
const api = { keywords, strong, words, inCv };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KW = api;
})(typeof window !== 'undefined' ? window : globalThis);
