/* ============================================================
   🤖 الذكاء الاصطناعي (Groq AI)
   ============================================================ */
function aiFormatText(text){
  // تنسيق بسيط: تحويل **نص** إلى <b>نص</b>
  return esc(text||"").replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/\n/g,"<br>");
}

// ----- 1) تقييم الطلب -----

// ----- 2) المساعد الذكي (Chatbot) -----
function toggleAiChat(){
  const p=document.getElementById("aiChatPanel");
  p.classList.toggle("show");
  if(p.classList.contains("show")) setTimeout(()=>document.getElementById("aiChatInput").focus(),300);
}
function askAiSuggested(q){
  document.getElementById("aiChatInput").value=q;
  sendAiChat();
}
function appendAiMsg(text,type){
  const body=document.getElementById("aiChatBody");
  // إزالة الترحيب لو موجود
  const w=body.querySelector(".ai-welcome");
  if(w)w.remove();
  const div=document.createElement("div");
  div.className="ai-msg "+type;
  div.innerHTML=type==="bot"?aiFormatText(text):esc(text);
  body.appendChild(div);
  body.scrollTop=body.scrollHeight;
  return div;
}
function sendAiChat(){
  const inp=document.getElementById("aiChatInput");
  const q=inp.value.trim(); if(!q)return;
  inp.value="";
  appendAiMsg(q,"user");
  const sendBtn=document.getElementById("aiChatSend");
  sendBtn.disabled=true;
  const loading=appendAiMsg("جاري التفكير...","bot");
  if(SHEET_API.includes("PUT_YOUR")){
    loading.innerHTML="⚠️ المساعد الذكي يحتاج ربط الشيت وتفعيل مفتاح Groq.<br>المنصة تعمل بشكل طبيعي بدونه.";
    sendBtn.disabled=false; return;
  }
  // سياق: عدد طلبات المستخدم الحالي
  const myCount=STATE.requests.filter(r=>r.applicant===STATE.user).length;
  const ctx=`المستخدم الحالي: ${esc(STATE.user)} (${STATE.role}). لديه ${myCount} طلبات في المنصة.`;
  jsonp("ai",{mode:"chat",question:q,context:ctx},(res)=>{
    sendBtn.disabled=false;
    if(res&&res.ok&&res.text){
      loading.innerHTML=aiFormatText(res.text);
    } else {
      loading.innerHTML=`<span style="color:var(--red)">⚠️ ${esc((res&&res.error)||"تعذّر الحصول على إجابة")}</span>`;
    }
    document.getElementById("aiChatBody").scrollTop=document.getElementById("aiChatBody").scrollHeight;
  });
}

// ----- 3) ملخص ذكي للتقارير -----


/* ============================================================
   ميزات الذكاء الاصطناعي
   ============================================================ */
function aiEvaluate(id){
  const r=findReq(id); if(!r)return;
  openAiModal("🤖 تقييم ذكي للطلب","جاري التحليل بالذكاء الاصطناعي...");
  aiCall("evaluate",{request:aiSafeReq(r)},(res)=>{
    if(!res||!res.ok){
      setAiModalContent(`<div style="color:var(--red);text-align:center;padding:20px">${esc((res&&res.error)||"تعذّر الاتصال بخدمة الذكاء الاصطناعي")}</div>`);
      return;
    }
    const ev=res.result||{};
    const recMap={accept:{label:"موصى بالقبول",color:"var(--green)",ic:"✅"},needs_info:{label:"يحتاج معلومات إضافية",color:"var(--amber,#d97706)",ic:"⚠️"},reject:{label:"غير موصى به",color:"var(--red)",ic:"❌"}};
    const rec=recMap[ev.recommendation]||recMap.needs_info;
    const score=ev.score||0;
    const sCol=score>=75?"var(--green)":score>=50?"#d97706":"var(--red)";
    let html=`<div style="text-align:center;margin-bottom:24px">
      <div style="display:inline-block;position:relative">
        <div style="width:120px;height:120px;border-radius:50%;background:conic-gradient(${sCol} ${score*3.6}deg, var(--bg) 0deg);display:flex;align-items:center;justify-content:center">
          <div style="width:96px;height:96px;border-radius:50%;background:var(--card-solid);display:flex;align-items:center;justify-content:center;flex-direction:column">
            <div style="font-size:2rem;font-weight:800;color:${sCol}">${score}</div>
            <div style="font-size:.7rem;color:var(--text-soft)">من 100</div>
          </div>
        </div>
      </div>
      <div style="margin-top:14px;font-size:1.1rem;font-weight:700;color:${rec.color}">${rec.ic} ${rec.label}</div>
    </div>`;
    if(ev.summary)html+=`<div style="background:var(--bg);padding:14px;border-radius:12px;margin-bottom:16px;border-right:3px solid var(--primary)"><b>الملخص:</b> ${esc(ev.summary)}</div>`;
    if(ev.strengths&&ev.strengths.length){
      html+=`<div style="margin-bottom:14px"><div style="font-weight:700;color:var(--green);margin-bottom:8px">✓ نقاط القوة</div>`;
      html+=ev.strengths.map(s=>`<div style="padding:6px 0;color:var(--text-soft)">• ${esc(s)}</div>`).join("");
      html+=`</div>`;
    }
    if(ev.concerns&&ev.concerns.length){
      html+=`<div style="margin-bottom:14px"><div style="font-weight:700;color:var(--red);margin-bottom:8px">⚠ ملاحظات</div>`;
      html+=ev.concerns.map(s=>`<div style="padding:6px 0;color:var(--text-soft)">• ${esc(s)}</div>`).join("");
      html+=`</div>`;
    }
    html+=`<div style="font-size:.75rem;color:var(--text-soft);text-align:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--border)">🤖 تم التحليل بواسطة Groq AI — التوصية استرشادية وللمراجع القرار النهائي</div>`;
    setAiModalContent(html);
  });
}

/* نسخة مختصرة من الطلب للذكاء الاصطناعي (بدون روابط/ملاحظات/استكمال) — تمنع تجاوز طول الرابط */
function aiSafeReq(r){
  const f=Object.assign({},r.fields||{}); delete f._fileLinks; delete f.notes;
  return {refNo:r.refNo,serviceName:r.serviceName,company:r.company,country:r.country,priceOffer:r.priceOffer||r.amount,
          currency:r.currency,claimAmount:r.claimAmount,disbursed:r.disbursed,status:r.status,date:r.date,fields:f};
}
/* مودال AI عام */
function openAiModal(title,initialContent){
  let ov=document.getElementById("aiOverlay");
  if(!ov){
    ov=document.createElement("div");
    ov.id="aiOverlay"; ov.className="overlay";
    ov.innerHTML=`<div class="modal" style="max-width:560px">
      <div class="modal-head">
        <div class="ti"><h2 id="aiTitle"></h2></div>
        <button class="close-x" onclick="closeAiModal()">✕</button>
      </div>
      <div class="modal-body" id="aiBody"></div>
    </div>`;
    document.body.appendChild(ov);
  }
  document.getElementById("aiTitle").textContent=title;
  setAiModalContent(initialContent||`<div style="text-align:center;padding:30px"><div class="loader" style="margin:0 auto;border-top-color:var(--primary);border-color:var(--border)"></div><div style="margin-top:16px;color:var(--text-soft)">${initialContent||"جاري المعالجة..."}</div></div>`);
  ov.classList.add("show");
}
function setAiModalContent(html){
  const b=document.getElementById("aiBody"); if(b)b.innerHTML=html;
}
function closeAiModal(){
  const ov=document.getElementById("aiOverlay"); if(ov)ov.classList.remove("show");
}

/* ملخص ذكي للتقارير */
function aiReportSummary(){
  const all=STATE.requests;
  if(!all.length){ toast("لا توجد بيانات للتحليل","err"); return; }
  const approved=all.filter(r=>r.status==="disbursed");
  const pending=all.filter(r=>r.status==="submitted"||r.status==="preliminary"||r.status==="review").length;
  const rejected=all.filter(r=>r.status==="rejected").length;
  const manual=all.filter(r=>r.status==="manual").length;
  const total=all.reduce((s,r)=>s+(parseFloat(r.amount)||0),0);
  const approvedAmt=approved.reduce((s,r)=>s+reqVal(r),0);
  const byService={}; all.forEach(r=>{byService[r.serviceName]=(byService[r.serviceName]||0)+1;});
  const byCountry={}; all.forEach(r=>{byCountry[r.country||'-']=(byCountry[r.country||'-']||0)+1;});
  const topService=Object.entries(byService).sort((a,b)=>b[1]-a[1])[0];
  const topCountry=Object.entries(byCountry).sort((a,b)=>b[1]-a[1])[0];
  const stats={
    total:all.length, approved:approved.length, pending, rejected,
    totalAmount: total.toLocaleString("en-US"),
    approvedAmount: approvedAmt.toLocaleString("en-US"),
    rate: all.length?Math.round(approved.length/all.length*100):0,
    topService: topService?topService[0]+" ("+topService[1]+" طلب)":'-',
    topCountry: topCountry?topCountry[0]+" ("+topCountry[1]+" طلب)":'-'
  };
  openAiModal("✨ تحليل ذكي للتقارير","جاري إنشاء الملخص الذكي...");
  aiCall("summary",{stats:stats},(res)=>{
    if(!res||!res.ok){
      setAiModalContent(`<div style="color:var(--red);text-align:center;padding:20px">${esc((res&&res.error)||"تعذّر الاتصال")}</div>`);
      return;
    }
    const txt=esc(res.result||"").replace(/\n/g,"<br>");
    setAiModalContent(`<div style="line-height:1.9;font-size:.98rem">${txt}</div>
      <div style="font-size:.75rem;color:var(--text-soft);text-align:center;margin-top:18px;padding-top:14px;border-top:1px solid var(--border)">🤖 تم التحليل بواسطة Groq AI</div>`);
  });
}

/* مساعد دردشة */
let CHAT_HISTORY=[];
function toggleChatbot(){
  let ov=document.getElementById("chatOverlay");
  if(!ov){
    ov=document.createElement("div");
    ov.id="chatOverlay";
    ov.style.cssText="position:fixed;bottom:96px;left:24px;width:380px;max-width:calc(100vw - 32px);height:520px;max-height:calc(100vh - 130px);background:var(--card-solid);border:1px solid var(--glass-border);border-radius:20px;box-shadow:0 30px 80px rgba(4,32,29,.3);z-index:400;display:none;flex-direction:column;overflow:hidden";
    ov.innerHTML=`
      <div style="padding:16px 18px;background:var(--grad-primary);color:#fff;display:flex;align-items:center;justify-content:space-between">
        <div style="display:flex;align-items:center;gap:10px"><span style="font-size:1.3rem">🤖</span><div><div style="font-weight:800">المساعد الذكي</div><div style="font-size:.74rem;opacity:.85">مدعوم بـ Groq AI</div></div></div>
        <button onclick="toggleChatbot()" style="background:rgba(255,255,255,.2);border:none;color:#fff;width:30px;height:30px;border-radius:50%;cursor:pointer;font-size:1rem">✕</button>
      </div>
      <div id="chatMessages" style="flex:1;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:12px"></div>
      <div style="padding:12px;border-top:1px solid var(--border);display:flex;gap:8px">
        <input id="chatInput" placeholder="اكتب سؤالك..." style="flex:1;padding:11px 14px;border:1px solid var(--border);border-radius:12px;background:var(--bg);color:var(--text);font-family:inherit" onkeydown="if(event.key==='Enter')sendChat()">
        <button onclick="sendChat()" style="background:var(--grad-primary);color:#fff;border:none;border-radius:12px;padding:0 16px;cursor:pointer;font-weight:700">إرسال</button>
      </div>`;
    document.body.appendChild(ov);
    setTimeout(()=>{
      addChatMessage("ai","مرحباً 👋 أنا مساعدك الذكي. تقدر تسألني عن طلباتك، الخدمات المتاحة، أو أي شي يخص المنصة.");
    },100);
  }
  ov.style.display = ov.style.display==="flex" ? "none" : "flex";
}
function addChatMessage(sender,text){
  const c=document.getElementById("chatMessages"); if(!c)return;
  const isUser=sender==="user";
  const bubble=document.createElement("div");
  bubble.style.cssText="max-width:85%;padding:10px 14px;border-radius:16px;font-size:.9rem;line-height:1.6;animation:fadeUp .3s;"+(isUser?"background:var(--grad-primary);color:#fff;align-self:flex-start;border-bottom-right-radius:4px":"background:var(--bg);color:var(--text);align-self:flex-end;border-bottom-left-radius:4px");
  bubble.innerHTML=esc(text).replace(/\n/g,"<br>");
  c.appendChild(bubble);
  c.scrollTop=c.scrollHeight;
}
function sendChat(){
  const inp=document.getElementById("chatInput");
  const q=inp.value.trim(); if(!q)return;
  addChatMessage("user",q);
  CHAT_HISTORY.push({role:"user",text:q});
  inp.value=""; inp.disabled=true;
  const typing=document.createElement("div");
  typing.id="chatTyping";
  typing.style.cssText="background:var(--bg);color:var(--text-soft);align-self:flex-end;padding:10px 14px;border-radius:16px;font-size:.85rem";
  typing.textContent="يكتب...";
  document.getElementById("chatMessages").appendChild(typing);
  // إعداد سياق مختصر
  const ctx={
    role:STATE.role, user:STATE.user,
    myRequests:STATE.requests.filter(r=>r.applicant===STATE.user).slice(0,5).map(r=>({ref:r.refNo,service:r.serviceName,status:r.status,amount:r.amount})),
    totalRequests:STATE.requests.length
  };
  aiCall("chat",{question:q,context:ctx},(res)=>{
    document.getElementById("chatTyping")&&document.getElementById("chatTyping").remove();
    inp.disabled=false; inp.focus();
    if(!res||!res.ok){
      addChatMessage("ai","⚠️ "+(res&&res.error||"تعذّر الاتصال. حاول مرة ثانية."));
      return;
    }
    addChatMessage("ai",res.result||"-");
    CHAT_HISTORY.push({role:"ai",text:res.result});
  });
}

