/****************************************************************
 * منصة خدمات دعم الحوافز - بحرة | Google Apps Script (نسخة عربية محدّثة)
 * ----------------------------------------------------------------
 * الهيكل الموحّد (20 عمود عربي):
 * A(1): م | B(2): الرقم الداخلي | C(3): رقم الوزارة | D(4): كود الخدمة | E(5): اسم الخدمة |
 * F(6): نوع الدعم | G(7): مقدم الطلب | H(8): الشركة | I(9): الدولة | J(10): اسم المعرض/الجهة |
 * K(11): عرض السعر | L(12): نوع العملة | M(13): مبلغ المطالبة | N(14): مبلغ الصرف |
 * O(15): حالة الطلب | P(16): تاريخ الطلب | Q(17): تاريخ انتهاء الخدمة |
 * R(18): الملاحظات | S(19): المرفقات | T(20): بيانات إضافية
 *
 * ⚠️ التبويبات المطلوبة:
 *    - الطلبات:    "قاعدة بيانات المنصه"
 *    - المستخدمين: "قاعدة اليوزرات"
 *
 * 🤖 لتفعيل Groq AI: Project Settings > Script Properties >
 *    Name: GROQ_KEY | Value: مفتاحك من console.groq.com/keys
 *
 * ⏰ لتفعيل التذكير اليومي بمواعيد رفع المطالبة:
 *    شغّل setupClaimDeadlineReminders() مرة واحدة من محرر Apps Script
 ****************************************************************/

const SHEET_NAME  = "قاعدة بيانات المنصه";
const USERS_SHEET = "قاعدة اليوزرات";
const CHALLENGES_SHEET = "التحديات الحكومية";
const CHALLENGE_HEADERS = [
  "م","رقم الطلب","الاسم","البريد الإلكتروني","الشركة","القسم / الإدارة",
  "وصف التحدي","الجهة الحكومية المعنية","الدعم المطلوب","تأثير التحدي على الأعمال",
  "الأولوية","الإجراءات المتخذة","المرحلة","تاريخ الإنشاء","تاريخ آخر تحديث",
  "تاريخ الرفع للجهة","الجهة المرفوع لها","تاريخ الإغلاق","النتيجة النهائية","السجل الزمني"
];
const CHALLENGE_STAGE_AR = {
  created: "إنشاء الطلب",
  received: "تم الاستلام",
  in_progress: "العمل على الطلب",
  escalated: "تم رفع الطلب للجهة المختصة",
  processing: "معالجة الطلب",
  closed: "إغلاق الطلب"
};

// رؤوس الأعمدة العربية (20 عمود — متطابقة تماماً مع addRequest و listRequests)
const HEADERS = [
  "م","الرقم الداخلي","رقم الوزارة","كود الخدمة","اسم الخدمة",
  "نوع الدعم","مقدم الطلب","الشركة","الدولة","اسم المعرض/الجهة",
  "عرض السعر","نوع العملة","مبلغ المطالبة","مبلغ الصرف",
  "حالة الطلب","تاريخ الطلب","تاريخ انتهاء الخدمة","الملاحظات","المرفقات","بيانات إضافية"
];

// إعدادات تذكير مواعيد رفع المطالبة (متطابقة مع الواجهة)
const CLAIM_DEADLINE_DAYS = 60;
const CLAIM_SOON_WARN_DAYS = 14;
const REMINDER_COOLDOWN_DAYS = 7;

/* تحويل نص/رقم لعدد آمن (يشيل الفواصل والرموز) */
function toNum(x){
  if (x === null || x === undefined || x === "") return 0;
  var n = parseFloat(String(x).replace(/[^\d.\-]/g, ""));
  return isNaN(n) ? 0 : n;
}
const USER_HEADERS = ["اسم المستخدم","الاسم","البريد الإلكتروني","كلمة المرور","الصلاحية"];

// خريطة الحالات: عربي (الشيت) <-> إنجليزي (الكود/الواجهة)
const STATUS_AR2EN = {
  "تم إرسال الطلب للصادرات لأخذ الموافقة":"submitted",
  "تم ارسال الطلب للصادرات لأخذ الموافقة":"submitted",
  "قبول مبدئي - بانتظار استكمال متطلبات الصرف":"preliminary",
  "طلب الصرف تحت الدراسة":"review",
  "معاد لاستكمال نواقص صرف الحافز":"returned",
  "تم صرف طلب الحافز":"disbursed",
  "مرفوض":"manual","ملغي":"manual","تم رفض طلب الحافز":"manual",
  "تتم معالجته يدوياً":"manual","تتم معالجته يدويا":"manual","معالجة يدوية":"manual","يدوي":"manual"
};
const STATUS_EN2AR = {
  "submitted":"تم إرسال الطلب للصادرات لأخذ الموافقة",
  "preliminary":"قبول مبدئي - بانتظار استكمال متطلبات الصرف",
  "review":"طلب الصرف تحت الدراسة",
  "returned":"معاد لاستكمال نواقص صرف الحافز",
  "disbursed":"تم صرف طلب الحافز",
  "manual":"تتم معالجته يدوياً",
  "rejected":"تتم معالجته يدوياً"
};

/* ============ تطبيع نص الحالة ومطابقته بالكلمات المفتاحية ============ */
function normalizeAr(s){
  return (s == null ? "" : String(s))
    .replace(/[\u064B-\u0652\u0640]/g, "")   // تشكيل + تطويل
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

function arToStatus(raw){
  var t = normalizeAr(raw);
  if (!t) return "submitted";

  // 1) مطابقة مباشرة على الخريطة (بعد التطبيع)
  for (var k in STATUS_AR2EN){
    if (normalizeAr(k) === t) return STATUS_AR2EN[k];
  }

  // 2) مطابقة بالكلمات المفتاحية — الترتيب مهم
  if (t.indexOf("يدوي") > -1)          return "manual";
  if (t.indexOf("رفض") > -1 ||
      t.indexOf("رفوض") > -1)           return "manual";
  if (t.indexOf("ملغ") > -1 ||
      t.indexOf("لغي") > -1)            return "manual";
  if (t.indexOf("تم صرف") > -1)         return "disbursed";
  if (t.indexOf("معاد") > -1 ||
      t.indexOf("نواقص") > -1)          return "returned";
  if (t.indexOf("مبدئي") > -1)          return "preliminary";
  if (t.indexOf("تحت الدراسه") > -1 ||
      t.indexOf("قيد الدراسه") > -1 ||
      t.indexOf("تحت اجراءات") > -1 ||
      t.indexOf("قيد الاجراءات") > -1)  return "review";
  if (t.indexOf("ارسال") > -1 ||
      t.indexOf("الموافقه") > -1)       return "submitted";

  try { Logger.log("حالة غير معروفة في الشيت: |" + raw + "|"); } catch(e){}
  return "submitted";
}

/* ============ الذكاء الاصطناعي (Groq - مجاني بدون بطاقة) ============ */
const GROQ_MODEL = "llama-3.3-70b-versatile";
function getGroqKey(){
  try{ return PropertiesService.getScriptProperties().getProperty("GROQ_KEY") || ""; }
  catch(e){ return ""; }
}

/* ============ نقطة الدخول ============ */
function doGet(e){
  const action   = (e.parameter.action   || "").toString();
  const callback = (e.parameter.callback || "callback").toString();
  let payload = {};
  try{ payload = JSON.parse(e.parameter.payload || "{}"); }catch(err){}

  let result;
  try{
    if      (action === "add")          result = addRequest(payload);
    else if (action === "editRequest")  result = editRequest(payload);
    else if (action === "list")         result = listRequests();
    else if (action === "updateStatus") result = updateStatus(payload);
    else if (action === "login")        result = loginUser(payload);
    else if (action === "listUsers")    result = listUsers();
    else if (action === "saveUser")     result = saveUser(payload);
    else if (action === "deleteUser")   result = deleteUser(payload);
    else if (action === "upload")       result = uploadFile(payload);
    else if (action === "uploadChunk")  result = uploadChunk(payload);
    else if (action === "ai")           result = aiHandler(payload);
    else if (action === "addChallenge")          result = addChallenge(payload);
    else if (action === "trackChallenge")        result = trackChallenge(payload);
    else if (action === "listChallenges")        result = listChallenges();
    else if (action === "updateChallengeStatus") result = updateChallengeStatus(payload);
    else result = { ok:false, error:"unknown action: " + action };
  } catch(err){ result = { ok:false, error: err.toString() }; }

  return ContentService
    .createTextOutput(callback + "(" + JSON.stringify(result) + ")")
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

/* ============ POST لرفع الملفات والعمليات الكبيرة ============ */
function doPost(e){
  let payload = {};
  try{
    if(e.parameter && e.parameter.payload){
      payload = JSON.parse(e.parameter.payload);
    } else if(e.postData && e.postData.contents){
      payload = JSON.parse(e.postData.contents);
    }
  }catch(err){}
  const action = (payload.action || "upload").toString();

  let result;
  try{
    if(action === "upload") result = uploadFile(payload);
    else if(action === "add") result = addRequest(payload);
    else if(action === "login") result = loginUser(payload);
    else if(action === "saveUser") result = saveUser(payload);
    else if(action === "deleteUser") result = deleteUser(payload);
    else if(action === "editRequest") result = editRequest(payload);
    else if(action === "updateStatus") result = updateStatus(payload);
    else if(action === "addChallenge") result = addChallenge(payload);
    else if(action === "trackChallenge") result = trackChallenge(payload);
    else if(action === "listChallenges") result = listChallenges();
    else if(action === "updateChallengeStatus") result = updateChallengeStatus(payload);
    else result = { ok:false, error:"unknown post action: " + action };
  }catch(err){ result = { ok:false, error: err.toString() }; }

  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============ الشيتات ============ */
function getSheet(){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if(!sh){
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.getRange(1,1,1,HEADERS.length).setFontWeight("bold")
      .setBackground("#0d7a6e").setFontColor("#ffffff");
    sh.setFrozenRows(1);
  }
  return sh;
}
function getUsersSheet(){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(USERS_SHEET);
  if(!sh){
    sh = ss.insertSheet(USERS_SHEET);
    sh.appendRow(USER_HEADERS);
    sh.getRange(1,1,1,USER_HEADERS.length).setFontWeight("bold")
      .setBackground("#0d7a6e").setFontColor("#ffffff");
    sh.setFrozenRows(1);
    sh.appendRow(["180","عبدالله الغامدي","abdullah.alghamdi@bahra-electric.com","A180","admin"]);
    sh.appendRow(["1806574","هديل المطيري","hadeel.almutairi@bahra-electric.com","H1806574","reviewer"]);
    sh.appendRow(["1806328","براء الفران","baraa.k.alfarran@gmail.com","B1806328","user"]);
  }
  return sh;
}

/* ============ رفع المرفقات إلى Google Drive ============ */
const ATTACH_FOLDER = "مرفقات منصة دعم الحوافز";
const ATTACH_FOLDER_ID = "1Bq79uPBFyyILsEuBOctQh9c1LkhEXQMa";

function getAttachFolder(){
  try{
    return DriveApp.getFolderById(ATTACH_FOLDER_ID);
  }catch(e){
    const folders = DriveApp.getFoldersByName(ATTACH_FOLDER);
    if(folders.hasNext()) return folders.next();
    return DriveApp.createFolder(ATTACH_FOLDER);
  }
}

function uploadChunk(p){
  try{
    const cache = CacheService.getScriptCache();
    const uid = (p.uid || "").toString();
    const idx = parseInt(p.idx || "0", 10);
    const total = parseInt(p.total || "1", 10);
    const chunk = (p.chunk || "").toString();
    if(!uid) return { ok:false, error:"لا يوجد معرّف" };

    cache.put("chunk_"+uid+"_"+idx, chunk, 3600);

    if(idx === total-1){
      let fullData = "";
      for(let i=0; i<total; i++){
        const part = cache.get("chunk_"+uid+"_"+i);
        if(part === null) return { ok:false, error:"جزء مفقود: "+i };
        fullData += part;
      }
      for(let i=0; i<total; i++){ cache.remove("chunk_"+uid+"_"+i); }
      return uploadFile({ name:p.name, mime:p.mime, data:fullData, refNo:p.refNo });
    }
    return { ok:true, received:idx, needMore:true };
  }catch(err){
    return { ok:false, error: err.toString() };
  }
}

function uploadFile(p){
  try{
    const name = (p.name || "ملف").toString();
    const mime = (p.mime || "application/octet-stream").toString();
    const data = (p.data || "").toString();
    if(!data) return { ok:false, error:"لا يوجد ملف" };

    const folder = getAttachFolder();
    const prefix = p.refNo ? (p.refNo + " - ") : "";
    const bytes = Utilities.base64Decode(data);
    const blob = Utilities.newBlob(bytes, mime, prefix + name);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    const fileUrl = file.getUrl();

    if(p.refNo){
      try{
        const sh = getSheet();
        const values = sh.getDataRange().getValues();
        for(let i=1; i<values.length; i++){
          if(String(values[i][1]) === String(p.refNo)){
            const existing = safeParse(values[i][19]);
            if(!existing._fileLinks) existing._fileLinks = [];
            existing._fileLinks.push({ name:name, url:fileUrl });
            sh.getRange(i+1, 20).setValue(JSON.stringify(existing));
            break;
          }
        }
      }catch(e){}
    }

    return { ok:true, name:name, url:fileUrl, id:file.getId() };
  }catch(err){
    return { ok:false, error: err.toString() };
  }
}

/* ============ الأمان: التشفير والصلاحيات ============ */
const PWD_SALT = "BahraLGCR2026$SecureSalt#v1";
function hashPassword(pwd){
  const raw = PWD_SALT + (pwd||"").toString();
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  return bytes.map(function(b){ return ((b<0?b+256:b).toString(16)).padStart(2,"0"); }).join("");
}
function verifyPassword(input, stored){
  if(!stored) return false;
  const s = stored.toString();
  if(/^[a-f0-9]{64}$/.test(s)){
    return hashPassword(input) === s;
  }
  return input.toString() === s;
}
function verifyAdmin(p){
  const u = normUser(p.authUser);
  const pw = (p.authPass||"").toString();
  const sh = getUsersSheet();
  const values = sh.getDataRange().getValues();
  for(let i=1; i<values.length; i++){
    const name = normUser(values[i][0]);
    if(name !== u) continue;
    const role = (values[i][4]||"user").toString().trim();
    if(role !== "admin") return { ok:false, error:"هذا الإجراء يتطلب صلاحية أدمن" };
    if(p.authRole === "admin") return { ok:true, role:role };
    if(pw && verifyPassword(pw, values[i][3])) return { ok:true, role:role };
    return { ok:false, error:"فشل التحقق من الهوية" };
  }
  return { ok:false, error:"المستخدم غير موجود" };
}
function normUser(v){
  var s = (v==null?"":v).toString().trim();
  if(/^\d+\.0+$/.test(s)) s = s.replace(/\.0+$/, "");
  return s.toLowerCase();
}
function sanitizeCell(v){
  const s = (v||"").toString();
  if(/^[=+\-@\t\r]/.test(s)) return "'" + s;
  return s;
}

/* ============ تسجيل الدخول وحماية Brute Force ============ */
const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

function checkLockout(username){
  const props = PropertiesService.getScriptProperties();
  const key = "lockout_" + username;
  const data = props.getProperty(key);
  if(!data) return { locked:false };
  try {
    const obj = JSON.parse(data);
    const now = Date.now();
    if(obj.until && now < obj.until){
      const mins = Math.ceil((obj.until - now) / 60000);
      return { locked:true, minutes:mins };
    }
    return { locked:false, attempts:obj.attempts||0 };
  } catch(e){ return { locked:false }; }
}

function recordFailedAttempt(username){
  const props = PropertiesService.getScriptProperties();
  const key = "lockout_" + username;
  let attempts = 1;
  const existing = props.getProperty(key);
  if(existing){
    try { attempts = (JSON.parse(existing).attempts||0) + 1; } catch(e){}
  }
  const obj = { attempts:attempts };
  if(attempts >= MAX_ATTEMPTS){
    obj.until = Date.now() + LOCKOUT_MINUTES*60000;
  }
  props.setProperty(key, JSON.stringify(obj));
  logLoginAttempt(username, false);
  return attempts;
}

function clearAttempts(username){
  PropertiesService.getScriptProperties().deleteProperty("lockout_" + username);
}

function logLoginAttempt(username, success){
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName("سجل الدخول");
    if(!sh){
      sh = ss.insertSheet("سجل الدخول");
      sh.appendRow(["التاريخ والوقت","اسم المستخدم","النتيجة"]);
      sh.getRange(1,1,1,3).setFontWeight("bold").setBackground("#1a5e3a").setFontColor("#fff");
    }
    sh.appendRow([new Date(), username, success ? "✓ نجح" : "✗ فشل"]);
    if(sh.getLastRow() > 501){ sh.deleteRows(2, sh.getLastRow()-501); }
  } catch(e){}
}

function loginUser(p){
  const username = normUser(p.username);
  const password = (p.password||"").toString();
  if(!username || !password) return { ok:false, error:"الرجاء إدخال البيانات" };

  const lock = checkLockout(username);
  if(lock.locked){
    return { ok:false, error:"تم قفل الحساب مؤقتاً بسبب محاولات كثيرة. حاول بعد " + lock.minutes + " دقيقة." };
  }

  const sh = getUsersSheet();
  const values = sh.getDataRange().getValues();
  for(let i=1; i<values.length; i++){
    const uName = normUser(values[i][0]);
    if(uName === username && verifyPassword(password, values[i][3])){
      const stored = (values[i][3]||"").toString();
      if(!/^[a-f0-9]{64}$/.test(stored)){
        sh.getRange(i+1, 4).setValue(hashPassword(password));
      }
      clearAttempts(username);
      logLoginAttempt(username, true);
      return { ok:true, user:{
        name: values[i][1]||username, email: values[i][2]||"", role: values[i][4]||"user"
      }};
    }
  }
  const attempts = recordFailedAttempt(username);
  const remaining = MAX_ATTEMPTS - attempts;
  if(remaining > 0 && remaining <= 2){
    return { ok:false, error:"اسم المستخدم أو كلمة المرور غير صحيحة. تبقّى " + remaining + " محاولة قبل القفل." };
  }
  return { ok:false, error:"اسم المستخدم أو كلمة المرور غير صحيحة" };
}

/* ============ إدارة المستخدمين ============ */
function listUsers(){
  const sh = getUsersSheet();
  const values = sh.getDataRange().getValues();
  const users = [];
  for(let i=1; i<values.length; i++){
    if(!values[i][0]) continue;
    users.push({
      username: (values[i][0]||"").toString(),
      name:     (values[i][1]||"").toString(),
      email:    (values[i][2]||"").toString(),
      role:     (values[i][4]||"user").toString(),
      hasPassword: !!(values[i][3])
    });
  }
  return { ok:true, users:users };
}

function saveUser(p){
  const auth = verifyAdmin(p);
  if(!auth.ok) return auth;

  const username = (p.username||"").toString().trim();
  if(!username) return { ok:false, error:"اسم المستخدم مطلوب" };
  const sh = getUsersSheet();
  const values = sh.getDataRange().getValues();
  let rowIndex = -1;
  for(let i=1; i<values.length; i++){
    if((values[i][0]||"").toString().trim().toLowerCase() === username.toLowerCase()){
      rowIndex = i+1;
      break;
    }
  }
  const name  = sanitizeCell(p.name);
  const email = sanitizeCell(p.email);
  const role  = (p.role||"user").toString();
  const password = (p.password||"").toString();
  if(["user","reviewer","admin"].indexOf(role) === -1) return { ok:false, error:"صلاحية غير صحيحة" };
  if(password){
    if(password.length < 8) return { ok:false, error:"كلمة المرور يجب أن تكون 8 أحرف على الأقل" };
    if(!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)){
      return { ok:false, error:"كلمة المرور يجب أن تحتوي على حروف وأرقام" };
    }
    var weak = ["12345678","password","11111111","00000000","abcd1234","qwerty123","admin123"];
    if(weak.indexOf(password.toLowerCase()) !== -1){
      return { ok:false, error:"كلمة المرور ضعيفة جداً، اختر كلمة أقوى" };
    }
  }

  if(rowIndex === -1){
    if(!password) return { ok:false, error:"كلمة المرور مطلوبة للمستخدم الجديد" };
    sh.appendRow([sanitizeCell(username), name, email, hashPassword(password), role]);
    return { ok:true, mode:"added", username:username };
  } else {
    sh.getRange(rowIndex, 1).setValue(sanitizeCell(username));
    sh.getRange(rowIndex, 2).setValue(name);
    sh.getRange(rowIndex, 3).setValue(email);
    if(password) sh.getRange(rowIndex, 4).setValue(hashPassword(password));
    sh.getRange(rowIndex, 5).setValue(role);
    return { ok:true, mode:"updated", username:username };
  }
}

function deleteUser(p){
  const auth = verifyAdmin(p);
  if(!auth.ok) return auth;

  const username = (p.username||"").toString().trim();
  if(!username) return { ok:false, error:"اسم المستخدم مطلوب" };
  if(username.toLowerCase() === (p.authUser||"").toString().trim().toLowerCase()){
    return { ok:false, error:"لا يمكنك حذف حسابك الحالي" };
  }
  const sh = getUsersSheet();
  const values = sh.getDataRange().getValues();
  for(let i=1; i<values.length; i++){
    if((values[i][0]||"").toString().trim().toLowerCase() === username.toLowerCase()){
      sh.deleteRow(i+1);
      return { ok:true, username:username };
    }
  }
  return { ok:false, error:"المستخدم غير موجود" };
}

/* ============ الطلبات ============ */
function todayISO(){
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || "Asia/Riyadh";
  return Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
}

function fmtDMY(val){
  if(!val) return "-";
  if(Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())){
    const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || "Asia/Riyadh";
    return Utilities.formatDate(val, tz, "dd/MM/yyyy");
  }
  const s = String(val).trim();
  const m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if(m) return m[3] + "/" + m[2] + "/" + m[1];
  return s;
}


/* ============ اكتشاف مواقع الأعمدة تلقائياً حسب رأس الجدول (يدعم 19 أو 20 عموداً) ============ */
function buildColMap(headerRow){
  const h = (headerRow || []).map(x => normalizeAr(x));
  const find = (kws, fallback) => {
    for(let i = 0; i < h.length; i++){
      for(let j = 0; j < kws.length; j++){
        if(h[i] && h[i].indexOf(normalizeAr(kws[j])) > -1) return i;
      }
    }
    return fallback;
  };
  const hasCurrency = h.some(x => x.indexOf(normalizeAr("العملة")) > -1 || x.indexOf(normalizeAr("عمله")) > -1);
  const shift = hasCurrency ? 0 : -1;
  return {
    len:         Math.max(h.length, hasCurrency ? 20 : 19),
    hasCurrency: hasCurrency,
    seq:         0,
    refNo:       find(["الرقم الداخلي","رقم داخلي"], 1),
    ministryRef: find(["رقم الوزارة","رقم الوزاره"], 2),
    code:        find(["كود الخدمة","كود الخدمه"], 3),
    serviceName: find(["اسم الخدمة","اسم الخدمه"], 4),
    supportType: find(["نوع الدعم"], 5),
    applicant:   find(["مقدم الطلب"], 6),
    company:     find(["الشركة","الشركه"], 7),
    country:     find(["الدولة","الدوله"], 8),
    entityName:  find(["اسم المعرض","المعرض/الجهة","الجهة"], 9),
    priceOffer:  find(["عرض السعر"], 10),
    currency:    hasCurrency ? find(["نوع العملة","العملة"], 11) : -1,
    claimAmount: find(["مبلغ المطالبة","مبلغ المطالبه"], 12 + shift),
    disbursed:   find(["مبلغ الصرف"], 13 + shift),
    status:      find(["حالة الطلب","حاله الطلب"], 14 + shift),
    date:        find(["تاريخ الطلب"], 15 + shift),
    endDate:     find(["تاريخ انتهاء","انتهاء الخدمة"], 16 + shift),
    note:        find(["الملاحظات","ملاحظات"], 17 + shift),
    fileName:    find(["المرفقات","مرفقات"], 18 + shift),
    extra:       find(["بيانات إضافية","بيانات اضافيه"], 19 + shift)
  };
}

function addRequest(req){
  const sh = getSheet();
  const allValues = sh.getDataRange().getValues();
  const col = buildColMap(allValues[0] || HEADERS);
  const dataRows = allValues.filter((r,i) => i > 0 && r.some((c,idx) => idx > 0 && String(c||"").trim() !== ""));
  const seq = dataRows.length + 1;
  const writeRow = allValues.length + 1;
  const f = Object.assign({}, req.fields || {});
  const statusEn = req.status || "submitted";
  const reqDate = req.date || todayISO();
  if(!f.stageDates) f.stageDates = {};
  if(!f.stageDates[statusEn]) f.stageDates[statusEn] = reqDate;
  if(req.currency || f.currency) f.currency = req.currency || f.currency;

  const entityName = f.supporting_entity || f.exhibition_name || f.event_name || f.service_name ||
                     f.training_name || f.platform_name || f.product_name ||
                     f.law_firm || f.provider_name || "";

  const rowData = new Array(col.len).fill("");
  const put = (idx, val) => { if(idx >= 0 && idx < rowData.length) rowData[idx] = val; };
  put(col.seq,         seq);
  put(col.refNo,       sanitizeCell(req.refNo));
  put(col.ministryRef, sanitizeCell(req.ministryRef));
  put(col.code,        sanitizeCell(req.code));
  put(col.serviceName, sanitizeCell(req.serviceName));
  put(col.supportType, sanitizeCell(req.supportType||f.support_type));
  put(col.applicant,   sanitizeCell(req.applicant));
  put(col.company,     sanitizeCell(req.company));
  put(col.country,     sanitizeCell(req.country));
  put(col.entityName,  sanitizeCell(entityName));
  put(col.priceOffer,  toNum(req.priceOffer!=null?req.priceOffer:req.amount));
  if(col.currency >= 0) put(col.currency, sanitizeCell(req.currency||f.currency||"ريال سعودي (SAR)"));
  put(col.claimAmount, toNum(req.claimAmount));
  put(col.disbursed,   toNum(req.disbursed));
  put(col.status,      STATUS_EN2AR[statusEn] || "تم إرسال الطلب للصادرات لأخذ الموافقة");
  put(col.date,        reqDate);
  put(col.endDate,     sanitizeCell(f.end_date));
  put(col.note,        sanitizeCell(req.note));
  put(col.fileName,    sanitizeCell(req.fileName));
  put(col.extra,       JSON.stringify(f));

  sh.getRange(writeRow, 1, 1, rowData.length).setValues([rowData]);
  notifyStatusChange(req.applicant, req.refNo, req.serviceName, statusEn);
  notifyStaffNewRequest(req.applicant, req.refNo, req.serviceName, req.company);
  return { ok:true, refNo:req.refNo };
}

function listRequests(){
  const sh = getSheet();
  const values = sh.getDataRange().getValues();
  if(values.length < 2) return { ok:true, data:[] };
  const col = buildColMap(values[0]);
  const get = (r, idx) => (idx >= 0 && idx < r.length) ? r[idx] : "";
  const data = [];
  for(let i = 1; i < values.length; i++){
    const r = values[i];
    const hasContent = r.some((c, idx) => idx > 0 && c !== "" && c !== null && c !== undefined && String(c).trim() !== "");
    if(!hasContent) continue;
    const fields = safeParse(get(r, col.extra));
    const endRaw = get(r, col.endDate);
    if(!fields.end_date && endRaw) fields.end_date = endRaw;
    const priceOffer = toNum(get(r, col.priceOffer));
    const currency   = (col.currency >= 0 ? String(get(r, col.currency)||"") : String(fields.currency||"")).trim() || "ريال سعودي (SAR)";
    const claimAmt   = toNum(get(r, col.claimAmount));
    const disbAmt    = toNum(get(r, col.disbursed));
    const statusRaw  = String(get(r, col.status)||"").trim();
    const refVal     = String(get(r, col.refNo)||"").trim() || String(get(r, col.ministryRef)||"").trim() || ("ROW-" + (get(r, col.seq) || i));
    data.push({
      id:          "ROW-" + (get(r, col.seq) || i),
      refNo:       refVal,
      ministryRef: get(r, col.ministryRef) || fields.ministryRef || "",
      code:        get(r, col.code),
      serviceName: get(r, col.serviceName),
      supportType: String(get(r, col.supportType)||"").trim(),
      applicant:   get(r, col.applicant),
      company:     get(r, col.company),
      country:     get(r, col.country),
      entityName:  get(r, col.entityName),
      priceOffer:  priceOffer,
      claimAmount: claimAmt,
      disbursed:   disbAmt,
      amount:      priceOffer,
      currency:    currency,
      status:      arToStatus(statusRaw),
      statusRaw:   statusRaw,
      date:        get(r, col.date),
      endDate:     endRaw || fields.end_date || "",
      note:        get(r, col.note),
      fileName:    get(r, col.fileName),
      serviceId:   codeToServiceId(get(r, col.code)),
      fileLinks:   fields._fileLinks || [],
      completion:  fields.completion || null,
      reviewer:    fields.reviewer || "",
      fields:      fields
    });
  }
  return { ok:true, data:data };
}

/* ============ نظام إشعارات البريد الإلكتروني ============ */
function getUserEmail(applicant){
  if(!applicant) return "";
  const sh = getUsersSheet();
  const values = sh.getDataRange().getValues();
  const target = applicant.toString().trim().toLowerCase();
  for(let i=1; i<values.length; i++){
    const uname = (values[i][0]||"").toString().trim().toLowerCase();
    const name  = (values[i][1]||"").toString().trim().toLowerCase();
    if(uname === target || name === target){
      return (values[i][2]||"").toString().trim();
    }
  }
  return "";
}

function getStaffEmails(){
  const sh = getUsersSheet();
  const values = sh.getDataRange().getValues();
  const emails = [];
  for(let i=1; i<values.length; i++){
    const role = (values[i][4]||"").toString().trim();
    const email = (values[i][2]||"").toString().trim();
    if((role==="admin"||role==="reviewer") && email && email.indexOf("@")>-1){
      emails.push(email);
    }
  }
  return emails;
}

function buildEmailHTML(title, bodyLines, statusColor){
  const color = statusColor || "#1a5e3a";
  let body = bodyLines.map(function(l){ return '<p style="margin:8px 0;color:#333;font-size:15px">'+l+'</p>'; }).join("");
  return '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:560px;margin:0 auto;background:#f4f6f5;padding:24px;border-radius:12px">'
    + '<div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08)">'
    + '<div style="background:'+color+';padding:20px;text-align:center">'
    + '<h1 style="color:#fff;margin:0;font-size:20px">منصة خدمات دعم الحوافز — بحرة</h1></div>'
    + '<div style="padding:24px">'
    + '<h2 style="color:'+color+';margin:0 0 16px;font-size:18px">'+title+'</h2>'
    + body
    + '</div>'
    + '<div style="background:#f4f6f5;padding:16px;text-align:center;color:#999;font-size:12px">'
    + 'هذه رسالة تلقائية من منصة دعم الحوافز — مجموعة بحرة إلكتريك</div>'
    + '</div></div>';
}

function notifyStatusChange(applicant, refNo, serviceName, statusEn, note){
  try {
    const email = getUserEmail(applicant);
    if(!email || email.indexOf("@")===-1) return;
    var info = {
      submitted:   { t:"✅ تم استلام طلبك", c:"#1a5e3a", msg:"تم استلام طلبك بنجاح وهو الآن قيد المراجعة الأولية." },
      preliminary: { t:"📋 قبول مبدئي لطلبك", c:"#237a4b", msg:"تم القبول المبدئي لطلبك. يُرجى استكمال متطلبات الصرف." },
      review:      { t:"🔍 طلبك قيد الدراسة", c:"#e67e22", msg:"طلبك الآن قيد الدراسة من قبل فريق الصادرات." },
      returned:    { t:"↩️ طلبك يحتاج استكمال نواقص", c:"#e67e22", msg:"تمت إعادة طلبك لاستكمال بعض النواقص. يُرجى الدخول للمنصة واستكمالها." },
      disbursed:   { t:"🎉 تم صرف حافزك", c:"#1a7e42", msg:"تهانينا! تم صرف طلب الحافز الخاص بك بنجاح." },
      manual:      { t:"✋ تحديث على حالة طلبك", c:"#9a7414", msg:"تتم معالجة طلبك حالياً بشكل يدوي من قبل الفريق المختص." }
    };
    var d = info[statusEn];
    if(!d) return;
    var lines = [
      "عزيزي/عزيزتي " + applicant + "،",
      d.msg,
      "<b>رقم الطلب:</b> " + refNo,
      "<b>الخدمة:</b> " + (serviceName||"-"),
      "<b>الحالة الجديدة:</b> " + (STATUS_EN2AR[statusEn]||statusEn),
      "<b>تاريخ التحديث:</b> " + fmtDMY(new Date())
    ];
    if(note) lines.push("<b>ملاحظة المراجع:</b> " + note);
    MailApp.sendEmail({
      to: email,
      subject: d.t + " | طلب رقم " + refNo,
      htmlBody: buildEmailHTML(d.t, lines, d.c)
    });
  } catch(e){}
}

function notifyStaffNewRequest(applicant, refNo, serviceName, company){
  try {
    var emails = getStaffEmails();
    if(!emails.length) return;
    var lines = [
      "وصل طلب جديد بحاجة للمراجعة:",
      "<b>مقدم الطلب:</b> " + (applicant||"-"),
      "<b>الشركة:</b> " + (company||"-"),
      "<b>رقم الطلب:</b> " + refNo,
      "<b>الخدمة:</b> " + (serviceName||"-"),
      "يُرجى الدخول للمنصة لمراجعة الطلب."
    ];
    MailApp.sendEmail({
      to: emails.join(","),
      subject: "🔔 طلب جديد بحاجة مراجعة | " + refNo,
      htmlBody: buildEmailHTML("🔔 طلب جديد بحاجة مراجعة", lines, "#1a5e3a")
    });
  } catch(e){}
}

/* ============ تذكير تلقائي يومي بمواعيد رفع المطالبة بعد انتهاء المعرض/الخدمة ============ */
function sendClaimDeadlineReminders(){
  try {
    const sh = getSheet();
    const values = sh.getDataRange().getValues();
    if(values.length < 2) return { ok:true, sent:0 };
    const today = new Date();
    today.setHours(0,0,0,0);
    const todayStr = todayISO();
    const staffEmails = getStaffEmails();
    let sent = 0;

    for(let i=1; i<values.length; i++){
      const refNo = (values[i][1]||"").toString().trim();
      if(!refNo) continue;
      const statusEn = arToStatus(values[i][14]);
      if(statusEn === "disbursed" || statusEn === "manual") continue;

      const fields = safeParse(values[i][19]);
      const endRaw = values[i][16] || fields.end_date || "";
      if(!endRaw) continue;
      const endDt = new Date(endRaw);
      if(isNaN(endDt.getTime())) continue;
      endDt.setHours(0,0,0,0);
      if(today <= endDt) continue; // لم ينتهِ المعرض/الخدمة بعد

      const deadline = new Date(endDt.getTime() + CLAIM_DEADLINE_DAYS * 86400000);
      const diffDays = Math.ceil((deadline.getTime() - today.getTime()) / 86400000);
      if(diffDays > CLAIM_SOON_WARN_DAYS) continue; // لا يزال الوقت مبكراً

      // حماية من التكرار: نرسل تذكير واحد كل REMINDER_COOLDOWN_DAYS أيام كحد أقصى
      if(fields._lastReminderDate){
        const lastDt = new Date(fields._lastReminderDate);
        if(!isNaN(lastDt.getTime()) && ((today.getTime() - lastDt.getTime()) / 86400000) < REMINDER_COOLDOWN_DAYS){
          continue;
        }
      }

      const applicant = (values[i][6]||"").toString().trim();
      const company = (values[i][7]||"").toString().trim();
      const serviceName = (values[i][4]||"").toString().trim();
      const email = getUserEmail(applicant);
      if(!email && !staffEmails.length) continue;

      const isOverdue = diffDays < 0;
      const title = isOverdue
        ? ("⚠️ طلب متأخر عن موعد رفع المطالبة (" + Math.abs(diffDays) + " يوم)")
        : ("⏰ تذكير: اقترب موعد رفع المطالبة (متبقي " + diffDays + " يوم)");
      const color = isOverdue ? "#c0392b" : "#d97706";
      const lines = [
        "عزيزي/عزيزتي " + (applicant||"مقدم الطلب") + "،",
        isOverdue
          ? "تجاوز هذا الطلب المهلة المحددة لرفع مستندات المطالبة بعد انتهاء الخدمة/المعرض."
          : "اقترب الموعد النهائي لرفع مستندات المطالبة بعد انتهاء الخدمة/المعرض.",
        "<b>رقم الطلب:</b> " + refNo,
        "<b>الشركة:</b> " + (company||"-"),
        "<b>الخدمة:</b> " + (serviceName||"-"),
        "<b>تاريخ انتهاء الخدمة:</b> " + fmtDMY(endDt),
        "<b>آخر موعد لرفع المطالبة:</b> " + fmtDMY(deadline),
        "يُرجى الدخول للمنصة واستكمال رفع مستندات الصرف في أقرب وقت."
      ];

      const mailOpts = {
        to: email || staffEmails.join(","),
        subject: title + " | " + refNo,
        htmlBody: buildEmailHTML(title, lines, color)
      };
      if(isOverdue && email && staffEmails.length){
        mailOpts.cc = staffEmails.join(",");
      }
      MailApp.sendEmail(mailOpts);
      fields._lastReminderDate = todayStr;
      sh.getRange(i+1, 20).setValue(JSON.stringify(fields));
      sent++;
    }
    Logger.log("تم إرسال " + sent + " تذكير بمواعيد رفع المطالبة.");
    return { ok:true, sent:sent };
  } catch(err){
    Logger.log("خطأ في تذكيرات المطالبة: " + err.toString());
    return { ok:false, error:err.toString() };
  }
}

/* يُشغّل مرة واحدة يدوياً لجدولة التذكير اليومي (8 صباحاً بتوقيت الرياض) */
function setupClaimDeadlineReminders(){
  const triggers = ScriptApp.getProjectTriggers();
  for(let i=0; i<triggers.length; i++){
    if(triggers[i].getHandlerFunction() === "sendClaimDeadlineReminders"){
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger("sendClaimDeadlineReminders")
    .timeBased()
    .everyDays(1)
    .atHour(8)
    .create();
  Logger.log("تم تفعيل التذكير اليومي بمواعيد رفع المطالبة (8 صباحاً).");
  return { ok:true };
}

function editRequest(p){
  const sh = getSheet();
  const values = sh.getDataRange().getValues();
  if(values.length < 2) return { ok:false, error:"الشيت فارغ" };
  const col = buildColMap(values[0]);
  const targetRef = String(p.refNo || "").trim();
  for(let i=1; i<values.length; i++){
    const rowRef = String(values[i][col.refNo] || "").trim() || String(values[i][col.ministryRef] || "").trim() || ("ROW-" + (values[i][col.seq] || i));
    if(rowRef === targetRef){
      const row = i+1;
      const set = (idx, val) => { if(idx >= 0) sh.getRange(row, idx + 1).setValue(val); };
      if(p.company!=null && p.company!=="")         set(col.company,     sanitizeCell(p.company));
      if(p.supportType!=null && p.supportType!=="") set(col.supportType, sanitizeCell(p.supportType));
      if(p.priceOffer!=null && p.priceOffer!=="")   set(col.priceOffer,  toNum(p.priceOffer));
      if(p.currency!=null && p.currency!=="" && col.currency >= 0) set(col.currency, sanitizeCell(p.currency));
      if(p.claimAmount!=null && p.claimAmount!=="") set(col.claimAmount, toNum(p.claimAmount));
      if(p.disbursed!=null && p.disbursed!=="")     set(col.disbursed,   toNum(p.disbursed));
      if(p.fields && p.fields.end_date)             set(col.endDate,     sanitizeCell(p.fields.end_date));
      if(p.fileName)                                set(col.fileName,    sanitizeCell(p.fileName));
      const existing = safeParse(col.extra >= 0 ? values[i][col.extra] : "");
      const merged = Object.assign({}, existing, p.fields||{});
      if(p.currency) merged.currency = p.currency;
      set(col.extra, JSON.stringify(merged));
      return { ok:true, refNo:p.refNo, edited:true };
    }
  }
  return { ok:false, error:"طلب غير موجود: " + p.refNo };
}

function updateStatus(p){
  const sh = getSheet();
  const values = sh.getDataRange().getValues();
  if(values.length < 2) return { ok:false, error:"الشيت فارغ" };
  const col = buildColMap(values[0]);
  const targetRef = String(p.refNo || "").trim();
  for(let i=1; i<values.length; i++){
    const rowRef = String(values[i][col.refNo] || "").trim() || String(values[i][col.ministryRef] || "").trim() || ("ROW-" + (values[i][col.seq] || i));
    if(rowRef === targetRef){
      const row = i+1;
      const set = (idx, val) => { if(idx >= 0) sh.getRange(row, idx + 1).setValue(val); };
      set(col.status, STATUS_EN2AR[p.status] || p.status || "");
      if(p.note !== undefined) set(col.note, sanitizeCell(p.note || ""));
      if(p.ministryRef)        set(col.ministryRef, sanitizeCell(p.ministryRef));
      if(p.claimAmount!=null)  set(col.claimAmount, toNum(p.claimAmount));
      if(p.disbursed!=null)    set(col.disbursed, toNum(p.disbursed));

      const existing = safeParse(col.extra >= 0 ? values[i][col.extra] : "");
      if(p.ministryRef) existing.ministryRef = p.ministryRef;
      if(p.completion)  existing.completion  = p.completion;
      if(p.reviewer)    existing.reviewer    = p.reviewer;
      if(!existing.stageDates) existing.stageDates = {};
      if(p.status) existing.stageDates[p.status] = todayISO();
      set(col.extra, JSON.stringify(existing));

      var applicant = String(col.applicant >= 0 ? (values[i][col.applicant]||"") : "");
      var serviceName = String(col.serviceName >= 0 ? (values[i][col.serviceName]||"") : "");
      notifyStatusChange(applicant, p.refNo, serviceName, p.status, p.note || "");
      return { ok:true, updated:true };
    }
  }
  return { ok:false, error:"الطلب غير موجود" };
}

/* ============ أدوات ============ */
function safeParse(s){ try{ return JSON.parse(s); }catch(e){ return {}; } }
function codeToServiceId(code){
  const map = {
    BVR:"buyer_visit", CNS:"consulting",   TRAD:"exhibition",
    LGL:"legal",       ECO:"ecommerce",    PCER:"product_reg",
    LNG:"lang_support",CUS:"customization",TRN:"training",    MADV:"marketing",
    EXCP:"exceptional"
  };
  return map[code] || "";
}

/* ============ الذكاء الاصطناعي ============ */
function aiHandler(p){
  const key = getGroqKey();
  if(!key) return { ok:false, error:"مفتاح Groq غير مُعدّ في Script Properties (GROQ_KEY)" };
  const mode = (p.mode || "evaluate").toString();
  try{
    if(mode === "evaluate") return aiEvaluateRequest(p, key);
    if(mode === "chat")     return aiChat(p, key);
    if(mode === "summary")  return aiReportSummary(p, key);
    return { ok:false, error:"وضع AI غير معروف" };
  }catch(err){ return { ok:false, error: err.toString() }; }
}
function callGemini(prompt, key){
  const url = "https://api.groq.com/openai/v1/chat/completions";
  const body = {
    model: GROQ_MODEL,
    messages: [{ role:"user", content: prompt }],
    temperature: 0.4,
    max_tokens: 800
  };
  const resp = UrlFetchApp.fetch(url, {
    method:"post",
    contentType:"application/json",
    headers:{ "Authorization": "Bearer " + key },
    payload:JSON.stringify(body),
    muteHttpExceptions:true
  });
  const data = JSON.parse(resp.getContentText());
  if(data.error) throw new Error((data.error.message)||"Groq error");
  return (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "";
}
function aiEvaluateRequest(p, key){
  const r = p.request || {};
  const fieldsText = Object.entries(r.fields||{}).filter(([k,v])=>v&&k!=="company").map(([k,v])=>`- ${k}: ${v}`).join("\n");
  const prompt = `أنت خبير في تقييم طلبات حوافز الصادرات السعودية. حلّل الطلب وأعطِ تقييماً موضوعياً.

نوع الخدمة: ${r.serviceName||"-"}
الشركة: ${r.company||"-"}
الدولة المستهدفة: ${r.country||"-"}
المبلغ المطلوب: ${r.amount||"0"} ريال
المرفقات: ${r.fileName||"لا توجد"}
${fieldsText||"لا توجد بيانات إضافية"}

أجب بصيغة JSON فقط:
{"score":رقم 0-100,"recommendation":"accept أو needs_info أو reject","summary":"جملة قصيرة","strengths":["..."],"concerns":["..."]}`;
  const raw = callGemini(prompt, key);
  const m = raw.match(/\{[\s\S]*\}/);
  if(!m) return { ok:true, result:{score:50,recommendation:"needs_info",summary:raw.substring(0,200),strengths:[],concerns:[]} };
  try{ return { ok:true, result: JSON.parse(m[0]) }; }
  catch(e){ return { ok:true, result:{score:50,recommendation:"needs_info",summary:raw.substring(0,200),strengths:[],concerns:[]} }; }
}
function aiChat(p, key){
  const question = (p.question||"").toString().trim();
  if(!question) return { ok:false, error:"الرجاء كتابة سؤال" };
  const ctx = p.context ? "\nسياق:\n"+JSON.stringify(p.context).substring(0,2000) : "";
  const prompt = `أنت "مساعد بحرة الذكي" لمنصة دعم حوافز الصادرات في مجموعة بحرة إلكتريك. أجب بالعربية باختصار (≤5 أسطر).
الخدمات: المعارض، الاستشارات، الدعم القانوني، التجارة الإلكترونية، تسجيل المنتجات، الدعم اللغوي، التخصيص، التدريب، التسويق، زيارة المشتري.
المراحل: تم الإرسال ← قبول مبدئي ← تحت الدراسة ← تم الصرف (أو معالجة يدوية).${ctx}

سؤال: ${question}`;
  return { ok:true, text: callGemini(prompt, key).trim() };
}
function aiReportSummary(p, key){
  const s = p.stats || {};
  const prompt = `اكتب ملخصاً تنفيذياً (3-4 فقرات عربية) لإحصائيات منصة دعم حوافز الصادرات:
إجمالي الطلبات: ${s.total||0} | تم صرفها: ${s.approved||0} | قيد المعالجة: ${s.pending||0} | معالجة يدوية: ${s.rejected||0}
نسبة الاعتماد: ${s.rate||0}% | إجمالي المبالغ: ${s.totalAmount||0} ريال | عدد الدول: ${s.countries||0}
أكثر الخدمات: ${s.topService||"-"} | أكثر الدول: ${s.topCountry||"-"}
بلغة إدارية: نظرة عامة، نقاط القوة، مجالات التحسين، توصية عملية.`;
  return { ok:true, text: callGemini(prompt, key).trim() };
}

/* ============================================================
   النسخ الاحتياطي التلقائي اليومي
   ============================================================ */
const BACKUP_FOLDER_NAME = "نسخ احتياطية - منصة الحوافز";
const BACKUP_KEEP = 30;

function getBackupFolder(){
  const folders = DriveApp.getFoldersByName(BACKUP_FOLDER_NAME);
  if(folders.hasNext()) return folders.next();
  return DriveApp.createFolder(BACKUP_FOLDER_NAME);
}

function dailyBackup(){
  try{
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const srcFile = DriveApp.getFileById(ss.getId());
    const folder = getBackupFolder();
    const tz = ss.getSpreadsheetTimeZone() || "Asia/Riyadh";
    const stamp = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd_HH-mm");
    const backupName = "نسخة احتياطية " + stamp;
    srcFile.makeCopy(backupName, folder);
    cleanOldBackups(folder);
    Logger.log("تم إنشاء نسخة احتياطية: " + backupName);
    return { ok:true, name:backupName };
  }catch(err){
    Logger.log("فشل النسخ الاحتياطي: " + err.toString());
    return { ok:false, error:err.toString() };
  }
}

function cleanOldBackups(folder){
  const files = [];
  const it = folder.getFiles();
  while(it.hasNext()){
    const f = it.next();
    files.push({ file:f, date:f.getDateCreated().getTime() });
  }
  files.sort(function(a,b){ return b.date - a.date; });
  for(let i=BACKUP_KEEP; i<files.length; i++){
    try{ files[i].file.setTrashed(true); }catch(e){}
  }
}

function setupDailyBackup(){
  const triggers = ScriptApp.getProjectTriggers();
  for(let i=0; i<triggers.length; i++){
    if(triggers[i].getHandlerFunction() === "dailyBackup"){
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger("dailyBackup")
    .timeBased()
    .everyDays(1)
    .atHour(2)
    .create();
  const res = dailyBackup();
  Logger.log("تم تفعيل النسخ الاحتياطي اليومي (2 صباحاً). نسخة أولى: " + JSON.stringify(res));
  return res;
}
/* ================================================================
   بوابة تحديات الجهات الحكومية (Government Relations Challenges)
   ================================================================ */
function getChallengesSheet(){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CHALLENGES_SHEET);
  if(!sh){
    sh = ss.insertSheet(CHALLENGES_SHEET);
    sh.appendRow(CHALLENGE_HEADERS);
    sh.getRange(1,1,1,CHALLENGE_HEADERS.length).setFontWeight("bold")
      .setBackground("#1a5e3a").setFontColor("#ffffff");
    sh.setFrozenRows(1);
  }
  return sh;
}

function formatChallengeNow(){
  return Utilities.formatDate(new Date(), "Asia/Riyadh", "yyyy-MM-dd HH:mm");
}
function formatChallengeDateOnly(){
  return Utilities.formatDate(new Date(), "Asia/Riyadh", "yyyy-MM-dd");
}

function generateChallengeRef(sh){
  const yr = Utilities.formatDate(new Date(), "Asia/Riyadh", "yyyy");
  const prefix = "GOV-" + yr + "-";
  const lastRow = sh.getLastRow();
  let maxSeq = 0;
  if(lastRow >= 2){
    const vals = sh.getRange(2, 2, lastRow - 1, 1).getValues();
    for(let i = 0; i < vals.length; i++){
      const v = String(vals[i][0] || "").trim().toUpperCase();
      if(v.indexOf(prefix) === 0){
        const num = parseInt(v.slice(prefix.length), 10);
        if(!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    }
  }
  const next = String(maxSeq + 1).padStart(4, "0");
  return prefix + next;
}

function rowToChallengeObj(row){
  let timeline = [];
  try{ timeline = JSON.parse(row[19] || "[]"); }catch(e){ timeline = []; }
  if(!Array.isArray(timeline)) timeline = [];
  return {
    serial: row[0],
    refNo: String(row[1] || "").trim(),
    name: String(row[2] || "").trim(),
    email: String(row[3] || "").trim(),
    company: String(row[4] || "").trim(),
    department: String(row[5] || "").trim(),
    description: String(row[6] || "").trim(),
    govEntity: String(row[7] || "").trim(),
    supportNeeded: String(row[8] || "").trim(),
    businessImpact: String(row[9] || "").trim(),
    priority: String(row[10] || "متوسط").trim(),
    actionsTaken: String(row[11] || "").trim(),
    stage: String(row[12] || "received").trim(),
    createdAt: row[13] instanceof Date ? Utilities.formatDate(row[13], "Asia/Riyadh", "yyyy-MM-dd HH:mm") : String(row[13] || ""),
    updatedAt: row[14] instanceof Date ? Utilities.formatDate(row[14], "Asia/Riyadh", "yyyy-MM-dd HH:mm") : String(row[14] || ""),
    escalatedDate: row[15] instanceof Date ? Utilities.formatDate(row[15], "Asia/Riyadh", "yyyy-MM-dd") : String(row[15] || ""),
    escalatedEntity: String(row[16] || "").trim(),
    closedDate: row[17] instanceof Date ? Utilities.formatDate(row[17], "Asia/Riyadh", "yyyy-MM-dd") : String(row[17] || ""),
    finalResult: String(row[18] || "").trim(),
    timeline: timeline
  };
}

function addChallenge(p){
  const name          = String(p.name || "").trim();
  const email         = String(p.email || "").trim();
  const company       = String(p.company || "").trim();
  const department    = String(p.department || "").trim();
  const description   = String(p.description || "").trim();
  const govEntity     = String(p.govEntity || "").trim();
  const supportNeeded = String(p.supportNeeded || "").trim();
  const businessImpact= String(p.businessImpact || "").trim();
  const priority      = String(p.priority || "متوسط").trim();
  const actionsTaken  = String(p.actionsTaken || "").trim();

  if(!name || !department || !description || !supportNeeded || !priority){
    return { ok:false, error:"الرجاء استكمال جميع الحقول الإلزامية" };
  }

  const lock = LockService.getScriptLock();
  try{ lock.waitLock(15000); }catch(e){}
  try{
    const sh = getChallengesSheet();
    const refNo = generateChallengeRef(sh);
    const serial = Math.max(1, sh.getLastRow());
    const nowStr = formatChallengeNow();
    const initialStage = "received";
    const timeline = [
      {
        date: nowStr,
        stage: "created",
        stageAr: CHALLENGE_STAGE_AR.created,
        actor: name,
        note: "تم إنشاء الطلب وتسجيل التحدي بنجاح (" + refNo + ")"
      },
      {
        date: nowStr,
        stage: "received",
        stageAr: CHALLENGE_STAGE_AR.received,
        actor: "النظام",
        note: "تم استلام الطلب وإصدار الرقم التسلسلي للمتابعة"
      }
    ];

    sh.appendRow([
      serial, refNo, name, email, company, department,
      description, govEntity, supportNeeded, businessImpact,
      priority, actionsTaken, initialStage, nowStr, nowStr,
      "", "", "", "", JSON.stringify(timeline)
    ]);

    const item = {
      serial: serial, refNo: refNo, name: name, email: email,
      company: company, department: department, description: description,
      govEntity: govEntity, supportNeeded: supportNeeded,
      businessImpact: businessImpact, priority: priority,
      actionsTaken: actionsTaken, stage: initialStage,
      createdAt: nowStr, updatedAt: nowStr,
      escalatedDate: "", escalatedEntity: "",
      closedDate: "", finalResult: "", timeline: timeline
    };

    if(email && email.indexOf("@") > 0){
      try{ notifyChallengeReceipt(item); }catch(mailErr){ Logger.log("Challenge receipt email err: " + mailErr); }
    }

    return { ok:true, refNo:refNo, stage:initialStage, item:item };
  } finally {
    try{ lock.releaseLock(); }catch(e){}
  }
}

function listChallenges(){
  const sh = getChallengesSheet();
  const lastRow = sh.getLastRow();
  if(lastRow < 2) return { ok:true, items:[] };
  const data = sh.getRange(2, 1, lastRow - 1, CHALLENGE_HEADERS.length).getValues();
  const items = [];
  for(let i = data.length - 1; i >= 0; i--){
    if(!String(data[i][1] || "").trim()) continue;
    items.push(rowToChallengeObj(data[i]));
  }
  return { ok:true, items:items };
}

function trackChallenge(p){
  const q = String(p.refNo || "").trim().toUpperCase();
  if(!q) return { ok:false, error:"الرجاء إدخال رقم الطلب" };
  const sh = getChallengesSheet();
  const lastRow = sh.getLastRow();
  if(lastRow < 2) return { ok:false, error:"لم يتم العثور على طلب بهذا الرقم" };
  const data = sh.getRange(2, 1, lastRow - 1, CHALLENGE_HEADERS.length).getValues();
  for(let i = 0; i < data.length; i++){
    if(String(data[i][1] || "").trim().toUpperCase() === q){
      const obj = rowToChallengeObj(data[i]);
      // إخفاء البريد الإلكتروني في المتابعة العامة لحماية الخصوصية
      obj.email = obj.email ? obj.email.replace(/(^.).+(@.+)/, "$1***$2") : "";
      return { ok:true, item:obj };
    }
  }
  return { ok:false, error:"لم يتم العثور على طلب بالرقم: " + q };
}

function updateChallengeStatus(p){
  const refNo = String(p.refNo || "").trim().toUpperCase();
  const newStage = String(p.stage || "").trim();
  const note = String(p.note || "").trim();
  const actor = String(p.reviewer || p.actor || "إدارة العلاقات الحكومية").trim();
  const escalatedEntity = String(p.escalatedEntity || "").trim();
  let escalatedDate = String(p.escalatedDate || "").trim();
  let closedDate = String(p.closedDate || "").trim();
  const finalResult = String(p.finalResult || "").trim();
  const notifyEmail = p.notifyEmail !== false;

  if(!refNo) return { ok:false, error:"رقم الطلب مطلوب" };
  if(!CHALLENGE_STAGE_AR[newStage]) return { ok:false, error:"مرحلة غير صالحة" };

  const sh = getChallengesSheet();
  const lastRow = sh.getLastRow();
  if(lastRow < 2) return { ok:false, error:"لا توجد طلبات مسجلة" };

  const data = sh.getRange(2, 1, lastRow - 1, CHALLENGE_HEADERS.length).getValues();
  let rowIdx = -1;
  let obj = null;
  for(let i = 0; i < data.length; i++){
    if(String(data[i][1] || "").trim().toUpperCase() === refNo){
      rowIdx = i + 2;
      obj = rowToChallengeObj(data[i]);
      break;
    }
  }
  if(rowIdx < 0) return { ok:false, error:"لم يتم العثور على الطلب: " + refNo };

  const nowStr = formatChallengeNow();
  const todayStr = formatChallengeDateOnly();
  if(newStage === "escalated" && !escalatedDate) escalatedDate = obj.escalatedDate || todayStr;
  if(newStage === "closed" && !closedDate) closedDate = obj.closedDate || todayStr;

  const finalEscalatedEntity = escalatedEntity || obj.escalatedEntity || obj.govEntity || "";
  const finalEscalatedDate   = escalatedDate || obj.escalatedDate || "";
  const finalClosedDate      = closedDate || obj.closedDate || "";
  const finalResultVal       = finalResult || obj.finalResult || "";

  const stageAr = CHALLENGE_STAGE_AR[newStage] || newStage;
  const entryNote = note || (newStage === "closed" && finalResultVal ? finalResultVal : ("تم تحديث مرحلة الطلب إلى: " + stageAr));
  const timeline = Array.isArray(obj.timeline) ? obj.timeline : [];
  timeline.push({
    date: nowStr,
    stage: newStage,
    stageAr: stageAr,
    actor: actor,
    note: entryNote
  });

  sh.getRange(rowIdx, 13).setValue(newStage);
  sh.getRange(rowIdx, 15).setValue(nowStr);
  sh.getRange(rowIdx, 16).setValue(finalEscalatedDate);
  sh.getRange(rowIdx, 17).setValue(finalEscalatedEntity);
  sh.getRange(rowIdx, 18).setValue(finalClosedDate);
  sh.getRange(rowIdx, 19).setValue(finalResultVal);
  sh.getRange(rowIdx, 20).setValue(JSON.stringify(timeline));

  obj.stage = newStage;
  obj.updatedAt = nowStr;
  obj.escalatedDate = finalEscalatedDate;
  obj.escalatedEntity = finalEscalatedEntity;
  obj.closedDate = finalClosedDate;
  obj.finalResult = finalResultVal;
  obj.timeline = timeline;

  if(notifyEmail && obj.email && obj.email.indexOf("@") > 0){
    try{ notifyChallengeUpdate(obj, stageAr, entryNote); }catch(mailErr){ Logger.log("Challenge update email err: " + mailErr); }
  }

  return { ok:true, item:obj };
}

function notifyChallengeReceipt(item){
  const subject = "تأكيد استلام طلب تحدٍ حكومي — رقم الطلب: " + item.refNo;
  const plainBody =
    "عزيزي مقدم الطلب،\n\n" +
    "تم استلام طلبكم بنجاح.\n\n" +
    "رقم الطلب: " + item.refNo + "\n" +
    "حالة الطلب: تم الاستلام\n\n" +
    "سيتم إشعاركم بأي تحديث يطرأ على الطلب.\n\n" +
    "مع التحية،\nإدارة العلاقات الحكومية — مجموعة بحرة إلكتريك";

  const htmlBody =
    '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">' +
      '<div style="background:#1a5e3a;color:#fff;padding:18px 24px">' +
        '<h2 style="margin:0;font-size:18px">بوابة تحديات الجهات الحكومية — مجموعة بحرة</h2>' +
      '</div>' +
      '<div style="padding:24px;color:#1e293b;line-height:1.8">' +
        '<p style="margin-top:0">عزيزي مقدم الطلب،</p>' +
        '<p>تم استلام طلبكم بنجاح.</p>' +
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-right:4px solid #1a5e3a;border-radius:8px;padding:14px 18px;margin:16px 0">' +
          '<div><strong>رقم الطلب:</strong> <span style="font-family:monospace;font-size:15px;color:#1a5e3a">' + item.refNo + '</span></div>' +
          '<div><strong>حالة الطلب:</strong> تم الاستلام</div>' +
        '</div>' +
        '<p>سيتم إشعاركم بأي تحديث يطرأ على الطلب.</p>' +
        '<p style="color:#64748b;font-size:12px;margin-bottom:0">إدارة العلاقات الحكومية — مجموعة بحرة إلكتريك</p>' +
      '</div>' +
    '</div>';

  MailApp.sendEmail({ to: item.email, subject: subject, body: plainBody, htmlBody: htmlBody });
}

function notifyChallengeUpdate(item, stageAr, lastUpdateNote){
  const subject = "تحديث حالة طلب تحدٍ حكومي — رقم الطلب: " + item.refNo;
  const plainBody =
    "عزيزي مقدم الطلب،\n\n" +
    "نود إبلاغكم بتحديث حالة طلبكم.\n\n" +
    "رقم الطلب: " + item.refNo + "\n" +
    "الحالة الجديدة: " + stageAr + "\n" +
    "آخر تحديث: " + lastUpdateNote + "\n\n" +
    "مع التحية،\nإدارة العلاقات الحكومية — مجموعة بحرة إلكتريك";

  const htmlBody =
    '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">' +
      '<div style="background:#1a5e3a;color:#fff;padding:18px 24px">' +
        '<h2 style="margin:0;font-size:18px">تحديث حالة الطلب — بوابة تحديات الجهات الحكومية</h2>' +
      '</div>' +
      '<div style="padding:24px;color:#1e293b;line-height:1.8">' +
        '<p style="margin-top:0">عزيزي مقدم الطلب،</p>' +
        '<p>نود إبلاغكم بتحديث حالة طلبكم.</p>' +
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-right:4px solid #1a5e3a;border-radius:8px;padding:14px 18px;margin:16px 0">' +
          '<div><strong>رقم الطلب:</strong> <span style="font-family:monospace;font-size:15px;color:#1a5e3a">' + item.refNo + '</span></div>' +
          '<div><strong>الحالة الجديدة:</strong> ' + stageAr + '</div>' +
          '<div><strong>آخر تحديث:</strong> ' + lastUpdateNote + '</div>' +
        '</div>' +
        '<p style="color:#64748b;font-size:12px;margin-bottom:0">إدارة العلاقات الحكومية — مجموعة بحرة إلكتريك</p>' +
      '</div>' +
    '</div>';

  MailApp.sendEmail({ to: item.email, subject: subject, body: plainBody, htmlBody: htmlBody });
}
