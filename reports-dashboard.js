/* ============================================================
   التقارير و KPI
   ============================================================ */
function renderReports(){
  renderReportKpis();
  renderTimeChart();
  drawBarChart("chartByService",groupCount(r=>r.serviceName),"خدمة","service");
  drawBarChart("chartByStatus",groupCount(r=>(STATUS_MAP[r.status]||STATUS_MAP.submitted).label),"حالة","statusLabel");
  drawBarChart("chartByCountry",topCount(r=>r.country,8),"دولة","country");
  drawBarChart("chartByCompany",groupCount(r=>(r.fields&&r.fields.company)||r.company||"-"),"شركة","company");
  // تبويب مالي
  renderFinancialTab();
  // تبويب الأداء
  renderPerformanceTab();
  // تبويب شخصي
  renderMyReportTab();
  // إخفاء تصدير Excel للمستخدمين العاديين
  const eb=document.getElementById("exportCsvBtn");
  if(eb) eb.style.display=STATE.role==="admin"||STATE.role==="reviewer"?"":"none";
}

/* ══════════ تبديل التبويبات ══════════ */
function switchRepTab(tab){
  ["overview","financial","performance","myreport"].forEach(t=>{
    document.getElementById("rep-"+t).style.display=t===tab?"block":"none";
    const btn=document.getElementById("rtab-"+t);
    if(btn) btn.classList.toggle("active",t===tab);
  });
  // إخفاء التبويبين الأدمن عن المستخدم العادي
  const isAdmin=STATE.role==="admin"||STATE.role==="reviewer";
  ["financial","performance"].forEach(t=>{
    const b=document.getElementById("rtab-"+t);
    if(b) b.style.display=isAdmin?"":"none";
  });
}

/* ══════════ التبويب المالي ══════════ */
function renderFinancialTab(){
  const all=STATE.requests;
  const disbursed=all.filter(r=>r.status==="disbursed");
  const totalAmt=disbursed.reduce((s,r)=>s+(reqVal(r)),0);
  const avgAmt=disbursed.length?totalAmt/disbursed.length:0;
  const maxAmt=disbursed.length?Math.max(...disbursed.map(r=>reqVal(r))):0;

  // KPIs مالية
  const fk=document.getElementById("finKpis");
  if(fk) fk.innerHTML=[
    {ic:"💰",l:"إجمالي المبالغ المصروفة",v:fmtNum(totalAmt)+" ﷼",s:disbursed.length+" طلب مصروف"},
    {ic:"📊",l:"متوسط المبلغ لكل طلب",v:fmtNum(Math.round(avgAmt))+" ﷼",s:"من الطلبات المصروفة"},
    {ic:"🏆",l:"أعلى مبلغ مصروف",v:fmtNum(maxAmt)+" ﷼",s:"طلب واحد"},
    {ic:"📋",l:"الطلبات قيد المعالجة",v:all.filter(r=>r.status!=="disbursed"&&!isClosed(r)).length,s:"بانتظار القرار"},
  ].map(k=>`<div class="kpi-card"><div class="kpi-ic">${kpiIco(k.ic)}</div><div class="kpi-val">${k.v}</div><div class="kpi-lbl">${k.l}</div><div style="font-size:.75rem;color:var(--text-soft);margin-top:4px">${k.s}</div></div>`).join("");

  // مخططات مالية
  drawAmtChart("chartAmtService", groupAmt(disbursed,r=>r.serviceName));
  drawAmtChart("chartAmtCompany", groupAmt(disbursed,r=>(r.fields&&r.fields.company)||r.company||"-"));
  drawAmtChart("chartAmtEntity",  groupAmt(disbursed,r=>reqEntity(r)));

  // مخطط شهري آخر 12 شهر
  const monthly={};
  disbursed.forEach(r=>{
    const m=(r.date||"").substring(0,7);
    if(m){monthly[m]=(monthly[m]||0)+(reqVal(r));}
  });
  const keys=Object.keys(monthly).sort().slice(-12);
  const mData={};
  keys.forEach(k=>mData[k]=monthly[k]);
  drawAmtChart("chartAmtMonthly",mData,"ر.س");

  // جدول الطلبات المصروفة
  const dt=document.getElementById("disbursedTable");
  if(dt){
    if(!disbursed.length){dt.innerHTML=`<div class="empty"><p>لا توجد طلبات مصروفة</p></div>`;return;}
    dt.innerHTML=`<table style="width:100%;border-collapse:collapse;font-size:.85rem">
      <thead><tr style="background:var(--bg2)">
        ${["رقم الطلب","الخدمة","الشركة","الدولة","المبلغ","التاريخ"].map(h=>`<th style="padding:10px;text-align:right;border-bottom:1px solid var(--border)">${h}</th>`).join("")}
      </tr></thead>
      <tbody>${disbursed.map(r=>`<tr style="border-bottom:1px solid var(--border)">
        <td style="padding:9px;font-weight:700;color:var(--primary)">${esc(r.refNo||"-")}</td>
        <td style="padding:9px">${esc(r.serviceName||"-")}</td>
        <td style="padding:9px">${esc((r.fields&&r.fields.company)||r.company||"-")}</td>
        <td style="padding:9px">${esc(r.country||"-")}</td>
        <td style="padding:9px;color:var(--green);font-weight:700">${fmtNum(reqVal(r))} ﷼</td>
        <td style="padding:9px">${esc(r.date||"-")}</td>
      </tr>`).join("")}</tbody>
    </table>`;
  }
}

/* ══════════ التبويب الأداء ══════════ */
function renderPerformanceTab(){
  const all=STATE.requests;
  const total=all.length;
  const disbursed=all.filter(r=>r.status==="disbursed").length;
  const rejected=all.filter(r=>r.status==="rejected").length;
  const manual=all.filter(r=>r.status==="manual").length;
  const pending=total-disbursed-rejected-manual;
  const approvalRate=total?Math.round(disbursed/total*100):0;

  // حساب متوسط وقت المعالجة
  // متوسط المعالجة: من التقديم إلى الاستكمال (نفس منطق تحليل الأزمنة) — كان يستخدم تاريخ انتهاء الخدمة خطأً
  const _durs=computeDurations();
  const avgDays=_durs.length?Math.round(_durs.reduce((s,d)=>s+d.days,0)/_durs.length):"-";
  const processed=STATE.requests.filter(r=>r.status==="disbursed"&&r.date&&r.completion&&r.completion.date)
    .map(r=>Object.assign({},r,{endDate:r.completion.date}));

  // الطلبات المتأخرة (أكثر من 30 يوم بحالة قيد المعالجة)
  const now=new Date();
  const delayed=all.filter(r=>{
    if(r.status==="disbursed"||isClosed(r)) return false;
    const d=new Date(r.date||"");
    return !isNaN(d)&&(now-d)/(1000*60*60*24)>30;
  });

  // KPIs أداء
  const pk=document.getElementById("perfKpis");
  if(pk) pk.innerHTML=[
    {ic:"✅",l:"نسبة الموافقة",v:approvalRate+"%",s:disbursed+" طلب مصروف"},
    {ic:"⏱️",l:"متوسط وقت المعالجة",v:avgDays+(avgDays!=="-"?" يوم":""),s:"من التقديم للصرف"},
    {ic:"🔴",l:"طلبات متأخرة",v:delayed.length,s:"أكثر من 30 يوم بدون قرار"},
    {ic:"📊",l:"معدل التحويل",v:total?Math.round(disbursed/total*100)+"%":"-",s:"مقدّم → مصروف"},
  ].map(k=>`<div class="kpi-card"><div class="kpi-ic">${kpiIco(k.ic)}</div><div class="kpi-val">${k.v}</div><div class="kpi-lbl">${k.l}</div><div style="font-size:.75rem;color:var(--text-soft);margin-top:4px">${k.s}</div></div>`).join("");

  // متوسط الوقت حسب الخدمة
  const byService={};
  processed.forEach(r=>{
    const svc=r.serviceName||"أخرى";
    const d1=new Date(r.date),d2=new Date(r.endDate);
    const days=(d2-d1)/(1000*60*60*24);
    if(!byService[svc]) byService[svc]={sum:0,n:0};
    byService[svc].sum+=days; byService[svc].n++;
  });
  const avgBySvc={};
  Object.entries(byService).forEach(([k,v])=>avgBySvc[k]=Math.round(v.sum/v.n));
  drawAmtChart("chartAvgTime",avgBySvc,"يوم");

  // نسبة الموافقة والرفض
  // (كان يمرّر كائناً بدل مصفوفة فيظهر "لا توجد بيانات" دائماً) — بدون "رفض" وبدون أصفار
  drawBarChart("chartApproval",Object.entries({"تم الصرف":disbursed,"قيد المعالجة":pending,"معالجة يدوية":manual+rejected}).filter(e=>e[1]>0),"");

  // معدل التحويل حسب الخدمة
  const convData={};
  all.forEach(r=>{
    const svc=r.serviceName||"أخرى";
    if(!convData[svc]) convData[svc]={total:0,done:0};
    convData[svc].total++;
    if(r.status==="disbursed") convData[svc].done++;
  });
  const convPct={};
  Object.entries(convData).forEach(([k,v])=>convPct[k]=Math.round(v.done/v.total*100));
  drawAmtChart("chartConversion",convPct,"%");

  // تحليل الوقت الكلي
  renderTimeAnalysis();

  // جدول المتأخرة
  const dtEl=document.getElementById("delayedTable");
  if(dtEl){
    if(!delayed.length){dtEl.innerHTML=`<div class="empty"><p style="color:var(--green)">✅ لا توجد طلبات متأخرة</p></div>`;return;}
    dtEl.innerHTML=`<table style="width:100%;border-collapse:collapse;font-size:.85rem">
      <thead><tr style="background:var(--bg2)">
        ${["رقم الطلب","الخدمة","الشركة","تاريخ التقديم","الأيام المنقضية"].map(h=>`<th style="padding:10px;text-align:right;border-bottom:1px solid var(--border)">${h}</th>`).join("")}
      </tr></thead>
      <tbody>${delayed.map(r=>{
        const d=new Date(r.date||"");
        const days=isNaN(d)?"-":Math.floor((now-d)/(1000*60*60*24));
        return`<tr style="border-bottom:1px solid var(--border)">
          <td style="padding:9px;font-weight:700;color:var(--primary)">${esc(r.refNo||"-")}</td>
          <td style="padding:9px">${esc(r.serviceName||"-")}</td>
          <td style="padding:9px">${esc((r.fields&&r.fields.company)||r.company||"-")}</td>
          <td style="padding:9px">${esc(r.date||"-")}</td>
          <td style="padding:9px"><span style="background:#fde8e8;color:var(--red);padding:3px 10px;border-radius:20px;font-weight:700">${days} يوم</span></td>
        </tr>`;
      }).join("")}</tbody>
    </table>`;
  }
}

/* ══════════ التبويب الشخصي ══════════ */
function renderMyReportTab(){
  const myReqs=STATE.requests.filter(r=>r.applicant===STATE.user);
  const disbursed=myReqs.filter(r=>r.status==="disbursed");
  const totalAmt=disbursed.reduce((s,r)=>s+(reqVal(r)),0);

  const mk=document.getElementById("myKpis");
  if(mk) mk.innerHTML=[
    {ic:"📑",l:"إجمالي طلباتي",v:myReqs.length,s:"كل الحالات"},
    {ic:"✅",l:"تم صرفها",v:disbursed.length,s:"طلب مصروف"},
    {ic:"⏳",l:"قيد المعالجة",v:myReqs.filter(r=>r.status!=="disbursed"&&!isClosed(r)).length,s:"بانتظار"},
    {ic:"💰",l:"إجمالي ما صُرف لي",v:fmtNum(totalAmt)+" ﷼",s:"من كل طلباتي"},
  ].map(k=>`<div class="kpi-card"><div class="kpi-ic">${kpiIco(k.ic)}</div><div class="kpi-val">${k.v}</div><div class="kpi-lbl">${k.l}</div><div style="font-size:.75rem;color:var(--text-soft);margin-top:4px">${k.s}</div></div>`).join("");

  drawBarChart("myChartService",groupCount(r=>r.serviceName,myReqs),"خدمة");
  drawBarChart("myChartStatus",groupCount(r=>(STATUS_MAP[r.status]||STATUS_MAP.submitted).label,myReqs),"حالة");

  const mt=document.getElementById("myRequestsTable");
  if(mt){
    if(!myReqs.length){mt.innerHTML=`<div class="empty"><p>لا توجد طلبات بعد</p></div>`;return;}
    mt.innerHTML=`<table style="width:100%;border-collapse:collapse;font-size:.85rem">
      <thead><tr style="background:var(--bg2)">
        ${["رقم الطلب","الخدمة","الجهة الداعمة","الحالة","التاريخ",""].map(h=>`<th style="padding:10px;text-align:right;border-bottom:1px solid var(--border)">${h}</th>`).join("")}
      </tr></thead>
      <tbody>${myReqs.map(r=>{
        const st=STATUS_MAP[r.status]||STATUS_MAP.submitted;
        const entity=reqEntity(r)||"—";
        return`<tr class="clickable-row" onclick="viewDetail(${jsArg(r.id)})" style="border-bottom:1px solid var(--border);cursor:pointer">
          <td style="padding:9px;font-weight:700;color:var(--primary)">${esc(r.refNo||"-")}</td>
          <td style="padding:9px">${esc(r.serviceName||"-")}</td>
          <td style="padding:9px;font-size:.82rem">${esc(entity)}</td>
          <td style="padding:9px"><span class="badge ${st.badge}">${st.label}</span></td>
          <td style="padding:9px">${esc(r.date||"-")}</td>
          <td style="padding:9px" onclick="event.stopPropagation()"><button class="act-btn" onclick="viewDetail(${jsArg(r.id)})">عرض</button></td>
        </tr>`;
      }).join("")}</tbody>
    </table>`;
  }
}

/* ══════════ تحليل الوقت الكلي (من التقديم للصرف) ══════════ */
function computeDurations(){
  // نحسب المدة لكل طلب مصروف: من تاريخ التقديم إلى تاريخ الاستكمال (أقرب لتاريخ الصرف)
  const out=[];
  STATE.requests.forEach(r=>{
    if(r.status!=="disbursed") return;
    const start=new Date(r.date||"");
    let end=null;
    if(r.completion&&r.completion.date) end=new Date(r.completion.date);
    if(!end||isNaN(end)) return;   // لا نحسب إلا ما له تاريخ استكمال
    if(isNaN(start)) return;
    const days=Math.round((end-start)/(1000*60*60*24));
    if(days>=0) out.push({ref:r.refNo,svc:r.serviceName,days,start:r.date,end:r.completion.date,amount:r.amount});
  });
  return out;
}

function renderTimeAnalysis(){
  const el=document.getElementById("timeAnalysis");
  if(!el) return;
  const durs=computeDurations();
  if(!durs.length){
    el.innerHTML=`<div class="empty"><div class="ei">⏱️</div><p>لا توجد بيانات كافية لحساب الأزمنة</p><p style="font-size:.8rem;color:var(--text-soft)">يُحسب الزمن للطلبات المصروفة التي لها تاريخ استكمال</p></div>`;
    return;
  }
  const days=durs.map(d=>d.days);
  const avg=Math.round(days.reduce((a,b)=>a+b,0)/days.length);
  const min=Math.min(...days), max=Math.max(...days);
  const fastest=durs.find(d=>d.days===min), slowest=durs.find(d=>d.days===max);
  // توزيع زمني
  const buckets={"أقل من 7 أيام":0,"7-14 يوم":0,"15-30 يوم":0,"أكثر من 30 يوم":0};
  days.forEach(d=>{
    if(d<7)buckets["أقل من 7 أيام"]++;
    else if(d<=14)buckets["7-14 يوم"]++;
    else if(d<=30)buckets["15-30 يوم"]++;
    else buckets["أكثر من 30 يوم"]++;
  });

  el.innerHTML=`
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:16px;margin-bottom:24px">
      <div style="background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:18px;text-align:center">
        <div style="font-size:2rem;font-weight:800;color:var(--primary)">${avg}</div>
        <div style="color:var(--text-soft);font-size:.85rem">متوسط عدد الأيام</div>
      </div>
      <div style="background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:18px;text-align:center">
        <div style="font-size:2rem;font-weight:800;color:var(--green)">${min}</div>
        <div style="color:var(--text-soft);font-size:.85rem">أسرع طلب (يوم)</div>
      </div>
      <div style="background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:18px;text-align:center">
        <div style="font-size:2rem;font-weight:800;color:var(--red)">${max}</div>
        <div style="color:var(--text-soft);font-size:.85rem">أبطأ طلب (يوم)</div>
      </div>
      <div style="background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:18px;text-align:center">
        <div style="font-size:2rem;font-weight:800;color:var(--primary)">${durs.length}</div>
        <div style="color:var(--text-soft);font-size:.85rem">طلب تم قياسه</div>
      </div>
    </div>
    <h3 style="font-size:.95rem;margin-bottom:12px;color:var(--text)">📊 توزيع الطلبات حسب مدة المعالجة</h3>
    ${Object.entries(buckets).map(([k,v])=>{
      const pct=durs.length?Math.round(v/durs.length*100):0;
      return`<div style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;font-size:.82rem;margin-bottom:4px">
          <span>${esc(k)}</span><span style="font-weight:700;color:var(--primary)">${v} طلب (${pct}%)</span>
        </div>
        <div style="background:var(--bg);border-radius:6px;height:10px;overflow:hidden">
          <div style="width:${pct}%;height:100%;background:var(--primary);border-radius:6px"></div>
        </div>
      </div>`;
    }).join("")}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:20px">
      <div style="background:var(--green-soft);border-radius:10px;padding:14px">
        <div style="font-weight:700;color:var(--green);font-size:.85rem;margin-bottom:4px">⚡ أسرع طلب</div>
        <div style="font-size:.82rem">${esc(fastest.ref)} — ${esc(fastest.svc)}</div>
        <div style="font-size:.78rem;color:var(--text-soft)">${fastest.days} يوم (${fastest.start} ← ${fastest.end})</div>
      </div>
      <div style="background:#fde8e8;border-radius:10px;padding:14px">
        <div style="font-weight:700;color:var(--red);font-size:.85rem;margin-bottom:4px">🐢 أبطأ طلب</div>
        <div style="font-size:.82rem">${esc(slowest.ref)} — ${esc(slowest.svc)}</div>
        <div style="font-size:.78rem;color:var(--text-soft)">${slowest.days} يوم (${slowest.start} ← ${slowest.end})</div>
      </div>
    </div>`;
}

/* ══════════ الطباعة الموحّدة لكل تبويب ══════════ */
function printReport(type){
  const now=new Date().toLocaleDateString('ar-SA');
  const all=STATE.requests;
  let title="", bodyHtml="";
  const P="#2c2660"; // اللون الرسمي

  if(type==="financial"){
    title="التقرير المالي";
    const disbursed=all.filter(r=>r.status==="disbursed");
    const totalAmt=disbursed.reduce((s,r)=>s+(reqVal(r)),0);
    const avgAmt=disbursed.length?Math.round(totalAmt/disbursed.length):0;
    const maxAmt=disbursed.length?Math.max(...disbursed.map(r=>reqVal(r))):0;
    const byEntity=groupAmt(disbursed,r=>reqEntity(r));
    const byService=groupAmt(disbursed,r=>r.serviceName);
    bodyHtml=`
      <div class="kpis">
        <div class="kpi"><div class="v" style="font-size:1.3rem">${fmtNum(totalAmt)} ﷼</div><div class="l">إجمالي المصروف</div></div>
        <div class="kpi"><div class="v" style="font-size:1.3rem">${fmtNum(avgAmt)} ﷼</div><div class="l">متوسط المبلغ</div></div>
        <div class="kpi"><div class="v" style="font-size:1.3rem">${fmtNum(maxAmt)} ﷼</div><div class="l">أعلى مبلغ</div></div>
        <div class="kpi"><div class="v">${disbursed.length}</div><div class="l">طلب مصروف</div></div>
      </div>
      <h2>المبالغ حسب الجهة الداعمة</h2>
      <table><tr><th>الجهة الداعمة</th><th style="text-align:center">المبلغ</th></tr>
      ${Object.entries(byEntity).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(k)}</td><td style="text-align:center"><b>${fmtNum(v)} ﷼</b></td></tr>`).join("")}</table>
      <h2>المبالغ حسب الخدمة</h2>
      <table><tr><th>الخدمة</th><th style="text-align:center">المبلغ</th></tr>
      ${Object.entries(byService).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(k)}</td><td style="text-align:center"><b>${fmtNum(v)} ﷼</b></td></tr>`).join("")}</table>
      <h2>تفاصيل الطلبات المصروفة</h2>
      <table><tr><th>رقم الطلب</th><th>الخدمة</th><th>الشركة</th><th>المبلغ</th><th>التاريخ</th></tr>
      ${disbursed.map(r=>`<tr><td>${esc(r.refNo||"-")}</td><td>${esc(r.serviceName||"-")}</td><td>${esc((r.fields&&r.fields.company)||r.company||"-")}</td><td><b>${fmtNum(reqVal(r))} ﷼</b></td><td>${esc(r.date||"-")}</td></tr>`).join("")}</table>`;
  }
  else if(type==="performance"){
    title="تقرير الأداء وأزمنة المعالجة";
    const disbursed=all.filter(r=>r.status==="disbursed").length;
    const rejected=all.filter(r=>r.status==="rejected").length;
    const manual=all.filter(r=>r.status==="manual").length;
    const rate=all.length?Math.round(disbursed/all.length*100):0;
    const durs=computeDurations();
    const days=durs.map(d=>d.days);
    const avg=days.length?Math.round(days.reduce((a,b)=>a+b,0)/days.length):"-";
    const min=days.length?Math.min(...days):"-", max=days.length?Math.max(...days):"-";
    bodyHtml=`
      <div class="kpis">
        <div class="kpi"><div class="v">${rate}%</div><div class="l">نسبة الموافقة</div></div>
        <div class="kpi"><div class="v">${avg}${avg!=="-"?" يوم":""}</div><div class="l">متوسط المعالجة</div></div>
        <div class="kpi"><div class="v">${min}${min!=="-"?" يوم":""}</div><div class="l">أسرع طلب</div></div>
        <div class="kpi"><div class="v">${max}${max!=="-"?" يوم":""}</div><div class="l">أبطأ طلب</div></div>
      </div>
      <h2>تفاصيل أزمنة الطلبات المصروفة</h2>
      <table><tr><th>رقم الطلب</th><th>الخدمة</th><th>تاريخ التقديم</th><th>تاريخ الاستكمال</th><th style="text-align:center">المدة (يوم)</th></tr>
      ${durs.sort((a,b)=>b.days-a.days).map(d=>`<tr><td>${esc(d.ref)}</td><td>${esc(d.svc)}</td><td>${d.start}</td><td>${d.end}</td><td style="text-align:center"><b>${d.days}</b></td></tr>`).join("")||`<tr><td colspan="5" style="text-align:center;color:#999">لا توجد بيانات أزمنة</td></tr>`}</table>`;
  }
  else if(type==="myreport"){
    title="تقريري الشخصي";
    const myReqs=all.filter(r=>r.applicant===STATE.user);
    const disbursed=myReqs.filter(r=>r.status==="disbursed");
    const totalAmt=disbursed.reduce((s,r)=>s+(reqVal(r)),0);
    bodyHtml=`
      <div class="kpis">
        <div class="kpi"><div class="v">${myReqs.length}</div><div class="l">إجمالي طلباتي</div></div>
        <div class="kpi"><div class="v">${disbursed.length}</div><div class="l">تم صرفها</div></div>
        <div class="kpi"><div class="v">${myReqs.filter(r=>r.status!=="disbursed"&&!isClosed(r)).length}</div><div class="l">قيد المعالجة</div></div>
        <div class="kpi"><div class="v" style="font-size:1.3rem">${fmtNum(totalAmt)} ﷼</div><div class="l">إجمالي ما صُرف</div></div>
      </div>
      <h2>سجل طلباتي</h2>
      <table><tr><th>رقم الطلب</th><th>الخدمة</th><th>الدولة</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th></tr>
      ${myReqs.map(r=>{const st=STATUS_MAP[r.status]||STATUS_MAP.submitted;return`<tr><td>${esc(r.refNo||"-")}</td><td>${esc(r.serviceName||"-")}</td><td>${esc(r.country||"-")}</td><td>${r.amount?fmtNum(parseFloat(r.amount))+" ﷼":"-"}</td><td>${st.label}</td><td>${esc(r.date||"-")}</td></tr>`;}).join("")}</table>`;
  }

  const win=window.open("","_blank"); if(!win){ toast("المتصفح منع النافذة المنبثقة — اسمح بها لعرض التقرير","err"); return; }
  win.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>${esc(title)}</title>
  <style>
    body{font-family:'Sakkal Majalla','Traditional Arabic','Segoe UI',Tahoma,Arial;font-size:17px;padding:40px;color:#1c2b25;background:#fff}
    .head{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid ${P};padding-bottom:20px;margin-bottom:24px}
    .logos{display:flex;align-items:center;gap:16px}.logos img{height:50px}.sep{width:1.5px;height:40px;background:#ccc}
    h1{color:${P};font-size:1.6rem;margin:0}
    h2{color:#1c2b25;font-size:1.15rem;margin:26px 0 12px;border-right:4px solid ${P};padding-right:12px}
    .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:20px 0}
    .kpi{background:#f4f6f5;border:1px solid #dce3df;border-radius:12px;padding:18px;text-align:center}
    .kpi .v{font-size:1.8rem;font-weight:800;color:${P}}.kpi .l{color:#666;font-size:.8rem;margin-top:4px}
    table{width:100%;border-collapse:collapse;margin-top:10px;font-size:.86rem}
    th{background:${P};color:#fff;padding:11px 14px;text-align:right}
    td{padding:9px 14px;border-bottom:1px solid #e5e5e5}
    tr:nth-child(even){background:#f4f6f5}
    .foot{margin-top:30px;padding-top:16px;border-top:1px solid #e5e5e5;color:#999;font-size:.8rem;text-align:center}
    @media print{.no-print{display:none}}
  </style></head><body>
  <div class="head">
    <div class="logos"><img src="${LOGO}"><div class="sep"></div><img src="${SAUDI_LOGO}"></div>
    <div style="text-align:left"><h1>${esc(title)}</h1><div style="color:#666;font-size:.9rem;margin-top:4px">منصة خدمات دعم الحوافز — بحرة</div></div>
  </div>
  ${bodyHtml}
  <div class="foot">منصة خدمات دعم الحوافز — بحرة | تم إنشاء التقرير بتاريخ ${now}</div>
  <div class="no-print" style="text-align:center;margin-top:24px"><button onclick="window.print()" style="background:${P};color:#fff;border:none;padding:12px 30px;border-radius:10px;font-size:1rem;cursor:pointer;font-family:inherit">🖨️ طباعة / حفظ PDF</button></div>
  </body></html>`);
  win.document.close();
}

/* ══════════ مخطط المبالغ ══════════ */
function drawAmtChart(id,data,unit="ر.س"){
  const el=document.getElementById(id);
  if(!el) return;
  const entries=Object.entries(data).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,10);   // بدون أصفار
  if(!entries.length){el.innerHTML=`<div class="empty"><p>لا توجد بيانات</p></div>`;return;}
  const max=Math.max(...entries.map(e=>e[1]));
  el.innerHTML=entries.map(([k,v])=>{
    const pct=max?Math.round(v/max*100):0;
    const label=unit==="%"?v+"%":unit==="يوم"?v+" يوم":fmtNum(v)+" "+unit;
    return`<div style="margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;font-size:.82rem;margin-bottom:4px">
        <span style="color:var(--text)">${esc(k)}</span>
        <span style="font-weight:700;color:var(--primary)">${esc(label)}</span>
      </div>
      <div style="background:var(--bg);border-radius:6px;height:10px;overflow:hidden">
        <div style="width:${pct}%;height:100%;background:var(--primary);border-radius:6px;transition:width .5s"></div>
      </div>
    </div>`;
  }).join("");
}

/* ══════════ تجميع المبالغ ══════════ */
function groupAmt(arr,fn){
  const out={};
  arr.forEach(r=>{const k=fn(r)||"-";out[k]=(out[k]||0)+reqVal(r);});
  return out;
}

/* ══════════ تصدير CSV ══════════ */
function exportReportCSV(){
  const all=STATE.requests;
  if(!all.length){toast("لا توجد بيانات للتصدير","err");return;}
  // نفس ترتيب أعمدة الشيت بالضبط (19 عمود)
  const headers=["م","الرقم الداخلي","رقم الوزارة","كود الخدمة","اسم الخدمة",
    "نوع الدعم","مقدم الطلب","الشركة","الدولة","اسم المعرض/الجهة",
    "عرض السعر","نوع العملة","مبلغ المطالبة","مبلغ الصرف",
    "حالة الطلب","تاريخ الطلب","تاريخ انتهاء الخدمة","الملاحظات","المرفقات","بيانات إضافية"];
  const rows=all.map((r,i)=>{
    const f=r.fields||{};
    const isExc=(r.serviceId==="exceptional"||/استثنائي|التحول الرقمي/.test(r.serviceName||""));
    const entity=normEntity((isExc&&r.entityName)?r.entityName:(r.entityName||f.supporting_entity||f.exhibition_name||""));
    return [
      i+1,
      r.refNo||"",
      r.ministryRef||"",
      r.code||"",
      r.serviceName||"",
      r.supportType||f.support_type||"",
      r.applicant||"",
      (f.company)||r.company||"",
      r.country||"",
      entity,
      parseFloat(r.priceOffer)||parseFloat(r.amount)||0,
      r.currency||f.currency||"ريال سعودي",
      parseFloat(r.claimAmount)||0,
      parseFloat(r.disbursed)||0,
      (STATUS_MAP[r.status]||STATUS_MAP.submitted).label,
      r.date||"",
      f.end_date||"",
      r.note||"",
      r.fileName||((r.fileLinks&&r.fileLinks.map(x=>x.name).join("، "))||""),
      JSON.stringify(f)
    ];
  });
  const csv="\uFEFF"+[headers,...rows].map(row=>row.map(c=>{ let v=String(c==null?"":c); if(typeof c==="string"&&/^[=+\-@\t\r]/.test(v)) v="'"+v; return `"${v.replace(/"/g,'""')}"`; }).join(",")).join("\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download="قاعدة_بيانات_المنصة_"+new Date().toISOString().slice(0,10)+".csv";
  document.body.appendChild(a);a.click();
  setTimeout(()=>{document.body.removeChild(a);URL.revokeObjectURL(url);},100);
  toast("✅ تم تصدير قاعدة البيانات بنفس تنسيق الشيت","ok");
}

function exportMyReportCSV(){
  const myReqs=STATE.requests.filter(r=>r.applicant===STATE.user);
  if(!myReqs.length){toast("لا توجد طلبات","err");return;}
  const headers=["رقم الطلب","الخدمة","الدولة","المبلغ","الحالة","التاريخ"];
  const rows=myReqs.map(r=>[r.refNo||"",r.serviceName||"",r.country||"",parseFloat(r.amount)||0,(STATUS_MAP[r.status]||STATUS_MAP.submitted).label,r.date||""]);
  const csv="\uFEFF"+[headers,...rows].map(row=>row.map(c=>{ let v=String(c==null?"":c); if(typeof c==="string"&&/^[=+\-@\t\r]/.test(v)) v="'"+v; return `"${v.replace(/"/g,'""')}"`; }).join(",")).join("\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download="طلباتي_"+new Date().toISOString().slice(0,10)+".csv";
  document.body.appendChild(a);a.click();
  setTimeout(()=>{document.body.removeChild(a);URL.revokeObjectURL(url);},100);
  toast("✅ تم تصدير طلباتك","ok");
}

/* ===== منحنى الزمن (سنوي/شهري) ===== */
/* نفس المنحنى يُرسم في التقارير وفي شاشة العرض (elId/mode/gid اختيارية) */
function renderTimeChart(elId,mode,gid){
  mode=mode||document.getElementById("timeChartMode").value||"year";
  gid=gid||"areaGrad";
  const el=document.getElementById(elId||"timeChart"); if(!el) return;
  if(!STATE.requests.length){
    el.innerHTML=`<div class="empty"><div class="ei">📈</div><p>لا توجد بيانات</p></div>`;
    return;
  }
  // تجميع حسب السنة أو الشهر
  const buckets={};
  STATE.requests.forEach(r=>{
    const d=r.date||"2024-01-01";
    const key=mode==="year"?d.substring(0,4):d.substring(0,7);
    if(!buckets[key]) buckets[key]={total:0,disbursed:0,amount:0};
    buckets[key].total++;
    if(r.status==="disbursed") buckets[key].disbursed++;
    buckets[key].amount+=parseFloat(r.amount)||0;
  });
  const keys=Object.keys(buckets).sort();
  if(!keys.length){ el.innerHTML='<div class="empty"><p>لا توجد بيانات</p></div>'; return; }
  const maxVal=Math.max(...keys.map(k=>buckets[k].total));
  // رسم SVG
  const w=Math.max(600,keys.length*100);
  const h=280, pad=40;
  const cw=w-pad*2, ch=h-pad*2;
  const xStep=keys.length>1?cw/(keys.length-1):0;
  const points=keys.map((k,i)=>{
    const x=pad+i*xStep;
    const y=h-pad-(buckets[k].total/maxVal)*ch;
    return {x,y,k,v:buckets[k].total,d:buckets[k].disbursed,a:buckets[k].amount};
  });
  // مسار المنحنى
  const linePath=points.map((p,i)=>(i===0?"M":"L")+p.x+","+p.y).join(" ");
  const areaPath=linePath+` L ${points[points.length-1].x},${h-pad} L ${points[0].x},${h-pad} Z`;
  // نقاط المعتمد
  const dPoints=points.map(p=>{
    const y=h-pad-(p.d/maxVal)*ch;
    return {x:p.x,y};
  });
  const dPath=dPoints.map((p,i)=>(i===0?"M":"L")+p.x+","+p.y).join(" ");
  // خطوط y-axis
  const ySteps=4;
  let yLines="";
  for(let i=0;i<=ySteps;i++){
    const y=pad+(ch/ySteps)*i;
    const val=Math.round(maxVal-(maxVal/ySteps)*i);
    yLines+=`<line x1="${pad}" y1="${y}" x2="${w-pad}" y2="${y}" stroke="var(--border)" stroke-width="1" opacity=".5"/>`;
    yLines+=`<text x="${pad-8}" y="${y+4}" font-size="10" fill="var(--text-soft)" text-anchor="end">${val}</text>`;
  }
  el.innerHTML=`
    <div style="overflow-x:auto">
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;min-width:${w}px;height:280px;display:block">
        <defs>
          <linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stop-color="var(--primary)" stop-opacity=".35"/>
            <stop offset="100%" stop-color="var(--primary)" stop-opacity="0"/>
          </linearGradient>
        </defs>
        ${yLines}
        <path d="${areaPath}" fill="url(#${gid})"/>
        <path d="${linePath}" fill="none" stroke="var(--primary)" stroke-width="3" stroke-linejoin="round"/>
        <path d="${dPath}" fill="none" stroke="var(--green)" stroke-width="2.5" stroke-dasharray="5,4" stroke-linejoin="round" opacity=".85"/>
        ${points.map((p,i)=>{
          const half=(xStep||80)/2;
          return `
          <g class="tc-pt" onclick="dashDrill('period','${dkey(p.k)}')">
            <rect x="${p.x-half}" y="${pad-10}" width="${half*2}" height="${ch+20}" fill="transparent"/>
            <circle cx="${p.x}" cy="${p.y}" r="6" fill="var(--card-solid)" stroke="var(--primary)" stroke-width="3"/>
            <circle cx="${dPoints[i].x}" cy="${dPoints[i].y}" r="4" fill="var(--green)"/>
            <text x="${p.x}" y="${h-pad+18}" font-size="11" font-weight="700" fill="var(--text)" text-anchor="middle">${esc(p.k)}</text>
            <text x="${p.x}" y="${p.y-12}" font-size="11" font-weight="800" fill="var(--primary)" text-anchor="middle">${p.v}</text>
            <title>${esc(p.k)} — ${p.v} طلب (اضغط للتفاصيل)</title>
          </g>`;
        }).join("")}
      </svg>
    </div>
    <div style="display:flex;gap:18px;justify-content:center;margin-top:12px;font-size:.82rem;color:var(--text-soft);flex-wrap:wrap">
      <span><span style="display:inline-block;width:14px;height:3px;background:var(--primary);vertical-align:middle;margin-left:6px"></span>إجمالي الطلبات</span>
      <span><span style="display:inline-block;width:14px;height:3px;background:var(--green);border-top:1.5px dashed var(--green);vertical-align:middle;margin-left:6px"></span>المعتمدة (تم الصرف)</span>
    </div>`;
}
function renderReportKpis(){
  const all=STATE.requests;
  const total=all.reduce((s,r)=>s+reqVal(r),0);
  const approved=all.filter(r=>r.status==="disbursed").length;
  const rate=all.length?Math.round(approved/all.length*100):0;
  document.getElementById("reportKpis").innerHTML=`
    ${kpiHTML("📋","إجمالي الطلبات",all.length,"b-green")}
    ${kpiHTML("💰","إجمالي المصروف",fmtMoney(total),"b-gold")}`;
}
function renderHomeKpis(){
  const isAdmin=STATE.role==="admin"||STATE.role==="reviewer";
  // الأدمن/المراجع يشوف كل الطلبات، اليوزر يشوف بس طلباته
  const all=isAdmin?STATE.requests:STATE.requests.filter(r=>r.applicant===STATE.user);
  const pending=all.filter(r=>r.status==="submitted"||r.status==="preliminary"||r.status==="review"||r.status==="returned").length;
  const approved=all.filter(r=>r.status==="disbursed").length;
  const firstLabel=isAdmin?"إجمالي الطلبات":"طلباتي";
  document.getElementById("homeKpis").innerHTML=`
    ${kpiHTML("📑",firstLabel,all.length,"b-green","gotoRequests('')")}
    ${kpiHTML("⏳","قيد المعالجة",pending,"b-gold","gotoRequests('pending')")}
    ${kpiHTML("✓","تم صرفها",approved,"b-blue","gotoRequests('disbursed')")}
    ${kpiHTML("📋","الخدمات المتاحة",SERVICES.length,"b-red","nav('services')")}`;
  renderHomeIncentiveDash();
  if(STATE.lang==="en") setTimeout(applyTranslation,0);
}
// الانتقال لسجل الطلبات مع فلتر حالة محدد
/* بطاقات الرئيسية: تعرض طلبات الفئة المضغوطة فقط في نافذة منبثقة */
function gotoRequests(filterType){
  const isAdmin=STATE.role==="admin"||STATE.role==="reviewer";
  const mine=isAdmin?(STATE.requests||[]):(STATE.requests||[]).filter(r=>r.applicant===STATE.user);
  const PENDING=["submitted","preliminary","review","returned"];
  let list=mine, title=isAdmin?"إجمالي الطلبات":"طلباتي";
  if(filterType==="pending"){ list=mine.filter(r=>PENDING.includes(r.status)); title="الطلبات قيد المعالجة"; }
  else if(filterType==="disbursed"){ list=mine.filter(r=>r.status==="disbursed"); title="الطلبات المصروفة"; }
  openDashDrill(title, sortNewestFirst(list), true);
}
function gotoRequestsPage(filterType){
  const isAdmin=STATE.role==="admin"||STATE.role==="reviewer";
  const page=isAdmin?"admin":"myrequests";
  nav(page);
  setTimeout(()=>{
    // تطبيق الفلتر حسب نوع البطاقة المضغوطة
    const filterEl=document.getElementById(isAdmin?"adminFilter":"myReqFilter");
    if(filterType==="pending"){
      // قيد المعالجة = نعرض submitted (نختار أول حالة معالجة، والمستخدم يقدر يغيّر)
      if(filterEl){ filterEl.value=""; }
      // نضع علامة بصرية: نعرض الكل لكن نمرّر للجدول
    } else if(filterType==="disbursed"){
      if(filterEl){ filterEl.value="disbursed"; }
    } else {
      if(filterEl){ filterEl.value=""; }
    }
    if(isAdmin) renderAdminTable(); else renderMyRequests();
    // تمرير ناعم للجدول
    const tbl=document.getElementById(isAdmin?"adminTable":"myReqTable");
    if(tbl) tbl.scrollIntoView({behavior:"smooth",block:"center"});
  },100);
}
function groupCount(fn,arr){
  const src=arr||STATE.requests;
  const m={}; src.forEach(r=>{const k=fn(r)||"-";m[k]=(m[k]||0)+1;});
  return Object.entries(m).sort((a,b)=>b[1]-a[1]);
}
function topCount(fn,n){return groupCount(fn).slice(0,n);}
function drawBarChart(elId,data,unit,drillType){
  const el=document.getElementById(elId);
  if(!data.length){el.innerHTML=`<div class="empty"><div class="ei">📊</div><p>لا توجد بيانات</p></div>`;return;}
  const max=Math.max(...data.map(d=>d[1]));
  el.innerHTML=`<div style="display:flex;flex-direction:column;gap:16px">`+
    data.map(([label,val])=>{
      const pct=Math.round(val/max*100);
      const click=drillType?` onclick="dashDrill('${drillType}','${dkey(label)}')" class="rep-bar-click" title="اضغط لعرض التفاصيل"`:"";
      return `<div${click}>
        <div style="display:flex;justify-content:space-between;margin-bottom:7px;font-size:.86rem">
          <span style="font-weight:600">${esc(label)}</span><b style="color:var(--primary);font-size:.95rem">${val}</b>
        </div>
        <div style="background:var(--bg2);border-radius:10px;height:16px;overflow:hidden;box-shadow:inset 0 2px 4px rgba(13,148,136,.1)">
          <div style="width:${pct}%;height:100%;background:var(--grad-primary);border-radius:10px;transition:width 1s cubic-bezier(.2,.8,.2,1);box-shadow:0 2px 8px rgba(45,212,191,.5), 0 1px 0 rgba(255,255,255,.4) inset"></div>
        </div>
      </div>`;
    }).join("")+`</div>`;
}

/* ============================================================
   أدوات مساعدة
   ============================================================ */
function kpiHTML(icon,label,val,cls,onClick){
  const clickAttr=onClick?`onclick="${onClick}" style="cursor:pointer" class="kpi-card ${cls} kpi-clickable"`:`class="kpi-card ${cls}"`;
  return `<div ${clickAttr}>
    <div class="ic">${kpiIco(icon)}</div>
    <div class="lbl">${esc(label)}</div>
    <div class="val">${val}</div>
    ${onClick?'<div class="kpi-hint">اضغط للتفاصيل ←</div>':''}
  </div>`;
}
function fmtMoney(v){
  const n=parseFloat(v)||0;
  return n.toLocaleString("en-US")+'<span class="cur-unit">ر.س</span>';
}
function toast(msg,type){
  const t=document.getElementById("toast");
  t.textContent=msg; t.className=type||"";
  t.classList.add("show");
  setTimeout(()=>t.classList.remove("show"),3000);
}



/* ============================================================
   📊 داشبورد الحوافز في الصفحة الرئيسية (الملاحظة 1 + 6 في العرض التقديمي)
   - الحوافز المكتسبة / تحت الدراسة / المعارض القادمة / توزيع كل شركة مع الحد المتبقي
   - فلاتر حسب السنة والشركة ونوع الحافز + تصدير Excel و PDF
   ============================================================ */
let _homeDashState = { year: String(new Date().getFullYear()), company: "", service: "" };

function getHomeDashRequests(){
  const isAdmin=(STATE.role==="admin"||STATE.role==="reviewer");
  const base=isAdmin?(STATE.requests||[]):(STATE.requests||[]).filter(r=>r.applicant===STATE.user);
  return base.filter(r=>{
    if(isClosed(r)) return false;
    if(_homeDashState.year && String(reqYearOf(r))!==String(_homeDashState.year)) return false;
    if(_homeDashState.company && String(r.company||"").trim()!==_homeDashState.company) return false;
    if(_homeDashState.service && svcKeyOf(r)!==_homeDashState.service) return false;
    return true;
  });
}

function expectedSarOf(r){
  const paid=parseFloat(r.disbursed)||0;
  if(r.status==="disbursed" && paid>0) return paid;
  const c=calcIncentiveFor(r, r.priceOffer||r.amount);
  if(c) return c.amount;
  const conv=toSAR(r.priceOffer||r.amount||0, r.currency||(r.fields&&r.fields.currency));
  return conv.sar;
}

function isUpcomingExhibition(r){
  if(svcKeyOf(r)!=="exhibition" || r.status==="disbursed" || isClosed(r)) return false;
  const sd=(r.fields&&r.fields.start_date)||"";
  if(!sd) return false;
  const dt=new Date(sd);
  if(isNaN(dt.getTime())) return false;
  const today=new Date(); today.setHours(0,0,0,0);
  return dt >= today;
}

function renderHomeIncentiveDash(){
  const wrap=document.getElementById("homeIncentiveDash");
  if(!wrap) return;
  const isAdmin=(STATE.role==="admin"||STATE.role==="reviewer");
  const allBase=isAdmin?(STATE.requests||[]):(STATE.requests||[]).filter(r=>r.applicant===STATE.user);

  const yearsSet=new Set([String(new Date().getFullYear())]);
  allBase.forEach(r=>yearsSet.add(String(reqYearOf(r))));
  const years=[...yearsSet].sort((a,b)=>b.localeCompare(a));

  const rows=getHomeDashRequests();
  const earnedList=rows.filter(r=>r.status==="disbursed");
  const reviewList=rows.filter(r=>["submitted","preliminary","review","returned"].includes(r.status));
  const upcomingList=rows.filter(isUpcomingExhibition);

  const earnedSum=earnedList.reduce((s,r)=>s+expectedSarOf(r),0);
  const reviewSum=reviewList.reduce((s,r)=>s+expectedSarOf(r),0);
  const upcomingSum=upcomingList.reduce((s,r)=>s+expectedSarOf(r),0);
  const totalSum=earnedSum+reviewSum;

  // تجميع حسب الشركة
  const compMap={};
  const compOrder=COMPANIES.filter(c=>c!=="أخرى");
  rows.forEach(r=>{
    const comp=(r.company||"غير محدد").trim();
    if(!compMap[comp]) compMap[comp]={ company:comp, earned:0, review:0, upcoming:0, exUsed:0, count:0, list:[] };
    const e=compMap[comp];
    e.count++; e.list.push(r);
    const val=expectedSarOf(r);
    if(r.status==="disbursed") e.earned+=val;
    else if(["submitted","preliminary","review","returned"].includes(r.status)) e.review+=val;
    if(isUpcomingExhibition(r)) e.upcoming+=val;
    if(svcKeyOf(r)==="exhibition") e.exUsed+=val;
  });

  const compRows=Object.values(compMap).sort((a,b)=>(b.earned+b.review)-(a.earned+a.review));
  const exCap=INCENTIVES.exhibition.cap;

  const yearOpts=`<option value="">كل السنوات</option>`+years.map(y=>`<option value="${y}" ${_homeDashState.year===y?"selected":""}>${y}</option>`).join("");
  const compOpts=`<option value="">كل الشركات</option>`+compOrder.map(c=>`<option value="${esc(c)}" ${_homeDashState.company===c?"selected":""}>${esc(c)}</option>`).join("");
  const svcOpts=`<option value="">كل أنواع الحوافز</option>`+SERVICES.filter(s=>s.id!=="exceptional").map(s=>`<option value="${s.id}" ${_homeDashState.service===s.id?"selected":""}>${esc(s.name)}</option>`).join("");

  const tblHtml=compRows.length ? compRows.map(c=>{
    const pct=Math.min(100, Math.round((c.exUsed/exCap)*100));
    const rem=Math.max(0, exCap - c.exUsed);
    const barCls=pct>=90?"danger":pct>=70?"warn":"";
    return `<tr class="clickable-row" onclick="openHomeDashDrill('company', ${jsArg(c.company)})">
      <td><b>${esc(c.company)}</b> <span style="font-size:.75rem;color:var(--text-soft)">(${c.count})</span></td>
      <td style="color:var(--green);font-weight:700">${fmtNum(c.earned)} ر.س</td>
      <td style="color:#d97706;font-weight:700">${fmtNum(c.review)} ر.س</td>
      <td style="color:#2563eb;font-weight:700">${fmtNum(c.upcoming)} ر.س</td>
      <td>
        <div style="font-size:.82rem;font-weight:700">${fmtNum(rem)} ر.س <span style="font-weight:500;color:var(--text-soft)">(${pct}% مستخدم)</span></div>
        <div class="inc-cap-bar"><div class="inc-cap-fill ${barCls}" style="width:${pct}%"></div></div>
      </td>
    </tr>`;
  }).join("") : `<tr><td colspan="5" style="text-align:center;color:var(--text-soft);padding:18px">لا توجد بيانات حوافز مطابقة للفلاتر الحالية</td></tr>`;

  wrap.innerHTML=`<div class="inc-dash-panel">
    <div class="inc-dash-head">
      <div>
        <h2>📊 داشبورد الحوافز المالية للمجموعة</h2>
        <div style="font-size:.8rem;color:var(--text-soft);margin-top:2px">القيم بالريال السعودي (ر.س) · اضغط على أي بطاقة أو شركة لعرض الطلبات المرتبطة</div>
      </div>
      <div class="inc-dash-filters">
        <select class="flt-select" onchange="_homeDashState.year=this.value;renderHomeIncentiveDash()">${yearOpts}</select>
        <select class="flt-select" onchange="_homeDashState.company=this.value;renderHomeIncentiveDash()">${compOpts}</select>
        <select class="flt-select" onchange="_homeDashState.service=this.value;renderHomeIncentiveDash()">${svcOpts}</select>
        <button class="btn btn-ghost" style="padding:7px 12px;font-size:.8rem" onclick="exportHomeDashCSV()">📥 Excel</button>
        <button class="btn btn-ghost" style="padding:7px 12px;font-size:.8rem" onclick="exportHomeDashPDF()">🖨️ PDF</button>
      </div>
    </div>
    <div class="inc-kpi-grid">
      <div class="inc-kpi-card k-earned" onclick="openHomeDashDrill('earned')">
        <div class="inc-kpi-lbl">✅ الحوافز المكتسبة (تم الصرف)</div>
        <div class="inc-kpi-val">${fmtNum(earnedSum)} <span style="font-size:.82rem;font-weight:600">ر.س</span></div>
        <div class="inc-kpi-sub">${earnedList.length} طلب مكتسب</div>
      </div>
      <div class="inc-kpi-card k-review" onclick="openHomeDashDrill('review')">
        <div class="inc-kpi-lbl">⏳ الحوافز تحت الدراسة</div>
        <div class="inc-kpi-val">${fmtNum(reviewSum)} <span style="font-size:.82rem;font-weight:600">ر.س</span></div>
        <div class="inc-kpi-sub">${reviewList.length} طلب قيد المعالجة</div>
      </div>
      <div class="inc-kpi-card k-upcoming" onclick="openHomeDashDrill('upcoming')">
        <div class="inc-kpi-lbl">🌍 حوافز المعارض القادمة</div>
        <div class="inc-kpi-val">${fmtNum(upcomingSum)} <span style="font-size:.82rem;font-weight:600">ر.س</span></div>
        <div class="inc-kpi-sub">${upcomingList.length} معرض قادم</div>
      </div>
      <div class="inc-kpi-card k-total" onclick="openHomeDashDrill('all')">
        <div class="inc-kpi-lbl">💰 إجمالي حوافز المجموعة</div>
        <div class="inc-kpi-val">${fmtNum(totalSum)} <span style="font-size:.82rem;font-weight:600">ر.س</span></div>
        <div class="inc-kpi-sub">${rows.length} إجمالي الطلبات النشطة</div>
      </div>
    </div>
    <div class="tbl-wrap">
      <table>
        <thead><tr>
          <th>الشركة</th>
          <th>الحوافز المكتسبة</th>
          <th>تحت الدراسة</th>
          <th>المعارض القادمة</th>
          <th>المتبقي من حد المعارض السنوي (1,000,000 ر.س)</th>
        </tr></thead>
        <tbody>${tblHtml}</tbody>
      </table>
    </div>
  </div>`;
}

function openHomeDashDrill(kind, company){
  const rows=getHomeDashRequests();
  let list=rows, title="طلبات الحوافز";
  if(kind==="earned"){ list=rows.filter(r=>r.status==="disbursed"); title="الحوافز المكتسبة (تم الصرف)"; }
  else if(kind==="review"){ list=rows.filter(r=>["submitted","preliminary","review","returned"].includes(r.status)); title="الحوافز تحت الدراسة"; }
  else if(kind==="upcoming"){ list=rows.filter(isUpcomingExhibition); title="حوافز المعارض القادمة"; }
  else if(kind==="company" && company){ list=rows.filter(r=>String(r.company||"").trim()===company); title="حوافز شركة: "+company; }
  openDashDrill(title, sortNewestFirst(list), true);
}

function exportHomeDashCSV(){
  downloadRequestsCSV(getHomeDashRequests(), "incentives_dashboard_"+(_homeDashState.year||"all")+".csv");
}
function exportHomeDashPDF(){
  printRequestsTablePDF(getHomeDashRequests(), "تقرير داشبورد الحوافز المالية"+(_homeDashState.year?" ("+_homeDashState.year+")":""));
}

/* ============================================================
   🖥️ شاشة العرض الكبيرة (Dashboard) مع تحديث تلقائي
   ============================================================ */
let _dashTimer=null, _dashClockTimer=null, _dashLastTotal=-1;
function openDashboard(){
  document.getElementById("dashLogo").src=LOGO;
  document.getElementById("dashSaudi").src=SAUDI_LOGO;
  document.getElementById("dashboardScreen").classList.add("show");
  _dashLastTotal=-1;
  renderDashboard();
  updateDashClock();
  // ساعة حية
  if(_dashClockTimer)clearInterval(_dashClockTimer);
  _dashClockTimer=setInterval(updateDashClock,1000);
  // مراقبة التغيّرات كل ثانيتين (تحديث تلقائي فوري)
  if(_dashTimer)clearInterval(_dashTimer);
  let inFlight=false;
  _dashTimer=setInterval(()=>{
    if(document.hidden||inFlight) return;   // لا طلبات والتبويب مخفي أو طلب سابق لم يرجع
    if(!SHEET_API.includes("PUT_YOUR")){
      inFlight=true;
      jsonp("list",{},(res)=>{
        inFlight=false;
        if(res&&res.ok&&res.data){
          mergeSheet(res.data); saveRequests(); _lastFetch=Date.now();
          renderDashboard();
        }
      });
    } else {
      renderDashboard();
    }
  },30000);   // كل 30 ثانية (كان كل ثانيتين ويستنزف حصة Apps Script)
}
function closeDashboard(){
  document.getElementById("dashboardScreen").classList.remove("show");
  if(_dashTimer){clearInterval(_dashTimer);_dashTimer=null;}
  if(_dashClockTimer){clearInterval(_dashClockTimer);_dashClockTimer=null;}
}
function updateDashClock(){
  const now=new Date();
  const loc=STATE.lang==="en"?"en-US":"ar-SA";
  document.getElementById("dashTime").textContent=now.toLocaleTimeString(loc,{hour:"2-digit",minute:"2-digit",second:"2-digit"});
  document.getElementById("dashDate").textContent=now.toLocaleDateString(loc,{weekday:"long",year:"numeric",month:"long",day:"numeric"});
}
/* شاشة العرض: كل اللوحات تعرض الطلبات المصروفة فقط؛ الدائرة (توزيع الحالات) وحدها تعرض كل الحالات */
function dashDone(list){ return (list||[]).filter(r=>r.status==="disbursed"); }
function renderDashboard(){
  const everything=STATE.requests;
  const all=dashDone(everything);
  const total=all.length;
  const disb=r=>parseFloat(r.disbursed)||0;             // مبلغ الصرف الفعلي (عمود M)
  // الجهة الداعمة: لو الطلب استثنائي تُقرأ من "اسم المعرض/الجهة" (عمود J)،
  // لأن هناك الجهة الفعلية (مدن/صندوق...). غير ذلك من "نوع الدعم" (عمود F).
  const stype=r=>{
    const excp = r.serviceId==="exceptional" || /استثنائي|التحول الرقمي/.test(r.serviceName||"");
    if(excp){
      const j=(r.entityName||"").toString().trim();
      if(j) return j;
    }
    return (r.supportType||"").toString().trim();
  };

  // تصنيف الجهة بنفس منطق reqEntity (الجهة من الإكسل، الصادرات لها الأولوية)
  const isHRDF=r=>/الموارد البشرية/.test(reqEntity(r));
  const isExports=r=>/تنمية الصادرات/.test(reqEntity(r));
  // استثنائي = كل ما ليس صادرات وليس HRDF (مدن، منشآت، وزارة الصناعة، GOSI...)
  const isExceptional=r=> !isHRDF(r) && !isExports(r);
  const sumBy=(list,fn)=>list.reduce((s,r)=>s+fn(r),0);

  // المرفوضة لا تُحتسب في أي مبلغ
  const notRejected=all.filter(r=>!isClosed(r));
  const exportsList=notRejected.filter(isExports), excList=notRejected.filter(isExceptional), hrdfList=notRejected.filter(isHRDF);
  // كل البطاقات: مبلغ الصرف الفعلي (المصروف)
  const disbAmt=r=>parseFloat(r.disbursed)||0;
  // HRDF/الاستثنائي: مبلغ الصرف، وإن فرغ فعرض السعر (يمنع ظهور صفر)
  const reqAmount=r=>(parseFloat(r.disbursed)||0)||(parseFloat(r.priceOffer)||parseFloat(r.amount)||0);
  const exportsDisb=sumBy(exportsList,reqVal);
  // كل البطاقات = المصروف الفعلي فقط (reqVal) — توحيد مع سياسة المنصة، فمجموع البطاقات الثلاث = الإجمالي
  const excDisb=sumBy(excList,reqVal);
  const hrdfDisb=sumBy(hrdfList,reqVal);

  // اكتشاف تغيّر العدد للفلاش
  const changed=(_dashLastTotal!==-1 && total!==_dashLastTotal);
  _dashLastTotal=total;

  // البطاقات (RTL: يمين←يسار): صرف الصادرات · استثنائي · HRDF · إجمالي الطلبات
  document.getElementById("dashKpis").innerHTML=`
    ${dashKpi(`<img src="${EXPORTS_ICON}" alt="الصادرات" style="height:100%;width:auto;object-fit:contain">`,"إجمالي مبلغ الصرف للصادرات",dashMoney(exportsDisb),
        `${exportsList.length} طلب صادرات`,"t2 logo-kpi",changed,"exports")}
    ${dashKpi("⭐","إجمالي مبالغ الدعم الاستثنائي",dashMoney(excDisb),
        `${excList.length} طلب استثنائي`,"t3",changed,"exceptional")}
    ${dashKpi(`<img src="${HRDF_ICON}" alt="صندوق تنمية الموارد البشرية" style="height:100%;width:auto;object-fit:contain">`,"صندوق تنمية الموارد البشرية",dashMoney(hrdfDisb),
        `${hrdfList.length} طلب عبر الصندوق`,"t4 logo-kpi",changed,"hrdf")}
    ${dashKpi("💰","إجمالي المبالغ",dashMoney(sumBy(all,reqVal)),
        `المبلغ المصروف الفعلي`,"t1",changed,"all")}`;

  // توزيع الحالات
  renderDashStatus(everything);
  // الجهات الداعمة (نوع الدعم) + إجمالي مبلغ الصرف لكل جهة
  // الجهات الداعمة: تجميع حسب اسم الجهة الفعلي من عمود "نوع الدعم" (هيئة تنمية الصادرات / مدن / HRDF)
  renderDashSupport(all,disb,stype);
  // حسب نوع الحافز — عدد الطلبات لكل خدمة (الشكل الأصلي)
  renderDashList("dashType",groupBy(all,r=>r.serviceName),"📂","#f0b429","service");
  // المبالغ حسب نوع الحافز (جديد)
  renderDashTypeAmount(all);
  // نمو المبالغ سنوياً (جديد — بدل أعلى الطلبات قيمةً)
  renderDashGrowth(all);
  // منحنى السنوات
  // منحنى الطلبات عبر الزمن (كل الطلبات + المصروفة) — نفس منحنى صفحة التقارير
  renderTimeChart("dashYearChart","year","dashAreaGrad");
  if(STATE.lang==="en") setTimeout(applyTranslation,0);
}


/* قيمة الطلب الموحّدة للمبالغ = المبلغ المصروف فعلياً (صف M)، بدون المرفوضة/اليدوية.
   كل لوحات الداشبورد (النمو، حسب النوع، الجهات) تعكس الصرف الفعلي فقط. */
function reqVal(r){
  if(isClosed(r)) return 0;
  return parseFloat(r.disbursed)||0;
}

/* المبالغ حسب نوع الحافز (أشرطة أفقية) */
function renderDashTypeAmount(all){
  const el=document.getElementById("dashTypeAmount");
  if(!el) return;
  const m={};
  all.forEach(r=>{ const v=reqVal(r); if(v<=0)return; const k=(r.serviceName||"غير محدد").toString().trim(); m[k]=(m[k]||0)+v; });
  const data=Object.entries(m).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
  if(!data.length){el.innerHTML=`<div class="empty" style="padding:20px"><p>لا توجد بيانات</p></div>`;return;}
  renderDashList("dashTypeAmount",data,"💵","#1a7e42","service");
}

/* نمو المبالغ سنوياً (أعمدة عمودية مع نسبة النمو) */
function renderDashGrowth(all){
  const el=document.getElementById("dashGrowth");
  if(!el) return;
  const buckets={};
  all.forEach(r=>{ const v=reqVal(r); if(v<=0)return; const y=(r.date||"").toString().substring(0,4)||"—"; buckets[y]=(buckets[y]||0)+v; });
  const keys=Object.keys(buckets).filter(k=>k!=="—").sort();
  if(!keys.length){el.innerHTML=`<div class="empty" style="padding:20px"><p>لا توجد بيانات</p></div>`;return;}
  const max=Math.max(...keys.map(k=>buckets[k]));
  const grads=[["#1a7e42","#0f5e30"],["#29c1cf","#1a8e99"],["#f0b429","#c98f12"],["#5b8def","#3a63c4"],["#9b59b6","#7a3f94"],["#e67e22","#c0611a"],["#2ecc71","#1f9850"]];
  const bars=keys.map((k,i)=>{
    const v=buckets[k];
    const prev=i>0?buckets[keys[i-1]]:0;
    const g=grads[i%grads.length];
    const h=Math.max(6,Math.round(v/max*100));
    let growth="";
    if(prev>0){ const pct=Math.round((v-prev)/prev*100); const up=pct>=0; growth=`<div style="font-size:.62rem;font-weight:700;color:${up?'#1a9e52':'#c0392b'}">${up?'▲':'▼'} ${Math.abs(pct)}%</div>`; }
    return `<div class="tv-bar-col" title="${esc(k)}: ${fmtNum(v)} ر.س" onclick="dashDrill('year','${dkey(k)}')">
      <div class="tv-bar-val">${fmtNum(Math.round(v/1000))}k</div>
      ${growth}
      <div class="tv-bar" style="height:${h}%;background:linear-gradient(180deg,${g[0]},${g[1]})"></div>
      <div class="tv-bar-lbl">${esc(k)}</div>
    </div>`;
  }).join("");
  el.innerHTML=`<div class="tv-bars">${bars}</div>`;
}

/* تجميع مع جمع قيمة (بدل العدّ) — يرجّع [label,total] مرتّبة تنازلياً */

function groupBySum(arr,keyFn,valFn){
  const m={};
  arr.forEach(r=>{const k=keyFn(r)||"-"; m[k]=(m[k]||0)+(valFn(r)||0);});
  return Object.entries(m).filter(([k,v])=>v>0).sort((a,b)=>b[1]-a[1]);
}

/* لوحة الجهات الداعمة: كل جهة (نوع دعم) + عدد الطلبات + إجمالي مبلغ الصرف */
function renderDashSupport(all,disb,stype){
  const el=document.getElementById("dashSupport");
  if(!el) return;
  const m={};
  all.filter(r=>!isClosed(r)).forEach(r=>{
    const k=supportKey(r);   // نفس تصنيف reqEntity (الخدمات العشر = هيئة تنمية الصادرات دائماً)
    if(!k || k==="غير محدد") return;
    if(!m[k]) m[k]={count:0,sum:0};
    m[k].count++;
    m[k].sum+=reqVal(r);
  });
  const rows=Object.entries(m).sort((a,b)=>b[1].sum-a[1].sum || b[1].count-a[1].count);
  const totalSum=rows.reduce((s,[,v])=>s+v.sum,0);
  if(totalSum===0 && rows.every(([k])=>k==="غير محدد")){
    el.innerHTML=`<div class="empty" style="padding:22px;text-align:center"><div class="ei">🤝</div><p>لم تُعبّأ مبالغ الصرف بعد</p></div>`;
    return;
  }
  const maxSum=Math.max(1,...rows.map(([,v])=>v.sum));
  el.innerHTML=rows.map(([name,v],i)=>{
    const pct=Math.round(v.sum/maxSum*100);
    const short=name.length>26?name.substring(0,26)+"…":name;
    return `<div class="dash-stat-row" onclick="dashDrill('entity','${dkey(name)}')">
      <span class="dsr-label" title="${esc(name)}">${esc(short)} <span style="color:var(--text-soft);font-size:.75rem">(${v.count})</span></span>
      <div class="dash-bar-track"><div class="dash-bar-fill c${i%7}" style="width:${pct}%"></div></div>
      <span class="dsr-val">${v.sum>0?fmtNum(v.sum):""}</span>
    </div>`;
  }).join("");
}
function dashMoney(n){
  return `${fmtNum(n)}<span class="dk-cur">ريال</span>`;
}
function dashKpi(ic,lbl,val,sub,cls,flash,drill){
  const click=drill?` onclick="dashDrill('${drill}','x')"`:"";
  return `<div class="dash-kpi"${click}>
    <div class="dk-ic ${cls}">${ic}</div>
    <div class="dk-lbl">${esc(lbl)}</div>
    <div class="dk-val ${flash?'flash':''}">${val}</div>
    <div class="dk-sub">${sub}</div>
  </div>`;
}
function fmtNum(n){return Math.round(n).toLocaleString("en-US");}
function groupBy(arr,fn){
  const m={}; arr.forEach(r=>{const k=fn(r)||"-";m[k]=(m[k]||0)+1;});
  return Object.entries(m).sort((a,b)=>b[1]-a[1]);
}
/* ألوان الحالات في الحلقة الدائرية */
const DASH_STATUS_COLORS = {
  submitted:   "#3b82f6",
  preliminary: "#f59e0b",
  review:      "#8b5cf6",
  returned:    "#f97316",
  disbursed:   "#10b981",
  manual:      "#b45309",
  rejected:    "#dc2626"
};

function renderDashStatus(all){
  const order=["submitted","preliminary","review","returned","disbursed","manual"];   // بدون "رفض"
  const counts={}; all.forEach(r=>{counts[r.status]=(counts[r.status]||0)+1;});
  const total=all.length;
  const el=document.getElementById("dashStatus");

  // بناء بيانات الشرائح
  const rows=order.map(st=>{
    const sm=STATUS_MAP[st]; if(!sm)return null;
    const c=counts[st]||0;
    let lbl=sm.label.split(" - ")[0];
    if(STATE.lang==="en"&&typeof tr==="function") lbl=tr(sm.label).split(" - ")[0];
    return {st, lbl, icon:sm.icon, count:c,
            pct: total? (c/total*100) : 0,
            color: DASH_STATUS_COLORS[st]||"var(--primary)"};
  }).filter(r=>r&&r.count>0);   // نخفي الحالات الصفرية

  if(!total){
    el.innerHTML=`<div class="empty" style="padding:26px;text-align:center"><div class="ei">📋</div><p>لا توجد بيانات</p></div>`;
    return;
  }

  // رسم الحلقة: كل شريحة قوس على محيط الدائرة
  const R=62, C=2*Math.PI*R;
  let offset=0, segs="";
  rows.forEach(r=>{
    if(r.count<=0) return;
    const len=C*(r.pct/100);
    segs+=`<circle class="dd-seg" cx="80" cy="80" r="${R}" fill="none" style="cursor:pointer"
             onclick="dashDrill('status','${dkey(r.st)}')"
             stroke="${r.color}" stroke-width="20" stroke-linecap="butt"
             stroke-dasharray="${len.toFixed(2)} ${(C-len).toFixed(2)}"
             stroke-dashoffset="${(-offset).toFixed(2)}"><title>${r.lbl}: ${r.count}</title></circle>`;
    offset+=len;
  });

  const legend=rows.map(r=>`
    <div class="dl-row${r.count?"":" zero"}" title="${r.lbl}" onclick="dashDrill('status','${dkey(r.st)}')">
      <span class="dl-dot" style="background:${r.color}"></span>
      <span class="dl-name">${r.icon} ${r.lbl}</span>
      <span class="dl-val">${r.count}</span>
      <span class="dl-pct">${Math.round(r.pct)}%</span>
    </div>`).join("");

  el.innerHTML=`
    <div class="dash-donut-wrap">
      <div class="dash-donut">
        <svg viewBox="0 0 160 160">
          <circle cx="80" cy="80" r="${R}" fill="none" stroke="var(--bg2)" stroke-width="20"/>
          ${segs}
        </svg>
        <div class="dash-donut-center">
          <div class="ddc-num">${total}</div>
          <div class="ddc-lbl">إجمالي الطلبات</div>
        </div>
      </div>
      <div class="dash-legend">${legend}</div>
    </div>`;
}
function renderDashList(elId,data,icon,color,drillType){
  const el=document.getElementById(elId);
  if(!data.length){el.innerHTML=`<div class="empty" style="padding:20px"><p>لا توجد بيانات</p></div>`;return;}
  const max=Math.max(...data.map(d=>d[1]));
  const sum=data.reduce((s,d)=>s+d[1],0);
  const grad=color?`linear-gradient(90deg,${color},${color}99)`:null;
  el.innerHTML=data.map(([label,val],i)=>{
    const pct=max?Math.round(val/max*100):0;
    const share=sum?Math.round(val/sum*100):0;
    const lbl=(STATE.lang==="en"&&typeof tr==="function")?tr(label):label;
    const short=lbl.length>26?lbl.substring(0,26)+"…":lbl;
    const barStyle=grad?`width:${pct}%;background:${grad}`:`width:${pct}%`;
    const click=drillType?` onclick="dashDrill('${drillType}','${dkey(label)}')"`:"";
    return `<div class="dash-stat-row"${click}>
      <span class="dsr-label" title="${esc(lbl)}">${esc(short)}</span>
      <div class="dash-bar-track"><div class="dash-bar-fill c${i%7}" style="${barStyle}"></div></div>
      <span class="dsr-val">${fmtNum(val)} <span style="color:var(--text-soft);font-weight:500;font-size:.78rem">(${share}%)</span></span>
    </div>`;
  }).join("");
}

/* ترميز آمن لمفاتيح التنقيب داخل onclick (يهرّب حتى علامة الاقتباس المفردة) */
function dkey(v){ return encodeURIComponent(String(v==null?"":v)).replace(/'/g,"%27"); }

/* مفتاح الجهة الداعمة لطلب (نفس منطق لوحة الجهات) */
function supportKey(r){ return reqEntity(r)||"غير محدد"; }

/* فتح مودال التنقيب: يعرض الطلبات المطابقة للفئة المضغوطة */
function dashDrill(type,encKey){
  const key=decodeURIComponent(encKey);
  const onDash=document.getElementById("dashboardScreen").classList.contains("show");
  const all=(onDash&&type!=="status"&&type!=="period")?dashDone(STATE.requests):(STATE.requests||[]);
  let list=[], title=key;
  if(type==="service"){ list=all.filter(r=>(r.serviceName||"")===key); title="الخدمة: "+key; }
  else if(type==="entity"){ list=all.filter(r=>!isClosed(r)&&supportKey(r)===key); title="الجهة الداعمة: "+key; }
  else if(type==="year"){ list=all.filter(r=>(r.date||"").toString().substring(0,4)===key); title="سنة "+key; }
  // فترة: سنة (2026) أو شهر (2026-01) حسب وضع المنحنى
  else if(type==="period"){ const n=key.length; list=all.filter(r=>(r.date||"").toString().substring(0,n)===key); title=(n===4?"سنة ":"شهر ")+key; }
  else if(type==="status"){ list=all.filter(r=>r.status===key); const lbl=(STATUS_MAP[key]||{}).label||key; title="الحالة: "+lbl; }
  else if(type==="statusLabel"){ list=all.filter(r=>((STATUS_MAP[r.status]||STATUS_MAP.submitted).label)===key); title="الحالة: "+key; }
  else if(type==="country"){ list=all.filter(r=>(r.country||"-")===key); title="الدولة: "+key; }
  else if(type==="company"){ list=all.filter(r=>(((r.fields&&r.fields.company)||r.company||"-"))===key); title="الشركة: "+key; }
  else if(type==="exports"){ list=all.filter(r=>!isClosed(r)&&/تنمية الصادرات/.test(reqEntity(r))); title="طلبات الصادرات"; }
  else if(type==="hrdf"){ list=all.filter(r=>!isClosed(r)&&/الموارد البشرية/.test(reqEntity(r))); title="طلبات صندوق تنمية الموارد البشرية"; }
  else if(type==="exceptional"){ list=all.filter(r=>!isClosed(r)&&!/تنمية الصادرات/.test(reqEntity(r))&&!/الموارد البشرية/.test(reqEntity(r))); title="الدعم الاستثنائي"; }
  else if(type==="all"){ list=all.filter(r=>!isClosed(r)); title="جميع المبالغ"; }
  openDashDrill(title, list);
}

function openDashDrill(title, list, clickable){
  document.getElementById("dashDrillTitle").textContent=title+" ("+list.length+")";
  const body=document.getElementById("dashDrillBody");
  if(!list.length){ body.innerHTML=`<div class="empty" style="padding:30px;text-align:center"><div class="ei">📭</div><p>لا توجد طلبات</p></div>`; }
  else{
    // ترتيب تنازلي بالمبلغ
    const sorted=clickable?list.slice():list.slice().sort((a,b)=>reqVal(b)-reqVal(a));
    const totalAmt=sorted.reduce((s,r)=>s+reqVal(r),0);
    const rows=sorted.map(r=>{
      const st=STATUS_MAP[r.status]||STATUS_MAP.submitted;
      const v=reqVal(r);
      return `<div class="dd-row${clickable?" dd-click":""}"${clickable?` onclick="closeDashDrill();viewDetail(${jsArg(r.id)})" title="اضغط لعرض التفاصيل"`:""}>
        <div class="dd-main">
          <b>${esc(r.refNo||"-")} — ${esc(r.company||"-")}</b>
          <span>${esc(r.serviceName||"")} · ${clickable?stBadge(r):`<span class="badge ${st.badge}" style="font-size:.68rem;padding:1px 7px">${st.label}</span>`}</span>
        </div>
        <div class="dd-amt">${v>0?fmtNum(v)+" ر.س":""}</div>
      </div>`;
    }).join("");
    body.innerHTML=`<div class="dd-sum"><span>عدد الطلبات: ${sorted.length}</span>${totalAmt>0?`<span>الإجمالي: ${fmtNum(totalAmt)} ر.س</span>`:""}</div>${rows}`;
  }
  document.getElementById("dashDrill").classList.add("show");
}
function closeDashDrill(){ document.getElementById("dashDrill").classList.remove("show"); }
function renderDashYearChart(all){
  const el=document.getElementById("dashYearChart");
  if(!all.length){el.innerHTML=`<div class="empty"><div class="ei">📈</div><p>لا توجد بيانات</p></div>`;return;}
  const buckets={};
  all.forEach(r=>{
    const y=(r.date||"2024").substring(0,4);
    if(!buckets[y])buckets[y]={total:0,disbursed:0};
    buckets[y].total++;
    if(r.status==="disbursed")buckets[y].disbursed++;
  });
  const keys=Object.keys(buckets).sort();
  const maxVal=Math.max(...keys.map(k=>buckets[k].total));
  const w=Math.max(560,keys.length*90), h=240, pad=36;
  const cw=w-pad*2, ch=h-pad*2;
  const xStep=keys.length>1?cw/(keys.length-1):0;
  const pts=keys.map((k,i)=>({x:pad+i*xStep,y:h-pad-(buckets[k].total/maxVal)*ch,k,v:buckets[k].total,d:buckets[k].disbursed}));
  const dpts=pts.map(p=>({x:p.x,y:h-pad-(p.d/maxVal)*ch}));
  const linePath=pts.map((p,i)=>(i===0?"M":"L")+p.x+","+p.y).join(" ");
  const areaPath=linePath+` L ${pts[pts.length-1].x},${h-pad} L ${pts[0].x},${h-pad} Z`;
  const dPath=dpts.map((p,i)=>(i===0?"M":"L")+p.x+","+p.y).join(" ");
  let yl="";
  for(let i=0;i<=4;i++){const y=pad+(ch/4)*i;yl+=`<line x1="${pad}" y1="${y}" x2="${w-pad}" y2="${y}" stroke="var(--border)" stroke-width="1" opacity=".4"/>`;}
  el.innerHTML=`<div style="overflow-x:auto"><svg viewBox="0 0 ${w} ${h}" style="width:100%;min-width:${w}px;height:240px;display:block">
    <defs><linearGradient id="dashArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="var(--primary)" stop-opacity=".3"/><stop offset="100%" stop-color="var(--primary)" stop-opacity="0"/></linearGradient></defs>
    ${yl}
    <path d="${areaPath}" fill="url(#dashArea)"/>
    <path d="${linePath}" fill="none" stroke="var(--primary)" stroke-width="3" stroke-linejoin="round"/>

    ${pts.map((p,i)=>`<circle cx="${p.x}" cy="${p.y}" r="5" fill="var(--card-solid)" stroke="var(--primary)" stroke-width="3"/>

      <text x="${p.x}" y="${h-pad+18}" font-size="11" font-weight="700" fill="var(--text)" text-anchor="middle">${esc(p.k)}</text>
      <text x="${p.x}" y="${p.y-10}" font-size="11" font-weight="800" fill="var(--primary)" text-anchor="middle">${p.v}</text>`).join("")}
  </svg></div>
`;
}


function printMyReport(){
  const my=STATE.requests.filter(r=>r.applicant===STATE.user);
  if(!my.length){toast("لا توجد طلبات","err");return;}
  const money=n=>(parseFloat(n)||0).toLocaleString("en-US")+" ر.س";
  const totalOffer=my.reduce((s,r)=>s+(parseFloat(r.priceOffer)||parseFloat(r.amount)||0),0);
  const totalDisb=my.reduce((s,r)=>s+(parseFloat(r.disbursed)||0),0);
  const disbursedCount=my.filter(r=>r.status==="disbursed").length;
  const rowsHtml=my.map((r,i)=>{
    const st=(STATUS_MAP[r.status]||STATUS_MAP.submitted).label;
    return `<tr>
      <td>${i+1}</td>
      <td>${esc(r.refNo||"")}</td>
      <td>${esc(r.serviceName||"")}</td>
      <td>${esc((r.fields&&r.fields.company)||r.company||"")}</td>
      <td>${money(r.priceOffer||r.amount)}</td>
      <td>${parseFloat(r.disbursed)>0?money(r.disbursed):"—"}</td>
      <td>${st}</td>
      <td>${esc(fmtDate(r.date)||"")}</td>
    </tr>`;
  }).join("");
  const now=new Date().toLocaleDateString("ar-SA",{year:"numeric",month:"long",day:"numeric"});
  const html=`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
  <title>تقرير طلباتي - ${esc(STATE.user)}</title>
  <style>
    body{font-family:'Sakkal Majalla','Traditional Arabic','Segoe UI',Tahoma,sans-serif;font-size:17px;padding:30px;color:#1c2b25}
    .head{text-align:center;border-bottom:3px solid #2c2660;padding-bottom:16px;margin-bottom:20px}
    .head h1{color:#2c2660;margin:0 0 6px}
    .head p{color:#666;margin:2px 0;font-size:14px}
    .cards{display:flex;gap:14px;margin:20px 0}
    .card{flex:1;background:#f4f6f5;border:1px solid #dce3df;border-radius:10px;padding:14px;text-align:center}
    .card .v{font-size:1.5rem;font-weight:800;color:#2c2660}
    .card .l{font-size:.8rem;color:#666;margin-top:4px}
    table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}
    th,td{border:1px solid #dce3df;padding:8px;text-align:center}
    th{background:#2c2660;color:#fff}
    tr:nth-child(even){background:#f8faf9}
    .foot{margin-top:24px;text-align:center;color:#999;font-size:12px;border-top:1px solid #eee;padding-top:12px}
    @media print{.noprint{display:none}}
  </style></head><body>
  <div class="head">
    <h1>تقرير طلبات الحوافز</h1>
    <p>مجموعة بحرة للكهرباء — هيئة تنمية الصادرات</p>
    <p><b>منشئ الطلبات:</b> ${esc(STATE.user)} &nbsp;|&nbsp; <b>التاريخ:</b> ${now}</p>
  </div>
  <div class="cards">
    <div class="card"><div class="v">${my.length}</div><div class="l">إجمالي طلباتي</div></div>
    <div class="card"><div class="v">${disbursedCount}</div><div class="l">تم صرفها</div></div>
    <div class="card"><div class="v">${money(totalOffer)}</div><div class="l">إجمالي عروض الأسعار</div></div>
    <div class="card"><div class="v">${money(totalDisb)}</div><div class="l">إجمالي المصروف</div></div>
  </div>
  <table>
    <thead><tr><th>م</th><th>رقم الطلب</th><th>الخدمة</th><th>الشركة</th><th>عرض السعر</th><th>مبلغ الصرف</th><th>الحالة</th><th>التاريخ</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="foot">تقرير تلقائي من منصة دعم الحوافز — ${now}</div>
  <div class="noprint" style="text-align:center;margin-top:20px">
    <button onclick="window.print()" style="background:#2c2660;color:#fff;border:0;padding:10px 24px;border-radius:8px;cursor:pointer;font-size:15px">🖨️ طباعة / حفظ PDF</button>
  </div>
  </body></html>`;
  const w=window.open("","_blank");
  if(!w){ toast("المتصفح منع النافذة المنبثقة — اسمح بها لعرض التقرير","err"); return; }
  w.document.write(html); w.document.close();
  toast("✅ تم إنشاء تقرير طلباتك","ok");
}

function printRequestReport(id){
  const r=findReq(id); if(!r)return;
  const s=SERVICES.find(x=>x.id===r.serviceId);
  const st=STATUS_MAP[r.status]||STATUS_MAP.submitted;
  let rows="";
  if(s){
    for(const f of s.fields){
      if(f.t==="file")continue;
      const v=(r.fields||{})[f.k]||"-";
      rows+=`<tr><td class="lbl">${f.l}</td><td>${esc(v||"-")}</td></tr>`;
    }
  }
  if(r.fileName)rows+=`<tr><td class="lbl">المرفقات</td><td>${esc(r.fileName)}</td></tr>`;
  const win=window.open("","_blank"); if(!win){ toast("المتصفح منع النافذة المنبثقة — اسمح بها لعرض التقرير","err"); return; }
  win.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>تقرير الطلب ${esc(r.refNo)}</title>
  <style>
    body{font-family:'Sakkal Majalla','Traditional Arabic','Segoe UI',Tahoma,Arial;font-size:17px;padding:40px;color:#0a2a28;background:#fff}
    .head{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #2c2660;padding-bottom:20px;margin-bottom:24px}
    .head img{height:50px}
    .logos{display:flex;align-items:center;gap:16px}
    .sep{width:1.5px;height:40px;background:#ccc}
    h1{color:#2c2660;font-size:1.5rem;margin:0}
    .meta{color:#666;font-size:.9rem;margin-top:4px}
    .status{display:inline-block;padding:6px 16px;border-radius:20px;font-weight:700;font-size:.85rem;margin:16px 0}
    .s-green{background:#dcfce7;color:#15803d}.s-red{background:#fee2e2;color:#b91c1c}.s-amber{background:#fef3c7;color:#b45309}.s-blue{background:#dbeafe;color:#1d4ed8}
    table{width:100%;border-collapse:collapse;margin-top:10px}
    td{padding:12px 14px;border-bottom:1px solid #e5e5e5;font-size:.92rem}
    .lbl{color:#666;font-weight:600;width:42%;background:#f7faf9}
    .foot{margin-top:30px;padding-top:16px;border-top:1px solid #e5e5e5;color:#999;font-size:.8rem;text-align:center}
    .note{background:#f7faf9;padding:14px;border-radius:8px;margin-top:16px;border-right:3px solid #2c2660}
    @media print{.no-print{display:none}}
  </style></head><body>
  <div class="head">
    <div class="logos"><img src="${LOGO}"><div class="sep"></div><img src="${SAUDI_LOGO}"></div>
    <div style="text-align:left"><h1>تقرير طلب حافز</h1><div class="meta">رقم الطلب: ${esc(r.refNo)}</div></div>
  </div>
  <h2 style="color:#0a2a28">${esc(r.serviceName)}</h2>
  <span class="status ${st.badge==='green'?'s-green':st.badge==='red'?'s-red':st.badge==='blue'?'s-blue':'s-amber'}">${st.label}</span>
  <table>
    <tr><td class="lbl">مقدم الطلب</td><td>${esc(r.applicant)}</td></tr>
    <tr><td class="lbl">تاريخ التقديم</td><td>${esc(r.date)}</td></tr>
    <tr><td class="lbl">العملة</td><td>${esc(r.currency||'ريال سعودي')}</td></tr>
    ${rows}
  </table>
  ${r.note?`<div class="note"><b>ملاحظة:</b> ${esc(r.note)}</div>`:''}
  <div class="foot">منصة خدمات دعم الحوافز — بحرة | تم إنشاء التقرير بتاريخ ${new Date().toLocaleDateString('ar-SA')}</div>
  <div class="no-print" style="text-align:center;margin-top:24px"><button onclick="window.print()" style="background:#2c2660;color:#fff;border:none;padding:12px 30px;border-radius:10px;font-size:1rem;cursor:pointer;font-family:inherit">🖨️ طباعة / حفظ PDF</button></div>
  </body></html>`);
  win.document.close();
}

function printFullReport(){
  const all=STATE.requests;
  const total=all.reduce((s,r)=>s+(parseFloat(r.amount)||0),0);
  const approved=all.filter(r=>r.status==="disbursed");
  const rejected=all.filter(r=>r.status==="rejected").length;
  const manual=all.filter(r=>r.status==="manual").length;
  const pending=all.filter(r=>r.status==="submitted"||r.status==="preliminary"||r.status==="review").length;
  const approvedAmt=approved.reduce((s,r)=>s+reqVal(r),0);
  const rate=all.length?Math.round(approved.length/all.length*100):0;
  // تجميع حسب الخدمة
  const byService={}; all.forEach(r=>{byService[r.serviceName]=(byService[r.serviceName]||0)+1;});
  const byCountry={}; all.forEach(r=>{const c=r.country||'-';byCountry[c]=(byCountry[c]||0)+1;});
  const byCompany={}; all.forEach(r=>{const c=r.fields&&r.fields.company||'-';byCompany[c]=(byCompany[c]||0)+1;});
  const svcRows=Object.entries(byService).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(k)}</td><td style="text-align:center"><b>${v}</b></td></tr>`).join("");
  const cntRows=Object.entries(byCountry).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(k)}</td><td style="text-align:center"><b>${v}</b></td></tr>`).join("");
  const compRows=Object.entries(byCompany).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(k)}</td><td style="text-align:center"><b>${v}</b></td></tr>`).join("");
  const allRows=all.map(r=>{
    const st=STATUS_MAP[r.status]||STATUS_MAP.submitted;
    const cls=st.badge==='green'?'s-green':st.badge==='red'?'s-red':st.badge==='blue'?'s-blue':'s-amber';
    return `<tr><td>${esc(r.refNo)}</td><td>${esc(r.serviceName)}</td><td>${esc(r.country)}</td><td>${fmtMoney(r.amount)}</td><td><span class="status ${cls}">${st.label}</span></td></tr>`;
  }).join("");
  const win=window.open("","_blank"); if(!win){ toast("المتصفح منع النافذة المنبثقة — اسمح بها لعرض التقرير","err"); return; }
  win.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>التقرير الشامل</title>
  <style>
    body{font-family:'Sakkal Majalla','Traditional Arabic','Segoe UI',Tahoma,Arial;font-size:17px;padding:40px;color:#0a2a28;background:#fff}
    .head{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #2c2660;padding-bottom:20px;margin-bottom:24px}
    .logos{display:flex;align-items:center;gap:16px}.logos img{height:50px}.sep{width:1.5px;height:40px;background:#ccc}
    h1{color:#2c2660;font-size:1.6rem;margin:0}h2{color:#0a2a28;font-size:1.2rem;margin:28px 0 12px;border-right:4px solid #2c2660;padding-right:12px}
    .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:20px 0}
    .kpi{background:#f7faf9;border:1px solid #e0f0ec;border-radius:12px;padding:18px;text-align:center}
    .kpi .v{font-size:1.8rem;font-weight:800;color:#2c2660}.kpi .l{color:#666;font-size:.82rem;margin-top:4px}
    table{width:100%;border-collapse:collapse;margin-top:10px;font-size:.88rem}
    th{background:#2c2660;color:#fff;padding:11px 14px;text-align:right}
    td{padding:10px 14px;border-bottom:1px solid #e5e5e5}
    tr:nth-child(even){background:#f7faf9}
    .status{display:inline-block;padding:4px 12px;border-radius:14px;font-weight:700;font-size:.76rem}
    .s-green{background:#dcfce7;color:#15803d}.s-red{background:#fee2e2;color:#b91c1c}.s-amber{background:#fef3c7;color:#b45309}.s-blue{background:#dbeafe;color:#1d4ed8}
    .foot{margin-top:30px;padding-top:16px;border-top:1px solid #e5e5e5;color:#999;font-size:.8rem;text-align:center}
    .cols{display:grid;grid-template-columns:1fr 1fr;gap:24px}
    @media print{.no-print{display:none}}
  </style></head><body>
  <div class="head">
    <div class="logos"><img src="${LOGO}"><div class="sep"></div><img src="${SAUDI_LOGO}"></div>
    <div style="text-align:left"><h1>التقرير الشامل</h1><div style="color:#666;font-size:.9rem;margin-top:4px">منصة خدمات دعم الحوافز</div></div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="v">${all.length}</div><div class="l">إجمالي الطلبات</div></div>
    <div class="kpi"><div class="v">${approved.length}</div><div class="l">معتمدة</div></div>
    <div class="kpi"><div class="v">${pending}</div><div class="l">قيد المراجعة</div></div>
    <div class="kpi"><div class="v">${manual}</div><div class="l">معالجة يدوية</div></div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="v" style="font-size:1.3rem">${fmtMoney(total)}</div><div class="l">إجمالي المبالغ المطلوبة</div></div>
    <div class="kpi"><div class="v" style="font-size:1.3rem">${fmtMoney(approvedAmt)}</div><div class="l">المبالغ المعتمدة</div></div>
    <div class="kpi"><div class="v">${rate}%</div><div class="l">نسبة الاعتماد</div></div>
    <div class="kpi"><div class="v">${Object.keys(byCountry).length}</div><div class="l">عدد الدول</div></div>
  </div>
  <div class="cols">
    <div><h2>الطلبات حسب الخدمة</h2><table><tr><th>الخدمة</th><th style="text-align:center">العدد</th></tr>${svcRows}</table></div>
    <div><h2>الطلبات حسب الدولة</h2><table><tr><th>الدولة</th><th style="text-align:center">العدد</th></tr>${cntRows}</table></div>
  </div>
  <h2>الطلبات حسب الشركة</h2><table><tr><th>الشركة</th><th style="text-align:center">العدد</th></tr>${compRows}</table>
  <h2>تفاصيل جميع الطلبات</h2>
  <table><tr><th>رقم الطلب</th><th>الخدمة</th><th>الدولة</th><th>المبلغ</th><th>الحالة</th></tr>${allRows}</table>
  <div class="foot">منصة خدمات دعم الحوافز — بحرة | تم إنشاء التقرير بتاريخ ${new Date().toLocaleDateString('ar-SA')}</div>
  <div class="no-print" style="text-align:center;margin-top:24px"><button onclick="window.print()" style="background:#2c2660;color:#fff;border:none;padding:12px 30px;border-radius:10px;font-size:1rem;cursor:pointer;font-family:inherit">🖨️ طباعة / حفظ PDF</button></div>
  </body></html>`);
  win.document.close();
}

