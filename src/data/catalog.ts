export interface BotCommandItem {
  command: string;
  description: string;
}

export interface CommandCategory {
  id: string;
  title: string;
  summary: string;
  commands: BotCommandItem[];
}

export interface InternalGameItem {
  id: string;
  title: string;
  trigger: string;
  description: string;
  extraCommands?: string[];
  tag: "جماعية" | "تحدي" | "كلمات وصور" | "قرآن وإنلاين";
}

export const COMMAND_CATEGORIES: CommandCategory[] = [
  {
    id: "users",
    title: "المستخدمين والرتب",
    summary: "عرض المعلومات، كشف الأعضاء، ورفع أو تنزيل الرتب داخل المجموعات.",
    commands: [
      { command: "ايدي", description: "عرض آيدي حسابك ومعلوماتك." },
      { command: "رتبتي", description: "عرض رتبتك الحالية داخل المجموعة." },
      { command: "رتبته", description: "عرض رتبة عضو آخر بالرد أو الآيدي." },
      { command: "كشف", description: "عرض معلومات العضو." },
      { command: "كشف المجموعة", description: "عرض معلومات وإحصائيات المجموعة." },
      { command: "رفع مميز / ادمن / ادمن اساسي / نائب المالك / المالك / Dev", description: "رفع رتبة العضو في نظام الرتب." },
      { command: "تنزيل مميز / ادمن / ادمن اساسي / نائب المالك / المالك / Dev", description: "تنزيل رتبة العضو." },
      { command: "مسح الرتب", description: "تصفير الرتب المضافة عبر لوحة التأكيد." },
    ],
  },
  {
    id: "protection",
    title: "الحماية والإدارة",
    summary: "الحظر، الكتم، الكلمات المحظورة، منع التكرار، وقفل أو فتح الأوامر.",
    commands: [
      { command: "حظر / رفع الحظر", description: "حظر أو رفع الحظر عن عضو بالرد أو الآيدي." },
      { command: "كتم / رفع الكتم", description: "كتم أو فك كتم عضو (مع انتهاء تلقائي للمؤقت)." },
      { command: "منع (الأمر) / سماح (الأمر)", description: "منع أو السماح باستخدام أمر محدد." },
      { command: "قفل امر (الأمر) / فتح امر (الأمر)", description: "قفل أو فتح أمر داخل المجموعة." },
      { command: "مسح / مسح 100", description: "حذف الرسائل بالرد أو بالعدد المحدد." },
      { command: "الكلمات المحظورة", description: "إدارة قائمة الكلمات الممنوعة ونظام التحذيرات." },
      { command: "التكرار", description: "ضبط حماية التكرار والعقوبة التلقائية." },
    ],
  },
  {
    id: "replies",
    title: "الردود التلقائية والمميزة",
    summary: "إضافة وتعديل وحذف الردود العامة والمميزة وردود البروفايل والأدمن.",
    commands: [
      { command: "اضف رد / تعديل رد / مسح رد / الردود / مسح الردود", description: "إدارة الردود التلقائية العامة." },
      { command: "اضف رد مميز / تعديل رد مميز / مسح رد مميز / الردود المميزة", description: "إدارة الردود المميزة." },
      { command: "اضف ردي / حذف ردي / حذف رده / ردود الادمن", description: "إدارة الردود الشخصية للأدمن والمشرفين." },
      { command: "تفعيل ردود الادمن / تعطيل ردود الادمن", description: "تشغيل أو إيقاف ردود الأدمن." },
    ],
  },
  {
    id: "economy",
    title: "الاقتصاد والنقاط والنشاط",
    summary: "الرصيد، البنك، التحويلات، النقاط، التوب، وتصفير الإحصائيات.",
    commands: [
      { command: "نقاطي", description: "عرض رصيدك من النقاط." },
      { command: "توب", description: "قائمة المتصدرين بالنقاط والتفاعل." },
      { command: "البنك / فلوسي / تحويل", description: "نظام البنك والاقتصاد والتحويل بين الأعضاء." },
      { command: "تصفير الإحصائيات", description: "تصفير إحصائيات المجموعة عبر أزرار التأكيد." },
    ],
  },
  {
    id: "tools",
    title: "الهمسات، المؤقت، والأوامر المضافة",
    summary: "إرسال همسات خاصة، رسائل مؤقتة، بحث يوتيوب، وأسماء مستعارة للأوامر.",
    commands: [
      { command: "اهمس / همسه / همسة", description: "إرسال همسة خاصة لا يراها إلا المرسل إليه." },
      { command: "تفعيل الهمسات / تعطيل الهمسات", description: "تشغيل أو إيقاف نظام الهمسات." },
      { command: "اضف امر / مسح امر / الاوامر المضافة / مسح الاوامر المضافة", description: "إنشاء اختصارات وأوامر مخصصة." },
      { command: "الرسائل المؤقتة", description: "جدولة رسائل تُرسل وتُحذف تلقائيًا." },
      { command: "بحث صوت يوتيوب", description: "البحث عن صوتيات من يوتيوب وإرسالها." },
      { command: "/send", description: "إرسال رسالة للمجموعات أو القنوات (حسب الصلاحية)." },
    ],
  },
  {
    id: "system",
    title: "المطور، الاشتراك الإجباري، والأزرار",
    summary: "إعدادات المالك والمطور، رسالة الستارت، ألوان الأزرار، وتفاعلات الإيموجي.",
    commands: [
      { command: "الاوامر / اوامر البوت / /help", description: "عرض قائمة الأوامر التفاعلية داخل تيليجرام." },
      { command: "شرح الالعاب / شرح الألعاب", description: "عرض قائمة ألعاب البوت الداخلية." },
      { command: "تعديل ستارت", description: "تخصيص رسالة /start داخل البوت." },
      { command: "تعديل لون", description: "تغيير ألوان أزرار البوت (احمر، ازرق، اخضر، شفاف)." },
      { command: "اوامر المطور / اوامر الادمن", description: "لوحة تحكم المطور وإدارة القروبات." },
      { command: "الاشتراك الإجباري", description: "إدارة قنوات الاشتراك الإجباري قبل استخدام البوت." },
      { command: "اضف لعبة / الالعاب / تفعيل / تعطيل", description: "إدارة وتفعيل أو تعطيل الألعاب." },
      { command: "المساعد الذكي نيوف", description: "دردشة ذكية باللهجة السعودية عبر Gemini." },
      { command: "/ping", description: "فحص سرعة واستجابة البوت." },
    ],
  },
];

export const INTERNAL_GAMES: InternalGameItem[] = [
  {
    id: "penalty",
    title: "⚽ البلنتيات",
    trigger: "بلنتيات",
    description: "لعبة جماعية بالصور والفيديو لتوزيع الفرق وتنفيذ ركلات الترجيح مع حارس ومهاجم وتوقيت لكل تسديدة.",
    extraCommands: ["دخول", ".وزع", ".احمر رقم", ".ازرق رقم", ".ابدا", ".كمل", "انهاء بلنتيات"],
    tag: "جماعية",
  },
  {
    id: "uno",
    title: "🃏 أونو (UNO)",
    trigger: "/uno أو اونو",
    description: "لعبة أونو كاملة مع ملصقات الأوراق، عدة أطوار لعب، ودعم اللعب عبر الإنلاين.",
    extraCommands: ["/join", "/start", "/mode", "/modes", "/helping"],
    tag: "جماعية",
  },
  {
    id: "hide",
    title: "🫣 الغميضة",
    trigger: "غميضة",
    description: "مباراة اختباء وبحث جماعية داخل القروب بالأزرار التفاعلية.",
    extraCommands: ["دخول", ".ابدا", "انهاء غميضة"],
    tag: "جماعية",
  },
  {
    id: "liar",
    title: "🤥 الكذاب",
    trigger: "الكذاب",
    description: "لعبة استنتاج وكشف الكذاب مع مرحلة أسئلة وتصويت وتخمين.",
    extraCommands: ["دخول", ".خروج", ".ابدا", ".التصويت", "انهاء الكذاب"],
    tag: "جماعية",
  },
  {
    id: "word-race",
    title: "🏃 سباق الكلمات",
    trigger: "سباق الكلمات",
    description: "سباق كلمات للفرق (الأحمر، الأزرق، الأخضر، الأصفر) مع صور مولّدة وتوزيع يدوي أو تلقائي.",
    extraCommands: ["دخول", "خروج", ".الطور", ".وزع", ".اضافة احمر/ازرق/اخضر/اصفر", ".ابدا", ".كمل"],
    tag: "جماعية",
  },
  {
    id: "image-quiz",
    title: "🖼️ توقع الصورة",
    trigger: "توقع الصورة",
    description: "جولات تخمين صور مع إعدادات مخصصة وإضافة لاعبين ونظام نقاط.",
    extraCommands: ["دخول", "خروج", ".اضافة", ".اعدادات", ".ابدا", ".كمل", ".انهاء"],
    tag: "كلمات وصور",
  },
  {
    id: "letter-cells",
    title: "🔤 خلية الحروف",
    trigger: "خلية الحروف",
    description: "لوحة خلايا حروف تنافسية مع إمكانية إضافة وحذف أسئلة مخصصة.",
    extraCommands: ["اضف خلية الحروف", "حذف خلية الحروف", ".ابدا", ".انهاء"],
    tag: "كلمات وصور",
  },
  {
    id: "keyboard",
    title: "⌨️ الكيبورد",
    trigger: "كيبورد",
    description: "سباق كتابة الكلمة المطابقة للصورة — يتضمن 379 كلمة وصورة مجهزة بالكامل.",
    extraCommands: ["دخول", "خروج", ".ابدا", ".انهاء"],
    tag: "كلمات وصور",
  },
  {
    id: "nodots",
    title: "🫧 بدون نقاط",
    trigger: "بدون نقاط / بدون نقطة",
    description: "تحدي سريع لكتابة كلمات عربية خالية من النقاط مع عرض صور مولّدة.",
    tag: "كلمات وصور",
  },
  {
    id: "zallah",
    title: "🎯 زلة",
    trigger: "زله أو زله (عدد)",
    description: "لعبة كلمات جماعية ممتعة مع بنك ألغاز مضغوط مدمج داخل البوت.",
    tag: "كلمات وصور",
  },
  {
    id: "quran",
    title: "📖 تفسير القرآن",
    trigger: "تفسير",
    description: "اختبار معاني كلمات القرآن الكريم (457 كلمة) داخل المجموعة أو عبر الإنلاين في أي محادثة.",
    tag: "قرآن وإنلاين",
  },
  {
    id: "rps",
    title: "✊ حجرة ورقة مقص",
    trigger: "حجرة",
    description: "تحدي مباشر بين عضوين بالأزرار الفورية واختيار عدد الجولات (BO) والنقاط.",
    tag: "تحدي",
  },
  {
    id: "xo",
    title: "❌⭕ إكس أو (XO)",
    trigger: "xo أو اكس او",
    description: "تحدي XO فوري داخل المجموعة مع ربط النقاط باللاعبين.",
    tag: "تحدي",
  },
  {
    id: "demon",
    title: "😈 شيطان نواف",
    trigger: "شيطان نواف",
    description: "لعبة تخمين تفاعلية تدعم التشغيل المباشر أو عبر /start demon_nawaf.",
    tag: "تحدي",
  },
  {
    id: "flags",
    title: "🏳️ تحدي الأعلام",
    trigger: ".اعلام",
    description: "بطاقات صور أعلام الدول — أسرع إجابة صحيحة تحصل على 30 نقطة.",
    tag: "كلمات وصور",
  },
  {
    id: "plural",
    title: "📚 تحدي الجمع",
    trigger: ".جمع",
    description: "بطاقات صور لجمع الكلمات العربية مع احتساب نقاط تلقائي.",
    tag: "كلمات وصور",
  },
  {
    id: "singular",
    title: "🪶 تحدي المفرد",
    trigger: ".مفرد",
    description: "بطاقات صور لمفرد الكلمات العربية مع زر عرض اسم الفائز.",
    tag: "كلمات وصور",
  },
  {
    id: "opposite",
    title: "⚖️ تحدي الضد",
    trigger: ".ضد",
    description: "بطاقات صور لضد الكلمات العربية داخل القروبات.",
    tag: "كلمات وصور",
  },
  {
    id: "scramble",
    title: "🔀 ترتيب الحروف",
    trigger: "ترتيب الحروف",
    description: "بطاقة حروف مبعثرة — رتبها بأسرع وقت للفوز بالنقاط.",
    tag: "كلمات وصور",
  },
];

export const ENV_LABELS: Record<string, { label: string; required: boolean; hint: string }> = {
  BOT_TOKEN: { label: "BOT_TOKEN", required: true, hint: "توكن بوت تيليجرام من BotFather لتشغيل البوت." },
  DATABASE_URL: { label: "DATABASE_URL", required: true, hint: "رابط قاعدة بيانات PostgreSQL لحفظ الرتب والنقاط والإعدادات." },
  GEMINI_API_KEY: { label: "GEMINI_API_KEY", required: false, hint: "اختياري — لتشغيل المساعد الذكي نيوف." },
  YOUTUBE_API_KEY: { label: "YOUTUBE_API_KEY", required: false, hint: "اختياري — للبحث الصوتي من يوتيوب." },
  OWNER_ID: { label: "OWNER_ID", required: false, hint: "اختياري — آيدي مالك البوت الأساسي." },
  API_ID: { label: "API_ID", required: false, hint: "اختياري — لحساب الميوزك وساعة الحساب." },
  API_HASH: { label: "API_HASH", required: false, hint: "اختياري — لحساب الميوزك وساعة الحساب." },
  SESSION_STRING: { label: "SESSION_STRING", required: false, hint: "اختياري — جلسة الحساب الشخصي." },
};
