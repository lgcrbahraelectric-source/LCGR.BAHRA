/****************************************************************
 * بوابة تحديات الجهات الحكومية — مجموعة بحرة إلكتريك
 * سكربت مستقل تماماً (يُوضع في Google Sheet جديد ومستقل)
 * ----------------------------------------------------------------
 * طريقة التفعيل (دقيقة واحدة):
 * 1. افتح Google Sheet جديد (سمّه: تحديات الجهات الحكومية)
 * 2. من القائمة العلوية: Extensions > Apps Script
 * 3. امسح الكود الموجود والصق هذا الكود بالكامل واضغط حفظ (Ctrl+S)
 * 4. اضغط Deploy > New deployment > نوع Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. اضغط Deploy وانسخ رابط Web App (ينتهي بـ /exec)
 ****************************************************************/

const CHALLENGES_SHEET = "التحديات الحكومية";
const CHALLENGE_HEADERS = [
  "م","رقم الطلب","الاسم","البريد الإلكتروني","الشركة","القسم / الإدارة",
  "وصف التحدي","الجهة الحكومية المعنية","الدعم المطلوب","تأثير التحدي على الأعمال",
  "الأولوية","الإجراءات المتخذة","المرحلة","تاريخ الإنشاء","تاريخ آخر تحديث",
  "تاريخ الرفع للجهة","الجهة المرفوع لها","تاريخ الإغلاق","النتيجة النهائية","السجل الزمني"
];
const CHALLENGE_STAGE_AR = {
  created:     "إنشاء الطلب",
  received:    "تم الاستلام",
  in_progress: "العمل على الطلب",
  escalated:   "تم رفع الطلب للجهة المختصة",
  processing:  "معالجة الطلب",
  closed:      "إغلاق الطلب"
};

function doGet(e){
  const action   = (e && e.parameter && e.parameter.action   ? e.parameter.action   : "").toString();
  const callback = (e && e.parameter && e.parameter.callback ? e.parameter.callback : "callback").toString();
  let payload = {};
  try{ payload = JSON.parse((e && e.parameter && e.parameter.payload) || "{}"); }catch(err){}

  let result;
  try{
    if      (action === "addChallenge")          result = addChallenge(payload);
    else if (action === "trackChallenge")        result = trackChallenge(payload);
    else if (action === "listChallenges")        result = listChallenges();
    else if (action === "updateChallengeStatus") result = updateChallengeStatus(payload);
    else result = { ok:true, service:"Bahra Government Relations Challenges API", status:"ready" };
  } catch(err){
    result = { ok:false, error: err.toString() };
  }

  return ContentService
    .createTextOutput(callback + "(" + JSON.stringify(result) + ")")
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function doPost(e){
  let payload = {};
  try{
    if(e && e.parameter && e.parameter.payload){
      payload = JSON.parse(e.parameter.payload);
    } else if(e && e.postData && e.postData.contents){
      payload = JSON.parse(e.postData.contents);
    }
  }catch(err){}
  const action = (payload.action || "").toString();

  let result;
  try{
    if      (action === "addChallenge")          result = addChallenge(payload);
    else if (action === "trackChallenge")        result = trackChallenge(payload);
    else if (action === "listChallenges")        result = listChallenges();
    else if (action === "updateChallengeStatus") result = updateChallengeStatus(payload);
    else result = { ok:false, error:"unknown challenge action: " + action };
  } catch(err){
    result = { ok:false, error: err.toString() };
  }

  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function getChallengesSheet(){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CHALLENGES_SHEET);
  if(!sh){
    sh = ss.insertSheet(CHALLENGES_SHEET);
    sh.appendRow(CHALLENGE_HEADERS);
    sh.getRange(1, 1, 1, CHALLENGE_HEADERS.length)
      .setFontWeight("bold").setBackground("#0F2342").setFontColor("#ffffff");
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
  return prefix + String(maxSeq + 1).padStart(4, "0");
}

function rowToChallengeObj(row){
  let timeline = [];
  try{ timeline = JSON.parse(row[19] || "[]"); }catch(e){ timeline = []; }
  if(!Array.isArray(timeline)) timeline = [];
  return {
    serial:          row[0],
    refNo:           String(row[1] || "").trim(),
    name:            String(row[2] || "").trim(),
    email:           String(row[3] || "").trim(),
    company:         String(row[4] || "").trim(),
    department:      String(row[5] || "").trim(),
    description:     String(row[6] || "").trim(),
    govEntity:       String(row[7] || "").trim(),
    supportNeeded:   String(row[8] || "").trim(),
    businessImpact:  String(row[9] || "").trim(),
    priority:        String(row[10] || "متوسط").trim(),
    actionsTaken:    String(row[11] || "").trim(),
    stage:           String(row[12] || "received").trim(),
    createdAt:       row[13] instanceof Date ? Utilities.formatDate(row[13], "Asia/Riyadh", "yyyy-MM-dd HH:mm") : String(row[13] || ""),
    updatedAt:       row[14] instanceof Date ? Utilities.formatDate(row[14], "Asia/Riyadh", "yyyy-MM-dd HH:mm") : String(row[14] || ""),
    escalatedDate:   row[15] instanceof Date ? Utilities.formatDate(row[15], "Asia/Riyadh", "yyyy-MM-dd") : String(row[15] || ""),
    escalatedEntity: String(row[16] || "").trim(),
    closedDate:      row[17] instanceof Date ? Utilities.formatDate(row[17], "Asia/Riyadh", "yyyy-MM-dd") : String(row[17] || ""),
    finalResult:     String(row[18] || "").trim(),
    timeline:        timeline
  };
}

function addChallenge(p){
  const name           = String(p.name || "").trim();
  const email          = String(p.email || "").trim();
  const company        = String(p.company || "").trim();
  const department     = String(p.department || "").trim();
  const description    = String(p.description || "").trim();
  const govEntity      = String(p.govEntity || "").trim();
  const supportNeeded  = String(p.supportNeeded || "").trim();
  const businessImpact = String(p.businessImpact || "").trim();
  const priority       = String(p.priority || "متوسط").trim();
  const actionsTaken   = String(p.actionsTaken || "").trim();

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
      serial, refNo, name, email, company, department,
      description, govEntity, supportNeeded, businessImpact,
      priority, actionsTaken, stage: initialStage,
      createdAt: nowStr, updatedAt: nowStr,
      escalatedDate: "", escalatedEntity: "",
      closedDate: "", finalResult: "", timeline
    };

    if(email && email.indexOf("@") > 0){
      try{ notifyChallengeReceipt(item); }catch(mailErr){ Logger.log("Receipt mail err: " + mailErr); }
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
      obj.email = obj.email ? obj.email.replace(/(^.).+(@.+)/, "$1***$2") : "";
      return { ok:true, item:obj };
    }
  }
  return { ok:false, error:"لم يتم العثور على طلب بالرقم: " + q };
}

function updateChallengeStatus(p){
  const refNo           = String(p.refNo || "").trim().toUpperCase();
  const newStage        = String(p.stage || "").trim();
  const note            = String(p.note || "").trim();
  const actor           = String(p.reviewer || p.actor || "إدارة العلاقات الحكومية").trim();
  const escalatedEntity = String(p.escalatedEntity || "").trim();
  let escalatedDate     = String(p.escalatedDate || "").trim();
  let closedDate        = String(p.closedDate || "").trim();
  const finalResult     = String(p.finalResult || "").trim();
  const notifyEmail     = p.notifyEmail !== false;

  if(!refNo) return { ok:false, error:"رقم الطلب مطلوب" };
  if(!CHALLENGE_STAGE_AR[newStage]) return { ok:false, error:"مرحلة غير صالحة" };

  const sh = getChallengesSheet();
  const lastRow = sh.getLastRow();
  if(lastRow < 2) return { ok:false, error:"لا توجد طلبات مسجلة" };

  const data = sh.getRange(2, 1, lastRow - 1, CHALLENGE_HEADERS.length).getValues();
  let rowIdx = -1, obj = null;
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
  timeline.push({ date: nowStr, stage: newStage, stageAr, actor, note: entryNote });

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
    try{ notifyChallengeUpdate(obj, stageAr, entryNote); }catch(mailErr){ Logger.log("Update mail err: " + mailErr); }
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
      '<div style="background:#0F2342;color:#fff;padding:18px 24px">' +
        '<h2 style="margin:0;font-size:18px">بوابة تحديات الجهات الحكومية — مجموعة بحرة إلكتريك</h2>' +
      '</div>' +
      '<div style="padding:24px;color:#1e293b;line-height:1.8">' +
        '<p style="margin-top:0">عزيزي مقدم الطلب،</p>' +
        '<p>تم استلام طلبكم بنجاح.</p>' +
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-right:4px solid #0F2342;border-radius:8px;padding:14px 18px;margin:16px 0">' +
          '<div><strong>رقم الطلب:</strong> <span style="font-family:monospace;font-size:15px;color:#0F2342">' + item.refNo + '</span></div>' +
          '<div><strong>حالة الطلب:</strong> تم الاستلام</div>' +
        '</div>' +
        '<p>سيتم إشعاركم بأي تحديث يطرأ على الطلب.</p>' +
        '<p style="color:#64748b;font-size:12px;margin-bottom:0">إدارة العلاقات الحكومية — مجموعة بحرة إلكتريك</p>' +
      '</div>' +
    '</div>';

  MailApp.sendEmail({ to: item.email, subject, body: plainBody, htmlBody });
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
      '<div style="background:#0F2342;color:#fff;padding:18px 24px">' +
        '<h2 style="margin:0;font-size:18px">تحديث حالة الطلب — بوابة تحديات الجهات الحكومية</h2>' +
      '</div>' +
      '<div style="padding:24px;color:#1e293b;line-height:1.8">' +
        '<p style="margin-top:0">عزيزي مقدم الطلب،</p>' +
        '<p>نود إبلاغكم بتحديث حالة طلبكم.</p>' +
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-right:4px solid #0F2342;border-radius:8px;padding:14px 18px;margin:16px 0">' +
          '<div><strong>رقم الطلب:</strong> <span style="font-family:monospace;font-size:15px;color:#0F2342">' + item.refNo + '</span></div>' +
          '<div><strong>الحالة الجديدة:</strong> ' + stageAr + '</div>' +
          '<div><strong>آخر تحديث:</strong> ' + lastUpdateNote + '</div>' +
        '</div>' +
        '<p style="color:#64748b;font-size:12px;margin-bottom:0">إدارة العلاقات الحكومية — مجموعة بحرة إلكتريك</p>' +
      '</div>' +
    '</div>';

  MailApp.sendEmail({ to: item.email, subject, body: plainBody, htmlBody });
}