/* ===== تأثير الإمالة 3D التفاعلي للكروت ===== */
function attachTilt(){
  document.querySelectorAll(".svc-card").forEach(card=>{
    if(card._tilt)return; card._tilt=true;
    card.addEventListener("mousemove",e=>{
      const r=card.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width-.5;
      const y=(e.clientY-r.top)/r.height-.5;
      card.style.transform=`translateY(-10px) rotateX(${-y*8}deg) rotateY(${x*8}deg)`;
    });
    card.addEventListener("mouseleave",()=>{ card.style.transform=""; });
  });
}
// نراقب إضافة الكروت
const _origRenderServices=renderServices;
renderServices=function(){ _origRenderServices(); setTimeout(attachTilt,50); };
const _origRenderHome=renderHome;
renderHome=function(){ _origRenderHome(); setTimeout(attachTilt,50); };

/* ===== تأثيرات تجميلية ===== */
// تأثير الموجة (ripple) عند الضغط على الأزرار
document.addEventListener("click",function(e){
  const btn=e.target.closest(".svc-btn,.btn-primary,.act-btn,.nav-item");
  if(!btn) return;
  const circle=document.createElement("span");
  const d=Math.max(btn.clientWidth,btn.clientHeight);
  const rect=btn.getBoundingClientRect();
  circle.style.width=circle.style.height=d+"px";
  circle.style.left=(e.clientX-rect.left-d/2)+"px";
  circle.style.top=(e.clientY-rect.top-d/2)+"px";
  circle.className="ripple";
  const old=btn.querySelector(".ripple"); if(old)old.remove();
  btn.appendChild(circle);
  setTimeout(()=>circle.remove(),600);
});

// عدّ تصاعدي للأرقام (KPI)
function animateCount(el,target,dur){
  if(isNaN(target)){el.textContent=target;return;}
  const start=0,t0=performance.now();
  function step(now){
    const p=Math.min((now-t0)/dur,1);
    const ease=1-Math.pow(1-p,3); // easeOutCubic
    el.textContent=Math.round(start+(target-start)*ease).toLocaleString("en-US");
    if(p<1)requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
// نطبّق العدّ على أرقام KPI عند ظهورها
function runCountAnimations(scope){
  (scope||document).querySelectorAll(".kpi-val,.dash-kpi-val").forEach(el=>{
    if(el.dataset.counted)return;
    const raw=(el.textContent||"").replace(/[^\d]/g,"");
    const n=parseInt(raw,10);
    if(!isNaN(n)&&n>0&&n<1e9){el.dataset.counted="1";const suffix=el.textContent.replace(/[\d,]/g,"");animateCount(el,n,900);}
  });
}

// كشف العناصر عند السكرول (scroll reveal)
const _revObserver=new IntersectionObserver((entries)=>{
  entries.forEach(en=>{ if(en.isIntersecting){en.target.classList.add("in");_revObserver.unobserve(en.target);} });
},{threshold:.12});
function attachReveal(){
  document.querySelectorAll(".glass-card:not(.reveal),.dash-card:not(.reveal)").forEach(el=>{
    el.classList.add("reveal");_revObserver.observe(el);
  });
}

/* ===== تفاعل الأشكال الهندسية مع الماوس (parallax) ===== */
(function(){
  let raf=null,tx=0,ty=0,cx=0,cy=0,active=false;
  function onMove(e){
    const ls=document.getElementById("loginScreen");
    if(!ls||ls.style.display==="none")return;  // فقط في شاشة الدخول
    tx=(e.clientX/window.innerWidth-0.5)*2;
    ty=(e.clientY/window.innerHeight-0.5)*2;
    if(!raf)raf=requestAnimationFrame(update);
  }
  function update(){
    cx+=(tx-cx)*0.06; cy+=(ty-cy)*0.06;
    const shapes=document.querySelectorAll(".hero-shapes .shape");
    shapes.forEach((s,i)=>{
      const depth=(i+1)*9;
      s.style.setProperty("--px",(cx*depth).toFixed(1)+"px");
      s.style.setProperty("--py",(cy*depth).toFixed(1)+"px");
    });
    if(Math.abs(tx-cx)>0.002||Math.abs(ty-cy)>0.002){ raf=requestAnimationFrame(update); }
    else raf=null;
  }
  // throttle بسيط لتقليل اللاق
  let lastMove=0;
  window.addEventListener("mousemove",function(e){
    const now=Date.now();
    if(now-lastMove<16)return;  // ~60fps كحد أقصى
    lastMove=now; onMove(e);
  },{passive:true});
})();

/* ===== تشغيل ===== */
window.addEventListener("DOMContentLoaded",init);
window.addEventListener("resize",()=>{
  if(STATE.user){
    document.getElementById("mobileNav").style.display="none";
  }
});

