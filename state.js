/* ============================================================
   حالة التطبيق
   ============================================================ */
let STATE = {
  user:null, role:"user", theme:"light", lang:"ar",
  requests:[], selectedRole:"user", currentFiles:{}, editingId:null
};

const STATUS_MAP = {
  submitted:  {label:"تم إرسال الطلب للصادرات لأخذ الموافقة", badge:"blue",  step:1, icon:"📤"},
  preliminary:{label:"قبول مبدئي - بانتظار استكمال متطلبات الصرف", badge:"amber", step:2, icon:"📝"},
  review:     {label:"طلب الصرف تحت الدراسة", badge:"amber", step:3, icon:"🔍"},
  returned:   {label:"معاد لاستكمال نواقص صرف الحافز", badge:"orange", step:3, icon:"↩️"},
  disbursed:  {label:"تم صرف طلب الحافز", badge:"green", step:4, icon:"✅"},
  manual:     {label:"تتم معالجته يدوياً", badge:"amber", step:0, icon:"✋"},
  rejected:   {label:"تتم معالجته يدوياً", badge:"amber", step:0, icon:"✋"}   // لا يوجد "رفض" في المنصة
};
/* تسميات مختصرة للجداول (النص الكامل يظهر عند المرور) */
const STATUS_SHORT={submitted:"مُرسل للصادرات",preliminary:"قبول مبدئي",review:"تحت الدراسة",returned:"معاد للنواقص",disbursed:"تم الصرف",manual:"معالجة يدوية",rejected:"معالجة يدوية"};
function stBadge(r){ const st=STATUS_MAP[r.status]||STATUS_MAP.submitted; return `<span class="badge ${st.badge}" title="${esc(st.label)}">${STATUS_SHORT[r.status]||st.label}</span>`; }
/* الحالات المُنهية (لا تُحتسب ضمن المبالغ أو قيد المعالجة) */
function isClosed(r){ return r.status==="rejected"||r.status==="manual"; }
/* سياسة بحرة: لا يوجد "رفض" للمستفيد — أي طلب مرفوض/ملغي يُعرض كـ"تتم معالجته يدوياً" */
function coerceStatuses(){ (STATE.requests||[]).forEach(r=>{ if(r.status==="rejected") r.status="manual"; }); normalizeIds(STATE.requests||[]); }
// تسلسل المراحل (بدون الرفض)
const STATUS_FLOW = ["submitted","preliminary","review","disbursed"];
// الحالة الافتراضية للطلب الجديد
const DEFAULT_STATUS = "submitted";

