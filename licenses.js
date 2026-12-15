/* ═════════════════════════════════════════════════════════════
   🛡️ متابعة التراخيص والشهادات (مطابق لملف «قائمة الرخص» + إضافات)
   - الحالة مثل الإكسل: انتهت (≤ اليوم) · شارفت على الانتهاء (< 60 يوم) · فعالة
   - تخزين: سكربت مستقل (LICENSE_API) أو محلي في المتصفح حتى يتم الربط
   ═════════════════════════════════════════════════════════════ */
const LICENSE_API = "https://script.google.com/macros/s/AKfycbwlcfZZAVAgmnrjbsPp6pGUGvNvr6ztirvZPv4vTu9a_ZSHlCosD4FATx-5GcD08ALVmQ/exec";        // ← ضع هنا رابط سكربت التراخيص بعد النشر (اتركه فارغاً = حفظ محلي)
const LIC_NEAR_DAYS = 60;
const LIC_TYPES = ["السجل التجاري","شهادة الزكاة والدخل","شهادة ضريبة القيمة المضافة","شهادة التأمينات الاجتماعية (GOSI)","شهادة السعودة (نطاقات)","شهادة الغرفة التجارية","رخصة البلدية","رخصة الدفاع المدني","الترخيص الصناعي","شهادة المحتوى المحلي","شهادة الآيزو (ISO)","شهادة تسجيل العلامة التجارية","أخرى"];
const LIC_SEED = [  // من ملف «قائمة الرخص» المرفوع
  {id:"LIC-XL-1",type:"السجل التجاري",company:"شركة بحرة المتطورة لصناعة الكابلات المحدودة",number:"7402858322",issueDate:"2007-09-18",expiryDate:"2027-09-18",notes:"",fileName:"BCC.pdf",fileUrl:"https://bahracables-my.sharepoint.com/personal/aalghamdi_bahra-cables_com/Documents/AppData/Roaming/aalghamdi/OneDrive%20-%20Bahra%20Advanced%20Cable%20Manufacture%20Co.%20Ltd/General%20all/C.R/BCC.pdf"},
  {id:"LIC-XL-2",type:"السجل التجاري",company:"شركة بحرة المتطورة لصناعة الكابلات المحدودة",number:"7011086506",issueDate:"",expiryDate:"",notes:"",fileName:"",fileUrl:""}
];
const LIC = {list:[],log:[],loaded:false,filter:"all",view:null,seen:null,flash:new Set(),timer:null};

ICONS.shield='<path d="M12 3 4 6v6c0 4.6 3.4 8.4 8 9 4.6-.6 8-4.4 8-9V6z"/><path d="m9 12 2 2 4-4"/>';
ICONS.bell='<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>';
ICONS.calendar='<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>';
ICONS.plus='<path d="M12 5v14M5 12h14"/>';
ICONS.edit='<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>';
ICONS.trash='<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>';
ICONS.upload='<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>';
ICONS.download='<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>';
ICONS.printer='<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>';
ICONS.list='<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>';
ICONS.renew='<path d="M20 11a8 8 0 0 0-14.9-3.5M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.9 3.5M20 20v-4h-4"/><path d="m9.5 12 2 2 3.5-3.5"/>';
ICONS.paperclip='<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/>';
NAV_ICON.licenses="shield";

const licStaff=()=>STATE.role==="admin"||STATE.role==="reviewer";

/* ── التواريخ (ميلادي + هجري) ── */
function licDate(v){
  if(!v) return null;
  if(v instanceof Date) return isNaN(v)?null:new Date(v.getFullYear(),v.getMonth(),v.getDate(),12);
  if(typeof v==="number"){ const d=new Date(Math.round((v-25569)*864e5)); return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),12); }
  const s=String(v).trim(); let m;
  if((m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return new Date(+m[1],+m[2]-1,+m[3],12);
  if((m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/))) return new Date(+m[3],+m[2]-1,+m[1],12);
  const d=new Date(s); return isNaN(d)?null:new Date(d.getFullYear(),d.getMonth(),d.getDate(),12);
}
function licISO(d){ return d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`:""; }
function licToday(){ const t=new Date(); return new Date(t.getFullYear(),t.getMonth(),t.getDate(),12); }
function licGreg(d){ return d?new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn",{day:"numeric",month:"long",year:"numeric"}).format(d):"—"; }
function licHijri(d){ try{ return d?new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"long",year:"numeric"}).format(d):""; }catch(e){ return ""; } }
function hijriParts3(d){ const o={}; new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn",{year:"numeric",month:"numeric",day:"numeric"}).formatToParts(d).forEach(p=>o[p.type]=p.value); return {y:parseInt(o.year,10),m:parseInt(o.month,10),d:parseInt(o.day,10)}; }
function hijriToGreg(y,m,d){
  const est=new Date(622,6,16,12).getTime()+((y-1)*354.36707+(m-1)*29.530589+(d-1))*864e5;
  for(let k=0;k<=60;k++) for(const s of (k?[k,-k]:[0])){ const t=new Date(est+s*864e5); const h=hijriParts3(t); if(h.y===y&&h.m===m&&h.d===d) return new Date(t.getFullYear(),t.getMonth(),t.getDate(),12); }
  return null;
}
const HIJRI_MONTHS=["محرم","صفر","ربيع الأول","ربيع الآخر","جمادى الأولى","جمادى الآخرة","رجب","شعبان","رمضان","شوال","ذو القعدة","ذو الحجة"];

/* ── الحالة (نفس منطق ملف الإكسل) ── */
function licStatus(l){
  const e=licDate(l.expiryDate);
  if(!e) return {key:"none",label:"بدون تاريخ انتهاء",days:null,pct:0};
  const days=Math.round((e-licToday())/864e5);
  const i=licDate(l.issueDate);
  const total=i&&e>i?(e-i)/864e5:365;
  const pct=Math.max(0,Math.min(1,days/total));
  if(days<=0) return {key:"expired",label:"انتهت",days,pct:0};
  if(days<LIC_NEAR_DAYS) return {key:"near",label:"شارفت على الانتهاء",days,pct};
  return {key:"active",label:"فعالة",days,pct};
}
function licDaysText(st){
  if(st.days===null) return "—";
  if(st.days===0) return "تنتهي اليوم";
  if(st.days<0) return `منتهية منذ ${Math.abs(st.days)} يوم`;
  return `متبقي ${st.days} يوم`;
}
function licRing(st,size){
  size=size||52; const r=size/2-5, C=2*Math.PI*r, len=C*st.pct;
  const col={expired:"#d14343",near:"#e08a00",active:"#14936a",none:"#a19eba"}[st.key];
  const txt=st.days===null?"—":(st.days<=0?"!":(st.days>999?Math.round(st.days/365)+"س":st.days));
  return `<svg class="lic-ring ${st.key}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--border)" stroke-width="5"/>
    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round"
      stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${size/2} ${size/2})" class="lic-ring-arc"/>
    <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-size="${size>60?15:12}" font-weight="800" fill="${col}">${txt}</text></svg>`;
}
function licChip(st){ return `<span class="lic-chip ${st.key}">${st.label}</span>`; }

/* ── التخزين والاتصال ── */
function licCache(){ setLS("ed_licenses",JSON.stringify(LIC.list)); setLS("ed_lic_log",JSON.stringify(LIC.log.slice(0,200))); }
function licReadCache(){ try{ return {list:JSON.parse(getLS("ed_licenses")||"null"),log:JSON.parse(getLS("ed_lic_log")||"[]")}; }catch(e){ return {list:null,log:[]}; } }
function licJsonp(action,payload,cb){
  const fn="licb_"+Date.now()+"_"+Math.floor(Math.random()*1e6); let done=false;
  const s=document.createElement("script");
  const fin=(res)=>{ if(done)return; done=true; clearTimeout(t); window[fn]=function(){}; s.remove(); cb&&cb(res); };
  window[fn]=fin;
  s.src=LICENSE_API+"?"+new URLSearchParams({action,callback:fn,payload:JSON.stringify(payload||{})});
  s.onerror=()=>fin({ok:false,error:"تعذّر الاتصال بسكربت التراخيص"});
  const t=setTimeout(()=>fin({ok:false,error:"انتهت مهلة الاتصال"}),30000);
  document.body.appendChild(s);
}
function licPost(action,payload,cb){
  fetch(LICENSE_API,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({action},payload))})
    .then(r=>r.json()).then(res=>cb&&cb(res)).catch(()=>licJsonp(action,payload,cb));
}
function licLoad(done){
  const after=(ok)=>{ LIC.err=!ok; licRender(); licUpdateBell(); if(done) done({ok}); };
  if(!LICENSE_API){
    const c=licReadCache();
    LIC.list=Array.isArray(c.list)?c.list:LIC_SEED.map(x=>Object.assign({createdBy:"استيراد Excel",createdAt:new Date().toISOString()},x));
    LIC.log=c.log||[]; if(!Array.isArray(c.list)) licCache();
    LIC.loaded=true; after(true); return;
  }
  licJsonp("list",{},(res)=>{
    if(res&&res.ok&&Array.isArray(res.data)){ licDetectChanges(res.data); LIC.list=res.data; LIC.log=res.log||[]; LIC.loaded=true; licCache(); after(true); }
    else { const c=licReadCache(); if(!LIC.loaded&&Array.isArray(c.list)){ LIC.list=c.list; LIC.log=c.log; } after(false); }
  });
}
/* تنبيه جميل عند أي تحديث من مستخدم آخر */
function licDetectChanges(fresh){
  const prev=LIC.seen; LIC.seen={}; fresh.forEach(l=>LIC.seen[l.id]=l.updatedAt||l.createdAt||"");
  if(!prev) return;
  const changed=fresh.filter(l=>(prev[l.id]===undefined||(l.updatedAt&&l.updatedAt!==prev[l.id]))&&(l.updatedBy||l.createdBy)!==STATE.user);
  changed.forEach(l=>LIC.flash.add(l.id));
  if(changed.length===1) licNotify("🔔",`تحديث على «${changed[0].type}»`,`${changed[0].company||""} — بواسطة ${changed[0].updatedBy||changed[0].createdBy||"مستخدم"}`);
  else if(changed.length>1) licNotify("🔔",`${changed.length} تحديثات جديدة على التراخيص`,"اضغط لعرضها");
}
function licWrite(action,payload,okMsg,after){
  if(!LICENSE_API){ licCache(); licRender(); licUpdateBell(); if(okMsg) toast(okMsg,"ok"); after&&after(); return; }
  licCache(); licRender(); licUpdateBell();
  licPost(action,Object.assign({user:STATE.user},payload),(res)=>{
    if(res&&res.ok){ if(okMsg) toast(okMsg,"ok"); after&&after(); setTimeout(()=>licLoad(),800); }
    else { toast("⚠️ لم يُحفظ في الشيت: "+((res&&res.error)||"لا يوجد رد"),"err"); licLoad(); }
  });
}
function licAddLog(action,l,summary){
  const e={time:new Date().toISOString(),user:STATE.user||"",action,licenseId:l.id,summary:summary||`${l.type} — ${l.company||""}`};
  LIC.log.unshift(e); return e;
}

/* ── الواجهة الرئيسية ── */
function renderLicenses(){ if(!LIC.loaded) licLoad(); else licRender(); }
function licSetFilter(f){ LIC.filter=f; licRender(); const el=document.getElementById("licListWrap"); if(el) el.scrollIntoView({behavior:"smooth",block:"start"}); }
function licRender(){
  const page=document.getElementById("page-licenses"); if(!page) return;
  const all=LIC.list.map(l=>({l,st:licStatus(l)}));
  const cnt={all:all.length,active:0,near:0,expired:0,none:0}; all.forEach(x=>cnt[x.st.key]++);
  // KPIs
  document.getElementById("licKpis").innerHTML=
    kpiHTML("📑","إجمالي التراخيص",cnt.all,"b-green","licSetFilter('all')")+
    kpiHTML("✅","فعالة",cnt.active,"b-blue","licSetFilter('active')")+
    kpiHTML("⏳","شارفت على الانتهاء",cnt.near,"b-gold","licSetFilter('near')")+
    kpiHTML("🔴","انتهت",cnt.expired,"b-red","licSetFilter('expired')");
  // local-mode note
  const note=document.getElementById("licLocalNote");
  if(note) note.innerHTML=LICENSE_API?(LIC.err?`<div class="lic-note">${ico("alert")}<div><b>تعذّر الاتصال بسكربت التراخيص.</b> تأكد أن النشر على «Anyone» ثم اضغط «تحديث».${LIC.list.length?" المعروض الآن آخر نسخة محفوظة.":""}</div></div>`:""):`<div class="lic-note">${ico("alert")}<div><b>وضع الحفظ المحلي:</b> التراخيص محفوظة في هذا المتصفح فقط. لمشاركتها مع الفريق انشر «سكربت التراخيص» وضع رابطه في المنصة.</div></div>`;
  // filters
  const companies=[...new Set(LIC.list.map(l=>l.company).filter(Boolean))].sort();
  const types=[...new Set(LIC.list.map(l=>l.type).filter(Boolean))].sort();
  const cSel=document.getElementById("licCompany"), tSel=document.getElementById("licType");
  const keepC=cSel.value, keepT=tSel.value;
  cSel.innerHTML=`<option value="">كل الشركات</option>`+companies.map(c=>`<option>${esc(c)}</option>`).join(""); cSel.value=companies.includes(keepC)?keepC:"";
  tSel.innerHTML=`<option value="">كل الأنواع</option>`+types.map(c=>`<option>${esc(c)}</option>`).join(""); tSel.value=types.includes(keepT)?keepT:"";
  document.querySelectorAll("#licChips .lic-fchip").forEach(b=>{ b.classList.toggle("on",b.dataset.f===LIC.filter); const n=b.querySelector("i"); if(n) n.textContent=cnt[b.dataset.f]??cnt.all; });
  // rows
  const q=(document.getElementById("licSearch").value||"").trim().toLowerCase();
  let rows=all.filter(x=>LIC.filter==="all"||x.st.key===LIC.filter)
    .filter(x=>!cSel.value||x.l.company===cSel.value).filter(x=>!tSel.value||x.l.type===tSel.value)
    .filter(x=>!q||[x.l.type,x.l.company,x.l.number,x.l.notes].join(" ").toLowerCase().includes(q));
  const ord={expired:0,near:1,active:2,none:3};
  rows.sort((a,b)=>ord[a.st.key]-ord[b.st.key]||((a.st.days??1e9)-(b.st.days??1e9)));
  const view=LIC.view||(window.innerWidth<1366?"cards":"table");
  document.querySelectorAll("#licViewToggle button").forEach(b=>b.classList.toggle("on",b.dataset.v===view));
  const wrap=document.getElementById("licListWrap");
  if(!rows.length){ wrap.innerHTML=`<div class="empty" style="padding:40px;text-align:center"><div class="ei">🛡️</div><p>${LIC.list.length?"لا توجد تراخيص مطابقة":"لا توجد تراخيص بعد — أضف أول ترخيص"}</p></div>`; }
  else if(view==="cards") wrap.innerHTML=`<div class="lic-cards">${rows.map(licCardHTML).join("")}</div>`;
  else wrap.innerHTML=`<div class="tbl-wrap"><table class="lic-table"><thead><tr><th>#</th><th>الرخصة / الشهادة</th><th>الشركة</th><th>تاريخ الإصدار</th><th>تاريخ الانتهاء</th><th>المتبقي</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>${rows.map((x,i)=>licRowHTML(x,i)).join("")}</tbody></table></div>`;
  licRenderTimeline(all); licRenderLog(); licUpdateNavBadge(cnt);
  setTimeout(()=>LIC.flash.clear(),2600);
}
function licActions(l){
  if(!licStaff()) return "";
  return `<button class="act-btn lic-renew" title="تجديد" onclick="event.stopPropagation();licRenew(${jsArg(l.id)})">${ico("renew")} تجديد</button>
    <button class="act-btn" title="تعديل" onclick="event.stopPropagation();licOpenForm(${jsArg(l.id)})">${ico("edit")}</button>
    <button class="act-btn" title="تذكير في التقويم" onclick="event.stopPropagation();licICS(${jsArg(l.id)})">${ico("calendar")}</button>
    <button class="act-btn lic-del" title="حذف" onclick="event.stopPropagation();licDelete(${jsArg(l.id)})">${ico("trash")}</button>`;
}
function licFileLink(l){ return l.fileUrl?`<a class="lic-file" href="${safeUrl(l.fileUrl)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${ico("paperclip")} ${esc(l.fileName||"عرض")}</a>`:(l.fileName?`<span class="lic-file off">${esc(l.fileName)}</span>`:`<span class="lic-muted">—</span>`); }
function licHijriShort(d){ try{ const h=hijriParts3(d); return `${h.y}/${String(h.m).padStart(2,"0")}/${String(h.d).padStart(2,"0")}`; }catch(e){ return ""; } }
function licDateCell(v){ const d=licDate(v); return d?`<b class="lic-dt">${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getDate()).padStart(2,"0")}</b><small class="lic-dtw"><span class="lic-dt">${licHijriShort(d)}</span> هـ</small>`:`<span class="lic-muted">—</span>`; }
function licRowHTML(x,i){
  const l=x.l, st=x.st;
  return `<tr class="lic-row ${st.key}${LIC.flash.has(l.id)?" lic-flash":""}" id="lic-${esc(l.id)}" onclick="licOpenView(${jsArg(l.id)})">
    <td>${i+1}</td>
    <td class="cell-2 lic-name"><b>${esc(l.type)}</b><small>رقم: ${esc(l.number||"—")}</small>${l.fileUrl||l.fileName?`<div style="margin-top:5px">${licFileLink(l)}</div>`:""}</td>
    <td class="cell-2 lic-co"><span>${esc(l.company||"—")}</span></td>
    <td class="cell-2">${licDateCell(l.issueDate)}</td>
    <td class="cell-2">${licDateCell(l.expiryDate)}</td>
    <td><div class="lic-left">${licRing(st,46)}<small>${licDaysText(st)}</small></div></td>
    <td>${licChip(st)}</td>
    <td onclick="event.stopPropagation()" class="lic-acts">${licActions(l)}</td></tr>`;
}
function licCardHTML(x){
  const l=x.l, st=x.st;
  return `<div class="lic-card ${st.key}${LIC.flash.has(l.id)?" lic-flash":""}" id="lic-${esc(l.id)}" onclick="licOpenView(${jsArg(l.id)})">
    <div class="lic-card-top">${licRing(st,72)}<div class="lic-card-ttl"><b>${esc(l.type)}</b><span>${esc(l.company||"—")}</span>${licChip(st)}</div></div>
    <div class="lic-card-meta">
      <div><small>رقم الرخصة</small><b>${esc(l.number||"—")}</b></div>
      <div><small>الانتهاء</small><b>${licGreg(licDate(l.expiryDate))}</b><em>${licHijri(licDate(l.expiryDate))}</em></div>
    </div>
    <div class="lic-card-foot"><span>${licDaysText(st)}</span>${licFileLink(l)}</div>
    <div class="lic-card-acts" onclick="event.stopPropagation()">${licActions(l)}</div></div>`;
}
function licRenderTimeline(all){
  const el=document.getElementById("licTimeline"); if(!el) return;
  const items=all.filter(x=>x.st.days!==null&&x.st.days<=180).sort((a,b)=>a.st.days-b.st.days).slice(0,12);
  if(!items.length){ el.innerHTML=`<div class="lic-empty-ok">${ico("check")}<b>لا توجد تجديدات خلال 6 أشهر</b><span>كل التراخيص بوضع ممتاز</span></div>`; return; }
  el.innerHTML=`<div class="lic-tl">${items.map(x=>{ const d=licDate(x.l.expiryDate);
    return `<div class="lic-tl-item ${x.st.key}" onclick="licOpenView(${jsArg(x.l.id)})"><span class="lic-tl-dot"></span>
      <div class="lic-tl-date"><b>${d.getDate()}</b><small>${new Intl.DateTimeFormat("ar-SA-u-ca-gregory",{month:"short"}).format(d)}</small></div>
      <div class="lic-tl-body"><b>${esc(x.l.type)}</b><small>${esc(x.l.company||"")}</small><em>${licDaysText(x.st)}</em></div></div>`; }).join("")}</div>`;
}
function licAgo(t){ const s=(Date.now()-new Date(t))/1000; if(isNaN(s)) return ""; if(s<60) return "الآن"; if(s<3600) return `قبل ${Math.floor(s/60)} دقيقة`; if(s<86400) return `قبل ${Math.floor(s/3600)} ساعة`; if(s<86400*30) return `قبل ${Math.floor(s/86400)} يوم`; return licGreg(new Date(t)); }
function licRenderLog(){
  const el=document.getElementById("licLog"); if(!el) return;
  const A={add:["plus","أضاف"],edit:["edit","عدّل"],renew:["renew","جدّد"],delete:["trash","حذف"],import:["upload","استورد"]};
  const rows=(LIC.log||[]).slice(0,12);
  el.innerHTML=rows.length?rows.map(e=>{ const a=A[e.action]||["file","حدّث"];
    return `<div class="lic-log-item ${esc(e.action)}"><span class="lic-log-ic">${ico(a[0])}</span><div><b>${esc(e.user||"مستخدم")}</b> ${a[1]} <span>${esc(e.summary||"")}</span><small>${licAgo(e.time)}</small></div></div>`; }).join("")
    :`<div class="lic-muted" style="padding:14px;text-align:center">لا توجد تحديثات بعد</div>`;
}

/* ── تفاصيل ترخيص ── */
function licFind(id){ return LIC.list.find(l=>String(l.id)===String(id)); }
function licModal(id,html,wide){
  let ov=document.getElementById(id);
  if(!ov){ ov=document.createElement("div"); ov.id=id; ov.className="overlay"; ov.addEventListener("click",e=>{ if(e.target===ov) ov.classList.remove("show"); }); document.body.appendChild(ov); }
  ov.innerHTML=`<div class="modal" style="max-width:${wide||620}px">${html}</div>`; ov.classList.add("show"); return ov;
}
function licClose(id){ const o=document.getElementById(id); if(o) o.classList.remove("show"); }
function licOpenView(id){
  const l=licFind(id); if(!l) return; const st=licStatus(l);
  const row=(k,v)=>`<div class="lic-kv"><span>${k}</span><b>${v}</b></div>`;
  const hist=(LIC.log||[]).filter(e=>String(e.licenseId)===String(l.id)).slice(0,8);
  licModal("licViewOv",`<div class="modal-head"><div class="ti"><h2>${esc(l.type)}</h2><p>${esc(l.company||"")}</p></div><button class="close-x" onclick="licClose('licViewOv')">✕</button></div>
    <div class="modal-body"><div class="lic-view-hero ${st.key}">${licRing(st,96)}<div><div class="lic-view-days">${licDaysText(st)}</div>${licChip(st)}</div></div>
      ${row("رقم الرخصة / الشهادة",esc(l.number||"—"))}
      ${row("تاريخ الإصدار",licDate(l.issueDate)?`${licGreg(licDate(l.issueDate))} <small>(${licHijri(licDate(l.issueDate))})</small>`:"—")}
      ${row("تاريخ الانتهاء",licDate(l.expiryDate)?`${licGreg(licDate(l.expiryDate))} <small>(${licHijri(licDate(l.expiryDate))})</small>`:"—")}
      ${row("الملف",licFileLink(l))}
      ${l.notes?row("الملاحظات",esc(l.notes)):""}
      ${row("آخر تحديث",esc(l.updatedBy||l.createdBy||"—")+(l.updatedAt||l.createdAt?` · ${licAgo(l.updatedAt||l.createdAt)}`:""))}
      ${hist.length?`<div class="lic-hist"><div class="lic-hist-t">سجل هذا الترخيص</div>${hist.map(e=>`<div><span>${esc(e.user||"")}</span> — ${esc(e.summary||e.action)} <small>${licAgo(e.time)}</small></div>`).join("")}</div>`:""}
    </div>
    <div class="modal-foot">${licStaff()?`<button class="btn btn-primary" onclick="licClose('licViewOv');licRenew(${jsArg(l.id)})">${ico("renew")} تجديد</button><button class="btn btn-ghost" onclick="licClose('licViewOv');licOpenForm(${jsArg(l.id)})">${ico("edit")} تعديل</button><button class="btn btn-ghost" onclick="licICS(${jsArg(l.id)})">${ico("calendar")} تذكير بالتقويم</button>`:""}<button class="btn btn-ghost" onclick="licClose('licViewOv')">إغلاق</button></div>`);
}

/* ── إضافة / تعديل ── */
let _licFile=null;
function licOpenForm(id){
  const l=id?licFind(id):null; _licFile=null;
  const companies=[...new Set([...COMPANIES.filter(c=>c!=="أخرى"),...LIC.list.map(x=>x.company)].filter(Boolean))];
  const types=[...new Set([...LIC_TYPES,...LIC.list.map(x=>x.type)].filter(Boolean))];
  licModal("licFormOv",`<div class="modal-head"><div class="ti"><h2>${l?"تعديل ترخيص":"إضافة ترخيص / شهادة"}</h2><p>البيانات نفس أعمدة «قائمة الرخص»</p></div><button class="close-x" onclick="licClose('licFormOv')">✕</button></div>
    <div class="modal-body"><div class="lic-form">
      <div class="field"><label>نوع الرخصة / الشهادة <span class="req">*</span></label><input id="lfType" list="lfTypes" value="${esc(l?l.type:"")}" placeholder="اختر أو اكتب النوع"><datalist id="lfTypes">${types.map(t=>`<option value="${esc(t)}">`).join("")}</datalist></div>
      <div class="field"><label>اسم الشركة <span class="req">*</span></label><input id="lfCompany" list="lfCompanies" value="${esc(l?l.company:"")}" placeholder="اختر أو اكتب اسم الشركة"><datalist id="lfCompanies">${companies.map(t=>`<option value="${esc(t)}">`).join("")}</datalist></div>
      <div class="field"><label>رقم الرخصة / الشهادة <span class="req">*</span></label><input id="lfNumber" value="${esc(l?l.number:"")}" placeholder="رقم الرخصة"></div>
      <div class="field"><label>تاريخ الإصدار</label><input type="date" id="lfIssue" value="${licISO(licDate(l&&l.issueDate))}" oninput="licHijriHint('lfIssue')"><small class="lic-hint" id="lfIssueH"></small></div>
      <div class="field"><label>تاريخ الانتهاء <span class="req">*</span></label><input type="date" id="lfExpiry" value="${licISO(licDate(l&&l.expiryDate))}" oninput="licHijriHint('lfExpiry')"><small class="lic-hint" id="lfExpiryH"></small>
        <div class="lic-quick"><button type="button" onclick="licAddYears(1)">+ سنة</button><button type="button" onclick="licAddYears(2)">+ سنتين</button><button type="button" onclick="licAddYears(3)">+ 3 سنوات</button><button type="button" onclick="licAddYears(5)">+ 5 سنوات</button></div></div>
      <div class="field lic-span"><label>الملاحظات</label><textarea id="lfNotes" placeholder="أي ملاحظات">${esc(l?l.notes:"")}</textarea></div>
      <div class="field lic-span"><label>ملف الرخصة</label>
        <div class="file-drop" onclick="document.getElementById('lfFile').click()"><div class="fi">${ico("upload")}</div><div class="ft">اضغط لرفع ملف الرخصة (PDF, صورة)</div><div class="fn" id="lfFileName">${l&&l.fileName?"الحالي: "+esc(l.fileName):""}</div></div>
        <input type="file" id="lfFile" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" style="display:none" onchange="licPickFile(this,'lfFileName')">
        <input id="lfUrl" value="${esc(l?l.fileUrl:"")}" placeholder="أو الصق رابط الملف (SharePoint / Drive)" style="margin-top:8px"></div>
    </div></div>
    <div class="modal-foot"><button class="btn btn-primary" id="lfSave" onclick="licSaveForm(${l?jsArg(l.id):"null"})">${ico("check")} حفظ</button><button class="btn btn-ghost" onclick="licClose('licFormOv')">إلغاء</button></div>`,760);
  licHijriHint("lfIssue"); licHijriHint("lfExpiry");
  setTimeout(()=>{ const f=document.getElementById(l?"lfExpiry":"lfType"); f&&f.focus(); },120);
}
function licHijriHint(id){ const v=document.getElementById(id), h=document.getElementById(id+"H"); if(!v||!h) return; const d=licDate(v.value); h.textContent=d?`الموافق: ${licHijri(d)}`:""; }
function licAddYears(n){
  const ex=document.getElementById("lfExpiry"), is=document.getElementById("lfIssue");
  const base=licDate(is.value)||licToday(); const d=new Date(base); d.setFullYear(d.getFullYear()+n);
  ex.value=licISO(d); licHijriHint("lfExpiry");
}
function licPickFile(inp,labelId){
  const f=inp.files&&inp.files[0]; if(!f) return;
  if(fileTooBig(f)){ inp.value=""; return; }
  const lbl=document.getElementById(labelId); lbl.textContent="⏳ "+f.name;
  const r=new FileReader(); r.onload=()=>{ _licFile={name:f.name,type:f.type,data:r.result.split(",")[1]}; lbl.textContent="✓ "+f.name; }; r.readAsDataURL(f);
}
function licUploadThen(ref,cb){
  if(!_licFile){ cb(null); return; }
  if(SHEET_API.includes("PUT_YOUR")){ cb({name:_licFile.name,url:""}); return; }
  toast("⏳ جاري رفع الملف...","ok");
  uploadOneFile(_licFile,ref,(res)=>{ if(res&&res.ok) cb({name:res.name,url:res.url}); else { toast("⚠️ تعذّر رفع الملف","err"); cb({name:_licFile.name,url:""}); } });
}
function licSaveForm(id){
  const g=k=>document.getElementById(k).value.trim();
  const data={type:g("lfType"),company:g("lfCompany"),number:g("lfNumber"),issueDate:g("lfIssue"),expiryDate:g("lfExpiry"),notes:g("lfNotes"),fileUrl:g("lfUrl")};
  const miss=[["lfType",data.type],["lfCompany",data.company],["lfNumber",data.number],["lfExpiry",data.expiryDate]].filter(x=>!x[1]);
  document.querySelectorAll("#licFormOv input").forEach(i=>i.style.borderColor="");
  if(miss.length){ miss.forEach(m=>document.getElementById(m[0]).style.borderColor="var(--red)"); toast("الرجاء تعبئة الحقول المطلوبة","err"); return; }
  if(data.issueDate&&data.expiryDate&&data.issueDate>data.expiryDate){ toast("تاريخ الانتهاء قبل تاريخ الإصدار","err"); return; }
  const dup=LIC.list.find(x=>x.id!==id&&x.number&&x.number===data.number&&x.type===data.type);
  if(dup){ toast("يوجد ترخيص بنفس النوع والرقم","err"); return; }
  const btn=document.getElementById("lfSave"); btn.disabled=true;
  licUploadThen(data.number,(file)=>{
    const now=new Date().toISOString();
    let l=id?licFind(id):null; const wasNew=!l;
    if(!l){ l={id:"LIC-"+Date.now(),createdBy:STATE.user,createdAt:now}; LIC.list.unshift(l); }
    const prevSt=licStatus(l).key;
    Object.assign(l,data,{updatedBy:STATE.user,updatedAt:now});
    if(file){ l.fileName=file.name; if(file.url) l.fileUrl=file.url; }
    else if(!l.fileUrl){ /* بدون ملف */ }
    if(data.fileUrl&&!file&&!l.fileName) l.fileName="رابط الملف";
    licAddLog(wasNew?"add":"edit",l);
    licClose("licFormOv"); LIC.flash.add(l.id);
    const renewed=!wasNew&&(prevSt==="expired"||prevSt==="near")&&licStatus(l).key==="active";
    licWrite("save",{license:l,log:LIC.log[0]},wasNew?"✓ تمت إضافة الترخيص":"✓ تم حفظ التعديلات",()=>{ if(renewed) celebrate("🎉 تم تجديد الترخيص بنجاح"); });
  });
}

/* ── تجديد سريع ── */
function licRenew(id){
  const l=licFind(id); if(!l) return; _licFile=null;
  const old=licDate(l.expiryDate); const base=old&&old>licToday()?old:licToday();
  const next=new Date(base); next.setFullYear(next.getFullYear()+1);
  licModal("licRenewOv",`<div class="modal-head"><div class="ti"><h2>${ico("renew")} تجديد الترخيص</h2><p>${esc(l.type)} — ${esc(l.company||"")}</p></div><button class="close-x" onclick="licClose('licRenewOv')">✕</button></div>
    <div class="modal-body"><div class="lic-renew-cur">${licRing(licStatus(l),64)}<div><small>الانتهاء الحالي</small><b>${licGreg(old)}</b><span>${licDaysText(licStatus(l))}</span></div></div>
    <div class="lic-form">
      <div class="field"><label>تاريخ الإصدار الجديد</label><input type="date" id="lfIssue" value="${licISO(licToday())}" oninput="licHijriHint('lfIssue')"><small class="lic-hint" id="lfIssueH"></small></div>
      <div class="field"><label>تاريخ الانتهاء الجديد <span class="req">*</span></label><input type="date" id="lfExpiry" value="${licISO(next)}" oninput="licHijriHint('lfExpiry')"><small class="lic-hint" id="lfExpiryH"></small>
        <div class="lic-quick"><button type="button" onclick="licAddYears(1)">+ سنة</button><button type="button" onclick="licAddYears(2)">+ سنتين</button><button type="button" onclick="licAddYears(5)">+ 5 سنوات</button></div></div>
      <div class="field lic-span"><label>ملف الرخصة الجديد</label><div class="file-drop" onclick="document.getElementById('lfFile').click()"><div class="fi">${ico("upload")}</div><div class="ft">اختياري — ارفع نسخة الرخصة المجددة</div><div class="fn" id="lfRenewName"></div></div>
        <input type="file" id="lfFile" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" style="display:none" onchange="licPickFile(this,'lfRenewName')"></div>
    </div></div>
    <div class="modal-foot"><button class="btn btn-primary" id="lfSave" onclick="licSaveRenew(${jsArg(l.id)})">${ico("check")} تأكيد التجديد</button><button class="btn btn-ghost" onclick="licClose('licRenewOv')">إلغاء</button></div>`,560);
  licHijriHint("lfIssue"); licHijriHint("lfExpiry");
}
function licSaveRenew(id){
  const l=licFind(id); if(!l) return;
  const ex=document.getElementById("lfExpiry").value, is=document.getElementById("lfIssue").value;
  if(!ex){ toast("حدد تاريخ الانتهاء الجديد","err"); return; }
  if(licDate(ex)<=licToday()){ toast("تاريخ الانتهاء الجديد يجب أن يكون بعد اليوم","err"); return; }
  document.getElementById("lfSave").disabled=true;
  licUploadThen(l.number,(file)=>{
    const oldEx=l.expiryDate;
    Object.assign(l,{issueDate:is||l.issueDate,expiryDate:ex,updatedBy:STATE.user,updatedAt:new Date().toISOString()});
    if(file){ l.fileName=file.name; if(file.url) l.fileUrl=file.url; }
    licAddLog("renew",l,`${l.type} حتى ${licGreg(licDate(ex))}`+(oldEx?` (كان ${licGreg(licDate(oldEx))})`:""));
    licClose("licRenewOv"); LIC.flash.add(l.id);
    licWrite("save",{license:l,log:LIC.log[0]},null,()=>celebrate("🎉 تم تجديد الترخيص بنجاح"));
  });
}

/* ── حذف (بتأكيد) ── */
function licDelete(id){
  const l=licFind(id); if(!l) return;
  licModal("licConfirmOv",`<div class="modal-head"><div class="ti"><h2>حذف الترخيص</h2><p>لا يمكن التراجع عن هذا الإجراء</p></div><button class="close-x" onclick="licClose('licConfirmOv')">✕</button></div>
    <div class="modal-body"><div class="lic-confirm">${ico("trash")}<div>سيتم حذف <b>${esc(l.type)}</b> رقم <b>${esc(l.number||"—")}</b> لـ ${esc(l.company||"")}.</div></div></div>
    <div class="modal-foot"><button class="btn btn-primary" style="background:var(--red)!important" onclick="licDoDelete(${jsArg(id)})">نعم، احذف</button><button class="btn btn-ghost" onclick="licClose('licConfirmOv')">إلغاء</button></div>`,460);
}
function licDoDelete(id){
  const l=licFind(id); if(!l) return;
  LIC.list=LIC.list.filter(x=>x!==l); licAddLog("delete",l); licClose("licConfirmOv");
  licWrite("delete",{id:l.id,log:LIC.log[0]},"✓ تم حذف الترخيص");
}

/* ── تذكير بالتقويم (ics) قبل الانتهاء بـ 30 يوم ── */
function licICS(id){
  const l=licFind(id); const e=l&&licDate(l.expiryDate); if(!e){ toast("لا يوجد تاريخ انتهاء لهذا الترخيص","err"); return; }
  const r=new Date(e); r.setDate(r.getDate()-30); if(r<licToday()) r.setTime(licToday().getTime());
  const f=d=>`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}`;
  const end=new Date(r); end.setDate(end.getDate()+1);
  const txt=s=>String(s||"").replace(/[\\;,]/g,m=>"\\"+m).replace(/\n/g,"\\n");
  const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Bahra Electric//Licenses//AR","CALSCALE:GREGORIAN","BEGIN:VEVENT",
    `UID:${txt(l.id)}-${f(e)}@bahra-licenses`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,"").slice(0,15)}Z`,
    `DTSTART;VALUE=DATE:${f(r)}`,`DTEND;VALUE=DATE:${f(end)}`,
    `SUMMARY:${txt("تجديد: "+l.type+" — "+(l.company||""))}`,
    `DESCRIPTION:${txt("رقم الرخصة: "+(l.number||"")+"\nتاريخ الانتهاء: "+licGreg(e)+" ("+licHijri(e)+")")}`,
    "BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:PT9H",`DESCRIPTION:${txt("تجديد "+l.type)}`,"END:VALARM",
    "BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:P23DT9H",`DESCRIPTION:${txt("آخر أسبوع قبل انتهاء "+l.type)}`,"END:VALARM",
    "END:VEVENT","END:VCALENDAR"].join("\r\n");
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([ics],{type:"text/calendar;charset=utf-8"}));
  a.download=`تذكير-${l.type}-${l.number||""}.ics`; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},200);
  toast("📅 تم تنزيل تذكير التقويم (قبل الانتهاء بـ 30 يوم)","ok");
}

/* ── تصدير وطباعة ── */
function licExportCSV(){
  if(!LIC.list.length){ toast("لا توجد بيانات للتصدير","err"); return; }
  const H=["م","نوع الرخصة / الشهادة","اسم الشركة","رقم الرخصة / الشهادة","تاريخ الإصدار","تاريخ الإصدار (هجري)","تاريخ الإنتهاء","تاريخ الإنتهاء (هجري)","الحالة","الأيام المتبقية","الملاحظات","ملف الرخصة"];
  const rows=LIC.list.map((l,i)=>{ const st=licStatus(l), is=licDate(l.issueDate), ex=licDate(l.expiryDate);
    return [i+1,l.type,l.company,l.number,licISO(is),licHijri(is),licISO(ex),licHijri(ex),st.label,st.days??"",l.notes,l.fileUrl||l.fileName]; });
  const csv="﻿"+[H,...rows].map(r=>r.map(c=>{ let v=String(c==null?"":c); if(/^[=+\-@\t\r]/.test(v)) v="'"+v; return `"${v.replace(/"/g,'""')}"`; }).join(",")).join("\n");
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download="قائمة_الرخص_"+licISO(licToday())+".csv"; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},200);
  toast("✅ تم تصدير قائمة الرخص","ok");
}
function licPrint(){
  const w=window.open("","_blank"); if(!w){ toast("المتصفح منع النافذة المنبثقة — اسمح بها لعرض التقرير","err"); return; }
  const all=LIC.list.map(l=>({l,st:licStatus(l)})); const ord={expired:0,near:1,active:2,none:3};
  all.sort((a,b)=>ord[a.st.key]-ord[b.st.key]||((a.st.days??1e9)-(b.st.days??1e9)));
  const c={active:0,near:0,expired:0}; all.forEach(x=>c[x.st.key]!==undefined&&c[x.st.key]++);
  const col={expired:"#b42318",near:"#a96500",active:"#118259",none:"#6a6789"};
  w.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>قائمة الرخص</title><style>
    body{font-family:'Sakkal Majalla','Segoe UI',Tahoma,sans-serif;font-size:17px;padding:32px;color:#1b1838}
    .head{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2c2660;padding-bottom:14px;margin-bottom:18px}
    .head img{height:46px}h1{color:#2c2660;margin:0}.k{display:flex;gap:12px;margin:14px 0}.k div{flex:1;background:#f5f5fa;border:1px solid #e7e5f1;border-radius:10px;padding:12px;text-align:center}
    .k b{display:block;font-size:1.6rem;color:#2c2660}table{width:100%;border-collapse:collapse;font-size:15px}th{background:#2c2660;color:#fff;padding:9px;text-align:right}
    td{padding:8px 9px;border-bottom:1px solid #e7e5f1}small{color:#6a6789}.s{font-weight:800}@media print{.np{display:none}}</style></head><body>
    <div class="head"><div><h1>قائمة الرخص والشهادات</h1><small>بتاريخ ${licGreg(licToday())} — ${licHijri(licToday())}</small></div><img src="${LOGO}"></div>
    <div class="k"><div><b>${all.length}</b>إجمالي</div><div><b style="color:#118259">${c.active}</b>فعالة</div><div><b style="color:#a96500">${c.near}</b>شارفت على الانتهاء</div><div><b style="color:#b42318">${c.expired}</b>انتهت</div></div>
    <table><tr><th>م</th><th>نوع الرخصة</th><th>الشركة</th><th>الرقم</th><th>الإصدار</th><th>الانتهاء</th><th>الحالة</th><th>الملاحظات</th></tr>
    ${all.map((x,i)=>{ const is=licDate(x.l.issueDate), ex=licDate(x.l.expiryDate); return `<tr><td>${i+1}</td><td>${esc(x.l.type)}</td><td>${esc(x.l.company||"")}</td><td>${esc(x.l.number||"")}</td>
      <td>${is?licGreg(is)+"<br><small>"+licHijri(is)+"</small>":"—"}</td><td>${ex?licGreg(ex)+"<br><small>"+licHijri(ex)+"</small>":"—"}</td>
      <td class="s" style="color:${col[x.st.key]}">${x.st.label}<br><small>${licDaysText(x.st)}</small></td><td>${esc(x.l.notes||"")}</td></tr>`; }).join("")}</table>
    <div class="np" style="text-align:center;margin-top:20px"><button onclick="print()" style="background:#2c2660;color:#fff;border:0;padding:10px 26px;border-radius:9px;font-size:16px;cursor:pointer">🖨️ طباعة / حفظ PDF</button></div></body></html>`);
  w.document.close();
}

/* ── استيراد من ملف الإكسل (قائمة الرخص) ── */
function licImportPick(){ document.getElementById("licImportFile").click(); }
function licLoadXLSX(cb){
  if(window.XLSX) return cb();
  const s=document.createElement("script"); s.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
  s.onload=cb; s.onerror=()=>toast("تعذّر تحميل قارئ ملفات Excel","err"); document.head.appendChild(s);
}
function licImportFile(inp){
  const f=inp.files&&inp.files[0]; inp.value=""; if(!f) return;
  toast("⏳ جاري قراءة الملف...","ok");
  licLoadXLSX(()=>{
    const r=new FileReader();
    r.onload=()=>{
      try{
        const wb=XLSX.read(new Uint8Array(r.result),{type:"array",cellDates:true});
        const found=[];
        wb.SheetNames.forEach(sn=>{
          const ws=wb.Sheets[sn]; const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});
          const hi=rows.findIndex(r=>r&&r.some(c=>/نوع الرخصة/.test(String(c||""))));
          if(hi<0) return;
          const H=rows[hi].map(c=>String(c||"").trim());
          const col=re=>H.findIndex(h=>re.test(h));
          const ci={type:col(/نوع الرخصة/),company:col(/اسم الشركة|الشركة/),number:col(/رقم الرخصة/),issue:col(/الإصدار/),expiry:col(/الإنتهاء|الانتهاء/),notes:col(/الملاحظات/),file:col(/ملف/)};
          for(let i=hi+1;i<rows.length;i++){
            const row=rows[i]; if(!row) continue; const v=k=>ci[k]>=0?row[ci[k]]:null;
            const type=String(v("type")||"").trim(), number=String(v("number")||"").trim();
            if(!type||(!number&&!v("expiry"))) continue;
            let fileUrl=""; if(ci.file>=0){ const addr=XLSX.utils.encode_cell({r:i,c:ci.file}); const cell=ws[addr]; if(cell&&cell.l&&cell.l.Target) fileUrl=cell.l.Target; }
            found.push({type,company:String(v("company")||"").trim(),number,issueDate:licISO(licDate(v("issue"))),expiryDate:licISO(licDate(v("expiry"))),notes:String(v("notes")||"").trim(),fileName:String(v("file")||"").trim(),fileUrl});
          }
        });
        if(!found.length){ toast("لم أجد جدول «نوع الرخصة» في الملف","err"); return; }
        const now=new Date().toISOString(); let added=0, updated=0;
        found.forEach((x,k)=>{
          const ex=LIC.list.find(l=>l.type===x.type&&l.number&&l.number===x.number);
          if(ex){ Object.assign(ex,Object.fromEntries(Object.entries(x).filter(([,v])=>v)),{updatedBy:STATE.user,updatedAt:now}); updated++; }
          else { LIC.list.push(Object.assign({id:"LIC-"+Date.now()+"-"+k,createdBy:STATE.user,createdAt:now,updatedBy:STATE.user,updatedAt:now},x)); added++; }
        });
        const lg=licAddLog("import",{id:""},`${added} جديد و ${updated} محدّث من ${f.name}`);
        licWrite("import",{licenses:LIC.list,log:lg},`✓ تم الاستيراد: ${added} جديد · ${updated} محدّث`);
      }catch(e){ console.error(e); toast("تعذّرت قراءة الملف","err"); }
    };
    r.readAsArrayBuffer(f);
  });
}

/* ── محوّل التاريخ (مثل الإكسل) ── */
function licConvInit(){
  const y=document.getElementById("hcY"); if(!y||y.options.length) return;
  const h=hijriParts3(licToday());
  document.getElementById("hcM").innerHTML=HIJRI_MONTHS.map((m,i)=>`<option value="${i+1}">${m}</option>`).join("");
  document.getElementById("hcD").innerHTML=Array.from({length:30},(_,i)=>`<option>${i+1}</option>`).join("");
  y.innerHTML=Array.from({length:61},(_,i)=>h.y-40+i).map(v=>`<option>${v}</option>`).join("");
  y.value=h.y; document.getElementById("hcM").value=h.m; document.getElementById("hcD").value=h.d;
  document.getElementById("gcDate").value=licISO(licToday());
  licConvH(); licConvG();
}
function licConvH(){ const d=hijriToGreg(+hcY.value,+hcM.value,+hcD.value); document.getElementById("hcOut").innerHTML=d?`${licGreg(d)} <small>${licISO(d)}</small>`:"تاريخ غير صحيح"; }
function licConvG(){ const d=licDate(document.getElementById("gcDate").value); document.getElementById("gcOut").innerHTML=d?`${licHijri(d)}`:"—"; }

/* ── الجرس + التنبيهات ── */
function licAlerts(){ return LIC.list.map(l=>({l,st:licStatus(l)})).filter(x=>x.st.key==="expired"||x.st.key==="near").sort((a,b)=>a.st.days-b.st.days); }
function licUpdateNavBadge(cnt){
  const b=document.getElementById("licNavBadge"); if(!b) return;
  const n=(cnt?cnt.near+cnt.expired:licAlerts().length);
  b.textContent=n; b.style.display=n?"inline-flex":"none";
}
function licUpdateBell(){
  const bell=document.getElementById("licBell"); if(!bell) return;
  bell.style.display=licStaff()?"":"none";
  const n=licAlerts().length, badge=document.getElementById("licBellN");
  badge.textContent=n; badge.style.display=n?"flex":"none"; bell.classList.toggle("ring",n>0);
  licUpdateNavBadge();
}
function licToggleBell(ev){
  ev&&ev.stopPropagation();
  let p=document.getElementById("licBellPanel");
  if(p&&p.classList.contains("show")){ p.classList.remove("show"); return; }
  if(!p){ p=document.createElement("div"); p.id="licBellPanel"; document.body.appendChild(p); document.addEventListener("click",e=>{ if(!p.contains(e.target)) p.classList.remove("show"); }); }
  const items=licAlerts();
  p.innerHTML=`<div class="lbp-head">${ico("bell")} تنبيهات التراخيص <span>${items.length}</span></div>
    <div class="lbp-list">${items.length?items.slice(0,8).map(x=>`<div class="lbp-item ${x.st.key}" onclick="document.getElementById('licBellPanel').classList.remove('show');nav('licenses');licOpenView(${jsArg(x.l.id)})">${licRing(x.st,40)}<div><b>${esc(x.l.type)}</b><small>${esc(x.l.company||"")}</small><em>${licDaysText(x.st)}</em></div></div>`).join("")
      :`<div class="lic-empty-ok">${ico("check")}<b>لا توجد تنبيهات</b><span>كل التراخيص فعالة</span></div>`}</div>
    <button class="lbp-all" onclick="document.getElementById('licBellPanel').classList.remove('show');nav('licenses')">عرض كل التراخيص ←</button>`;
  p.classList.add("show");
}
/* إشعار منبثق جميل */
function licNotify(icon,title,sub){
  const n=document.createElement("div"); n.className="lic-notify";
  n.innerHTML=`<span class="ln-ic">${icon}</span><div><b>${esc(title)}</b><small>${esc(sub||"")}</small></div>`;
  n.onclick=()=>{ nav("licenses"); n.remove(); };
  document.body.appendChild(n); setTimeout(()=>n.classList.add("out"),5200); setTimeout(()=>n.remove(),5800);
}
/* نافذة تنبيه عند الدخول (مرة واحدة في الجلسة) */
function licLoginAlert(){
  const items=licAlerts(); if(!items.length||!licStaff()) return;
  try{ if(sessionStorage.getItem("lic_alert_"+licISO(licToday()))) return; sessionStorage.setItem("lic_alert_"+licISO(licToday()),"1"); }catch(e){}
  const ex=items.filter(x=>x.st.key==="expired").length, nr=items.length-ex;
  licModal("licAlertOv",`<div class="modal-head"><div class="ti"><h2>تنبيه التراخيص</h2><p>تراخيص تحتاج إجراء</p></div><button class="close-x" onclick="licClose('licAlertOv')">✕</button></div>
    <div class="modal-body"><div class="lic-alert-hero"><div class="lah-bell">${ico("bell")}</div><div>${ex?`<b class="ex">${ex} ترخيص منتهي</b>`:""}${nr?`<b class="nr">${nr} ترخيص شارف على الانتهاء</b>`:""}</div></div>
    ${items.slice(0,5).map(x=>`<div class="lbp-item ${x.st.key}" onclick="licClose('licAlertOv');nav('licenses');licOpenView(${jsArg(x.l.id)})">${licRing(x.st,40)}<div><b>${esc(x.l.type)}</b><small>${esc(x.l.company||"")}</small><em>${licDaysText(x.st)}</em></div></div>`).join("")}</div>
    <div class="modal-foot"><button class="btn btn-primary" onclick="licClose('licAlertOv');nav('licenses');licSetFilter('${ex?"expired":"near"}')">عرض التراخيص</button><button class="btn btn-ghost" onclick="licClose('licAlertOv')">لاحقاً</button></div>`,520);
}

/* ── تشغيل ── */
function licInit(){
  licUpdateBell();
  if(!licStaff()) return;
  licLoad(()=>setTimeout(licLoginAlert,900));
  clearInterval(LIC.timer);
  LIC.timer=setInterval(()=>{ if(STATE.user&&licStaff()&&!document.hidden&&LICENSE_API) licLoad(); },120000);
  licConvInit();
}
function licTeardown(){ clearInterval(LIC.timer); LIC.list=[]; LIC.log=[]; LIC.loaded=false; LIC.seen=null; const b=document.getElementById("licBell"); if(b) b.style.display="none"; }
setInterval(()=>{ if(STATE.user&&licStaff()&&LIC.loaded){ licUpdateBell(); } },3600000);   // تحديث الحالات مع تغيّر اليوم
