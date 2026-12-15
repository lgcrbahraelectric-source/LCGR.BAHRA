/* ============================================================
   طلباتي
   ============================================================ */
// ترتيب الطلبات: الجديد → القديم (حسب التاريخ ثم الرقم التسلسلي)
function fmtDate(d){
  if(!d) return "-";
  const s=String(d).trim();
  let m=s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if(m) return `${m[3]}/${m[2]}/${m[1]}`;
  let m2=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if(m2) return `${String(m2[1]).padStart(2,"0")}/${String(m2[2]).padStart(2,"0")}/${m2[3]}`;
  const dt=new Date(s);
  if(!isNaN(dt.getTime())){
    const dd=String(dt.getDate()).padStart(2,"0");
    const mm=String(dt.getMonth()+1).padStart(2,"0");
    return `${dd}/${mm}/${dt.getFullYear()}`;
  }
  return s.slice(0,10);
}
function sortNewestFirst(arr){
  return arr.slice().sort((a,b)=>{
    const da=new Date(a.date||0).getTime()||0;
    const db=new Date(b.date||0).getTime()||0;
    if(db!==da) return db-da;
    // عند تساوي التاريخ: نرتّب بالـ id (الأحدث id أكبر)
    return String(b.id).localeCompare(String(a.id));
  });
}

/* توحيد اسم الجهة: "برنامج الصادرات السعودية (Saudi Exports)" القديم = "هيئة تنمية الصادرات" */
function normEntity(v){ const t=String(v||"");
  if(/برنامج الصادرات|Saudi Exports/i.test(t)) return "هيئة تنمية الصادرات";
  if(/HRDF|صندوق تنمية الموارد/i.test(t)) return "صندوق تنمية الموارد البشرية";
  return v; }
function reqEntity(r){
  // أولاً: أي خدمة من خدمات الحوافز العشر هي خدمة "هيئة تنمية الصادرات" دائماً،
  // مهما كانت خانة الجهة (J) فارغة أو مكتوبة خطأ — هذا يمنع تصنيف الدعم القانوني
  // ونحوه ضمن "الدعم الاستثنائي".
  if(isExportService(r)) return "هيئة تنمية الصادرات";
  // نفحص نوع الدعم (F) واسم الجهة (J) معاً — لاكتشاف الجهة أينما كُتبت (للاستثنائي فقط)
  const st=(r.supportType||"").toString().trim();
  const en=(r.entityName||"").toString().trim();
  const both=st+" | "+en;   // نص مجمّع للبحث
  // HRDF له الأولوية: أي طلب جهته هدف/HRDF يُصنّف HRDF حتى لو نوعه استثنائي
  if(/hrdf|هدف|الموارد البشرية|صندوق تنمية|التوظيف/i.test(both)) return "صندوق تنمية الموارد البشرية";
  // الصادرات
  if(/تنمية الصادرات|Saudi Exports|برنامج الصادرات|صادرات/i.test(both)) return "هيئة تنمية الصادرات";
  if(/مدن|MODON/i.test(both)) return "هيئة المدن الصناعية (مدن)";
  if(/منشآت|منشات|المنشآت الصغيرة/i.test(both)) return "منشآت";
  if(/الصناعة|الثروة المعدنية|المسار الصناعي/i.test(both)) return "المسار الصناعي";
  if(/GOSI|التأمينات/i.test(both)) return "التأمينات (GOSI)";
  if(/الاسترداد المالي/i.test(both)) return "الاسترداد المالي";
  if(/التحول الرقمي/i.test(both)) return "منح التحول الرقمي";
  if(/عوائق التصدير/i.test(both)) return "دعم عوائق التصدير";
  // نص آخر: نعرض نوع الدعم كما هو من الإكسل
  if(st) return st;
  if(en) return en;
  return "دعم استثنائي آخر";
}
function fillMyReqFilters(rows){
  const svcSel=document.getElementById("myReqServiceFilter");
  const entSel=document.getElementById("myReqEntityFilter");
  if(svcSel && svcSel.options.length<=1){
    const svcs=[...new Set(rows.map(r=>r.serviceName).filter(Boolean))];
    svcs.forEach(s=>{ const o=document.createElement("option"); o.value=s; o.textContent=s; svcSel.appendChild(o); });
  }
  if(entSel && entSel.options.length<=1){
    const ents=[...new Set(rows.map(r=>reqEntity(r)).filter(e=>e&&e!=="غير محدد"))];
    ents.forEach(e=>{ const o=document.createElement("option"); o.value=e; o.textContent=e; entSel.appendChild(o); });
  }
}
function renderMyRequests(){
  const q=(document.getElementById("myReqSearch").value||"").toLowerCase();
  const stFilter=(document.getElementById("myReqFilter")||{}).value||"";
  const svcFilter=(document.getElementById("myReqServiceFilter")||{}).value||"";
  const entFilter=(document.getElementById("myReqEntityFilter")||{}).value||"";
  const sortBy=(document.getElementById("myReqSort")||{}).value||"newest";
  const mine=STATE.requests.filter(r=>r.applicant===STATE.user||STATE.role==="admin"||STATE.role==="reviewer");
  fillMyReqFilters(mine);

  let rows=mine.filter(r=>!q||JSON.stringify(r).toLowerCase().includes(q));
  if(stFilter)rows=rows.filter(r=>r.status===stFilter);
  if(svcFilter)rows=rows.filter(r=>r.serviceName===svcFilter);
  if(entFilter)rows=rows.filter(r=>reqEntity(r)===entFilter);

  // الترتيب
  if(sortBy==="newest") rows=sortNewestFirst(rows);
  else if(sortBy==="oldest") rows=sortNewestFirst(rows).reverse();
  else if(sortBy==="amount_high") rows.sort((a,b)=>(parseFloat(b.amount)||0)-(parseFloat(a.amount)||0));
  else if(sortBy==="amount_low") rows.sort((a,b)=>(parseFloat(a.amount)||0)-(parseFloat(b.amount)||0));

  const thead=document.querySelector("#myReqTable thead");
  const tbody=document.querySelector("#myReqTable tbody");
  thead.innerHTML=`<tr><th>رقم الطلب</th><th>الخدمة</th><th>الجهة الداعمة</th><th>الحالة</th><th>التاريخ</th><th>إجراء</th></tr>`;
  if(!rows.length){ tbody.innerHTML=`<tr><td colspan="6"><div class="empty"><div class="ei">📭</div><p>لا توجد طلبات مطابقة</p></div></td></tr>`; return; }
  tbody.innerHTML=rows.map(r=>{
    const st=STATUS_MAP[r.status]||STATUS_MAP.submitted;
    const canComplete=((r.status==="preliminary"||r.status==="returned")&&r.applicant===STATE.user);
    const completeBtn=canComplete?` <button class="act-btn approve" onclick="openCompleteModal(${jsArg(r.id)})">${r.status==="returned"?"↩️ استكمال النواقص":"📤 استكمال"}</button>`:"";
    const entity=reqEntity(r)||"—";
    return `<tr class="clickable-row" onclick="viewDetail(${jsArg(r.id)})">
      <td><b>${esc(r.refNo)}</b>${r.ministryRef?`<br><span style="font-size:.74rem;color:var(--primary)">🏛️ الصادرات: ${esc(r.ministryRef)}</span>`:""}</td>
      <td>${esc(r.serviceName)}</td>
      <td><span style="font-size:.85rem">${esc(entity)}</span></td>
      <td>${stBadge(r)}${(()=>{const dl=getClaimDeadlineInfo(r);return dl?`<br><span class="deadline-pill ${dl.status}">${esc(dl.label)}</span>`:"";})()}</td>
      <td>${esc(fmtDate(r.date))}</td>
      <td onclick="event.stopPropagation()"><button class="act-btn" onclick="viewDetail(${jsArg(r.id)})">عرض</button>${completeBtn} <button class="act-btn" onclick="printRequestReport(${jsArg(r.id)})">📄 تقرير</button></td>
    </tr>`;
  }).join("");
}

/* ============================================================
   لوحة الأدمن
   ============================================================ */
function renderAdminKpis(){
  const all=STATE.requests;
  const pending=all.filter(r=>r.status==="submitted"||r.status==="preliminary"||r.status==="review"||r.status==="returned").length;
  const approved=all.filter(r=>r.status==="disbursed").length;
  const rejected=all.filter(r=>r.status==="rejected").length;
  const manual=all.filter(r=>r.status==="manual").length;
  const total=all.reduce((s,r)=>s+reqVal(r),0);
  document.getElementById("adminKpis").innerHTML=`
    ${kpiHTML("📋","إجمالي الطلبات",all.length,"b-green")}
    ${kpiHTML("⏳","قيد المعالجة",pending,"b-gold")}
    ${kpiHTML("✅","تم صرفها",approved,"b-blue")}
    ${kpiHTML("💰","إجمالي المصروف",fmtMoney(total),"b-red")}`;
  updatePendingBadge();
}
/* عدّاد الطلبات التي تحتاج إجراء (معلّقة) على عنصر مركز التحكم */
function updatePendingBadge(){
  try{
    const b=document.getElementById("pendingBadge"); if(!b)return;
    const n=(STATE.requests||[]).filter(r=>r.status==="submitted"||r.status==="preliminary"||r.status==="review"||r.status==="returned").length;
    if(n>0){ b.textContent=n; b.style.display="inline-flex"; } else { b.style.display="none"; }
  }catch(e){}
}
function fillAdminFilters(){
  // تعبئة قوائم الخدمات والشركات (مرة واحدة)
  const svcSel=document.getElementById("adminServiceFilter");
  const compSel=document.getElementById("adminCompanyFilter");
  if(svcSel && svcSel.options.length<=1){
    SERVICES.forEach(s=>{ const o=document.createElement("option"); o.value=s.name; o.textContent=s.name; svcSel.appendChild(o); });
  }
  if(compSel && compSel.options.length<=1){
    const comps=[...new Set(STATE.requests.map(r=>(r.fields&&r.fields.company)||r.company).filter(Boolean))];
    comps.forEach(c=>{ const o=document.createElement("option"); o.value=c; o.textContent=c; compSel.appendChild(o); });
  }
  const entSel=document.getElementById("adminEntityFilter");
  if(entSel && entSel.options.length<=1){
    const ents=[...new Set(STATE.requests.map(r=>reqEntity(r)).filter(e=>e&&e!=="غير محدد"))];
    ents.forEach(e=>{ const o=document.createElement("option"); o.value=e; o.textContent=e; entSel.appendChild(o); });
  }
}
function renderAdminTable(){
  fillAdminFilters();
  const q=(document.getElementById("adminSearch").value||"").toLowerCase();
  const filter=document.getElementById("adminFilter").value;
  const svcFilter=(document.getElementById("adminServiceFilter")||{}).value||"";
  const compFilter=(document.getElementById("adminCompanyFilter")||{}).value||"";
  const sortBy=(document.getElementById("adminSort")||{}).value||"newest";

  let rows=STATE.requests.slice();
  if(filter)rows=rows.filter(r=>r.status===filter);
  if(svcFilter)rows=rows.filter(r=>r.serviceName===svcFilter);
  if(compFilter)rows=rows.filter(r=>((r.fields&&r.fields.company)||r.company)===compFilter);
  const entFilterA=(document.getElementById("adminEntityFilter")||{}).value||"";
  if(entFilterA)rows=rows.filter(r=>reqEntity(r)===entFilterA);
  if(q)rows=rows.filter(r=>JSON.stringify(r).toLowerCase().includes(q));

  // الترتيب
  if(sortBy==="newest") rows=sortNewestFirst(rows);
  else if(sortBy==="oldest") rows=sortNewestFirst(rows).reverse();
  else if(sortBy==="amount_high") rows.sort((a,b)=>(parseFloat(b.amount)||0)-(parseFloat(a.amount)||0));
  else if(sortBy==="amount_low") rows.sort((a,b)=>(parseFloat(a.amount)||0)-(parseFloat(b.amount)||0));

  // عدّاد النتائج
  const cnt=document.getElementById("adminResultCount");
  if(cnt) cnt.textContent=`عرض ${rows.length} من ${STATE.requests.length} طلب`;

  const thead=document.querySelector("#adminTable thead");
  const tbody=document.querySelector("#adminTable tbody");
  thead.innerHTML=`<tr><th>رقم الطلب</th><th>الشركة / المنشئ</th><th>الخدمة / الجهة الداعمة</th><th>المبلغ</th><th>الحالة / المراجع</th><th>الإجراءات</th></tr>`;
  if(!rows.length){ tbody.innerHTML=`<tr><td colspan="6"><div class="empty"><div class="ei">📭</div><p>لا توجد طلبات مطابقة</p></div></td></tr>`; return; }
  tbody.innerHTML=rows.map(r=>{
    const st=STATUS_MAP[r.status]||STATUS_MAP.submitted;
    const nextStage=getNextStage(r.status);
    let actionBtns="";   // الضغط على الصف يفتح التفاصيل
    if(nextStage){
      actionBtns+=`<button class="act-btn approve" onclick="advanceStatus(${jsArg(r.id)})" title="${STATUS_MAP[nextStage].label}">▶ ${nextStageShort(nextStage)}</button>`;
    }
    if(r.status!=="disbursed"&&!isClosed(r)){
      actionBtns+=`<button class="act-btn manual" title="تحويل للمعالجة اليدوية" onclick="rejectRequest(${jsArg(r.id)})">✋ يدوي</button>`;
    }
    if(!isClosed(r)){
      actionBtns+=`<button class="act-btn" title="تعديل المبالغ" onclick="openAmountsModal(${jsArg(r.id)})">💵</button>`;
    }
    actionBtns+=`<button class="act-btn" onclick="printRequestReport(${jsArg(r.id)})">📄</button>`;
    const entity2=reqEntity(r)||"—";
    const company2=(r.fields&&r.fields.company)||r.company||"—";
    return `<tr class="clickable-row" onclick="viewDetail(${jsArg(r.id)})">
      <td><b>${esc(r.refNo)}</b>${r.ministryRef?`<br><span style="font-size:.74rem;color:var(--primary)">🏛️ الصادرات: ${esc(r.ministryRef)}</span>`:""}</td>
      <td class="cell-2"><b>${esc(company2)}</b><small>${esc(r.applicant)}</small></td>
      <td class="cell-2 cell-svc"><span>${esc(r.serviceName)}</span><small>${esc(entity2)}</small></td>
      <td style="white-space:nowrap">${fmtMoney(r.amount)}</td>
      <td class="cell-2">${stBadge(r)}${r.reviewer?`<small>👤 ${esc(r.reviewer)}</small>`:""}</td>
      <td onclick="event.stopPropagation()">${actionBtns}</td>
    </tr>`;
  }).join("");
}
/* ===== منطق المراحل ===== */
function getNextStage(status){
  const i=STATUS_FLOW.indexOf(status);
  if(i===-1||i>=STATUS_FLOW.length-1)return null;
  return STATUS_FLOW[i+1];
}
function nextStageShort(stage){
  const m={preliminary:"قبول مبدئي",review:"تحت الدراسة",disbursed:"صرف الحافز"};
  return m[stage]||"التالي";
}
function advanceStatus(id){
  const r=findReq(id); if(!r)return;
  const next=getNextStage(r.status); if(!next)return;
  // عند الانتقال من "تم الإرسال" إلى "قبول مبدئي" = الرفع للوزارة → اطلب رقم الوزارة
  if(r.status==="submitted" && next==="preliminary"){
    showMinistryModal(id);
    return;
  }
  r.status=next;
  if(!r.fields) r.fields={};
  if(!r.fields.stageDates) r.fields.stageDates={};
  r.fields.stageDates[next]=new Date().toISOString().slice(0,10);
  r.reviewer=STATE.user;   // تسجيل المراجع محلياً ليظهر فوراً
  saveRequests(); updateSheetStatus(r);
  renderAdminTable(); renderAdminKpis();
  toast("✓ تم نقل الطلب إلى: "+STATUS_MAP[next].label,"ok");
  // 🎉 احتفال عند صرف الطلب
  if(next==="disbursed"){ celebrate(); }
}

/* ══════════ 🎉 احتفال كونفيتي عند القبول/الصرف ══════════ */
function celebrate(text){
  const colors=["#5b50a7","#8c84cc","#c77dd8","#14936a","#f0b429","#fff"];
  const count=90;
  const container=document.createElement("div");
  container.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:99999;overflow:hidden";
  document.body.appendChild(container);
  for(let i=0;i<count;i++){
    const c=document.createElement("div");
    const size=Math.random()*10+6;
    const left=Math.random()*100;
    const color=colors[Math.floor(Math.random()*colors.length)];
    const duration=Math.random()*2+2.5;
    const delay=Math.random()*0.5;
    const rotate=Math.random()*360;
    c.style.cssText=`position:absolute;top:-20px;left:${left}%;width:${size}px;height:${size*0.6}px;background:${color};border-radius:2px;transform:rotate(${rotate}deg);animation:confettiFall ${duration}s ${delay}s ease-in forwards`;
    container.appendChild(c);
  }
  // رسالة تهنئة
  const msg=document.createElement("div");
  msg.style.cssText="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(0);z-index:100000;background:var(--card-solid);border:2px solid var(--green);border-radius:20px;padding:28px 44px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.25);animation:celebPop .5s .1s cubic-bezier(.34,1.56,.64,1) forwards";
  msg.innerHTML=`<div style="font-size:3rem;margin-bottom:8px">🎉</div><div style="font-size:1.3rem;font-weight:800;color:var(--green)">${esc(text||"تم صرف الحافز بنجاح!")}</div>`;
  document.body.appendChild(msg);
  setTimeout(()=>{ container.remove(); msg.remove(); },4000);
}
/* ===== مودال رقم الوزارة (المدقق يرفع للوزارة) ===== */
let _ministryId=null;
function showMinistryModal(id){
  _ministryId=id;
  const r=findReq(id);
  document.getElementById("ministryRefInput").value=(r&&r.ministryRef)||"";
  document.getElementById("ministryReqRef").textContent=(r&&r.refNo)||"";
  document.getElementById("ministryOverlay").classList.add("show");
  setTimeout(()=>document.getElementById("ministryRefInput").focus(),100);
}
function closeMinistryModal(){
  document.getElementById("ministryOverlay").classList.remove("show");
  _ministryId=null;
}
function confirmMinistry(){
  if(!_ministryId)return;
  const r=findReq(_ministryId); if(!r)return;
  const mref=document.getElementById("ministryRefInput").value.trim();
  if(!mref){ toast("الرجاء إدخال رقم الطلب في الصادرات","err"); return; }
  r.ministryRef=mref;
  // لو الطلب لا يزال في مرحلة "تم الإرسال" → ننقله لقبول مبدئي (أول رفع للوزارة)
  let msg="✓ تم تحديث رقم الطلب في الصادرات: "+mref;
  if(r.status==="submitted"){
    r.status="preliminary";
    msg="✓ تم رفع الطلب للصادرات برقم: "+mref;
  }
  saveRequests(); updateSheetStatus(r);
  closeMinistryModal();
  renderAdminTable(); renderAdminKpis();
  toast(msg,"ok");
}
/* ===== تعديل المبالغ فقط (بدون المساس بباقي بيانات الطلب) ===== */
let _amtId=null;
function openAmountsModal(id){
  const r=findReq(id); if(!r){ toast("الطلب غير موجود","err"); return; }
  _amtId=id;
  document.getElementById("amtReqRef").textContent=r.refNo||"—";
  document.getElementById("amtReqSvc").textContent=r.serviceName||"";
  document.getElementById("amtPrice").value=(parseFloat(r.priceOffer)||parseFloat(r.amount)||"")||"";
  document.getElementById("amtClaim").value=(parseFloat(r.claimAmount)||"")||"";
  document.getElementById("amtDisb").value=(parseFloat(r.disbursed)||"")||"";
  const cur=document.getElementById("amtCurrency");
  const want=(r.currency||"ريال سعودي").toString();
  cur.value=[...cur.options].some(o=>o.value===want)?want:"ريال سعودي";
  updateAmtPreview();
  document.getElementById("amountsOverlay").classList.add("show");
}
function closeAmountsModal(){ document.getElementById("amountsOverlay").classList.remove("show"); _amtId=null; }
/* معاينة الدعم المتوقع والفرق أثناء التعديل */
function updateAmtPreview(){
  const box=document.getElementById("amtPreview"); if(!box||!_amtId) return;
  const r=findReq(_amtId); if(!r){ box.style.display="none"; return; }
  const c=calcIncentiveFor(r, document.getElementById("amtPrice").value);
  if(!c){ box.style.display="none"; return; }
  const paid=parseFloat(document.getElementById("amtDisb").value)||0;
  const diff=paid-c.amount;
  box.style.display="";
  box.innerHTML=`<b style="color:var(--primary)">الدعم المتوقع (${c.pct}%):</b> ${fmtNum(c.amount)} ر.س`
    + (c.capped?` <span style="color:var(--text-soft);font-size:.8rem">(بلغ الحد الأقصى ${fmtNum(c.cap)})</span>`:"")
    + (paid>0?`<br><b style="color:var(--primary)">الفرق عن المتوقع:</b> <span style="color:${diff>=0?'var(--green)':'#b45309'};font-weight:800">${diff>=0?'+':''}${fmtNum(diff)} ر.س</span>`:"");
}
function saveAmounts(){
  if(!_amtId) return;
  const r=findReq(_amtId); if(!r) return;
  const price=document.getElementById("amtPrice").value.trim();
  const claim=document.getElementById("amtClaim").value.trim();
  const disb =document.getElementById("amtDisb").value.trim();
  const cur  =document.getElementById("amtCurrency").value;
  // نكتب فقط ما أُدخل (الفارغ = صفر صريح مسموح عبر "0")
  if(price!==""){ r.priceOffer=price; r.amount=price; }
  if(claim!=="") r.claimAmount=claim; else r.claimAmount=r.claimAmount||"0";
  if(disb!=="")  r.disbursed=disb;    else r.disbursed=r.disbursed||"0";
  r.currency=cur;
  if(!r.fields) r.fields={};
  r.fields.currency=cur;
  if(price!=="") r.fields.price_offer=price;
  if(claim!=="") r.fields.claim_amount=claim;
  if(disb!=="")  r.fields.disbursed_amount=disb;
  r.reviewer=STATE.user;
  saveRequests(); editInSheet(r);
  closeAmountsModal();
  toast("✓ تم تحديث المبالغ","ok");
  if(typeof renderAdminTable==="function") try{ renderAdminTable(); renderAdminKpis(); }catch(e){}
  if(typeof renderMyRequests==="function") try{ renderMyRequests(); }catch(e){}
}

function addRequestNote(id){
  const r=findReq(id); if(!r)return;
  const ta=document.getElementById("newReqNote");
  const text=(ta&&ta.value||"").trim();
  if(!text){ toast("اكتب الملاحظة أولاً","err"); return; }
  if(!r.fields) r.fields={};
  if(!Array.isArray(r.fields.notes)) r.fields.notes=[];
  const now=new Date();
  const date=now.toLocaleDateString("en-GB")+" "+now.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
  r.fields.notes.push({ by:STATE.user||"مستخدم", date:date, text:text });
  saveRequests(); editInSheet(r);
  toast("✓ تمت إضافة الملاحظة","ok");
  viewDetail(id); // إعادة عرض التفاصيل محدّثة
}
function rejectRequest(id){
  const r=findReq(id); if(!r)return;
  if(r.status==="disbursed"){ toast("لا يمكن تحويل طلب تم صرفه","err"); return; }
  showRejectModal(id);
}
let _rejectId=null;
function showRejectModal(id){
  _rejectId=id;
  document.getElementById("rejectReason").value="";
  document.getElementById("rejectOverlay").classList.add("show");
}
function closeRejectModal(){
  document.getElementById("rejectOverlay").classList.remove("show");
  _rejectId=null;
}
function confirmReject(){
  if(!_rejectId)return;
  const r=findReq(_rejectId); if(!r)return;
  r.status="manual";
  r.reviewer=STATE.user;
  r.note=document.getElementById("rejectReason").value.trim();
  saveRequests(); updateSheetStatus(r);
  closeRejectModal();
  renderAdminTable(); renderAdminKpis();
  toast("تم تحويل الطلب للمعالجة اليدوية","ok");
}
function setStatus(id,status){
  const r=findReq(id); if(!r)return;
  const wasDisbursed=r.status==="disbursed";
  r.status=status;
  r.reviewer=STATE.user;
  saveRequests(); updateSheetStatus(r);
  renderAdminTable(); renderAdminKpis();
  if(status==="disbursed" && !wasDisbursed){ celebrate(); }
}

/* ===== إعادة الطلب لاستكمال النواقص (المدقق) ===== */
let _returnId=null;
function returnForCompletion(id){
  const r=findReq(id); if(!r)return;
  if(r.status!=="review"){ toast("الإعادة متاحة فقط في مرحلة الدراسة","err"); return; }
  _returnId=id;
  document.getElementById("returnReason").value="";
  document.getElementById("returnOverlay").classList.add("show");
  setTimeout(()=>document.getElementById("returnReason").focus(),100);
}
function closeReturnModal(){
  document.getElementById("returnOverlay").classList.remove("show");
  _returnId=null;
}
function confirmReturn(){
  if(!_returnId)return;
  const r=findReq(_returnId); if(!r)return;
  const reason=document.getElementById("returnReason").value.trim();
  if(!reason){ toast("الرجاء كتابة النواقص المطلوبة","err"); return; }
  r.status="returned";
  r.note=reason;              // النواقص المطلوبة (تظهر للمستخدم)
  r.completion=null;          // يلغي الاستكمال السابق ليعيد رفعه
  saveRequests(); updateSheetStatus(r);
  closeReturnModal();
  renderAdminTable(); renderAdminKpis();
  toast("↩️ تم إرجاع الطلب لاستكمال النواقص","ok");
}

/* ===== استكمال الطلب (User Step 2) ===== */
let _completeId=null;
// المستندات المطلوبة في الاستكمال (كلها إجبارية)
// النموذج مضمّن كـ base64 (يشتغل بدون رفع منفصل)


const COMPLETION_DOCS=[
  {k:"invoice",   l:"الفاتورة الأصلية الرسمية للرسوم المدفوعة"},
  {k:"iban",      l:"نموذج الآيبان البنكي للحساب المحوّل منه (مصدّق من البنك)"},
  {k:"transfer",  l:"إثبات التحويل"},
  {k:"afterReport",l:"تقرير ما بعد الاستفادة من الخدمة",
    // نموذج جاهز للتحميل (حالياً للمعارض الدولية فقط)
    template:{exhibition:"exhibition_report_template.docx",legal:"legal_report_template.docx",marketing:"marketing_report_template.docx",product_reg:"product_report_template.docx"}},
  {k:"proofService",l:"إثبات القيام بالخدمة"}
];
let _completeFiles={};  // {docKey:{name,type,data}}
let _completeServiceId=null;  // خدمة الطلب الحالي (لاختيار النموذج المناسب)

// تنزيل النموذج المضمّن (base64) كملف Word
function downloadEmbeddedTemplate(){
  try{
    // اختيار النموذج حسب خدمة الطلب الحالي
    const templateMap={
      exhibition:{b64:EXHIBITION_TEMPLATE_B64, name:"نموذج تقرير المعارض الدولية.docx"},
      legal:{b64:LEGAL_TEMPLATE_B64, name:"نموذج تقرير حافز الدعم القانوني.docx"},
      marketing:{b64:MARKETING_TEMPLATE_B64, name:"نموذج تقرير حافز التسويق والإعلان.docx"},
      product_reg:{b64:PRODUCT_TEMPLATE_B64, name:"نموذج تقرير حافز شهادات المنتجات.docx"}
    };
    const svc=_completeServiceId||"exhibition";
    const tpl=templateMap[svc]||templateMap["exhibition"];
    const bytes=atob(tpl.b64);
    const arr=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++) arr[i]=bytes.charCodeAt(i);
    const blob=new Blob([arr],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url; a.download=tpl.name;
    document.body.appendChild(a); a.click();
    setTimeout(()=>{ document.body.removeChild(a); URL.revokeObjectURL(url); },100);
    toast("✓ جاري تحميل النموذج","ok");
  }catch(e){ toast("تعذّر تحميل النموذج","err"); console.error(e); }
}

function buildCompletionDocs(){
  const wrap=document.getElementById("completeDocsWrap");
  wrap.innerHTML=COMPLETION_DOCS.map(d=>{
    // زر تحميل النموذج إن وُجد للخدمة الحالية
    let tplBtn="";
    if(d.template && _completeServiceId && d.template[_completeServiceId]){
      const file=d.template[_completeServiceId];
      tplBtn=`<button type="button" onclick="downloadEmbeddedTemplate()" style="display:inline-flex;align-items:center;gap:6px;background:var(--primary);color:#fff;padding:6px 14px;border-radius:8px;border:none;cursor:pointer;font-family:inherit;font-size:.82rem;font-weight:600;margin-bottom:8px">📥 تحميل النموذج الجاهز</button>`;
    }
    return `
    <div class="field" style="margin-bottom:14px">
      <label>${d.l} <span class="req">*</span></label>
      ${tplBtn}
      <div class="file-drop" onclick="document.getElementById('cdoc_${d.k}').click()" style="padding:16px">
        <div class="fi">📎</div>
        <div class="ft">اضغط لرفع ملف (PDF, DOCX, PNG, JPG)</div>
        <div class="fn" id="cdocName_${d.k}" style="color:var(--primary);font-weight:600;margin-top:6px"></div>
      </div>
      <input type="file" id="cdoc_${d.k}" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.heic,.gif,.bmp,.tiff" style="display:none" onchange="onCompleteDocFile('${d.k}')">
    </div>`;
  }).join("");
}

function openCompleteModal(id){
  const r=findReq(id); if(!r)return;
  if(r.status!=="preliminary"&&r.status!=="returned"){ toast("الطلب ليس في مرحلة الاستكمال","err"); return; }
  _completeId=id; _completeFiles={};
  _completeServiceId=r.serviceId||null;
  buildCompletionDocs();
  document.getElementById("completeComment").value="";
  document.getElementById("completeSub").textContent=r.serviceName+" — "+r.refNo;
  const noteBox=document.getElementById("completeNote");
  if(r.note){
    document.getElementById("completeReviewerNote").textContent=r.note;
    noteBox.style.display="block";
  } else { noteBox.style.display="none"; }
  document.getElementById("completeOverlay").classList.add("show");
}
function closeCompleteModal(){
  document.getElementById("completeOverlay").classList.remove("show");
  _completeId=null; _completeFiles={};
}
function onCompleteDocFile(docKey){
  const inp=document.getElementById("cdoc_"+docKey);
  if(inp.files&&inp.files[0]){
    const f=inp.files[0];
    if(fileTooBig(f)){ inp.value=""; return; }
    document.getElementById("cdocName_"+docKey).textContent="✓ "+f.name+" ("+(f.size/1024).toFixed(0)+" KB)";
    const r=new FileReader();
    r.onload=()=>{ _completeFiles[docKey]={name:f.name,type:f.type,data:r.result.split(",")[1]}; };
    r.readAsDataURL(f);
  }
}
function submitCompletion(){
  if(!_completeId)return;
  if(STATE._submitting){ toast("⏳ جاري رفع الاستكمال السابق...","err"); return; }
  const r=findReq(_completeId); if(!r)return;
  const comment=document.getElementById("completeComment").value.trim();
  // التحقق: كل المستندات الخمسة إجبارية
  const missing=COMPLETION_DOCS.filter(d=>!_completeFiles[d.k]);
  if(missing.length){
    toast("الرجاء رفع كل المستندات المطلوبة ("+missing.length+" ناقصة)","err");
    // تمييز الناقص
    missing.forEach(d=>{
      const drop=document.getElementById("cdoc_"+d.k).previousElementSibling;
      if(drop) drop.style.borderColor="var(--red)";
    });
    return;
  }
  // رفع المستندات على Drive ثم حفظ الاستكمال
  const docsList=COMPLETION_DOCS.map(d=>({key:d.k,label:d.l,file:_completeFiles[d.k]}));
  closeCompleteModal();
  toast("⏳ جاري رفع المستندات...","ok");
  STATE._submitting=true;
  uploadCompletionDocs(docsList, r.refNo, (links)=>{
    STATE._submitting=false;
    r.completion={
      comment:comment,
      docs:links,                              // [{label,name,url}]
      fileName:links.map(l=>l.name).join("، "),
      date:new Date().toISOString().slice(0,10),
      by:STATE.user
    };
    r.status="review";  // ينتقل تلقائياً لتحت الدراسة
    saveRequests(); updateSheetStatus(r);
    toast("✓ تم إرسال الاستكمال بنجاح","ok");
    renderMyRequests();
  });
}
// رفع مستندات الاستكمال تباعاً على Drive
function uploadCompletionDocs(docsList, refNo, done){
  const links=[]; let i=0;
  function next(){
    if(i>=docsList.length){ done(links); return; }
    const d=docsList[i];
    if(SHEET_API.includes("PUT_YOUR")){
      links.push({label:d.label,name:d.file.name,url:""}); i++; next(); return;
    }
    // نستخدم نفس طريقة form+iframe لتجاوز CORS
    uploadOneFile({name:d.label+" - "+d.file.name,type:d.file.type,data:d.file.data}, refNo, (res)=>{
      if(res&&res.ok){ links.push({label:d.label,name:d.file.name,url:res.url||""}); }
      else { console.error("فشل رفع "+d.label,res); links.push({label:d.label,name:d.file.name,url:""}); }
      i++; next();
    });
  }
  next();
}

/* ============================================================
   تفاصيل الطلب (مودال)
   ============================================================ */
// فاتح المرفقات: يفتح الرابط المُصلح، ولو فشل يجرّب صيغة بديلة
function openAttachment(ev, encUrl){
  ev.preventDefault();
  const orig=decodeURIComponent(encUrl);
  const primary=fixFileUrl(orig);
  // نفتح نافذة ونضع فيها صفحة تجرّب الصيغ حتى تنجح
  const alts=[
    primary,
    orig,
    orig.replace(/\/(image|raw|video)\/upload\/v\d+\//,"/$1/upload/"),
    orig.replace("/image/upload/","/raw/upload/fl_attachment/"),
    orig.replace(/\.(png|jpe?g|gif|webp|bmp|tiff?)($|\?)/i,"$2")
  ].filter((v,i,a)=>v&&a.indexOf(v)===i);
  const w=window.open("","_blank");
  if(!w){ location.href=primary; return false; }
  // صفحة وسيطة: تجرّب كل رابط كصورة/تحميل حتى ينجح
  const list=JSON.stringify(alts);
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>فتح المرفق...</title>
  <style>body{font-family:sans-serif;text-align:center;padding:40px;color:#333}</style></head>
  <body><p>⏳ جاري فتح المرفق...</p><script>
  const urls=${list}; let i=0;
  function tryUrl(){
    if(i>=urls.length){ document.body.innerHTML='<p>تعذّر فتح المرفق. الرابط قد يكون تالفاً.</p>'; return; }
    const u=urls[i++];
    const img=new Image();
    img.onload=()=>{ location.replace(u); };
    img.onerror=()=>{
      // لو مو صورة، نجرّب فتحه كملف مباشرة عبر fetch
      fetch(u,{method:'GET'}).then(r=>{ if(r.ok){ location.replace(u); } else { tryUrl(); } }).catch(()=>tryUrl());
    };
    img.src=u;
  }
  tryUrl();
  <\/script></body></html>`);
  w.document.close();
  return false;
}

function fixFileUrl(u){
  if(!u) return u;
  let url=String(u);
  // إصلاح الامتداد المكرّر (.pdf.pdf → .pdf ...)
  url=url.replace(/\.(pdf|png|jpe?g|gif|webp|bmp|tiff?|docx?|xlsx?)\.\1($|\?)/i,".$1$2");
  // أي مستند (PDF/Word/Excel) على raw: نضمن fl_attachment
  if(/\.(pdf|docx?|xlsx?)($|\?)/i.test(url) && url.indexOf("/raw/upload/")>-1 && url.indexOf("fl_attachment")===-1){
    url=url.replace("/raw/upload/","/raw/upload/fl_attachment/");
  }
  return url;
}
function viewDetail(id){
  const r=findReq(id); if(!r)return;
  const s=SERVICES.find(x=>x.id===r.serviceId);
  document.getElementById("detailTitle").textContent=r.serviceName;
  document.getElementById("detailSub").textContent="رقم الطلب: "+r.refNo;
  let html=`<div style="display:grid;gap:14px">`;
  // نوع الخدمة
  html+=`<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px">
    <span style="color:var(--text-soft)">نوع الخدمة</span><b style="color:var(--primary)">${esc(r.serviceName||"-")}</b></div>`;
  // رقم الطلب في الصادرات (إن وُجد)
  if(r.ministryRef){
    html+=`<div style="background:linear-gradient(135deg,var(--primary-light),transparent);padding:12px 14px;border-radius:12px;border-right:4px solid var(--primary);display:flex;justify-content:space-between;align-items:center">
      <span style="color:var(--text-soft)">رقم الطلب في الصادرات</span><b style="color:var(--primary);font-size:1.05rem">${esc(r.ministryRef)}</b></div>`;
  }
  if(s){
    for(const f of s.fields){
      if(f.t==="file")continue;
      let v=(r.fields||{})[f.k]||"-";
      if(f.k==="supporting_entity") v=normEntity(v);
      if(f.t==="date" && v && v!=="-") v=fmtDate(v);
      html+=`<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px">
        <span style="color:var(--text-soft)">${f.l}</span><b>${esc(v||"-")}</b></div>`;
      if(f.k==="activities" && r.fields && r.fields.activity_amounts && Object.keys(r.fields.activity_amounts).length){
        const aa=r.fields.activity_amounts;
        html+=`<div style="background:var(--bg2);padding:10px 12px;border-radius:10px;border-right:3px solid var(--primary);font-size:.84rem"><div style="font-weight:700;margin-bottom:6px;color:var(--primary)">تفصيل مبالغ الأنشطة:</div>`+
          Object.keys(aa).map(ak=>`<div style="display:flex;justify-content:space-between;padding:3px 0"><span>${esc(ak)}</span><b>${fmtNum(aa[ak])}</b></div>`).join("")+`</div>`;
      }
    }
  }
  // روابط المرفقات (Google Drive)
  const fileLinks=(r.fileLinks&&r.fileLinks.length)?r.fileLinks:((r.fields&&r.fields._fileLinks)||[]);
  if(fileLinks&&fileLinks.length){
    html+=`<div style="border-bottom:1px solid var(--border);padding-bottom:8px">
      <div style="color:var(--text-soft);margin-bottom:6px">المرفقات</div>
      ${fileLinks.map(f=>f.url?`<a href="${safeUrl(fixFileUrl(f.url))}" onclick="return openAttachment(event,'${encodeURIComponent(f.url)}')" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;background:var(--primary-light);color:var(--primary);padding:6px 12px;border-radius:8px;text-decoration:none;margin:3px;font-size:.88rem">📎 ${esc(f.name)} ↗</a>`:`<span style="display:inline-flex;align-items:center;gap:6px;background:var(--bg2);color:var(--text-soft);padding:6px 12px;border-radius:8px;margin:3px;font-size:.88rem">📎 ${esc(f.name)} (لم يُرفع بعد)</span>`).join("")}
    </div>`;
  } else if(r.fileName){
    html+=`<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px"><span style="color:var(--text-soft)">المرفقات</span><b>📎 ${esc(r.fileName)}</b></div>`;
  }
  if(r.currency) html+=`<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px"><span style="color:var(--text-soft)">العملة</span><b>${esc(r.currency)}</b></div>`;
  // رمز العملة المختصر من عملة الطلب (يدعم SAR/USD/EUR/AED/EGP/GBP)
  const curLabel=(()=>{
    const c=(r.currency||"ريال سعودي").toString();
    const m=c.match(/\(([A-Z]{3})\)/);          // لو فيه رمز بين قوسين مثل (AED)
    if(m) return m[1];
    if(/دولار/.test(c)) return "USD";
    if(/يورو/.test(c)) return "EUR";
    if(/درهم/.test(c)) return "AED";
    if(/مصري/.test(c)) return "EGP";
    if(/إسترليني|استرليني/.test(c)) return "GBP";
    if(/ريال/.test(c)) return "ر.س";
    return c;   // عملة أخرى: نعرض نصها كما هو
  })();
  const money=n=>(parseFloat(n)||0).toLocaleString("en-US")+" "+curLabel;
  html+=`<div style="background:var(--bg);padding:12px 14px;border-radius:12px;margin-top:4px;display:grid;gap:8px">
    ${(r.country&&r.country!=="-")?`<div style="display:flex;justify-content:space-between"><span style="color:var(--text-soft)">الدولة</span><b>${esc(r.country)}</b></div>`:""}
    <div style="display:flex;justify-content:space-between"><span style="color:var(--text-soft)">عرض السعر</span><b>${money(r.priceOffer||r.amount)}</b></div>
    ${(parseFloat(r.claimAmount)>0)?`<div style="display:flex;justify-content:space-between"><span style="color:var(--text-soft)">مبلغ المطالبة</span><b>${money(r.claimAmount)}</b></div>`:""}
    ${(parseFloat(r.disbursed)>0)?`<div style="display:flex;justify-content:space-between"><span style="color:var(--text-soft)">مبلغ الصرف</span><b style="color:var(--green)">${money(r.disbursed)}</b></div>`:""}
  </div>`;
  // بطاقة الحافز المالي للخدمة + الدعم المتوقع مقابل المصروف فعلياً
  (function(){
    const inc=incentiveFor(r);
    if(!inc) return;   // الدعم الاستثنائي: بلا بطاقة حافز
    const c=calcIncentiveFor(r, r.priceOffer||r.amount);
    const paid=parseFloat(r.disbursed)||0;
    html+=`<div style="background:linear-gradient(135deg,var(--primary-light),transparent);border-right:4px solid var(--primary);border-radius:12px;padding:12px 14px;margin-top:8px">
      <div style="font-weight:800;color:var(--primary);font-size:.88rem;margin-bottom:8px">💰 الحافز المالي للخدمة</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;font-size:.84rem">
        <div><span style="color:var(--text-soft);font-size:.74rem">نسبة التعويض</span><br><b style="color:var(--primary)">${inc.pct}%</b></div>
        <div><span style="color:var(--text-soft);font-size:.74rem">الحد الأقصى السنوي</span><br><b>${fmtNum(inc.cap)} ر.س</b></div>
        ${c?`<div><span style="color:var(--text-soft);font-size:.74rem">الدعم المتوقع</span><br><b style="color:var(--green)">${fmtNum(c.amount)} ر.س</b>${c.capped?'<br><span style="font-size:.68rem;color:var(--text-soft)">بلغ الحد الأقصى</span>':''}</div>`:""}
        ${(c&&paid>0)?`<div><span style="color:var(--text-soft);font-size:.74rem">الفرق عن المتوقع</span><br><b style="color:${paid>=c.amount?'var(--green)':'#b45309'}">${(paid-c.amount>=0?'+':'')}${fmtNum(paid-c.amount)} ر.س</b></div>`:""}
      </div>
    </div>`;
  })();
  const st=STATUS_MAP[r.status]||STATUS_MAP.submitted;
  html+=`<div style="display:flex;justify-content:space-between;padding-top:6px"><span style="color:var(--text-soft)">الحالة</span><span class="badge ${st.badge}">${st.label}</span></div>`;
  if(r.note)html+=`<div style="background:var(--bg);padding:12px;border-radius:10px;margin-top:6px"><b>ملاحظة المراجع:</b> ${esc(r.note)}</div>`;
  if(r.completion){
    const docs=r.completion.docs||[];
    html+=`<div style="background:var(--primary-light);padding:14px;border-radius:12px;margin-top:10px;border-right:4px solid var(--primary)">
      <div style="font-weight:800;color:var(--primary);margin-bottom:8px">📤 مستندات الاستكمال (بتاريخ ${esc(r.completion.date)})</div>
      ${r.completion.comment?`<div style="margin-bottom:10px"><b>التعليق:</b> ${esc(r.completion.comment)}</div>`:""}
      ${docs.length?docs.map(d=>`
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px dashed var(--border)">
          <span style="font-size:.85rem;color:var(--text-soft)">${esc(d.label||d.name)}</span>
          ${d.url?`<a href="${safeUrl(d.url)}" target="_blank" rel="noopener" style="background:var(--primary);color:#fff;padding:4px 12px;border-radius:7px;text-decoration:none;font-size:.8rem;white-space:nowrap">📎 عرض ↗</a>`:`<span style="font-size:.78rem;color:var(--text-soft)">📎 ${esc(d.name)}</span>`}
        </div>`).join(""):
        (r.completion.fileName?`<div><b>المرفق:</b> 📎 ${esc(r.completion.fileName)}</div>`:"")}
    </div>`;
  }
  html+=`</div>`;
  // شريط تقدّم المراحل
  const dlInfo=getClaimDeadlineInfo(r);
  if(dlInfo){ html+=`<div style="margin-top:12px;padding:10px 14px;border-radius:10px;background:${dlInfo.status==="overdue"?"#fee2e2":"#fef3c7"};color:${dlInfo.status==="overdue"?"#991b1b":"#92400e"};font-weight:700;font-size:.86rem">⏰ ${esc(dlInfo.label)} (آخر موعد: ${fmtDate(dlInfo.deadline)})</div>`; }
  html+=stageTrackerHTML(r.status, r);
  // سجل الملاحظات والمراسلات داخل الطلب (متاح للفريق ومقدّم الطلب)
  {
    const notes=(r.fields&&Array.isArray(r.fields.notes))?r.fields.notes:[];
    let notesHtml=notes.map(n=>`<div style="background:var(--bg);border-radius:10px;padding:10px 12px;margin-bottom:8px;border-right:3px solid var(--primary)">
        <div style="font-size:.76rem;color:var(--text-soft);margin-bottom:3px">👤 ${esc(n.by||"-")} · ${esc(n.date||"")}</div>
        <div style="font-size:.9rem">${(n.text||"").replace(/</g,"&lt;")}</div>
      </div>`).join("");
    html+=`<div style="margin-top:20px;border-top:1px solid var(--border);padding-top:16px">
      <div style="font-weight:800;margin-bottom:10px;display:flex;align-items:center;gap:6px">📝 الملاحظات والتعليقات <span style="font-size:.74rem;font-weight:600;color:var(--text-soft)">(${notes.length})</span></div>
      <div id="reqNotesList">${notesHtml||'<div style="color:var(--text-soft);font-size:.85rem;margin-bottom:8px">لا توجد ملاحظات بعد.</div>'}</div>
      <div style="display:flex;gap:8px;margin-top:6px">
        <textarea id="newReqNote" placeholder="أضف ملاحظة على الطلب..." style="flex:1;min-height:44px;resize:vertical;padding:9px 12px;border:1px solid var(--border);border-radius:10px;font-family:inherit;font-size:.9rem;background:var(--card-solid);color:var(--text)"></textarea>
        <button class="btn btn-primary" style="align-self:flex-end;white-space:nowrap" onclick="addRequestNote(${jsArg(r.id)})">💾 إضافة</button>
      </div>
    </div>`;
  }
  // زر تقييم AI (للأدمن والمراجع فقط)
  if(STATE.role==="admin"||STATE.role==="reviewer"){
    html+=`<div style="margin-top:18px"><button class="btn btn-ghost" style="width:100%;justify-content:center" onclick="aiEvaluate(${jsArg(r.id)})">🤖 احصل على تقييم ذكي للطلب</button></div>`;
  }
  document.getElementById("detailBody").innerHTML=html;
  // أزرار الأدمن
  const foot=document.getElementById("detailFoot");
  if(STATE.role==="admin"||STATE.role==="reviewer"){
    const next=getNextStage(r.status);
    let btns="";
    // تعديل الطلب — متاح لكل الطلبات للأدمن/المراجع مع مراعاة الـworkflow
    // (يُمنع التعديل بعد الرفض؛ ويُسمح في باقي المراحل)
    if(!isClosed(r)){
      const editFn = (r.serviceId==="exceptional") ? "editExceptional" : "editRequest";
      // تعديل المبالغ فقط (الأسرع والأكثر استخداماً) ثم تعديل الطلب كاملاً
      btns+=`<button class="btn btn-primary" onclick="closeDetail();openAmountsModal(${jsArg(r.id)})">💵 تعديل المبالغ</button>`;
      btns+=`<button class="btn btn-ghost" onclick="closeDetail();${editFn}(${jsArg(r.id)})">✏️ تعديل الطلب</button>`;
    }
    if(next){
      btns+=`<button class="btn btn-primary" onclick="advanceStatus(${jsArg(r.id)});closeDetail()">▶ ${STATUS_MAP[next].label}</button>`;
    }
    if(r.status!=="disbursed"&&!isClosed(r)){
      btns+=`<button class="btn btn-primary" style="background:#9a7414" onclick="closeDetail();rejectRequest(${jsArg(r.id)})">✋ معالجة يدوية</button>`;
    }
    // إعادة لاستكمال النواقص (في مرحلة تحت الدراسة فقط)
    if(r.status==="review"){
      btns+=`<button class="btn btn-warn" onclick="closeDetail();returnForCompletion(${jsArg(r.id)})">↩️ إعادة لاستكمال النواقص</button>`;
    }
    btns+=`<button class="btn btn-ghost" onclick="aiEvaluate(${jsArg(r.id)})">🤖 تقييم ذكي</button>`;
    // تعديل/إضافة رقم الطلب في الصادرات للطلبات التي تجاوزت مرحلة الإرسال
    if(r.status!=="submitted"&&!isClosed(r)){
      btns+=`<button class="btn btn-ghost" onclick="closeDetail();showMinistryModal(${jsArg(r.id)})">🏛️ ${r.ministryRef?"تعديل":"إضافة"} رقم الصادرات</button>`;
    }
    btns+=`<button class="btn btn-ghost" onclick="printRequestReport(${jsArg(r.id)})">📄 تقرير</button>`;
    btns+=`<button class="btn btn-ghost" onclick="closeDetail()">إغلاق</button>`;
    foot.innerHTML=btns;
  } else {
    foot.innerHTML=`<button class="btn btn-primary" onclick="printRequestReport(${jsArg(r.id)})">📄 تقرير</button><button class="btn btn-ghost" onclick="closeDetail()">إغلاق</button>`;
  }
  document.getElementById("detailOverlay").classList.add("show");
}
function stageTrackerHTML(status, r){
  if(status==="manual"||status==="rejected"){
    return `<div style="margin-top:20px;padding:18px;background:#fcefcf;border-radius:14px;text-align:center;color:#9a7414;font-weight:700;font-size:1rem">✋ هذا الطلب تتم معالجته يدوياً</div>`;
  }
  const curStep=(STATUS_MAP[status]||{}).step||1;
  const totalSteps=STATUS_FLOW.length;
  const pct=Math.round((curStep-1)/(totalSteps-1)*100);
  const isDone=status==="disbursed";

  let html=`<div style="margin-top:22px">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <div style="font-weight:700;color:var(--text-soft);font-size:.9rem">مسار الطلب</div>
      <div style="font-size:.82rem;font-weight:700;color:${isDone?"var(--green)":"var(--primary)"}">${isDone?"✅ مكتمل":pct+"% مكتمل"}</div>
    </div>
    <!-- شريط تقدم علوي -->
    <div style="background:var(--bg);border-radius:20px;height:8px;overflow:hidden;margin-bottom:22px">
      <div style="width:${pct}%;height:100%;background:linear-gradient(90deg,var(--primary),var(--green));border-radius:20px;transition:width .6s ease"></div>
    </div>
    <div style="display:flex;flex-direction:column;gap:0">`;

  STATUS_FLOW.forEach((sk,i)=>{
    const sm=STATUS_MAP[sk];
    const done=sm.step<curStep;
    const active=sm.step===curStep;
    const color=done?"var(--green)":active?"var(--primary)":"var(--border)";
    const txtColor=done||active?"var(--text)":"var(--text-soft)";
    const ic=done?"✓":active?sm.icon:(i+1);
    const isLast=i===STATUS_FLOW.length-1;
    html+=`<div style="display:flex;align-items:flex-start;gap:14px">
      <div style="display:flex;flex-direction:column;align-items:center">
        <div style="width:38px;height:38px;border-radius:50%;background:${done||active?color:"var(--bg)"};border:2px solid ${color};color:${done||active?"#fff":"var(--text-soft)"};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:.9rem;flex-shrink:0;transition:all .3s;${active?"box-shadow:0 0 0 5px var(--primary-light);animation:pulseStep 2s ease-in-out infinite":""}">${ic}</div>
        ${!isLast?`<div style="width:2px;height:30px;background:${done?"var(--green)":"var(--border)"};transition:background .3s"></div>`:""}
      </div>
      <div style="padding-top:7px;flex:1">
        <div style="color:${txtColor};font-weight:${active?"700":"500"};font-size:.9rem">${sm.label}</div>
        ${(()=>{const sd=r&&r.fields&&r.fields.stageDates&&r.fields.stageDates[sk]; const dtStr=sd?fmtDate(sd):(sk==="submitted"&&r&&r.date?fmtDate(r.date):""); return active?`<div style="font-size:.76rem;color:var(--primary);margin-top:2px;font-weight:600">◄ المرحلة الحالية${dtStr?" · "+dtStr:""}</div>`:done?`<div style="font-size:.76rem;color:var(--green);margin-top:2px">✓ تم${dtStr?" · "+dtStr:""}</div>`:"";})()}
      </div>
    </div>`;
  });
  html+=`</div></div>`;
  return html;
}
function closeDetail(){document.getElementById("detailOverlay").classList.remove("show");}



/* ===== تصدير الطلبات المفلترة إلى Excel (CSV) أو PDF ===== */
function getFilteredMyRequests(){
  const q=(document.getElementById("myReqSearch").value||"").toLowerCase();
  const stFilter=(document.getElementById("myReqFilter")||{}).value||"";
  const svcFilter=(document.getElementById("myReqServiceFilter")||{}).value||"";
  const entFilter=(document.getElementById("myReqEntityFilter")||{}).value||"";
  const mine=STATE.requests.filter(r=>r.applicant===STATE.user||STATE.role==="admin"||STATE.role==="reviewer");
  let rows=mine.filter(r=>!q||JSON.stringify(r).toLowerCase().includes(q));
  if(stFilter)rows=rows.filter(r=>r.status===stFilter);
  if(svcFilter)rows=rows.filter(r=>r.serviceName===svcFilter);
  if(entFilter)rows=rows.filter(r=>reqEntity(r)===entFilter);
  return sortNewestFirst(rows);
}
function getFilteredAdminRequests(){
  const q=(document.getElementById("adminSearch").value||"").toLowerCase();
  const stFilter=(document.getElementById("adminFilter")||{}).value||"";
  const svcFilter=(document.getElementById("adminServiceFilter")||{}).value||"";
  const compFilter=(document.getElementById("adminCompanyFilter")||{}).value||"";
  const entFilter=(document.getElementById("adminEntityFilter")||{}).value||"";
  let rows=(STATE.requests||[]).filter(r=>!q||JSON.stringify(r).toLowerCase().includes(q));
  if(stFilter)rows=rows.filter(r=>r.status===stFilter);
  if(svcFilter)rows=rows.filter(r=>r.serviceName===svcFilter);
  if(compFilter)rows=rows.filter(r=>r.company===compFilter);
  if(entFilter)rows=rows.filter(r=>reqEntity(r)===entFilter);
  return sortNewestFirst(rows);
}
function downloadRequestsCSV(rows, filename){
  if(!rows.length){ toast("لا توجد بيانات للتصدير","err"); return; }
  const headers=["رقم الطلب","رقم الصادرات","الشركة","الخدمة","الجهة الداعمة","الدولة","عرض السعر","العملة","الحافز المتوقع (ر.س)","المبلغ المصروف","الحالة","التاريخ"];
  const csvRows=[headers.join(",")];
  rows.forEach(r=>{
    const c=calcIncentiveFor(r, r.priceOffer||r.amount);
    const st=(STATUS_MAP[r.status]||{}).label||r.status;
    const cols=[
      r.refNo||"", r.ministryRef||"", r.company||"", r.serviceName||"", reqEntity(r)||"",
      r.country||"", r.priceOffer||r.amount||0, r.currency||"SAR",
      c?Math.round(c.amount):0, parseFloat(r.disbursed)||0, st, fmtDate(r.date)
    ].map(v=>`"${String(v).replace(/"/g,'""')}"`);
    csvRows.push(cols.join(","));
  });
  const blob=new Blob(["\uFEFF"+csvRows.join("\n")],{type:"text/csv;charset=utf-8;"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=filename;
  a.click();
  toast("✓ تم تصدير ملف Excel (CSV)","ok");
}
function printRequestsTablePDF(rows, title){
  if(!rows.length){ toast("لا توجد بيانات للطباعة","err"); return; }
  const w=window.open("","_blank");
  const trs=rows.map(r=>{
    const c=calcIncentiveFor(r, r.priceOffer||r.amount);
    const st=(STATUS_SHORT[r.status]||r.status);
    return `<tr><td>${esc(r.refNo)}</td><td>${esc(r.company||"-")}</td><td>${esc(r.serviceName)}</td><td>${fmtNum(parseFloat(r.priceOffer||r.amount)||0)}</td><td>${c?fmtNum(c.amount)+" ر.س":"-"}</td><td>${fmtNum(parseFloat(r.disbursed)||0)}</td><td>${esc(st)}</td><td>${esc(fmtDate(r.date))}</td></tr>`;
  }).join("");
  w.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(title)}</title>
    <style>body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#1e293b}h1{font-size:1.3rem;margin-bottom:4px}p{color:#64748b;font-size:.85rem;margin-top:0}
    table{width:100%;border-collapse:collapse;margin-top:14px;font-size:.82rem}th,td{border:1px solid #cbd5e1;padding:7px 8px;text-align:right}
    th{background:#f1f5f9;font-weight:700}@media print{.np{display:none}}</style></head><body>
    <h1>${esc(title)}</h1><p>تاريخ التصدير: ${fmtDate(new Date().toISOString().slice(0,10))} · إجمالي السجلات: ${rows.length}</p>
    <table><thead><tr><th>رقم الطلب</th><th>الشركة</th><th>الخدمة</th><th>عرض السعر</th><th>الحافز المتوقع</th><th>المصروف</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>${trs}</tbody></table>
    <div class="np" style="margin-top:18px;text-align:center"><button onclick="window.print()" style="padding:8px 20px;background:#2c2660;color:#fff;border:0;border-radius:8px;cursor:pointer">🖨️ طباعة / حفظ PDF</button></div>
    </body></html>`);
  w.document.close();
}
function exportMyRequestsCSV(){ downloadRequestsCSV(getFilteredMyRequests(), "my_requests_"+new Date().toISOString().slice(0,10)+".csv"); }
function exportMyRequestsPDF(){ printRequestsTablePDF(getFilteredMyRequests(), "تقرير طلبات دعم الحوافز"); }
function exportAdminCSV(){ downloadRequestsCSV(getFilteredAdminRequests(), "all_requests_"+new Date().toISOString().slice(0,10)+".csv"); }
function exportAdminPDF(){ printRequestsTablePDF(getFilteredAdminRequests(), "التقرير الشامل لطلبات دعم الحوافز"); }
