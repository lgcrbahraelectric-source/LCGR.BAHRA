/* ============================================================
   بوابة تحديات الجهات الحكومية — رفع عام بدون تسجيل دخول + لوحة الإدارة
   ============================================================ */
const CH_STAGES = [
  { id:"created",     label:"إنشاء الطلب",              short:"إنشاء",     icon:"📝", desc:"تسجيل الطلب وإصدار رقم تسلسلي تلقائي" },
  { id:"received",    label:"تم الاستلام",              short:"الاستلام",  icon:"📥", desc:"تأكيد استلام الطلب وإشعار صاحب الطلب" },
  { id:"in_progress", label:"العمل على الطلب",          short:"قيد العمل", icon:"⚙️", desc:"دراسة التحدي وتحديد الإجراءات المطلوبة" },
  { id:"escalated",   label:"رفع الطلب للجهة المختصة",  short:"مرفوع للجهة",icon:"🏛️", desc:"تسجيل تاريخ الرفع والجهة المعنية" },
  { id:"processing",  label:"معالجة الطلب",             short:"معالجة",    icon:"🔄", desc:"متابعة الإجراءات والمستجدات مع الجهة الحكومية" },
  { id:"closed",      label:"إغلاق الطلب",              short:"مغلق",      icon:"✅", desc:"تسجيل النتيجة النهائية وتاريخ الإغلاق" }
];
const CH_OVERDUE_DAYS = 5;
const CH_LS_KEY = "bahra_gov_challenges_v1";

const CH_STATE = {
  items: [],
  loaded: false,
  loading: false,
  activeRef: null,
  selectedPriority: "متوسط"
};


function chApiUrl(){
  return (typeof CHALLENGES_API !== "undefined" && CHALLENGES_API) ? CHALLENGES_API : (typeof SHEET_API !== "undefined" ? SHEET_API : "");
}
function chJsonp(action, payload, cb, timeoutMs){
  const url = chApiUrl();
  if(!url || url.includes("PUT_YOUR")){ if(cb) cb({ok:false, offline:true}); return; }
  const fn = "chcb_" + Date.now() + "_" + Math.floor(Math.random()*1e6);
  let done = false, timer = null;
  const s = document.createElement("script");
  const finish = (res) => {
    if(done) return; done = true;
    clearTimeout(timer);
    window[fn] = function(){ try{ delete window[fn]; }catch(e){} };
    s.remove();
    if(cb) try{ cb(res); }catch(e){ console.error(e); }
  };
  window[fn] = finish;
  const params = new URLSearchParams({ action, callback: fn, payload: JSON.stringify(payload || {}) });
  s.src = url + "?" + params.toString();
  s.onerror = () => finish({ok:false, error:"تعذّر الاتصال بخادم التحديات"});
  timer = setTimeout(() => finish({ok:false, error:"انتهت مهلة الاتصال"}), timeoutMs || 30000);
  document.body.appendChild(s);
}
function chPostJSON(action, payload, cb){
  const url = chApiUrl();
  if(!url || url.includes("PUT_YOUR")){ if(cb) cb({ok:false, offline:true}); return; }
  fetch(url, {
    method: "POST",
    headers: {"Content-Type":"text/plain;charset=utf-8"},
    body: JSON.stringify(Object.assign({action: action}, payload || {}))
  })
  .then(r => r.json())
  .then(res => { if(cb) cb(res); })
  .catch(() => chJsonp(action, payload, cb));
}

function chStageInfo(id){
  return CH_STAGES.find(s => s.id === id) || CH_STAGES[1];
}
function chStageIndex(id){
  const idx = CH_STAGES.findIndex(s => s.id === id);
  return idx >= 0 ? idx : 1;
}
function chEscape(s){
  return String(s == null ? "" : s)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function chDaysSince(dateStr){
  if(!dateStr) return 0;
  const clean = String(dateStr).trim().replace(" ", "T");
  const d = new Date(clean);
  if(isNaN(d.getTime())) return 0;
  const diff = Math.floor((Date.now() - d.getTime()) / 86400000);
  return diff < 0 ? 0 : diff;
}
function chIsOverdue(item){
  if(!item || item.stage === "closed") return false;
  return chDaysSince(item.updatedAt || item.createdAt) >= CH_OVERDUE_DAYS;
}
function chPriorityBadge(p){
  const v = String(p || "متوسط").trim();
  if(v === "عاجل") return '<span class="ch-prio ch-prio-urgent">🔴 عاجل</span>';
  if(v === "منخفض") return '<span class="ch-prio ch-prio-low">🟢 منخفض</span>';
  return '<span class="ch-prio ch-prio-med">🟡 متوسط</span>';
}
function chStageBadge(stage){
  const st = chStageInfo(stage);
  return `<span class="ch-st-badge ch-st-${chEscape(st.id)}">${st.icon} ${chEscape(st.label)}</span>`;
}

function chSaveLocal(){
  try{ setLS(CH_LS_KEY, JSON.stringify(CH_STATE.items || [])); }catch(e){}
}
function chLoadLocal(){
  try{
    const raw = getLS(CH_LS_KEY);
    if(raw){
      const arr = JSON.parse(raw);
      if(Array.isArray(arr)) CH_STATE.items = arr;
    }
  }catch(e){}
}

/* ============================================================
   فتح وإغلاق البوابة العامة (بدون تسجيل دخول)
   ============================================================ */
function openPublicChallenges(tab, skipPush){
  const scr = document.getElementById("publicChallengesScreen");
  if(!scr) return;
  const logoEl = document.getElementById("pubChLogo");
  if(logoEl && typeof LOGO !== "undefined") logoEl.src = LOGO;
  chPopulatePublicCompanies();

  const backBtn = document.getElementById("pubChBackBtn");
  if(backBtn){
    const sp = backBtn.querySelector("span");
    if(sp) sp.textContent = STATE.user ? "العودة إلى المنصة" : "دخول الموظفين";
    else backBtn.textContent = STATE.user ? "العودة إلى المنصة" : "دخول الموظفين";
  }

  const loginScr = document.getElementById("loginScreen");
  if(loginScr) loginScr.style.display = "none";
  scr.style.display = "flex";
  window.scrollTo(0, 0);

  const isTrack = tab === "track";
  const targetHash = isTrack ? "#challenges-track" : "#challenges";
  document.title = isTrack ? "متابعة حالة طلب | بحرة إلكتريك" : "بوابة تحديات الجهات الحكومية | بحرة إلكتريك";
  if(!skipPush && location.hash !== targetHash){
    window.location.hash = targetHash;
  }
  switchPublicChTab(isTrack ? "track" : "submit", true);
}

function closePublicChallenges(){
  const scr = document.getElementById("publicChallengesScreen");
  if(scr) scr.style.display = "none";
  if(STATE.user){
    const shell = document.getElementById("shell");
    const topbar = document.getElementById("topbar");
    if(shell) shell.style.display = "flex";
    if(topbar) topbar.style.display = "flex";
    if(typeof nav === "function") nav("home");
  } else {
    if(location.hash && location.hash !== "#login"){
      window.location.hash = "";
    }
    document.title = "منصة خدمات الصادرات | بحرة إلكتريك";
    showLogin();
  }
}

function chPopulatePublicCompanies(){
  const sel = document.getElementById("chCompany");
  if(!sel || sel.options.length > 1) return;
  const list = (typeof COMPANIES !== "undefined" && Array.isArray(COMPANIES)) ? COMPANIES : ["Bahra Cables","Bahra TBS","Bahra Metals","أخرى"];
  list.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    sel.appendChild(opt);
  });
}

function switchPublicChTab(tab, skipPush){
  const subPanel = document.getElementById("pubChSubmitPanel");
  const trkPanel = document.getElementById("pubChTrackPanel");
  const btnSub   = document.getElementById("pubChTabSubmit");
  const btnTrk   = document.getElementById("pubChTabTrack");
  if(!subPanel || !trkPanel) return;
  const isTrack = tab === "track";
  subPanel.style.display = isTrack ? "none" : "";
  trkPanel.style.display = isTrack ? "block" : "none";
  if(btnSub) btnSub.classList.toggle("active", !isTrack);
  if(btnTrk) btnTrk.classList.toggle("active", isTrack);
  const targetHash = isTrack ? "#challenges-track" : "#challenges";
  document.title = isTrack ? "متابعة حالة طلب | بحرة إلكتريك" : "بوابة تحديات الجهات الحكومية | بحرة إلكتريك";
  if(!skipPush && location.hash !== targetHash){
    window.location.hash = targetHash;
  }
}

function pickChPriority(val, el){
  CH_STATE.selectedPriority = val;
  const hid = document.getElementById("chPriority");
  if(hid) hid.value = val;
  document.querySelectorAll(".ch-prio-btn").forEach(b => b.classList.toggle("active", b === el || b.dataset.prio === val));
}

/* ============================================================
   إرسال تحدٍ جديد (عام بدون تسجيل دخول)
   ============================================================ */
function submitPublicChallenge(ev){
  if(ev) ev.preventDefault();
  const name          = (document.getElementById("chName").value || "").trim();
  const email         = (document.getElementById("chEmail").value || "").trim();
  const company       = (document.getElementById("chCompany").value || "").trim();
  const department    = (document.getElementById("chDept").value || "").trim();
  const description   = (document.getElementById("chDesc").value || "").trim();
  const govEntity     = (document.getElementById("chGovEntity").value || "").trim();
  const supportNeeded = (document.getElementById("chSupport").value || "").trim();
  const businessImpact= (document.getElementById("chImpact").value || "").trim();
  const priority      = (document.getElementById("chPriority").value || CH_STATE.selectedPriority || "متوسط").trim();
  const actionsTaken  = (document.getElementById("chActions").value || "").trim();

  if(!name || !email || !department || !description || !supportNeeded || !priority){
    toast("الرجاء تعبئة جميع الحقول الإلزامية المشار إليها بعلامة (*)", "err");
    return;
  }
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
    toast("الرجاء إدخال بريد إلكتروني صحيح لتصلك إشعارات المتابعة", "err");
    return;
  }

  const btn = document.getElementById("chSubmitBtn");
  if(btn){ btn.disabled = true; btn.textContent = "جاري إرسال التحدي..."; }

  const payload = {
    name, email, company, department, description,
    govEntity, supportNeeded, businessImpact, priority, actionsTaken
  };

  const finishSuccess = (refNo, item) => {
    if(btn){ btn.disabled = false; btn.textContent = "إرسال التحدي ←"; }
    chLoadLocal();
    if(item){
      CH_STATE.items = [item, ...CH_STATE.items.filter(x => x.refNo !== item.refNo)];
      chSaveLocal();
      updateChallengesBadge();
    }
    const formWrap = document.getElementById("pubChFormWrap");
    const doneWrap = document.getElementById("pubChSuccessWrap");
    const refEl    = document.getElementById("pubChCreatedRef");
    if(refEl) refEl.textContent = refNo;
    if(formWrap) formWrap.style.display = "none";
    if(doneWrap) doneWrap.style.display = "block";
    window.scrollTo(0, 0);
  };

  if(typeof SHEET_API === "undefined" || SHEET_API.includes("PUT_YOUR")){
    const yr = new Date().getFullYear();
    chLoadLocal();
    const refNo = "GOV-" + yr + "-" + String((CH_STATE.items.length || 0) + 1).padStart(4, "0");
    const nowStr = new Date().toISOString().slice(0,16).replace("T"," ");
    const item = Object.assign({
      refNo, stage:"received", createdAt:nowStr, updatedAt:nowStr,
      escalatedDate:"", escalatedEntity:"", closedDate:"", finalResult:"",
      timeline:[
        { date:nowStr, stage:"created", stageAr:"إنشاء الطلب", actor:name, note:"تم إنشاء الطلب (" + refNo + ")" },
        { date:nowStr, stage:"received", stageAr:"تم الاستلام", actor:"النظام", note:"تم تأكيد استلام الطلب" }
      ]
    }, payload);
    finishSuccess(refNo, item);
    return;
  }

  chPostJSON("addChallenge", payload, (res) => {
    if(res && res.ok && res.refNo){
      finishSuccess(res.refNo, res.item);
      toast("تم تسجيل التحدي بنجاح وإرسال إشعار الاستلام", "ok");
    } else {
      if(btn){ btn.disabled = false; btn.textContent = "إرسال التحدي ←"; }
      toast((res && res.error) ? res.error : "تعذّر إرسال التحدي، يرجى المحاولة مرة أخرى", "err");
    }
  });
}

function resetPublicChallengeForm(){
  const form = document.getElementById("pubChForm");
  if(form) form.reset();
  pickChPriority("متوسط");
  const formWrap = document.getElementById("pubChFormWrap");
  const doneWrap = document.getElementById("pubChSuccessWrap");
  if(formWrap) formWrap.style.display = "block";
  if(doneWrap) doneWrap.style.display = "none";
}

function copyCreatedChallengeRef(){
  const ref = (document.getElementById("pubChCreatedRef")?.textContent || "").trim();
  if(!ref) return;
  if(navigator.clipboard){
    navigator.clipboard.writeText(ref).then(() => toast("تم نسخ رقم الطلب: " + ref, "ok"));
  } else {
    toast("رقم الطلب: " + ref, "ok");
  }
}

function trackJustCreatedChallenge(){
  const ref = (document.getElementById("pubChCreatedRef")?.textContent || "").trim();
  switchPublicChTab("track");
  const inp = document.getElementById("pubChTrackInput");
  if(inp && ref){ inp.value = ref; trackPublicChallenge(); }
}

/* ============================================================
   متابعة حالة التحدي بالرقم التسلسلي (بدون تسجيل دخول)
   ============================================================ */
function trackPublicChallenge(ev){
  if(ev) ev.preventDefault();
  const refNo = (document.getElementById("pubChTrackInput")?.value || "").trim().toUpperCase();
  const out   = document.getElementById("pubChTrackResult");
  if(!out) return;
  if(!refNo){
    toast("الرجاء إدخال رقم الطلب مثل GOV-2026-0001", "err");
    return;
  }
  out.innerHTML = '<div class="ch-empty">⏳ جاري البحث عن الطلب ' + chEscape(refNo) + '...</div>';

  const renderFound = (item) => {
    const days = chDaysSince(item.updatedAt || item.createdAt);
    const overdue = chIsOverdue(item);
    out.innerHTML = `
      <div class="ch-track-card">
        <div class="ch-track-head">
          <div>
            <div class="ch-ref-big">${chEscape(item.refNo)}</div>
            <div class="ch-track-meta">
              مقدم الطلب: <strong>${chEscape(item.name)}</strong>
              ${item.company ? " · " + chEscape(item.company) : ""}
              · ${chEscape(item.department)}
            </div>
          </div>
          <div class="ch-track-badges">
            ${chPriorityBadge(item.priority)}
            ${chStageBadge(item.stage)}
            ${overdue ? '<span class="ch-overdue-badge">⚠️ متأخر (' + days + ' يوم)</span>' : ''}
          </div>
        </div>

        ${renderChallengeStepperHTML(item.stage)}

        <div class="ch-info-grid">
          <div class="ch-info-item"><label>الجهة الحكومية المعنية</label><div>${chEscape(item.govEntity || "غير محددة")}</div></div>
          <div class="ch-info-item"><label>تاريخ الإنشاء</label><div>${chEscape(item.createdAt || "—")}</div></div>
          <div class="ch-info-item"><label>آخر تحديث</label><div>${chEscape(item.updatedAt || "—")}</div></div>
          <div class="ch-info-item"><label>مدة البقاء في المرحلة الحالية</label><div>${item.stage === "closed" ? "تم الإغلاق" : (days + " يوم")}</div></div>
          ${item.escalatedDate || item.escalatedEntity ? `
            <div class="ch-info-item"><label>الرفع للجهة المختصة</label><div>${chEscape(item.escalatedEntity || "—")} (${chEscape(item.escalatedDate || "—")})</div></div>
          ` : ""}
          ${item.closedDate || item.finalResult ? `
            <div class="ch-info-item ch-info-full"><label>النتيجة النهائية (${chEscape(item.closedDate || "—")})</label><div>${chEscape(item.finalResult || "—")}</div></div>
          ` : ""}
        </div>

        <div class="ch-timeline-box">
          <h4>🕒 السجل الزمني للتحديثات</h4>
          ${renderChallengeTimelineHTML(item.timeline)}
        </div>
      </div>
    `;
  };

  if(typeof SHEET_API === "undefined" || SHEET_API.includes("PUT_YOUR")){
    chLoadLocal();
    const hit = CH_STATE.items.find(x => (x.refNo || "").toUpperCase() === refNo);
    if(hit) renderFound(hit);
    else out.innerHTML = '<div class="ch-empty">❌ لم يتم العثور على طلب بالرقم: ' + chEscape(refNo) + '</div>';
    return;
  }

  chJsonp("trackChallenge", { refNo }, (res) => {
    if(res && res.ok && res.item){
      renderFound(res.item);
    } else {
      chLoadLocal();
      const hit = CH_STATE.items.find(x => (x.refNo || "").toUpperCase() === refNo);
      if(hit) renderFound(hit);
      else out.innerHTML = '<div class="ch-empty">❌ ' + chEscape((res && res.error) || ("لم يتم العثور على طلب بالرقم: " + refNo)) + '</div>';
    }
  });
}

/* ============================================================
   مكونات عرض المراحل الـ 6 والسجل الزمني
   ============================================================ */
function renderChallengeStepperHTML(currentStage){
  const curIdx = chStageIndex(currentStage);
  return '<div class="ch-stepper">' + CH_STAGES.map((st, idx) => {
    const cls = idx < curIdx ? "done" : (idx === curIdx ? "current" : "pending");
    return `
      <div class="ch-step ${cls}" title="${chEscape(st.desc)}">
        <div class="ch-step-dot">${idx < curIdx ? "✓" : (idx + 1)}</div>
        <div class="ch-step-lbl">${chEscape(st.short)}</div>
      </div>
    `;
  }).join("") + '</div>';
}

function renderChallengeTimelineHTML(timeline){
  const list = Array.isArray(timeline) ? timeline : [];
  if(!list.length) return '<div class="ch-empty-sm">لا توجد تحديثات مسجلة بعد.</div>';
  return '<div class="ch-tl">' + list.slice().reverse().map(ev => `
    <div class="ch-tl-item">
      <div class="ch-tl-dot"></div>
      <div class="ch-tl-body">
        <div class="ch-tl-top">
          <strong>${chEscape(ev.stageAr || chStageInfo(ev.stage).label)}</strong>
          <span class="ch-tl-date">${chEscape(ev.date || "")}</span>
        </div>
        <div class="ch-tl-note">${chEscape(ev.note || "")}</div>
        <div class="ch-tl-actor">المسؤول: ${chEscape(ev.actor || "النظام")}</div>
      </div>
    </div>
  `).join("") + '</div>';
}

/* ============================================================
   لوحة متابعة إدارة العلاقات الحكومية (#page-challenges)
   ============================================================ */
function loadChallenges(force){
  if(CH_STATE.loading && !force) return;
  chLoadLocal();
  updateChallengesBadge();
  if(typeof SHEET_API === "undefined" || SHEET_API.includes("PUT_YOUR")){
    CH_STATE.loaded = true;
    renderChallengesAdmin();
    return;
  }
  CH_STATE.loading = true;
  chJsonp("listChallenges", {}, (res) => {
    CH_STATE.loading = false;
    CH_STATE.loaded = true;
    if(res && res.ok && Array.isArray(res.items)){
      CH_STATE.items = res.items;
      chSaveLocal();
    }
    updateChallengesBadge();
    const pg = document.getElementById("page-challenges");
    if(pg && pg.classList.contains("active")) renderChallengesAdmin();
  });
}

function updateChallengesBadge(){
  const badge = document.getElementById("chOpenBadge");
  if(!badge) return;
  const openCount = (CH_STATE.items || []).filter(x => x.stage !== "closed").length;
  if(openCount > 0){
    badge.textContent = openCount;
    badge.style.display = "inline-flex";
  } else {
    badge.style.display = "none";
  }
}

function chPopulateAdminFilters(){
  const compSel = document.getElementById("chFltCompany");
  const deptSel = document.getElementById("chFltDept");
  if(compSel){
    const prev = compSel.value;
    const comps = [...new Set((CH_STATE.items || []).map(x => x.company).filter(Boolean))];
    compSel.innerHTML = '<option value="">كل الشركات</option>' + comps.map(c => `<option value="${chEscape(c)}">${chEscape(c)}</option>`).join("");
    compSel.value = prev;
  }
  if(deptSel){
    const prev = deptSel.value;
    const depts = [...new Set((CH_STATE.items || []).map(x => x.department).filter(Boolean))];
    deptSel.innerHTML = '<option value="">كل الإدارات</option>' + depts.map(d => `<option value="${chEscape(d)}">${chEscape(d)}</option>`).join("");
    deptSel.value = prev;
  }
}

function chGetFilteredItems(){
  const q     = (document.getElementById("chSearch")?.value || "").trim().toLowerCase();
  const comp  = (document.getElementById("chFltCompany")?.value || "").trim();
  const dept  = (document.getElementById("chFltDept")?.value || "").trim();
  const prio  = (document.getElementById("chFltPriority")?.value || "").trim();
  const stage = (document.getElementById("chFltStage")?.value || "").trim();

  return (CH_STATE.items || []).filter(it => {
    if(comp && it.company !== comp) return false;
    if(dept && it.department !== dept) return false;
    if(prio && it.priority !== prio) return false;
    if(stage === "open" && it.stage === "closed") return false;
    if(stage === "overdue" && !chIsOverdue(it)) return false;
    if(stage && stage !== "open" && stage !== "overdue" && it.stage !== stage) return false;
    if(q){
      const hay = [it.refNo, it.name, it.company, it.department, it.govEntity, it.description, it.supportNeeded].join(" ").toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderChallengesAdmin(){
  if(!CH_STATE.loaded && !CH_STATE.loading){
    loadChallenges(false);
  }
  chPopulateAdminFilters();
  const all = CH_STATE.items || [];
  const total   = all.length;
  const open    = all.filter(x => x.stage !== "closed").length;
  const closed  = all.filter(x => x.stage === "closed").length;
  const urgent  = all.filter(x => x.stage !== "closed" && x.priority === "عاجل").length;
  const overdue = all.filter(chIsOverdue).length;

  const kpiEl = document.getElementById("chKpis");
  if(kpiEl){
    kpiEl.innerHTML = `
      <div class="kpi-card"><div class="ic">🏛️</div><div class="val">${total}</div><div class="lbl">إجمالي التحديات</div></div>
      <div class="kpi-card b-gold"><div class="ic">⏳</div><div class="val">${open}</div><div class="lbl">الطلبات المفتوحة</div></div>
      <div class="kpi-card b-blue"><div class="ic">✅</div><div class="val">${closed}</div><div class="lbl">الطلبات المغلقة</div></div>
      <div class="kpi-card b-red"><div class="ic">⚡</div><div class="val">${urgent}</div><div class="lbl">عاجلة مفتوحة (${overdue} متأخرة)</div></div>
    `;
  }

  const list = chGetFilteredItems();
  const wrap = document.getElementById("chTableWrap");
  if(!wrap) return;
  if(!list.length){
    wrap.innerHTML = '<div class="ch-empty">لا توجد تحديات مطابقة للفلتر الحالي.</div>';
    return;
  }

  wrap.innerHTML = `
    <table class="tbl">
      <thead>
        <tr>
          <th>رقم الطلب</th>
          <th>مقدم الطلب</th>
          <th>الشركة / الإدارة</th>
          <th>الجهة الحكومية</th>
          <th>الأولوية</th>
          <th>المرحلة الحالية</th>
          <th>مدة البقاء</th>
          <th>تاريخ الإنشاء</th>
          <th>إجراء</th>
        </tr>
      </thead>
      <tbody>
        ${list.map(it => {
          const days = chDaysSince(it.updatedAt || it.createdAt);
          const over = chIsOverdue(it);
          const durHtml = it.stage === "closed"
            ? '<span style="color:#16a34a;font-weight:700">مغلق</span>'
            : (over ? `<span class="ch-overdue-badge">⚠️ ${days} يوم (متأخر)</span>` : `<span>${days} يوم</span>`);
          return `
            <tr>
              <td><strong style="font-family:monospace;color:var(--primary)">${chEscape(it.refNo)}</strong></td>
              <td>${chEscape(it.name)}</td>
              <td><div>${chEscape(it.company || "—")}</div><div style="font-size:.78rem;color:var(--muted)">${chEscape(it.department)}</div></td>
              <td>${chEscape(it.govEntity || "—")}</td>
              <td>${chPriorityBadge(it.priority)}</td>
              <td>${chStageBadge(it.stage)}</td>
              <td>${durHtml}</td>
              <td style="font-size:.82rem;white-space:nowrap">${chEscape((it.createdAt || "").slice(0,10))}</td>
              <td><button class="btn btn-primary" style="padding:5px 11px;font-size:.8rem" onclick="openChallengeDetail('${chEscape(it.refNo)}')">عرض وتحديث</button></td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

function openChallengeDetail(refNo){
  const item = (CH_STATE.items || []).find(x => x.refNo === refNo);
  if(!item) return;
  CH_STATE.activeRef = refNo;

  const titleEl = document.getElementById("chDetailTitle");
  const bodyEl  = document.getElementById("chDetailBody");
  const ov      = document.getElementById("chDetailOverlay");
  if(!bodyEl || !ov) return;

  if(titleEl) titleEl.textContent = "تفاصيل التحدي — " + item.refNo;
  const days = chDaysSince(item.updatedAt || item.createdAt);
  const over = chIsOverdue(item);

  bodyEl.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px">
      ${chPriorityBadge(item.priority)}
      ${chStageBadge(item.stage)}
      ${over ? '<span class="ch-overdue-badge">⚠️ متأخر (' + days + ' يوم في المرحلة الحالية)</span>' : ''}
    </div>

    ${renderChallengeStepperHTML(item.stage)}

    <div class="ch-info-grid" style="margin-top:14px">
      <div class="ch-info-item"><label>مقدم الطلب</label><div>${chEscape(item.name)}</div></div>
      <div class="ch-info-item"><label>البريد الإلكتروني</label><div>${chEscape(item.email || "—")}</div></div>
      <div class="ch-info-item"><label>الشركة</label><div>${chEscape(item.company || "—")}</div></div>
      <div class="ch-info-item"><label>القسم / الإدارة</label><div>${chEscape(item.department)}</div></div>
      <div class="ch-info-item"><label>الجهة الحكومية المعنية</label><div>${chEscape(item.govEntity || "—")}</div></div>
      <div class="ch-info-item"><label>تاريخ الإنشاء</label><div>${chEscape(item.createdAt || "—")}</div></div>
      <div class="ch-info-item ch-info-full"><label>وصف التحدي</label><div style="white-space:pre-wrap">${chEscape(item.description)}</div></div>
      <div class="ch-info-item ch-info-full"><label>الدعم المطلوب</label><div style="white-space:pre-wrap">${chEscape(item.supportNeeded)}</div></div>
      ${item.businessImpact ? `<div class="ch-info-item ch-info-full"><label>تأثير التحدي على الأعمال</label><div style="white-space:pre-wrap">${chEscape(item.businessImpact)}</div></div>` : ""}
      ${item.actionsTaken ? `<div class="ch-info-item ch-info-full"><label>الإجراءات المتخذة وآخر مستجدات التواصل</label><div style="white-space:pre-wrap">${chEscape(item.actionsTaken)}</div></div>` : ""}
    </div>

    <div class="ch-admin-update-box">
      <h4>✏️ تحديث حالة الطلب وإضافة ملاحظة</h4>
      <div class="ch-form-grid">
        <div class="field">
          <label>المرحلة الجديدة</label>
          <select id="chUpdStage" onchange="toggleChStageExtras()">
            ${CH_STAGES.map(s => `<option value="${s.id}" ${s.id === item.stage ? "selected" : ""}>${s.icon} ${chEscape(s.label)}</option>`).join("")}
          </select>
        </div>
        <div class="field" id="chUpdEscEntityWrap" style="display:${item.stage === "escalated" ? "block" : "none"}">
          <label>الجهة المختصة المرفوع لها</label>
          <input id="chUpdEscEntity" value="${chEscape(item.escalatedEntity || item.govEntity || "")}" placeholder="اسم الجهة الحكومية">
        </div>
        <div class="field" id="chUpdEscDateWrap" style="display:${item.stage === "escalated" ? "block" : "none"}">
          <label>تاريخ الرفع للجهة</label>
          <input id="chUpdEscDate" type="date" value="${chEscape(item.escalatedDate || new Date().toISOString().slice(0,10))}">
        </div>
        <div class="field" id="chUpdCloseDateWrap" style="display:${item.stage === "closed" ? "block" : "none"}">
          <label>تاريخ الإغلاق</label>
          <input id="chUpdCloseDate" type="date" value="${chEscape(item.closedDate || new Date().toISOString().slice(0,10))}">
        </div>
      </div>
      <div class="field" id="chUpdFinalResultWrap" style="display:${item.stage === "closed" ? "block" : "none"}">
        <label>النتيجة النهائية</label>
        <textarea id="chUpdFinalResult" rows="2" placeholder="اكتب النتيجة النهائية لإغلاق التحدي...">${chEscape(item.finalResult || "")}</textarea>
      </div>
      <div class="field">
        <label>ملاحظات التحديث (تظهر في السجل الزمني وإشعار البريد)</label>
        <textarea id="chUpdNote" rows="2" placeholder="مثال: تمت مخاطبة الجهة الحكومية المعنية وجاري المتابعة..."></textarea>
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:.85rem;margin-bottom:12px;cursor:pointer">
        <input type="checkbox" id="chUpdNotify" checked>
        <span>إرسال إشعار بريد إلكتروني تلقائي لصاحب الطلب بالتحديث</span>
      </label>
      <button class="btn btn-primary" id="chSaveUpdBtn" onclick="saveChallengeUpdate()">💾 حفظ التحديث</button>
    </div>

    <div class="ch-timeline-box" style="margin-top:16px">
      <h4>🕒 السجل الزمني الكامل للطلب</h4>
      ${renderChallengeTimelineHTML(item.timeline)}
    </div>
  `;
  ov.classList.add("show");
}

function closeChallengeDetail(){
  const ov = document.getElementById("chDetailOverlay");
  if(ov) ov.classList.remove("show");
  CH_STATE.activeRef = null;
}

function toggleChStageExtras(){
  const st = document.getElementById("chUpdStage")?.value || "";
  const isEsc = st === "escalated";
  const isCls = st === "closed";
  const show = (id, on) => { const el = document.getElementById(id); if(el) el.style.display = on ? "block" : "none"; };
  show("chUpdEscEntityWrap", isEsc);
  show("chUpdEscDateWrap", isEsc);
  show("chUpdCloseDateWrap", isCls);
  show("chUpdFinalResultWrap", isCls);
}

function saveChallengeUpdate(){
  const refNo = CH_STATE.activeRef;
  if(!refNo) return;
  const stage = document.getElementById("chUpdStage")?.value || "in_progress";
  const note  = (document.getElementById("chUpdNote")?.value || "").trim();
  const escalatedEntity = (document.getElementById("chUpdEscEntity")?.value || "").trim();
  const escalatedDate   = (document.getElementById("chUpdEscDate")?.value || "").trim();
  const closedDate      = (document.getElementById("chUpdCloseDate")?.value || "").trim();
  const finalResult     = (document.getElementById("chUpdFinalResult")?.value || "").trim();
  const notifyEmail     = !!document.getElementById("chUpdNotify")?.checked;
  const reviewer        = (typeof STATE !== "undefined" && STATE.user) ? STATE.user : "إدارة العلاقات الحكومية";

  const btn = document.getElementById("chSaveUpdBtn");
  if(btn){ btn.disabled = true; btn.textContent = "جاري الحفظ..."; }

  const payload = { refNo, stage, note, escalatedEntity, escalatedDate, closedDate, finalResult, notifyEmail, reviewer };

  const applyLocal = (updatedItem) => {
    const idx = CH_STATE.items.findIndex(x => x.refNo === refNo);
    if(idx >= 0 && updatedItem) CH_STATE.items[idx] = updatedItem;
    chSaveLocal();
    updateChallengesBadge();
    renderChallengesAdmin();
    openChallengeDetail(refNo);
  };

  if(typeof SHEET_API === "undefined" || SHEET_API.includes("PUT_YOUR")){
    const item = CH_STATE.items.find(x => x.refNo === refNo);
    if(item){
      const nowStr = new Date().toISOString().slice(0,16).replace("T"," ");
      item.stage = stage;
      item.updatedAt = nowStr;
      if(escalatedEntity) item.escalatedEntity = escalatedEntity;
      if(escalatedDate) item.escalatedDate = escalatedDate;
      if(closedDate) item.closedDate = closedDate;
      if(finalResult) item.finalResult = finalResult;
      item.timeline = Array.isArray(item.timeline) ? item.timeline : [];
      item.timeline.push({ date:nowStr, stage, stageAr:chStageInfo(stage).label, actor:reviewer, note: note || ("تحديث المرحلة إلى: " + chStageInfo(stage).label) });
      applyLocal(item);
      toast("تم حفظ التحديث بنجاح", "ok");
    }
    return;
  }

  chPostJSON("updateChallengeStatus", payload, (res) => {
    if(btn){ btn.disabled = false; btn.textContent = "💾 حفظ التحديث"; }
    if(res && res.ok && res.item){
      applyLocal(res.item);
      toast(notifyEmail ? "تم حفظ التحديث وإرسال إشعار البريد لمقدم الطلب" : "تم حفظ التحديث بنجاح", "ok");
    } else {
      toast((res && res.error) ? res.error : "تعذّر حفظ التحديث", "err");
    }
  });
}

function copyChallengesPortalLink(){
  const url = location.origin + location.pathname + "#challenges";
  if(navigator.clipboard){
    navigator.clipboard.writeText(url).then(() => toast("تم نسخ رابط بوابة التحديات المباشر!", "ok"));
  } else {
    prompt("انسخ رابط بوابة التحديات:", url);
  }
}

function exportChallengesCSV(){
  const list = chGetFilteredItems();
  if(!list.length){ toast("لا توجد بيانات للتصدير", "err"); return; }
  const headers = [
    "رقم الطلب","مقدم الطلب","البريد الإلكتروني","الشركة","القسم / الإدارة",
    "وصف التحدي","الجهة الحكومية المعنية","الدعم المطلوب","تأثير التحدي على الأعمال",
    "الأولوية","الإجراءات المتخذة","المرحلة الحالية","مدة البقاء (أيام)","متأخر؟",
    "تاريخ الإنشاء","آخر تحديث","تاريخ الرفع للجهة","الجهة المرفوع لها","تاريخ الإغلاق","النتيجة النهائية"
  ];
  const esc = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const rows = list.map(it => [
    it.refNo, it.name, it.email, it.company, it.department,
    it.description, it.govEntity, it.supportNeeded, it.businessImpact,
    it.priority, it.actionsTaken, chStageInfo(it.stage).label,
    it.stage === "closed" ? 0 : chDaysSince(it.updatedAt || it.createdAt),
    chIsOverdue(it) ? "نعم" : "لا",
    it.createdAt, it.updatedAt, it.escalatedDate, it.escalatedEntity, it.closedDate, it.finalResult
  ].map(esc).join(","));

  const csv = "\uFEFF" + headers.map(esc).join(",") + "\n" + rows.join("\n");
  const blob = new Blob([csv], { type:"text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "تحديات_الجهات_الحكومية_" + new Date().toISOString().slice(0,10) + ".csv";
  a.click();
  toast("تم تصدير تقرير التحديات بنجاح", "ok");
}
