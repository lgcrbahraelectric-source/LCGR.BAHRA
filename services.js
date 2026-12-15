const SERVICES = [
  {
    id:"buyer_visit", name:"تقديم الدعم خلال زيارة المشتري المحتمل",
    desc:"تعويض المستفيد في تأمين الفرص التجارية الجديدة من خلال تغطية جزء من الرسوم ذات الصلة بالتعامل مع المشترين الدوليين.",
    icon:"🤝", code:"BVR",
    fields:[
      // مطابق لنموذج بوابة الصادرات (بدون: مستخرج السجل التجاري، هوية مقدم الطلب، التفويض)
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"target_country",l:"دولة المشتري",t:"select",req:true,opts:COUNTRIES},
      {k:"visit_type",l:"نوع الزيارة",t:"select",req:true,opts:["زيارة المستفيد للمشتري في بلده","زيارة المشتري للمستفيد في المملكة"]},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"expected_revenue",l:"الإيرادات الإضافية المتوقعة نتيجة الحصول على الحافز",t:"number",req:true},
      {k:"revenue_currency",l:"العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"beneficiary_1",l:"اسم المستفيد الأول",t:"text",req:true},
      {k:"beneficiary_2",l:"اسم المستفيد الثاني",t:"text",req:true},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"desc",l:"الهدف من الزيارة",t:"textarea",req:true,max:4000},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","تذاكر السفر (التذاكر الدولية فقط من الدرجة الاقتصادية ذهابًا وإيابًا).","المخصص اليومي.","الإقامة في الفنادق بحد أقصى 5 ليالي.","المواصلات العامة.","الرسوم ذات الصلة بالتأشيرات."]},
      {k:"doc_price",l:"مستندات عروض الأسعار",t:"file",req:true},
      {k:"doc_detailed_offer",l:"العرض المفصل",t:"file",req:true},
      {k:"doc_invitation",l:"خطاب الدعوة الرسمية بين الجهتين",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"consulting", name:"تقديم الخدمات الاستشارية",
    desc:"تعويض المستفيد في تجنب الرسوم ذات الصلة بفهم المتطلبات أو حجم الطلب في الأسواق الجديدة وإعداد استراتيجيات الدخول إلى السوق/النمو.",
    icon:"💼", code:"CNS",
    fields:[
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"service_name",l:"اسم مزود الخدمة",t:"text",req:true},
      {k:"target_country",l:"دولة السوق المستهدف",t:"select",req:true,opts:COUNTRIES},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"نوع العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"expected_revenue",l:"الإيرادات الإضافية المتوقعة نتيجة الحصول على الحافز (ر.س)",t:"number",req:true},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","استراتيجيات دخول الأسواق الأجنبية","استطلاعات مرئيات المستهلكين","إعداد خطة الأعمال الدولية","دراسات تشخيصية لسلاسل التوريد","استراتيجية سلسلة التوريد"]},
      {k:"desc",l:"وصف الاستشارة",t:"textarea",req:false},
      {k:"doc_price",l:"مستندات عروض الأسعار",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"exhibition", name:"المشاركة الفردية في المعارض الدولية",
    desc:"تعويض المستفيد في تحديد الفرص التجارية الجديدة من خلال حضور المعارض الدولية والتجارية التي يختارها.",
    icon:"🌍", code:"TRAD",
    fields:[
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"exhibition_name",l:"اسم المعرض",t:"text",req:true},
      {k:"target_country",l:"دولة السوق المستهدف",t:"select",req:true,opts:COUNTRIES},
      {k:"city",l:"المدينة",t:"text",req:true},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"نوع العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"expected_revenue",l:"الإيرادات الإضافية المتوقعة نتيجة الحصول على الحافز (ر.س)",t:"number",req:true},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","رسوم التسجيل في المعارض الدولية","استئجار مساحة الجناح للشركة والخدمات التي تقدمها","إرسال عينات من إنتاج المعرض إلى المعرض","تصميم الجناح وبنائه"]},
      {k:"desc",l:"وصف المعرض",t:"textarea",req:false},
      {k:"doc_booth",l:"مرفق بناء الجناح",t:"file",req:true},
      {k:"doc_price",l:"مرفق عرض السعر",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"legal", name:"تقديم الدعم القانوني",
    desc:"تعويض المستفيد في فهم المتطلبات القانونية ذات الصلة بالصادرات وبالأسواق الجديدة ومعالجتها.",
    icon:"⚖️", code:"LGL",
    fields:[
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"office_name",l:"اسم مكتب المحاماة",t:"text",req:true},
      {k:"target_country",l:"دولة السوق المستهدف",t:"select",req:true,opts:COUNTRIES},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"نوع العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"expected_revenue",l:"الإيرادات الإضافية المتوقعة نتيجة الحصول على الحافز (ر.س)",t:"number",req:true},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","مراجعة عقود","تسجيل علامة تجارية","استشارة قانونية","معالجة نزاع"]},
      {k:"desc",l:"وصف الحالة",t:"textarea",req:false},
      {k:"doc_price",l:"مستندات عروض الأسعار",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"ecommerce", name:"الإدراج في منصات التجارة الإلكترونية",
    desc:"تعويض المستفيد في تسجيل منتجاته أو خدماته وتسويقها على منصات التجارة الإلكترونية.",
    icon:"🛒", code:"ECO",
    fields:[
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"platform_name",l:"اسم المنصة",t:"select",req:true,opts:["Amazon","Alibaba","Made-in-China","Tradekey","Global Sources","أخرى"]},
      {k:"target_country",l:"دولة السوق المستهدف",t:"select",req:true,opts:COUNTRIES},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"نوع العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"expected_revenue",l:"الإيرادات الإضافية المتوقعة نتيجة الحصول على الحافز (ر.س)",t:"number",req:true},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","تسجيل المنتجات","التسويق الرقمي","إدارة الحساب"]},
      {k:"desc",l:"الوصف",t:"textarea",req:false},
      {k:"doc_price",l:"مستندات عروض الأسعار",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"product_reg", name:"تسجيل المنتجات وإصدار شهادات الإنتاج",
    desc:"تعويض المستفيد في تسجيل منتجاته في الأسواق الدولية لتمكينه من الدخول إلى السوق وتحقيق المبيعات فيه.",
    icon:"📜", code:"PCER",
    fields:[
      // مطابق لنموذج بوابة الصادرات (بدون: مستخرج السجل التجاري، هوية مقدم الطلب، التفويض)
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"request_type",l:"نوع الطلب",t:"select",req:true,opts:["تسجيل منتج","إصدار شهادة منتج","تسجيل منتج وإصدار شهادة"]},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"expected_revenue",l:"الإيرادات الإضافية المتوقعة نتيجة الحصول على الحافز",t:"number",req:true},
      {k:"revenue_currency",l:"العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"target_country",l:"دولة السوق المستهدف",t:"select",req:true,opts:COUNTRIES},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","رسوم تسجيل المنتج لدى الجهات الحكومية دولياً للسماح بالتجارة.","رسوم تسجيل المنتج لدى متاجر البيع بالتجزئة دولياً للسماح ببيع المنتجات.","رسوم فحص المنتج وتقييمه.","رسوم إصدار الشهادات أو الاعتماد."]},
      {k:"doc_price",l:"مستندات عروض الأسعار",t:"file",req:true},
      {k:"doc_regulatory",l:"إثبات المتطلبات التنظيمية",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"lang_support", name:"تقديم الدعم اللغوي",
    desc:"تعويض المستفيد في تجاوز الحواجز اللغوية ذات الصلة بالفرص الخارجية الجديدة.",
    icon:"🗣️", code:"LNG",
    fields:[
      // مطابق لنموذج بوابة الصادرات (بدون: مستخرج السجل التجاري، هوية مقدم الطلب، التفويض)
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"target_country",l:"دولة السوق المستهدف",t:"select",req:true,opts:COUNTRIES},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","ترجمة الوثائق التي يتم شراؤها أو تحضيرها للمنافسات الخارجية (بما في ذلك وثيقة كراسة الشروط والمواصفات، ووثيقة العرض النهائي).","تعيين مترجم شخصي لتقديم الدعم في المفاوضات التجارية."]},
      {k:"desc",l:"الوصف",t:"textarea",req:true,max:4000},
      {k:"doc_price",l:"مستندات عروض الأسعار",t:"file",req:true},
      {k:"doc_tender",l:"نسخة من المنافسة القائمة",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"customization", name:"دعم تخصيص المنتجات والخدمات",
    desc:"تعويض المستفيد في تجنب الرسوم ذات الصلة بتخصيص منتجاته وخدماته للمواءمة مع متطلبات السوق الأجنبية أو احتياجاتها.",
    icon:"🛠️", code:"CUS",
    fields:[
      // مطابق لنموذج بوابة الصادرات (بدون: مستخرج السجل التجاري، هوية مقدم الطلب، التفويض)
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"service_type",l:"نوع الخدمة",t:"select",req:true,opts:["تعديل تصميم","تعديل مواصفات","تغليف","متطلبات تنظيمية","أخرى"]},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"expected_revenue",l:"الإيرادات الإضافية المتوقعة نتيجة الحصول على الحافز",t:"number",req:true},
      {k:"revenue_currency",l:"العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"target_country",l:"دولة السوق المستهدف",t:"select",req:true,opts:COUNTRIES},
      {k:"new_market",l:"هل يتم استهداف سوق جديد؟",t:"select",req:true,opts:["نعم","لا"]},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","التعاقد مع المصممين والمترجمين لتصميم الحُزم أو الملصقات للمنتجات الجديدة.","شراء المعدات ذات الصلة بالتغليف والتي لا تغير من خطوط الإنتاج الحالية (على سبيل المثال: القوالب الجديدة بدلًا من الآلات الجديدة).","إعادة تصدير السلع.","تطوير البرنامج المطلوب (مثل: شراء الرخص اللازمة، والأجهزة والمعدات اللازمة للقيام بالخدمة وإتمامها خارجياً مثل السيرفرات ونحوه).","ترجمة الخدمات لتتناسب مع المتطلبات اللغوية الخاصة بالسوق الأجنبية (مثل: دبلجة الأفلام أو ترجمة محتوى المنصة الإلكترونية)."]},
      {k:"desc",l:"وصف الخدمة",t:"textarea",req:true,max:4000},
      {k:"doc_price",l:"مستندات عروض الأسعار",t:"file",req:true},
      {k:"doc_need",l:"ملف إثبات الحاجة",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"training", name:"توفير التدريب المتخصص",
    desc:"تقديم الدعم للمستفيدين في صقل مهارات موظفيهم في بعض مجالات التصدير من خلال الدورات التدريبية والشهادات.",
    icon:"🎓", code:"TRN",
    fields:[
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"training_name",l:"اسم البرنامج التدريبي",t:"text",req:true},
      {k:"target_country",l:"دولة السوق المستهدف",t:"select",req:true,opts:COUNTRIES},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"نوع العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"expected_revenue",l:"الإيرادات الإضافية المتوقعة نتيجة الحصول على الحافز (ر.س)",t:"number",req:true},
      {k:"trainees",l:"عدد المتدربين",t:"number",req:true},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","دورات تدريبية","شهادات احترافية","ورش عمل"]},
      {k:"desc",l:"وصف البرنامج",t:"textarea",req:false},
      {k:"doc_price",l:"مستندات عروض الأسعار",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"marketing", name:"التسويق والإعلان",
    desc:"تعويض المستفيد في تسويق منتجاته أو خدماته دولياً.",
    icon:"📣", code:"MADV",
    fields:[
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"target_country",l:"دولة السوق المستهدف",t:"select",req:true,opts:COUNTRIES},
      {k:"price_offer",l:"مبلغ عرض السعر",t:"number",req:true},
      {k:"currency",l:"نوع العملة",t:"select",req:true,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"expected_revenue",l:"الإيرادات الإضافية المتوقعة نتيجة الحصول على الحافز (ر.س)",t:"number",req:true},
      {k:"start_date",l:"تاريخ بداية الاستفادة من الخدمة",t:"date",req:true},
      {k:"end_date",l:"تاريخ الانتهاء من الخدمة",t:"date",req:true},
      {k:"activities",l:"الأنشطة المشمولة",t:"checkboxes",req:true,opts:["الكل","إعلان رقمي","وسائل التواصل","مواد تسويقية","معرض ترويجي"]},
      {k:"desc",l:"الوصف",t:"textarea",req:false},
      {k:"doc_price",l:"مستندات عروض الأسعار",t:"file",req:true},
      {k:"doc_extra",l:"مرفقات إضافية",t:"file",req:false}
    ]
  },
  {
    id:"exceptional", name:"الدعم الاستثنائي",
    desc:"دعم استثنائي يُقدّم من الإدارة لحالات خاصة خارج نطاق الخدمات الاعتيادية.",
    icon:"⭐", code:"EXCP", adminOnly:true,
    fields:[
      {k:"support_type",l:"نوع الدعم",t:"text",req:true},
      {k:"service_type",l:"نوع الخدمة",t:"text",req:false},
      {k:"supporting_entity",l:"الجهة الداعمة",t:"select",req:true,opts:["صندوق تنمية الموارد البشرية","هيئة تنمية الصادرات","المؤسسة العامة للتأمينات الاجتماعية (GOSI)","هيئة المدن الصناعية ومناطق التقنية (MODON)","الهيئة العامة للمنشآت الصغيرة والمتوسطة (منشآت)","وزارة الصناعة والثروة المعدنية","أخرى"]},
      {k:"support_date",l:"تاريخ صرف الدعم",t:"date",req:true},
      {k:"company",l:"الشركة",t:"select",req:true,opts:COMPANIES},
      {k:"price_offer",l:"عرض السعر",t:"number",req:false},
      {k:"currency",l:"نوع العملة",t:"select",req:false,opts:["ريال سعودي (SAR)","دولار أمريكي (USD)","يورو (EUR)","درهم إماراتي (AED)","جنيه مصري (EGP)","جنيه إسترليني (GBP)","أخرى"]},
      {k:"claim_amount",l:"مبلغ المطالبة (ر.س)",t:"number",req:false},
      {k:"disbursed_amount",l:"مبلغ الصرف (ر.س)",t:"number",req:false},
      {k:"doc_receipt",l:"ملف الفاتورة / التحويل / الإيصال",t:"file",req:false}
    ]
  }
];



/* ============================================================
   💰 جدول الحوافز المالية: نسبة التعويض + الحد الأقصى السنوي + سقف المعرض
   ============================================================ */
const INCENTIVES = {
  legal:         { pct:50, cap:100000  },
  product_reg:   { pct:50, cap:500000  },
  buyer_visit:   { pct:50, cap:100000  },
  lang_support:  { pct:50, cap:75000   },
  consulting:    { pct:55, cap:500000  },
  training:      { pct:55, cap:50000   },
  customization: { pct:55, cap:400000  },
  exhibition:    { pct:65, cap:1000000, perEventCap:400000 },
  ecommerce:     { pct:70, cap:55000   },
  marketing:     { pct:75, cap:600000  }
};

function incentiveOf(svcId){ return INCENTIVES[svcId]||null; }

function svcKeyOf(r){
  const id=(r&&r.serviceId||"").toString().trim();
  const n=(r&&r.serviceName||"").toString();
  if(id==="exceptional"||/الدعم الاستثنائي/.test(n)) return null;
  if(/قانون/.test(n))                          return "legal";
  if(/تسجيل|شهاد|إصدار شهادات/.test(n))         return "product_reg";
  if(/زيارة|مشتري/.test(n))                     return "buyer_visit";
  if(/لغ|ترجم/.test(n))                         return "lang_support";
  if(/استشار/.test(n))                          return "consulting";
  if(/تدريب/.test(n))                           return "training";
  if(/تخصيص|تكييف/.test(n))                     return "customization";
  if(/معرض|معارض/.test(n))                      return "exhibition";
  if(/إلكترون|الكترون|متجر/.test(n))            return "ecommerce";
  if(/تسويق|إعلان|اعلان|ترويج/.test(n))          return "marketing";
  if(id && INCENTIVES[id]) return id;
  return null;
}

function incentiveFor(r){ const k=svcKeyOf(r); return k?INCENTIVES[k]:null; }
function isExportService(r){ return svcKeyOf(r)!==null; }

/* تحويل المبلغ إلى الريال السعودي حسب العملة المختارة */
function currencyCodeOf(curStr){
  const c=String(curStr||"SAR");
  const m=c.match(/\(([A-Z]{3})\)/);
  if(m) return m[1];
  if(/دولار|USD/i.test(c)) return "USD";
  if(/يورو|EUR/i.test(c)) return "EUR";
  if(/درهم|AED/i.test(c)) return "AED";
  if(/إسترليني|استرليني|GBP/i.test(c)) return "GBP";
  if(/مصري|EGP/i.test(c)) return "EGP";
  return "SAR";
}
function toSAR(amount, curStr){
  const num=parseFloat(amount)||0;
  const code=currencyCodeOf(curStr);
  const rate=CURRENCY_RATES_TO_SAR[code]||1;
  return { sar: num*rate, code: code, rate: rate, converted: code!=="SAR" };
}

/* حساب السنة المرجعية للطلب (من تاريخ البداية أو تاريخ الإنشاء) */
function reqYearOf(r){
  const d=(r&&r.fields&&r.fields.start_date)||(r&&r.date)||"";
  const m=String(d).match(/(\d{4})/);
  return m ? parseInt(m[1],10) : new Date().getFullYear();
}

/* حساب المستهلك من الحد السنوي للشركة في خدمة محددة خلال سنة محددة
   يشمل الطلبات المعتمدة/المصروفة والتي تحت الدراسة لمنع حجز الحد مرتين */
function calcCompanyUsedIncentive(company, svcId, year, excludeReqId){
  if(!company || !svcId) return { used:0, count:0 };
  const inc=incentiveOf(svcId);
  if(!inc) return { used:0, count:0 };
  const yr=year||new Date().getFullYear();
  let used=0, count=0;
  (STATE.requests||[]).forEach(r=>{
    if(excludeReqId && String(r.id)===String(excludeReqId)) return;
    if(isClosed(r)) return;
    if(String(r.company||"").trim()!==String(company).trim()) return;
    if(svcKeyOf(r)!==svcId) return;
    if(reqYearOf(r)!==yr) return;
    count++;
    const paid=parseFloat(r.disbursed)||0;
    if(r.status==="disbursed" && paid>0){
      used += paid;
    } else {
      const conv=toSAR(r.priceOffer||r.amount||0, r.currency||(r.fields&&r.fields.currency));
      const raw=conv.sar * inc.pct / 100;
      const capLimit=inc.perEventCap ? Math.min(inc.cap, inc.perEventCap) : inc.cap;
      used += Math.min(raw, capLimit);
    }
  });
  return { used: Math.round(used), count: count };
}

/* المبلغ المتوقع = عرض السعر (محولاً للريال) × النسبة، بحد أقصى سقف المعرض والحد المتبقي للشركة */
function calcIncentive(svcId, price, opts){
  const inc=incentiveOf(svcId); const p=parseFloat(price)||0;
  if(!inc||p<=0) return null;
  const o=opts||{};
  const conv=toSAR(p, o.currency||"SAR");
  const raw=conv.sar*inc.pct/100;
  const eventCap=inc.perEventCap||inc.cap;
  let eligible=Math.min(raw, eventCap);
  const hitEventCap=inc.perEventCap ? (raw>inc.perEventCap) : false;
  let remaining=null, hitCompanyCap=false;
  if(o.company){
    const usage=calcCompanyUsedIncentive(o.company, svcId, o.year, o.excludeReqId);
    remaining=Math.max(0, inc.cap - usage.used);
    if(eligible>remaining){
      eligible=remaining;
      hitCompanyCap=true;
    }
  } else {
    eligible=Math.min(eligible, inc.cap);
  }
  return {
    pct:inc.pct, cap:inc.cap, perEventCap:inc.perEventCap||null,
    raw:raw, amount:eligible,
    capped:(raw>inc.cap)||hitEventCap||hitCompanyCap,
    hitEventCap:hitEventCap, hitCompanyCap:hitCompanyCap,
    remaining:remaining, conv:conv
  };
}

function calcIncentiveFor(r, price){
  const inc=incentiveFor(r); const p=parseFloat(price)||0;
  if(!inc||p<=0) return null;
  const conv=toSAR(p, r.currency||(r.fields&&r.fields.currency)||"SAR");
  const raw=conv.sar*inc.pct/100;
  const limit=inc.perEventCap ? Math.min(inc.cap, inc.perEventCap) : inc.cap;
  return { pct:inc.pct, cap:inc.cap, perEventCap:inc.perEventCap||null, raw:raw, amount:Math.min(raw,limit), capped:raw>limit, conv:conv };
}

/* حساب حالة مهلة رفع المطالبة بعد انتهاء الخدمة/المعرض */
function getClaimDeadlineInfo(r){
  if(!r || r.status==="disbursed" || isClosed(r)) return null;
  const endStr=(r.fields&&r.fields.end_date)||"";
  if(!endStr) return null;
  const endDt=new Date(endStr);
  if(isNaN(endDt.getTime())) return null;
  const today=new Date(); today.setHours(0,0,0,0);
  if(today <= endDt) return null; // لم ينتهِ المعرض/الخدمة بعد
  const deadline=new Date(endDt.getTime() + CLAIM_DEADLINE_DAYS*86400000);
  const diffDays=Math.ceil((deadline - today)/86400000);
  if(diffDays < 0){
    return { status:"overdue", days:Math.abs(diffDays), deadline:deadline, label:`متأخر ${Math.abs(diffDays)} يوم عن موعد المطالبة` };
  }
  if(diffDays <= CLAIM_SOON_WARN_DAYS){
    return { status:"soon", days:diffDays, deadline:deadline, label:`متبقي ${diffDays} يوم لرفع المطالبة` };
  }
  return null;
}
