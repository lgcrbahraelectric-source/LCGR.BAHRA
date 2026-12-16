/* ============================================================
   منصة خدمات الصادرات - بحرة
   ============================================================ */

/* ===== إعدادات ربط Google Sheets ===== */
// ضع هنا رابط الـ Web App بعد نشر Apps Script (انظر التعليمات)
const SHEET_API = "https://script.google.com/macros/s/AKfycbwRcuFiQfWhOUssJbvgeKrC2bHRGGU_e2lJu1xx3pHSQXua_GFAlHMKBYipXMulfE2-8g/exec";
// رابط Apps Script المستقل لبوابة تحديات الجهات الحكومية
const CHALLENGES_API = "https://script.google.com/macros/s/AKfycbxSnm1e1Wf4NIUyOuzW_vykp5W4p8UxDAljmrzUGPOWG1Ayw-KfoqxqS182wM5nt8KMFg/exec";
// إعدادات Cloudinary لرفع الملفات
const CLOUDINARY_CLOUD = "k0azlosx";
const CLOUDINARY_PRESET = "bahra_incentives";


// قائمة الشركات الموحّدة
const COMPANIES = ["Bahra Cables","Bahra TBS","Bahra Metals","Bahra BED","Bahra Schreeder","Bahra Green","FAME","Smart Pipes","Electric House","Power Rack","أخرى"];
// قائمة الدول الموحّدة
const COUNTRIES = ["السعودية","الإمارات","الكويت","قطر","البحرين","عمان","مصر","الأردن","العراق","لبنان","المغرب","تونس","الجزائر","السودان","ليبيا","اليمن","سوريا","فلسطين","موريتانيا","الصومال","إثيوبيا","تنزانيا","كينيا","نيجيريا","موزمبيق","ألمانيا","فرنسا","بريطانيا","إيطاليا","إسبانيا","الصين","الهند","تركيا","ماليزيا","إندونيسيا","سنغافورة","اليابان","كوريا الجنوبية","الولايات المتحدة","كندا","البرازيل","المكسيك","أخرى"];


/* ===== إعدادات العملات وتحويلها للريال السعودي (لحساب الحافز والمتبقي) ===== */
const CURRENCY_RATES_TO_SAR = {
  SAR: 1,
  USD: 3.75,
  EUR: 4.05,
  AED: 1.02,
  GBP: 4.75,
  EGP: 0.078
};

/* ===== مهلة رفع المطالبة بعد انتهاء المعرض/الخدمة (بالأيام) ===== */
const CLAIM_DEADLINE_DAYS = 60;
const CLAIM_SOON_WARN_DAYS = 14;
