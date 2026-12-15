/* ============================================================
   إدارة المستخدمين (للأدمن)
   ============================================================ */
let _usersCache=[];
let _editingUser=null; // null = إضافة، اسم المستخدم = تعديل

function renderUsers(){
  const tbody=document.getElementById("usersTableBody");
  if(!tbody) return;
  tbody.innerHTML=`<tr><td colspan="5" style="padding:30px;text-align:center;color:var(--text-soft)">⏳ جاري تحميل المستخدمين...</td></tr>`;

  if(SHEET_API.includes("PUT_YOUR")){
    tbody.innerHTML=`<tr><td colspan="5" style="padding:30px;text-align:center;color:var(--text-soft)">الشيت غير مربوط (وضع تجريبي)</td></tr>`;
    return;
  }

  jsonp("listUsers",{},(res)=>{
    if(res&&res.ok&&res.users){
      _usersCache=res.users;
      if(!res.users.length){
        tbody.innerHTML=`<tr><td colspan="5" style="padding:30px;text-align:center;color:var(--text-soft)">لا يوجد مستخدمون بعد</td></tr>`;
        return;
      }
      const roleLabels={user:"مقدم طلب",reviewer:"مراجع",admin:"أدمن"};
      const roleBadge={user:"blue",reviewer:"amber",admin:"green"};
      tbody.innerHTML=res.users.map(u=>`
        <tr style="border-bottom:1px solid var(--border)">
          <td style="padding:11px;font-weight:700;color:var(--primary)">${esc(u.username)}</td>
          <td style="padding:11px">${esc(u.name)||"-"}</td>
          <td style="padding:11px;font-size:.86rem;color:var(--text-soft)">${esc(u.email)||"-"}</td>
          <td style="padding:11px"><span class="badge ${roleBadge[u.role]||"blue"}">${roleLabels[u.role]||u.role}</span></td>
          <td style="padding:11px;text-align:center;white-space:nowrap">
            <button class="act-btn" onclick="openUserModal(${jsArg(u.username)})" style="margin-left:6px">✏️ تعديل</button>
            <button class="act-btn reject" onclick="deleteUserConfirm(${jsArg(u.username)})">🗑️ حذف</button>
          </td>
        </tr>`).join("");
    } else {
      tbody.innerHTML=`<tr><td colspan="5" style="padding:30px;text-align:center;color:var(--red)">تعذّر تحميل المستخدمين${res&&res.error?": "+esc(res.error):""}</td></tr>`;
    }
  });
}

// فتح مودال الإضافة أو التعديل
function openUserModal(username){
  _editingUser=username||null;
  const isEdit=!!username;
  document.getElementById("userModalTitle").textContent=isEdit?"✏️ تعديل مستخدم":"➕ إضافة مستخدم";
  const uUser=document.getElementById("uUsername");

  if(isEdit){
    const u=_usersCache.find(x=>x.username===username);
    if(!u){toast("المستخدم غير موجود","err");return;}
    uUser.value=u.username; uUser.disabled=true;
    document.getElementById("uName").value=u.name||"";
    document.getElementById("uEmail").value=u.email||"";
    document.getElementById("uPassword").value="";
    document.getElementById("uRole").value=u.role||"user";
    document.getElementById("uPassReq").style.display="none";
    document.getElementById("uPassHint").textContent="اتركها فارغة للإبقاء على كلمة المرور الحالية";
    document.getElementById("uUsernameHint").textContent="لا يمكن تغيير اسم المستخدم";
  } else {
    uUser.value=""; uUser.disabled=false;
    document.getElementById("uName").value="";
    document.getElementById("uEmail").value="";
    document.getElementById("uPassword").value="";
    document.getElementById("uRole").value="user";
    document.getElementById("uPassReq").style.display="";
    document.getElementById("uPassHint").textContent="كلمة المرور مطلوبة للمستخدم الجديد";
    document.getElementById("uUsernameHint").textContent="يُستخدم لتسجيل الدخول";
  }
  document.getElementById("userOverlay").classList.add("show");
  setTimeout(()=>{ if(!isEdit) uUser.focus(); },100);
}

function closeUserModal(){
  document.getElementById("userOverlay").classList.remove("show");
  _editingUser=null;
}

function confirmUser(){
  const username=document.getElementById("uUsername").value.trim();
  const name=document.getElementById("uName").value.trim();
  const email=document.getElementById("uEmail").value.trim();
  const password=document.getElementById("uPassword").value;
  const role=document.getElementById("uRole").value;

  if(!username){toast("اسم المستخدم مطلوب","err");return;}
  if(!name){toast("الاسم الكامل مطلوب","err");return;}
  if(!_editingUser && !password){toast("كلمة المرور مطلوبة للمستخدم الجديد","err");return;}
  // فحص قوة كلمة المرور (لو أُدخلت)
  if(password){
    const err=isPasswordStrong(password);
    if(err){ toast(err,"err"); return; }
  }

  // التأكد من توفر بيانات المصادقة (قد تُفقد بعد تحديث الصفحة)
  if(!ensureAuth()) return;

  const btn=document.getElementById("uSaveBtn");
  btn.disabled=true; btn.textContent="جاري الحفظ...";

  postJSON("saveUser",{username,name,email,password,role,authUser:STATE._authUser,authPass:STATE._authPass,authRole:STATE.role},(res)=>{
    btn.disabled=false; btn.textContent="✓ حفظ";
    if(res&&res.ok){
      toast(res.mode==="added"?"✅ تمت إضافة المستخدم":"✅ تم تحديث المستخدم","ok");
      closeUserModal();
      renderUsers();
    } else {
      toast(res&&res.error?res.error:"تعذّر الحفظ","err");
    }
  });
}

function deleteUserConfirm(username){
  // منع حذف المستخدم الحالي نفسه
  if(username===STATE.user){toast("لا يمكنك حذف حسابك الحالي","err");return;}
  if(!ensureAuth()) return;
  if(!confirm("هل أنت متأكد من حذف المستخدم: "+username+"؟\nلا يمكن التراجع عن هذا الإجراء.")) return;
  postJSON("deleteUser",{username,authUser:STATE._authUser,authPass:STATE._authPass,authRole:STATE.role},(res)=>{
    if(res&&res.ok){
      toast("✅ تم حذف المستخدم","ok");
      renderUsers();
    } else {
      toast(res&&res.error?res.error:"تعذّر الحذف","err");
    }
  });
}

// دالة تهريب HTML بسيطة لمنع الحقن
function esc(s){
  return String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

// وسيط آمن داخل onclick: يحوّل القيمة لنص JS مهرّب (يمنع كسر السمة أو حقن كود)
function jsArg(v){ return esc(JSON.stringify(String(v==null?"":v))); }
// رابط آمن: يسمح فقط بـ http/https (يمنع javascript: وما شابه)
function safeUrl(u){ const s=String(u||"").trim(); return /^https?:\/\//i.test(s)?esc(s):"#"; }

// التأكد من توفر بيانات المصادقة للعمليات الحساسة (تُطلب مرة بعد تحديث الصفحة)
function ensureAuth(){
  // كلمة المرور تبقى في الذاكرة فقط لهذه الجلسة؛ بعد تحديث الصفحة تُطلب مرة واحدة
  // (أُلغي تمرير كلمة مرور وهمية للأدمن — التحقق الحقيقي مسؤولية الخادم)
  if(STATE._authUser && STATE._authPass) return true;
  const savedUser = STATE.loginUsername || getLS("ed_authuser") || "";
  const pw=prompt("لتأكيد العملية، أدخل كلمة مرورك:");
  if(!pw){ toast("تم الإلغاء","err"); return false; }
  STATE._authUser=savedUser||STATE.user;
  STATE._authPass=pw;
  return true;
}

// فحص قوة كلمة المرور (مؤشر بصري)
function checkPassStrength(pwd){
  const fill=document.getElementById("passStrengthFill");
  if(!fill) return;
  if(!pwd){ fill.style.width="0"; return; }
  let score=0;
  if(pwd.length>=8) score++;
  if(pwd.length>=12) score++;
  if(/[A-Za-z]/.test(pwd) && /[0-9]/.test(pwd)) score++;
  if(/[^A-Za-z0-9]/.test(pwd)) score++;
  const levels=[
    {w:"25%",c:"#e74c3c",t:"ضعيفة"},
    {w:"50%",c:"#e67e22",t:"متوسطة"},
    {w:"75%",c:"#f1c40f",t:"جيدة"},
    {w:"100%",c:"#1a7e42",t:"قوية"}
  ];
  const lvl=levels[Math.min(score,4)-1]||levels[0];
  fill.style.width=lvl.w;
  fill.style.background=lvl.c;
}

// التحقق من قوة كلمة المرور قبل الإرسال
function isPasswordStrong(pwd){
  if(pwd.length<8) return "كلمة المرور يجب أن تكون 8 أحرف على الأقل";
  if(!/[A-Za-z]/.test(pwd) || !/[0-9]/.test(pwd)) return "كلمة المرور يجب أن تحتوي على حروف وأرقام";
  const weak=["12345678","password","11111111","00000000","abcd1234","qwerty123","admin123"];
  if(weak.indexOf(pwd.toLowerCase())!==-1) return "كلمة المرور ضعيفة جداً، اختر كلمة أقوى";
  return null;
}

