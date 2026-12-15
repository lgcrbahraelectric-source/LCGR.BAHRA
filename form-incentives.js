/* ============================================================
   عرض الخدمات (كروت)
   ============================================================ */
function svcCardHTML(s){
  const inc=(typeof incentiveOf==="function")?incentiveOf(s.id):null;
  const chip = inc
    ? `<div class="svc-inc"><span class="si-pct">${inc.pct}%</span><span class="si-cap">حتى ${fmtNum(inc.cap)} ر.س / سنوياً</span></div>`
    : "";
  return `<div class="svc-card">
    <div class="svc-icon">${SVC_ICON[s.id]?ico(SVC_ICON[s.id]):s.icon}</div>
    <h3>${s.name}</h3>
    <p>${s.desc}</p>
    ${chip}
    <button class="svc-btn" onclick="openForm('${s.id}')">بدء الخدمة <span>←</span></button>
  </div>`;
}
function visibleServices(){
  // الدعم الاستثنائي يظهر فقط للأدمن والمراجع
  const isStaff=STATE.role==="admin"||STATE.role==="reviewer";
  return SERVICES.filter(s=>!s.adminOnly||isStaff);
}
function renderServices(){
  document.getElementById("allServices").innerHTML=visibleServices().map(svcCardHTML).join("");
  if(STATE.lang==="en") setTimeout(applyTranslation,0);
}
function renderHome(){
  document.getElementById("homeServices").innerHTML=visibleServices().slice(0,6).map(svcCardHTML).join("");
  renderHomeKpis();
  if(STATE.lang==="en") setTimeout(applyTranslation,0);
}



/* ============================================================
   الفورم الديناميكي (محدّث: مبالغ الأنشطة المستقلة، PDF متعدد، dd/mm/yyyy،
   حساب المتبقي من حد الشركة وسقف المعرض، وتنبيه التكرار)
   ============================================================ */
function formatDMYHint(val){
  if(!val) return "";
  const m=String(val).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `📅 الصيغة المعتمدة: ${m[3]}/${m[2]}/${m[1]} (يوم/شهر/سنة)` : "";
}
function onDateHint(k){
  const el=document.getElementById("fld_"+k);
  const h=document.getElementById("dh_"+k);
  if(el && h) h.textContent=formatDMYHint(el.value);
}

function fieldHTML(f, svcId){
  const req=f.req?'<span class="req">*</span>':'';
  let input="";
  if(f.t==="textarea") input=`<textarea id="fld_${f.k}" placeholder="${f.l}"${f.max?` maxlength="${f.max}"`:""}></textarea>`;
  else if(f.t==="checkboxes"){
    const isAct=(f.k==="activities");
    const items=f.opts.map((o,idx)=>{
      const isAll=(o==="الكل");
      if(isAct && !isAll){
        return `<div class="act-item-row" id="actrow_${f.k}_${idx}">
          <label class="act-item-top">
            <input type="checkbox" class="cb-${f.k}" data-idx="${idx}" value="${o}" onchange="onCbChange('${f.k}',this)" style="width:18px;height:18px;accent-color:var(--primary);cursor:pointer">
            <span>${o}</span>
          </label>
          <div class="act-amt-wrap">
            <span style="font-size:.78rem;color:var(--text-soft);white-space:nowrap">مبلغ النشاط:</span>
            <input type="number" min="0" step="any" class="act-amt" data-k="${f.k}" data-act="${o}" id="actamt_${f.k}_${idx}" placeholder="0" oninput="onActivityAmtChange('${f.k}')">
          </div>
        </div>`;
      }
      return `<label style="display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid var(--border);border-radius:10px;cursor:pointer;background:var(--bg2);font-size:.9rem;font-weight:500;transition:.2s">
        <input type="checkbox" class="cb-${f.k}" value="${o}" onchange="onCbChange('${f.k}',this)" style="width:18px;height:18px;accent-color:var(--primary);cursor:pointer">
        <span>${o}</span>
      </label>`;
    }).join("");
    const totalBar=isAct ? `<div class="act-total-bar" id="actTotalBar_${f.k}" style="display:none"><span>إجمالي مبالغ الأنشطة المختارة (يُحدّث عرض السعر تلقائياً)</span><span id="actTotalVal_${f.k}">0</span></div>` : "";
    return `<div class="field" id="fldwrap_${f.k}"><label>${f.l} ${req}</label>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px">${items}</div>
      ${totalBar}
    </div>`;
  }
  else if(f.t==="select"){
    const onCh = f.k==="company" ? ` onchange="onCompanyChange()"`
               : f.k==="supporting_entity" ? ` onchange="onEntityChange()"`
               : f.k==="currency" ? ` onchange="refreshIncentiveBanner()"` : "";
    input=`<select id="fld_${f.k}"${onCh}><option value="">اختر...</option>`+
      f.opts.map(o=>`<option value="${o}">${o}</option>`).join("")+`</select>`;
    if(f.k==="company"){
      input+=`<input type="text" id="other_company" placeholder="اكتب اسم الشركة..." style="display:none;margin-top:10px" oninput="refreshIncentiveBanner();checkDuplicateRequest()">`;
    }
    if(f.k==="supporting_entity"){
      input+=`<input type="text" id="other_entity" placeholder="اكتب اسم الجهة الداعمة..." style="display:none;margin-top:10px">`;
    }
  }
  else if(f.t==="date"){
    const extraOnCh = (f.k==="start_date") ? `;refreshIncentiveBanner();checkDuplicateRequest()` : "";
    input=`<input type="date" id="fld_${f.k}" onchange="onDateHint('${f.k}')${extraOnCh}" oninput="onDateHint('${f.k}')">`
         +`<div class="date-dmy-hint" id="dh_${f.k}"></div>`;
  }
  else if(f.t==="file"){
    const pdfOnly = (svcId !== "exceptional");
    const acceptAttr = pdfOnly ? ".pdf,application/pdf" : ".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.heic,.gif,.bmp,.tiff";
    const hintTxt = pdfOnly ? "اضغط لرفع ملفات PDF (يمكن إرفاق أكثر من ملف)" : "اضغط لرفع ملف (PDF, DOCX, PNG, JPG)";
    return `<div class="field"><label>${f.l} ${req}</label>
      <div class="file-drop" onclick="document.getElementById('fld_${f.k}').click()">
        <div class="fi">📎</div>
        <div class="ft">${hintTxt}</div>
        <div class="fn" id="fn_${f.k}"></div>
      </div>
      <input type="file" id="fld_${f.k}" accept="${acceptAttr}" multiple style="display:none" onchange="onFile('${f.k}', ${pdfOnly})">
      </div>`;
  }
  else {
    const extraEvt = (f.k==="exhibition_name") ? ` oninput="checkDuplicateRequest()"` : "";
    input=`<input type="${f.t}" id="fld_${f.k}" placeholder="${f.l}"${extraEvt}>`;
  }
  return `<div class="field"><label>${f.l} ${req}</label>${input}</div>`;
}

function onCbChange(k,changedEl){
  const cbs=Array.from(document.querySelectorAll(".cb-"+k));
  const allCb=cbs.find(cb=>cb.value==="الكل");
  const others=cbs.filter(cb=>cb.value!=="الكل");

  if(changedEl&&changedEl.value==="الكل"){
    others.forEach(cb=>{ cb.checked=allCb.checked; });
  } else if(changedEl){
    if(!changedEl.checked && allCb) allCb.checked=false;
    if(allCb && others.every(cb=>cb.checked)) allCb.checked=true;
  }

  cbs.forEach(cb=>{
    const row=cb.closest(".act-item-row");
    if(row){
      row.classList.toggle("checked", cb.checked);
      if(!cb.checked){
        const amt=row.querySelector(".act-amt");
        if(amt) amt.value="";
      }
    } else {
      const lbl=cb.closest("label");
      if(lbl){
        lbl.style.borderColor=cb.checked?"var(--primary)":"var(--border)";
        lbl.style.background=cb.checked?"var(--primary-light)":"var(--bg2)";
      }
    }
  });
  if(k==="activities") onActivityAmtChange(k);
}

function onActivityAmtChange(k){
  const inputs=Array.from(document.querySelectorAll(`.act-amt[data-k="${k}"]`));
  let sum=0, anyVal=false;
  inputs.forEach(inp=>{
    const row=inp.closest(".act-item-row");
    const cb=row?row.querySelector('input[type="checkbox"]'):null;
    if(cb && cb.checked){
      const v=parseFloat(inp.value);
      if(!isNaN(v) && v>0){ sum+=v; anyVal=true; }
    }
  });
  const bar=document.getElementById("actTotalBar_"+k);
  const valEl=document.getElementById("actTotalVal_"+k);
  if(bar && valEl){
    bar.style.display=anyVal?"flex":"none";
    valEl.textContent=fmtNum(sum);
  }
  if(anyVal){
    const priceInp=document.getElementById("fld_price_offer");
    if(priceInp){
      priceInp.value=sum;
      priceInp.dispatchEvent(new Event("input"));
    }
  }
}

function getSelectedFormCompany(){
  const sel=document.getElementById("fld_company");
  if(!sel) return "";
  if(sel.value==="أخرى"){
    const oc=document.getElementById("other_company");
    return (oc&&oc.value||"").trim();
  }
  return sel.value.trim();
}

function onCompanyChange(){
  const sel=document.getElementById("fld_company");
  const inp=document.getElementById("other_company");
  if(!sel||!inp)return;
  if(sel.value==="أخرى"){ inp.style.display="block"; inp.focus(); }
  else { inp.style.display="none"; inp.value=""; }
  refreshIncentiveBanner();
  checkDuplicateRequest();
}

function onEntityChange(){
  const sel=document.getElementById("fld_supporting_entity");
  const inp=document.getElementById("other_entity");
  if(!sel||!inp)return;
  if(sel.value==="أخرى"){ inp.style.display="block"; inp.focus(); }
  else { inp.style.display="none"; inp.value=""; }
}

function openForm(svcId){
  const s=SERVICES.find(x=>x.id===svcId); if(!s)return;
  STATE.editingId=svcId; STATE.currentFiles={}; STATE._editingReqId=null; STATE._pendingReads=0;
  document.getElementById("formTitle").textContent=s.name;
  document.getElementById("formDesc").textContent=s.desc;
  let html=""; let group=[];
  const flushGroup=()=>{
    if(group.length){
      html+=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:22px;margin-bottom:22px">`+
        group.map(f=>fieldHTML(f, svcId).replace('<div class="field">','<div class="field" style="margin-bottom:0">')).join("")+`</div>`;
      group=[];
    }
  };
  for(const f of s.fields){
    if(f.t==="textarea"||f.t==="file"||f.t==="checkboxes"){
      flushGroup();
      html+=fieldHTML(f, svcId);
    } else {
      group.push(f);
      if(group.length>=3) flushGroup();
    }
  }
  flushGroup();
  const dupBox=`<div id="dupAlertBox" class="dup-alert-box"></div>`;
  document.getElementById("formBody").innerHTML=incentiveBannerHTML(svcId)+dupBox+html;
  document.getElementById("formOverlay").classList.add("show");
  attachIncentiveCalc(svcId);
}

function incentiveBannerHTML(svcId){
  const inc=incentiveOf(svcId);
  if(!inc) return "";
  return `<div id="incBannerCard" style="background:linear-gradient(135deg,var(--primary-light),transparent);border:1px solid var(--glass-border);border-right:4px solid var(--primary);border-radius:14px;padding:14px 16px;margin-bottom:18px">
    <div style="font-weight:800;color:var(--primary);margin-bottom:10px;font-size:.95rem">💰 الحافز المالي وحدود الدعم</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px">
      <div><div style="font-size:.74rem;color:var(--text-soft)">نسبة التعويض</div>
           <div style="font-size:1.4rem;font-weight:800;color:var(--primary);line-height:1.2">${inc.pct}%</div></div>
      <div><div style="font-size:.74rem;color:var(--text-soft)">حد الشركة السنوي</div>
           <div style="font-size:1.05rem;font-weight:800;color:var(--text);line-height:1.5">${fmtNum(inc.cap)} <span style="font-size:.78rem;font-weight:600;color:var(--text-soft)">ر.س</span></div></div>
      ${inc.perEventCap?`<div><div style="font-size:.74rem;color:var(--text-soft)">سقف المعرض الواحد</div>
           <div style="font-size:1.05rem;font-weight:800;color:var(--text);line-height:1.5">${fmtNum(inc.perEventCap)} <span style="font-size:.78rem;font-weight:600;color:var(--text-soft)">ر.س</span></div></div>`:""}
      <div id="incCompCapBox" style="display:none">
           <div style="font-size:.74rem;color:var(--text-soft)">المستخدم / المتبقي للشركة</div>
           <div id="incCompRemVal" style="font-size:1.05rem;font-weight:800;color:var(--primary);line-height:1.4"></div>
           <div id="incCompUsedNote" style="font-size:.7rem;color:var(--text-soft)"></div></div>
      <div id="incCalcBox" style="display:none">
           <div style="font-size:.74rem;color:var(--text-soft)">الحافز الذي سيُعتمد فعلياً</div>
           <div id="incCalcVal" style="font-size:1.12rem;font-weight:800;color:var(--green);line-height:1.4"></div>
           <div id="incCalcNote" style="font-size:.7rem;color:var(--text-soft)"></div></div>
    </div>
    <div id="incCapWarn" class="cap-warn-box" style="display:none"></div>
  </div>`;
}

function refreshIncentiveBanner(){
  const svcId=STATE.editingId;
  if(!svcId || !incentiveOf(svcId)) return;
  const inc=incentiveOf(svcId);
  const inp=document.getElementById("fld_price_offer");
  const curEl=document.getElementById("fld_currency");
  const dtEl=document.getElementById("fld_start_date");
  const company=getSelectedFormCompany();
  const year=(dtEl&&dtEl.value&&dtEl.value.match(/^(\d{4})/)) ? parseInt(dtEl.value.slice(0,4),10) : new Date().getFullYear();

  // عرض المستخدم والمتبقي للشركة
  const compBox=document.getElementById("incCompCapBox");
  if(compBox){
    if(company){
      const usage=calcCompanyUsedIncentive(company, svcId, year, STATE._editingReqId);
      const rem=Math.max(0, inc.cap - usage.used);
      compBox.style.display="";
      const remEl=document.getElementById("incCompRemVal");
      remEl.textContent=fmtNum(rem)+" ر.س";
      remEl.style.color=rem<=0?"var(--red)":rem<inc.cap*0.2?"#d97706":"var(--primary)";
      document.getElementById("incCompUsedNote").textContent=`المستخدم (${year}): ${fmtNum(usage.used)} ر.س (${usage.count} طلب)`;
    } else {
      compBox.style.display="none";
    }
  }

  // حساب الحافز المتوقع
  const box=document.getElementById("incCalcBox");
  const warnBox=document.getElementById("incCapWarn");
  if(!box || !inp) return;
  const c=calcIncentive(svcId, inp.value, {
    currency: curEl ? curEl.value : "SAR",
    company: company,
    year: year,
    excludeReqId: STATE._editingReqId
  });
  if(!c){
    box.style.display="none";
    if(warnBox) warnBox.style.display="none";
    return;
  }
  box.style.display="";
  document.getElementById("incCalcVal").textContent=fmtNum(c.amount)+" ر.س";
  let note=c.pct+"% من عرض السعر";
  if(c.conv && c.conv.converted){
    note+=` (≈ ${fmtNum(c.conv.sar)} ر.س بسعر ${c.conv.rate})`;
  }
  document.getElementById("incCalcNote").textContent=note;

  if(warnBox){
    const warns=[];
    if(c.hitEventCap){
      warns.push(`⚠️ تجاوز سقف المعرض الواحد (${fmtNum(c.perEventCap)} ر.س) — الحساب الخام ${fmtNum(c.raw)} ر.س.`);
    }
    if(c.hitCompanyCap){
      warns.push(`⚠️ تجاوز المتبقي من الحد السنوي للشركة (${fmtNum(c.remaining)} ر.س). المبلغ الذي سيُعتمد فعلياً: ${fmtNum(c.amount)} ر.س.`);
    }
    if(warns.length){
      warnBox.innerHTML=warns.join("<br>");
      warnBox.style.display="block";
    } else {
      warnBox.style.display="none";
    }
  }
}

function attachIncentiveCalc(svcId){
  setTimeout(()=>{
    const inp=document.getElementById("fld_price_offer");
    if(inp && incentiveOf(svcId)){
      inp.addEventListener("input", refreshIncentiveBanner);
    }
    refreshIncentiveBanner();
    checkDuplicateRequest();
  },60);
}

/* تنبيه عند تكرار طلب لنفس المعرض ونفس الشركة في نفس السنة */
function checkDuplicateRequest(){
  const box=document.getElementById("dupAlertBox");
  if(!box) return;
  const svcId=STATE.editingId;
  const company=getSelectedFormCompany();
  if(!company){ box.style.display="none"; return; }
  const exName=(document.getElementById("fld_exhibition_name")||{}).value||"";
  const dtVal=(document.getElementById("fld_start_date")||{}).value||"";
  const year=dtVal && dtVal.match(/^(\d{4})/) ? parseInt(dtVal.slice(0,4),10) : new Date().getFullYear();

  let dup=null;
  if(svcId==="exhibition" && exName.trim().length>=2){
    const normEx=exName.trim().toLowerCase();
    dup=(STATE.requests||[]).find(r=>{
      if(STATE._editingReqId && String(r.id)===String(STATE._editingReqId)) return false;
      if(isClosed(r)) return false;
      if(svcKeyOf(r)!=="exhibition") return false;
      if(String(r.company||"").trim()!==company) return false;
      if(reqYearOf(r)!==year) return false;
      const rEx=String((r.fields&&r.fields.exhibition_name)||"").trim().toLowerCase();
      return rEx && (rEx===normEx || rEx.includes(normEx) || normEx.includes(rEx));
    });
  }
  if(dup){
    box.innerHTML=`<div>⚠️ <b>تنبيه تكرار طلب:</b> يوجد طلب سابق لنفس الشركة (<b>${esc(company)}</b>) ونفس المعرض في سنة ${year} برقم <b>${esc(dup.refNo)}</b>. يرجى المراجعة لتجنب حجز الحد السنوي مرتين.</div>
      <button type="button" class="btn btn-ghost" style="padding:5px 10px;font-size:.8rem" onclick="closeForm();viewDetail(${jsArg(dup.id)})">عرض الطلب السابق</button>`;
    box.style.display="flex";
  } else {
    box.style.display="none";
  }
}

const MAX_FILE_MB=10;   // حد Cloudinary المجاني للملف الواحد
function fileTooBig(f){ if(f.size>MAX_FILE_MB*1024*1024){ toast("الملف أكبر من "+MAX_FILE_MB+" ميجا: "+f.name,"err"); return true; } return false; }

function onFile(k, pdfOnly){
  const inp=document.getElementById("fld_"+k);
  if(!inp || !inp.files || !inp.files.length) return;
  const picked=Array.from(inp.files);
  const valid=[];
  for(const f of picked){
    if(pdfOnly && !/\.pdf$/i.test(f.name||"") && f.type!=="application/pdf"){
      toast("⚠️ يُقبل فقط ملفات بصيغة PDF: "+f.name,"err");
      continue;
    }
    if(fileTooBig(f)) continue;
    valid.push(f);
  }
  if(!valid.length){ inp.value=""; return; }
  if(!STATE.currentFiles) STATE.currentFiles={};
  if(!Array.isArray(STATE.currentFiles[k])) STATE.currentFiles[k]=[];
  const fnEl=document.getElementById("fn_"+k);
  if(fnEl) fnEl.textContent="⏳ جاري قراءة "+valid.length+" ملف...";
  valid.forEach(f=>{
    STATE._pendingReads=(STATE._pendingReads||0)+1;
    const r=new FileReader();
    r.onload=()=>{
      STATE.currentFiles[k].push({name:f.name,type:f.type||"application/pdf",data:r.result.split(",")[1],fieldKey:k});
      STATE._pendingReads--;
      renderFileChips(k);
    };
    r.onerror=()=>{ STATE._pendingReads--; toast("تعذّرت قراءة الملف: "+f.name,"err"); };
    r.readAsDataURL(f);
  });
  inp.value="";
}

function renderFileChips(k){
  const fnEl=document.getElementById("fn_"+k);
  if(!fnEl) return;
  const list=(STATE.currentFiles&&STATE.currentFiles[k])||[];
  if(!list.length){ fnEl.innerHTML=""; return; }
  fnEl.innerHTML=`<div class="file-chip-list">`+list.map(f=>`<span class="file-chip">✓ ${esc(f.name)}</span>`).join("")+`</div>`;
}

function flattenCurrentFiles(filesObj){
  const out=[];
  Object.keys(filesObj||{}).forEach(k=>{
    const v=filesObj[k];
    if(Array.isArray(v)) v.forEach(f=>out.push(f));
    else if(v && v.name) out.push(v);
  });
  return out;
}

function submitForm(){
  const s=SERVICES.find(x=>x.id===STATE.editingId); if(!s)return;
  if(STATE._submitting){ toast("⏳ جاري إرسال الطلب السابق...","err"); return; }
  if(STATE._pendingReads>0){ toast("⏳ انتظر اكتمال تحميل المرفقات","err"); return; }
  const data={}; let ok=true; let firstBad=null;
  for(const f of s.fields){
    if(f.t==="file")continue;
    if(f.t==="checkboxes"){
      const cbs=document.querySelectorAll(".cb-"+f.k);
      const selected=[];
      const actAmounts={};
      cbs.forEach(cb=>{
        if(cb.checked && cb.value!=="الكل"){
          selected.push(cb.value);
          const row=cb.closest(".act-item-row");
          if(row){
            const amtEl=row.querySelector(".act-amt");
            const av=amtEl?parseFloat(amtEl.value):NaN;
            if(!isNaN(av)&&av>0) actAmounts[cb.value]=av;
          }
        }
      });
      if(f.req && selected.length===0 && !STATE._editingReqId){ ok=false; }
      data[f.k]=selected.join("، ");
      if(Object.keys(actAmounts).length) data.activity_amounts=actAmounts;
      continue;
    }
    const el=document.getElementById("fld_"+f.k);
    let v=el?el.value.trim():"";
    if(f.k==="company" && v==="أخرى"){
      const otherInp=document.getElementById("other_company");
      const customName=otherInp?otherInp.value.trim():"";
      if(!customName){ ok=false; if(!firstBad)firstBad=otherInp; if(otherInp)otherInp.style.borderColor="var(--red)"; }
      else { v=customName; if(otherInp)otherInp.style.borderColor=""; }
    }
    if(f.k==="supporting_entity" && v==="أخرى"){
      const otherE=document.getElementById("other_entity");
      const customE=otherE?otherE.value.trim():"";
      if(!customE){ ok=false; if(!firstBad)firstBad=otherE; if(otherE)otherE.style.borderColor="var(--red)"; }
      else { v=customE; if(otherE)otherE.style.borderColor=""; }
    }
    if(f.req && !v && !STATE._editingReqId){ ok=false; if(!firstBad)firstBad=el; if(el)el.style.borderColor="var(--red)"; }
    else if(el) el.style.borderColor="";
    data[f.k]=v;
  }
  const reqFiles=s.fields.filter(f=>f.t==="file"&&f.req);
  const files=STATE.currentFiles||{};
  if(!STATE._editingReqId){
    for(const ff of reqFiles){
      const arr=files[ff.k];
      if(!arr || (Array.isArray(arr) && arr.length===0)){ ok=false; }
    }
  }
  if(!ok){ toast("الرجاء تعبئة الحقول والمرفقات المطلوبة","err"); if(firstBad)firstBad.focus(); return; }

  const flatFiles=flattenCurrentFiles(files);
  const fileNames=flatFiles.map(f=>f.name).join("، ");

  // ═══ وضع التعديل: تحديث طلب موجود ═══
  if(STATE._editingReqId){
    const r=findReq(STATE._editingReqId);
    if(r){
      const cleanData={};
      Object.keys(data).forEach(k=>{ if(data[k]!==""&&data[k]!=null) cleanData[k]=data[k]; });
      r.company=cleanData.company||r.company;
      r.amount=cleanData.price_offer||r.amount;
      r.priceOffer=cleanData.price_offer||r.priceOffer||r.amount;
      if(cleanData.claim_amount!=null) r.claimAmount=cleanData.claim_amount;
      if(cleanData.disbursed_amount!=null) r.disbursed=cleanData.disbursed_amount;
      r.fields=Object.assign({},r.fields,cleanData);
      if(fileNames){ r.fileName=r.fileName?(r.fileName+"، "+fileNames):fileNames; }
      if(flatFiles.length && !SHEET_API.includes("PUT_YOUR")){
        closeForm(); toast("⏳ جاري رفع المرفقات...","ok");
        uploadAttachments(flatFiles, r.refNo, (links)=>{
          const prev=(r.fileLinks&&r.fileLinks.length)?r.fileLinks:((r.fields&&r.fields._fileLinks)||[]);
          const merged=prev.concat(links);
          r.fileLinks=merged; r.fields._fileLinks=merged;
          saveRequests(); editInSheet(r);
          toast("✓ تم تحديث الطلب ("+r.refNo+")","ok");
          renderMyRequests(); if(STATE.role==="admin"||STATE.role==="reviewer")renderAdminTable();
        });
      } else {
        saveRequests(); editInSheet(r); closeForm();
        toast("✓ تم تحديث الطلب ("+r.refNo+")","ok");
        renderMyRequests(); if(STATE.role==="admin"||STATE.role==="reviewer")renderAdminTable();
      }
    }
    STATE._editingReqId=null;
    return;
  }

  const company=data.company||"";
  const compCode=companyCode(company);
  const year=new Date().getFullYear();
  const seq=nextSeq(compCode,year);
  const internalRef=`${compCode}-${year}-${String(seq).padStart(4,"0")}`;
  const todayIso=new Date().toISOString().slice(0,10);
  data.stageDates={ submitted: todayIso };

  const req={
    id:"REQ-"+Date.now(),
    refNo:internalRef,
    _unsynced:true, _ctime:Date.now(),
    serviceId:s.id, serviceName:s.name, code:s.code,
    applicant:STATE.user, company:company,
    country:data.target_country||"-",
    amount:data.price_offer||"0",
    priceOffer:data.price_offer||"0",
    claimAmount:data.claim_amount||"0",
    disbursed:data.disbursed_amount||"0",
    currency:data.currency||"ريال سعودي (SAR)",
    status:(s.id==="exceptional"?"disbursed":DEFAULT_STATUS), note:"", date:todayIso,
    fields:data, fileName:fileNames,
    fileLinks:[],
    ministryRef:"",
    completion:null
  };

  if(flatFiles.length){
    closeForm();
    toast("⏳ جاري رفع المرفقات...","ok");
    STATE._submitting=true;
    uploadAttachments(flatFiles, internalRef, (links)=>{
      STATE._submitting=false;
      req.fileLinks=links;
      req.fields._fileLinks=links;
      STATE.requests.unshift(req); saveRequests();
      pushToSheet(req);
      const okCount=links.filter(l=>l.url).length;
      toast("✓ تم إرسال الطلب مع "+okCount+" مرفق ("+req.refNo+")","ok");
      nav("myrequests");
    });
  } else {
    STATE.requests.unshift(req); saveRequests();
    pushToSheet(req);
    closeForm();
    toast("✓ تم إرسال الطلب بنجاح ("+req.refNo+")","ok");
    setTimeout(()=>nav("myrequests"),600);
  }
}

function closeForm(){document.getElementById("formOverlay").classList.remove("show");STATE._editingReqId=null;}

// تعديل طلب دعم استثنائي موجود
// تعديل أي طلب (لكل الخدمات) — للأدمن والمراجع
function editRequest(reqId){
  const r=findReq(reqId); if(!r)return;
  const svcId=r.serviceId||"exceptional";
  const svc=SERVICES.find(x=>x.id===svcId);
  if(!svc){ toast("نوع الخدمة غير معروف","err"); return; }
  openForm(svcId);
  STATE._editingReqId=reqId;
  const ft=document.getElementById("formTitle");
  if(ft) ft.textContent="✏️ تعديل: "+r.serviceName;
  const f=r.fields||{};
  setTimeout(()=>{
    // نعبّي كل حقول النموذج ديناميكياً من fields
    (svc.fields||[]).forEach(fld=>{
      const el=document.getElementById("fld_"+fld.k);
      if(!el) return;
      let val=f[fld.k];
      // قيم خاصة من جذر الطلب
      if(fld.k==="price_offer") val=val||r.priceOffer||r.amount;
      if(fld.k==="claim_amount") val=val||r.claimAmount;
      if(fld.k==="disbursed_amount") val=val||r.disbursed;
      if(fld.k==="company") val=val||r.company;
      if(fld.k==="currency") val=val||r.currency;
      if(fld.k==="supporting_entity") val=normEntity(val||r.entityName);
      if(val==null||val==="") return;
      // للـ select: لو القيمة خارج الخيارات نستخدم "أخرى" + النص
      if(el.tagName==="SELECT"){
        const exists=[...el.options].some(o=>o.value===val);
        if(exists){ el.value=val; }
        else {
          const otherOpt=[...el.options].some(o=>o.value==="أخرى");
          if(otherOpt){
            el.value="أخرى";
            if(fld.k==="company"&&typeof onCompanyChange==="function"){ onCompanyChange(); const oc=document.getElementById("other_company"); if(oc)oc.value=val; }
            else if(fld.k==="supporting_entity"&&typeof onEntityChange==="function"){ onEntityChange(); const oe=document.getElementById("other_entity"); if(oe)oe.value=val; }
          } else { el.value=val; }
        }
      } else {
        el.value=val;
      }
    });
  },60);
}

function editExceptional(reqId){
  const r=findReq(reqId); if(!r)return;
  openForm("exceptional");
  STATE._editingReqId=reqId;  // نعلّم إننا في وضع تعديل
  document.getElementById("formTitle").textContent="✏️ تعديل: "+r.serviceName;
  // نعبّئ القيم الحالية
  const f=r.fields||{};
  setTimeout(()=>{
    const setV=(id,val)=>{ const el=document.getElementById(id); if(el && val!=null && val!=="") el.value=val; };
    setV("fld_support_type", f.support_type);
    setV("fld_service_type", f.service_type);
    setV("fld_support_date", f.support_date);
    setV("fld_company", f.company||r.company);
    setV("fld_price_offer", f.price_offer||r.priceOffer||r.amount);
    setV("fld_claim_amount", f.claim_amount||r.claimAmount);
    setV("fld_disbursed_amount", f.disbursed_amount||r.disbursed);
    // الجهة الداعمة: لو ضمن القائمة نختارها، وإلا "أخرى" + نص
    const entVal=normEntity(f.supporting_entity||r.entityName||"");
    const entSel=document.getElementById("fld_supporting_entity");
    if(entSel && entVal){
      const exists=[...entSel.options].some(o=>o.value===entVal);
      if(exists){ entSel.value=entVal; }
      else { entSel.value="أخرى"; onEntityChange(); const oe=document.getElementById("other_entity"); if(oe)oe.value=entVal; }
    }
    // الشركة: لو خارج القائمة "أخرى"
    const cpSel=document.getElementById("fld_company");
    if(cpSel){
      const cv=f.company||r.company||"";
      if(cv && ![...cpSel.options].some(o=>o.value===cv)){ cpSel.value="أخرى"; onCompanyChange(); const oc=document.getElementById("other_company"); if(oc)oc.value=cv; }
    }
  },50);
}

// كود الشركة من الاسم (للرقم الداخلي)
function companyCode(name){
  const map={
    "Bahra Cables":"BC","Bahra TBS":"TBS","Bahra Metals":"BM","Bahra BED":"BED",
    "Bahra Schreeder":"BSC","Bahra Green":"BG","FAME":"FAME","Smart Pipes":"SP",
    "Electric House":"EH","Power Rack":"PR",
    "BCC":"BC","TBS":"TBS",
    "شركة حلول للمحولات والقضبان الكهربائية":"BC","بحرة للكابلات":"BC","مجموعة بحرة":"BC"
  };
  if(map[name]) return map[name];
  // لو شركة "أخرى" مخصصة: ناخذ أول حروف إنجليزي أو OTH
  const en=(name||"").replace(/[^A-Za-z]/g,"").toUpperCase();
  return en.substring(0,3)||"OTH";
}
// الرقم التسلسلي التالي لنفس الشركة والسنة (بناءً على الطلبات الموجودة)
function nextSeq(compCode,year){
  let max=0;
  const prefix=compCode+"-"+year+"-";
  STATE.requests.forEach(r=>{
    const ref=(r.refNo||"").toString();
    if(ref.startsWith(prefix)){
      const n=parseInt(ref.substring(prefix.length),10);
      if(!isNaN(n)&&n>max)max=n;
    }
  });
  return max+1;
}

/* رفع المرفقات تباعاً على Google Drive (عبر form+iframe لتجاوز CORS) */
function uploadAttachments(fileList, refNo, done){
  const links=[]; let i=0;
  function next(){
    if(i>=fileList.length){ done(links); return; }
    const f=fileList[i];
    uploadOneFile(f, refNo, (res)=>{
      if(res&&res.ok){ links.push({name:res.name,url:res.url}); }
      else { console.error("فشل رفع "+f.name,res); toast("⚠️ تعذّر رفع: "+f.name,"err"); links.push({name:f.name,url:""}); }
      i++; next();
    });
  }
  next();
}
// رفع ملف واحد على Cloudinary (مباشر، بدون مشاكل CORS)
function uploadOneFile(f, refNo, cb){
  try{
    // f.data هو base64 بدون بادئة؛ Cloudinary يحتاج data URI كامل
    const dataUri="data:"+(f.type||"application/octet-stream")+";base64,"+(f.data||"");
    const fd=new FormData();
    fd.append("file",dataUri);
    fd.append("upload_preset",CLOUDINARY_PRESET);
    // نوع الرفع: PDF والصور كـ image (تُعرض في المتصفح مباشرة)، باقي المستندات كـ raw
    const mime=(f.type||"").toLowerCase();
    const ext=((f.name||"").split(".").pop()||"").toLowerCase().replace(/[^a-z0-9]/g,"");
    const rand=Math.random().toString(36).substring(2,8);
    // كل الملفات ترفع كـ image (Cloudinary يقبل PDF وMSOffice كـimage)
    // هذا يتجنّب 401 الناتج عن raw files
    const publicId=(refNo?refNo.replace(/[^\w-]/g,"")+"_":"")+"file_"+rand;
    fd.append("public_id",publicId);
    fd.append("resource_type","image");
    const url="https://api.cloudinary.com/v1_1/"+CLOUDINARY_CLOUD+"/image/upload";
    fetch(url,{method:"POST",body:fd})
      .then(r=>r.json())
      .then(res=>{
        if(res&&res.secure_url){
          // نستخدم secure_url كما يرجعه Cloudinary (يحوي النسخة الصحيحة) — مضمون
          let finalUrl=res.secure_url;
          // PDF: نضيف fl_attachment للتحميل الموثوق
          if(/\.pdf($|\?)/i.test(f.name||"")){ finalUrl=finalUrl.replace("/upload/","/upload/fl_attachment/"); }
          cb({ok:true,name:f.name,url:finalUrl});
        } else {
          console.error("فشل رفع Cloudinary",res);
          cb({ok:false,error:(res&&res.error&&res.error.message)||"فشل الرفع"});
        }
      })
      .catch(err=>{ console.error("خطأ شبكة Cloudinary",err); cb({ok:false,error:"خطأ شبكة"}); });
  }catch(e){ console.error(e); cb({ok:false,error:e.toString()}); }
}

