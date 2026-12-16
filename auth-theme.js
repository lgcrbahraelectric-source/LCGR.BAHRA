/* ============================================================
   تهيئة
   ============================================================ */
function init(){
  document.getElementById("loginLogo").src=LOGO;
  document.getElementById("hdrLogo").src=LOGO;
  document.getElementById("loginSaudi").src=SAUDI_LOGO;
  document.getElementById("hdrSaudi").src=SAUDI_LOGO;
  document.getElementById("heroLogo").src=LOGO;
  document.getElementById("heroSaudi").src=SAUDI_LOGO;
  const fl1=document.getElementById("footerLogo1"); if(fl1) fl1.src=LOGO;
  // تنظيف: حذف أي كلمة مرور محفوظة من إصدارات سابقة
  delLS("ed_authpass");
  // الثيم المحفوظ
  const savedTheme=getLS("ed_theme")||"light";
  applyTheme(savedTheme);
  loadSavedSettings();
  // إخفاء السبلاش فوراً
  const sp=document.getElementById("splash");
  if(sp) sp.style.display="none";
  // جلسة محفوظة → دخول مباشر، وإلا صفحة تسجيل الدخول
  loadRequests();
  const sess=getLS("ed_session");
  const initRoute=hashToRoute(window.location.hash);
  if(sess){ try{const s=JSON.parse(sess); STATE.user=s.user; STATE.role=s.role; STATE.selectedRole=s.role; enterApp();}catch(e){showLogin();} }
  else showLogin();
  if(initRoute.kind==="public_ch" && typeof openPublicChallenges==="function"){ openPublicChallenges(initRoute.tab, true); }
  window.addEventListener("hashchange", applyCurrentHash);
}

/* تخزين بسيط في الذاكرة (بديل localStorage للبيئة) */
const MEM={};
function getLS(k){ try{return localStorage.getItem(k);}catch(e){return MEM[k]||null;} }
function setLS(k,v){ try{localStorage.setItem(k,v);}catch(e){MEM[k]=v;} }
function delLS(k){ try{localStorage.removeItem(k);}catch(e){delete MEM[k];} }

/* ============================================================
   تسجيل الدخول
   ============================================================ */
function pickRole(el,role){
  if(el){document.querySelectorAll(".role-opt").forEach(o=>o.classList.remove("sel"));el.classList.add("sel");}
  STATE.selectedRole=role;
}
function showLogin(){
  document.getElementById("loginScreen").style.display="flex";
  STATE.selectedRole="user";
  const u=document.getElementById("loginUser"); if(u)u.value="";
  const p=document.getElementById("loginPass"); if(p)p.value="";
  const btn=document.getElementById("loginBtn");
  if(btn){btn.disabled=false;btn.textContent="دخول →";}
}
function doLogin(){
  const u=document.getElementById("loginUser").value.trim();
  const p=document.getElementById("loginPass").value;
  if(!u||!p){ toast("الرجاء إدخال اسم المستخدم وكلمة المرور","err"); shapesReact("error"); return; }
  const btn=document.getElementById("loginBtn");
  btn.disabled=true; btn.textContent="جاري التحقق...";

  // إذا الشيت غير مربوط: وضع تجريبي (أي بيانات تعمل)
  if(SHEET_API.includes("PUT_YOUR")){
    try{shapesReact("success");}catch(e){}
    setTimeout(()=>{ loginSuccess(u, STATE.selectedRole); },700);
    return;
  }
  // التحقق من الشيت
  postJSON("login",{username:u,password:p},(res)=>{
    if(res&&res.ok&&res.user){
      // حفظ بيانات المصادقة في الذاكرة فقط (للعمليات الحساسة) - لا تُخزّن دائماً
      STATE._authUser=u; STATE._authPass=p;
      STATE.loginUsername=u;   // اسم الدخول الحقيقي (للعمليات الحساسة)
      setLS("ed_authuser", u);
      delLS("ed_authpass");     // أمان: كلمة المرور لا تُحفظ في المتصفح إطلاقاً (تبقى في الذاكرة فقط)
      try{shapesReact("success");}catch(e){}
      setTimeout(()=>{ loginSuccess(res.user.name||u, res.user.role||"user"); },700);
    } else {
      btn.disabled=false; btn.textContent="دخول →";
      toast(res&&res.error?res.error:"اسم المستخدم أو كلمة المرور غير صحيحة","err");
      try{shapesReact("error");}catch(e){}
    }
  });
}
// ردة فعل الأشكال الهندسية مع نتيجة الدخول
function shapesReact(type){
  const hero=document.querySelector(".login-hero");
  const card=document.querySelector(".login-card");
  const shapes=document.querySelectorAll(".hero-shapes .shape, .hero-orbs span");
  if(type==="error"){
    // اهتزاز + احمرار
    if(card){ card.classList.remove("card-shake"); void card.offsetWidth; card.classList.add("card-shake"); }
    shapes.forEach((s,i)=>{
      s.classList.remove("shape-angry"); void s.offsetWidth;
      setTimeout(()=>s.classList.add("shape-angry"),i*40);
      setTimeout(()=>s.classList.remove("shape-angry"),900+i*40);
    });
  } else if(type==="success"){
    // قفز + توهج أخضر فرِح
    if(hero) hero.classList.add("hero-happy");
    shapes.forEach((s,i)=>{
      setTimeout(()=>s.classList.add("shape-happy"),i*70);
    });
    setTimeout(()=>{
      if(hero) hero.classList.remove("hero-happy");
      shapes.forEach(s=>s.classList.remove("shape-happy"));
    },1200);
  }
}
function loginSuccess(name,role){
  STATE.user=name; STATE.role=role; STATE.selectedRole=role;
  setLS("ed_session",JSON.stringify({user:name,role:role}));
  document.getElementById("loginScreen").style.display="none";
  const btn=document.getElementById("loginBtn");
  if(btn){btn.disabled=false;btn.textContent="دخول →";}
  enterApp();
}
const ROLE_LABELS={user:"مقدم طلب",reviewer:"مراجع",admin:"أدمن"};
function showUserMenu(){
  document.getElementById("umName").textContent=STATE.user;
  document.getElementById("umRole").textContent=ROLE_LABELS[STATE.role]||"مستخدم";
  document.getElementById("userMenu").classList.add("show");
  document.getElementById("menuBackdrop").classList.add("show");
}
function hideUserMenu(){
  document.getElementById("userMenu").classList.remove("show");
  document.getElementById("menuBackdrop").classList.remove("show");
}
function logout(){
  hideUserMenu();
  delLS("ed_session"); delLS("ed_authuser"); delLS("ed_authpass"); delLS("ed_requests"); STATE.requests=[];
  STATE._authUser=null; STATE._authPass=null; STATE.loginUsername=null;
  if(_dashTimer){ try{closeDashboard();}catch(e){} }
  STATE.user=null;
  document.getElementById("topbar").style.display="none";
  { const gr=document.getElementById("govRibbon"); if(gr) gr.style.display="none"; }
  document.getElementById("shell").style.display="none";
  document.getElementById("mobileNav").style.display="none";
  // إغلاق أي مودالات مفتوحة
  document.getElementById("formOverlay").classList.remove("show");
  document.getElementById("detailOverlay").classList.remove("show");
  document.getElementById("aiChatFab").style.display="none";
  document.getElementById("aiChatPanel").classList.remove("show");
  showLogin();
  if(typeof licTeardown==="function") licTeardown();
  toast("تم تسجيل الخروج بنجاح","ok");
}
function enterApp(){
  document.getElementById("topbar").style.display="flex";
  { const gr=document.getElementById("govRibbon"); if(gr) gr.style.display="flex"; }
  document.getElementById("shell").style.display="flex";
  document.getElementById("mobileNav").style.display="none";
  document.getElementById("userName").textContent=STATE.user;
  document.getElementById("userAv").textContent=(STATE.user[0]||"U").toUpperCase();
  document.getElementById("welcomeMsg").textContent=(STATE.lang==="en"?"Welcome ":"مرحباً ")+STATE.user+" 👋";
  // إظهار أدوات الأدمن
  const isAdmin=STATE.role==="admin"||STATE.role==="reviewer";
  document.querySelectorAll(".admin-only").forEach(e=>e.style.display=isAdmin?"":"none");
  document.getElementById("adminLabel").style.display=isAdmin?"":"none";
  // إظهار زر المساعد الذكي
  document.getElementById("aiChatFab").style.display="flex";
  renderServices(); renderHome();
  const _ir=hashToRoute(window.location.hash);
  const _admPages=["admin","users","reports","licenses","challenges"];
  const _startPg=(_ir.kind==="app" && (!_admPages.includes(_ir.page)||isAdmin))?_ir.page:"home";
  nav(_startPg, true);
  // جلب البيانات من Google Sheet
  if(!SHEET_API.includes("PUT_YOUR")){
    fetchFromSheet();
  }
  if(typeof updatePendingBadge==="function") updatePendingBadge();
  if(typeof licInit==="function") licInit();
  if(isAdmin && typeof loadChallenges==="function") loadChallenges(false);
}

/* ============================================================
   التنقل
   ============================================================ */

/* ============================================================
   نظام الروابط والتنقل بالمتصفح (Hash Routing + Back/Forward)
   ============================================================ */
const ROUTE_TITLES = {
  home:             "الرئيسية | منصة بحرة إلكتريك",
  services:         "الخدمات | منصة بحرة إلكتريك",
  myrequests:       "طلباتي | منصة بحرة إلكتريك",
  admin:            "مركز التحكم | منصة بحرة إلكتريك",
  users:            "المستخدمون | منصة بحرة إلكتريك",
  reports:          "التقارير و KPI | منصة بحرة إلكتريك",
  licenses:         "التراخيص | منصة بحرة إلكتريك",
  challenges:       "تحديات الجهات الحكومية | منصة بحرة إلكتريك"
};
const VALID_APP_PAGES = ["home","services","myrequests","admin","users","reports","licenses","challenges"];
let _fromHashEvent = false;

function pageToHash(page){
  return page === "challenges" ? "#challenges-admin" : ("#" + page);
}
function hashToRoute(rawHash){
  const h = (rawHash || "").replace(/^#/, "").trim().toLowerCase();
  if(!h) return { kind:"default" };
  if(h === "challenges" || h === "challenges-submit") return { kind:"public_ch", tab:"submit" };
  if(h === "challenges-track") return { kind:"public_ch", tab:"track" };
  if(h === "challenges-admin") return { kind:"app", page:"challenges" };
  if(VALID_APP_PAGES.includes(h)) return { kind:"app", page:h };
  return { kind:"default" };
}
function applyCurrentHash(){
  const r = hashToRoute(window.location.hash);
  _fromHashEvent = true;
  try{
    if(r.kind === "public_ch"){
      if(typeof openPublicChallenges === "function") openPublicChallenges(r.tab, true);
      return;
    }
    // إغلاق البوابة العامة إن كانت مفتوحة
    const pubScr = document.getElementById("publicChallengesScreen");
    if(pubScr && pubScr.style.display !== "none"){
      pubScr.style.display = "none";
    }
    if(STATE.user){
      const topbar = document.getElementById("topbar");
      const shell  = document.getElementById("shell");
      if(topbar) topbar.style.display = "flex";
      if(shell)  shell.style.display  = "flex";
      const targetPage = (r.kind === "app") ? r.page : "home";
      const isAdmin = STATE.role === "admin" || STATE.role === "reviewer";
      const adminPages = ["admin","users","reports","licenses","challenges"];
      nav((adminPages.includes(targetPage) && !isAdmin) ? "home" : targetPage, true);
    } else {
      showLogin();
    }
  } finally {
    _fromHashEvent = false;
  }
}

function nav(page, skipPush){
  if(!document.getElementById("page-"+page)) page="home";
  const targetHash = pageToHash(page);
  if(!skipPush && !_fromHashEvent && window.location.hash !== targetHash){
    window.location.hash = targetHash;
  }
  document.title = ROUTE_TITLES[page] || "منصة خدمات الصادرات | بحرة إلكتريك";
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  document.getElementById("page-"+page).classList.add("active");
  document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("active",n.dataset.page===page));
  document.querySelectorAll(".mobile-nav .mi").forEach(n=>n.classList.toggle("active",n.dataset.page===page));
  if(page==="myrequests")renderMyRequests();
  if(page==="admin"){renderAdminKpis();renderAdminTable();}
  if(page==="users")renderUsers();
  if(page==="reports")renderReports();
  if(page==="licenses"&&typeof renderLicenses==="function")renderLicenses();
  if(page==="challenges"&&typeof renderChallengesAdmin==="function")renderChallengesAdmin();
  if(window.innerWidth<=900)document.getElementById("sidebar").classList.remove("open");
  window.scrollTo(0,0);
  if(STATE.lang==="en") applyTranslation();
}
function toggleSidebar(){document.getElementById("sidebar").classList.toggle("open");}

/* ============================================================
   الثيم واللغة
   ============================================================ */
function applyTheme(t){
  STATE.theme=t;
  document.documentElement.setAttribute("data-theme",t==="dark"?"dark":"light");
  const ti=document.getElementById("themeIcon"); if(ti)ti.innerHTML=ico(t==="dark"?"sun":"moon");
  setLS("ed_theme",t);
  // إعادة تطبيق لون الثيم ليتوافق مع الوضع الجديد (فاتح/داكن)
  if(STATE.themeColor) applyThemeColor(STATE.themeColor);
}
function toggleTheme(){applyTheme(STATE.theme==="dark"?"light":"dark");}

/* ═══════════ نظام إعدادات المظهر ═══════════ */
// الثيمات: لون أساسي + مشتقاته
const THEMES=[
  {id:"tayseer",name:"تيسير",           primary:"#5b50a7", dark:"#433a8a", light:"#efedfa", accent:"#6f66b9"},
  {id:"teal",   name:"الأخضر الحكومي",  primary:"#1a5e3a", dark:"#124327", light:"#e6f0ea", accent:"#237a4b"},
  {id:"deepsea",name:"الأزرق العميق",   primary:"#0e7490", dark:"#155e75", light:"#cff2fb", accent:"#22d3ee"},
  {id:"forest", name:"الزمردي الفاخر",  primary:"#047857", dark:"#065f46", light:"#cdf5e4", accent:"#10b981"},
  {id:"royal",  name:"الكحلي الملكي",   primary:"#1e3a8a", dark:"#172554", light:"#dde6fb", accent:"#3b82f6"},
  {id:"bronze", name:"النيلي الهادئ",   primary:"#4f46e5", dark:"#3730a3", light:"#e0e0fb", accent:"#818cf8"},
  {id:"plum",   name:"النبيتي الأنيق",  primary:"#9d174d", dark:"#831843", light:"#fbdce8", accent:"#db2777"}
];

function applyThemeColor(themeId){
  const t=THEMES.find(x=>x.id===themeId)||THEMES[0];
  const isDark=document.documentElement.getAttribute("data-theme")==="dark";
  const r=document.documentElement.style;
  r.setProperty("--primary",t.primary);
  r.setProperty("--primary-dark",t.dark);
  // في الوضع الداكن لا نفرض اللون الفاتح (يكسر الخلفيات)، نتركه للثيم الداكن
  if(!isDark){ r.setProperty("--primary-light",t.light); }
  else { r.removeProperty("--primary-light"); }
  r.setProperty("--accent",t.primary);
  r.setProperty("--accent2",t.primary);
  // ألوان صلبة رسمية بدل التدرجات اللامعة
  r.setProperty("--grad-primary",t.primary);
  r.setProperty("--grad-accent",t.primary);
  STATE.themeColor=themeId;
  setLS("ed_theme_color",themeId);
  buildThemeGrid();
}

function buildThemeGrid(){
  const grid=document.getElementById("themeGrid"); if(!grid)return;
  grid.innerHTML=THEMES.map(t=>{
    const active=(STATE.themeColor||"tayseer")===t.id;
    return `<div class="theme-chip ${active?"active":""}" style="--tc:${t.primary};--tc-shadow:${t.primary}55" onclick="applyThemeColor('${t.id}')">
      <div class="theme-dot"></div>
      <div class="theme-name">${t.name}</div>
    </div>`;
  }).join("");
}

// حجم العرض
/* Sakkal Majalla حروفه أصغر بصرياً من باقي الخطوط → نكبّر الحجم الأساسي قليلاً معه فقط */
function fontBoost(){ return (STATE.uiFont||"default")==="default"?1.12:1; }
function setUISize(size){
  const scale={sm:.92,md:1,lg:1.1}[size]||1;
  document.documentElement.style.fontSize=(16*scale*fontBoost())+"px";
  STATE.uiSize=size; setLS("ed_ui_size",size);
  document.querySelectorAll("#sizeGroup .seg-btn").forEach(b=>b.classList.toggle("active",b.dataset.size===size));
}

// نمط الخط
const FONTS={
  default:'"Sakkal Majalla","Traditional Arabic","Segoe UI",Tahoma,system-ui,-apple-system,sans-serif',
  cairo:'"Cairo","Segoe UI",sans-serif',
  tajawal:'"Tajawal","Segoe UI",sans-serif',
  plex:'"IBM Plex Sans Arabic","Segoe UI",sans-serif'
};
function setUIFont(font){
  // تحميل خط جوجل عند الحاجة
  if((font==="cairo"||font==="tajawal"||font==="plex") && !document.getElementById("gfont-"+font)){
    const link=document.createElement("link");
    link.id="gfont-"+font; link.rel="stylesheet";
    const fam=font==="cairo"?"Cairo:wght@400;600;700;800":font==="plex"?"IBM+Plex+Sans+Arabic:wght@400;500;600;700":"Tajawal:wght@400;500;700;800";
    link.href="https://fonts.googleapis.com/css2?family="+fam+"&display=swap";
    document.head.appendChild(link);
  }
  document.body.style.fontFamily=FONTS[font]||FONTS.default;
  STATE.uiFont=font; setLS("ed_ui_font",font);
  setUISize(STATE.uiSize||"md");
  document.querySelectorAll("#fontGroup .seg-btn").forEach(b=>b.classList.toggle("active",b.dataset.font===font));
}

// فتح/إغلاق اللوحة
function openSettings(){
  buildThemeGrid(); syncSettingsUI();
  { const os=document.getElementById("occSelect"); if(os){ let p="auto"; try{p=localStorage.getItem("ed_occasion")||"auto";}catch(e){} os.value=p; } }
  document.getElementById("settingsScrim").classList.add("show");
  document.getElementById("settingsDrawer").classList.add("show");
}
function closeSettings(){
  document.getElementById("settingsScrim").classList.remove("show");
  document.getElementById("settingsDrawer").classList.remove("show");
}
function syncSettingsUI(){
  document.querySelectorAll("#sizeGroup .seg-btn").forEach(b=>b.classList.toggle("active",b.dataset.size===(STATE.uiSize||"md")));
  document.querySelectorAll("#fontGroup .seg-btn").forEach(b=>b.classList.toggle("active",b.dataset.font===(STATE.uiFont||"default")));
  const lb=document.getElementById("modeLightBtn"),db=document.getElementById("modeDarkBtn");
  if(lb&&db){ lb.classList.toggle("active",STATE.theme!=="dark"); db.classList.toggle("active",STATE.theme==="dark"); }
}
function resetSettings(){
  applyThemeColor("tayseer"); setUISize("md"); setUIFont("default"); applyTheme("light");
  syncSettingsUI(); toast("✓ تمت استعادة الإعدادات الافتراضية","ok");
}
// تطبيق الإعدادات المحفوظة عند التحميل
function loadSavedSettings(){
  // ترحيل لمرة واحدة: كل المستخدمين ينتقلون لهوية «تيسير» الجديدة (ويقدرون يغيرونها من الإعدادات)
  if(!getLS("ed_skin_v2")){ setLS("ed_skin_v2","1"); setLS("ed_theme_color","tayseer"); }
  const c=getLS("ed_theme_color"); if(c)applyThemeColor(c); else buildThemeGrid();
  const s=getLS("ed_ui_size"); setUISize(s||"md");
  const f=getLS("ed_ui_font"); if(f)setUIFont(f);
}



/* ═══════════════════════════════════════════════════════════
   محرك مؤثرات المناسبات — يبدّل الثيم تلقائياً حسب التاريخ
   (اليوم الوطني، يوم التأسيس، رمضان، عيد الفطر، عيد الأضحى)
   ═══════════════════════════════════════════════════════════ */
function hijriParts(d){
  try{
    const f=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric'});
    const o={}; f.formatToParts(d).forEach(p=>o[p.type]=p.value);
    return {m:parseInt(o.month,10), d:parseInt(o.day,10)};
  }catch(e){ return {m:0,d:0}; }
}
/* تعريف المناسبات — كل مناسبة: صورة خلفية (SVG مدمجة)، لون، شارة، جزيئات متحركة */
const OCCASIONS = {
  national:{
    name:"🇸🇦 يومنا الوطني", accent:"#1a7e42",
    ribbon:"linear-gradient(90deg,#05351f,#0a6b39 50%,#05351f)",
    bg:"radial-gradient(circle at 20% 15%,rgba(26,126,66,.16),transparent 45%),radial-gradient(circle at 85% 80%,rgba(26,126,66,.12),transparent 50%),linear-gradient(135deg,#f3fbf6,#eafff2)",
    parts:["🇸🇦","💚","🎉","✨","🌴"], mode:"fall", count:26,
    greet:()=>`🇸🇦 كل عام والمملكة بخير · اليوم الوطني ${ (new Date().getFullYear()-1930) }`
  },
  founding:{
    name:"🗡️ يوم التأسيس", accent:"#a86b2d",
    ribbon:"linear-gradient(90deg,#3a2410,#7a4e1e 50%,#3a2410)",
    bg:"radial-gradient(circle at 80% 10%,rgba(168,107,45,.18),transparent 45%),linear-gradient(135deg,#fbf6ee,#f3e9d8)",
    parts:["🗡️","🌴","🏛️","🐎","✨"], mode:"fall", count:22,
    greet:()=>"🗡️ يوم التأسيس · بدايتنا وأصالتنا"
  },
  ramadan:{
    name:"🌙 رمضان مبارك", accent:"#caa23a",
    ribbon:"linear-gradient(90deg,#1a1245,#3a2a7a 50%,#1a1245)",
    bg:"radial-gradient(circle at 85% 15%,rgba(202,162,58,.22),transparent 42%),radial-gradient(circle at 12% 85%,rgba(120,90,220,.14),transparent 48%),linear-gradient(160deg,#faf6ff,#fff7e6)",
    parts:["🌙","🏮","⭐","✨","🕌"], mode:"tw", count:30,
    greet:()=>"🌙 رمضان مبارك · كل عام وأنتم بخير"
  },
  eid_fitr:{
    name:"🎉 عيد الفطر", accent:"#caa23a",
    ribbon:"linear-gradient(90deg,#0a4b2e,#1a7e42 50%,#0a4b2e)",
    bg:"radial-gradient(circle at 80% 15%,rgba(202,162,58,.2),transparent 45%),radial-gradient(circle at 18% 82%,rgba(26,126,66,.14),transparent 50%),linear-gradient(135deg,#f3fbf6,#fff7e6)",
    parts:["🌙","🏮","🎉","✨","🕌"], mode:"fall", count:26,
    greet:()=>"🎉 عيد فطر مبارك · تقبّل الله طاعتكم"
  },
  eid_adha:{
    name:"🕋 عيد الأضحى", accent:"#caa23a",
    ribbon:"linear-gradient(90deg,#0a4b2e,#1a7e42 50%,#0a4b2e)",
    bg:"radial-gradient(circle at 82% 18%,rgba(202,162,58,.2),transparent 45%),linear-gradient(135deg,#f4fbf7,#fff6e3)",
    parts:["🕋","🐏","🎉","✨","🕌"], mode:"fall", count:24,
    greet:()=>"🕋 عيد أضحى مبارك · تقبّل الله منا ومنكم"
  }
};
/* يحدّد مناسبة اليوم تلقائياً */
function detectOccasion(date){
  const d=date||new Date();
  const gM=d.getMonth()+1, gD=d.getDate();
  const h=hijriParts(d);
  // العيدان وأيامهما لها الأولوية على رمضان
  if(h.m===10 && h.d>=1 && h.d<=3)   return "eid_fitr";    // 1-3 شوال
  if(h.m===12 && h.d>=10 && h.d<=13) return "eid_adha";    // 10-13 ذو الحجة
  if(h.m===9)                        return "ramadan";     // شهر رمضان كامل
  // مناسبات ميلادية ثابتة
  if(gM===9  && gD>=21 && gD<=24)    return "national";    // اليوم الوطني 23 سبتمبر
  if(gM===2  && gD>=21 && gD<=23)    return "founding";    // يوم التأسيس 22 فبراير
  return null;
}
let _occActive=null;
function applyOccasion(force){
  const bg=document.getElementById("occasionBg");
  const fx=document.getElementById("occasionFx");
  const ribbon=document.getElementById("govRibbon");
  if(!bg||!fx) return;
  // الإعداد: auto / off / <id محدد>
  let pref="auto"; try{ pref=localStorage.getItem("ed_occasion")||"auto"; }catch(e){}
  if(typeof force==="string") pref=force;
  let key = pref==="off" ? null : (pref==="auto" ? detectOccasion() : pref);
  const occ = key?OCCASIONS[key]:null;
  _occActive=key;
  // تنظيف
  fx.innerHTML=""; bg.classList.remove("on");
  if(ribbon){ ribbon.classList.remove("occasion"); ribbon.style.removeProperty("--occ-ribbon"); ribbon.style.removeProperty("--occ-accent"); }
  const grTxt=document.getElementById("grTxt"), grEm=document.getElementById("grEmblem");
  if(!occ){
    if(grTxt) grTxt.textContent="منصة بحرة إلكتريك · نظام موحّد لخدمات دعم الحوافز والصادرات";
    if(grEm) grEm.textContent="🏛️";
    return;
  }
  // خلفية
  bg.style.background=occ.bg; requestAnimationFrame(()=>bg.classList.add("on"));
  // الشريط
  if(ribbon){
    ribbon.classList.add("occasion");
    ribbon.style.setProperty("--occ-ribbon",occ.ribbon);
    ribbon.style.setProperty("--occ-accent",occ.accent);
  }
  if(grTxt) grTxt.textContent=occ.greet();
  if(grEm)  grEm.textContent=(occ.parts[0]||"🏛️");
  // الجزيئات المتحركة
  const n=occ.count||22;
  for(let i=0;i<n;i++){
    const s=document.createElement("span");
    s.className="ofx"+(occ.mode==="tw"?" tw":(occ.mode==="rise"?" rise":""));
    s.textContent=occ.parts[Math.floor(Math.random()*occ.parts.length)];
    const size=14+Math.random()*22;
    s.style.left=(Math.random()*100)+"%";
    s.style.fontSize=size+"px";
    s.style.setProperty("--ofo",(0.55+Math.random()*0.4).toFixed(2));
    const dur=(occ.mode==="tw"?2.4+Math.random()*2.8:7+Math.random()*9);
    s.style.animationDuration=dur+"s";
    s.style.animationDelay=(-Math.random()*dur)+"s";
    fx.appendChild(s);
  }
}
/* يُستدعى عند تغيير الاختيار من اللوحة */
function setOccasion(val){
  try{ localStorage.setItem("ed_occasion",val); }catch(e){}
  applyOccasion(val);
}
// تشغيل أولي + إعادة فحص كل ساعة (لو بقي التبويب مفتوحاً عبر منتصف الليل)
document.addEventListener("DOMContentLoaded",()=>{ try{applyOccasion();}catch(e){} });
try{ applyOccasion(); }catch(e){}
setInterval(()=>{ try{ let p="auto"; try{p=localStorage.getItem("ed_occasion")||"auto";}catch(e){} if(p==="auto") applyOccasion(); }catch(e){} }, 3600000);

