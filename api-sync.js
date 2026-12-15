/* ============================================================
   التخزين المحلي للطلبات
   ============================================================ */
function saveRequests(){ setLS("ed_requests",JSON.stringify(STATE.requests)); }
function loadRequests(){
  const d=getLS("ed_requests");
  if(d){ try{STATE.requests=JSON.parse(d);}catch(e){STATE.requests=[];} }
  coerceStatuses();
  // الشارة تُحسب بعد تحميل الطلبات (لا قبلها)
  if(typeof updatePendingBadge==="function") updatePendingBadge();
  if(typeof renderHomeKpis==="function" && STATE.user) { try{ renderHomeKpis(); }catch(e){} }
  // الجلب من الشيت يتم عند الدخول (enterApp) فقط
}

/* ============================================================
   ربط Google Sheets عبر Apps Script (JSONP)
   ============================================================ */
function jsonp(action,payload,cb,timeoutMs){
  if(SHEET_API.includes("PUT_YOUR")){ if(cb)cb({ok:false,offline:true}); return; }
  const fn="cb_"+Date.now()+"_"+Math.floor(Math.random()*1e6);
  let done=false, timer=null;
  const s=document.createElement("script");
  const finish=(res)=>{
    if(done) return; done=true;
    clearTimeout(timer);
    // نترك دالة فارغة بدل الحذف: لو وصل رد متأخر بعد المهلة لا يسبب خطأ
    window[fn]=function(){ try{ delete window[fn]; }catch(e){} };
    s.remove();
    if(cb) try{ cb(res); }catch(e){ console.error(e); }
  };
  window[fn]=finish;
  const params=new URLSearchParams({action,callback:fn,payload:JSON.stringify(payload||{})});
  s.src=SHEET_API+"?"+params.toString();
  s.onerror=()=>finish({ok:false,error:"تعذّر الاتصال بالخادم"});
  // مهلة: لو رجع الخادم صفحة خطأ (ليست JS) لا ينادى الـcallback أبداً → لا نعلّق الواجهة
  timer=setTimeout(()=>finish({ok:false,error:"انتهت مهلة الاتصال بالخادم"}), timeoutMs||30000);
  document.body.appendChild(s);
}
/* POST آمن للعمليات الحساسة (كلمات المرور لا تظهر في الرابط ولا سجلات الخادم).
   نستخدم Content-Type: text/plain لتفادي preflight CORS مع Apps Script. */
function postJSON(action,payload,cb){
  if(SHEET_API.includes("PUT_YOUR")){ if(cb)cb({ok:false,offline:true}); return; }
  fetch(SHEET_API,{
    method:"POST",
    headers:{"Content-Type":"text/plain;charset=utf-8"},
    body:JSON.stringify(Object.assign({action:action},payload||{}))
  })
  .then(r=>r.json())
  .then(res=>{ if(cb)cb(res); })
  .catch(err=>{
    console.warn("POST فشل:", err);
    // العمليات الحساسة لا تتحوّل لـ JSONP أبداً (كانت ترسل كلمة المرور داخل الرابط)
    if(/^(login|saveUser|deleteUser)$/.test(action)){ if(cb)cb({ok:false,error:"تعذّر الاتصال بالخادم، حاول مرة أخرى"}); return; }
    jsonp(action,payload,cb);
  });
}
/* استدعاء الذكاء الاصطناعي */
function aiCall(task, data, cb){
  jsonp("ai", Object.assign({task:task}, data), cb);
}
function pushToSheet(req){
  console.log("⏳ إرسال الطلب للشيت:", req.refNo);
  // نستخدم POST (بدل GET) لأن الطلب قد يكون كبيراً ويتجاوز حد طول الرابط
  const clean=Object.assign({},req); delete clean._unsynced; delete clean._ctime; delete clean._mtime; delete clean._sig; delete clean._srvId;
  postJSON("add",clean,(res)=>{
    console.log("📩 رد الشيت:", res);
    if(res&&res.ok){
      console.log("✅ تم الحفظ في الشيت:", req.refNo);
      req._unsynced=false; saveRequests(); scheduleRefresh(1500);
    }else{
      console.error("❌ فشل حفظ الطلب:", res);
      toast("⚠️ لم يُحفظ الطلب في الشيت: "+((res&&res.error)||"لا يوجد رد"),"err");
    }
  });
}
function editInSheet(req){
  markLocalEdit(req); saveRequests(); refreshViews();
  // يعدّل الصف الموجود بالرقم الداخلي بدل إضافة صف جديد
  sheetWrite("editRequest",{
    refNo:req.refNo,
    company:req.company,
    supportType:(req.fields&&(req.fields.supporting_entity||req.fields.support_type))||req.supportType||"",
    priceOffer:req.priceOffer||req.amount||"",
    currency:req.currency||(req.fields&&req.fields.currency)||"",
    claimAmount:req.claimAmount||"",
    disbursed:req.disbursed||"",
    fields:req.fields||{}
  },(res)=>{
    if(!(res&&res.ok)){ toast("⚠️ لم يُحفظ التعديل في الشيت: "+((res&&res.error)||"لا يوجد رد"),"err"); req._mtime=0; }
    scheduleRefresh();
  });
}
function updateSheetStatus(req){
  markLocalEdit(req); saveRequests(); refreshViews();
  sheetWrite("updateStatus",{
    id:(req._srvId!==undefined&&req._srvId!=="")?req._srvId:req.id, refNo:req.refNo, status:req.status, note:req.note,
    ministryRef:req.ministryRef||"",
    reviewer:STATE.user||"",           // اسم المراجع الذي حرّك الطلب
    completion:req.completion||null,   // نرسل مستندات الاستكمال للشيت
    notifyEmail:true                   // تفعيل إشعار الإيميل من Apps Script عند تغيّر الحالة
  },(res)=>{
    if(!(res&&res.ok)){ toast("⚠️ لم تُحفظ الحالة في الشيت: "+((res&&res.error)||"لا يوجد رد"),"err"); req._mtime=0; }
    scheduleRefresh();
  });
}
/* ═══════════ محرك المزامنة مع الشيت ═══════════
   - الشيت هو المرجع الوحيد؛ النسخة المحلية مجرد كاش للعرض السريع.
   - أي تعديل محلي (قبول/صرف/مبالغ...) يُحمى مؤقتاً حتى يظهر في الشيت، فلا يرجع للقيمة القديمة.
   - تحديث تلقائي دوري وعند الرجوع للتبويب — لا حاجة لتسجيل الخروج لرؤية التغييرات. */
const LOCAL_HOLD_MS=120000;   // مدة حماية التعديل المحلي (دقيقتان)
function findReq(id){
  const k=String(id==null?"":id);
  return (STATE.requests||[]).find(x=>String(x.id)===k) || (STATE.requests||[]).find(x=>x.refNo&&x.refNo===k) || null;
}
/* معرّفات فريدة دائماً (صفوف الشيت المستوردة قد تكون بلا id أو بمعرّف مكرر → كانت الأزرار تعدّل طلباً آخر أو لا شيء) */
function normalizeIds(list){
  const seen=new Set();
  list.forEach((r,i)=>{
    if(r._srvId===undefined) r._srvId=(r.id==null?"":r.id);
    let id=String(r.id==null?"":r.id).trim();
    if(!id||seen.has(id)) id="R-"+(r.refNo||"x")+"-"+i;
    while(seen.has(id)) id+="_";
    r.id=id; seen.add(id);
  });
  return list;
}
/* بصمة الحقول التي يغيّرها المراجع — لمعرفة هل وصل التعديل للشيت */
function reqSig(r){ return [r.status,r.ministryRef||"",parseFloat(r.disbursed)||0,parseFloat(r.claimAmount)||0,parseFloat(r.priceOffer||r.amount)||0,r.note||""].join("|"); }
function markLocalEdit(r){ if(r){ r._mtime=Date.now(); r._sig=reqSig(r); } }
function mergeSheet(data){
  const now=Date.now();
  const sheet=data.slice();
  coerceList(sheet);
  // المطابقة بالرقم الداخلي أولاً؛ وبالمعرّف فقط إن كان فريداً (المعرّفات المكررة كانت تخلط الطلبات)
  const byRef={}, byId={}, idCount={};
  sheet.forEach(x=>{ const k=String(x.id==null?"":x.id); if(k) idCount[k]=(idCount[k]||0)+1; });
  (STATE.requests||[]).forEach(r=>{
    if(r.refNo) byRef[r.refNo]=r;
    const k=String(r._srvId!==undefined?r._srvId:(r.id||""));
    if(k&&!/^R-/.test(k)) byId[k]=(byId[k]===undefined?r:null);   // null = مكرر محلياً
  });
  const used=new Set();
  const out=sheet.map(srv=>{
    const k=String(srv.id==null?"":srv.id);
    let loc=(srv.refNo&&byRef[srv.refNo]) || null;
    if(!loc && k && idCount[k]===1 && byId[k]) loc=byId[k];
    if(loc&&used.has(loc)) loc=null;
    if(loc) used.add(loc);
    // تعديل محلي حديث لم يظهر بعد في الشيت → نُبقي النسخة المحلية
    if(loc && loc._mtime && now-loc._mtime<LOCAL_HOLD_MS && reqSig(srv)!==loc._sig) return loc;
    return srv;
  });
  // طلبات جديدة أُنشئت هنا ولم تصل للشيت بعد (لا شيء غيرها — الطلبات "الشبحية" القديمة تُحذف)
  (STATE.requests||[]).forEach(r=>{
    if(!used.has(r) && r._unsynced && now-(r._ctime||0)<10*60000) out.unshift(r);
  });
  STATE.requests=normalizeIds(out);
}
function coerceList(list){ list.forEach(r=>{ if(r.status==="rejected") r.status="manual"; }); }
/* إعادة رسم كل ما هو ظاهر الآن (أي صفحة + الداشبورد + العدادات) */
function refreshViews(){
  try{
    const act=document.querySelector(".page.active"); const pid=act?act.id.replace("page-",""):"";
    if(pid==="myrequests") renderMyRequests();
    if(pid==="admin"){ renderAdminTable(); renderAdminKpis(); }
    if(pid==="reports") renderReports();
    if(STATE.user) renderHomeKpis();
    updatePendingBadge();
    const ds=document.getElementById("dashboardScreen"); if(ds&&ds.classList.contains("show")) renderDashboard();
  }catch(e){ console.error(e); }
}
let _fetching=false, _fetchAgain=false, _lastFetch=0, _fetchCbs=[];
function fetchFromSheet(done){
  if(SHEET_API.includes("PUT_YOUR")){ if(done)done(); return; }
  if(typeof done==="function") _fetchCbs.push(done);
  if(_fetching){ _fetchAgain=true; return; }
  _fetching=true; _lastFetch=Date.now();
  jsonp("list",{},(res)=>{
    _fetching=false;
    if(res&&res.ok&&Array.isArray(res.data)){
      mergeSheet(res.data);
      saveRequests();
      refreshViews();
    }
    const cbs=_fetchCbs; _fetchCbs=[];
    cbs.forEach(f=>{ try{f(res);}catch(e){console.error(e);} });
    if(_fetchAgain){ _fetchAgain=false; setTimeout(fetchFromSheet,300); }
  });
}
let _refreshT=null;
function scheduleRefresh(ms){ clearTimeout(_refreshT); _refreshT=setTimeout(()=>fetchFromSheet(),ms||2500); }
/* كتابة للشيت: POST أولاً (لا حد لطول البيانات)، وإن لم يدعمها الخادم نرجع لـ JSONP */
function sheetWrite(action,payload,cb){
  postJSON(action,payload,(res)=>{
    if(res&&res.ok){ cb(res); return; }
    jsonp(action,payload,cb);
  });
}
// تحديث تلقائي: كل دقيقة، وعند الرجوع للتبويب
setInterval(()=>{ if(STATE.user&&!document.hidden&&!_dashTimer) fetchFromSheet(); },60000);
document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&STATE.user&&Date.now()-_lastFetch>15000) fetchFromSheet(); });

/* إغلاق أي نافذة مفتوحة بمفتاح Esc (راحة الاستخدام) */
document.addEventListener("keydown",function(e){
  if(e.key!=="Escape") return;
  const dd=document.getElementById("dashDrill"); if(dd&&dd.classList.contains("show")){ closeDashDrill(); return; }
  const openOverlay=document.querySelector(".overlay.show");
  if(openOverlay){ openOverlay.classList.remove("show"); return; }
  const ds=document.getElementById("dashboardScreen"); if(ds&&ds.classList.contains("show")){ closeDashboard(); return; }
});

