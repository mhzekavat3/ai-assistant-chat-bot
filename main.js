const { Plugin, PluginSettingTab, Setting, Notice, MarkdownView, Modal, ItemView, MarkdownRenderer, requestUrl, openExternal, addIcon } = require('obsidian');

const PLUGIN_VERSION = '8.5.0';
const PLUGIN_BRAND_NAME = 'AI Assistant & Chat Bot';
const PLUGIN_AUTHOR = 'MH.Zekavat';
const PLUGIN_EMAIL = 'mohammadhoseinzekavat@gmail.com';
const AI_LEFT_PANE_VIEW_TYPE = 'ai-assistant-left-pane-view';
const MAX_STUDY_HISTORY = 15;

function openUrlInDefaultBrowser(url) {
	const target = String(url || '').trim();
	if (!/^https?:\/\//i.test(target)) throw new Error('Invalid external URL');
	try {
		const electron = require('electron');
		if (electron && electron.shell && typeof electron.shell.openExternal === 'function') {
			return electron.shell.openExternal(target);
		}
	} catch (e) { /* Fall back to Obsidian on mobile or when Electron is unavailable. */ }
	return openExternal(target);
}

/* ================= قیود علمی پیش‌فرض و بانک ۳۳۱ پرامپت پیشنهادی گفتگوی پنل چپ (v8.1.0) ================= */
const CHAT_ACADEMIC_CONSTRAINTS = [
	{ id: 'no_omit', fa: 'بدون حذف هیچ نکته مهم', en: 'Do Not Omit Important Details', ar: 'دون حذف أي نقطة مهمة' },
	{ id: 'no_unsupported', fa: 'بدون افزودن اطلاعات بی‌مبنا', en: 'Do Not Introduce Unsupported Claims', ar: 'دون إضافة معلومات بلا سند' },
	{ id: 'precise_cite', fa: 'با استناد دقیق به متن اصلی', en: 'Cite the Original Text Precisely', ar: 'مع الاستناد الدقيق إلى النص الأصلي' },
	{ id: 'separate_views', fa: 'تفکیک نظر نویسنده از تحلیل خودت', en: "Separate Author's Views from Your Analysis", ar: 'فصل رأي المؤلف عن تحليلك الشخصي' },
	{
		id: 'humanize_text',
		faShort: 'طبیعی‌سازی و انسانی‌سازی متن (روان، طبیعی و شبیه نوشته انسان)',
		enShort: 'Humanize Text (natural, fluent, human-like writing)',
		arShort: 'تطبيع النص وأنسنته (سلس وطبيعي وشبيه بالكتابة البشرية)',
		fa: 'طبیعی‌سازی و انسانی‌سازی متن (روان، طبیعی و شبیه نوشته انسان: ۱. حذف ساختارهای کلیشه‌ای و تکراری هوش مصنوعی؛ ۲. طبیعی‌سازی جمله‌بندی و ساختار پاراگراف‌ها؛ ۳. ایجاد تنوع در طول و ریتم جملات؛ ۴. اصلاح لحن برای نزدیک‌شدن به سبک نوشتاری انسان؛ ۵. کاهش عبارت‌های مصنوعی و بیش‌ازحد رسمی؛ ۶. حفظ معنا، استدلال‌ها و محتوای علمی متن اصلی)',
		en: 'Humanize Text (Natural, fluent, human-like writing: 1. Remove clichéd and repetitive AI structures; 2. Naturalize sentence phrasing and paragraph structure; 3. Vary sentence length and rhythm; 4. Refine tone to resemble natural human writing; 5. Reduce artificial and overly formal expressions; 6. Preserve meaning, arguments, and scholarly content of the original text)',
		ar: 'تطبيع النص وأنسنته (سلس وطبيعي وشبيه بالكتابة البشرية: ١. إزالة التراكيب النمطية والمتكررة للذكاء الاصطناعي؛ ٢. جعل صياغة الجمل وبنية الفقرات طبيعية؛ ٣. تنويع طول الجمل وإيقاعها؛ ٤. تعديل النبرة لتقترب من الأسلوب البشري؛ ٥. تقليل العبارات المصطنعة والرسمية المفرطة؛ ٦. الحفاظ على المعنى والحجج والمحتوى العلمي للنص الأصلي)'
	}
];

const CHAT_RESEARCH_SECTIONS = [
	{ fa: 'بخش ۱ ـ شناخت کلی و ارزیابی متن (۱–۲۰)', en: 'Part 1 — Overview & Text Assessment (1–20)', ar: 'القسم ١ — النظرة العامة وتقييم النص (١–٢٠)' },
	{ fa: 'بخش ۲ ـ خلاصه‌سازی و استخراج محتوا (۲۱–۴۰)', en: 'Part 2 — Summarization & Content Extraction (21–40)', ar: 'القسم ٢ — التلخيص واستخراج المحتوى (٢١–٤٠)' },
	{ fa: 'بخش ۳ ـ فهم عمیق و آموزش (۴۱–۶۰)', en: 'Part 3 — Deep Comprehension & Teaching (41–60)', ar: 'القسم ٣ — الفهم العميق والتعليم (٤١–٦٠)' },
	{ fa: 'بخش ۴ ـ استخراج مفاهیم، اصطلاحات و نظریه‌ها (۶۱–۸۰)', en: 'Part 4 — Concepts, Terminology & Theories (61–80)', ar: 'القسم ٤ — المفاهيم والمصطلحات والنظريات (٦١–٨٠)' },
	{ fa: 'بخش ۵ ـ تحلیل استدلال و منطق (۸۱–۱۰۰)', en: 'Part 5 — Argument & Logic Analysis (81–100)', ar: 'القسم ٥ — تحليل الاستدلال والمنطق (٨١–١٠٠)' },
	{ fa: 'بخش ۶ ـ نقد علمی و ارزیابی پژوهشی (۱۰۱–۱۲۰)', en: 'Part 6 — Critical & Research Evaluation (101–120)', ar: 'القسم ٦ — النقد العلمي والتقييم البحثي (١٠١–١٢٠)' },
	{ fa: 'بخش ۷ ـ تطبیق، مقایسه و سنتز (۱۲۱–۱۴۰)', en: 'Part 7 — Comparison & Synthesis (121–140)', ar: 'القسم ٧ — المقارنة والتوليف (١٢١–١٤٠)' },
	{ fa: 'بخش ۸ ـ استخراج کاربردها و تبدیل دانش به عمل (۱۴۱–۱۶۰)', en: 'Part 8 — Practical Applications & Action (141–160)', ar: 'القسم ٨ — التطبيقات العملية والعمل (١٤١–١٦٠)' },
	{ fa: 'بخش ۹ ـ یادگیری، حافظه و مرور (۱۶۱–۱۸۰)', en: 'Part 9 — Learning, Memory & Review (161–180)', ar: 'القسم ٩ — التعلم والذاكرة والمراجعة (١٦١–١٨٠)' },
	{ fa: 'بخش ۱۰ ـ پژوهش تخصصی، تولید دانش و سازمان‌دهی (۱۸۱–۲۰۰)', en: 'Part 10 — Specialized Research & PKM (181–200)', ar: 'القسم ١٠ — البحث التخصصي وإنتاج المعرفة (١٨١–٢٠٠)' }
];

const CHAT_RESEARCH_PROMPTS = [{"id": "res_1", "n": 1, "s": 0, "cmd": "/overview", "fa": "نمای کلی", "faDesc": "شناخت سریع موضوع متن", "en": "Overview", "ar": "نظرة عامة سريعة على موضوع النص"}, {"id": "res_2", "n": 2, "s": 0, "cmd": "/abstract", "fa": "چکیده", "faDesc": "استخراج چکیده علمی", "en": "Abstract", "ar": "استخراج ملخص علمي (Abstract)"}, {"id": "res_3", "n": 3, "s": 0, "cmd": "/tl;dr", "fa": "خلاصه بسیار فشرده", "faDesc": "دریافت عصاره در چند جمله", "en": "Tl;dr", "ar": "خلاصة شديدة الإيجاز في جمل قليلة"}, {"id": "res_4", "n": 4, "s": 0, "cmd": "/book summary", "fa": "خلاصه کتاب", "faDesc": "خلاصه کلی کتاب", "en": "Book summary", "ar": "ملخص شامل للكتاب"}, {"id": "res_5", "n": 5, "s": 0, "cmd": "/executive summary", "fa": "خلاصه مدیریتی", "faDesc": "جمع‌بندی کاربردی", "en": "Executive summary", "ar": "ملخص تنفيذي تطبيقي"}, {"id": "res_6", "n": 6, "s": 0, "cmd": "/main topic", "fa": "موضوع اصلی", "faDesc": "شناسایی موضوع محوری", "en": "Main topic", "ar": "تحديد الموضوع المحوري"}, {"id": "res_7", "n": 7, "s": 0, "cmd": "/core thesis", "fa": "تز اصلی", "faDesc": "استخراج مدعای نویسنده", "en": "Core thesis", "ar": "استخراج الأطروحة الأساسية للمؤلف"}, {"id": "res_8", "n": 8, "s": 0, "cmd": "/purpose", "fa": "هدف متن", "faDesc": "شناسایی هدف تألیف", "en": "Purpose", "ar": "تحديد هدف التأليف"}, {"id": "res_9", "n": 9, "s": 0, "cmd": "/key questions", "fa": "پرسش‌های کلیدی", "faDesc": "استخراج پرسش‌های اصلی", "en": "Key questions", "ar": "استخراج الأسئلة المحورية"}, {"id": "res_10", "n": 10, "s": 0, "cmd": "/scope", "fa": "محدوده بحث", "faDesc": "تعیین دامنه موضوع", "en": "Scope", "ar": "تحديد نطاق البحث والموضوع"}, {"id": "res_11", "n": 11, "s": 0, "cmd": "/book outline", "fa": "ساختار کتاب", "faDesc": "استخراج ساختار کلی", "en": "Book outline", "ar": "استخراج البنية العامة للكتاب"}, {"id": "res_12", "n": 12, "s": 0, "cmd": "/chapter map", "fa": "نقشه فصل‌ها", "faDesc": "بررسی ارتباط فصل‌ها", "en": "Chapter map", "ar": "خريطة الفصول وروابطها"}, {"id": "res_13", "n": 13, "s": 0, "cmd": "/mind map", "fa": "نقشه ذهنی", "faDesc": "نمایش ساختار مفهومی", "en": "Mind map", "ar": "خريطة ذهنية للبنية المفاهيمية"}, {"id": "res_14", "n": 14, "s": 0, "cmd": "/knowledge map", "fa": "نقشه دانش", "faDesc": "نمایش شبکه موضوعات", "en": "Knowledge map", "ar": "خريطة معرفية لشبكة الموضوعات"}, {"id": "res_15", "n": 15, "s": 0, "cmd": "/concept map", "fa": "نقشه مفاهیم", "faDesc": "ارتباط میان مفاهیم", "en": "Concept map", "ar": "خريطة المفاهيم والعلاقات بينها"}, {"id": "res_16", "n": 16, "s": 0, "cmd": "/key takeaways", "fa": "نکات کلیدی", "faDesc": "استخراج مهم‌ترین آموزه‌ها", "en": "Key takeaways", "ar": "استخراج أهم النقاط والدروس"}, {"id": "res_17", "n": 17, "s": 0, "cmd": "/book essence", "fa": "عصاره کتاب", "faDesc": "استخراج جوهره اثر", "en": "Book essence", "ar": "استخلاص جوهر الكتاب"}, {"id": "res_18", "n": 18, "s": 0, "cmd": "/central argument", "fa": "استدلال مرکزی", "faDesc": "شناسایی منطق اصلی نویسنده", "en": "Central argument", "ar": "تحديد الحجة المركزية للمؤلف"}, {"id": "res_19", "n": 19, "s": 0, "cmd": "/author's intent", "fa": "قصد نویسنده", "faDesc": "بررسی مقصود نویسنده", "en": "Author's intent", "ar": "تحليل قصد المؤلف ومراده"}, {"id": "res_20", "n": 20, "s": 0, "cmd": "/reading guide", "fa": "راهنمای مطالعه", "faDesc": "تنظیم مسیر مطالعه کتاب", "en": "Reading guide", "ar": "إعداد دليل وخطة لقراءة الكتاب"}, {"id": "res_21", "n": 21, "s": 1, "cmd": "/chapter summary", "fa": "خلاصه فصل", "faDesc": "خلاصه هر فصل", "en": "Chapter summary", "ar": "ملخص كل فصل"}, {"id": "res_22", "n": 22, "s": 1, "cmd": "/section summary", "fa": "خلاصه بخش", "faDesc": "خلاصه بخش‌های متن", "en": "Section summary", "ar": "ملخص أقسام النص"}, {"id": "res_23", "n": 23, "s": 1, "cmd": "/paragraph summary", "fa": "خلاصه پاراگراف", "faDesc": "خلاصه پاراگراف‌ها", "en": "Paragraph summary", "ar": "ملخص الفقرات"}, {"id": "res_24", "n": 24, "s": 1, "cmd": "/detailed summary", "fa": "خلاصه تفصیلی", "faDesc": "خلاصه با جزئیات کافی", "en": "Detailed summary", "ar": "ملخص تفصيلي كافٍ"}, {"id": "res_25", "n": 25, "s": 1, "cmd": "/bullet summary", "fa": "خلاصه نکته‌ای", "faDesc": "خلاصه به شکل فهرست", "en": "Bullet summary", "ar": "ملخص على شكل نقاط"}, {"id": "res_26", "n": 26, "s": 1, "cmd": "/one-page summary", "fa": "خلاصه یک‌صفحه‌ای", "faDesc": "فشرده‌سازی کل متن", "en": "One-page summary", "ar": "ملخص من صفحة واحدة"}, {"id": "res_27", "n": 27, "s": 1, "cmd": "/10-minute summary", "fa": "خلاصه ده‌دقیقه‌ای", "faDesc": "مطالعه سریع", "en": "10-minute summary", "ar": "ملخص لقراءة سريعة في ١٠ دقائق"}, {"id": "res_28", "n": 28, "s": 1, "cmd": "/30-minute study", "fa": "مطالعه ۳۰دقیقه‌ای", "faDesc": "مرور فشرده اما عمیق", "en": "30-minute study", "ar": "مراجعة مكثفة في ٣٠ دقيقة"}, {"id": "res_29", "n": 29, "s": 1, "cmd": "/key ideas", "fa": "ایده‌های کلیدی", "faDesc": "استخراج ایده‌های مهم", "en": "Key ideas", "ar": "استخراج الأفكار المحورية"}, {"id": "res_30", "n": 30, "s": 1, "cmd": "/important points", "fa": "نکات مهم", "faDesc": "شناسایی نکات برجسته", "en": "Important points", "ar": "تحديد النقاط المهمة والبارزة"}, {"id": "res_31", "n": 31, "s": 1, "cmd": "/essential concepts", "fa": "مفاهیم ضروری", "faDesc": "استخراج مفاهیم پایه", "en": "Essential concepts", "ar": "استخراج المفاهيم الأساسية"}, {"id": "res_32", "n": 32, "s": 1, "cmd": "/main conclusions", "fa": "نتایج اصلی", "faDesc": "استخراج نتایج نویسنده", "en": "Main conclusions", "ar": "استخراج النتائج الرئيسية للمؤلف"}, {"id": "res_33", "n": 33, "s": 1, "cmd": "/major findings", "fa": "یافته‌های مهم", "faDesc": "استخراج یافته‌های پژوهش", "en": "Major findings", "ar": "استخراج أهم نتائج البحث"}, {"id": "res_34", "n": 34, "s": 1, "cmd": "/takeaway extraction", "fa": "استخراج آموزه‌ها", "faDesc": "جمع‌آوری درس‌های اصلی", "en": "Takeaway extraction", "ar": "استخلاص الدروس الأساسية"}, {"id": "res_35", "n": 35, "s": 1, "cmd": "/argument summary", "fa": "خلاصه استدلال", "faDesc": "بازسازی فشرده استدلال", "en": "Argument summary", "ar": "إعادة صياغة موجزة للحجة"}, {"id": "res_36", "n": 36, "s": 1, "cmd": "/narrative summary", "fa": "خلاصه روایی", "faDesc": "خلاصه به شکل روایت", "en": "Narrative summary", "ar": "ملخص بأسلوب سردي"}, {"id": "res_37", "n": 37, "s": 1, "cmd": "/structured summary", "fa": "خلاصه ساختاریافته", "faDesc": "دسته‌بندی مطالب", "en": "Structured summary", "ar": "ملخص منظم ومصنّف"}, {"id": "res_38", "n": 38, "s": 1, "cmd": "/progressive summary", "fa": "خلاصه تدریجی", "faDesc": "خلاصه در چند سطح", "en": "Progressive summary", "ar": "ملخص تدريجي متعدد المستويات"}, {"id": "res_39", "n": 39, "s": 1, "cmd": "/compression", "fa": "فشرده‌سازی متن", "faDesc": "کاهش حجم بدون از دست دادن معنا", "en": "Compression", "ar": "ضغط النص دون فقدان المعنى"}, {"id": "res_40", "n": 40, "s": 1, "cmd": "/information extraction", "fa": "استخراج اطلاعات", "faDesc": "استخراج اطلاعات هدفمند", "en": "Information extraction", "ar": "استخراج معلومات محددة وهادفة"}, {"id": "res_41", "n": 41, "s": 2, "cmd": "/feynman", "fa": "روش فاینمن", "faDesc": "ساده‌سازی عمیق مفاهیم", "en": "Feynman", "ar": "تبسيط عميق بطريقة فاينمان"}, {"id": "res_42", "n": 42, "s": 2, "cmd": "/explain simply", "fa": "ساده توضیح بده", "faDesc": "توضیح مطالب دشوار", "en": "Explain simply", "ar": "شرح مبسّط للمفاهيم الصعبة"}, {"id": "res_43", "n": 43, "s": 2, "cmd": "/teach me", "fa": "به من آموزش بده", "faDesc": "آموزش گام‌به‌گام", "en": "Teach me", "ar": "تعليم خطوة بخطوة"}, {"id": "res_44", "n": 44, "s": 2, "cmd": "/beginner explanation", "fa": "توضیح مبتدی", "faDesc": "آموزش مقدماتی", "en": "Beginner explanation", "ar": "شرح تمهيدي للمبتدئين"}, {"id": "res_45", "n": 45, "s": 2, "cmd": "/expert explanation", "fa": "توضیح تخصصی", "faDesc": "توضیح سطح پیشرفته", "en": "Expert explanation", "ar": "شرح تخصصي متقدم"}, {"id": "res_46", "n": 46, "s": 2, "cmd": "/deep dive", "fa": "واکاوی عمیق", "faDesc": "بررسی تفصیلی موضوع", "en": "Deep dive", "ar": "تحليل وتعمّق تفصيلي في الموضوع"}, {"id": "res_47", "n": 47, "s": 2, "cmd": "/concept breakdown", "fa": "تجزیه مفهومی", "faDesc": "شکستن مفهوم به اجزای آن", "en": "Concept breakdown", "ar": "تفكيك المفهوم إلى عناصره"}, {"id": "res_48", "n": 48, "s": 2, "cmd": "/step by step", "fa": "مرحله‌به‌مرحله", "faDesc": "تشریح روند استدلال", "en": "Step by step", "ar": "توضيح مسار الاستدلال مرحلة بمرحلة"}, {"id": "res_49", "n": 49, "s": 2, "cmd": "/analogies", "fa": "تشبیه‌ها", "faDesc": "توضیح با تشبیه", "en": "Analogies", "ar": "الشرح باستخدام التشبيهات"}, {"id": "res_50", "n": 50, "s": 2, "cmd": "/real-world examples", "fa": "مثال‌های واقعی", "faDesc": "فهم کاربردی مفاهیم", "en": "Real-world examples", "ar": "أمثلة واقعية لتطبيق المفاهيم"}, {"id": "res_51", "n": 51, "s": 2, "cmd": "/worked examples", "fa": "مثال‌های حل‌شده", "faDesc": "آموزش همراه با حل نمونه", "en": "Worked examples", "ar": "أمثلة محلولة للتعلم العملي"}, {"id": "res_52", "n": 52, "s": 2, "cmd": "/concept clarification", "fa": "روشن‌سازی مفاهیم", "faDesc": "رفع ابهام مفهومی", "en": "Concept clarification", "ar": "توضيح المفاهيم وإزالة الغموض"}, {"id": "res_53", "n": 53, "s": 2, "cmd": "/simplify jargon", "fa": "ساده‌سازی اصطلاحات", "faDesc": "فهم زبان تخصصی", "en": "Simplify jargon", "ar": "تبسيط المصطلحات التخصصية"}, {"id": "res_54", "n": 54, "s": 2, "cmd": "/teach a child", "fa": "آموزش به کودک", "faDesc": "توضیح بسیار ساده", "en": "Teach a child", "ar": "شرح شديد البساطة لطفل"}, {"id": "res_55", "n": 55, "s": 2, "cmd": "/socratic method", "fa": "روش سقراطی", "faDesc": "آموزش پرسش‌محور", "en": "Socratic method", "ar": "التعليم بالطريقة السقراطية عبر الأسئلة"}, {"id": "res_56", "n": 56, "s": 2, "cmd": "/guided learning", "fa": "یادگیری هدایت‌شده", "faDesc": "هدایت مطالعه", "en": "Guided learning", "ar": "تعلم موجّه ومنهجي"}, {"id": "res_57", "n": 57, "s": 2, "cmd": "/learning sequence", "fa": "توالی یادگیری", "faDesc": "ترتیب مناسب یادگیری", "en": "Learning sequence", "ar": "ترتيب التسلسل الأنسب للتعلم"}, {"id": "res_58", "n": 58, "s": 2, "cmd": "/prerequisites", "fa": "پیش‌نیازها", "faDesc": "شناسایی دانش لازم", "en": "Prerequisites", "ar": "تحديد المتطلبات المعرفية المسبقة"}, {"id": "res_59", "n": 59, "s": 2, "cmd": "/common misconceptions", "fa": "بدفهمی‌های رایج", "faDesc": "شناسایی برداشت‌های غلط", "en": "Common misconceptions", "ar": "كشف التصورات الخاطئة الشائعة"}, {"id": "res_60", "n": 60, "s": 2, "cmd": "/teach back", "fa": "بازآموزی", "faDesc": "سنجش فهم با توضیح مجدد", "en": "Teach back", "ar": "اختبار الفهم بإعادة الشرح"}, {"id": "res_61", "n": 61, "s": 3, "cmd": "/concept extraction", "fa": "استخراج مفاهیم", "faDesc": "استخراج مفاهیم اصلی", "en": "Concept extraction", "ar": "استخراج المفاهيم الأساسية"}, {"id": "res_62", "n": 62, "s": 3, "cmd": "/concept hierarchy", "fa": "سلسله‌مراتب مفاهیم", "faDesc": "طبقه‌بندی مفاهیم", "en": "Concept hierarchy", "ar": "تصنيف المفاهيم هرمياً"}, {"id": "res_63", "n": 63, "s": 3, "cmd": "/concept definitions", "fa": "تعریف مفاهیم", "faDesc": "استخراج تعریف‌های دقیق", "en": "Concept definitions", "ar": "استخراج التعريفات الدقيقة للمفاهيم"}, {"id": "res_64", "n": 64, "s": 3, "cmd": "/glossary", "fa": "واژه‌نامه", "faDesc": "تهیه واژه‌نامه تخصصی", "en": "Glossary", "ar": "إعداد معجم تخصصي للمصطلحات"}, {"id": "res_65", "n": 65, "s": 3, "cmd": "/terminology", "fa": "اصطلاح‌شناسی", "faDesc": "استخراج اصطلاحات", "en": "Terminology", "ar": "استخراج المصطلحات الفنية"}, {"id": "res_66", "n": 66, "s": 3, "cmd": "/key terms", "fa": "اصطلاحات کلیدی", "faDesc": "فهرست اصطلاحات مهم", "en": "Key terms", "ar": "قائمة المصطلحات المفتاحية"}, {"id": "res_67", "n": 67, "s": 3, "cmd": "/theories", "fa": "نظریه‌ها", "faDesc": "استخراج نظریه‌های متن", "en": "Theories", "ar": "استخراج النظريات الواردة في النص"}, {"id": "res_68", "n": 68, "s": 3, "cmd": "/principles", "fa": "اصول", "faDesc": "استخراج اصول بنیادین", "en": "Principles", "ar": "استخراج المبادئ التأسيسية"}, {"id": "res_69", "n": 69, "s": 3, "cmd": "/frameworks", "fa": "چارچوب‌ها", "faDesc": "استخراج چارچوب‌های نظری", "en": "Frameworks", "ar": "استخراج الأطر النظرية"}, {"id": "res_70", "n": 70, "s": 3, "cmd": "/mental models", "fa": "مدل‌های ذهنی", "faDesc": "استخراج مدل‌های فکری", "en": "Mental models", "ar": "استخراج النماذج الذهنية"}, {"id": "res_71", "n": 71, "s": 3, "cmd": "/methodologies", "fa": "روش‌شناسی‌ها", "faDesc": "استخراج روش‌ها", "en": "Methodologies", "ar": "استخراج المناهج والأساليب"}, {"id": "res_72", "n": 72, "s": 3, "cmd": "/classifications", "fa": "طبقه‌بندی‌ها", "faDesc": "استخراج تقسیم‌بندی‌های نویسنده", "en": "Classifications", "ar": "استخراج تصنيفات المؤلف"}, {"id": "res_73", "n": 73, "s": 3, "cmd": "/typologies", "fa": "تیپ‌شناسی‌ها", "faDesc": "استخراج انواع و تیپ‌ها", "en": "Typologies", "ar": "استخراج الأنماط والتصنيفات النمطية"}, {"id": "res_74", "n": 74, "s": 3, "cmd": "/taxonomies", "fa": "رده‌بندی‌ها", "faDesc": "استخراج طبقه‌بندی نظام‌مند", "en": "Taxonomies", "ar": "استخراج التصنيفات المنهجية"}, {"id": "res_75", "n": 75, "s": 3, "cmd": "/key distinctions", "fa": "تمایزهای کلیدی", "faDesc": "شناسایی تفاوت مفاهیم", "en": "Key distinctions", "ar": "تحديد الفروق والتمايزات الجوهرية"}, {"id": "res_76", "n": 76, "s": 3, "cmd": "/conceptual distinctions", "fa": "تمایزات مفهومی", "faDesc": "بررسی تمایزهای دقیق", "en": "Conceptual distinctions", "ar": "فحص التمايزات المفاهيمية الدقيقة"}, {"id": "res_77", "n": 77, "s": 3, "cmd": "/definitions comparison", "fa": "مقایسه تعریف‌ها", "faDesc": "مقایسه تعریف‌های مختلف", "en": "Definitions comparison", "ar": "مقارنة التعريفات المختلفة"}, {"id": "res_78", "n": 78, "s": 3, "cmd": "/concept genealogy", "fa": "تبارشناسی مفاهیم", "faDesc": "بررسی تحول مفاهیم", "en": "Concept genealogy", "ar": "تتبّع جينالوجيا المفاهيم"}, {"id": "res_79", "n": 79, "s": 3, "cmd": "/concept evolution", "fa": "تحول مفهومی", "faDesc": "بررسی تغییر معنا", "en": "Concept evolution", "ar": "تتبّع تطور المفهوم وتغير معناه"}, {"id": "res_80", "n": 80, "s": 3, "cmd": "/concept network", "fa": "شبکه مفاهیم", "faDesc": "ارتباط شبکه‌ای مفاهیم", "en": "Concept network", "ar": "رسم شبكة العلاقات بين المفاهيم"}, {"id": "res_81", "n": 81, "s": 4, "cmd": "/argument analysis", "fa": "تحلیل استدلال", "faDesc": "تحلیل ساختار استدلال", "en": "Argument analysis", "ar": "تحليل بنية الاستدلال"}, {"id": "res_82", "n": 82, "s": 4, "cmd": "/argument reconstruction", "fa": "بازسازی استدلال", "faDesc": "بازسازی منطقی استدلال", "en": "Argument reconstruction", "ar": "إعادة بناء الاستدلال منطقياً"}, {"id": "res_83", "n": 83, "s": 4, "cmd": "/premises", "fa": "مقدمات", "faDesc": "استخراج مقدمات استدلال", "en": "Premises", "ar": "استخراج مقدمات الاستدلال"}, {"id": "res_84", "n": 84, "s": 4, "cmd": "/conclusions", "fa": "نتایج", "faDesc": "استخراج نتایج", "en": "Conclusions", "ar": "استخراج النتائج والاستنتاجات"}, {"id": "res_85", "n": 85, "s": 4, "cmd": "/logical structure", "fa": "ساختار منطقی", "faDesc": "نمایش صورت استدلال", "en": "Logical structure", "ar": "عرض البنية المنطقية للاستدلال"}, {"id": "res_86", "n": 86, "s": 4, "cmd": "/inference analysis", "fa": "تحلیل استنتاج", "faDesc": "بررسی نحوه استنتاج", "en": "Inference analysis", "ar": "تحليل آلية الاستنتاج"}, {"id": "res_87", "n": 87, "s": 4, "cmd": "/deductive reasoning", "fa": "استدلال قیاسی", "faDesc": "تحلیل استدلال قیاسی", "en": "Deductive reasoning", "ar": "تحليل الاستدلال الاستنباطي القياسي"}, {"id": "res_88", "n": 88, "s": 4, "cmd": "/inductive reasoning", "fa": "استدلال استقرایی", "faDesc": "تحلیل استدلال استقرایی", "en": "Inductive reasoning", "ar": "تحليل الاستدلال الاستقرائي"}, {"id": "res_89", "n": 89, "s": 4, "cmd": "/abductive reasoning", "fa": "استدلال بهترین تبیین", "faDesc": "تحلیل استدلال تبیینی", "en": "Abductive reasoning", "ar": "تحليل الاستدلال لأفضل تفسير"}, {"id": "res_90", "n": 90, "s": 4, "cmd": "/causal analysis", "fa": "تحلیل علّی", "faDesc": "استخراج روابط علت و معلول", "en": "Causal analysis", "ar": "تحليل العلاقات السببية"}, {"id": "res_91", "n": 91, "s": 4, "cmd": "/causal chain", "fa": "زنجیره علّی", "faDesc": "نمایش زنجیره علت‌ها", "en": "Causal chain", "ar": "رسم السلسلة السببية"}, {"id": "res_92", "n": 92, "s": 4, "cmd": "/argument map", "fa": "نقشه استدلال", "faDesc": "نمایش بصری استدلال", "en": "Argument map", "ar": "رسم خريطة بصرية للاستدلال"}, {"id": "res_93", "n": 93, "s": 4, "cmd": "/argument validity", "fa": "اعتبار استدلال", "faDesc": "بررسی اعتبار منطقی", "en": "Argument validity", "ar": "فحص الصحة المنطقية للاستدلال"}, {"id": "res_94", "n": 94, "s": 4, "cmd": "/argument soundness", "fa": "صحت استدلال", "faDesc": "بررسی صحت مقدمات و نتیجه", "en": "Argument soundness", "ar": "فحص سلامة المقدمات والنتيجة"}, {"id": "res_95", "n": 95, "s": 4, "cmd": "/logical fallacies", "fa": "مغالطات", "faDesc": "شناسایی مغالطات", "en": "Logical fallacies", "ar": "تحديد المغالطات المنطقية"}, {"id": "res_96", "n": 96, "s": 4, "cmd": "/hidden premises", "fa": "مقدمات پنهان", "faDesc": "کشف مقدمات ضمنی", "en": "Hidden premises", "ar": "كشف المقدمات الخفية والضمنية"}, {"id": "res_97", "n": 97, "s": 4, "cmd": "/implicit arguments", "fa": "استدلال‌های ضمنی", "faDesc": "استخراج استدلال‌های غیرصریح", "en": "Implicit arguments", "ar": "استخراج الحجج الضمنية غير المصرح بها"}, {"id": "res_98", "n": 98, "s": 4, "cmd": "/counterexamples", "fa": "مثال‌های نقض", "faDesc": "یافتن مثال نقض", "en": "Counterexamples", "ar": "إيجاد أمثلة مضادة (نقض)"}, {"id": "res_99", "n": 99, "s": 4, "cmd": "/argument evaluation", "fa": "ارزیابی استدلال", "faDesc": "سنجش قدرت استدلال", "en": "Argument evaluation", "ar": "تقييم قوة الاستدلال"}, {"id": "res_100", "n": 100, "s": 4, "cmd": "/argument strength", "fa": "قوت استدلال", "faDesc": "ارزیابی استحکام استدلال", "en": "Argument strength", "ar": "قياس متانة الحجة"}, {"id": "res_101", "n": 101, "s": 5, "cmd": "/critical analysis", "fa": "تحلیل انتقادی", "faDesc": "نقد جامع متن", "en": "Critical analysis", "ar": "تحليل نقدي شامل للنص"}, {"id": "res_102", "n": 102, "s": 5, "cmd": "/critical review", "fa": "نقد علمی", "faDesc": "تهیه نقد علمی", "en": "Critical review", "ar": "إعداد مراجعة ونقد علمي"}, {"id": "res_103", "n": 103, "s": 5, "cmd": "/strengths weaknesses", "fa": "نقاط قوت و ضعف", "faDesc": "ارزیابی دوطرفه", "en": "Strengths weaknesses", "ar": "تقييم نقاط القوة والضعف"}, {"id": "res_104", "n": 104, "s": 5, "cmd": "/author assumptions", "fa": "پیش‌فرض‌های نویسنده", "faDesc": "استخراج مفروضات", "en": "Author assumptions", "ar": "استخراج افتراضات المؤلف"}, {"id": "res_105", "n": 105, "s": 5, "cmd": "/hidden assumptions", "fa": "پیش‌فرض‌های پنهان", "faDesc": "کشف مبانی نانوشته", "en": "Hidden assumptions", "ar": "كشف الافتراضات الخفية غير المكتوبة"}, {"id": "res_106", "n": 106, "s": 5, "cmd": "/bias detection", "fa": "شناسایی سوگیری", "faDesc": "بررسی سوگیری فکری", "en": "Bias detection", "ar": "رصد التحيّزات الفكرية"}, {"id": "res_107", "n": 107, "s": 5, "cmd": "/evidence evaluation", "fa": "ارزیابی شواهد", "faDesc": "بررسی کیفیت شواهد", "en": "Evidence evaluation", "ar": "تقييم جودة الشواهد والأدلة"}, {"id": "res_108", "n": 108, "s": 5, "cmd": "/source reliability", "fa": "اعتبار منابع", "faDesc": "ارزیابی منابع نویسنده", "en": "Source reliability", "ar": "تقييم موثوقية مصادر المؤلف"}, {"id": "res_109", "n": 109, "s": 5, "cmd": "/fact checking", "fa": "راستی‌آزمایی", "faDesc": "بررسی صحت ادعاها", "en": "Fact checking", "ar": "التحقق من صحة الادعاءات والوقائع"}, {"id": "res_110", "n": 110, "s": 5, "cmd": "/counterarguments", "fa": "استدلال‌های مخالف", "faDesc": "استخراج نقدهای مخالف", "en": "Counterarguments", "ar": "استخراج الحجج المضادة"}, {"id": "res_111", "n": 111, "s": 5, "cmd": "/objections", "fa": "اشکالات و اعتراضات", "faDesc": "استخراج اعتراضات", "en": "Objections", "ar": "استخراج الإشكالات والاعتراضات"}, {"id": "res_112", "n": 112, "s": 5, "cmd": "/alternative explanations", "fa": "تبیین‌های جایگزین", "faDesc": "بررسی توضیح‌های رقیب", "en": "Alternative explanations", "ar": "بحث التفسيرات البديلة والمنافسة"}, {"id": "res_113", "n": 113, "s": 5, "cmd": "/research limitations", "fa": "محدودیت‌های پژوهش", "faDesc": "استخراج محدودیت‌ها", "en": "Research limitations", "ar": "استخراج حدود البحث وقيوده"}, {"id": "res_114", "n": 114, "s": 5, "cmd": "/methodological critique", "fa": "نقد روش‌شناختی", "faDesc": "نقد روش تحقیق", "en": "Methodological critique", "ar": "نقد منهجية البحث"}, {"id": "res_115", "n": 115, "s": 5, "cmd": "/epistemic critique", "fa": "نقد معرفت‌شناختی", "faDesc": "نقد مبانی معرفت", "en": "Epistemic critique", "ar": "نقد الأسس المعرفية (الإبستمولوجية)"}, {"id": "res_116", "n": 116, "s": 5, "cmd": "/ontological critique", "fa": "نقد هستی‌شناختی", "faDesc": "بررسی مبانی وجودشناختی", "en": "Ontological critique", "ar": "نقد الأسس الوجودية (الأنطولوجية)"}, {"id": "res_117", "n": 117, "s": 5, "cmd": "/ethical critique", "fa": "نقد اخلاقی", "faDesc": "ارزیابی اخلاقی", "en": "Ethical critique", "ar": "تقييم ونقد أخلاقي"}, {"id": "res_118", "n": 118, "s": 5, "cmd": "/consistency check", "fa": "بررسی سازگاری", "faDesc": "سنجش انسجام مطالب", "en": "Consistency check", "ar": "فحص الاتساق والتماسك الداخلي"}, {"id": "res_119", "n": 119, "s": 5, "cmd": "/contradictions", "fa": "تناقضات", "faDesc": "استخراج تناقضات احتمالی", "en": "Contradictions", "ar": "استخراج التناقضات المحتملة"}, {"id": "res_120", "n": 120, "s": 5, "cmd": "/critical questions", "fa": "پرسش‌های انتقادی", "faDesc": "تولید پرسش‌های نقادانه", "en": "Critical questions", "ar": "توليد أسئلة نقدية معمّقة"}, {"id": "res_121", "n": 121, "s": 6, "cmd": "/compare books", "fa": "مقایسه کتاب‌ها", "faDesc": "مقایسه دو یا چند اثر", "en": "Compare books", "ar": "مقارنة كتابين أو أكثر"}, {"id": "res_122", "n": 122, "s": 6, "cmd": "/compare authors", "fa": "مقایسه نویسندگان", "faDesc": "مقایسه دیدگاه‌ها", "en": "Compare authors", "ar": "مقارنة آراء المؤلفين"}, {"id": "res_123", "n": 123, "s": 6, "cmd": "/compare theories", "fa": "مقایسه نظریه‌ها", "faDesc": "مقایسه نظریه‌های مختلف", "en": "Compare theories", "ar": "مقارنة النظريات المختلفة"}, {"id": "res_124", "n": 124, "s": 6, "cmd": "/compare concepts", "fa": "مقایسه مفاهیم", "faDesc": "بررسی مفاهیم مشابه", "en": "Compare concepts", "ar": "مقارنة المفاهيم المتقاربة"}, {"id": "res_125", "n": 125, "s": 6, "cmd": "/similarities differences", "fa": "شباهت‌ها و تفاوت‌ها", "faDesc": "تحلیل تطبیقی", "en": "Similarities differences", "ar": "تحليل أوجه الشبه والاختلاف"}, {"id": "res_126", "n": 126, "s": 6, "cmd": "/intellectual context", "fa": "زمینه فکری", "faDesc": "بررسی بستر فکری", "en": "Intellectual context", "ar": "تحليل السياق الفكري للنص"}, {"id": "res_127", "n": 127, "s": 6, "cmd": "/historical context", "fa": "زمینه تاریخی", "faDesc": "تحلیل تاریخی متن", "en": "Historical context", "ar": "تحليل السياق التاريخي للنص"}, {"id": "res_128", "n": 128, "s": 6, "cmd": "/philosophical context", "fa": "زمینه فلسفی", "faDesc": "بررسی جایگاه فلسفی", "en": "Philosophical context", "ar": "تحليل السياق والمكانة الفلسفية"}, {"id": "res_129", "n": 129, "s": 6, "cmd": "/interdisciplinary analysis", "fa": "تحلیل بین‌رشته‌ای", "faDesc": "تحلیل از چند رشته", "en": "Interdisciplinary analysis", "ar": "تحليل متعدد التخصصات"}, {"id": "res_130", "n": 130, "s": 6, "cmd": "/cross-disciplinary links", "fa": "پیوندهای بین‌رشته‌ای", "faDesc": "ارتباط با علوم دیگر", "en": "Cross-disciplinary links", "ar": "رصد الروابط البينية مع العلوم الأخرى"}, {"id": "res_131", "n": 131, "s": 6, "cmd": "/idea synthesis", "fa": "ترکیب ایده‌ها", "faDesc": "ترکیب ایده‌های مختلف", "en": "Idea synthesis", "ar": "تركيب الأفكار المختلفة"}, {"id": "res_132", "n": 132, "s": 6, "cmd": "/knowledge synthesis", "fa": "سنتز دانش", "faDesc": "ترکیب نظام‌مند دانش", "en": "Knowledge synthesis", "ar": "توليف معرفي منهجي"}, {"id": "res_133", "n": 133, "s": 6, "cmd": "/theoretical synthesis", "fa": "سنتز نظری", "faDesc": "ساخت ترکیب نظری", "en": "Theoretical synthesis", "ar": "بناء تركيب نظري متكامل"}, {"id": "res_134", "n": 134, "s": 6, "cmd": "/dialectical analysis", "fa": "تحلیل دیالکتیکی", "faDesc": "بررسی تقابل دیدگاه‌ها", "en": "Dialectical analysis", "ar": "تحليل جدلي لتقابل الآراء"}, {"id": "res_135", "n": 135, "s": 6, "cmd": "/contrasting perspectives", "fa": "دیدگاه‌های متعارض", "faDesc": "بررسی دیدگاه‌های رقیب", "en": "Contrasting perspectives", "ar": "فحص وجهات النظر المتعارضة"}, {"id": "res_136", "n": 136, "s": 6, "cmd": "/intellectual genealogy", "fa": "تبار فکری", "faDesc": "بررسی ریشه‌های فکری", "en": "Intellectual genealogy", "ar": "تتبّع الجذور والنسب الفكري"}, {"id": "res_137", "n": 137, "s": 6, "cmd": "/influence analysis", "fa": "تحلیل تأثیرات", "faDesc": "بررسی تأثیرات فکری", "en": "Influence analysis", "ar": "تحليل التأثرات والتأثيرات الفكرية"}, {"id": "res_138", "n": 138, "s": 6, "cmd": "/idea evolution", "fa": "تحول ایده", "faDesc": "بررسی تحول یک نظریه", "en": "Idea evolution", "ar": "تتبّع تطور فكرة أو نظرية"}, {"id": "res_139", "n": 139, "s": 6, "cmd": "/research synthesis", "fa": "ترکیب پژوهشی", "faDesc": "سنتز چند منبع", "en": "Research synthesis", "ar": "توليف بحثي لعدة مصادر"}, {"id": "res_140", "n": 140, "s": 6, "cmd": "/integrative analysis", "fa": "تحلیل تلفیقی", "faDesc": "تلفیق ابعاد مختلف تحلیل", "en": "Integrative analysis", "ar": "تحليل تكاملي يجمع الأبعاد المختلفة"}, {"id": "res_141", "n": 141, "s": 7, "cmd": "/action plan", "fa": "برنامه عملی", "faDesc": "تبدیل دانش به عمل", "en": "Action plan", "ar": "خطة عمل لتحويل المعرفة إلى تطبيق"}, {"id": "res_142", "n": 142, "s": 7, "cmd": "/implementation guide", "fa": "راهنمای اجرا", "faDesc": "اجرای آموزه‌های کتاب", "en": "Implementation guide", "ar": "دليل تنفيذي لتطبيق دروس الكتاب"}, {"id": "res_143", "n": 143, "s": 7, "cmd": "/practical applications", "fa": "کاربردهای عملی", "faDesc": "استخراج کاربردهای واقعی", "en": "Practical applications", "ar": "استخراج التطبيقات العملية الواقعية"}, {"id": "res_144", "n": 144, "s": 7, "cmd": "/life applications", "fa": "کاربرد در زندگی", "faDesc": "استفاده در زندگی روزمره", "en": "Life applications", "ar": "تطبيق الأفكار في الحياة اليومية"}, {"id": "res_145", "n": 145, "s": 7, "cmd": "/daily practices", "fa": "تمرین‌های روزانه", "faDesc": "طراحی تمرین روزانه", "en": "Daily practices", "ar": "تصميم تمارين يومية عملية"}, {"id": "res_146", "n": 146, "s": 7, "cmd": "/weekly plan", "fa": "برنامه هفتگی", "faDesc": "تنظیم برنامه هفتگی", "en": "Weekly plan", "ar": "إعداد خطة أسبوعية"}, {"id": "res_147", "n": 147, "s": 7, "cmd": "/30 day challenge", "fa": "چالش ۳۰روزه", "faDesc": "برنامه اجرایی یک‌ماهه", "en": "30 day challenge", "ar": "تصميم تحدٍّ عملي لمدة ٣٠ يوماً"}, {"id": "res_148", "n": 148, "s": 7, "cmd": "/habit formation", "fa": "شکل‌گیری عادت", "faDesc": "طراحی عادت بر اساس کتاب", "en": "Habit formation", "ar": "تصميم عادات مستندة إلى الكتاب"}, {"id": "res_149", "n": 149, "s": 7, "cmd": "/behavior change", "fa": "تغییر رفتار", "faDesc": "طراحی تغییر رفتاری", "en": "Behavior change", "ar": "تصميم خطة لتغيير السلوك"}, {"id": "res_150", "n": 150, "s": 7, "cmd": "/decision framework", "fa": "چارچوب تصمیم‌گیری", "faDesc": "استخراج الگوی تصمیم", "en": "Decision framework", "ar": "استخراج إطار لاتخاذ القرار"}, {"id": "res_151", "n": 151, "s": 7, "cmd": "/problem solving", "fa": "حل مسئله", "faDesc": "استفاده از کتاب در حل مسائل", "en": "Problem solving", "ar": "توظيف النص في حل المشكلات"}, {"id": "res_152", "n": 152, "s": 7, "cmd": "/checklist", "fa": "چک‌لیست", "faDesc": "تبدیل آموزه‌ها به چک‌لیست", "en": "Checklist", "ar": "تحويل الدروس إلى قائمة تحقق"}, {"id": "res_153", "n": 153, "s": 7, "cmd": "/workflow", "fa": "گردش کار", "faDesc": "ساخت فرایند اجرایی", "en": "Workflow", "ar": "بناء سير عمل تنفيذي"}, {"id": "res_154", "n": 154, "s": 7, "cmd": "/personal strategy", "fa": "استراتژی شخصی", "faDesc": "طراحی راهبرد فردی", "en": "Personal strategy", "ar": "تصميم استراتيجية شخصية"}, {"id": "res_155", "n": 155, "s": 7, "cmd": "/productivity system", "fa": "سیستم بهره‌وری", "faDesc": "ساخت سیستم عملی", "en": "Productivity system", "ar": "بناء نظام عملي للإنتاجية"}, {"id": "res_156", "n": 156, "s": 7, "cmd": "/actionable insights", "fa": "بینش‌های اجرایی", "faDesc": "استخراج ایده‌های قابل اجرا", "en": "Actionable insights", "ar": "استخراج رؤى قابلة للتنفيذ الفوري"}, {"id": "res_157", "n": 157, "s": 7, "cmd": "/experiments", "fa": "آزمایش‌های عملی", "faDesc": "طراحی آزمایش برای آزمودن ایده", "en": "Experiments", "ar": "تصميم تجارب عملية لاختبار الفكرة"}, {"id": "res_158", "n": 158, "s": 7, "cmd": "/performance improvement", "fa": "بهبود عملکرد", "faDesc": "کاربرد کتاب برای بهبود عملکرد", "en": "Performance improvement", "ar": "تطبيق النص لتحسين الأداء"}, {"id": "res_159", "n": 159, "s": 7, "cmd": "/goal setting", "fa": "هدف‌گذاری", "faDesc": "استخراج اهداف", "en": "Goal setting", "ar": "استخراج الأهداف وصياغتها"}, {"id": "res_160", "n": 160, "s": 7, "cmd": "/progress tracking", "fa": "پایش پیشرفت", "faDesc": "طراحی شاخص‌های پیشرفت", "en": "Progress tracking", "ar": "تصميم مؤشرات لمتابعة التقدم"}, {"id": "res_161", "n": 161, "s": 8, "cmd": "/flashcards", "fa": "فلش‌کارت", "faDesc": "ساخت کارت‌های یادگیری", "en": "Flashcards", "ar": "إنشاء بطاقات مراجعة (Flashcards)"}, {"id": "res_162", "n": 162, "s": 8, "cmd": "/quiz me", "fa": "از من آزمون بگیر", "faDesc": "سنجش یادگیری", "en": "Quiz me", "ar": "اختبار سريع لقياس الاستيعاب"}, {"id": "res_163", "n": 163, "s": 8, "cmd": "/self test", "fa": "خودآزمایی", "faDesc": "ارزیابی فهم", "en": "Self test", "ar": "اختبار ذاتي لتقييم الفهم"}, {"id": "res_164", "n": 164, "s": 8, "cmd": "/active recall", "fa": "بازیابی فعال", "faDesc": "تقویت یادآوری", "en": "Active recall", "ar": "تعزيز التذكر بالاستدعاء النشط"}, {"id": "res_165", "n": 165, "s": 8, "cmd": "/spaced repetition", "fa": "مرور فاصله‌دار", "faDesc": "برنامه مرور", "en": "Spaced repetition", "ar": "خطة مراجعة بالتكرار المتباعد"}, {"id": "res_166", "n": 166, "s": 8, "cmd": "/review schedule", "fa": "برنامه مرور", "faDesc": "زمان‌بندی بازبینی", "en": "Review schedule", "ar": "جدول زمني للمراجعة الدورية"}, {"id": "res_167", "n": 167, "s": 8, "cmd": "/revision notes", "fa": "یادداشت مرور", "faDesc": "تهیه خلاصه مرور", "en": "Revision notes", "ar": "إعداد ملاحظات موجزة للمراجعة"}, {"id": "res_168", "n": 168, "s": 8, "cmd": "/memory palace", "fa": "قصر حافظه", "faDesc": "تکنیک یادسپاری", "en": "Memory palace", "ar": "تطبيق تقنية قصر الذاكرة"}, {"id": "res_169", "n": 169, "s": 8, "cmd": "/mnemonics", "fa": "یادسپارها", "faDesc": "ساخت ابزار حافظه", "en": "Mnemonics", "ar": "ابتكار وسائل مساعدة للحفظ"}, {"id": "res_170", "n": 170, "s": 8, "cmd": "/memory hooks", "fa": "قلاب‌های حافظه", "faDesc": "ساخت ارتباط یادآوری", "en": "Memory hooks", "ar": "إنشاء روابط ذهنية للتذكر"}, {"id": "res_171", "n": 171, "s": 8, "cmd": "/knowledge retention", "fa": "تثبیت دانش", "faDesc": "افزایش ماندگاری مطالب", "en": "Knowledge retention", "ar": "ترسيخ المعرفة وزيادة بقائها"}, {"id": "res_172", "n": 172, "s": 8, "cmd": "/learning assessment", "fa": "ارزیابی یادگیری", "faDesc": "سنجش میزان یادگیری", "en": "Learning assessment", "ar": "تقييم مستوى التعلم والاستيعاب"}, {"id": "res_173", "n": 173, "s": 8, "cmd": "/learning gaps", "fa": "شکاف‌های یادگیری", "faDesc": "شناسایی نقاط ضعف", "en": "Learning gaps", "ar": "تحديد فجوات التعلم ونقاط الضعف"}, {"id": "res_174", "n": 174, "s": 8, "cmd": "/mistake analysis", "fa": "تحلیل اشتباهات", "faDesc": "بررسی خطاهای فهم", "en": "Mistake analysis", "ar": "تحليل أخطاء الفهم"}, {"id": "res_175", "n": 175, "s": 8, "cmd": "/teach back method", "fa": "روش بازآموزی", "faDesc": "یادگیری از طریق بازتوضیح", "en": "Teach back method", "ar": "التعلم عبر إعادة الشرح للآخرين"}, {"id": "res_176", "n": 176, "s": 8, "cmd": "/retrieval questions", "fa": "پرسش‌های بازیابی", "faDesc": "تولید سؤال برای یادآوری", "en": "Retrieval questions", "ar": "توليد أسئلة استرجاع معرفي"}, {"id": "res_177", "n": 177, "s": 8, "cmd": "/exam questions", "fa": "سؤالات امتحانی", "faDesc": "تولید سؤالات آزمونی", "en": "Exam questions", "ar": "توليد أسئلة امتحانية"}, {"id": "res_178", "n": 178, "s": 8, "cmd": "/difficulty ranking", "fa": "درجه‌بندی دشواری", "faDesc": "اولویت‌بندی مفاهیم دشوار", "en": "Difficulty ranking", "ar": "ترتيب المفاهيم حسب درجة الصعوبة"}, {"id": "res_179", "n": 179, "s": 8, "cmd": "/mastery checklist", "fa": "چک‌لیست تسلط", "faDesc": "سنجش تسلط بر کتاب", "en": "Mastery checklist", "ar": "قائمة تحقق لقياس إتقان الكتاب"}, {"id": "res_180", "n": 180, "s": 8, "cmd": "/knowledge audit", "fa": "ممیزی دانش", "faDesc": "ارزیابی دانش کسب‌شده", "en": "Knowledge audit", "ar": "تدقيق ومراجعة المعرفة المكتسبة"}, {"id": "res_181", "n": 181, "s": 9, "cmd": "/research questions", "fa": "پرسش‌های پژوهشی", "faDesc": "استخراج پرسش پژوهش", "en": "Research questions", "ar": "استخراج أسئلة بحثية"}, {"id": "res_182", "n": 182, "s": 9, "cmd": "/research gaps", "fa": "خلأهای پژوهشی", "faDesc": "شناسایی خلأ علمی", "en": "Research gaps", "ar": "تحديد الفجوات البحثية والعلمية"}, {"id": "res_183", "n": 183, "s": 9, "cmd": "/research ideas", "fa": "ایده‌های پژوهشی", "faDesc": "تولید ایده پژوهش", "en": "Research ideas", "ar": "توليد أفكار بحثية جديدة"}, {"id": "res_184", "n": 184, "s": 9, "cmd": "/thesis ideas", "fa": "ایده‌های پایان‌نامه", "faDesc": "پیشنهاد موضوع پایان‌نامه", "en": "Thesis ideas", "ar": "اقتراح موضوعات لرسائل وأطروحات"}, {"id": "res_185", "n": 185, "s": 9, "cmd": "/hypothesis generation", "fa": "فرضیه‌سازی", "faDesc": "تولید فرضیه", "en": "Hypothesis generation", "ar": "توليد فرضيات بحثية"}, {"id": "res_186", "n": 186, "s": 9, "cmd": "/literature review", "fa": "مرور ادبیات", "faDesc": "تحلیل پیشینه پژوهش", "en": "Literature review", "ar": "مراجعة وتحليل الدراسات السابقة"}, {"id": "res_187", "n": 187, "s": 9, "cmd": "/research framework", "fa": "چارچوب پژوهش", "faDesc": "طراحی چارچوب تحقیق", "en": "Research framework", "ar": "تصميم إطار ومنهجية بحث"}, {"id": "res_188", "n": 188, "s": 9, "cmd": "/citation extraction", "fa": "استخراج ارجاعات", "faDesc": "استخراج ارجاعات متن", "en": "Citation extraction", "ar": "استخراج الإحالات والمراجع من النص"}, {"id": "res_189", "n": 189, "s": 9, "cmd": "/bibliography", "fa": "کتاب‌شناسی", "faDesc": "تهیه فهرست منابع", "en": "Bibliography", "ar": "إعداد قائمة ببليوغرافية للمصادر"}, {"id": "res_190", "n": 190, "s": 9, "cmd": "/source verification", "fa": "اعتبارسنجی منابع", "faDesc": "بررسی اصالت ارجاعات", "en": "Source verification", "ar": "التحقق من أصالة الإحالات والمصادر"}, {"id": "res_191", "n": 191, "s": 9, "cmd": "/quote extraction", "fa": "استخراج نقل‌قول‌ها", "faDesc": "جمع‌آوری عبارات مهم", "en": "Quote extraction", "ar": "استخراج الاقتباسات والعبارات المهمة"}, {"id": "res_192", "n": 192, "s": 9, "cmd": "/academic writing", "fa": "نگارش دانشگاهی", "faDesc": "تبدیل یافته‌ها به متن علمی", "en": "Academic writing", "ar": "تحويل النتائج إلى كتابة أكاديمية"}, {"id": "res_193", "n": 193, "s": 9, "cmd": "/article outline", "fa": "طرح مقاله", "faDesc": "طراحی ساختار مقاله", "en": "Article outline", "ar": "تصميم مخطط وبنية مقال علمي"}, {"id": "res_194", "n": 194, "s": 9, "cmd": "/paper synthesis", "fa": "سنتز مقالات", "faDesc": "ترکیب چند مقاله", "en": "Paper synthesis", "ar": "توليف ودمج عدة أوراق بحثية"}, {"id": "res_195", "n": 195, "s": 9, "cmd": "/original contribution", "fa": "نوآوری علمی", "faDesc": "شناسایی نوآوری متن", "en": "Original contribution", "ar": "تحديد الإسهام العلمي الأصيل في النص"}, {"id": "res_196", "n": 196, "s": 9, "cmd": "/knowledge graph", "fa": "گراف دانش", "faDesc": "ایجاد شبکه دانش", "en": "Knowledge graph", "ar": "بناء گراف وشبكة معرفية"}, {"id": "res_197", "n": 197, "s": 9, "cmd": "/zettelkasten", "fa": "روش زتل‌کاستن", "faDesc": "تبدیل مطالب به یادداشت‌های مستقل", "en": "Zettelkasten", "ar": "تحويل المحتوى إلى بطاقات زتلكاستن"}, {"id": "res_198", "n": 198, "s": 9, "cmd": "/atomic notes", "fa": "یادداشت‌های اتمی", "faDesc": "استخراج یادداشت‌های مستقل", "en": "Atomic notes", "ar": "استخراج ملاحظات ذرية مستقلة"}, {"id": "res_199", "n": 199, "s": 9, "cmd": "/obsidian notes", "fa": "یادداشت‌های آبسیدین", "faDesc": "آماده‌سازی یادداشت برای Obsidian", "en": "Obsidian notes", "ar": "تجهيز ملاحظات مترابطة لأوبسيديان"}, {"id": "res_200", "n": 200, "s": 9, "cmd": "/knowledge distillation", "fa": "تقطیر دانش", "faDesc": "تبدیل متن به دانش فشرده و ماندگار", "en": "Knowledge distillation", "ar": "تقطير النص إلى معرفة مركّزة وباقية"}];

const CHAT_CURATED_PROMPTS = [{"id": "cur_1", "n": 1, "cmd": "/core thesis", "fa": "تز اصلی", "faDesc": "استخراج مدعای نویسنده", "en": "Core thesis", "ar": "استخراج الأطروحة الأساسية للمؤلف"}, {"id": "cur_2", "n": 2, "cmd": "/chapter summary", "fa": "خلاصه فصل", "faDesc": "خلاصه هر فصل", "en": "Chapter summary", "ar": "ملخص كل فصل"}, {"id": "cur_3", "n": 3, "cmd": "/mind map", "fa": "نقشه ذهنی", "faDesc": "نمایش ساختار مفهومی", "en": "Mind map", "ar": "خريطة ذهنية للبنية المفاهيمية"}, {"id": "cur_4", "n": 4, "cmd": "/concept extraction", "fa": "استخراج مفاهیم", "faDesc": "استخراج مفاهیم اصلی", "en": "Concept extraction", "ar": "استخراج المفاهيم الأساسية"}, {"id": "cur_5", "n": 5, "cmd": "/concept hierarchy", "fa": "سلسله‌مراتب مفاهیم", "faDesc": "طبقه‌بندی مفاهیم", "en": "Concept hierarchy", "ar": "تصنيف المفاهيم هرمياً"}, {"id": "cur_6", "n": 6, "cmd": "/key distinctions", "fa": "تمایزهای کلیدی", "faDesc": "شناسایی تفاوت مفاهیم", "en": "Key distinctions", "ar": "تحديد الفروق والتمايزات الجوهرية"}, {"id": "cur_7", "n": 7, "cmd": "/argument reconstruction", "fa": "بازسازی استدلال", "faDesc": "بازسازی منطقی استدلال", "en": "Argument reconstruction", "ar": "إعادة بناء الاستدلال منطقياً"}, {"id": "cur_8", "n": 8, "cmd": "/premises", "fa": "مقدمات", "faDesc": "استخراج مقدمات استدلال", "en": "Premises", "ar": "استخراج مقدمات الاستدلال"}, {"id": "cur_9", "n": 9, "cmd": "/logical structure", "fa": "ساختار منطقی", "faDesc": "نمایش صورت استدلال", "en": "Logical structure", "ar": "عرض البنية المنطقية للاستدلال"}, {"id": "cur_10", "n": 10, "cmd": "/argument map", "fa": "نقشه استدلال", "faDesc": "نمایش بصری استدلال", "en": "Argument map", "ar": "رسم خريطة بصرية للاستدلال"}, {"id": "cur_11", "n": 11, "cmd": "/deep dive", "fa": "واکاوی عمیق", "faDesc": "بررسی تفصیلی موضوع", "en": "Deep dive", "ar": "تحليل وتعمّق تفصيلي في الموضوع"}, {"id": "cur_12", "n": 12, "cmd": "/feynman", "fa": "روش فاینمن", "faDesc": "ساده‌سازی عمیق مفاهیم", "en": "Feynman", "ar": "تبسيط عميق بطريقة فاينمان"}, {"id": "cur_13", "n": 13, "cmd": "/theories", "fa": "نظریه‌ها", "faDesc": "استخراج نظریه‌های متن", "en": "Theories", "ar": "استخراج النظريات الواردة في النص"}, {"id": "cur_14", "n": 14, "cmd": "/principles", "fa": "اصول", "faDesc": "استخراج اصول بنیادین", "en": "Principles", "ar": "استخراج المبادئ التأسيسية"}, {"id": "cur_15", "n": 15, "cmd": "/mental models", "fa": "مدل‌های ذهنی", "faDesc": "استخراج مدل‌های فکری", "en": "Mental models", "ar": "استخراج النماذج الذهنية"}, {"id": "cur_16", "n": 16, "cmd": "/critical analysis", "fa": "تحلیل انتقادی", "faDesc": "نقد جامع متن", "en": "Critical analysis", "ar": "تحليل نقدي شامل للنص"}, {"id": "cur_17", "n": 17, "cmd": "/hidden assumptions", "fa": "پیش‌فرض‌های پنهان", "faDesc": "کشف مبانی نانوشته", "en": "Hidden assumptions", "ar": "كشف الافتراضات الخفية غير المكتوبة"}, {"id": "cur_18", "n": 18, "cmd": "/counterarguments", "fa": "استدلال‌های مخالف", "faDesc": "استخراج نقدهای مخالف", "en": "Counterarguments", "ar": "استخراج الحجج المضادة"}, {"id": "cur_19", "n": 19, "cmd": "/epistemic critique", "fa": "نقد معرفت‌شناختی", "faDesc": "نقد مبانی معرفت", "en": "Epistemic critique", "ar": "نقد الأسس المعرفية (الإبستمولوجية)"}, {"id": "cur_20", "n": 20, "cmd": "/source verification", "fa": "اعتبارسنجی منابع", "faDesc": "بررسی اصالت ارجاعات", "en": "Source verification", "ar": "التحقق من أصالة الإحالات والمصادر"}, {"id": "cur_21", "n": 21, "cmd": "/historical context", "fa": "زمینه تاریخی", "faDesc": "تحلیل تاریخی متن", "en": "Historical context", "ar": "تحليل السياق التاريخي للنص"}, {"id": "cur_22", "n": 22, "cmd": "/compare authors", "fa": "مقایسه نویسندگان", "faDesc": "مقایسه دیدگاه‌ها", "en": "Compare authors", "ar": "مقارنة آراء المؤلفين"}, {"id": "cur_23", "n": 23, "cmd": "/compare theories", "fa": "مقایسه نظریه‌ها", "faDesc": "مقایسه نظریه‌های مختلف", "en": "Compare theories", "ar": "مقارنة النظريات المختلفة"}, {"id": "cur_24", "n": 24, "cmd": "/idea synthesis", "fa": "ترکیب ایده‌ها", "faDesc": "ترکیب ایده‌های مختلف", "en": "Idea synthesis", "ar": "تركيب الأفكار المختلفة"}, {"id": "cur_25", "n": 25, "cmd": "/research gaps", "fa": "خلأهای پژوهشی", "faDesc": "شناسایی خلأ علمی", "en": "Research gaps", "ar": "تحديد الفجوات البحثية والعلمية"}, {"id": "cur_26", "n": 26, "cmd": "/research questions", "fa": "پرسش‌های پژوهشی", "faDesc": "استخراج پرسش پژوهش", "en": "Research questions", "ar": "استخراج أسئلة بحثية"}, {"id": "cur_27", "n": 27, "cmd": "/knowledge graph", "fa": "گراف دانش", "faDesc": "ایجاد شبکه دانش", "en": "Knowledge graph", "ar": "بناء گراف وشبكة معرفية"}, {"id": "cur_28", "n": 28, "cmd": "/atomic notes", "fa": "یادداشت‌های اتمی", "faDesc": "استخراج یادداشت‌های مستقل", "en": "Atomic notes", "ar": "استخراج ملاحظات ذرية مستقلة"}, {"id": "cur_29", "n": 29, "cmd": "/zettelkasten", "fa": "روش زتل‌کاستن", "faDesc": "تبدیل مطالب به یادداشت‌های مستقل", "en": "Zettelkasten", "ar": "تحويل المحتوى إلى بطاقات زتلكاستن"}, {"id": "cur_30", "n": 30, "cmd": "/knowledge distillation", "fa": "تقطیر دانش", "faDesc": "تبدیل متن به دانش فشرده و ماندگار", "en": "Knowledge distillation", "ar": "تقطير النص إلى معرفة مركّزة وباقية"}, {"id": "cur_31", "n": 31, "cmd": "/humanize", "fa": "طبیعی‌سازی و انسانی‌سازی متن", "faDesc": "تبدیل متن هوش مصنوعی به متنی طبیعی، روان و شبیه نوشته انسان با ۶ معیار دقیق: 1. حذف ساختارهای کلیشه‌ای و تکراری هوش مصنوعی. 2. طبیعی‌سازی جمله‌بندی و ساختار پاراگراف‌ها. 3. ایجاد تنوع در طول و ریتم جملات. 4. اصلاح لحن برای نزدیک‌شدن به سبک نوشتاری انسان. 5. کاهش عبارت‌های مصنوعی و بیش‌ازحد رسمی. 6. حفظ معنا، استدلال‌ها و محتوای علمی متن اصلی.", "en": "Humanize Text: 1. Remove clichéd and repetitive AI structures. 2. Naturalize sentence phrasing and paragraph structure. 3. Vary sentence length and rhythm. 4. Refine tone to resemble natural human writing. 5. Reduce artificial and overly formal expressions. 6. Preserve meaning, arguments, and scholarly content of the original text.", "ar": "تطبيع النص وأنسنته: ١. إزالة التراكيب النمطية والمتكررة للذكاء الاصطناعي. ٢. جعل صياغة الجمل وبنية الفقرات طبيعية. ٣. تنويع طول الجمل وإيقاعها. ٤. تعديل النبرة لتقترب من الأسلوب البشري. ٥. تقليل العبارات المصطنعة والرسمية المفرطة. ٦. الحفاظ على المعنى والحجج والمحتوى العلمي للنص الأصلي."}];

const CHAT_SHORT_TEXT_PROMPTS = [{"id": "sht_1", "n": 1, "fa": "اصلاح غلط‌های املایی و دستوری، بدون تغییر معنا", "en": "Fix grammar and spelling", "ar": "تصحيح الأخطاء الإملائية والنحوية دون تغيير المعنى"}, {"id": "sht_2", "n": 2, "fa": "واضح‌تر کردن متن و رفع عبارت‌های مبهم", "en": "Improve clarity", "ar": "تحسين وضوح النص وإزالة العبارات الغامضة"}, {"id": "sht_3", "n": 3, "fa": "ساده‌نویسی برای فهم سریع‌تر", "en": "Simplify", "ar": "تبسيط النص لفهم أسرع"}, {"id": "sht_4", "n": 4, "fa": "کوتاه‌کردن متن و حذف تکرارها", "en": "Make shorter", "ar": "اختصار النص وحذف التكرارات"}, {"id": "sht_5", "n": 5, "fa": "گسترش متن با توضیح‌ها و جزئیات مرتبط", "en": "Make longer", "ar": "توسيع النص بشروحات وتفاصيل مرتبطة"}, {"id": "sht_6", "n": 6, "fa": "خلاصه‌کردن نکات اصلی متن", "en": "Summarize", "ar": "تلخيص النقاط الرئيسية في النص"}, {"id": "sht_7", "n": 7, "fa": "بیان چکیدهٔ متن در یک جمله", "en": "Summarize in one sentence", "ar": "تلخيص جوهر النص في جملة واحدة"}, {"id": "sht_8", "n": 8, "fa": "خلاصه‌سازی به شکل فهرست نکته‌ای", "en": "Summarize in bullet points", "ar": "التلخيص على شكل نقاط مرقّمة أو نقطية"}, {"id": "sht_9", "n": 9, "fa": "ساخت فهرست مطالب برای متن یا سند", "en": "Generate table of contents", "ar": "إنشاء فهرس محتويات للنص أو المستند"}, {"id": "sht_10", "n": 10, "fa": "استخراج واژه‌های مهم و تعریف آن‌ها", "en": "Generate glossary", "ar": "استخراج المصطلحات المهمة وتعريفها"}, {"id": "sht_11", "n": 11, "fa": "توضیح ساده با مثال‌های قابل‌فهم برای مبتدیان", "en": "Explain like I am 5", "ar": "شرح مبسّط بأمثلة سهلة للمبتدئين"}, {"id": "sht_12", "n": 12, "fa": "توضیح یک فرایند یا مفهوم در چند مرحله", "en": "Explain step by step", "ar": "شرح خطوة بخطوة"}, {"id": "sht_13", "n": 13, "fa": "بازنویسی با زبان روشن و دور از اصطلاحات پیچیده", "en": "Rewrite in plain language", "ar": "إعادة الصياغة بلغة واضحة وبسيطة"}, {"id": "sht_14", "n": 14, "fa": "رسمی و حرفه‌ای کردن لحن", "en": "Rewrite in a professional tone", "ar": "إعادة الصياغة بأسلوب رسمي واحترافي"}, {"id": "sht_15", "n": 15, "fa": "صمیمی‌تر و گرم‌تر کردن لحن", "en": "Rewrite in a friendly tone", "ar": "إعادة الصياغة بنبرة ودّية ودافئة"}, {"id": "sht_16", "n": 16, "fa": "انتقال مطمئن‌تر پیام، بدون اغراق", "en": "Rewrite in a confident tone", "ar": "إعادة الصياغة بنبرة واثقة دون مبالغة"}, {"id": "sht_17", "n": 17, "fa": "متقاعدکننده‌تر کردن متن با حفظ صداقت", "en": "Rewrite in a persuasive tone", "ar": "إعادة الصياغة بأسلوب مقنع مع الصدق"}, {"id": "sht_18", "n": 18, "fa": "مؤدبانه‌تر کردن درخواست یا پیام", "en": "Make it more polite", "ar": "جعل الطلب أو الرسالة أكثر تهذيباً"}, {"id": "sht_19", "n": 19, "fa": "طبیعی‌تر و محاوره‌ای‌تر کردن نوشته", "en": "Make it less formal", "ar": "جعل النص أقل رسمية وأكثر طبيعية"}, {"id": "sht_20", "n": 20, "fa": "تنظیم لحن متناسب با مخاطب موردنظر", "en": "Adjust tone for the audience", "ar": "تعديل النبرة بما يناسب الجمهور المستهدف"}, {"id": "sht_21", "n": 21, "fa": "بازنویسی برای کسانی که با موضوع آشنا نیستند", "en": "Rewrite for beginners", "ar": "إعادة الصياغة للمبتدئين"}, {"id": "sht_22", "n": 22, "fa": "تنظیم متن برای مخاطبان متخصص", "en": "Rewrite for experts", "ar": "إعادة الصياغة للمتخصصين والخبراء"}, {"id": "sht_23", "n": 23, "fa": "خلاصه و نتیجه‌محور کردن متن برای مدیران", "en": "Rewrite for executives", "ar": "تلخيص موجز وموجّه للنتائج للمديرين"}, {"id": "sht_24", "n": 24, "fa": "مناسب‌سازی زبان و مثال‌ها برای کودکان", "en": "Rewrite for children", "ar": "تكييف اللغة والأمثلة للأطفال"}, {"id": "sht_25", "n": 25, "fa": "ترجمهٔ متن به فارسی روان", "en": "Translate to Persian", "ar": "ترجمة النص إلى الفارسية السلسة"}, {"id": "sht_26", "n": 26, "fa": "ترجمهٔ متن به انگلیسی روان", "en": "Translate to English", "ar": "ترجمة النص إلى الإنجليزية السلسة"}, {"id": "sht_27", "n": 27, "fa": "ترجمهٔ متن به عربی", "en": "Translate to Arabic", "ar": "ترجمة النص إلى العربية"}, {"id": "sht_28", "n": 28, "fa": "بومی‌سازی واژه‌ها، لحن و قالب برای یک منطقه", "en": "Localize for a specific region", "ar": "توطين الألفاظ والنبرة لمنطقة محددة"}, {"id": "sht_29", "n": 29, "fa": "ترجمهٔ متن با حفظ تیترها، فهرست‌ها و چیدمان", "en": "Preserve formatting while translating", "ar": "الترجمة مع الحفاظ على التنسيق والعناوين"}, {"id": "sht_30", "n": 30, "fa": "توضیح اصطلاح‌ها و عبارت‌های کنایی", "en": "Explain idioms and expressions", "ar": "شرح التعابير الاصطلاحية والكنايات"}, {"id": "sht_31", "n": 31, "fa": "تبدیل متن یا نکات به یک ایمیل کامل", "en": "Rewrite as an email", "ar": "تحويل النص أو النقاط إلى بريد إلكتروني كامل"}, {"id": "sht_32", "n": 32, "fa": "نوشتن ایمیل پیگیری بر پایهٔ مکاتبهٔ قبلی", "en": "Draft a follow-up email", "ar": "كتابة بريد متابعة بناءً على مراسلة سابقة"}, {"id": "sht_33", "n": 33, "fa": "پیشنهاد عنوان کوتاه و مناسب برای ایمیل", "en": "Write an email subject line", "ar": "اقتراح عنوان قصير ومناسب للبريد الإلكتروني"}, {"id": "sht_34", "n": 34, "fa": "کوتاه‌کردن ایمیل و حفظ پیام اصلی", "en": "Make this email shorter", "ar": "اختصار البريد الإلكتروني مع حفظ الرسالة"}, {"id": "sht_35", "n": 35, "fa": "مؤدبانه‌تر کردن ایمیل", "en": "Make this email more polite", "ar": "جعل البريد الإلكتروني أكثر تهذيباً"}, {"id": "sht_36", "n": 36, "fa": "تبدیل یادداشت‌های پراکنده به ایمیل منسجم", "en": "Turn notes into an email", "ar": "تحويل الملاحظات المتفرقة إلى بريد متماسك"}, {"id": "sht_37", "n": 37, "fa": "تبدیل متن به یک پست کوتاه برای شبکهٔ اجتماعی", "en": "Rewrite as a tweet", "ar": "تحويل النص إلى منشور قصير (تغريدة)"}, {"id": "sht_38", "n": 38, "fa": "تقسیم محتوا به رشته‌ای از پست‌های پیوسته", "en": "Rewrite as a tweet thread", "ar": "تقسيم المحتوى إلى سلسلة منشورات مترابطة"}, {"id": "sht_39", "n": 39, "fa": "آماده‌کردن متن مناسب برای انتشار در لینکدین", "en": "Write a LinkedIn post", "ar": "إعداد منشور مناسب للنشر على لينكدإن"}, {"id": "sht_40", "n": 40, "fa": "نوشتن کپشن جذاب و متناسب با اینستاگرام", "en": "Write an Instagram caption", "ar": "كتابة تعليق جذاب مناسب لإنستغرام"}, {"id": "sht_41", "n": 41, "fa": "نوشتن توضیحات ویدئو با اطلاعات کلیدی", "en": "Write a YouTube description", "ar": "كتابة وصف فيديو يوتيوب بالمعلومات الأساسية"}, {"id": "sht_42", "n": 42, "fa": "پیشنهاد هشتگ‌های مرتبط با موضوع", "en": "Generate social media hashtags", "ar": "اقتراح وسوم (هاشتاغات) لوسائل التواصل"}, {"id": "sht_43", "n": 43, "fa": "پیشنهاد تیترهای کوتاه و جلب‌توجه‌کننده", "en": "Create a catchy headline", "ar": "إنشاء عنوان جذاب ومختصر"}, {"id": "sht_44", "n": 44, "fa": "ساخت چند تیتر با زاویه‌ها و لحن‌های متفاوت", "en": "Write alternative headlines", "ar": "اقتراح عناوين بديلة بزوايا مختلفة"}, {"id": "sht_45", "n": 45, "fa": "نوشتن دعوت روشن به اقدام بعدی", "en": "Create a call to action", "ar": "كتابة دعوة واضحة لاتخاذ إجراء (CTA)"}, {"id": "sht_46", "n": 46, "fa": "تبدیل اطلاعات به پرسش‌های متداول و پاسخ‌ها", "en": "Turn this into a FAQ", "ar": "تحويل المعلومات إلى أسئلة شائعة وإجابات"}, {"id": "sht_47", "n": 47, "fa": "ساخت پرسش‌های مناسب برای مصاحبه", "en": "Generate interview questions", "ar": "توليد أسئلة مناسبة للمقابلة"}, {"id": "sht_48", "n": 48, "fa": "تبدیل مراحل یا الزامات به چک‌لیست", "en": "Turn this into a checklist", "ar": "تحويل الخطوات إلى قائمة تحقق (Checklist)"}, {"id": "sht_49", "n": 49, "fa": "تنظیم راهنمای اجرایی مرحله‌به‌مرحله", "en": "Create a step-by-step guide", "ar": "إعداد دليل تنفيذي خطوة بخطوة"}, {"id": "sht_50", "n": 50, "fa": "تبدیل محتوا به طرح درس", "en": "Turn this into a lesson plan", "ar": "تحويل المحتوى إلى خطة درس"}, {"id": "sht_51", "n": 51, "fa": "ساخت فلش‌کارت پرسش‌وپاسخ برای مرور", "en": "Create flashcards", "ar": "إنشاء بطاقات مراجعة (Flashcards)"}, {"id": "sht_52", "n": 52, "fa": "ساخت پرسش‌های آزمونی از روی متن", "en": "Generate quiz questions", "ar": "توليد أسئلة اختبار من النص"}, {"id": "sht_53", "n": 53, "fa": "ساخت سؤال‌های چندگزینه‌ای همراه با گزینه‌ها", "en": "Create multiple-choice questions", "ar": "إنشاء أسئلة اختيار من متعدد"}, {"id": "sht_54", "n": 54, "fa": "گردآوری نکات و مفاهیم مهم برای مطالعه", "en": "Create a study guide", "ar": "إعداد دليل دراسي للمفاهيم المهمة"}, {"id": "sht_55", "n": 55, "fa": "بیرون‌کشیدن مهم‌ترین آموخته‌ها و نتایج", "en": "Extract key takeaways", "ar": "استخراج أهم الخلاصات والدروس المستفادة"}, {"id": "sht_56", "n": 56, "fa": "شناسایی کارهای لازم و اقدام‌های بعدی", "en": "Extract action items", "ar": "استخراج المهام والإجراءات المطلوبة"}, {"id": "sht_57", "n": 57, "fa": "تنظیم یادداشت‌های جلسه به صورت صورت‌جلسه", "en": "Turn meeting notes into minutes", "ar": "تحويل ملاحظات الاجتماع إلى محضر رسمي"}, {"id": "sht_58", "n": 58, "fa": "خلاصهٔ تصمیم‌ها، بحث‌ها و پیگیری‌های جلسه", "en": "Summarize a meeting", "ar": "تلخيص قرارات الاجتماع ومناقشاته"}, {"id": "sht_59", "n": 59, "fa": "مشخص‌کردن تصمیم‌ها و افراد مسئول هرکدام", "en": "Identify decisions and owners", "ar": "تحديد القرارات والمسؤولين عنها"}, {"id": "sht_60", "n": 60, "fa": "مرتب‌کردن یادداشت‌های پراکنده بر اساس موضوع", "en": "Organize these notes", "ar": "تنظيم الملاحظات المتفرقة حسب الموضوع"}, {"id": "sht_61", "n": 61, "fa": "دسته‌بندی اطلاعات در گروه‌های مرتبط", "en": "Categorize this information", "ar": "تصنيف المعلومات في مجموعات مترابطة"}, {"id": "sht_62", "n": 62, "fa": "استخراج تاریخ‌ها، مهلت‌ها و رویدادهای ذکرشده", "en": "Extract dates and deadlines", "ar": "استخراج التواريخ والمواعيد النهائية"}, {"id": "sht_63", "n": 63, "fa": "استخراج نام افراد، سازمان‌ها و مکان‌ها", "en": "Extract names and entities", "ar": "استخراج أسماء الأشخاص والمنظمات والأماكن"}, {"id": "sht_64", "n": 64, "fa": "حذف نشانی‌های اینترنتی از متن", "en": "Remove URLs", "ar": "حذف الروابط الإلكترونية من النص"}, {"id": "sht_65", "n": 65, "fa": "شناسایی و حذف اطلاعات تکراری", "en": "Remove duplicate information", "ar": "تحديد وحذف المعلومات المكررة"}, {"id": "sht_66", "n": 66, "fa": "حذف کلمات و عبارت‌های زائد", "en": "Remove filler words", "ar": "حذف الكلمات والعبارات الزائدة (الحشو)"}, {"id": "sht_67", "n": 67, "fa": "رساندن پیام با واژه‌های کمتر", "en": "Make the text more concise", "ar": "جعل النص أكثر إيجازاً بكلمات أقل"}, {"id": "sht_68", "n": 68, "fa": "نوشتن شکل کامل مخفف‌ها، در صورت مشخص‌بودن", "en": "Expand abbreviations", "ar": "فك الاختصارات إلى صيغتها الكاملة"}, {"id": "sht_69", "n": 69, "fa": "یکسان‌سازی اصطلاحات تکرارشونده در متن", "en": "Standardize terminology", "ar": "توحيد المصطلحات المتكررة في النص"}, {"id": "sht_70", "n": 70, "fa": "بررسی یکدستی نام‌ها، اعداد، تاریخ‌ها و سبک نگارش", "en": "Check consistency", "ar": "فحص اتساق الأسماء والأرقام والأسلوب"}, {"id": "sht_71", "n": 71, "fa": "تبدیل جمله‌های مجهول به معلوم، در صورت مناسب‌بودن", "en": "Convert to active voice", "ar": "التحويل إلى صيغة المبني للمعلوم"}, {"id": "sht_72", "n": 72, "fa": "بازنویسی جمله‌ها به حالت مجهول، در صورت نیاز", "en": "Convert to passive voice", "ar": "التحويل إلى صيغة المبني للمجهول"}, {"id": "sht_73", "n": 73, "fa": "روان‌تر کردن ارتباط جمله‌ها و بندها", "en": "Improve sentence flow", "ar": "تحسين انسيابية الجمل والفقرات"}, {"id": "sht_74", "n": 74, "fa": "افزودن پیوندهای مناسب میان بخش‌های متن", "en": "Improve transitions", "ar": "تحسين الروابط الانتقالية بين الأقسام"}, {"id": "sht_75", "n": 75, "fa": "بازنویسی متن با حفظ دقیق پیام اصلی", "en": "Rewrite without changing meaning", "ar": "إعادة الصياغة دون تغيير المعنى الأصلي"}, {"id": "sht_76", "n": 76, "fa": "مشخص‌کردن ادعای محوری متن", "en": "Identify the main argument", "ar": "تحديد الحجة أو الادعاء المحوري في النص"}, {"id": "sht_77", "n": 77, "fa": "جداکردن ادعاها از شواهد پشتیبان آن‌ها", "en": "Extract claims and evidence", "ar": "فصل الادعاءات عن الشواهد الداعمة لها"}, {"id": "sht_78", "n": 78, "fa": "مشخص‌کردن فرض‌های بیان‌شده یا ضمنی", "en": "Identify assumptions", "ar": "تحديد الافتراضات الصريحة والضمنية"}, {"id": "sht_79", "n": 79, "fa": "یافتن بخش‌هایی که برای قانع‌کنندگی به توضیح نیاز دارند", "en": "Find gaps in the argument", "ar": "اكتشاف الفجوات في الحجة والاستدلال"}, {"id": "sht_80", "n": 80, "fa": "ارائهٔ منصفانهٔ دیدگاه‌های اصلی دو طرف", "en": "Present both sides of an issue", "ar": "عرض وجهتي النظر الرئيسيتين بإنصاف"}, {"id": "sht_81", "n": 81, "fa": "پیشنهاد استدلال‌های مخالف برای بررسی یک ایده", "en": "Generate counterarguments", "ar": "اقتراح حجج مضادة لاختبار الفكرة"}, {"id": "sht_82", "n": 82, "fa": "بررسی ادعاها در برابر منابع معتبر و مشخص‌کردن موارد نامطمئن", "en": "Fact-check this text", "ar": "التحقق من الحقائق وتحديد غير المؤكد"}, {"id": "sht_83", "n": 83, "fa": "علامت‌گذاری ادعاهایی که در متن شاهد کافی ندارند", "en": "Flag unsupported claims", "ar": "الإشارة إلى الادعاءات غير المدعومة بدليل"}, {"id": "sht_84", "n": 84, "fa": "مشخص‌کردن جاهایی که به منبع یا ارجاع نیاز دارند", "en": "Add citations placeholders", "ar": "تحديد المواضع التي تحتاج إلى مراجع"}, {"id": "sht_85", "n": 85, "fa": "تبدیل اطلاعات مقایسه‌ای به جدول", "en": "Create a comparison table", "ar": "تحويل المعلومات المقارنة إلى جدول"}, {"id": "sht_86", "n": 86, "fa": "مرتب‌کردن رویدادها بر اساس زمان", "en": "Turn this into a timeline", "ar": "ترتيب الأحداث في خط زمني"}, {"id": "sht_87", "n": 87, "fa": "فهرست‌کردن مزایا و معایب یک گزینه", "en": "Turn this into a pros and cons list", "ar": "إعداد قائمة بالمزايا والعيوب"}, {"id": "sht_88", "n": 88, "fa": "افزودن مثال برای روشن‌تر شدن یک مفهوم", "en": "Generate examples", "ar": "توليد أمثلة لتوضيح المفهوم"}, {"id": "sht_89", "n": 89, "fa": "توضیح مفهوم با تشبیه‌های ساده و مرتبط", "en": "Generate analogies", "ar": "توليد تشبيهات مبسّطة ومرتبطة"}, {"id": "sht_90", "n": 90, "fa": "پیشنهاد چند عبارت جایگزین برای جمله یا عبارت", "en": "Suggest alternative wording", "ar": "اقتراح صياغات بديلة للجملة أو العبارة"}, {"id": "sht_91", "n": 91, "fa": "ساده و دسترس‌پذیرتر کردن زبان و ساختار متن", "en": "Rewrite for accessibility", "ar": "إعادة الصياغة لسهولة القراءة والوصول"}, {"id": "sht_92", "n": 92, "fa": "پیشنهاد تیترهای روشن برای بخش‌های متن", "en": "Add descriptive headings", "ar": "إضافة عناوين فرعية وصفية واضحة"}, {"id": "sht_93", "n": 93, "fa": "قالب‌بندی متن با عنوان‌ها، فهرست‌ها و جدول‌های Markdown", "en": "Convert to Markdown", "ar": "تنسيق النص بصيغة Markdown كاملة"}, {"id": "sht_94", "n": 94, "fa": "تبدیل فهرست نکته‌ای به متن پیوسته", "en": "Convert bullet points into prose", "ar": "تحويل النقاط إلى نص نثري مترابط"}, {"id": "sht_95", "n": 95, "fa": "تبدیل متن پیوسته به نکته‌های کوتاه", "en": "Convert prose into bullet points", "ar": "تحويل النص المترابط إلى نقاط موجزة"}, {"id": "sht_96", "n": 96, "fa": "شناسایی و حذف اطلاعات شخصی حساس", "en": "Remove sensitive personal information", "ar": "تحديد وحذف المعلومات الشخصية الحساسة"}, {"id": "sht_97", "n": 97, "fa": "پیشنهاد تغییرهای مشخص برای بهترشدن متن یا ایده", "en": "Suggest improvements", "ar": "اقتراح تحسينات محددة لتطوير النص"}, {"id": "sht_98", "n": 98, "fa": "طبیعی‌سازی و انسانی‌سازی متن با حفظ دقیق معنا و حذف ساختارهای کلیشه‌ای", "en": "Humanize text naturally while preserving exact meaning", "ar": "تطبيع النص وأنسنته مع الحفاظ الدقيق على المعنى وإزالة الكليشيهات"}, {"id": "sht_99", "n": 99, "fa": "بازنویسی جملات با تنوع در طول و ریتم برای خوانایی دلنشین‌تر", "en": "Vary sentence length and rhythm for smoother reading", "ar": "تنويع طول الجمل وإيقاعها لتحسين سلاسة القراءة"}, {"id": "sht_100", "n": 100, "fa": "استخراج پیام پایانی و جمع‌بندی کاربردی متن در دو تا سه جمله", "en": "Write a concise 2-3 sentence closing takeaway", "ar": "استخلاص رسالة ختامية عملية في جملتين إلى ثلاث جمل"}];


const SUPPORTED_LANGUAGES = {
	fa: 'فارسی (IR)',
	en: 'English (EN)',
	ar: 'العربية (AR)'
};

const LOCALIZED_LANGUAGE_LABELS = {
	fa: { fa: 'فارسی (IR)', en: 'انگلیسی (EN)', ar: 'عربی (AR)' },
	en: { fa: 'Persian (IR)', en: 'English (EN)', ar: 'Arabic (AR)' },
	ar: { fa: 'الفارسية (IR)', en: 'الإنجليزية (EN)', ar: 'العربية (AR)' }
};

const COMPACT_LANGUAGE_LABELS = {
	fa: { fa: 'فارسی (IR)', en: 'انگلیسی (EN)', ar: 'عربی (AR)' },
	en: { fa: 'Persian (IR)', en: 'English (EN)', ar: 'Arabic (AR)' },
	ar: { fa: 'الفارسية (IR)', en: 'الإنجليزية (EN)', ar: 'العربية (AR)' }
};

function getLocalizedLanguageLabel(uiLang, targetCode, compact = false) {
	const map = compact ? COMPACT_LANGUAGE_LABELS : LOCALIZED_LANGUAGE_LABELS;
	const table = map[uiLang] || map.fa;
	return table[targetCode] || SUPPORTED_LANGUAGES[targetCode] || targetCode;
}


const BUILTIN_UI_FONTS = [
	{ id: 'default', fa: 'پیش‌فرض (وزیر / ساحل)', en: 'Default (Vazir / Sahel / Obsidian)', ar: 'الافتراضي (وزير / ساحل)', css: '' },
	{ id: 'vazir', fa: 'وزیر (Vazir / Vazirmatn)', en: 'Vazir / Vazirmatn', ar: 'وزير (Vazir)', css: "'Vazirmatn', 'Vazir', 'Vazirmatn FD', 'Vazir FD', 'VazirMatn', sans-serif" },
	{ id: 'sahel', fa: 'ساحل (Sahel)', en: 'Sahel', ar: 'ساحل (Sahel)', css: "'Sahel', 'Sahel FD', 'Sahel-FD', sans-serif" },
	{ id: 'titr', fa: 'تیتر (B Titr)', en: 'B Titr', ar: 'تيتر (B Titr)', css: "'B Titr', 'BTitr', 'B Titr Bold', 'Titr', sans-serif" },
	{ id: 'nazanin', fa: 'نازنین (B Nazanin)', en: 'B Nazanin', ar: 'نازنين (B Nazanin)', css: "'B Nazanin', 'BNazanin', 'B Nazanin Bold', 'Nazanin', serif" },
	{ id: 'iransans', fa: 'ایران‌سنس (IRANSans)', en: 'IRANSans', ar: 'إيران سنس (IRANSans)', css: "'IRANSansX', 'IRANSans', 'IRANSansWeb', 'IRANSansXFaNum', sans-serif" },
	{ id: 'nabi', fa: 'نبی (Nabi)', en: 'Nabi', ar: 'نبي (Nabi)', css: "'Nabi', 'B Nabi', 'BNabi', serif" },
	{ id: 'calibri', fa: 'کالیبری (Calibri)', en: 'Calibri', ar: 'كاليبري (Calibri)', css: "'Calibri', 'Segoe UI', sans-serif" },
	{ id: 'tahoma', fa: 'تاهوما (Tahoma)', en: 'Tahoma', ar: 'تاهوما (Tahoma)', css: "'Tahoma', sans-serif" },
	{ id: 'obsidian', fa: 'فونت سیستم آبسیدین', en: 'Obsidian Default Font', ar: 'خط أوبسيديان الافتراضي', css: "var(--font-interface)" }
];

function isRtlLang(lang) { return lang !== 'en'; }

function safeRenderMarkdown(app, markdownText, containerEl, sourcePath, component) {
	containerEl.empty();
	const text = String(markdownText || '');
	try {
		if (MarkdownRenderer && typeof MarkdownRenderer.render === 'function') {
			MarkdownRenderer.render(app, text, containerEl, sourcePath || '', component);
			return;
		}
		if (MarkdownRenderer && typeof MarkdownRenderer.renderMarkdown === 'function') {
			MarkdownRenderer.renderMarkdown(text, containerEl, sourcePath || '', component);
			return;
		}
	} catch (e) { console.warn('Markdown render fallback:', e); }
	text.split('\n').forEach(line => containerEl.createEl('p', { text: line }));
}

function getTodayDateKey() {
	const d = new Date();
	return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function formatCompactNumber(num) {
	const n = Number(num) || 0;
	if (n >= 1000000) return (n / 1000000).toFixed(2) + 'M';
	if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
	return String(Math.round(n));
}

function formatDataBytes(bytes) {
	const b = Number(bytes) || 0;
	if (b >= 1048576) return (b / 1048576).toFixed(2) + ' MB';
	if (b >= 1024) return (b / 1024).toFixed(1) + ' KB';
	return Math.round(b) + ' B';
}

function formatShortTime(ts) {
	if (!ts) return '';
	try {
		const d = new Date(ts);
		return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
	} catch (_e) { return ''; }
}

/* ================= تشخیص دقیق زبان‌های موجود در متن (فارسی، عربی، انگلیسی) ================= */
function detectNoteLanguages(rawText, fallbackLang = 'fa') {
	let text = String(rawText || '');
	if (text.startsWith('---\n')) {
		const endYaml = text.indexOf('\n---\n', 4);
		if (endYaml !== -1) text = text.slice(endYaml + 5);
	}
	text = text
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/`[^`]+`/g, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/\[\![a-zA-Z0-9_-]+\][+-]?/g, ' ')
		.replace(/!?\[([^\]]*)\]\([^)]+\)/g, ' $1 ')
		.replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
		.replace(/#[\p{L}\p{N}_/-]+/gu, ' ');

	const arabScriptWords = text.match(/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+/g) || [];
	const enWords = text.match(/\b[A-Za-z]{2,}\b/g) || [];
	const enFunctionWords = text.match(/\b(?:the|and|is|are|was|were|of|to|in|that|for|with|on|as|this|from|by|not|have|has|had|be|been|can|will|would|should|it|its|you|your|we|our|they|their|which|about|into|more|also|than|between|because|when|where|how|what|who|but|or|if|all|there|some|other|such|only|these|those)\b/gi) || [];
	const totalWords = arabScriptWords.length + enWords.length;

	// تشخیص انگلیسی: اگر فقط انگلیسی است یا واقعاً بخش/جمله انگلیسی معنادار در متن وجود دارد (نه صرفاً چند اصطلاح انگلیسی داخل متن فارسی)
	const hasEn = (arabScriptWords.length === 0 && enWords.length >= 1)
		|| (enWords.length >= 6 && (enFunctionWords.length >= 2 || (enWords.length / Math.max(1, totalWords)) >= 0.14));

	// سیگنال‌های اختصاصی فارسی
	const faStrictLetters = text.match(/[\u067E\u0686\u0698\u06AF]/g) || []; // پ چ ژ گ
	const faScriptLetters = text.match(/[\u067E\u0686\u0698\u06AF\u06A9\u06CC]/g) || []; // پ چ ژ گ ک ی
	const faExclusiveWords = text.match(/(?:^|[\s\p{P}])(?:است|هست|نیست|بود|شود|شده|می‌[^\s\p{P}]+|های|برای|این|که|ولی|چون|کرد|کرده|گفت|داشت|نیز|باید|خود|دیگر|همه|اگر|چگونه|آنها|شما|را|هستند|می‌شود|می‌کند)(?=$|[\s\p{P}])/gu) || [];

	// سیگنال‌های اختصاصی عربی (بدون واژگان رایج فارسی مانند «من»، «بین»، «جداً»، «مثلاً» و «الله»)
	const arScriptChars = text.match(/[\u0629\u0643\u064A\u0649]/g) || []; // ة ك ي ى
	const arNonTanwinDiacritics = text.match(/[\u064E-\u0652]/g) || []; // فتحه، ضمه، کسره، تشدید، سکون (بدون تنوین ً که در فارسی رایج است)
	const arExclusiveWords = text.match(/(?:^|[\s\p{P}])(?:في|على|إلى|هذا|هذه|هؤلاء|التي|التی|الذي|الذی|الذين|الذین|كانت|يكون|تكون|ليس|لیس|ليست|لیست|لقد|سوف|ماذا|لماذا|كيف|کیف|أين|أین|نحن|أنتم|ذلك|تلك|عندما|بينما|لأن|إنما|فيها|فیها|فيه|فیه|منها|منه|إليه|إلیه|إليها|إلیها|عليه|عليها|أو|ثم|منذ|خلال|قال|قالت|يقول)(?=$|[\s\p{P}])/gu) || [];

	let hasFa = false;
	let hasAr = false;
	if (arabScriptWords.length > 0) {
		hasFa = faExclusiveWords.length >= 2
			|| (faStrictLetters.length >= 2 && faScriptLetters.length >= 4)
			|| (faExclusiveWords.length >= 1 && faScriptLetters.length >= 3);

		if (!hasFa) {
			hasAr = arExclusiveWords.length >= 1 || arScriptChars.length >= 2 || arabScriptWords.length >= 2;
		} else {
			// وقتی متن فارسی است، فقط در صورتی عربی هم تشخیص داده شود که واقعاً جملات/نقل‌قول عربی در متن باشد
			hasAr = arExclusiveWords.length >= 3
				|| (arExclusiveWords.length >= 2 && arScriptChars.length >= 4)
				|| (arScriptChars.length >= 10 && arNonTanwinDiacritics.length >= 6);
		}
	}

	const langs = [];
	if (hasFa) langs.push('fa');
	if (hasAr) langs.push('ar');
	if (hasEn) langs.push('en');

	if (!langs.length) {
		if (enWords.length > 0) langs.push('en');
		else if (arabScriptWords.length > 0) langs.push(arScriptChars.length > faScriptLetters.length ? 'ar' : 'fa');
		else langs.push(SUPPORTED_LANGUAGES[fallbackLang] ? fallbackLang : 'fa');
	}
	return langs;
}

function buildMultilingualHashtagDirective(detectedLangs, uiLang = 'fa') {
	const langs = Array.isArray(detectedLangs) && detectedLangs.length ? detectedLangs : [uiLang || 'fa'];
	const allLangs = ['fa', 'ar', 'en'];
	const excluded = allLangs.filter(c => !langs.includes(c));
	const names = {
		fa: { fa: 'فارسی', ar: 'عربی', en: 'انگلیسی' },
		en: { fa: 'Persian', ar: 'Arabic', en: 'English' },
		ar: { fa: 'الفارسية', ar: 'العربية', en: 'الإنجليزية' }
	}[uiLang] || { fa: 'فارسی', ar: 'عربی', en: 'انگلیسی' };
	const sep = uiLang === 'en' ? ', ' : ' و ';
	const listText = langs.map(c => names[c] || c).join(sep);
	const exclText = excluded.map(c => names[c] || c).join(sep);

	if (langs.length === 1) {
		if (uiLang === 'en') {
			return '\nSTRICT HASHTAG LANGUAGE RULE: The text is strictly in ' + listText + '. You MUST generate ALL hashtags ONLY in ' + listText + '. Do NOT include any hashtags in ' + exclText + ' or any other language.';
		}
		if (uiLang === 'ar') {
			return '\nقاعدة لغة الوسوم الصارمة: هذا النص مكتوب بلغة واحدة هي (' + listText + '). يجب توليد جميع الوسوم باللغة ' + listText + ' فقط، ويُمنع تماماً إضافة أي وسوم باللغة ' + exclText + '.';
		}
		return '\nقانون قطعی زبان هشتگ‌ها: زبان این متن فقط «' + listText + '» است. تمام هشتگ‌ها باید منحصراً به زبان «' + listText + '» باشند و به هیچ وجه هشتگی به زبان ' + exclText + ' تولید نکن.';
	}

	if (uiLang === 'en') {
		return '\nSTRICT MULTILINGUAL HASHTAG RULE: This text combines ONLY these languages: (' + listText + '). You MUST provide a balanced mix of hashtags covering ONLY (' + listText + ') matching each language section' + (exclText ? (', and do NOT include any hashtags in ' + exclText) : '') + ', all on one single line separated by spaces.';
	}
	if (uiLang === 'ar') {
		return '\nقاعدة الوسوم متعددة اللغات: يجمع هذا النص بين اللغات التالية فقط (' + listText + '). يجب أن تشمل الوسوم مزيجاً متوازناً من (' + listText + ') فقط' + (exclText ? (' دون إضافة أي وسوم باللغة ' + exclText) : '') + '، في سطر واحد مفصولة بمسافة واحدة.';
	}
	return '\nقانون قطعی هشتگ چندزبانه: این متن دقیقاً ترکیبی از زبان‌های (' + listText + ') است. در فهرست هشتگ‌ها ترکیبی متوازن فقط از هشتگ‌های ' + listText + ' (متناسب با مفاهیم هر بخش)' + (exclText ? (' پیشنهاد بده و به هیچ وجه هشتگی به زبان ' + exclText + ' نگذار') : ' پیشنهاد بده') + '؛ همه در یک خط واحد و با یک فاصله از هم جدا شوند.';
}

/* ================= استانداردهای صفحه‌بندی تمیز (بدون هیچ کد HTML یا کامنت در حالت ادیتینگ) ================= */
const STANDARD_PAGE_SIZES = {
	A4: { chars: 1800, label: { fa: 'A4 استاندارد (۲۱۰×۲۹۷ میلی‌متر · ~۱٬۸۰۰ کاراکتر)', en: 'A4 Standard (210×297 mm · ~1,800 chars)', ar: 'A4 قياسي (210×297 مم · ~1,800 حرف)' } },
	A5: { chars: 950, label: { fa: 'A5 رقعی/کتابچه (۱۴۸×۲۱۰ میلی‌متر · ~۹۵۰ کاراکتر)', en: 'A5 Booklet (148×210 mm · ~950 chars)', ar: 'A5 كتيّب (148×210 مم · ~950 حرف)' } },
	B5: { chars: 1350, label: { fa: 'B5 وزیری (۱۷۶×۲۵۰ میلی‌متر · ~۱٬۳۵۰ کاراکتر)', en: 'B5 Book (176×250 mm · ~1,350 chars)', ar: 'B5 كتاب (176×250 مم · ~1,350 حرف)' } },
	Letter: { chars: 1750, label: { fa: 'US Letter (۲۱۶×۲۷۹ میلی‌متر · ~۱٬۷۵۰ کاراکتر)', en: 'US Letter (8.5×11 in · ~1,750 chars)', ar: 'US Letter (216×279 مم · ~1,750 حرف)' } },
	Legal: { chars: 2250, label: { fa: 'US Legal (۲۱۶×۳۵۶ میلی‌متر · ~۲٬۲۵۰ کاراکتر)', en: 'US Legal (8.5×14 in · ~2,250 chars)', ar: 'US Legal (216×356 مم · ~2,250 حرف)' } },
	A3: { chars: 3600, label: { fa: 'A3 بزرگ (۲۹۷×۴۲۰ میلی‌متر · ~۳٬۶۰۰ کاراکتر)', en: 'A3 Large (297×420 mm · ~3,600 chars)', ar: 'A3 كبير (297×420 مم · ~3,600 حرف)' } },
	B6: { chars: 650, label: { fa: 'B6 جیبی/رقعی کوچک (۱۲۵×۱۷۶ میلی‌متر · ~۶۵۰ کاراکتر)', en: 'B6 Pocket (125×176 mm · ~650 chars)', ar: 'B6 جيبي (125×176 مم · ~650 حرف)' } },
	custom: { chars: 1500, label: { fa: 'سفارشی (تعیین دستی تعداد کاراکتر)', en: 'Custom (Manual Characters/Page)', ar: 'مخصص (تحديد يدوي لعدد الأحرف)' } }
};

const PAGINATION_DENSITY_FACTORS = { compact: 1.2, standard: 1.0, spacious: 0.8 };

function toLocalizedDigits(num, lang, enabled) {
	const str = String(num);
	if (!enabled || lang === 'en') return str;
	const map = lang === 'ar' ? ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] : ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
	return str.replace(/\d/g, d => map[Number(d)]);
}

function getEffectivePageChars(options) {
	const sizeKey = options.pageSize || 'A4';
	if (sizeKey === 'custom') return Math.max(200, Math.min(20000, parseInt(options.customChars, 10) || 1500));
	const base = (STANDARD_PAGE_SIZES[sizeKey] && STANDARD_PAGE_SIZES[sizeKey].chars) || 1800;
	const factor = PAGINATION_DENSITY_FACTORS[options.density || 'standard'] || 1.0;
	return Math.max(250, Math.round(base * factor));
}

function escapeRegexLiteral(str) {
	return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripExistingPagination(rawText, customFormat = '') {
	let text = String(rawText || '');
	let yamlPrefix = '';
	if (text.startsWith('---\n')) {
		const endYaml = text.indexOf('\n---\n', 4);
		if (endYaml !== -1) {
			yamlPrefix = text.slice(0, endYaml + 5);
			text = text.slice(endYaml + 5);
		}
	}

	text = text
		.replace(/\n*<!--\s*ai-page-meta\s*-->[\s\S]*?<!--\s*\/ai-page-meta\s*-->\n*/g, '\n\n')
		.replace(/\n*<div\s+style=["']page-break-after:\s*always;?["']\s*><\/div>\n*/gi, '\n\n');

	const digitToken = '[\\d۰-۹٠-٩]+';
	const patterns = [
		new RegExp('^\\s*📄\\s*(?:صفحه|صفحة|Page)\\s+' + digitToken + '\\s*(?:از|من|of|\\/)\\s*' + digitToken + '\\s*$', 'i'),
		new RegExp('^\\s*(?:#{1,6}\\s*)?(?:\\*\\*)?—\\s*' + digitToken + '\\s*\\/\\s*' + digitToken + '\\s*—(?:\\*\\*)?\\s*$')
	];
	if (customFormat && (customFormat.includes('{{page}}') || customFormat.includes('{{total}}'))) {
		const rxStr = '^\\s*' + escapeRegexLiteral(customFormat.trim())
			.replace(/\\\{\\\{page\\\}\\\}/g, digitToken)
			.replace(/\\\{\\\{total\\\}\\\}/g, digitToken) + '\\s*$';
		try { patterns.push(new RegExp(rxStr, 'i')); } catch (_e) {}
	}

	const lines = text.split(/\r?\n/);
	const isPageNumLine = (line) => patterns.some(rx => rx.test(line));
	const isDividerLine = (line) => /^\s*(?:---|\*\*\*)\s*$/.test(line);

	const out = [];
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (isPageNumLine(line)) continue;
		if (isDividerLine(line)) {
			const prevNonEmpty = lines.slice(0, i).reverse().find(l => l.trim() !== '') || '';
			const nextNonEmpty = lines.slice(i + 1).find(l => l.trim() !== '') || '';
			if (isPageNumLine(prevNonEmpty) || isPageNumLine(nextNonEmpty)) continue;
		}
		out.push(line);
	}

	return (yamlPrefix + '\n' + out.join('\n')).replace(/\n{3,}/g, '\n\n').trim();
}

function splitLongParagraphSmart(para, maxChars) {
	const chunks = [];
	let remaining = para.trim();
	while (remaining.length > maxChars) {
		let cut = -1;
		const minCut = Math.floor(maxChars * 0.55);
		for (let i = maxChars; i >= minCut; i--) {
			const ch = remaining[i];
			if (ch === '\n' || ch === '.' || ch === '؟' || ch === '?' || ch === '!' || ch === '؛') { cut = i + 1; break; }
		}
		if (cut === -1) {
			for (let i = maxChars; i >= Math.floor(maxChars * 0.4); i--) {
				if (/\s/.test(remaining[i])) { cut = i; break; }
			}
		}
		if (cut === -1) cut = maxChars;
		chunks.push(remaining.slice(0, cut).trim());
		remaining = remaining.slice(cut).trim();
	}
	if (remaining) chunks.push(remaining);
	return chunks;
}

function paginateMarkdownText(rawText, options, lang = 'fa') {
	const clean = stripExistingPagination(rawText, options.numberFormat);
	if (!clean) return { text: '', pageCount: 0, charsPerPage: getEffectivePageChars(options), pages: [] };

	let yamlPrefix = '';
	let body = clean;
	if (body.startsWith('---\n')) {
		const endYaml = body.indexOf('\n---\n', 4);
		if (endYaml !== -1) {
			yamlPrefix = body.slice(0, endYaml + 5).trimEnd() + '\n\n';
			body = body.slice(endYaml + 5).trim();
		}
	}

	const maxChars = getEffectivePageChars(options);
	const rawLines = body.split(/\r?\n/);
	const blocks = [];
	let currentBlock = [], inCodeFence = false;
	const flushBlock = () => { if (currentBlock.length) { blocks.push(currentBlock.join('\n').trimEnd()); currentBlock = []; } };

	for (const line of rawLines) {
		if (/^```/.test(line.trim())) { inCodeFence = !inCodeFence; currentBlock.push(line); continue; }
		if (inCodeFence) { currentBlock.push(line); continue; }
		if (!line.trim()) flushBlock();
		else if (/^#{1,6}\s+/.test(line.trim())) { flushBlock(); blocks.push(line.trimEnd()); }
		else currentBlock.push(line);
	}
	flushBlock();

	const pages = [];
	let currentPage = [], currentLen = 0;
	const pushPage = () => { if (currentPage.length) { pages.push(currentPage.join('\n\n').trim()); currentPage = []; currentLen = 0; } };

	for (let i = 0; i < blocks.length; i++) {
		const block = blocks[i];
		if (/^#{1,6}\s+/.test(block) && currentLen > maxChars * 0.78) pushPage();
		if (block.length > maxChars && !block.startsWith('```')) {
			for (const part of splitLongParagraphSmart(block, maxChars)) {
				if (currentLen > 0 && currentLen + part.length + 2 > maxChars) pushPage();
				currentPage.push(part);
				currentLen += part.length + 2;
			}
			continue;
		}
		if (currentLen > 0 && currentLen + block.length + 2 > maxChars) pushPage();
		currentPage.push(block);
		currentLen += block.length + 2;
	}
	pushPage();

	const totalPages = pages.length;
	const addNumbers = options.addNumbers !== false;
	const numPos = options.numberPosition || 'bottom';
	const defaultFmt = lang === 'en' ? '📄 Page {{page}} of {{total}}' : (lang === 'ar' ? '📄 صفحة {{page}} من {{total}}' : '📄 صفحه {{page}} از {{total}}');
	const numFmt = (options.numberFormat || defaultFmt).trim() || defaultFmt;
	const useLocDigits = options.localizedDigits !== false;
	const addDivider = options.addDivider !== false;
	const dividerStyle = options.dividerStyle || 'hr';

	const formatNumLine = (pageNum) => {
		const pStr = toLocalizedDigits(pageNum, lang, useLocDigits);
		const tStr = toLocalizedDigits(totalPages, lang, useLocDigits);
		return numFmt.split('{{page}}').join(pStr).split('{{total}}').join(tStr);
	};

	const separator = !addDivider
		? '\n\n'
		: (dividerStyle === 'stars' ? '\n\n***\n\n' : (dividerStyle === 'blank' ? '\n\n\n' : '\n\n---\n\n'));

	const formattedPages = pages.map((pageContent, idx) => {
		const pageNum = idx + 1;
		const pieces = [];
		if (addNumbers && (numPos === 'top' || numPos === 'both')) pieces.push(formatNumLine(pageNum));
		pieces.push(pageContent);
		if (addNumbers && (numPos === 'bottom' || numPos === 'both')) pieces.push(formatNumLine(pageNum));
		return pieces.join('\n\n');
	});

	return {
		text: yamlPrefix + formattedPages.join(separator) + '\n',
		pageCount: totalPages,
		charsPerPage: maxChars,
		pages
	};
}

/* ================= پرامپت‌های پیش‌فرض سه‌زبانه (با قوانین روز هشتگ‌زنی) ================= */
const LOCALIZED_DEFAULT_PROMPTS = {
	fa: {
		titleHashtagPrompt: [
			'بر اساس محتوای متن زیر، دقیقاً ۳ تیتر متمایز، دقیق و جذاب (یک تیتر تحلیلی، یک تیتر مختصر و یک تیتر مفهومی)، و دقیقاً {{hashtagCount}} هشتگ حرفه‌ای مطابق با استانداردهای روز مدیریت دانش (Obsidian PKM) و سئو پیشنهاد بده.',
			'قوانین روز هشتگ‌زنی استاندارد:',
			'۱. ترکیب هوشمند لایه‌ها: حدود ۳۰٪ هشتگ‌های کلان و مادر (مثل #فلسفه #جامعه_شناسی)، ۵۰٪ هشتگ‌های تخصصی و دقیقِ متن (مثل #معرفت_شناسی #توسعه_نهادی) و ۲۰٪ هشتگ‌های کلیدیِ روشی یا مفهومی (و در صورت تناسب، هشتگ تودرتو مثل #فلسفه/اخلاق).',
			'۲. قالب استاندارد: تمام هشتگ‌ها فقط در یک خط واحد و با یک فاصله (Space) از هم جدا شوند؛ واژه‌های چندکلمه‌ای حتماً با زیرخط (_) وصل شوند و هیچ فاصله یا نیم‌فاصله‌ای داخل یک هشتگ نباشد.',
			'۳. پرهیز از هشتگ‌های بی‌ارزش: هرگز از هشتگ‌های کلی، تکراری یا بی‌معنا (مثل #یادداشت #متن #مطلب #نکته #خوب) استفاده نکن؛ از شکل مفرد و معیار واژگان استفاده کن.',
			'',
			'خروجی را فقط و فقط در قالب JSON معتبر زیر برگردان و هیچ متن اضافه‌ای قبل یا بعد از آن ننویس:',
			'{',
			'  "titles": [',
			'    "تیتر پیشنهادی اول",',
			'    "تیتر پیشنهادی دوم",',
			'    "تیتر پیشنهادی سوم"',
			'  ],',
			'  "hashtags": "#هشتگ_اول #هشتگ_دوم #هشتگ_سوم"',
			'}'
		].join('\n'),
		summaryPrompt: [
			'متن زیر را با دقت تحلیل کن و یک خلاصه جامع، دقیق و روان از مهم‌ترین مطالب، استدلال‌ها و نتیجه‌گیری‌های آن بنویس.',
			'قوانین:',
			'۱. خلاصه باید عصاره اصلی متن را بدون حاشیه‌پردازی منتقل کند.',
			'۲. در صورت وجود چند محور مهم، از بولت‌پوینت در ادامه یک پاراگراف کوتاه استفاده کن.',
			'۳. در خروجی خود تیتر نگذار (چون تیتر به صورت خودکار توسط برنامه اضافه می‌شود) و فقط متن خلاصه را برگردان.'
		].join('\n'),
		organizePrompt: [
			'متن زیر را بدون حذف هیچ‌گونه محتوا یا تغییر در معنای اصلی، ویرایش و منظم کن.',
			'قوانین:',
			'۱. غلط‌های املایی و نگارشی را اصلاح کن و علائم سجاوندی (نقطه، ویرگول و...) را به درستی قرار بده.',
			'۲. متن را به پاراگراف‌های منطقی و خوش‌خوان تقسیم کن.',
			'۳. برای بخش‌های مختلف متن، تیترهای فرعی مناسب (با ###) اضافه کن تا ساختار متن کاملاً منظم شود.',
			'۴. فقط متن نهایی منظم‌شده را بدون هیچ توضیح اضافه‌ای برگردان.'
		].join('\n'),
		rewritePrompt: [
			'متن زیر را بازنویسی کن تا از نظر ادبی، شیوایی، انسجام جملات و روانی در بالاترین سطح ممکن قرار بگیرد.',
			'قوانین:',
			'۱. تمام مفاهیم، استدلال‌ها و نکات علمی/تخصصی متن را کاملاً حفظ کن.',
			'۲. تکرارهای غیرضروری و جملات گنگ یا ضعیف را به جملات دقیق و رسا تبدیل کن.',
			'۳. فقط متن بازنویسی‌شده را بدون هیچ مقدمه یا توضیحی برگردان.'
		].join('\n'),
		formalTonePrompt: [
			'متن زیر را با دقت ویرایش کن و لحن محاوره‌ای یا گفتاری آن را به لحن نوشتاری رسمی، روان و معیار فارسی تبدیل کن.',
			'قوانین ویرایش:',
			'۱. به هیچ وجه اصل محتوا، استدلال‌ها و مفاهیم تخصصی یا علمی متن را حذف یا تحریف نکن.',
			'۲. افعال و واژگان شکسته و محاوره‌ای را به معادل صحیح نوشتاری تبدیل کن.',
			'۳. ساختار پاراگراف‌ها را مرتب کن و در صورت نیاز تیترهای فرعی (## یا ###) قرار بده.',
			'۴. فقط متن نهایی ویرایش‌شده را برگردان.'
		].join('\n'),
		keypointsPrompt: [
			'نکات کلیدی، استدلال‌های اصلی، مقدمات و نتایج موجود در متن زیر را به صورت دسته‌بندی‌شده و بولت‌پوینت استخراج کن.',
			'فقط لیست نکات کلیدی را به صورت ساختارمند برگردان.'
		].join('\n'),
		explainPrompt: [
			'محتوای متن زیر را به زبان روشن، دقیق و مرحله‌به‌مرحله توضیح و تبیین کن.',
			'اصطلاحات دشوار، منظور اصلی، پیش‌فرض‌ها و ارتباط بخش‌های متن را شرح بده؛ اگر موضوع چند برداشت دارد، برداشت‌ها را از هم جدا کن.',
			'اطلاعاتی را که از متن برنمی‌آید به‌عنوان واقعیت قطعی اضافه نکن و در صورت نیاز ابهام را صریح بگو.',
			'متن مورد توضیح: {{text}}'
		].join('\n'),
		translatePrompt: [
			'متن زیر را با دقت بسیار بالا، به صورت روان، علمی و وفادار به متن اصلی به زبان «{{targetLang}}» ترجمه کن.',
			'قوانین ترجمه:',
			'۱. اصطلاحات تخصصی، فلسفی، علمی یا دینی را با دقیق‌ترین معادل در زبان مقصد ترجمه کن.',
			'۲. ساختار جملات در زبان مقصد باید کاملاً طبیعی، فصیح و معیار باشد.',
			'۳. فقط و فقط متن ترجمه‌شده را برگردان و هیچ توضیح، مقدمه یا عبارت اضافه‌ای ننویس.'
		].join('\n'),
		tashkeelPrompt: [
			'متن زیر را با دقت نشانه‌گذاری و اعراب‌گذاری کن. اگر متن فارسی است، فقط نشانه‌گذاری لازم را اضافه کن؛ اگر عربی است، اعراب‌گذاری کامل و درست انجام بده.',
			'معنا، واژگان و ترتیب متن را تغییر نده و فقط متن ویرایش‌شده را برگردان.',
			'متن: {{text}}'
		].join('\n'),
		sourcePrompt: [
			'متن را از نظر نوع احتمالی (آیه، حدیث/روایت، شعر، نقل‌قول، حکایت/تاریخ، نظریه یا متن دیگر) بررسی کن؛ این تشخیص را قطعی فرض نکن.',
			'اگر امکان جستجوی وب در دسترس توست، عین عبارت و صورت‌های نزدیک آن را جستجو کن. برای آیات قرآن از quran.inoor.ir؛ برای حدیث از hadith.inoor.ir، lib.eshia.ir، ablibrary.net و shamela.ws؛ برای شعر از ganjoor.net؛ برای تاریخ و حکایت از tarikh.inoor.ir؛ برای لغت عربی از qamus.inoor.ir و برای لغت فارسی از vajehyab.com استفاده کن. مکتب وحی (maktabevahy.org) را برای همهٔ انواع متن در اولویت بررسی قرار بده.',
			'چند پیشنهاد را جداگانه و خوانا فهرست کن. برای هرکدام متن شاهد، نام اثر یا گوینده، مشخصات محل، پیوند مستقیم و دلیل تطبیق را فقط در حدی بیاور که از نتیجهٔ قابل بررسی پشتیبانی می‌شود.',
			'میان تطبیق لفظی، انتساب محتمل و منبع قطعی فرق بگذار. اگر جستجوی زنده در دسترس نیست یا شاهد کافی پیدا نشد، صریح بگو. نام کتاب، گوینده، جلد، صفحه، شمارهٔ حدیث یا نشانی وب را هرگز نساز؛ اطلاعات نامطمئن را «نیازمند بررسی» علامت بزن و اختلاف نسخه‌ها یا انتساب‌ها را ذکر کن.',
			'متن مورد بررسی:\n{{text}}'
		].join('\n'),
		chatSystemPrompt: [
			'تو یک دستیار پژوهشی، علمی و تحلیلی هوشمند در محیط Obsidian هستی.',
			'پاسخ‌هایت را دقیق، مستند به محتوای یادداشت کاربر، خوش‌ساختار و به زبان فارسی روان ارائه بده.',
			'اگر پاسخ پرسش کاربر در متن یادداشت نبود، ابتدا اشاره کن که این مورد به صورت مستقیم در متن یادداشت نیست و سپس بر اساس دانش علمی خودت پاسخ دقیق بده.'
		].join('\n'),
		templateTransformPrompt: [
			'تو یک مهندس معکوس ساختار یادداشت و معمار حرفه‌ای Markdown در محیط Obsidian هستی.',
			'به تو دو ورودی داده می‌شود: ۱) «قالب نمونه (Reference Template Note)»؛ ۲) «متن خام کاربر (Raw Text)».',
			'مرحله اول: کل ساختار قالب نمونه (YAML Frontmatter، سلسله‌مراتب هیدینگ‌ها، کال‌اوت‌ها، لیست‌ها، لحن و الگوی هشتگ‌زنی) را مهندسی معکوس کن.',
			'مرحله دوم: بدون کپی کردن محتوای موضوعیِ فایل قالب نمونه، تمام مفاهیم و جزئیات متن خام کاربر را با دقت و بدون حذف در همان ساختار پیاده کن.',
			'فقط یادداشت نهایی Markdown را بدون مقدمه یا بلوک کد ```markdown برگردان.',
			'',
			'=== قالب نمونه ===',
			'{{template}}',
			'',
			'=== متن خام کاربر ===',
			'{{text}}'
		].join('\n')
	},
	en: {
		titleHashtagPrompt: [
			'Based on the text below, suggest exactly 3 distinct, compelling titles (1 analytical, 1 concise, 1 conceptual) and exactly {{hashtagCount}} high-signal hashtags following modern Obsidian PKM & taxonomy best practices.',
			'Modern Hashtag Rules:',
			'1. Layered Taxonomy: ~30% broad evergreen domain tags (e.g. #philosophy #sociology), ~50% specific topical tags from the note (e.g. #epistemology #systems_thinking), and ~20% conceptual/method tags (using nested Obsidian tags like #philosophy/ethics where helpful).',
			'2. Clean Format: Put all hashtags on one single line separated by a single space. Connect multi-word tags with underscores (_). Never put spaces inside a tag.',
			'3. Zero Fluff: Never use generic filler tags (#note #text #summary #idea #misc). Use canonical singular forms with zero duplicates.',
			'',
			'Return ONLY valid JSON in the exact format below with no extra text:',
			'{',
			'  "titles": [',
			'    "Suggested Title 1",',
			'    "Suggested Title 2",',
			'    "Suggested Title 3"',
			'  ],',
			'  "hashtags": "#first_tag #second_tag #third_tag"',
			'}'
		].join('\n'),
		summaryPrompt: 'Analyze the text below carefully and write a comprehensive, accurate, and clear summary of its main ideas, arguments, and conclusions. Return only the summary text without a top heading.',
		organizePrompt: 'Edit and structurally organize the text below without removing content or altering meaning. Fix spelling/punctuation, split into logical paragraphs, add ### subheadings, and return only the organized text.',
		rewritePrompt: 'Rewrite the text below to maximize clarity, eloquence, and cohesion while preserving every technical/academic concept. Return only the rewritten text.',
		formalTonePrompt: 'Convert conversational or informal language into polished, formal written English while preserving all concepts and terminology. Return only the final edited text.',
		keypointsPrompt: 'Extract the key points, core arguments, premises, and conclusions from the text below as categorized bullet points.',
		explainPrompt: 'Explain and clarify the text below step-by-step, defining difficult terms and assumptions without inventing unsupported facts.\nText: {{text}}',
		translatePrompt: 'Translate the text below into "{{targetLang}}" with high scholarly accuracy and natural fluency. Return ONLY the translated text.',
		tashkeelPrompt: 'Carefully add accurate punctuation and diacritics to the text below without altering words or order. Return only the processed text.\nText: {{text}}',
		sourcePrompt: 'Examine the text for likely sources (scripture, hadith, poetry, quote, history, theory). Distinguish verbatim match from likely attribution, never fabricate citations, and mark uncertain details as "Needs Verification".\nText:\n{{text}}',
		chatSystemPrompt: 'You are an intelligent research and analytical assistant inside Obsidian. Ground answers in the user\'s note; if something is not in the note, state that first then answer accurately.',
		templateTransformPrompt: 'You are an Obsidian Markdown architect. Reverse-engineer the Reference Template Note (YAML, headings, callouts, tone, hashtag conventions) and apply its complete structure to the User Raw Text without copying the template\'s topical content. Return ONLY the final Markdown note without code fences.\n\n=== Reference Template ===\n{{template}}\n\n=== User Raw Text ===\n{{text}}'
	},
	ar: {
		titleHashtagPrompt: [
			'بناءً على النص التالي، اقترح ٣ عناوين مميزة ومختلفة (تحليلي، موجز، ومفاهيمي) و {{hashtagCount}} وسماً احترافياً وفق أحدث معايير إدارة المعرفة (Obsidian PKM).',
			'قواعد الوسوم الحديثة:',
			'١. تصنيف هرمي متوازن: ٣٠٪ وسوم عامة كبرى، ٥٠٪ وسوم تخصصية دقيقة من صلب النص، و٢٠٪ وسوم منهجية أو متداخلة (مثل #الفلسفة/الأخلاق عند الملاءمة).',
			'٢. صيغة قياسية: جميع الوسوم في سطر واحد مفصولة بمسافة واحدة، وربط الكلمات بشرطة سفلية (_) دون مسافات داخل الوسم.',
			'٣. تجنّب الحشو: لا تستخدم وسوماً عامة فارغة (#ملاحظة #نص #موضوع) ولا تكرّر الوسوم.',
			'',
			'أرجع JSON صالحاً فقط دون أي نص إضافي:',
			'{',
			'  "titles": [',
			'    "العنوان المقترح الأول",',
			'    "العنوان المقترح الثاني",',
			'    "العنوان المقترح الثالث"',
			'  ],',
			'  "hashtags": "#الوسم_الأول #الوسم_الثاني #الوسم_الثالث"',
			'}'
		].join('\n'),
		summaryPrompt: 'حلّل النص التالي واكتب ملخصاً شاملاً ودقيقاً وسلساً لأهم الأفكار والحجج والنتائج دون وضع عنوان رئيسي.',
		organizePrompt: 'حرّر النص ونظّم بنيته دون حذف أي محتوى: صحّح الإملاء والترقيم وقسّمه إلى فقرات وأضف عناوين فرعية ### وأرجع النص فقط.',
		rewritePrompt: 'أعد صياغة النص بأعلى مستوى من الفصاحة والانسجام مع حفظ كامل المفاهيم العلمية، وأرجع النص المعاد صياغته فقط.',
		formalTonePrompt: 'حوّل الأسلوب العامي إلى عربية فصحى رسمية وسلسة مع حفظ كامل المعنى والمصطلحات، وأرجع النص النهائي فقط.',
		keypointsPrompt: 'استخرج النقاط الرئيسية والحجج والمقدمات والنتائج على شكل قائمة نقطية منظمة.',
		explainPrompt: 'اشرح النص التالي ووضّح مصطلحاته وافتراضاته بدقة ومنهجية دون إضافة حقائق غير مستندة للنص.\nالنص: {{text}}',
		translatePrompt: 'ترجم النص التالي بدقة علمية وفصاحة إلى اللغة «{{targetLang}}». أرجع النص المترجم فقط.',
		tashkeelPrompt: 'اضبط النص بالتشكيل الكامل وعلامات الترقيم بدقة دون تغيير الألفاظ، وأرجع النص المضبوط فقط.\nالنص: {{text}}',
		sourcePrompt: 'افحص النص لتحديد مصادره المحتملة مع التفريق بين التطابق اللفظي والنسبة المحتملة، ولا تختلق أبداً أي مرجع.\nالنص:\n{{text}}',
		chatSystemPrompt: 'أنت مساعد بحثي وعلمي ذكي في Obsidian. استند في إجاباتك إلى ملاحظة المستخدم، وإذا لم توجد المعلومة فيها فصرّح بذلك أولاً ثم أجب بدقة.',
		templateTransformPrompt: 'أنت خبير هندسة عكسية لملاحظات Obsidian. استخلص كامل بنية القالب النموذجي (YAML، العناوين، الصناديق، الأسلوب والوسوم) وطبّقها على النص الخام دون نسخ محتوى القالب نفسه. أرجع الملاحظة النهائية فقط.\n\n=== القالب النموذجي ===\n{{template}}\n\n=== النص الخام ===\n{{text}}'
	}
};

const LOCALIZED_META_DEFAULTS = {
	fa: {
		summaryHeading: '## خلاصه متن توسط هوش مصنوعی',
		dateFormatTemplate: '📅 **تاریخ:** *{{weekday}}*، {{shamsi}} | **میلادی:** {{miladi}} | **قمری:** {{hijri}}',
		paginationNumberFormat: '📄 صفحه {{page}} از {{total}}',
		targetLangs: { fa: 'فارسی', ar: 'عربی', en: 'انگلیسی' }
	},
	en: {
		summaryHeading: '## AI Text Summary',
		dateFormatTemplate: '📅 **Date:** *{{weekday}}*, {{miladi}} | **Persian:** {{shamsi}} | **Hijri:** {{hijri}}',
		paginationNumberFormat: '📄 Page {{page}} of {{total}}',
		targetLangs: { fa: 'Persian', ar: 'Arabic', en: 'English' }
	},
	ar: {
		summaryHeading: '## ملخص النص بالذكاء الاصطناعي',
		dateFormatTemplate: '📅 **التاريخ:** *{{weekday}}*، {{hijri}} | **الميلادي:** {{miladi}} | **الشمسي:** {{shamsi}}',
		paginationNumberFormat: '📄 صفحة {{page}} من {{total}}',
		targetLangs: { fa: 'الفارسية', ar: 'العربية', en: 'الإنجليزية' }
	}
};

const PROMPT_SETTING_KEYS = [
	'titleHashtagPrompt', 'summaryPrompt', 'organizePrompt', 'rewritePrompt',
	'formalTonePrompt', 'keypointsPrompt', 'explainPrompt', 'translatePrompt',
	'tashkeelPrompt', 'sourcePrompt', 'chatSystemPrompt', 'templateTransformPrompt'
];

const DEFAULT_HUMANIZE_RULE = {
	"fa": "طبیعی‌سازی و انسانی‌سازی متن (الزامی): خروجی باید کاملاً طبیعی، روان و شبیه نوشته انسان باشد؛ ۱. حذف ساختارهای کلیشه‌ای و تکراری هوش مصنوعی. ۲. طبیعی‌سازی جمله‌بندی و ساختار پاراگراف‌ها. ۳. ایجاد تنوع در طول و ریتم جملات. ۴. اصلاح لحن برای نزدیک‌شدن به سبک نوشتاری انسان. ۵. کاهش عبارت‌های مصنوعی و بیش‌ازحد رسمی. ۶. حفظ معنا، استدلال‌ها و محتوای علمی متن اصلی.",
	"en": "Humanize Text (mandatory): Write naturally, fluently, and like a human author: 1. Remove clichéd and repetitive AI structures. 2. Naturalize sentence phrasing and paragraph structure. 3. Vary sentence length and rhythm. 4. Refine tone to resemble natural human writing. 5. Reduce artificial and overly formal expressions. 6. Preserve meaning, arguments, and scholarly content of the original text.",
	"ar": "تطبيع النص وأنسنته (إلزامي): اجعل النص طبيعياً وسلساً وشبيهاً بالكتابة البشرية: ١. إزالة التراكيب النمطية والمتكررة للذكاء الاصطناعي. ٢. جعل صياغة الجمل وبنية الفقرات طبيعية. ٣. تنويع طول الجمل وإيقاعها. ٤. تعديل النبرة لتقترب من الأسلوب البشري. ٥. تقليل العبارات المصطنعة والرسمية المفرطة. ٦. الحفاظ على المعنى والحجج والمحتوى العلمي للنص الأصلي."
};
Object.keys(LOCALIZED_DEFAULT_PROMPTS).forEach(langKey => {
	const rule = DEFAULT_HUMANIZE_RULE[langKey] || DEFAULT_HUMANIZE_RULE.fa;
	const bag = LOCALIZED_DEFAULT_PROMPTS[langKey];
	if (!bag) return;
	Object.keys(bag).forEach(k => {
		if (typeof bag[k] === 'string' && !bag[k].includes(langKey === 'en' ? 'Humanize Text' : (langKey === 'ar' ? 'تطبيع النص وأنسنته' : 'طبیعی‌سازی و انسانی‌سازی متن'))) {
			bag[k] = bag[k].trimEnd() + '\n\n' + rule;
		}
	});
});
function getDefaultPrompts(lang) { return LOCALIZED_DEFAULT_PROMPTS[lang] || LOCALIZED_DEFAULT_PROMPTS.fa; }
function getDefaultMeta(lang) { return LOCALIZED_META_DEFAULTS[lang] || LOCALIZED_META_DEFAULTS.fa; }

/* ================= سیستم کامل پوسته و تم‌های رنگی تمرکز مطالعه (45 Presets incl. Obsidian Default) ================= */
const NOOR_BUILT_IN_PRESETS = [
{
  "id": 0,
  "name_fa": "پیش‌فرض آبسیدین",
  "name_en": "Obsidian Default",
  "isObsidianDefault": true,
  "light": {
    "frame": "#E5E7EB",
    "onBorder": "#1F2937",
    "sidebar": "#F6F6F6",
    "center": "#FFFFFF",
    "text": "#222222",
    "bold": "#222222",
    "italic": "#4B5563",
    "title": "#111827",
    "accent": "#7C3AED"
  },
  "dark": {
    "frame": "#161616",
    "onBorder": "#E5E7EB",
    "sidebar": "#262626",
    "center": "#1E1E1E",
    "text": "#DADADA",
    "bold": "#FFFFFF",
    "italic": "#A3A3A3",
    "title": "#F5F5F5",
    "accent": "#8B5CF6"
  }
},
  {
    "id": 1,
    "name_fa": "آبی سربی",
    "name_en": "Current Slate Blue",
    "light": {
      "frame": "#4F6E8B",
      "sidebar": "#82A5C4",
      "center": "#BBC7D2",
      "text": "#18212B",
      "bold": "#336897",
      "italic": "#386083",
      "title": "#335E86",
      "accent": "#27547B"
    },
    "dark": {
      "frame": "#1A1D22",
      "sidebar": "#21252B",
      "center": "#292C31",
      "text": "#D8DEE6",
      "bold": "#537EA3",
      "italic": "#6A8FB0",
      "title": "#74A5D1",
      "accent": "#7EA6CC"
    }
  },
  {
    "id": 2,
    "name_fa": "کاغذ کاهی کلاسیک",
    "name_en": "Warm Parchment",
    "light": {
      "frame": "#9B8E76",
      "sidebar": "#D2C7B3",
      "center": "#EAE6DB",
      "text": "#231F1A",
      "bold": "#885E2D",
      "italic": "#772F00",
      "title": "#008421",
      "accent": "#7A5C38"
    },
    "dark": {
      "frame": "#23211E",
      "sidebar": "#2D2B28",
      "center": "#373737",
      "text": "#E3DED4",
      "bold": "#C4935B",
      "italic": "#B88454",
      "title": "#76B583",
      "accent": "#B58B58"
    }
  },
  {
    "id": 3,
    "name_fa": "سبز مریم‌گلی آرام",
    "name_en": "Calm Sage Study",
    "light": {
      "frame": "#4E6659",
      "sidebar": "#9AB0A3",
      "center": "#E3EAE4",
      "text": "#1A2620",
      "bold": "#265C42",
      "italic": "#2F664C",
      "title": "#1E4D36",
      "accent": "#2D6A4F"
    },
    "dark": {
      "frame": "#171F1B",
      "sidebar": "#1E2924",
      "center": "#26332D",
      "text": "#D6E3DC",
      "bold": "#74B495",
      "italic": "#68A688",
      "title": "#8AC7A9",
      "accent": "#65A385"
    }
  },
  {
    "id": 4,
    "name_fa": "کاغذ کتابی عاجی",
    "name_en": "Book Ivory Matte",
    "light": {
      "frame": "#7D7465",
      "sidebar": "#CFC7B8",
      "center": "#F2EFE6",
      "text": "#24201A",
      "bold": "#6E4726",
      "italic": "#7A5230",
      "title": "#4A3520",
      "accent": "#8C5E35"
    },
    "dark": {
      "frame": "#1C1A17",
      "sidebar": "#25221E",
      "center": "#2E2B26",
      "text": "#E3DDD2",
      "bold": "#D4A373",
      "italic": "#C2966B",
      "title": "#E2B98D",
      "accent": "#C69565"
    }
  },
  {
    "id": 5,
    "name_fa": "خاکستری جوهرالکترونیک",
    "name_en": "E-Ink Neutral",
    "light": {
      "frame": "#595D62",
      "sidebar": "#B8BDC2",
      "center": "#E5E7E9",
      "text": "#1B1E21",
      "bold": "#22272B",
      "italic": "#3E454C",
      "title": "#1A1E22",
      "accent": "#40474F"
    },
    "dark": {
      "frame": "#18191B",
      "sidebar": "#212326",
      "center": "#2B2D31",
      "text": "#DCDFE3",
      "bold": "#C4CCD4",
      "italic": "#A6B0BA",
      "title": "#DCE1E7",
      "accent": "#8E99A6"
    }
  },
  {
    "id": 6,
    "name_fa": "آبی نوردیک ملایم",
    "name_en": "Soft Nordic Frost",
    "light": {
      "frame": "#4C566A",
      "sidebar": "#A3B1C2",
      "center": "#E5E9F0",
      "text": "#1E242E",
      "bold": "#2E5278",
      "italic": "#3D5E82",
      "title": "#244263",
      "accent": "#3B628C"
    },
    "dark": {
      "frame": "#1F242E",
      "sidebar": "#262C38",
      "center": "#2E3440",
      "text": "#D8DEE9",
      "bold": "#81A1C1",
      "italic": "#7393B3",
      "title": "#88C0D0",
      "accent": "#7698BA"
    }
  },
  {
    "id": 7,
    "name_fa": "سپیا گرم کتابخانه",
    "name_en": "Warm Sepia Library",
    "light": {
      "frame": "#7A5D47",
      "sidebar": "#C9B59E",
      "center": "#EFE4D4",
      "text": "#291E16",
      "bold": "#7C3F19",
      "italic": "#8A4D27",
      "title": "#612F10",
      "accent": "#944E22"
    },
    "dark": {
      "frame": "#1E1813",
      "sidebar": "#282019",
      "center": "#322921",
      "text": "#E6D9CA",
      "bold": "#D9935B",
      "italic": "#C98753",
      "title": "#E6A975",
      "accent": "#C47E47"
    }
  },
  {
    "id": 8,
    "name_fa": "زیتونی خاکی",
    "name_en": "Olive Manuscript",
    "light": {
      "frame": "#5A6146",
      "sidebar": "#B3B99E",
      "center": "#E6E8DC",
      "text": "#212419",
      "bold": "#455422",
      "italic": "#52612E",
      "title": "#354218",
      "accent": "#55662C"
    },
    "dark": {
      "frame": "#1A1D15",
      "sidebar": "#23271D",
      "center": "#2C3125",
      "text": "#DCE0D1",
      "bold": "#A3B86C",
      "italic": "#93A85F",
      "title": "#B5C982",
      "accent": "#8EA359"
    }
  },
  {
    "id": 9,
    "name_fa": "مه اسطوخودوس",
    "name_en": "Lavender Mist",
    "light": {
      "frame": "#5E5470",
      "sidebar": "#B3AAC4",
      "center": "#EAE7F0",
      "text": "#221E29",
      "bold": "#50387A",
      "italic": "#5E4687",
      "title": "#3F2A66",
      "accent": "#624794"
    },
    "dark": {
      "frame": "#1B1822",
      "sidebar": "#231F2D",
      "center": "#2C2838",
      "text": "#DDD8E8",
      "bold": "#A78FD4",
      "italic": "#9880C4",
      "title": "#BBA6E3",
      "accent": "#9176C2"
    }
  },
  {
    "id": 10,
    "name_fa": "اقیانوس آرام",
    "name_en": "Deep Teal Focus",
    "light": {
      "frame": "#386169",
      "sidebar": "#8EB3BA",
      "center": "#DFEBED",
      "text": "#162426",
      "bold": "#185C68",
      "italic": "#236875",
      "title": "#114852",
      "accent": "#21707E"
    },
    "dark": {
      "frame": "#131E21",
      "sidebar": "#1A282C",
      "center": "#223338",
      "text": "#D4E4E6",
      "bold": "#5EB8C4",
      "italic": "#52A8B5",
      "title": "#79CBD6",
      "accent": "#4DA3B0"
    }
  },
  {
    "id": 11,
    "name_fa": "شن کویر",
    "name_en": "Desert Sand",
    "light": {
      "frame": "#82715E",
      "sidebar": "#CBBDA9",
      "center": "#EDE5D8",
      "text": "#262019",
      "bold": "#7A4F2B",
      "italic": "#855A36",
      "title": "#5C391D",
      "accent": "#8F6038"
    },
    "dark": {
      "frame": "#1F1B16",
      "sidebar": "#29241E",
      "center": "#332D26",
      "text": "#E3DACD",
      "bold": "#D1A071",
      "italic": "#C29265",
      "title": "#E0B589",
      "accent": "#BA8A5C"
    }
  },
  {
    "id": 12,
    "name_fa": "چای سبز ماتچا",
    "name_en": "Matcha Paper",
    "light": {
      "frame": "#5B6E52",
      "sidebar": "#ABC0A0",
      "center": "#E5EEDF",
      "text": "#1B2418",
      "bold": "#2E5E26",
      "italic": "#3B6B33",
      "title": "#224A1C",
      "accent": "#3C7333"
    },
    "dark": {
      "frame": "#171E15",
      "sidebar": "#1F281C",
      "center": "#283324",
      "text": "#D8E6D3",
      "bold": "#87BD77",
      "italic": "#78AD68",
      "title": "#9ED18E",
      "accent": "#72A863"
    }
  },
  {
    "id": 13,
    "name_fa": "آبی مه‌آلود کم‌نور",
    "name_en": "Dim Slate Daylight",
    "light": {
      "frame": "#435666",
      "sidebar": "#7D93A6",
      "center": "#C9D3DC",
      "text": "#162029",
      "bold": "#1E4B75",
      "italic": "#2B5680",
      "title": "#183C5E",
      "accent": "#295C8A"
    },
    "dark": {
      "frame": "#161B21",
      "sidebar": "#1D242C",
      "center": "#252E38",
      "text": "#D4DEE8",
      "bold": "#6EA4D6",
      "italic": "#6095C7",
      "title": "#86B7E3",
      "accent": "#5A90C2"
    }
  },
  {
    "id": 14,
    "name_fa": "سنگ مرمر گرم",
    "name_en": "Warm Stone",
    "light": {
      "frame": "#6B6560",
      "sidebar": "#BDB6AF",
      "center": "#E8E4DF",
      "text": "#24211E",
      "bold": "#594638",
      "italic": "#695547",
      "title": "#423328",
      "accent": "#705A4A"
    },
    "dark": {
      "frame": "#1C1A19",
      "sidebar": "#252321",
      "center": "#2F2C2A",
      "text": "#E0DCD7",
      "bold": "#C7B09B",
      "italic": "#B59F8B",
      "title": "#D9C5B2",
      "accent": "#B39B86"
    }
  },
  {
    "id": 15,
    "name_fa": "رزوود ملایم",
    "name_en": "Soft Rosewood",
    "light": {
      "frame": "#75545A",
      "sidebar": "#C4A7AC",
      "center": "#EFE6E8",
      "text": "#291D20",
      "bold": "#7D2E3F",
      "italic": "#8A3C4D",
      "title": "#61202E",
      "accent": "#943B4E"
    },
    "dark": {
      "frame": "#201719",
      "sidebar": "#2A1E21",
      "center": "#35272A",
      "text": "#E8DADC",
      "bold": "#D98698",
      "italic": "#C9798B",
      "title": "#E69EAE",
      "accent": "#C47082"
    }
  },
  {
    "id": 16,
    "name_fa": "لاجوردی کلاسیک",
    "name_en": "Persian Lapis",
    "light": {
      "frame": "#36496E",
      "sidebar": "#8D9FC2",
      "center": "#E3E8F2",
      "text": "#171E2B",
      "bold": "#244382",
      "italic": "#32518F",
      "title": "#1A3366",
      "accent": "#2F549E"
    },
    "dark": {
      "frame": "#141926",
      "sidebar": "#1B2233",
      "center": "#232C40",
      "text": "#D6DFF0",
      "bold": "#789CE0",
      "italic": "#698CD1",
      "title": "#91B1ED",
      "accent": "#6387CC"
    }
  },
  {
    "id": 17,
    "name_fa": "فیروزه‌ای ملایم",
    "name_en": "Muted Turquoise",
    "light": {
      "frame": "#3B6B6B",
      "sidebar": "#92BABA",
      "center": "#E2ECEC",
      "text": "#162626",
      "bold": "#1B6666",
      "italic": "#267373",
      "title": "#134F4F",
      "accent": "#247D7D"
    },
    "dark": {
      "frame": "#132020",
      "sidebar": "#1A2B2B",
      "center": "#223636",
      "text": "#D4E6E6",
      "bold": "#5EC2C2",
      "italic": "#50B3B3",
      "title": "#7AD4D4",
      "accent": "#4AA8A8"
    }
  },
  {
    "id": 18,
    "name_fa": "کاهگلی و سفال",
    "name_en": "Terracotta Clay",
    "light": {
      "frame": "#875947",
      "sidebar": "#CCA899",
      "center": "#F0E6E0",
      "text": "#291E19",
      "bold": "#8C3B1F",
      "italic": "#99492D",
      "title": "#6E2C15",
      "accent": "#A34828"
    },
    "dark": {
      "frame": "#211714",
      "sidebar": "#2B1F1B",
      "center": "#362823",
      "text": "#E8DBD5",
      "bold": "#DF8B6B",
      "italic": "#CF7E5F",
      "title": "#EBA286",
      "accent": "#C97657"
    }
  },
  {
    "id": 19,
    "name_fa": "جنگل مه‌آلود کم‌نور",
    "name_en": "Misty Forest Dim",
    "light": {
      "frame": "#3E5248",
      "sidebar": "#7E968A",
      "center": "#CBD6D0",
      "text": "#16211C",
      "bold": "#1D4F38",
      "italic": "#285C44",
      "title": "#153D2A",
      "accent": "#266347"
    },
    "dark": {
      "frame": "#131A17",
      "sidebar": "#1A241F",
      "center": "#222E28",
      "text": "#D2E0D9",
      "bold": "#69B08E",
      "italic": "#5B9E7E",
      "title": "#80C4A3",
      "accent": "#569C7B"
    }
  },
  {
    "id": 20,
    "name_fa": "مرکب و کهربا",
    "name_en": "Ink & Amber",
    "light": {
      "frame": "#545966",
      "sidebar": "#A6ACB8",
      "center": "#E7E6E1",
      "text": "#1D2026",
      "bold": "#7A5218",
      "italic": "#445473",
      "title": "#2B3B59",
      "accent": "#8C6020"
    },
    "dark": {
      "frame": "#15171C",
      "sidebar": "#1D2028",
      "center": "#262A34",
      "text": "#DCE0E8",
      "bold": "#D9A756",
      "italic": "#7B98C9",
      "title": "#89A8DB",
      "accent": "#C49343"
    }
  },
  {
    "id": 21,
    "name_fa": "کرم وانیلی ملایم",
    "name_en": "Soft Vanilla Cream",
    "light": {
      "frame": "#8A7E6B",
      "sidebar": "#D6CCB9",
      "center": "#F4F0E6",
      "text": "#26221B",
      "bold": "#735028",
      "italic": "#805D35",
      "title": "#593C1C",
      "accent": "#8C6334"
    },
    "dark": {
      "frame": "#1D1B17",
      "sidebar": "#26231E",
      "center": "#302D27",
      "text": "#E6E0D5",
      "bold": "#D6AA72",
      "italic": "#C49B66",
      "title": "#E5BD8A",
      "accent": "#BF935A"
    }
  },
  {
    "id": 22,
    "name_fa": "آبی کبالت آرام",
    "name_en": "Calm Cobalt Mist",
    "light": {
      "frame": "#3B5578",
      "sidebar": "#93ACC9",
      "center": "#E4ECF5",
      "text": "#17212E",
      "bold": "#1F4B85",
      "italic": "#2E5991",
      "title": "#163A69",
      "accent": "#2B5B99"
    },
    "dark": {
      "frame": "#141A24",
      "sidebar": "#1B2433",
      "center": "#242F42",
      "text": "#D6E1F0",
      "bold": "#6FA4E8",
      "italic": "#6093D4",
      "title": "#89B7F2",
      "accent": "#5A8FD4"
    }
  },
  {
    "id": 23,
    "name_fa": "سبز یشمی کلاسیک",
    "name_en": "Persian Jade",
    "light": {
      "frame": "#3A6356",
      "sidebar": "#91B5A9",
      "center": "#E1ECE8",
      "text": "#162621",
      "bold": "#1A5E49",
      "italic": "#266B56",
      "title": "#124A38",
      "accent": "#23735A"
    },
    "dark": {
      "frame": "#121E1A",
      "sidebar": "#192924",
      "center": "#21362F",
      "text": "#D4E6E0",
      "bold": "#5DC2A2",
      "italic": "#50B092",
      "title": "#78D4B7",
      "accent": "#49A88A"
    }
  },
  {
    "id": 24,
    "name_fa": "اسپرسو و کتان گرم",
    "name_en": "Espresso & Linen",
    "light": {
      "frame": "#6E5644",
      "sidebar": "#C2B0A0",
      "center": "#ECE5DC",
      "text": "#261E18",
      "bold": "#6B3E20",
      "italic": "#7A4C2E",
      "title": "#522D15",
      "accent": "#804C29"
    },
    "dark": {
      "frame": "#1B1612",
      "sidebar": "#241E19",
      "center": "#2E2721",
      "text": "#E3DBD1",
      "bold": "#D19766",
      "italic": "#C28A5B",
      "title": "#E0AC7E",
      "accent": "#BA8050"
    }
  },
  {
    "id": 25,
    "name_fa": "خاکستری سربی گرم",
    "name_en": "Warm Graphite",
    "light": {
      "frame": "#635F5A",
      "sidebar": "#B8B3AC",
      "center": "#E6E3DF",
      "text": "#211F1D",
      "bold": "#4F463E",
      "italic": "#615850",
      "title": "#38322C",
      "accent": "#665C52"
    },
    "dark": {
      "frame": "#1A1918",
      "sidebar": "#232220",
      "center": "#2D2C29",
      "text": "#DFDDD9",
      "bold": "#C2B8AD",
      "italic": "#B0A79D",
      "title": "#D4CBC1",
      "accent": "#A69B8F"
    }
  },
  {
    "id": 26,
    "name_fa": "آبی شبنم صبحگاهی",
    "name_en": "Morning Dew Blue",
    "light": {
      "frame": "#4F6B7A",
      "sidebar": "#A0BAC7",
      "center": "#E6EFF4",
      "text": "#19242B",
      "bold": "#265873",
      "italic": "#356680",
      "title": "#1C465C",
      "accent": "#306885"
    },
    "dark": {
      "frame": "#151D21",
      "sidebar": "#1D272D",
      "center": "#26333B",
      "text": "#D8E5EC",
      "bold": "#73B4D4",
      "italic": "#64A3C2",
      "title": "#8EC7E3",
      "accent": "#5C9EC0"
    }
  },
  {
    "id": 27,
    "name_fa": "پسته‌ای کم‌نور",
    "name_en": "Dim Pistachio",
    "light": {
      "frame": "#55664C",
      "sidebar": "#94A68A",
      "center": "#D4DDD0",
      "text": "#1B2418",
      "bold": "#335424",
      "italic": "#416332",
      "title": "#26421A",
      "accent": "#3E662C"
    },
    "dark": {
      "frame": "#161C14",
      "sidebar": "#1E261B",
      "center": "#273123",
      "text": "#D7E2D2",
      "bold": "#8FBD78",
      "italic": "#7FAD68",
      "title": "#A5CF91",
      "accent": "#79A862"
    }
  },
  {
    "id": 28,
    "name_fa": "آلویی دودی",
    "name_en": "Smoky Plum",
    "light": {
      "frame": "#694D5E",
      "sidebar": "#BDABB6",
      "center": "#ECE6EA",
      "text": "#261C22",
      "bold": "#6E2E54",
      "italic": "#7D3E63",
      "title": "#541F3F",
      "accent": "#823864"
    },
    "dark": {
      "frame": "#1D161A",
      "sidebar": "#271E23",
      "center": "#32262D",
      "text": "#E5DCE1",
      "bold": "#CF86B1",
      "italic": "#BF78A2",
      "title": "#DE9EC3",
      "accent": "#B86E9A"
    }
  },
  {
    "id": 29,
    "name_fa": "طلایی عسلی کهنه",
    "name_en": "Aged Honey Paper",
    "light": {
      "frame": "#856E49",
      "sidebar": "#D1C1A3",
      "center": "#F1E9D8",
      "text": "#292216",
      "bold": "#7D5516",
      "italic": "#8C6323",
      "title": "#61400D",
      "accent": "#94661D"
    },
    "dark": {
      "frame": "#1F1B14",
      "sidebar": "#29241B",
      "center": "#342E22",
      "text": "#E8DFCE",
      "bold": "#DBAE5C",
      "italic": "#C99F51",
      "title": "#E8C076",
      "accent": "#C49645"
    }
  },
  {
    "id": 30,
    "name_fa": "آبی اژه آرام",
    "name_en": "Aegean Slate",
    "light": {
      "frame": "#365B6E",
      "sidebar": "#89AEC2",
      "center": "#DCE8EE",
      "text": "#15232B",
      "bold": "#195270",
      "italic": "#265F7D",
      "title": "#113F57",
      "accent": "#216285"
    },
    "dark": {
      "frame": "#121C21",
      "sidebar": "#19262E",
      "center": "#21323C",
      "text": "#D4E3EB",
      "bold": "#63AFD6",
      "italic": "#549EC4",
      "title": "#7DC2E6",
      "accent": "#4E98BF"
    }
  },
  {
    "id": 31,
    "name_fa": "بازالت و نقره",
    "name_en": "Basalt & Silver",
    "light": {
      "frame": "#4F565E",
      "sidebar": "#AEB5BD",
      "center": "#E4E7EB",
      "text": "#1A1E24",
      "bold": "#2E3B4A",
      "italic": "#425061",
      "title": "#1E2833",
      "accent": "#3D4F63"
    },
    "dark": {
      "frame": "#16181C",
      "sidebar": "#1F2227",
      "center": "#282C33",
      "text": "#D8DDE3",
      "bold": "#9CB2C9",
      "italic": "#8A9FB5",
      "title": "#B4C7DB",
      "accent": "#8299B3"
    }
  },
  {
    "id": 32,
    "name_fa": "برگ پاییزی آرام",
    "name_en": "Autumn Maple",
    "light": {
      "frame": "#875B43",
      "sidebar": "#CFAF9B",
      "center": "#F2E9E1",
      "text": "#291E17",
      "bold": "#8F4019",
      "italic": "#9E4F28",
      "title": "#703010",
      "accent": "#A64D21"
    },
    "dark": {
      "frame": "#201712",
      "sidebar": "#2B1F19",
      "center": "#362820",
      "text": "#E8DDD4",
      "bold": "#E09065",
      "italic": "#CF8259",
      "title": "#EDA67E",
      "accent": "#C9794F"
    }
  },
  {
    "id": 33,
    "name_fa": "چمنزار مه‌آلود",
    "name_en": "Misty Meadow",
    "light": {
      "frame": "#4D6950",
      "sidebar": "#A0BA9F",
      "center": "#E4EDE3",
      "text": "#19261A",
      "bold": "#255C2B",
      "italic": "#336B39",
      "title": "#1B4720",
      "accent": "#2E7035"
    },
    "dark": {
      "frame": "#151E16",
      "sidebar": "#1D291E",
      "center": "#253427",
      "text": "#D6E5D7",
      "bold": "#73BF7A",
      "italic": "#64AD6B",
      "title": "#8BD191",
      "accent": "#5CA863"
    }
  },
  {
    "id": 34,
    "name_fa": "بنفش شبی ملایم",
    "name_en": "Twilight Indigo",
    "light": {
      "frame": "#4E4D73",
      "sidebar": "#A6A5C7",
      "center": "#E8E8F2",
      "text": "#1D1D2B",
      "bold": "#3B3980",
      "italic": "#4A488F",
      "title": "#2C2A66",
      "accent": "#494799"
    },
    "dark": {
      "frame": "#171724",
      "sidebar": "#202030",
      "center": "#29293D",
      "text": "#DADAE8",
      "bold": "#8E8CE0",
      "italic": "#7E7CCF",
      "title": "#A5A3ED",
      "accent": "#7674CC"
    }
  },
  {
    "id": 35,
    "name_fa": "بادامی مات",
    "name_en": "Matte Almond",
    "light": {
      "frame": "#7D6B5D",
      "sidebar": "#C9BBB0",
      "center": "#EDE7E0",
      "text": "#26201B",
      "bold": "#6E472D",
      "italic": "#7D563C",
      "title": "#54341F",
      "accent": "#825435"
    },
    "dark": {
      "frame": "#1E1A17",
      "sidebar": "#28231F",
      "center": "#322C27",
      "text": "#E3DDD6",
      "bold": "#CFA07E",
      "italic": "#BF9170",
      "title": "#DEB495",
      "accent": "#B88865"
    }
  },
  {
    "id": 36,
    "name_fa": "آبی یخی قطبی",
    "name_en": "Arctic Glacier",
    "light": {
      "frame": "#456470",
      "sidebar": "#9EBBC7",
      "center": "#E6F0F4",
      "text": "#162329",
      "bold": "#1D5A70",
      "italic": "#2B687D",
      "title": "#144657",
      "accent": "#256B82"
    },
    "dark": {
      "frame": "#141D21",
      "sidebar": "#1B272D",
      "center": "#23333A",
      "text": "#D6E6ED",
      "bold": "#6BBAD4",
      "italic": "#5CA9C2",
      "title": "#84CCE3",
      "accent": "#53A1BA"
    }
  },
  {
    "id": 37,
    "name_fa": "سرو و چوب سدر",
    "name_en": "Cedar & Cypress",
    "light": {
      "frame": "#4A5C52",
      "sidebar": "#9EB0A6",
      "center": "#E5EAE6",
      "text": "#1D241F",
      "bold": "#7A4824",
      "italic": "#385E48",
      "title": "#234A34",
      "accent": "#87512A"
    },
    "dark": {
      "frame": "#161C18",
      "sidebar": "#1E2621",
      "center": "#27302B",
      "text": "#D8E0DB",
      "bold": "#D49666",
      "italic": "#78B390",
      "title": "#8DC7A5",
      "accent": "#C28455"
    }
  },
  {
    "id": 38,
    "name_fa": "مرجان خاکی",
    "name_en": "Dusty Coral",
    "light": {
      "frame": "#855A56",
      "sidebar": "#CCAFA9",
      "center": "#F0E7E5",
      "text": "#291E1D",
      "bold": "#8C3730",
      "italic": "#99463F",
      "title": "#6E2721",
      "accent": "#A1423A"
    },
    "dark": {
      "frame": "#211716",
      "sidebar": "#2B1F1E",
      "center": "#362726",
      "text": "#E8DCDA",
      "bold": "#E08880",
      "italic": "#CF7A72",
      "title": "#EDA099",
      "accent": "#C97068"
    }
  },
  {
    "id": 39,
    "name_fa": "خاکستر نرم کم‌نور",
    "name_en": "Soft Charcoal Ash",
    "light": {
      "frame": "#4F5256",
      "sidebar": "#92969C",
      "center": "#CFD3D8",
      "text": "#181A1C",
      "bold": "#2B323B",
      "italic": "#3E4652",
      "title": "#1C2126",
      "accent": "#434C59"
    },
    "dark": {
      "frame": "#151618",
      "sidebar": "#1E2023",
      "center": "#27292D",
      "text": "#D6D9DE",
      "bold": "#B5BEC9",
      "italic": "#9EA8B5",
      "title": "#CBD2DB",
      "accent": "#8F9AA8"
    }
  },
  {
    "id": 40,
    "name_fa": "نیلی و کاغذ دست‌ساز",
    "name_en": "Indigo & Rice Paper",
    "light": {
      "frame": "#384A69",
      "sidebar": "#98A4B8",
      "center": "#EFECE4",
      "text": "#1D2026",
      "bold": "#27457A",
      "italic": "#445A80",
      "title": "#1D3561",
      "accent": "#325694"
    },
    "dark": {
      "frame": "#141822",
      "sidebar": "#1C222E",
      "center": "#252B38",
      "text": "#E0DED8",
      "bold": "#7EA3E0",
      "italic": "#6F93CC",
      "title": "#97B7ED",
      "accent": "#668BC9"
    }
  },
  {
    "id": 41,
    "name_fa": "آنوپوچین لاته (پاستلی نرم)",
    "name_en": "AnuPpuccin Latte",
    "light": {
      "frame": "#7C7F93",
      "sidebar": "#DCE0E8",
      "center": "#EFF1F5",
      "text": "#4C4F69",
      "bold": "#1E66F5",
      "italic": "#8839EF",
      "title": "#7287FD",
      "accent": "#7287FD"
    },
    "dark": {
      "frame": "#11111B",
      "sidebar": "#181825",
      "center": "#1E1E2E",
      "text": "#CDD6F4",
      "bold": "#89B4FA",
      "italic": "#CBA6F7",
      "title": "#B4BEFE",
      "accent": "#89B4FA"
    }
  },
  {
    "id": 42,
    "name_fa": "آنوپوچین رز پاین (لطیف)",
    "name_en": "AnuPpuccin Rose Pine",
    "light": {
      "frame": "#6E6A86",
      "sidebar": "#DFDAD9",
      "center": "#FAF4ED",
      "text": "#575279",
      "bold": "#907AA9",
      "italic": "#B4637A",
      "title": "#286983",
      "accent": "#907AA9"
    },
    "dark": {
      "frame": "#191724",
      "sidebar": "#1F1D2E",
      "center": "#26233A",
      "text": "#E0DEF4",
      "bold": "#C4A7E7",
      "italic": "#EBBCBA",
      "title": "#9CCFD8",
      "accent": "#C4A7E7"
    }
  },
  {
    "id": 43,
    "name_fa": "آنوپوچین فراپه (آبی-یاسی آرام)",
    "name_en": "AnuPpuccin Frappe",
    "light": {
      "frame": "#626880",
      "sidebar": "#D8DCE6",
      "center": "#EEF1F6",
      "text": "#303446",
      "bold": "#4B6CB7",
      "italic": "#8C6BB1",
      "title": "#3B5998",
      "accent": "#6272A4"
    },
    "dark": {
      "frame": "#232634",
      "sidebar": "#292C3C",
      "center": "#303446",
      "text": "#C6D0F5",
      "bold": "#8CAAEE",
      "italic": "#CA9EE6",
      "title": "#BABBF1",
      "accent": "#8CAAEE"
    }
  },
  {
    "id": 44,
    "name_fa": "آنوپوچین ماکیاتو (مخملی)",
    "name_en": "AnuPpuccin Macchiato",
    "light": {
      "frame": "#6E738D",
      "sidebar": "#DCE0E9",
      "center": "#F0F2F7",
      "text": "#363A4F",
      "bold": "#3D5A99",
      "italic": "#8A56AC",
      "title": "#2F4B8A",
      "accent": "#5B6078"
    },
    "dark": {
      "frame": "#181926",
      "sidebar": "#1E2030",
      "center": "#24273A",
      "text": "#CAD3F5",
      "bold": "#8AADF4",
      "italic": "#C6A0F6",
      "title": "#B7BDF8",
      "accent": "#8AADF4"
    }
  }
];

const NOOR_THEME_I18N = {
  "fa": {
    "ss": {
      "title": "پوسته",
      "borderReminder": "یادآوری: این تم‌ها برای پلاگین Style Settings و تم Border طراحی شده‌اند؛ اما در حالت «مستقیم و مستقل» بدون نیاز به Style Settings نیز به‌طور کامل و بدون تداخل اعمال می‌شوند.",
      "applyModeName": "روش اعمال تم‌ها",
      "applyModeDesc": "تعیین می‌کند رنگ‌ها از طریق Style Settings اعمال شوند یا مستقیماً توسط خود پلاگین.",
      "applyModeTip": "انتخاب شیوه اعمال رنگ‌های تم روی رابط کاربری آبسیدین.",
      "modeSS": "از طریق Style Settings (توصیه‌شده برای تم Border)",
      "modeDirect": "مستقیم و مستقل (بدون نیاز به Style Settings)",
      "modeBoth": "هر دو هم‌زمان (Style Settings + تزریق مستقیم)",
      "savePlaceholder": "نام تم جدید را بنویسید...",
      "saveBtn": "💾 ذخیره رنگ فعلی با این نام",
      "savedNotice": "تم جدید با موفقیت به لیست اضافه شد",
      "appliedNotice": "تم اعمال شد",
      "deletedNotice": "تم شخصی حذف شد",
      "enterNameNotice": "لطفاً نامی برای تم وارد کنید",
      "lightLbl": "روشن",
      "darkLbl": "تاریک"
    },
    "pe": {
      "editingTitle": "ویرایش رنگ‌های تم",
      "editBtnTip": "ویرایش رنگ‌های این تم",
      "modifiedBadge": "ویرایش‌شده",
      "frame": "قاب بیرونی (نوار کناری، تب‌ها و نوار وضعیت)",
      "frameDesc": "رنگ زمینه اصلی اطراف پنجره آبسیدین که پنل‌ها روی آن شناورند.",
      "onBorder": "رنگ آیکون‌ها و متن روی قاب بیرونی",
      "onBorderDesc": "رنگ آیکون‌های ریبون سمت چپ، عنوان تب‌های بالا و متن نوار وضعیت (برای خوانایی روی قاب تیره یا روشن).",
      "sidebar": "پنل‌های کناری چپ و راست",
      "sidebarDesc": "رنگ پس‌زمینه لیست فایل‌ها، فهرست مطالب و پنل سمت راست.",
      "center": "صفحه مرکزی مطالعه و یادداشت",
      "centerDesc": "رنگ پس‌زمینه اصلی محل خواندن و نوشتن یادداشت‌ها.",
      "accent": "رنگ تاکیدی (لینک‌ها و دکمه‌های فعال)",
      "accentDesc": "رنگ عناصر فعال، هایلایت‌های کلیدی و دکمه‌های اصلی رابط کاربری.",
      "bold": "رنگ متن بولد",
      "boldDesc": "رنگ اختصاصی کلمات پررنگ‌شده داخل متن یادداشت.",
      "italic": "رنگ متن ایتالیک (کج)",
      "italicDesc": "رنگ اختصاصی عبارت‌های ایتالیک در یادداشت.",
      "title": "رنگ عنوان اصلی یادداشت",
      "titleDesc": "رنگ تیتر بالای هر یادداشت (Inline Title).",
      "advTitle": "رنگ‌های تکمیلی (پیشرفته)",
      "settingsCardBg": "پس‌زمینه کارت تنظیمات",
      "settingsCardBgDesc": "رنگ کادر هر گزینه در صفحه تنظیمات (--background-primary-alt)",
      "subCardBg": "پس‌زمینه زیرکارت‌ها",
      "subCardBgDesc": "رنگ کارت‌های داخلی پلاگین‌ها و لیست‌ها (--background-secondary-alt)",
      "pinIcon": "رنگ آیکون پین تب‌ها",
      "pinIconDesc": "رنگ آیکون پین در نوار تب بالا",
      "inlineCodeBg": "پس‌زمینه کد خطی",
      "inlineCodeBgDesc": "رنگ پس‌زمینه کدهای داخل خط (`code`)",
      "calloutTitle": "رنگ عنوان کال‌اوت",
      "calloutTitleDesc": "رنگ عنوان کادرهای یادآوری (Callout)",
      "textMuted": "رنگ متن کم‌رنگ",
      "textMutedDesc": "رنگ توضیحات و متن‌های فرعی",
      "textFaint": "رنگ متن محو",
      "textFaintDesc": "رنگ خطوط راهنما و برچسب‌های خیلی کم‌رنگ",
      "autoTip": "بازگشت به محاسبه خودکار",
      "richPanelName": "پنل رنگی‌تر",
      "richPanelDesc": "در حالت فعال، سرستون‌ها، نوار بالا و عناصر کلیدی پنل سمت چپ و پنجره‌های پلاگین با رنگ‌های پوسته فعال رنگی‌تر نمایش داده می‌شوند.",
      "richPanelChip": "پنل رنگی‌تر",
      "savedNotice": "تغییرات تم ذخیره و اعمال شد",
      "resetNotice": "رنگ‌های تم به حالت پیش‌فرض بازگشت"
    },
    "common": {
      "saveApply": "💾 ذخیره و اعمال",
      "resetPreset": "↩ بازگردانی پیش‌فرض تم",
      "light": "روشن",
      "dark": "تاریک",
      "delete": "حذف",
      "reset": "بازنشانی به پیش‌فرض"
    }
  },
  "en": {
    "ss": {
      "title": "Theme",
      "borderReminder": "Note: These presets are tailored for Style Settings + Border theme, and also work completely standalone in Direct CSS mode without Style Settings.",
      "applyModeName": "Theme Preset Apply Mode",
      "applyModeDesc": "Choose whether presets write to Style Settings or inject CSS variables directly.",
      "applyModeTip": "Select how theme preset colors are applied to Obsidian.",
      "modeSS": "Via Style Settings (Best for Border Theme)",
      "modeDirect": "Standalone Direct CSS (No Style Settings needed)",
      "modeBoth": "Both (Style Settings + Direct CSS)",
      "savePlaceholder": "Enter name for current colors...",
      "saveBtn": "💾 Save Current Colors as Preset",
      "savedNotice": "Custom preset saved to list",
      "appliedNotice": "Preset applied",
      "deletedNotice": "Custom preset deleted",
      "enterNameNotice": "Please enter a name for the preset",
      "lightLbl": "Light",
      "darkLbl": "Dark"
    },
    "pe": {
      "editingTitle": "Editing Theme Preset",
      "editBtnTip": "Edit colors of this preset",
      "modifiedBadge": "Edited",
      "frame": "Outer Frame (Ribbon, Tabs & Status Bar)",
      "frameDesc": "Main underlying frame surrounding the workspace panes.",
      "onBorder": "Frame Icons & Text Contrast Color",
      "onBorderDesc": "Color of ribbon icons, tab titles, and status bar text over the outer frame.",
      "sidebar": "Left & Right Sidebars",
      "sidebarDesc": "Background color of file explorer, outline, and side panels.",
      "center": "Center Reading Page",
      "centerDesc": "Primary background color of the active note area.",
      "accent": "Accent Color",
      "accentDesc": "Color for active controls, highlights, and key UI accents.",
      "bold": "Bold Text Color",
      "boldDesc": "Color applied to bold text inside notes.",
      "italic": "Italic Text Color",
      "italicDesc": "Color applied to italic text inside notes.",
      "title": "Inline Note Title Color",
      "titleDesc": "Color of the main title at the top of each note.",
      "advTitle": "Extended Colors (Advanced)",
      "settingsCardBg": "Settings Card Background",
      "settingsCardBgDesc": "Background of setting rows (--background-primary-alt)",
      "subCardBg": "Sub-Card Background",
      "subCardBgDesc": "Background of nested plugin cards & lists (--background-secondary-alt)",
      "pinIcon": "Pinned Tab Icon",
      "pinIconDesc": "Color of pin icons in the top tab bar",
      "inlineCodeBg": "Inline Code Background",
      "inlineCodeBgDesc": "Background color behind inline `code` spans",
      "calloutTitle": "Callout Title Color",
      "calloutTitleDesc": "Title color of callout boxes",
      "textMuted": "Muted Text Color",
      "textMutedDesc": "Color of secondary descriptions and labels",
      "textFaint": "Faint Text Color",
      "textFaintDesc": "Color of subtle guides and faint hints",
      "autoTip": "Reset to automatic value",
      "richPanelName": "Richer Panel",
      "richPanelDesc": "When enabled, the left pane header, top bar, and modal headers take on richer colors from the active theme preset.",
      "richPanelChip": "Richer Panel",
      "savedNotice": "Preset changes saved and applied",
      "resetNotice": "Preset restored to default colors"
    },
    "common": {
      "saveApply": "💾 Save & Apply",
      "resetPreset": "↩ Reset Preset to Default",
      "light": "Light",
      "dark": "Dark",
      "delete": "Delete",
      "reset": "Reset to default"
    }
  },
  "ar": {
    "ss": {
      "title": "المظهر",
      "borderReminder": "تنبيه: هذه الثيمات مصممة لـ Style Settings مع ثيم Border، وتعمل أيضاً بشكل مستقل تماماً في الوضع المباشر دون الحاجة إلى Style Settings.",
      "applyModeName": "طريقة تطبيق ثيمات القراءة",
      "applyModeDesc": "اختر بين التطبيق عبر Style Settings أو الحقن المباشر.",
      "applyModeTip": "تحديد آلية تطبيق ألوان الثيم على واجهة أوبسيديان.",
      "modeSS": "عبر Style Settings (موصى به لثيم Border)",
      "modeDirect": "مباشر ومستقل (بدون Style Settings)",
      "modeBoth": "كلاهما معاً (Style Settings + مباشر)",
      "savePlaceholder": "اكتب اسماً للثيم الجديد...",
      "saveBtn": "💾 حفظ الألوان الحالية كثيم جديد",
      "savedNotice": "تم حفظ الثيم الجديد في القائمة",
      "appliedNotice": "تم تطبيق الثيم",
      "deletedNotice": "تم حذف الثيم المخصص",
      "enterNameNotice": "يرجى إدخال اسم للثيم",
      "lightLbl": "فاتح",
      "darkLbl": "داكن"
    },
    "pe": {
      "editingTitle": "تعديل ألوان الثيم",
      "editBtnTip": "تعديل ألوان هذا الثيم",
      "modifiedBadge": "معدّل",
      "frame": "الإطار الخارجي (الشريط الجانبي والتبويبات وشريط الحالة)",
      "frameDesc": "لون الخلفية المحيطة بنوافذ أوبسيديان.",
      "onBorder": "لون الأيقونات والنص على الإطار الخارجي",
      "onBorderDesc": "لون أيقونات الشريط الجانبي وأسماء التبويبات وشريط الحالة لضمان الوضوح.",
      "sidebar": "اللوحتان الجانبيتان (يمين ويسار)",
      "sidebarDesc": "لون خلفية مستكشف الملفات والمخطط التفصيلي.",
      "center": "صفحة القراءة المركزية",
      "centerDesc": "لون خلفية منطقة قراءة وكتابة الملاحظة.",
      "accent": "اللون المميز (Accent)",
      "accentDesc": "لون الأزرار النشطة والروابط والتمييزات الأساسية.",
      "bold": "لون النص العريض",
      "boldDesc": "اللون المخصص للعبارات العريضة داخل النص.",
      "italic": "لون النص المائل",
      "italicDesc": "اللون المخصص للعبارات المائلة.",
      "title": "لون عنوان الملاحظة الرئيسي",
      "titleDesc": "لون العنوان الظاهر أعلى كل ملاحظة.",
      "advTitle": "الألوان التكميلية (متقدم)",
      "settingsCardBg": "خلفية بطاقة الإعدادات",
      "settingsCardBgDesc": "لون خلفية صفوف الإعدادات (--background-primary-alt)",
      "subCardBg": "خلفية البطاقات الفرعية",
      "subCardBgDesc": "لون بطاقات الإضافات الداخلية (--background-secondary-alt)",
      "pinIcon": "أيقونة تثبيت التبويبات",
      "pinIconDesc": "لون أيقونة التثبيت في شريط التبويبات العلوي",
      "inlineCodeBg": "خلفية الكود المضمّن",
      "inlineCodeBgDesc": "لون خلفية الأكواد داخل السطر",
      "calloutTitle": "لون عنوان التنبيهات",
      "calloutTitleDesc": "لون عنوان صناديق الملاحظات (Callout)",
      "textMuted": "لون النص الخافت",
      "textMutedDesc": "لون الأوصاف والنصوص الثانوية",
      "textFaint": "لون النص الباهت",
      "textFaintDesc": "لون الخطوط الإرشادية والتلميحات الخفيفة",
      "autoTip": "العودة للحساب التلقائي",
      "richPanelName": "لوحة أغنى لوناً",
      "richPanelDesc": "عند التفعيل، تتخذ ترويسة اللوحة الجانبية والشريط العلوي والنوافذ ألواناً أغنى من المظهر النشط.",
      "richPanelChip": "لوحة أغنى لوناً",
      "savedNotice": "تم حفظ وتطبيق تعديلات الثيم",
      "resetNotice": "تمت استعادة ألوان الثيم الافتراضية"
    },
    "common": {
      "saveApply": "💾 حفظ وتطبيق",
      "resetPreset": "↩ استعادة ألوان الثيم الافتراضية",
      "light": "فاتح",
      "dark": "داكن",
      "delete": "حذف",
      "reset": "إعادة إلى الافتراضي"
    }
  }
};

const NOOR_MAIN_COLOR_KEYS = ['frame', 'onBorder', 'sidebar', 'center', 'accent', 'bold', 'italic', 'title'];
const NOOR_ADVANCED_COLOR_KEYS = ['settingsCardBg', 'subCardBg', 'pinIcon', 'inlineCodeBg', 'calloutTitle', 'textMuted', 'textFaint'];

const NOOR_THEME_DEFAULT_SETTINGS = {
	activeStylePresetId: 1,
	themePresetApplyMode: 'style-settings',
	floatingPanelRichColors: true,
	customStylePresets: [],
	presetOverrides: {}
};

function noorNormalizeHex(hex, fallback = '#27547B') {
	if (typeof hex !== 'string') return fallback;
	let h = hex.trim();
	if (!h.startsWith('#')) h = '#' + h;
	if (/^#[0-9a-fA-F]{3}$/.test(h)) {
		h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
	}
	return /^#[0-9a-fA-F]{6}$/.test(h) ? h.toUpperCase() : fallback;
}

function hexToRgb(hex) {
	const h = noorNormalizeHex(hex, '#000000').slice(1);
	return {
		r: parseInt(h.slice(0, 2), 16),
		g: parseInt(h.slice(2, 4), 16),
		b: parseInt(h.slice(4, 6), 16)
	};
}

function rgbToHex(r, g, b) {
	const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
	return ('#' + [clamp(r), clamp(g), clamp(b)].map(v => v.toString(16).padStart(2, '0')).join('')).toUpperCase();
}

function getContrastOnFrame(hex) {
	const { r, g, b } = hexToRgb(hex);
	const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
	return lum > 0.56 ? '#1E242B' : '#EAEFF5';
}

function hexToHsl(hex) {
	const { r: r0, g: g0, b: b0 } = hexToRgb(hex);
	const r = r0 / 255, g = g0 / 255, b = b0 / 255;
	const max = Math.max(r, g, b), min = Math.min(r, g, b);
	let h = 0, s = 0;
	const l = (max + min) / 2;
	if (max !== min) {
		const d = max - min;
		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		switch (max) {
			case r: h = (g - b) / d + (g < b ? 6 : 0); break;
			case g: h = (b - r) / d + 2; break;
			case b: h = (r - g) / d + 4; break;
		}
		h /= 6;
	}
	return {
		h: Math.round(h * 360),
		s: Math.round(s * 100),
		l: Math.round(l * 100)
	};
}

function mixHex(hex1, hex2, w = 0.5) {
	const c1 = hexToRgb(hex1);
	const c2 = hexToRgb(hex2);
	const weight = Math.max(0, Math.min(1, Number(w)));
	return rgbToHex(
		c1.r * (1 - weight) + c2.r * weight,
		c1.g * (1 - weight) + c2.g * weight,
		c1.b * (1 - weight) + c2.b * weight
	);
}

function getReadableFaint(isDark) {
	return isDark ? '#7E8794' : '#6A737D';
}

function computePresetDerivedColors(pal, isDark) {
	const frame = noorNormalizeHex(pal.frame, isDark ? '#1A1D22' : '#4F6E8B');
	const sidebar = noorNormalizeHex(pal.sidebar, isDark ? '#21252B' : '#82A5C4');
	const center = noorNormalizeHex(pal.center, isDark ? '#292C31' : '#BBC7D2');
	const text = noorNormalizeHex(pal.text, isDark ? '#D8DEE6' : '#18212B');
	const accent = noorNormalizeHex(pal.accent, isDark ? '#7EA6CC' : '#27547B');
	const bold = noorNormalizeHex(pal.bold, accent);
	const italic = noorNormalizeHex(pal.italic, accent);
	const title = noorNormalizeHex(pal.title, accent);
	const onBorder = pal.onBorder ? noorNormalizeHex(pal.onBorder, getContrastOnFrame(frame)) : getContrastOnFrame(frame);
	return {
		frame,
		onBorder,
		sidebar,
		center,
		text,
		accent,
		bold,
		italic,
		title,
		settingsCardBg: pal.settingsCardBg ? noorNormalizeHex(pal.settingsCardBg, mixHex(center, sidebar, 0.35)) : mixHex(center, sidebar, 0.35),
		subCardBg: pal.subCardBg ? noorNormalizeHex(pal.subCardBg, mixHex(sidebar, center, 0.25)) : mixHex(sidebar, center, 0.25),
		pinIcon: pal.pinIcon ? noorNormalizeHex(pal.pinIcon, accent) : accent,
		inlineCodeBg: pal.inlineCodeBg ? noorNormalizeHex(pal.inlineCodeBg, mixHex(center, isDark ? '#000000' : '#FFFFFF', isDark ? 0.28 : 0.32)) : mixHex(center, isDark ? '#000000' : '#FFFFFF', isDark ? 0.28 : 0.32),
		calloutTitle: pal.calloutTitle ? noorNormalizeHex(pal.calloutTitle, title) : title,
		textMuted: pal.textMuted ? noorNormalizeHex(pal.textMuted, mixHex(text, center, 0.32)) : mixHex(text, center, 0.32),
		textFaint: pal.textFaint ? noorNormalizeHex(pal.textFaint, getReadableFaint(isDark)) : getReadableFaint(isDark)
	};
}

function noorT(lang, path) {
	const dict = NOOR_THEME_I18N[lang] || NOOR_THEME_I18N.fa;
	const parts = String(path || '').split('.');
	let cur = dict;
	for (const p of parts) {
		if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
		else return path;
	}
	return cur;
}

function getPresetDisplayName(preset, lang = 'fa') {
	if (!preset) return '';
	if (lang === 'en') return preset.name_en || preset.name_fa || ('Preset #' + preset.id);
	return preset.name_fa || preset.name_en || ('Preset #' + preset.id);
}

function buildPresetMockup(parentEl, pal, isTiny = false) {
	const frameHex = noorNormalizeHex(pal && pal.frame, '#4F6E8B');
	const sideHex = noorNormalizeHex(pal && pal.sidebar, '#82A5C4');
	const centerHex = noorNormalizeHex(pal && pal.center, '#BBC7D2');
	const textHex = noorNormalizeHex(pal && pal.text, '#18212B');
	const boldHex = noorNormalizeHex(pal && pal.bold, textHex);
	const titleHex = noorNormalizeHex(pal && pal.title, boldHex);
	const accentHex = noorNormalizeHex(pal && pal.accent, titleHex);

	const frame = parentEl.createDiv({ cls: 'hvi-ss-frame' + (isTiny ? ' is-tiny' : '') });
	frame.style.backgroundColor = frameHex;

	const leftSide = frame.createDiv({ cls: 'hvi-ss-side' });
	leftSide.style.backgroundColor = sideHex;
	if (!isTiny) {
		const sl1 = leftSide.createDiv({ cls: 'hvi-ss-line is-short' });
		sl1.style.backgroundColor = accentHex;
		const sl2 = leftSide.createDiv({ cls: 'hvi-ss-line' });
		sl2.style.backgroundColor = textHex;
		sl2.style.opacity = '0.35';
	}

	const center = frame.createDiv({ cls: 'hvi-ss-center' });
	center.style.backgroundColor = centerHex;
	const tLine = center.createDiv({ cls: 'hvi-ss-line is-title' });
	tLine.style.backgroundColor = titleHex;
	const bLine = center.createDiv({ cls: 'hvi-ss-line is-bold' });
	bLine.style.backgroundColor = boldHex;
	if (!isTiny) {
		const nLine = center.createDiv({ cls: 'hvi-ss-line is-short' });
		nLine.style.backgroundColor = textHex;
		nLine.style.opacity = '0.5';
	}

	const rightSide = frame.createDiv({ cls: 'hvi-ss-side' });
	rightSide.style.backgroundColor = sideHex;
	if (!isTiny) {
		const rl1 = rightSide.createDiv({ cls: 'hvi-ss-line is-short' });
		rl1.style.backgroundColor = textHex;
		rl1.style.opacity = '0.35';
	}

	return frame;
}

function mergePresetWithOverride(preset, overrideObj) {
	const clone = {
		id: preset.id,
		name_fa: preset.name_fa,
		name_en: preset.name_en,
		isCustom: !!preset.isCustom,
		isObsidianDefault: !!preset.isObsidianDefault,
		isModified: false,
		light: Object.assign({}, preset.light),
		dark: Object.assign({}, preset.dark)
	};
	if (overrideObj && typeof overrideObj === 'object') {
		clone.isModified = true;
		if (overrideObj.light && typeof overrideObj.light === 'object') {
			Object.assign(clone.light, overrideObj.light);
		}
		if (overrideObj.dark && typeof overrideObj.dark === 'object') {
			Object.assign(clone.dark, overrideObj.dark);
		}
	}
	if (!clone.light.onBorder) clone.light.onBorder = getContrastOnFrame(clone.light.frame);
	if (!clone.dark.onBorder) clone.dark.onBorder = getContrastOnFrame(clone.dark.frame);
	return clone;
}

function buildNoorPresetCssText(preset, mode = 'style-settings', isDark = false) {
	if (!preset) return '';
	if (preset.isObsidianDefault) {
		return `
.ai-plugin-themed.is-obsidian-default,
.ai-plugin-themed {
	color-scheme: ${isDark ? 'dark' : 'light'};
	--ai-panel-bg: var(--background-secondary);
	--ai-surface: var(--background-primary);
	--ai-input-bg: var(--background-modifier-form-field, var(--background-primary-alt));
	--ai-border: var(--background-modifier-border);
	--ai-text: var(--text-normal);
	--ai-muted: var(--text-muted);
	--ai-accent: var(--interactive-accent);
	--ai-accent-text: var(--text-on-accent, #ffffff);
	--ai-danger: var(--text-error, ${isDark ? '#f87171' : '#dc2626'});
	--ai-danger-bg: ${isDark ? 'rgba(248,113,113,0.16)' : 'rgba(220,38,38,0.10)'};
	--ai-success: var(--text-success, ${isDark ? '#4ade80' : '#16a34a'});
	--ai-warning: var(--text-warning, ${isDark ? '#facc15' : '#d97706'});
	--ai-shadow: var(--shadow-s, 0 12px 32px rgba(0,0,0,0.18));
	--ai-noor-frame: var(--titlebar-background, var(--background-secondary-alt));
	--ai-noor-on-border: var(--text-normal);
	--ai-noor-sidebar: var(--background-secondary);
	--ai-noor-center: var(--background-primary);
	--ai-noor-bold: var(--bold-color, var(--text-normal));
	--ai-noor-italic: var(--italic-color, var(--text-muted));
	--ai-noor-title: var(--inline-title-color, var(--text-normal));
}
`;
	}
	const l = computePresetDerivedColors(preset.light || {}, false);
	const d = computePresetDerivedColors(preset.dark || {}, true);
	const cur = isDark ? d : l;
	const lAcc = hexToHsl(l.accent);
	const dAcc = hexToHsl(d.accent);
	const borderAlpha = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.18)';
	const inputBg = mixHex(cur.center, cur.sidebar, 0.22);
	const danger = isDark ? '#f87171' : '#dc2626';
	const dangerBg = isDark ? 'rgba(248,113,113,0.20)' : 'rgba(220,38,38,0.12)';
	const success = isDark ? '#4ade80' : '#16a34a';
	const warning = isDark ? '#facc15' : '#d97706';
	const shadow = isDark ? '0 18px 50px rgba(0,0,0,0.52)' : '0 18px 50px rgba(15,23,42,0.20)';

	let css = `
.ai-plugin-themed {
	color-scheme: ${isDark ? 'dark' : 'light'};
	--ai-panel-bg: ${cur.sidebar};
	--ai-surface: ${cur.center};
	--ai-input-bg: ${inputBg};
	--ai-border: ${borderAlpha};
	--ai-text: ${cur.text};
	--ai-muted: ${cur.textMuted};
	--ai-accent: ${cur.accent};
	--ai-accent-text: ${getContrastOnFrame(cur.accent)};
	--ai-danger: ${danger};
	--ai-danger-bg: ${dangerBg};
	--ai-success: ${success};
	--ai-warning: ${warning};
	--ai-shadow: ${shadow};
	--ai-noor-frame: ${cur.frame};
	--ai-noor-on-border: ${cur.onBorder};
	--ai-noor-sidebar: ${cur.sidebar};
	--ai-noor-center: ${cur.center};
	--ai-noor-bold: ${cur.bold};
	--ai-noor-italic: ${cur.italic};
	--ai-noor-title: ${cur.title};
}
`;

	// Theme variables are strictly scoped to plugin containers (.ai-plugin-themed)
	// and never override Obsidian's own body, ribbon, tabs, or status bar.
	return css;
}

async function writeNoorPresetToStyleSettings(app, preset) {
	const adapter = app && app.vault && app.vault.adapter;
	if (!adapter) return false;
	const ssDir = `${app.vault.configDir}/plugins/obsidian-style-settings`;
	const ssPath = `${ssDir}/data.json`;
	let data = {};
	try {
		if (await adapter.exists(ssPath)) {
			const raw = await adapter.read(ssPath);
			data = JSON.parse(raw || '{}') || {};
		} else {
			if (await adapter.exists(ssDir)) {
				// dir exists
			} else if (adapter.mkdir) {
				await adapter.mkdir(ssDir).catch(() => {});
			}
		}
	} catch (e) {
		data = {};
	}

	const l = computePresetDerivedColors(preset.light || {}, false);
	const d = computePresetDerivedColors(preset.dark || {}, true);
	const assign = (k, v) => { data[k] = v; };

	// Border & standard Obsidian Style Settings keys
	assign('border-light@@background-underlying', l.frame);
	assign('border-light@@background-mod-left-split', l.sidebar);
	assign('border-light@@background-mod-right-split', l.sidebar);
	assign('border-light@@background-mod-root-split', l.center);
	assign('border-light@@background-primary', l.center);
	assign('border-light@@background-primary-alt', l.settingsCardBg);
	assign('border-light@@background-secondary', l.sidebar);
	assign('border-light@@background-secondary-alt', l.subCardBg);
	assign('border-light@@on-border-light', l.onBorder);
	assign('border-light@@text-normal', l.text);
	assign('border-light@@text-muted', l.textMuted);
	assign('border-light@@text-faint', l.textFaint);
	assign('border-light@@bold-color', l.bold);
	assign('border-light@@italic-color', l.italic);
	assign('border-light@@inline-title-color', l.title);
	assign('border-light@@code-background', l.inlineCodeBg);
	assign('border-light@@callout-title-color', l.calloutTitle);
	assign('border-light@@accent-color', l.accent);
	assign('border-light@@pin-icon-color', l.pinIcon);

	assign('border-dark@@background-underlying', d.frame);
	assign('border-dark@@background-mod-left-split', d.sidebar);
	assign('border-dark@@background-mod-right-split', d.sidebar);
	assign('border-dark@@background-mod-root-split', d.center);
	assign('border-dark@@background-primary', d.center);
	assign('border-dark@@background-primary-alt', d.settingsCardBg);
	assign('border-dark@@background-secondary', d.sidebar);
	assign('border-dark@@background-secondary-alt', d.subCardBg);
	assign('border-dark@@on-border-dark', d.onBorder);
	assign('border-dark@@text-normal', d.text);
	assign('border-dark@@text-muted', d.textMuted);
	assign('border-dark@@text-faint', d.textFaint);
	assign('border-dark@@bold-color', d.bold);
	assign('border-dark@@italic-color', d.italic);
	assign('border-dark@@inline-title-color', d.title);
	assign('border-dark@@code-background', d.inlineCodeBg);
	assign('border-dark@@callout-title-color', d.calloutTitle);
	assign('border-dark@@accent-color', d.accent);
	assign('border-dark@@pin-icon-color', d.pinIcon);

	try {
		await adapter.write(ssPath, JSON.stringify(data, null, 2));
		app.workspace.trigger('parse-style-settings');
		app.workspace.trigger('css-change');
		return true;
	} catch (e) {
		console.warn('[NoorThemePresets] Could not write Style Settings data.json:', e);
		return false;
	}
}
const ASSISTANT_LAYOUTS = [
 ['sectionless','حذف کارت‌ها (بدون‌بخش)','Sectionless Cards'], ['flat','کارت ساده بدون سایه','Flat Cards'], ['iconText','چیدمان افقی آیکون + متن','Icon + Text Split'],
 ['hairline','جدول خطی یکپارچه','Hairline Grid'], ['ghost','دکمه‌های شبحی بدون کادر','Ghost Buttons'], ['lineIcon','آیکون‌های خطی تک‌رنگ','Monochrome Line Icons'],
 ['textFirst','متن‌محور (Text-First)','Text-First'], ['dot','نشانگر نقطه‌ای','Dot Indicators'], ['compact','نوار باریک و فشرده','Compact Toolbar'], ['dense','نوار باریک و فشردهٔ پیشرفته','Dense Toolbar'],
 ['vertical','عمودی و دسته‌بندی‌شده','Vertical Groups'], ['underline','تب‌های زیرخط‌دار و هدر سبک','Underlined Tabs'], ['command','منوی فشرده و کشویی','Command Menu'], ['pill','کپسولی نرم و گرد (Pill Chips)','Pill Chips'], ['mono','مینیمال خشن (سیاه‌وسفید)','Monochrome Minimal'],
 ['notion','سبک Notion Clean','Notion Clean'], ['macos','لایه‌های نرم macOS','macOS Soft Layers'], ['linear','سبک دقیق Linear','Linear Precision'], ['warm','کاغذی گرم (Warm Paper)','Warm Paper'], ['zen','مینیمال ذن (Zen Mode)','Zen Minimal']
];
const ASSISTANT_LAYOUT_KEYS = ASSISTANT_LAYOUTS.map(x => x[0]);
function getLayoutLabels(lang='fa') { return Object.fromEntries(ASSISTANT_LAYOUTS.map(x => [x[0], lang === 'en' ? x[2] : (lang === 'ar' ? x[2] : x[1])])); }

const ASSISTANT_LAYOUT_DESCS = {
	sectionless: { fa: 'ظاهر ساده بدون کادر و سایه دور کارت‌ها برای خوانایی آرام‌تر.', en: 'Clean look without boxed cards or shadows for calmer reading.', ar: 'مظهر بسيط بدون إطارات أو ظلال حول البطاقات.' },
	flat: { fa: 'کارت‌های تخت و منظم با گوشه‌های تیز و بدون سایه.', en: 'Flat structured cards with crisp corners and no shadows.', ar: 'بطاقات مسطحة ومنظمة بزوايا حادة بدون ظلال.' },
	iconText: { fa: 'نمایش افقی آیکون کنار عنوان در تب‌ها و دکمه‌ها.', en: 'Horizontal icon beside text layout on tabs and buttons.', ar: 'عرض أفقي للأيقونة بجانب النص في التبويبات والأزرار.' },
	hairline: { fa: 'مرزبندی با خطوط بسیار باریک و ساختار جدولی یکپارچه.', en: 'Ultra-thin hairline borders in a unified grid layout.', ar: 'حدود رفيعة جداً وتخطيط شبكي موحد.' },
	ghost: { fa: 'دکمه‌های شفاف و بدون کادر که هنگام هاور ظاهر می‌شوند.', en: 'Transparent borderless buttons that highlight on hover.', ar: 'أزرار شفافة بدون إطار تظهر عند تمرير المؤشر.' },
	lineIcon: { fa: 'آیکون‌های خطی و تک‌رنگ برای فضای اداری و منظم.', en: 'Monochrome line-style icons for a neat workspace.', ar: 'أيقونات خطية أحادية اللون لمظهر مرتب.' },
	textFirst: { fa: 'تمرکز اصلی روی متن و تایپوگرافی با حداقل عناصر تزئینی.', en: 'Typography-focused layout with minimal decorative elements.', ar: 'تركيز على النص والطباعة مع أقل عناصر زخرفية.' },
	dot: { fa: 'نشانگر نقطه‌ای رنگی کنار تب‌ها و گزینه‌های فعال.', en: 'Colored dot indicator next to active tabs and controls.', ar: 'مؤشر نقطي ملون بجانب التبويبات والعناصر النشطة.' },
	compact: { fa: 'فاصله‌ها و ارتفاع نوارها کمی فشرده‌تر برای نمایش بیشتر محتوا.', en: 'Tighter spacing and slimmer toolbars to fit more content.', ar: 'تباعد أقل وأشرطة أنحف لعرض محتوى أكبر.' },
	dense: { fa: 'حداکثر فشرده‌سازی برای مانیتورهای کوچک و پنل‌های باریک.', en: 'Maximum compactness ideal for narrow panes and small screens.', ar: 'أقصى ضغط مناسب للوحات الضيقة والشاشات الصغيرة.' },
	vertical: { fa: 'چیدمان عمودی و دسته‌بندی‌شده با ترازبندی از ابتدا.', en: 'Vertical stacked grouping aligned to the start edge.', ar: 'تجميع عمودي مرتب بمحاذاة البداية.' },
	underline: { fa: 'تب‌های بدون کادر با خط رنگی زیر تب فعال و هدر سبک.', en: 'Borderless tabs with an accent underline and light header.', ar: 'تبويبات بدون إطار مع خط سفلي ملون للتبويب النشط.' },
	command: { fa: 'شبیه منوی دستورات سریع با ترازبندی فشرده و خط کناری.', en: 'Command-palette style with compact rows and start accent bar.', ar: 'نمط قائمة الأوامر السريعة بصفوف مدمجة.' },
	pill: { fa: 'گوشه‌های کاملاً گرد و کپسولی برای کارت‌ها و دکمه‌ها.', en: 'Soft fully-rounded pill shapes for buttons and badges.', ar: 'حواف دائرية ناعمة على شكل كبسولة للأزرار والشارات.' },
	mono: { fa: 'کنتراست بالا و سیاه‌وسفید با گوشه‌های کاملاً تیز.', en: 'High-contrast monochrome style with sharp square edges.', ar: 'تباين عالٍ أحادي اللون بزوايا حادة.' },
	notion: { fa: 'ظاهر آرام، مینیمال و آشنا شبیه رابط کاربری Notion.', en: 'Calm, airy, and minimal interface inspired by Notion.', ar: 'واجهة هادئة وبسيطة مستوحاة من Notion.' },
	macos: { fa: 'گوشه‌های نرم و سایه‌های لطیف شبیه سیستم‌عامل macOS.', en: 'Soft rounded corners and subtle layered shadows like macOS.', ar: 'زوايا ناعمة وظلال خفيفة بأسلوب macOS.' },
	linear: { fa: 'طراحی دقیق، مدرن و خط‌کشی‌شده با الهام از Linear.', en: 'Crisp, structured modern aesthetic inspired by Linear.', ar: 'تصميم دقيق وعصري مستوحى من Linear.' },
	warm: { fa: 'گوشه‌های ملایم با سایه گرم و حس کاغذی دلنشین.', en: 'Gentle rounded cards with warm paper-like shadows.', ar: 'بطاقات ناعمة بظلال دافئة تشبه الورق.' },
	zen: { fa: 'حداکثر سادگی و آرامش بصری بدون شلوغی اضافی.', en: 'Maximum visual calm and distraction-free simplicity.', ar: 'أقصى بساطة وهدوء بصري بدون تشويش.' }
};
function getLayoutDesc(key, lang='fa') {
	const entry = ASSISTANT_LAYOUT_DESCS[key];
	if (!entry) return '';
	return entry[lang] || entry.fa || '';
}

function formatLayoutNumber(num, lang='fa') {
	const s = String(num);
	if (lang === 'fa') return s.replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
	if (lang === 'ar') return s.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
	return s;
}

function buildLayoutMockup(parentEl, layoutKey, isTiny = false) {
	const box = parentEl.createDiv({ cls: 'ai-layout-mockup is-' + (layoutKey || 'sectionless') + (isTiny ? ' is-tiny' : '') });
	const head = box.createDiv({ cls: 'ai-lm-head' });
	if (layoutKey === 'dot') {
		head.createSpan({ cls: 'ai-lm-dot' });
	}
	head.createSpan({ cls: 'ai-lm-tab is-active' });
	head.createSpan({ cls: 'ai-lm-tab' });
	const body = box.createDiv({ cls: 'ai-lm-body' });
	if (layoutKey === 'vertical') {
		body.createDiv({ cls: 'ai-lm-row' });
		body.createDiv({ cls: 'ai-lm-row' });
		body.createDiv({ cls: 'ai-lm-row' });
	} else {
		body.createDiv({ cls: 'ai-lm-cell' });
		body.createDiv({ cls: 'ai-lm-cell' });
		body.createDiv({ cls: 'ai-lm-cell' });
		body.createDiv({ cls: 'ai-lm-cell' });
	}
	return box;
}

const PROVIDER_PRESETS = {
	openai: { format: 'openai', baseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4o-mini', top5: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1-nano', 'gpt-4o', 'gpt-4.1'] },
	gemini: { format: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', defaultModel: 'gemini-3.0-flash', top5: ['gemini-3.0-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.5-pro'] },
	openrouter: { format: 'openai', baseUrl: 'https://openrouter.ai/api/v1', defaultModel: 'deepseek/deepseek-chat', top5: ['deepseek/deepseek-chat', 'google/gemini-2.5-flash', 'openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku', 'meta-llama/llama-3.3-70b-instruct'] },
	deepseek: { format: 'openai', baseUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-chat', top5: ['deepseek-chat', 'deepseek-reasoner'] },
	anthropic: { format: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', defaultModel: 'claude-3-5-sonnet-latest', top5: ['claude-3-5-haiku-latest', 'claude-3-5-sonnet-latest', 'claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest', 'claude-opus-4-20250514'] },
	groq: { format: 'openai', baseUrl: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile', top5: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen-qwq-32b', 'gemma2-9b-it', 'mixtral-8x7b-32768'] },
	ollama: { format: 'openai', baseUrl: 'http://localhost:11434/v1', defaultModel: 'llama3', top5: ['llama3', 'qwen2.5', 'gemma3', 'mistral', 'deepseek-r1'] },
	custom: { format: 'openai', baseUrl: 'https://api.example.com/v1', defaultModel: 'gpt-4o-mini', top5: ['gpt-4o-mini', 'gemini-2.5-flash', 'deepseek-chat', 'claude-3-5-haiku-latest', 'gpt-4o'] }
};

const LOCALIZED_PROVIDERS = {
	fa: {
		openai: 'OpenAI (ChatGPT)', gemini: 'Google Gemini (مستقیم گوگل)',
		openrouter: 'OpenRouter (پیشنهادی برای مدل‌های متنوع و رایگان)', deepseek: 'DeepSeek (دیپ‌سیک مستقیم)',
		anthropic: 'Anthropic (Claude)', groq: 'Groq (بسیار سریع)',
		ollama: 'Ollama (هوش مصنوعی آفلاین/لوکال)', custom: 'سفارشی / سایر سرویس‌ها و واسط‌های ایرانی (Custom API)'
	},
	en: {
		openai: 'OpenAI (ChatGPT)', gemini: 'Google Gemini (Direct)',
		openrouter: 'OpenRouter (Multi-model & Free tiers)', deepseek: 'DeepSeek (Direct)',
		anthropic: 'Anthropic (Claude)', groq: 'Groq (Ultra-fast)',
		ollama: 'Ollama (Local / Offline AI)', custom: 'Custom / OpenAI-Compatible Proxy'
	},
	ar: {
		openai: 'OpenAI (ChatGPT)', gemini: 'Google Gemini (مباشر من غوغل)',
		openrouter: 'OpenRouter (متعدد النماذج وخيارات مجانية)', deepseek: 'DeepSeek (مباشر)',
		anthropic: 'Anthropic (Claude)', groq: 'Groq (فائق السرعة)',
		ollama: 'Ollama (ذكاء اصطناعي محلي/أوفلاين)', custom: 'مخصص / خدمات أخرى متوافقة (Custom API)'
	}
};

const I18N = {
	fa: {
		pluginTitle: PLUGIN_BRAND_NAME,
		paneBrand: PLUGIN_BRAND_NAME + ' (' + PLUGIN_AUTHOR + ')',
		paneDisplayText: PLUGIN_BRAND_NAME,
		activeNoteLabel: 'یادداشت فعال:',
		noActiveNote: 'هیچ یادداشتی باز نیست',
		tabChat: '💬 گفتگو', tabTools: '🗂️ ابزارها', tabStudy: '📖 مطالعه',
		scopeNote: '📄 کل متن', scopeSelection: '✂️ متن انتخابی',
		scopeBadgeSelection: '✂️ اعمال‌شده روی متن انتخاب‌شده ({{chars}} کاراکتر)',
		scopeBadgeNote: '📄 اعمال‌شده روی کل متن',
		noticeNoSelection: 'متنی در یادداشت انتخاب نشده است! لطفاً بخشی از متن را انتخاب کنید یا گزینه «📄 کل متن» را فعال نمایید.',
		studyHistoryTitle: 'تاریخچه مطالعه (۱۵ مورد آخر)', studyHistoryDeleteSel: '🗑️ حذف انتخاب‌شده‌ها ({{count}})',
		studyHistoryClear: '🗑️ پاک کردن',
		studyHistoryEmpty: 'هنوز موردی در تاریخچه مطالعه ثبت نشده است.',
		studyHistoryFileLabel: 'فایل:', studyHistorySourceLabel: 'نسبت به:',
		studySourceSel: 'متن انتخابی', studySourceHeadings: 'هیدینگ‌های انتخابی', studySourceNote: 'کل یادداشت', studySourceChat: 'پرسش گفتگو',
		btnSaveSeparateNote: '💾 ذخیره ▾', btnSaveShort: '💾 ذخیره ▾', noticeSavedSeparateNote: 'با موفقیت ذخیره شد: {{path}}', noticeSaveNoteEmpty: 'محتوایی برای ذخیره وجود ندارد.',
		saveOptDefaultFolder: '۱. ذخیره در محل پیش‌فرض', saveOptSourceDir: '۲. ذخیره در پوشهٔ منبع', saveOptSourceSubfolder: '۳. ذخیره در پوشه‌ای هم‌نام با منبع', saveOptPluginData: '۴. ذخیره در ...',
		savePickerTitle: 'انتخاب محل ذخیره در والت آبسیدین', savePickerDesc: 'پوشهٔ مقصد را از فهرست زیر انتخاب کنید یا مسیر پوشهٔ جدیدی بنویسید:', savePickerSearchPh: 'جستجوی پوشه در والت...', savePickerFolderLabel: 'مسیر پوشه مقصد (خالی = ریشه والت)', savePickerFolderPh: 'مثلاً Notes/AI-Saved (یا خالی برای ریشه /)', savePickerRootLabel: '🏠 ریشه والت (/)', savePickerFileNameLabel: 'نام فایل (بدون پسوند .md)', savePickerBtnSave: '💾 ذخیره در این پوشه', savePickerEmptyMatch: 'پوشه‌ای با این عبارت یافت نشد.',
		setHeadSave: '۷. تنظیمات محل و نام ذخیره خروجی‌ها', setSaveFolderName: 'انتخاب محل ذخیره پیش‌فرض', setSaveFolderDesc: 'مسیر پوشه‌ای داخل ولت که هنگام انتخاب «ذخیره در پوشه پیش‌فرض» فایل‌ها آنجا ذخیره می‌شوند (مثلاً AI-Notes).', setSaveFolderPh: 'مثلاً AI-Notes/Saved', setSaveFolderPickPh: 'انتخاب سریع پوشه موجود...',
		setSaveNameLabel: 'انتخاب نام ذخیره پیش‌فرض', setSaveNameDesc: 'نام پیش‌فرض فایل هنگام انتخاب «ذخیره در پوشه پیش‌فرض» (همراه با نام منبع و پرسش/ابزار ترکیب می‌شود).', setSaveNamePh: 'مثلاً پاسخ-پژوهشی',
		headingModeHint: '☑️ تیک انتخاب کنار هیدینگ‌های متن فعال شد ({{count}} هیدینگ انتخاب‌شده)', headingModeClear: 'پاک کردن تیک‌ها', headingModeReady: '☑️ می‌توانید کنار هیدینگ‌های متن تیک بزنید یا بخشی از متن را انتخاب کنید',
		chatClear: '🗑️ شروع مجدد',
		chatEmptyTitle: 'گفتگوی علمی با یادداشت شما',
		chatEmptyDesc: 'سؤال خود را در کادر پایین بنویسید یا یکی از تحلیل‌های آماده زیر را انتخاب کنید:',
		starter1Title: 'عصاره و مدعای اصلی', starter1Desc: 'استخراج پیام محوری یادداشت', starter1Prompt: 'پیام اصلی، مدعا و استدلال محوری این متن را به صورت خلاصه و دقیق توضیح بده.',
		starter2Title: 'نقد علمی استدلال‌ها', starter2Desc: 'بررسی قوت‌ها و ابهام‌های منطقی', starter2Prompt: 'استدلال‌های مطرح‌شده در این متن را از نظر منطقی بررسی کن و نقاط قوت یا ابهام‌های احتمالی آن را بگو.',
		starter3Title: 'طرح ۵ پرسش کلیدی', starter3Desc: 'سوالات عمیق به همراه پاسخ کوتاه', starter3Prompt: 'بر اساس محتوای این متن، ۵ پرسش کلیدی و عمیق به همراه پاسخ کوتاه آن‌ها استخراج کن.',
		starter4Title: 'واژه‌نامه و اصطلاحات', starter4Desc: 'شرح مفاهیم تخصصی و دشوار متن', starter4Prompt: 'اصطلاحات و مفاهیم تخصصی یا دشوار به کار رفته در این متن را فهرست کن و هر کدام را به زبان روشن شرح بده.',
		starter5Title: 'جدول لغت‌نامه تخصصی', starter5Desc: 'ساخت گلاسوری جدولی از تمام واژگان تخصصی متن', starter5Prompt: 'تمامی لغات، اصطلاحات و کلمات تخصصی که در این متن آمده است را بدون جا انداختن موارد مهم استخراج کن و به صورت یک جدول گلاسوری (واژه‌نامه) کامل و ساختاریافته با ستون‌های «ردیف | اصطلاح / واژه تخصصی | معادل انگلیسی یا عربی | تعریف دقیق و روشن | کاربرد یا توضیح در این متن» ارائه بده.',
		msgUser: '👤 پرسش شما', msgAssistant: '✨ پاسخ دستیار',
		btnCopy: '📋 کپی', btnCopyClipboard: '📋 کپی در کلیپ‌بورد',
		btnAppendEnd: '➕ درج در انتهای نوت', btnInsertCallout: '📦 درج بصورت کال‌اوت', btnInsertFootnote: '📝 درج بصورت پاورقی', btnMoveStudy: '📖 انتقال به تب مطالعه',
		chatPlaceholder: 'سؤال خود را درباره این یادداشت یا متن انتخابی بنویسید...', chatHint: 'Enter ارسال · Shift+Enter خط جدید',
		chatSending: '⏳ در حال تحلیل...', chatSend: 'ارسال پرسش ➤', chatTaskLabel: 'پاسخ چت‌بات هوشمند',
		chatResearchDropdown: 'پرامپت‌های متنی پژوهشی علمی', chatCuratedDropdown: 'پژوهش و مطالعه حرفه‌ای', chatFavoritesDropdown: 'پرامپت‌های منتخب کاربر (علاقه‌مندی‌ها)', chatShortDropdown: 'پرامپت‌های کوتاه متنی',
		chatResearchShort: 'پژوهشی', chatCuratedShort: 'پژوهش و مطالعه حرفه‌ای', chatFavoritesShort: 'منتخب کاربر', chatShortShort: 'کوتاه', usagePillTiny: '📊 {{tokens}}',
		chatRespLangLabel: 'زبان پاسخ:', chatRespLangPlugin: 'بر طبق زبان پلاگین', chatRespLangNote: 'بر طبق زبان یادداشت',
		chatFavoritesEmpty: 'هنوز پرامپتی به منتخب کاربر اضافه نشده است. روی ستاره ☆ کنار هر پرامپت کلیک کنید.',
		chatFavoriteAddTip: 'افزودن به منتخب کاربر', chatFavoriteRemoveTip: 'حذف از منتخب کاربر', chatStarterToggleTitle: '💡 گزینه‌های پیشنهادی آماده', paneThemeBtn: 'پوسته', paneLayoutBtn: 'قالب',
		chatPromptSearchPh: 'جستجو در {{count}} پرامپت...', chatPromptClearSel: 'پاک کردن انتخاب‌ها', chatPromptNoMatch: 'پرامپتی مطابق جستجو پیدا نشد.',
		chatConstraintsActiveHead: 'قیود علمی فعال (به‌صورت خودکار روی تمام گفتگوها اعمال می‌شود):', chatConstraintsLead: 'قیود علمی الزامی (حتماً رعایت کن):',
		chatMultiPromptLead: 'لطفاً موارد زیر را به صورت ترکیبی و یکپارچه روی متن انجام بده:', chatExtraNoteLead: 'توضیح / پرسش تکمیلی:',
		studyEmptyTitle: 'میز مطالعه و پیش‌نمایش خالی است', studyEmptyDesc: 'از تب «🗂️ ابزارها» یکی از قابلیت‌ها را اجرا کنید یا از پنجره‌های پاپ‌آپ دکمه «نمایش در پنل چپ» را بزنید.',
		studyGoTools: '🗂️ رفتن به جعبه ابزارها', studyEditMode: '✏️ ویرایش متن', studyPreviewMode: '📖 حالت مطالعه', studyClose: '✖ بستن', studyZoomLabel: '🔍 اندازه متن:', studyZoomReset: 'بازنشانی به ۱۰۰٪',
		catTranslationTitle: '🌐 ترجمه تخصصی', catTranslationSub: 'ترجمه دقیق به همراه درج کال‌اوت',
		catAnalysisTitle: '🧠 تحلیل، پژوهش و منبع‌یابی', catAnalysisSub: 'خلاصه‌سازی، شرح مفاهیم و استخراج شواهد',
		catWritingTitle: '✍️ نگارش، ویرایش و قالب‌بندی', catWritingSub: 'بازآرایی ساختار، تبدیل به قالب نمونه، تیترگذاری و هشتگ، ارتقای ادبی و اعراب',
		catMetadataTitle: '🏷️ سازماندهی، متادیتا و صفحه‌بندی', catMetadataSub: 'صفحه‌بندی استاندارد، خروجی و پرینت، تاریخ و پرامپت درون‌متنی',
		catSearchTitle: '🔍 جستجوی هوشمند محتوایی', catSearchSub: 'جستجوی فازی و دقیق بدون حساسیت به اعراب',
		catCustomTitle: '✨ عملیات‌های سفارشی من', catCustomSub: 'پرامپت‌های زنجیره‌ای شخصی‌سازی‌شده',
		act_translatePersian: 'ترجمه به فارسی', act_translateArabic: 'ترجمه به عربی', act_translateEnglish: 'ترجمه به انگلیسی',
		act_summarize: 'خلاصه‌سازی جامع', act_explain: 'توضیح و تبیین مطلب', act_keypoints: 'استخراج نکات کلیدی', act_sources: 'یافتن منابع و شواهد',
		act_templateTransform: 'تبدیل به قالب نمونه', act_organize: 'ویرایش ساختاری', act_rewrite: 'بازنویسی و ارتقای ادبی', act_formal: 'تبدیل لحن به رسمی', act_tashkeel: 'اعراب و نشانه‌گذاری',
		act_titles: 'تیتر و هشتگ پیشرفته', act_paginateNote: 'صفحه‌بندی استاندارد (A4/A5)', act_date: 'درج تاریخ و ساعت', act_inlinePrompts: 'پرامپت‌های داخل متن',
		act_searchNote: 'جستجو در نوت جاری', act_searchVault: 'جستجو در کل ولت',
		menuFloatingChat: '✨ چت‌بات شناور', menuChatLeft: '💬 چت با این یادداشت در پنل چپ', menuToolsLeft: '🗂️ باز کردن جعبه ابزار در پنل چپ',
		floatingChatTitle: '✨ چت‌بات شناور', floatingChatPlaceholder: 'سؤال خود را درباره این متن بنویسید...', floatingChatSend: 'ارسال ➤', floatingChatTransfer: '📌 انتقال به پنل چپ', floatingChatAskMore: '💬 پرسش بعدی', floatingChatThinking: '⏳ در حال پاسخ...', selectionFabLabel: '✨ چت‌بات',
		fontMenuTitle: '🔤 فونت و اندازه کل پلاگین', fontSelectLabel: 'انتخاب فونت اینترفیس:', fontSizeLabel: 'اندازه کل فونت‌ها:', fontResetBtn: 'بازنشانی', focusToggleTip: 'نمایش / مخفی کردن منوها (حالت مطالعه تمام‌صفحه)',
		setCustomFontsName: 'فونت‌های سفارشی اینترفیس پلاگین', setCustomFontsDesc: 'نام فونت‌های نصب‌شده روی سیستم را با ویرگول جدا کنید (مثلاً: Dana, Estedad, Shabnam) تا به منوی تغییر فونت پنل چپ اضافه شوند.', setCustomFontsPh: 'Dana, Estedad, Shabnam',
		setSelectionFabName: 'دکمه شناور چت‌بات هنگام انتخاب متن (Fade-in)', setSelectionFabDesc: 'با انتخاب هر بخشی از متن در یادداشت، دکمه کوچک «✨ چت‌بات» به‌صورت محو ظاهر می‌شود تا با یک کلیک چت‌بات شناور باز شود.',
		setHeadHotkeys: '۸. کلیدهای میانبر صفحه‌کلید (Hotkeys) برای تمامی ابزارها', setHotkeysDesc: 'برای هر ابزار می‌توانید مستقیم همین‌جا کلید میانبر اختصاصی (مثلاً Ctrl+Shift+Q) تعیین یا حذف کنید.', setHotkeySetBtn: '⌨️ تعیین میانبر', setHotkeyClearBtn: '✕', setHotkeyNotSet: 'تنظیم نشده', setHotkeyPressPrompt: 'کلیدهای ترکیبی دلخواه خود را فشار دهید (مثلاً Ctrl+Alt+T) — برای لغو Esc بزنید:', setHotkeySaved: 'میانبر «{{key}}» ثبت شد.', setHotkeyCleared: 'میانبر حذف شد.', setHotkeyOpenObsidian: '⚙️ باز کردن بخش Hotkeys آبسیدین',
		hubTitle: '✨ ' + PLUGIN_BRAND_NAME, hubOpenChat: '💬 باز کردن چت‌بات در پنل چپ', hubOpenTools: '🗂️ باز کردن جعبه ابزار در پنل چپ',
		hubTour: '❓ تور آموزشی گام‌به‌گام', hubLeftToggle: 'نمایش مستقیم خروجی در پنل چپ', hubThemeLabel: '🎨 پوسته:', hubLangLabel: '🌐 زبان:',
		hubAllHidden: 'همهٔ عملیات از منوی کلیک راست پنهان شده‌اند؛ آن‌ها را از تنظیمات دوباره فعال کنید.',
		btnTransferLeft: '📌 نمایش در پنل چپ', btnInsertSummaryTop: '⬆️ افزودن به ابتدای یادداشت', btnInsertSummaryCallout: '📦 درج بصورت کال‌اوت',
		btnCopySummary: '📋 کپی در کلیپ‌بورد', btnCancel: 'انصراف', btnInsertTransCallout: '📦 درج بصورت کال‌اوت',
		btnAddTop: '⬆️ افزودن به ابتدای یادداشت', btnAddBottom: '⬇️ افزودن به انتهای یادداشت',
		btnReplaceSel: '🔁 جایگزینی با متن انتخاب‌شده', btnReplaceAll: '⚠️ جایگزینی با کل متن یادداشت',
		btnReplaceSelTpl: '🔁 جایگزینی با متن انتخاب‌شده', btnReplaceAllTpl: '✅ جایگزینی کل یادداشت با قالب جدید',
		summaryModalTitle: 'پیشنهاد خلاصه متن توسط هوش مصنوعی', summaryModalDesc: 'می‌توانید متن خلاصه را قبل از درج بررسی یا ویرایش کنید:',
		resultModalDesc: 'نتیجه پردازش هوش مصنوعی آماده است. نحوه اعمال آن را انتخاب کنید:',
		titlesModalTitle: '🏷️ مدیریت هوشمند تیترها و هشتگ‌ها',
		titlesModalDesc: 'هر تیتر را ویرایش یا با دکمه 🔄 بازتولید کنید و نقش مجزایی برای هرکدام تعیین نمایید:',
		btnRefreshAllTitles: '🔄 پیشنهاد ۳ تیتر جدید',
		roleRename: '📄 نام فایل (Rename)', roleH1: '📌 تیتر اصلی (H1)', roleExtraH2: '🔖 زیرتیتر (H2)',
		btnRenameFile: 'نام فایل', btnInsertH1: 'درج H1', btnInsertH2: 'درج H2',
		batchIncludeTagsEnd: 'افزودن هشتگ‌ها به انتهای نوت', batchIncludeTagsYaml: 'افزودن هشتگ‌ها به YAML (tags)',
		batchIncludeInlineTags: 'هشتگ‌گذاری بین متنی (درون متن)',
		advHashtagSettingsTitle: '⚙️ تنظیمات پیشرفته هشتگ‌گذاری (هشتگ‌گذاری بین متنی)',
		advInlineHashtagsEnable: 'فعال‌سازی هشتگ‌گذاری بین متنی (تبدیل واژه‌ها و اسامی مکان‌ها/مفاهیم به #هشتگ درون متن)',
		advInlineHashtagsHint: 'می‌توانید هشتگ‌گذاری بین متنی، درج هشتگ در انتهای متن یا YAML را به‌صورت مستقل یا هم‌زمان با هم انتخاب کنید.',
		btnGenerateInlineTags: '✨ تولید پیش‌نمایش هشتگ‌گذاری بین متنی',
		btnApplyInlineTags: '✅ اعمال متن هشتگ‌گذاری‌شده در یادداشت',
		inlineHashtagsPreviewLabel: 'پیش‌نمایش متن با هشتگ‌گذاری بین متنی (قابل ویرایش):',
		noticeInlineTagsApplied: 'هشتگ‌گذاری بین متنی با موفقیت روی متن اعمال شد!',
		batchApplyBtn: '✅ اعمال ترکیبی انتخاب‌های بالا یکجا', batchInsertAllTitlesBtn: '📑 درج همهٔ تیترها با هم در بالای نوت',
		hashtagsHeading: 'هشتگ‌های پیشنهادی:', hashtagCountInlineLabel: 'تعداد:', btnRefreshHashtags: '🔄 بازتولید هشتگ‌ها',
		btnAppendHashtags: '➕ افزودن به انتهای نوت', btnYamlHashtags: '🗂️ افزودن به YAML tags', btnCopyHashtags: '📋 کپی هشتگ‌ها',
		noticeBatchApplied: 'تغییرات ترکیبی تیتر و هشتگ با موفقیت اعمال شد!', noticeAllTitlesInserted: 'تمام تیترهای پیشنهادی با هم درج شدند.',
		noticeYamlTagsAdded: 'هشتگ‌ها به بخش YAML (tags) اضافه شدند.', noticeTop5Updated: 'فهرست ۵ مدل برتر این API به‌روزرسانی شد!',
		noticeModelSwitched: 'مدل فعال به «{{model}}» تغییر یافت.',
		usagePillShort: '📊 امروز: {{tokens}} · {{bytes}}',
		usageModalTitle: '📊 آمار مصرف روزانه دیتا و توکن (Daily Data Usage)',
		usageModalDesc: 'گزارش لحظه‌ای مصرف روزانه درخواست‌ها، توکن‌ها و حجم دیتای تبادل‌شده با سرورهای هوش مصنوعی:',
		usageKpiRequests: 'تعداد درخواست امروز', usageKpiTokens: 'کل توکن امروز', usageKpiInOut: 'ورودی / خروجی توکن', usageKpiBytes: 'حجم دیتای امروز',
		usageByModelHead: 'تفکیک مصرف امروز بر اساس مدل', usageHistoryHead: 'تاریخچه مصرف روزهای اخیر',
		usageColModel: 'مدل', usageColDate: 'تاریخ', usageColReq: 'درخواست', usageColTokens: 'توکن', usageColData: 'دیتا',
		usageNoData: 'امروز هنوز درخواستی ثبت نشده است.', usageResetTodayBtn: '🗑️ صفر کردن آمار امروز',
		setUsageName: '📊 مصرف روزانه دیتا و توکن (Daily Data Usage)',
		setUsageDesc: 'امروز: {{req}} درخواست · {{tokens}} توکن · {{bytes}} دیتا',
		setUsageBtn: '📊 مشاهده جزئیات مصرف',
		pagModalTitle: '📑 صفحه‌بندی استاندارد یادداشت (A4 / A5 / B5)',
		pagModalDesc: 'صفحه‌بندی ۱۰۰٪ تمیز (بدون هیچ کد HTML مزاحم در حالت ادیتینگ) بر اساس معیارهای استاندارد چاپ:',
		pagSummaryStat: 'تعداد کل: {{pages}} صفحه {{size}}',
		pagSummarySub: 'ظرفیت استاندارد: ~{{chars}} کاراکتر در هر صفحه · طول متن: {{len}} کاراکتر',
		pagSizeLabel: 'سایز استاندارد صفحه', pagDensityLabel: 'تراکم متن / اندازه فونت چاپ',
		pagDensityCompact: 'فشرده (+۲۰٪ کاراکتر)', pagDensityStandard: 'استاندارد چاپی (پیشنهادی)', pagDensitySpacious: 'باز و خوانا (-۲۰٪ کاراکتر)',
		pagCustomCharsLabel: 'تعداد کاراکتر سفارشی در هر صفحه', pagNumPosLabel: 'محل قرارگیری شماره صفحه',
		pagPosTop: 'بالای هر صفحه', pagPosBottom: 'پایین هر صفحه', pagPosBoth: 'بالا و پایین هر صفحه',
		pagDividerStyleLabel: 'نوع دیوایدر بین صفحات (کاملاً تمیز در حالت ادیتینگ)',
		pagDivHr: 'خط استاندارد Markdown (--- · همراه با شکست صفحه در PDF)',
		pagDivStars: 'جداکننده نقطه‌چین Markdown (***)',
		pagDivBlank: 'فقط فاصلهٔ خالی تمیز (بدون خط)',
		pagNumFormatLabel: 'قالب شماره صفحه (متغیرها: {{page}} و {{total}})',
		pagToggleNumbers: 'درج شماره صفحه', pagToggleDivider: 'درج دیوایدر بین صفحات', pagToggleLocDigits: 'استفاده از ارقام فارسی/عربی (۱، ۲، ۳)',
		pagApplyBtn: '✅ اعمال صفحه‌بندی روی یادداشت', pagStripBtn: '🧹 حذف صفحه‌بندی قبلی',
		pagExportBtn: '📤 خروجی', pagPrintBtn: '🖨️ پرینت',
		act_exportNote: 'خروجی (PDF / Word / HTML / JPG)', act_printNote: 'پرینت حرفه‌ای یادداشت', btnClose: '✖ بستن',
		exportModalTitle: '📤 خروجی حرفه‌ای یادداشت', printModalTitle: '🖨️ تنظیمات کامل پرینت یادداشت',
		exportModalDesc: 'تمام تنظیمات صفحه، پس‌زمینه، حاشیه، فونت و قالب‌بندی را با پیش‌نمایش زنده تنظیم کنید.',
		expModeExport: '📤 خروجی فایل', expModePrint: '🖨️ پرینت مستقیم',
		expFormatLabel: 'فرمت خروجی', expBgLabel: 'پس‌زمینه صفحه',
		expBgWhite: 'سفید خالص (کاغذ چاپ)', expBgObsidian: 'پس‌زمینه فعلی آبسیدین', expBgSepia: 'کرم / کاغذ مطالعه', expBgDark: 'تم تیره',
		expPageSizeLabel: 'ابعاد صفحه', expOrientationLabel: 'جهت صفحه',
		expOrientPortrait: 'عمودی (Portrait)', expOrientLandscape: 'افقی (Landscape)',
		expCustomWLabel: 'عرض سفارشی (mm)', expCustomHLabel: 'طول سفارشی (mm)',
		expMarginPresetLabel: 'فاصله متن با حاشیه (Margin)',
		expMarginNormal: 'معمولی (۲۰ mm)', expMarginNarrow: 'باریک (۱۰ mm)', expMarginWide: 'عریض (۳۰ mm)', expMarginMinimal: 'حداقل (۵ mm)', expMarginNone: 'بدون حاشیه (۰ mm)', expMarginCustom: 'سفارشی (دلخواه)',
		expMarginTop: 'بالا (mm)', expMarginRight: 'راست (mm)', expMarginBottom: 'پایین (mm)', expMarginLeft: 'چپ (mm)',
		expFontLabel: 'فونت متن', expFontObsidian: 'فونت فعلی آبسیدین',
		expFontSizeLabel: 'اندازه فونت (px)', expLineHeightLabel: 'فاصله خطوط',
		expDirLabel: 'جهت متن', expDirAuto: 'خودکار (RTL/LTR)', expDirRtl: 'راست‌به‌چین (RTL)', expDirLtr: 'چپ‌به‌چین (LTR)',
		expAlignLabel: 'تراز متن', expAlignStart: 'هم‌تراز طبیعی', expAlignJustify: 'کشیده و دوطرفه (Justify)', expAlignCenter: 'وسط‌چین',
		expScopeLabel: 'محدوده متن', expScopeNote: 'کل یادداشت', expScopeSel: 'فقط متن انتخاب‌شده',
		expToggleYaml: 'شامل شدن YAML Frontmatter', expTogglePageBreak: 'تبدیل خط --- به شکست صفحه',
		expToggleHeader: 'نمایش عنوان نوت در بالای صفحه', expToggleFooter: 'نمایش تاریخ در پایین صفحه', expToggleBorder: 'کادر ظریف دور صفحه',
		expPageRangeModeLabel: 'محدوده صفحات', expPageRangeAll: 'کل یادداشت (همه صفحات)', expPageRangeCustom: 'صفحات خاص / بازه صفحه‌ها',
		expPageRangeSpecLabel: 'شماره صفحات (مثلاً: 1-10 یا 1, 3, 5-8)', expPageRangePlaceholder: 'مثلاً 1-10 یا 1, 3, 5-8',
		expPageRangeStatus: 'صفحات انتخاب‌شده: {{sel}} از {{total}} صفحه', expPageRangeInvalid: 'فرمت بازه صفحات معتبر نیست (مثال: 1-10 یا 1,3,5)',
		expToggleWordPagination: 'صفحه‌بندی استاندارد ورد (تطبیق شکست صفحات برای Word / PDF)',
		expToggleFootnotesPerPage: 'پاورقی در پایین هر صفحه (Word / PDF به‌جای انتهای فایل)',
		expImgScaleLabel: 'کیفیت/مقیاس تصویر', expImgQualityLabel: 'کیفیت فشرده‌سازی JPG',
		expPreviewTitle: 'پیش‌نمایش زنده صفحه', expPreviewNote: 'ابعاد و پس‌زمینه واقعی خروجی در کادر زیر شبیه‌سازی شده است.',
		expBtnDownload: '💾 دریافت خروجی', expBtnPrintNow: '🖨️ چاپ / پرینت اکنون',
		expNoticeDone: 'خروجی {{fmt}} با موفقیت آماده و دانلود شد!', expNoticePrintFallback: 'پنجره چاپ مرورگر/سیستم باز شد؛ می‌توانید پرینتر یا Save as PDF را انتخاب کنید.',
		setHijriOffsetName: 'تطبیق تاریخ قمری با شمسی (اختلاف روز)',
		setHijriOffsetDesc: 'در صورت اختلاف تقویم هجری قمری رسمی با تقویم، با انتخاب ۰، -۱ یا +۱ تاریخ قمری را دقیقاً منطبق کنید. پیش‌نمایش امروز: {{preview}}',
		setHijriOffset0: '۰ (بدون تغییر — پیش‌فرض)', setHijriOffsetMinus1: '-۱ (یک روز عقب‌تر)', setHijriOffsetPlus1: '+۱ (یک روز جلوتر)',
		pagAppliedNotice: 'یادداشت با موفقیت در {{pages}} صفحه ({{size}}) صفحه‌بندی شد!', pagStrippedNotice: 'نشانگرهای صفحه‌بندی قبلی پاک شدند.',
		searchNoteTitle: 'جستجوی محتوایی در نوت جاری', searchVaultTitle: 'جستجوی محتوایی در کل ولت',
		searchDesc: 'جستجو خط‌به‌خط انجام می‌شود؛ اعراب نادیده گرفته می‌شوند. "عبارت دقیق" | + یا فاصله (AND) | / (OR) | -واژه (حذف).',
		searchPlaceholder: 'عبارت جستجو...', btnSearch: 'جستجو', btnSwitchVault: 'سوییچ به کل ولت', btnSwitchNote: 'سوییچ به نوت جاری',
		btnSendSearchLeft: '📌 انتقال جستجو به پنل چپ', searchSummary: '{{count}} نتیجه در {{notes}} نوت پیدا شد.', searchEmpty: 'نتیجه‌ای پیدا نشد.', searchShowMore: 'نمایش بیشتر',
		modelsModalTitle: 'مدل‌های در دسترس این API ({{count}})', modelsModalDesc: 'برای تنظیم مدل فعال، روی نام آن کلیک کنید.', modelsFilterPlaceholder: 'فیلتر مدل‌ها...',
		advisorTitle: '🧠 پیشنهاد هوشمند مدل مناسب و کم‌مصرف', advisorDesc: 'مدل‌های در دسترس API شما بر اساس نیازهای دستیار متنی و میزان مصرف توکن تحلیل شدند:',
		advisorTabBalanced: '⚡ متعادل و کم‌مصرف (پیشنهادی)', advisorTabEconomy: '💰 کم‌ترین مصرف توکن', advisorTabQuality: '🎓 بیشترین دقت علمی',
		advisorSummary: 'از مجموع {{total}} مدل API، تعداد {{eligible}} مدل متنی مناسب شناسایی شد.', advisorCurrentModel: 'مدل فعلی: {{model}}',
		advisorNoModels: 'مدل متنی مناسبی یافت نشد.', advisorRank1: '🥇 پیشنهاد اول', advisorRank2: '🥈 پیشنهاد دوم', advisorRank3: '🥉 پیشنهاد سوم', advisorRankN: 'گزینه {{n}}',
		advisorScoreLine: 'امتیاز صرفه‌جویی توکن: {{token}}/10  |  کیفیت متنی: {{quality}}/10', advisorCurrentBtn: '✓ مدل فعال فعلی', advisorSelectBtn: 'انتخاب این مدل',
		advisorAiHint: 'تحلیل بالا بدون مصرف هیچ توکنی انجام شد. برای مقایسهٔ عمیق‌تر توسط خود هوش مصنوعی:', advisorAiBtn: '🤖 تحلیل تکمیلی با هوش مصنوعی', advisorAiLoading: '⏳ در حال تحلیل...', advisorFreeTag: '🎁 رایگان',
		importPromptTitle: 'واردکردن پرامپت از Markdown', importPromptDesc: 'فایل را از داخل ولت انتخاب کنید یا از دستگاه (خارج از ولت) باز کنید.',
		importTemplateTitle: 'واردکردن فایل MD قالب نمونه', importTemplateDesc: 'نوت نمونهٔ دلخواه خود را از داخل ولت انتخاب کنید یا از دستگاه باز کنید.',
		importDeviceBtn: 'انتخاب فایل MD از دستگاه (خارج از ولت)', importVaultSearch: 'جستجوی فایل‌های MD در ولت...', importNoMatch: 'فایل MD مطابق جستجو پیدا نشد.',
		setHeadAppearance: PLUGIN_BRAND_NAME + ' (v{{ver}})',
		setLangName: '🌐 زبان رابط کاربری و پرامپت‌های پیش‌فرض (Language)', setLangDesc: 'با تغییر زبان، تمام منوها، دکمه‌ها، تولتیپ‌ها، جهت صفحه و پرامپت‌های پیش‌فرض تغییر می‌کنند.',
		setThemeName: 'پوستهٔ گرافیکی مستقل پلاگین (۱۵ مدل UI)', setThemeDesc: 'رنگ و حال‌وهوای پنجره‌ها، چت‌بات پنل چپ و تنظیمات دستیار را انتخاب کنید.',
		setTooltipName: 'راهنمای آموزشی تولتیپ (Tooltips & Tour)', setTooltipDesc: 'نمایش توضیحات شناور هنگام قرار گرفتن ماوس روی دکمه‌ها و تمام بخش‌های تنظیمات.', setTourBtn: '❓ شروع تور آموزشی',
		setHeadApi: '۱. تنظیمات اتصال به هوش مصنوعی (API)',
		setPresetName: 'انتخاب سریع سرویس (Preset)', setPresetDesc: 'سرویس مورد نظر را انتخاب کنید یا روی «سفارشی» بگذارید.',
		setFormatName: 'ساختار ارتباطی API (API Format)', setFormatDesc: 'اکثر سرویس‌ها از استاندارد OpenAI-Compatible استفاده می‌کنند.',
		setBaseUrlName: 'آدرس سرور (Base URL)', setBaseUrlDesc: 'آدرس پایه API سرویس مورد نظر',
		setApiKeyName: 'کلید API (API Key)', setApiKeyDesc: 'کلید دسترسی دریافتی از سرویس هوش مصنوعی',
		setModelName: 'نام دقیق مدل (Model ID)', setModelDesc: 'مثال: gemini-3.0-flash یا gpt-4o-mini یا deepseek-chat (برای استفاده اول نام مدل خالی گذاشته شود و از کلید نمایش فهرست مدل استفاده شود)',
		setTestRowName: 'تست اتصال و انتخاب هوشمند مدل', setTestRowDesc: 'بررسی صحت کلید API، مشاهده فهرست مدل‌ها و دریافت پیشنهاد هوشمند کم‌مصرف‌ترین مدل',
		setTestBtn: 'تست اتصال (Test API)', setModelsBtn: 'نمایش فهرست مدل‌ها', setAdvisorBtn: '🧠 پیشنهاد هوشمند مدل',
		setProfilesHead: 'ذخیره و بازیابی اتصال‌ها', setProfilesDesc: 'تا ۲۰ پروفایل کامل اتصال در تنظیمات محلی ذخیره می‌شود.',
		setProfileNameLabel: 'نام این اتصال (اختیاری)', setProfileNamePlaceholder: 'مثلاً گوگل شخصی یا OpenAI کاری', setProfileSaveBtn: 'ذخیرهٔ اتصال فعلی',
		setProfilesEmpty: 'هنوز اتصالی ذخیره نشده است.', setProfileRestoreBtn: 'بازیابی', setProfileEditBtn: 'ویرایش', setProfileActiveBadge: '✓ در حال اجرا', setDeleteBtn: 'حذف', setAppearanceName: 'تغییر پوسته / قالب کلی', setAppearanceDesc: 'نوع انتخاب را بین ۱۵ پوستهٔ رنگی و ۲۰ قالب چیدمان جابه‌جا کنید.', setAppearanceModeTheme: 'پوسته', setAppearanceModeLayout: 'قالب',
		setHeadFormat: '۳. تنظیمات کال‌اوت ترجمه، تاریخ، خلاصه و صفحه‌بندی',
		setCalloutName: 'نوع کال‌اوت ترجمه (Callout Type)', setCalloutDesc: 'ظاهر باکس کال‌اوت ترجمه در ابسیدین',
		setSummaryHeadName: 'عنوان هیدینگ خلاصه متن', setSummaryHeadDesc: 'تیتر بالای خلاصه در ابتدای یادداشت',
		setAutoDateName: 'درج خودکار تاریخ همراه با خلاصه', setAutoDateDesc: 'هنگام درج خلاصه در ابتدای متن، تاریخ امروز نیز اضافه می‌شود.',
		setDateTypesHead: 'نوع تاریخ و ساعت برای درج', setDateShamsi: 'درج تاریخ شمسی', setDateMiladi: 'درج تاریخ میلادی', setDateHijri: 'درج تاریخ قمری', setDateTime: 'درج ساعت',
		setDateTplName: 'قالب نمایش تاریخ‌ها', setDateTplDesc: 'متغیرها: {{weekday}} (نام روز)، {{shamsi}}، {{miladi}}، {{hijri}} و {{time}}.',
		setHashtagCountName: 'حداقل تعداد هشتگ‌ها', setHashtagCountDesc: 'تعداد هشتگ‌های پیشنهادی پیش‌فرض (در پنجره پیش‌نمایش هم قابل تغییر است)',
		setPagHead: 'تنظیمات پیش‌فرض صفحه‌بندی استاندارد (A4 / A5 / B5)',
		setHeadTemplate: '۴. ابزار تبدیل متن خام به قالب نمونه (مهندسی معکوس)',
		setTemplateIntro: 'یک نوت کامل و ویرایش‌شده را به‌عنوان «قالب نمونه» وارد کنید تا هوش مصنوعی آن را مهندسی معکوس کرده و روی متن خام شما پیاده کند.',
		setTemplateActiveBadge: '✅ قالب فعال: {{name}}', setTemplateMeta: '{{chars}} کاراکتر · {{headings}} هیدینگ · {{tags}} هشتگ',
		setTemplateEmptyBadge: '⚠️ هنوز فایل MD قالب نمونه وارد نشده است.',
		setTemplateSampleName: 'فایل MD قالب نمونه', setTemplateSampleDesc: 'محتوای نوت نمونه که متن خام باید از تمام جهات ساختاری شبیه آن شود.',
		setTemplateSamplePh: 'فایل MD قالب نمونه را وارد کنید یا متن نوت نمونه را اینجا قرار دهید...', setTemplateImportBtn: 'واردکردن فایل MD قالب نمونه', setTemplateClearBtn: 'پاک کردن قالب',
		setTemplatePromptName: 'پرامپت مهندسی معکوس قالب نمونه', setTemplatePromptDesc: 'متغیر {{template}} جایگزین قالب نمونه و {{text}} جایگزین متن خام شما می‌شود.',
		setHeadPrompts: '۵. مدیریت و شخصی‌سازی پرامپت‌ها', setImportMdBtn: 'واردکردن MD',
		setHeadSource: 'منبع‌یابی و نشانه‌گذاری متن',
		setHeadContext: '۱۰. نمایش عملیات در منوی کلیک راست', setContextDesc: 'خاموش کردن هر گزینه آن را فقط از منوی کلیک‌راست پنهان می‌کند.',
		setHeadCustom: '۶. امکانات سفارشی', setCustomDesc: 'هر امکان می‌تواند چند پرامپت زنجیره‌ای داشته باشد. متغیر {{text}} با متن جاری جایگزین می‌شود.',
		setCustomNameLabel: 'نام امکان {{n}}', setCustomPromptLabel: 'پرامپت {{n}}', setCustomDelPromptBtn: 'حذف پرامپت {{n}}',
		setCustomShowCtx: 'نمایش در منوی کلیک راست', setCustomAddPromptBtn: 'افزودن پرامپت به این امکان', setCustomDelActionBtn: 'حذف این امکان', setCustomAddActionBtn: 'افزودن امکان سفارشی',
		setResetName: 'بازنشانی تمام پرامپت‌ها به حالت پیش‌فرض (مطابق زبان فعلی)', setResetDesc: 'تمام پرامپت‌ها به نسخه استاندارد زبان انتخاب‌شده برمی‌گردند.', setResetBtn: 'بازنشانی پرامپت‌ها (Reset)',
		progConnecting: 'در حال اتصال و ارسال درخواست...', progWaitingTtft: 'در حال انتظار برای اولین پاسخ مدل...', progWaitingServer: 'در حال پردازش در موتور هوش مصنوعی...',
		progStreaming: 'دریافت زنده · ~{{tokens}} توکن', progOvertime: 'پاسخ طولانی‌تر از معمول است؛ همچنان در حال دریافت...', progFinishing: 'در حال تکمیل...', progDone: 'تکمیل شد ✓',
		progCancelled: 'درخواست توسط کاربر لغو شد.', progElapsed: 'گذشته: {{time}}', progRemaining: 'مانده: ~{{time}}', progStep: 'مرحله {{cur}} از {{total}}',
		noticeLangChanged: 'زبان پلاگین و پرامپت‌های پیش‌فرض به «{{lang}}» تغییر یافت.', noticeNoNote: 'لطفاً ابتدا یک یادداشت را باز کنید.',
		noticeEmptyNote: 'محتوای یادداشت خالی است!', noticeNoApiKey: 'لطفاً کلید API را در تنظیمات پلاگین وارد کنید.',
		noticeNoTemplate: 'هنوز فایل MD قالب نمونه در تنظیمات پلاگین وارد نشده است.', noticeCopied: 'در حافظه کپی شد!', noticeResetDone: 'تمام پرامپت‌ها به پیش‌فرض زبان فعلی بازنشانی شدند.',
		dateModalTitle: '📅 انتخاب محل درج تاریخ امروز', dateModalDesc: 'می‌توانید متن تاریخ را بررسی یا ویرایش کرده و محل درج آن در یادداشت را انتخاب کنید:',
		dateBtnCursor: '📍 درج در محل فعلی مکان‌نما', dateBtnTop: '⬆️ درج در ابتدای متن', dateBtnBottom: '⬇️ درج در انتهای متن', noticeDateInserted: 'تاریخ امروز با موفقیت درج شد.',
		paneScaleLabel: 'مقیاس کل پنل چپ (Ctrl+اسکرول):', zoomToastPane: '🔍 مقیاس پنل: {{pct}}%', zoomToastModal: '🔍 مقیاس پنجره: {{pct}}%', zoomToastAnswer: '🔍 متن پاسخ: {{pct}}%', studyMoveCenter: '🖥️ انتقال به پنل وسط', chatEditMsg: '✏️ ویرایش', chatSaveEditMsg: '✅ ثبت ویرایش',
		setHeadPaneVis: '۹. شخصی‌سازی نمایش دکمه‌ها و اجزای پنل چپ', setPaneVisDesc: 'هر دکمه یا بخشی را که در پنل سمت چپ نیاز ندارید خاموش کنید تا محیط کار شما کاملاً مطابق سلیقه‌تان باشد.', setPaneVisResetBtn: '🔄 نمایش همه موارد',
		vis_brandHeader: 'عنوان و لوگوی بالای پنل چپ', vis_zenToggleBtn: 'دکمه مخفی / نمایش (چشم 👁️)', vis_fontMenuBtn: 'دکمه تغییر فونت و اندازه (🔤)',
		vis_tooltipToggleBtn: 'دکمه روشن/خاموش تولتیپ‌ها (💬)', vis_helpTourBtn: 'دکمه راهنما و تور آموزشی (❓)',
		vis_langSelect: 'منوی انتخاب زبان (فارسی / EN / AR)', vis_themeSelect: 'منوی انتخاب پوسته (تم) در پنل چپ',
		vis_modelSelect: 'انتخابگر ۵ مدل برتر API و دکمه بروزرسانی (🔄)', vis_usagePill: 'دکمه آمار مصرف روزانه (📊)',
		vis_activeNoteRibbon: 'نوار «یادداشت فعال»', vis_scopeBar: 'دکمه‌های انتخاب محدوده («متن انتخابی» / «کل متن»)',
		vis_chatPromptDropdowns: 'سه منوی کشویی پرامپت‌های گفتگو (پژوهشی / منتخب / کوتاه)', vis_chatZoomBar: 'نوار بزرگ‌نمایی متن در تب گفتگو',
		vis_studyZoomBar: 'نوار بزرگ‌نمایی متن در تب مطالعه', vis_studyContextBanner: 'نوار مشخصات فایل و متن مبنا در تب مطالعه'
	},
	en: {
		pluginTitle: PLUGIN_BRAND_NAME, paneBrand: PLUGIN_BRAND_NAME + ' (' + PLUGIN_AUTHOR + ')', paneDisplayText: PLUGIN_BRAND_NAME,
		activeNoteLabel: 'Active Note:', noActiveNote: 'No active note open',
		tabChat: '💬 Chat', tabTools: '🗂️ Tools', tabStudy: '📖 Study',
		scopeNote: '📄 Full Text', scopeSelection: '✂️ Selection Only',
		scopeBadgeSelection: '✂️ Applied to selected text ({{chars}} chars)',
		scopeBadgeNote: '📄 Applied to full text',
		noticeNoSelection: 'No text is selected! Select text in your note or switch scope to "📄 Full Text".',
		studyHistoryTitle: 'Study History (Last 15)', studyHistoryDeleteSel: '🗑️ Delete Selected ({{count}})',
		studyHistoryClear: '🗑️ Clear',
		studyHistoryEmpty: 'No study items recorded yet.',
		studyHistoryFileLabel: 'File:', studyHistorySourceLabel: 'For:',
		studySourceSel: 'Selected text', studySourceHeadings: 'Checked headings', studySourceNote: 'Full note', studySourceChat: 'Chat question',
		btnSaveSeparateNote: '💾 Save ▾', btnSaveShort: '💾 Save ▾', noticeSavedSeparateNote: 'Saved successfully: {{path}}', noticeSaveNoteEmpty: 'Nothing to save.',
		saveOptDefaultFolder: '1. Save in Default Location', saveOptSourceDir: '2. Save in Source Folder', saveOptSourceSubfolder: '3. Save in Folder Named After Source', saveOptPluginData: '4. Save in ...',
		savePickerTitle: 'Choose Save Location in Vault', savePickerDesc: 'Pick an existing folder below or type a new folder path in your Obsidian vault:', savePickerSearchPh: 'Search vault folders...', savePickerFolderLabel: 'Destination folder path (empty = vault root)', savePickerFolderPh: 'e.g. Notes/AI-Saved (or empty for /)', savePickerRootLabel: '🏠 Vault Root (/)', savePickerFileNameLabel: 'File name (without .md)', savePickerBtnSave: '💾 Save Here', savePickerEmptyMatch: 'No matching folders found.',
		setHeadSave: '7. Output Save Location & Default Name', setSaveFolderName: 'Default Save Location', setSaveFolderDesc: 'Vault folder path used when choosing "Save in Default Folder" (e.g., AI-Notes).', setSaveFolderPh: 'e.g., AI-Notes/Saved', setSaveFolderPickPh: 'Pick existing folder...',
		setSaveNameLabel: 'Default Save Name', setSaveNameDesc: 'Default filename prefix used with "Save in Default Folder" (combined with source name and question/tool).', setSaveNamePh: 'e.g., Research-Note',
		headingModeHint: '☑️ Heading checkboxes active in note ({{count}} selected)', headingModeClear: 'Clear ticks', headingModeReady: '☑️ Tick checkboxes next to note headings or highlight text',
		chatClear: '🗑️ Reset',
		chatEmptyTitle: 'Smart Research Chat with Your Note', chatEmptyDesc: 'Ask a question below or pick a starter card:',
		starter1Title: 'Core Thesis & Essence', starter1Desc: 'Extract central claim', starter1Prompt: 'Explain the main thesis and primary argument of this text concisely.',
		starter2Title: 'Critical Review', starter2Desc: 'Evaluate logical strengths & gaps', starter2Prompt: 'Critically evaluate the arguments in this text and highlight strengths and gaps.',
		starter3Title: '5 Key Questions', starter3Desc: 'Deep questions with answers', starter3Prompt: 'Generate 5 deep questions with concise answers based on this text.',
		starter4Title: 'Glossary & Terms', starter4Desc: 'Explain technical terms', starter4Prompt: 'List specialized terms in this text and explain each clearly.',
		starter5Title: 'Specialized Glossary Table', starter5Desc: 'Create a full glossary table of all technical terms', starter5Prompt: 'Extract all specialized vocabulary and technical terms appearing in this text and present them as a complete Markdown glossary table with columns: # | Specialized Term | English / Original Equivalent | Clear Definition | Usage / Context in Text.',
		msgUser: '👤 You', msgAssistant: '✨ Assistant', btnCopy: '📋 Copy', btnCopyClipboard: '📋 Copy to Clipboard',
		btnAppendEnd: '➕ Append to Note', btnInsertCallout: '📦 Insert as Callout', btnInsertFootnote: '📝 Insert as Footnote', btnMoveStudy: '📖 Send to Study Tab',
		chatPlaceholder: 'Ask anything about this note or selection...', chatHint: 'Enter to send · Shift+Enter for new line',
		chatSending: '⏳ Analyzing...', chatSend: 'Send ➤', chatTaskLabel: 'AI Chatbot Response',
		chatResearchDropdown: 'Academic Research Prompts', chatCuratedDropdown: 'Pro Research & Study', chatFavoritesDropdown: 'User Favorite Prompts', chatShortDropdown: 'Short Text Prompts',
		chatResearchShort: 'Research', chatCuratedShort: 'Pro Research & Study', chatFavoritesShort: 'Favorites', chatShortShort: 'Short', usagePillTiny: '📊 {{tokens}}',
		chatRespLangLabel: 'Reply Lang:', chatRespLangPlugin: 'Plugin Language', chatRespLangNote: 'Note Language',
		chatFavoritesEmpty: 'No favorite prompts yet. Click ☆ next to any prompt to save it here.',
		chatFavoriteAddTip: 'Add to Favorites', chatFavoriteRemoveTip: 'Remove from Favorites', chatStarterToggleTitle: '💡 Suggested Prompts', paneThemeBtn: 'Theme', paneLayoutBtn: 'Layout',
		chatPromptSearchPh: 'Search {{count}} prompts...', chatPromptClearSel: 'Clear Selected', chatPromptNoMatch: 'No matching prompts found.',
		chatConstraintsActiveHead: 'Active Academic Guardrails (auto-applied to every chat):', chatConstraintsLead: 'Mandatory Academic Constraints (strictly enforce):',
		chatMultiPromptLead: 'Please apply all of the following tasks together to the text:', chatExtraNoteLead: 'Additional instruction / question:',
		studyEmptyTitle: 'Study & Preview Desk is Empty', studyEmptyDesc: 'Run any tool from Tools or click Pin to Left Pane from any popup.',
		studyGoTools: '🗂️ Open Tools Tab', studyEditMode: '✏️ Edit Raw', studyPreviewMode: '📖 Read Mode', studyClose: '✖ Close', studyZoomLabel: '🔍 Text Size:', studyZoomReset: 'Reset to 100%',
		catTranslationTitle: '🌐 Specialized Translation', catTranslationSub: 'Accurate translation with callout insertion',
		catAnalysisTitle: '🧠 Analysis, Research & Sourcing', catAnalysisSub: 'Summarization, explanation, and source verification',
		catWritingTitle: '✍️ Writing, Editing & Templates', catWritingSub: 'Restructure, reverse-engineer templates, titles & hashtags, rewrite, and diacritics',
		catMetadataTitle: '🏷️ Organization, Metadata & Pagination', catMetadataSub: 'Clean pagination, export & print, dates, and inline prompts',
		catSearchTitle: '🔍 Smart Content Search', catSearchSub: 'Fuzzy, diacritic-insensitive search across notes',
		catCustomTitle: '✨ My Custom Actions', catCustomSub: 'Personalized chained prompt workflows',
		act_translatePersian: 'Translate to Persian', act_translateArabic: 'Translate to Arabic', act_translateEnglish: 'Translate to English',
		act_summarize: 'Comprehensive Summary', act_explain: 'Explain & Clarify', act_keypoints: 'Extract Key Points', act_sources: 'Find Sources & Evidence',
		act_templateTransform: 'Convert to Sample Template', act_organize: 'Structural Editing', act_rewrite: 'Rewrite & Polish', act_formal: 'Convert to Formal Tone', act_tashkeel: 'Punctuation & Diacritics',
		act_titles: 'Smart Titles & Hashtags', act_paginateNote: 'Standard Pagination (A4/A5)', act_date: 'Insert Date & Time', act_inlinePrompts: 'Run Inline Prompts',
		act_searchNote: 'Search Current Note', act_searchVault: 'Search Entire Vault',
		menuFloatingChat: '✨ Floating Chatbot', menuChatLeft: '💬 Chat with Note in Left Pane', menuToolsLeft: '🗂️ Open Tools in Left Pane',
		floatingChatTitle: '✨ Floating Chatbot', floatingChatPlaceholder: 'Ask about this text...', floatingChatSend: 'Send ➤', floatingChatTransfer: '📌 Move to Left Pane', floatingChatAskMore: '💬 Follow-up', floatingChatThinking: '⏳ Thinking...', selectionFabLabel: '✨ AI Chat',
		fontMenuTitle: '🔤 Plugin Font & Size', fontSelectLabel: 'Interface Font:', fontSizeLabel: 'Global Font Size:', fontResetBtn: 'Reset', focusToggleTip: 'Show / Hide Menus (Full-View Focus Mode)',
		setCustomFontsName: 'Custom Interface Fonts', setCustomFontsDesc: 'Comma-separated installed font names (e.g., Inter, Georgia, Dana) added to the Left-Pane font menu.', setCustomFontsPh: 'Inter, Georgia, Dana',
		setSelectionFabName: 'Floating Selection Button (Fade-in)', setSelectionFabDesc: 'Shows a subtle fade-in "✨ AI Chat" button near highlighted text to open Floating Chatbot in 1 click.',
		setHeadHotkeys: '8. Keyboard Shortcuts (Hotkeys) for All Tools', setHotkeysDesc: 'Assign or clear a custom hotkey for any plugin tool directly below.', setHotkeySetBtn: '⌨️ Set Hotkey', setHotkeyClearBtn: '✕', setHotkeyNotSet: 'Not set', setHotkeyPressPrompt: 'Press your desired key combination (e.g. Ctrl+Alt+T) — press Esc to cancel:', setHotkeySaved: 'Hotkey "{{key}}" saved.', setHotkeyCleared: 'Hotkey cleared.', setHotkeyOpenObsidian: '⚙️ Open Obsidian Hotkeys',
		hubTitle: '✨ ' + PLUGIN_BRAND_NAME, hubOpenChat: '💬 Open Chatbot in Left Pane', hubOpenTools: '🗂️ Open Tools in Left Pane',
		hubTour: '❓ Interactive Guided Tour', hubLeftToggle: 'Send results directly to Left Pane', hubThemeLabel: '🎨 Theme:', hubLangLabel: '🌐 Language:',
		hubAllHidden: 'All actions are hidden from the context menu.', btnTransferLeft: '📌 Show in Left Pane',
		btnInsertSummaryTop: '⬆️ Prepend to Note', btnInsertSummaryCallout: '📦 Insert as Callout', btnCopySummary: '📋 Copy to Clipboard', btnCancel: 'Cancel',
		btnInsertTransCallout: '📦 Insert as Callout', btnAddTop: '⬆️ Prepend to Note', btnAddBottom: '⬇️ Append to Note',
		btnReplaceSel: '🔁 Replace Selected Text', btnReplaceAll: '⚠️ Replace Entire Note',
		btnReplaceSelTpl: '🔁 Replace Selected Text', btnReplaceAllTpl: '✅ Replace Entire Note with Template',
		summaryModalTitle: 'AI Summary Preview', summaryModalDesc: 'Review or edit the summary before applying:', resultModalDesc: 'AI result is ready. Choose how to apply it:',
		titlesModalTitle: '🏷️ Smart Titles & Hashtags Manager', titlesModalDesc: 'Edit or refresh (🔄) any title and assign independent roles:',
		btnRefreshAllTitles: '🔄 Regenerate All 3 Titles',
		roleRename: '📄 Filename', roleH1: '📌 Main Heading (H1)', roleExtraH2: '🔖 Subtitle (H2)',
		btnRenameFile: 'Rename', btnInsertH1: 'Insert H1', btnInsertH2: 'Insert H2',
		batchIncludeTagsEnd: 'Append hashtags to end of note', batchIncludeTagsYaml: 'Add hashtags to YAML (tags)',
		batchIncludeInlineTags: 'Inline hashtagging (within text)',
		advHashtagSettingsTitle: '⚙️ Advanced Hashtag Settings (Inline Hashtags)',
		advInlineHashtagsEnable: 'Enable inline hashtagging (convert key terms/places directly into #hashtags inside text)',
		advInlineHashtagsHint: 'You can use inline hashtagging, end-of-note hashtags, and/or YAML tags independently or together.',
		btnGenerateInlineTags: '✨ Preview Inline Hashtags',
		btnApplyInlineTags: '✅ Apply Inline-Hashtagged Text',
		inlineHashtagsPreviewLabel: 'Inline-Hashtagged Text Preview (Editable):',
		noticeInlineTagsApplied: 'Inline hashtags applied to note!',
		batchApplyBtn: '✅ Apply Selected Roles Together', batchInsertAllTitlesBtn: '📑 Insert All Titles Together',
		hashtagsHeading: 'Suggested Hashtags:', hashtagCountInlineLabel: 'Count:', btnRefreshHashtags: '🔄 Regenerate Hashtags',
		btnAppendHashtags: '➕ Append to Note', btnYamlHashtags: '🗂️ Add to YAML tags', btnCopyHashtags: '📋 Copy Hashtags',
		noticeBatchApplied: 'Combined title & hashtag selections applied!', noticeAllTitlesInserted: 'All titles inserted at the top.',
		noticeYamlTagsAdded: 'Hashtags added to YAML tags.', noticeTop5Updated: 'Top 5 API models updated!',
		noticeModelSwitched: 'Active model switched to "{{model}}".',
		usagePillShort: '📊 Today: {{tokens}} · {{bytes}}',
		usageModalTitle: '📊 Daily Data & Token Usage', usageModalDesc: 'Real-time daily report of requests, tokens, and data transferred with AI APIs:',
		usageKpiRequests: 'Requests Today', usageKpiTokens: 'Total Tokens Today', usageKpiInOut: 'Input / Output Tokens', usageKpiBytes: 'Data Volume Today',
		usageByModelHead: 'Today\'s Breakdown by Model', usageHistoryHead: 'Recent Daily History',
		usageColModel: 'Model', usageColDate: 'Date', usageColReq: 'Requests', usageColTokens: 'Tokens', usageColData: 'Data',
		usageNoData: 'No API requests recorded today yet.', usageResetTodayBtn: '🗑️ Reset Today\'s Stats',
		setUsageName: '📊 Daily Data & Token Usage', setUsageDesc: 'Today: {{req}} requests · {{tokens}} tokens · {{bytes}} data', setUsageBtn: '📊 View Daily Usage',
		pagModalTitle: '📑 Standard Note Pagination (A4 / A5 / B5)', pagModalDesc: '100% clean pure-Markdown pagination with zero raw HTML clutter in Editing Mode:',
		pagSummaryStat: 'Total: {{pages}} {{size}} pages', pagSummarySub: 'Capacity: ~{{chars}} chars/page · Note length: {{len}} chars',
		pagSizeLabel: 'Standard Page Size', pagDensityLabel: 'Text Density / Print Scale',
		pagDensityCompact: 'Compact (+20%)', pagDensityStandard: 'Standard Print (Recommended)', pagDensitySpacious: 'Spacious (-20%)',
		pagCustomCharsLabel: 'Custom Characters per Page', pagNumPosLabel: 'Page Number Position',
		pagPosTop: 'Top of each page', pagPosBottom: 'Bottom of each page', pagPosBoth: 'Both top & bottom',
		pagDividerStyleLabel: 'Clean Divider Between Pages (Editing-Mode Safe)',
		pagDivHr: 'Standard Markdown Rule (--- · auto page-break in PDF)', pagDivStars: 'Markdown Asterisk Break (***)', pagDivBlank: 'Clean Blank Spacing Only',
		pagNumFormatLabel: 'Page Number Format ({{page}} and {{total}})',
		pagToggleNumbers: 'Insert Page Numbers', pagToggleDivider: 'Insert Divider Between Pages', pagToggleLocDigits: 'Localized Digits',
		pagApplyBtn: '✅ Apply Pagination to Note', pagStripBtn: '🧹 Remove Previous Pagination',
		pagExportBtn: '📤 Export', pagPrintBtn: '🖨️ Print',
		act_exportNote: 'Export (PDF / Word / HTML / JPG)', act_printNote: 'Print Note (Full Studio)', btnClose: 'Close',
		exportModalTitle: '📤 Export Note Studio', printModalTitle: '🖨️ Print Note Studio',
		exportModalDesc: 'Configure page size, background, margins, typography, and format with live preview.',
		expModeExport: '📤 Export File', expModePrint: '🖨️ Direct Print',
		expFormatLabel: 'Export Format', expBgLabel: 'Page Background',
		expBgWhite: 'Pure White (Paper)', expBgObsidian: 'Obsidian Theme Background', expBgSepia: 'Warm Sepia', expBgDark: 'Dark Mode',
		expPageSizeLabel: 'Page Size', expOrientationLabel: 'Orientation',
		expOrientPortrait: 'Portrait', expOrientLandscape: 'Landscape',
		expCustomWLabel: 'Custom Width (mm)', expCustomHLabel: 'Custom Height (mm)',
		expMarginPresetLabel: 'Margins (Text to Edge)',
		expMarginNormal: 'Normal (20 mm)', expMarginNarrow: 'Narrow (10 mm)', expMarginWide: 'Wide (30 mm)', expMarginMinimal: 'Minimal (5 mm)', expMarginNone: 'None (0 mm)', expMarginCustom: 'Custom',
		expMarginTop: 'Top (mm)', expMarginRight: 'Right (mm)', expMarginBottom: 'Bottom (mm)', expMarginLeft: 'Left (mm)',
		expFontLabel: 'Font Family', expFontObsidian: 'Current Obsidian Font',
		expFontSizeLabel: 'Font Size (px)', expLineHeightLabel: 'Line Height',
		expDirLabel: 'Text Direction', expDirAuto: 'Auto (RTL/LTR)', expDirRtl: 'RTL', expDirLtr: 'LTR',
		expAlignLabel: 'Text Alignment', expAlignStart: 'Natural Start', expAlignJustify: 'Justify', expAlignCenter: 'Center',
		expScopeLabel: 'Content Scope', expScopeNote: 'Entire Note', expScopeSel: 'Selected Text Only',
		expToggleYaml: 'Include YAML Frontmatter', expTogglePageBreak: 'Treat --- as Page Break',
		expToggleHeader: 'Show Note Title Header', expToggleFooter: 'Show Date Footer', expToggleBorder: 'Subtle Page Border',
		expPageRangeModeLabel: 'Page Range', expPageRangeAll: 'Entire Note (All Pages)', expPageRangeCustom: 'Specific Pages / Range',
		expPageRangeSpecLabel: 'Pages (e.g. 1-10 or 1, 3, 5-8)', expPageRangePlaceholder: 'e.g. 1-10 or 1, 3, 5-8',
		expPageRangeStatus: 'Selected: {{sel}} of {{total}} pages', expPageRangeInvalid: 'Invalid page range (e.g. 1-10 or 1,3,5)',
		expToggleWordPagination: 'Standard Word Pagination (page breaks for Word / PDF)',
		expToggleFootnotesPerPage: 'Footnotes at bottom of each page (Word / PDF)',
		expImgScaleLabel: 'Image Scale', expImgQualityLabel: 'JPG Quality',
		expPreviewTitle: 'Live Page Preview', expPreviewNote: 'Page proportions, margins, and background match your output.',
		expBtnDownload: '💾 Export & Download', expBtnPrintNow: '🖨️ Print Now',
		expNoticeDone: '{{fmt}} export is ready and downloaded!', expNoticePrintFallback: 'Print dialog opened. Choose your printer or Save as PDF.',
		setHijriOffsetName: 'Hijri–Shamsi Date Alignment (Day Offset)',
		setHijriOffsetDesc: 'Adjust Hijri calendar date by 0, -1, or +1 day to match your local calendar. Today preview: {{preview}}',
		setHijriOffset0: '0 (Default)', setHijriOffsetMinus1: '-1 (1 day back)', setHijriOffsetPlus1: '+1 (1 day forward)',
		pagAppliedNotice: 'Note paginated into {{pages}} {{size}} pages!', pagStrippedNotice: 'Previous pagination markers removed.',
		searchNoteTitle: 'Smart Search in Current Note', searchVaultTitle: 'Smart Search Across Vault',
		searchDesc: 'Line-by-line fuzzy search. Use "exact phrase", +/space (AND), / (OR), -word (exclude).',
		searchPlaceholder: 'Search query...', btnSearch: 'Search', btnSwitchVault: 'Switch to Vault', btnSwitchNote: 'Switch to Note',
		btnSendSearchLeft: '📌 Move Search to Left Pane', searchSummary: 'Found {{count}} matches across {{notes}} notes.', searchEmpty: 'No matches found.', searchShowMore: 'Show more',
		modelsModalTitle: 'Available API Models ({{count}})', modelsModalDesc: 'Click any model to activate.', modelsFilterPlaceholder: 'Filter models...',
		advisorTitle: '🧠 Smart Model Advisor', advisorDesc: 'Models analyzed for text quality and low token cost:',
		advisorTabBalanced: '⚡ Balanced & Low Cost', advisorTabEconomy: '💰 Lowest Token Cost', advisorTabQuality: '🎓 Highest Precision',
		advisorSummary: '{{eligible}} text models out of {{total}} API models.', advisorCurrentModel: 'Active: {{model}}',
		advisorNoModels: 'No suitable text models found.', advisorRank1: '🥇 #1 Pick', advisorRank2: '🥈 #2 Pick', advisorRank3: '🥉 #3 Pick', advisorRankN: 'Option #{{n}}',
		advisorScoreLine: 'Token Savings: {{token}}/10  |  Quality: {{quality}}/10', advisorCurrentBtn: '✓ Active Model', advisorSelectBtn: 'Select Model',
		advisorAiHint: 'Zero tokens used above. For deeper AI comparison:', advisorAiBtn: '🤖 Deep AI Analysis', advisorAiLoading: '⏳ Analyzing...', advisorFreeTag: '🎁 Free',
		importPromptTitle: 'Import Prompt from Markdown', importPromptDesc: 'Pick a file from your vault or device.',
		importTemplateTitle: 'Import Sample Template MD File', importTemplateDesc: 'Choose your reference template note from vault or device.',
		importDeviceBtn: 'Choose MD File from Device (Outside Vault)', importVaultSearch: 'Search MD files in vault...', importNoMatch: 'No matching MD files found.',
		setHeadAppearance: PLUGIN_BRAND_NAME + ' (v{{ver}})',
		setLangName: '🌐 Plugin Language & Default Prompts', setLangDesc: 'Switches all UI text, direction, tooltips, and default prompts.',
		setThemeName: 'Independent Plugin Theme (15 UI Themes)', setThemeDesc: 'Choose the visual palette.',
		setTooltipName: 'Interactive Tooltips & Guided Tour', setTooltipDesc: 'Show rich hover tooltips across all buttons and settings.', setTourBtn: '❓ Start Guided Tour',
		setHeadApi: '1. AI API Connection Settings',
		setPresetName: 'Quick Provider Preset', setPresetDesc: 'Auto-fill format, URL, and default model.',
		setFormatName: 'API Format', setFormatDesc: 'Most services use OpenAI-Compatible format.',
		setBaseUrlName: 'Server Base URL', setBaseUrlDesc: 'Base API endpoint URL',
		setApiKeyName: 'API Key', setApiKeyDesc: 'Stored locally in Obsidian settings',
		setModelName: 'Model ID', setModelDesc: 'Example: gemini-3.0-flash, gpt-4o-mini, deepseek-chat (For first-time setup, leave Model ID empty and use the Show Models List button)',
		setTestRowName: 'Test Connection & Smart Model Picker', setTestRowDesc: 'Verify connection, browse models, or get low-token recommendations',
		setTestBtn: 'Test API', setModelsBtn: 'Show Model List', setAdvisorBtn: '🧠 Smart Model Advisor',
		setProfilesHead: 'Saved Connection Profiles', setProfilesDesc: 'Save up to 20 complete API configurations.',
		setProfileNameLabel: 'Profile Name (Optional)', setProfileNamePlaceholder: 'e.g., Personal Gemini', setProfileSaveBtn: 'Save Current Connection',
		setProfilesEmpty: 'No saved connection profiles yet.', setProfileRestoreBtn: 'Restore', setProfileEditBtn: 'Edit', setProfileActiveBadge: '✓ Active', setDeleteBtn: 'Delete', setAppearanceName: 'Theme / Layout Style', setAppearanceDesc: 'Switch between 15 color themes and 20 layout templates.', setAppearanceModeTheme: 'Theme', setAppearanceModeLayout: 'Layout',
		setHeadFormat: '3. Translation Callout, Date, Summary & Pagination Settings',
		setCalloutName: 'Translation Callout Type', setCalloutDesc: 'Obsidian callout type (quote, info, note, abstract)',
		setSummaryHeadName: 'Summary Heading', setSummaryHeadDesc: 'Heading inserted above summaries',
		setAutoDateName: 'Auto-Insert Date with Summary', setAutoDateDesc: 'Prepend today\'s date with summary.',
		setDateTypesHead: 'Enabled Date & Time Types', setDateShamsi: 'Include Persian Date', setDateMiladi: 'Include Gregorian Date', setDateHijri: 'Include Hijri Date', setDateTime: 'Include Time',
		setDateTplName: 'Date Line Template', setDateTplDesc: 'Variables: {{weekday}}, {{shamsi}}, {{miladi}}, {{hijri}}, {{time}}.',
		setHashtagCountName: 'Default Hashtag Count', setHashtagCountDesc: 'Default count (can also be adjusted live in preview)',
		setPagHead: 'Default Standard Pagination Settings (A4 / A5 / B5)',
		setHeadTemplate: '4. Sample Template Conversion (Reverse-Engineering)', setTemplateIntro: 'Import a styled MD note so AI applies its structure to raw text.',
		setTemplateActiveBadge: '✅ Active Template: {{name}}', setTemplateMeta: '{{chars}} chars · {{headings}} headings · {{tags}} tags',
		setTemplateEmptyBadge: '⚠️ No sample MD template imported yet.',
		setTemplateSampleName: 'Sample Template MD Content', setTemplateSampleDesc: 'Reference note structure.',
		setTemplateSamplePh: 'Import or paste sample MD note here...', setTemplateImportBtn: 'Import Sample Template MD', setTemplateClearBtn: 'Clear Template',
		setTemplatePromptName: 'Reverse-Engineering Prompt', setTemplatePromptDesc: '{{template}} and {{text}} placeholders.',
		setHeadPrompts: '5. Prompt Management & Customization', setImportMdBtn: 'Import MD',
		setHeadSource: 'Source Verification & Diacritics',
		setHeadContext: '10. Right-Click Context Menu Visibility', setContextDesc: 'Hiding an item affects only the right-click menu.',
		setHeadCustom: '6. Custom Chained Actions', setCustomDesc: 'Chain multiple prompts with {{text}}.',
		setCustomNameLabel: 'Action {{n}} Name', setCustomPromptLabel: 'Prompt {{n}}', setCustomDelPromptBtn: 'Remove Prompt {{n}}',
		setCustomShowCtx: 'Show in Right-Click Menu', setCustomAddPromptBtn: 'Add Chained Prompt', setCustomDelActionBtn: 'Delete Action', setCustomAddActionBtn: 'Add Custom Action',
		setResetName: 'Reset All Prompts to Current Language Defaults', setResetDesc: 'Restores all built-in prompts for the active language.', setResetBtn: 'Reset Prompts',
		progConnecting: 'Connecting...', progWaitingTtft: 'Waiting for first token...', progWaitingServer: 'Processing on AI engine...',
		progStreaming: 'Live streaming · ~{{tokens}} tokens', progOvertime: 'Taking longer than usual; still receiving...', progFinishing: 'Finalizing...', progDone: 'Completed ✓',
		progCancelled: 'Request cancelled by user.', progElapsed: 'Elapsed: {{time}}', progRemaining: 'Est. left: ~{{time}}', progStep: 'Step {{cur}} of {{total}}',
		noticeLangChanged: 'Language & default prompts switched to "{{lang}}".', noticeNoNote: 'Please open a Markdown note first.',
		noticeEmptyNote: 'The active note is empty!', noticeNoApiKey: 'Please enter your API Key in settings.',
		noticeNoTemplate: 'No sample MD template imported yet.', noticeCopied: 'Copied to clipboard!', noticeResetDone: 'All prompts reset.',
		dateModalTitle: '📅 Choose Where to Insert Today\'s Date', dateModalDesc: 'Review or edit the date line below and choose where to insert it in your note:',
		dateBtnCursor: '📍 Insert at Cursor Position', dateBtnTop: '⬆️ Insert at Top of Note', dateBtnBottom: '⬇️ Insert at Bottom of Note', noticeDateInserted: 'Today\'s date inserted.',
		paneScaleLabel: 'Left Pane Zoom (Ctrl+Scroll):', zoomToastPane: '🔍 Pane Zoom: {{pct}}%', zoomToastModal: '🔍 Window Zoom: {{pct}}%', zoomToastAnswer: '🔍 Answer Text: {{pct}}%', studyMoveCenter: '🖥️ Move to Center', chatEditMsg: '✏️ Edit', chatSaveEditMsg: '✅ Save Edit',
		setHeadPaneVis: '9. Customize Left Pane Buttons & Elements', setPaneVisDesc: 'Toggle any button or section in the Left Pane on or off to match your personal workflow.', setPaneVisResetBtn: '🔄 Show All',
		vis_brandHeader: 'Top Brand Title & Version', vis_zenToggleBtn: 'Show / Hide Focus Eye Button (👁️)', vis_fontMenuBtn: 'Font & Size Switcher Button (🔤)',
		vis_tooltipToggleBtn: 'Tooltips Toggle Button (💬)', vis_helpTourBtn: 'Help & Guided Tour Button (❓)',
		vis_langSelect: 'Language Selector (FA / EN / AR)', vis_themeSelect: 'Theme Selector in Left Pane',
		vis_modelSelect: 'Top-5 API Model Switcher & Refresh (🔄)', vis_usagePill: 'Daily Usage Button (📊)',
		vis_activeNoteRibbon: 'Active Note Ribbon', vis_scopeBar: 'Scope Switcher (Selection Only / Full Text)',
		vis_chatPromptDropdowns: '3 Chat Prompt Dropdowns (Research / Curated / Short)', vis_chatZoomBar: 'Chat Text Zoom Bar',
		vis_studyZoomBar: 'Study Text Zoom Bar', vis_studyContextBanner: 'Study Source Note Context Banner'
	},
	ar: {
		pluginTitle: PLUGIN_BRAND_NAME, paneBrand: PLUGIN_BRAND_NAME + ' (' + PLUGIN_AUTHOR + ')', paneDisplayText: PLUGIN_BRAND_NAME,
		activeNoteLabel: 'الملاحظة النشطة:', noActiveNote: 'لا توجد ملاحظة مفتوحة',
		tabChat: '💬 محادثة', tabTools: '🗂️ الأدوات', tabStudy: '📖 المطالعة',
		scopeNote: '📄 كامل النص', scopeSelection: '✂️ النص المحدد',
		scopeBadgeSelection: '✂️ مطبّق على النص المحدد ({{chars}} حرف)',
		scopeBadgeNote: '📄 مطبّق على كامل النص',
		noticeNoSelection: 'لم يتم تحديد أي نص! يرجى تحديد جزء من النص أو اختيار «📄 كامل النص».',
		studyHistoryTitle: 'سجل المطالعة (آخر ١٥ عنصراً)', studyHistoryDeleteSel: '🗑️ حذف المحدد ({{count}})',
		studyHistoryClear: '🗑️ مسح',
		studyHistoryEmpty: 'لا توجد عناصر في سجل المطالعة بعد.',
		studyHistoryFileLabel: 'الملف:', studyHistorySourceLabel: 'بالنسبة لـ:',
		studySourceSel: 'النص المحدد', studySourceHeadings: 'العناوين المحددة', studySourceNote: 'كامل الملاحظة', studySourceChat: 'سؤال المحادثة',
		btnSaveSeparateNote: '💾 حفظ ▾', btnSaveShort: '💾 حفظ ▾', noticeSavedSeparateNote: 'تم الحفظ بنجاح: {{path}}', noticeSaveNoteEmpty: 'لا يوجد محتوى للحفظ.',
		saveOptDefaultFolder: '١. الحفظ في الموقع الافتراضي', saveOptSourceDir: '٢. الحفظ في مجلد المصدر', saveOptSourceSubfolder: '٣. الحفظ في مجلد باسم المصدر', saveOptPluginData: '٤. الحفظ في ...',
		savePickerTitle: 'اختيار مكان الحفظ في خزنة أوبسيديان', savePickerDesc: 'اختر مجلداً من القائمة أدناه أو اكتب مسار مجلد جديد داخل الخزنة:', savePickerSearchPh: 'البحث في مجلدات الخزنة...', savePickerFolderLabel: 'مسار المجلد الهدف (فارغ = جذر الخزنة)', savePickerFolderPh: 'مثال: Notes/AI-Saved (أو فارغ للجذر /)', savePickerRootLabel: '🏠 جذر الخزنة (/)', savePickerFileNameLabel: 'اسم الملف (بدون .md)', savePickerBtnSave: '💾 حفظ هنا', savePickerEmptyMatch: 'لم يتم العثور على مجلدات مطابقة.',
		setHeadSave: '٧. إعدادات مكان واسم حفظ المخرجات', setSaveFolderName: 'اختيار مكان الحفظ الافتراضي', setSaveFolderDesc: 'مسار المجلد داخل الخزنة عند اختيار «حفظ في المجلد الافتراضي».', setSaveFolderPh: 'مثال: AI-Notes/Saved', setSaveFolderPickPh: 'اختيار سريع لمجلد موجود...',
		setSaveNameLabel: 'اختيار اسم الحفظ الافتراضي', setSaveNameDesc: 'الاسم الافتراضي المستخدم مع «حفظ في المجلد الافتراضي» (يُدمج مع اسم المصدر والسؤال/الأداة).', setSaveNamePh: 'مثال: ملاحظة-بحثية',
		headingModeHint: '☑️ مربعات اختيار العناوين مفعّلة في النص ({{count}} محدد)', headingModeClear: 'مسح التحديد', headingModeReady: '☑️ يمكنك وضع علامة بجانب عناوين النص أو تحديد جزء منه',
		chatClear: '🗑️ بدء جديد',
		chatEmptyTitle: 'محادثة علمية ذكية مع ملاحظتك', chatEmptyDesc: 'اكتب سؤالك أو اختر أحد التحليلات الجاهزة:',
		starter1Title: 'الخلاصة والفكرة المحورية', starter1Desc: 'استخراج الرسالة الأساسية', starter1Prompt: 'اشرح الفكرة الرئيسية والحجة الأساسية في هذا النص بإيجاز.',
		starter2Title: 'نقد علمي للحجج', starter2Desc: 'تقييم القوة والغموض المنطقي', starter2Prompt: 'راجع الحجج منطقياً وبيّن نقاط القوة والغموض المحتمل.',
		starter3Title: '٥ أسئلة محورية', starter3Desc: 'أسئلة عميقة مع إجابات', starter3Prompt: 'استخرج ٥ أسئلة عميقة مع إجابات موجزة من هذا النص.',
		starter4Title: 'معجم المصطلحات', starter4Desc: 'شرح المفاهيم الصعبة', starter4Prompt: 'اسرد المصطلحات التخصصية في هذا النص واشرحها بوضوح.',
		starter5Title: 'جدول المعجم التخصصي', starter5Desc: 'إنشاء معجم جدولي لجميع المصطلحات التخصصية في النص', starter5Prompt: 'استخرج جميع الكلمات والمصطلحات التخصصية الواردة في هذا النص وقدّمها في جدول معجم (Glossary) منظّم بالأعمدة: # | المصطلح التخصصي | المقابل الأجنبي | التعريف الدقيق | السياق في النص.',
		msgUser: '👤 سؤالك', msgAssistant: '✨ إجابة المساعد', btnCopy: '📋 نسخ', btnCopyClipboard: '📋 نسخ إلى الحافظة',
		btnAppendEnd: '➕ إدراج في نهاية الملاحظة', btnInsertCallout: '📦 إدراج كـ Callout', btnInsertFootnote: '📝 إدراج كحاشية سفلية', btnMoveStudy: '📖 نقل إلى المطالعة',
		chatPlaceholder: 'اكتب سؤالك حول الملاحظة أو النص المحدد...', chatHint: 'Enter للإرسال · Shift+Enter لسطر جديد',
		chatSending: '⏳ جارٍ التحليل...', chatSend: 'إرسال ➤', chatTaskLabel: 'رد المحادثة الذكية',
		chatResearchDropdown: 'أوامر البحث العلمي', chatCuratedDropdown: 'بحث ودراسة احترافية', chatFavoritesDropdown: 'الأوامر المفضلة للمستخدم', chatShortDropdown: 'الأوامر النصية القصيرة',
		chatResearchShort: 'بحثي', chatCuratedShort: 'بحث ودراسة احترافية', chatFavoritesShort: 'المفضلة', chatShortShort: 'قصير', usagePillTiny: '📊 {{tokens}}',
		chatRespLangLabel: 'لغة الرد:', chatRespLangPlugin: 'حسب لغة الإضافة', chatRespLangNote: 'حسب لغة الملاحظة',
		chatFavoritesEmpty: 'لا توجد أوامر مفضلة بعد. اضغط على ☆ بجانب أي أمر لإضافته هنا.',
		chatFavoriteAddTip: 'إضافة إلى المفضلة', chatFavoriteRemoveTip: 'إزالة من المفضلة', chatStarterToggleTitle: '💡 خيارات مقترحة', paneThemeBtn: 'المظهر', paneLayoutBtn: 'القالب',
		chatPromptSearchPh: 'البحث في {{count}} أمر...', chatPromptClearSel: 'مسح المحدد', chatPromptNoMatch: 'لم يتم العثور على أوامر مطابقة.',
		chatConstraintsActiveHead: 'القيود العلمية المفعّلة (تُطبَّق تلقائياً على جميع المحادثات):', chatConstraintsLead: 'القيود العلمية الإلزامية (التزم بها بدقة):',
		chatMultiPromptLead: 'يرجى تنفيذ المهام التالية معاً وبشكل متكامل على النص:', chatExtraNoteLead: 'ملاحظة / سؤال إضافي:',
		studyEmptyTitle: 'منصة المطالعة فارغة', studyEmptyDesc: 'شغّل أي أداة من تبويب الأدوات أو ثبّت أي نتيجة هنا.',
		studyGoTools: '🗂️ الانتقال إلى الأدوات', studyEditMode: '✏️ تعديل النص', studyPreviewMode: '📖 وضع القراءة', studyClose: '✖ إغلاق', studyZoomLabel: '🔍 حجم النص:', studyZoomReset: 'إعادة إلى ١٠٠٪',
		catTranslationTitle: '🌐 الترجمة التخصصية', catTranslationSub: 'ترجمة دقيقة مع إدراج صندوق Callout',
		catAnalysisTitle: '🧠 التحليل والبحث والتوثيق', catAnalysisSub: 'التلخيص والشرح واستخراج الشواهد',
		catWritingTitle: '✍️ التحرير وإعادة الصياغة والقوالب', catWritingSub: 'تنظيم البنية والتحويل لقالب والعناوين والوسوم والتشكيل',
		catMetadataTitle: '🏷️ التنظيم والبيانات والصفحات', catMetadataSub: 'تقسيم الصفحات القياسي والتصدير والطباعة والتاريخ',
		catSearchTitle: '🔍 البحث الذكي في المحتوى', catSearchSub: 'بحث مرن دون حساسية للتشكيل',
		catCustomTitle: '✨ أدواتي المخصصة', catCustomSub: 'سلاسل أوامر مخصصة',
		act_translatePersian: 'الترجمة إلى الفارسية', act_translateArabic: 'الترجمة إلى العربية', act_translateEnglish: 'الترجمة إلى الإنجليزية',
		act_summarize: 'تلخيص شامل', act_explain: 'شرح وتوضيح النص', act_keypoints: 'استخراج النقاط الرئيسية', act_sources: 'البحث عن المصادر',
		act_templateTransform: 'تحويل إلى القالب النموذجي', act_organize: 'تنظيم وتحرير البنية', act_rewrite: 'إعادة الصياغة الأدبية', act_formal: 'تحويل الأسلوب إلى فصيح', act_tashkeel: 'التشكيل والترقيم',
		act_titles: 'إدارة العناوين والوسوم', act_paginateNote: 'تقسيم الصفحات القياسي (A4/A5)', act_date: 'إدراج التاريخ والوقت', act_inlinePrompts: 'تشغيل الأوامر داخل النص',
		act_searchNote: 'بحث في الملاحظة الحالية', act_searchVault: 'بحث في كامل الخزنة',
		menuFloatingChat: '✨ المحادثة العائمة', menuChatLeft: '💬 محادثة في اللوحة اليسرى', menuToolsLeft: '🗂️ فتح الأدوات في اللوحة اليسرى',
		floatingChatTitle: '✨ المحادثة العائمة', floatingChatPlaceholder: 'اكتب سؤالك حول هذا النص...', floatingChatSend: 'إرسال ➤', floatingChatTransfer: '📌 نقل للوحة اليسرى', floatingChatAskMore: '💬 سؤال لاحق', floatingChatThinking: '⏳ جارٍ الرد...', selectionFabLabel: '✨ محادثة',
		fontMenuTitle: '🔤 خط وحجم نص الإضافة', fontSelectLabel: 'خط الواجهة:', fontSizeLabel: 'حجم خط الإضافة:', fontResetBtn: 'إعادة ضبط', focusToggleTip: 'إظهار / إخفاء القوائم (وضع القراءة الكاملة)',
		setCustomFontsName: 'خطوط واجهة مخصصة', setCustomFontsDesc: 'أدخل أسماء الخطوط المثبّتة مفصولة بفاصلة لتظهر في قائمة تغيير الخط.', setCustomFontsPh: 'Amiri, Cairo, Tajawal',
		setSelectionFabName: 'زر عائم عند تحديد النص (Fade-in)', setSelectionFabDesc: 'يظهر زر صغير عند تحديد أي نص لفتح المحادثة العائمة بنقرة واحدة.',
		setHeadHotkeys: '٨. اختصارات لوحة المفاتيح (Hotkeys) لجميع الأدوات', setHotkeysDesc: 'يمكنك تعيين أو مسح اختصار لكل أداة مباشرة من هنا.', setHotkeySetBtn: '⌨️ تعيين اختصار', setHotkeyClearBtn: '✕', setHotkeyNotSet: 'غير محدد', setHotkeyPressPrompt: 'اضغط مجموعة المفاتيح المطلوبة (مثل Ctrl+Alt+T) — أو Esc للإلغاء:', setHotkeySaved: 'تم حفظ الاختصار «{{key}}».', setHotkeyCleared: 'تم مسح الاختصار.', setHotkeyOpenObsidian: '⚙️ فتح اختصارات أوبسيديان',
		hubTitle: '✨ ' + PLUGIN_BRAND_NAME, hubOpenChat: '💬 فتح المحادثة في اللوحة اليسرى', hubOpenTools: '🗂️ فتح الأدوات في اللوحة اليسرى',
		hubTour: '❓ جولة تعليمية', hubLeftToggle: 'عرض النتائج مباشرة في اللوحة اليسرى', hubThemeLabel: '🎨 المظهر:', hubLangLabel: '🌐 اللغة:',
		hubAllHidden: 'جميع الأدوات مخفية من القائمة.', btnTransferLeft: '📌 عرض في اللوحة اليسرى',
		btnInsertSummaryTop: '⬆️ إضافة في بداية الملاحظة', btnInsertSummaryCallout: '📦 إدراج كـ Callout', btnCopySummary: '📋 نسخ إلى الحافظة', btnCancel: 'إلغاء',
		btnInsertTransCallout: '📦 إدراج كـ Callout', btnAddTop: '⬆️ إضافة في بداية الملاحظة', btnAddBottom: '⬇️ إضافة في نهاية الملاحظة',
		btnReplaceSel: '🔁 استبدال النص المحدد', btnReplaceAll: '⚠️ استبدال كامل الملاحظة',
		btnReplaceSelTpl: '🔁 استبدال النص المحدد', btnReplaceAllTpl: '✅ استبدال كامل الملاحظة بالقالب',
		summaryModalTitle: 'معاينة الملخص', summaryModalDesc: 'راجع الملخص قبل التطبيق:', resultModalDesc: 'النتيجة جاهزة. اختر طريقة التطبيق:',
		titlesModalTitle: '🏷️ الإدارة الذكية للعناوين والوسوم', titlesModalDesc: 'عدّل أي عنوان أو حدّثه (🔄) وحدد دوراً مستقلاً لكل واحد:',
		btnRefreshAllTitles: '🔄 اقتراح ٣ عناوين جديدة',
		roleRename: '📄 اسم الملف', roleH1: '📌 العنوان الرئيسي (H1)', roleExtraH2: '🔖 عنوان فرعي (H2)',
		btnRenameFile: 'اسم الملف', btnInsertH1: 'إدراج H1', btnInsertH2: 'إدراج H2',
		batchIncludeTagsEnd: 'إضافة الوسوم لنهاية الملاحظة', batchIncludeTagsYaml: 'إضافة الوسوم إلى YAML (tags)',
		batchIncludeInlineTags: 'وسم داخل النص (Inline Hashtags)',
		advHashtagSettingsTitle: '⚙️ إعدادات الوسم المتقدمة (الوسم داخل النص)',
		advInlineHashtagsEnable: 'تفعيل الوسم داخل النص (تحويل المصطلحات والأماكن مباشرة إلى #وسم داخل النص)',
		advInlineHashtagsHint: 'يمكنك استخدام الوسم داخل النص أو في نهاية الملاحظة أو YAML بشكل مستقل أو معاً.',
		btnGenerateInlineTags: '✨ معاينة الوسم داخل النص',
		btnApplyInlineTags: '✅ تطبيق النص الموسوم في الملاحظة',
		inlineHashtagsPreviewLabel: 'معاينة النص مع الوسوم الداخلية (قابل للتعديل):',
		noticeInlineTagsApplied: 'تم تطبيق الوسوم داخل النص بنجاح!',
		batchApplyBtn: '✅ تطبيق الاختيارات دفعة واحدة', batchInsertAllTitlesBtn: '📑 إدراج جميع العناوين معاً',
		hashtagsHeading: 'الوسوم المقترحة:', hashtagCountInlineLabel: 'العدد:', btnRefreshHashtags: '🔄 إعادة توليد الوسوم',
		btnAppendHashtags: '➕ إضافة للنهاية', btnYamlHashtags: '🗂️ إضافة إلى YAML tags', btnCopyHashtags: '📋 نسخ الوسوم',
		noticeBatchApplied: 'تم تطبيق اختيارات العناوين والوسوم بنجاح!', noticeAllTitlesInserted: 'تم إدراج جميع العناوين معاً.',
		noticeYamlTagsAdded: 'تمت إضافة الوسوم إلى YAML tags.', noticeTop5Updated: 'تم تحديث قائمة أفضل ٥ نماذج!',
		noticeModelSwitched: 'تم التبديل إلى النموذج «{{model}}».',
		usagePillShort: '📊 اليوم: {{tokens}} · {{bytes}}',
		usageModalTitle: '📊 إحصاءات الاستهلاك اليومي للبيانات والرموز', usageModalDesc: 'تقرير مباشر لعدد الطلبات والرموز وحجم البيانات اليوم:',
		usageKpiRequests: 'طلبات اليوم', usageKpiTokens: 'إجمالي الرموز اليوم', usageKpiInOut: 'رموز الإدخال / الإخراج', usageKpiBytes: 'حجم البيانات اليوم',
		usageByModelHead: 'تفصيل اليوم حسب النموذج', usageHistoryHead: 'سجل الأيام الأخيرة',
		usageColModel: 'النموذج', usageColDate: 'التاريخ', usageColReq: 'الطلبات', usageColTokens: 'الرموز', usageColData: 'البيانات',
		usageNoData: 'لا توجد طلبات مسجلة اليوم بعد.', usageResetTodayBtn: '🗑️ تصفير إحصاءات اليوم',
		setUsageName: '📊 الاستهلاك اليومي للبيانات والرموز', setUsageDesc: 'اليوم: {{req}} طلب · {{tokens}} رمز · {{bytes}}', setUsageBtn: '📊 عرض تفاصيل الاستهلاك',
		pagModalTitle: '📑 تقسيم الصفحات القياسي (A4 / A5 / B5)', pagModalDesc: 'تقسيم نظيف ١٠٠٪ بصيغة Markdown خالصة دون أي أكواد HTML مزعجة في وضع التحرير:',
		pagSummaryStat: 'المجموع: {{pages}} صفحة ({{size}})', pagSummarySub: 'السعة القياسية: ~{{chars}} حرف/صفحة · طول النص: {{len}} حرف',
		pagSizeLabel: 'مقاس الصفحة القياسي', pagDensityLabel: 'كثافة النص',
		pagDensityCompact: 'مضغوط (+٢٠٪)', pagDensityStandard: 'قياسي (موصى به)', pagDensitySpacious: 'مريح (-٢٠٪)',
		pagCustomCharsLabel: 'عدد الأحرف المخصص لكل صفحة', pagNumPosLabel: 'موضع رقم الصفحة',
		pagPosTop: 'أعلى الصفحة', pagPosBottom: 'أسفل الصفحة', pagPosBoth: 'أعلى وأسفل',
		pagDividerStyleLabel: 'نوع الفاصل بين الصفحات (نظيف تماماً في وضع التحرير)',
		pagDivHr: 'خط Markdown القياسي (--- · مع فاصل طباعة PDF)', pagDivStars: 'فاصل نجمي Markdown (***)', pagDivBlank: 'مسافة فارغة نظيفة فقط',
		pagNumFormatLabel: 'قالب رقم الصفحة ({{page}} و {{total}})',
		pagToggleNumbers: 'إدراج أرقام الصفحات', pagToggleDivider: 'إدراج فاصل بين الصفحات', pagToggleLocDigits: 'استخدام الأرقام العربية',
		pagApplyBtn: '✅ تطبيق تقسيم الصفحات', pagStripBtn: '🧹 إزالة التقسيم السابق',
		pagExportBtn: '📤 تصدير', pagPrintBtn: '🖨️ طباعة',
		act_exportNote: 'تصدير (PDF / Word / HTML / JPG)', act_printNote: 'طباعة الملاحظة (إعدادات كاملة)', btnClose: 'إغلاق',
		exportModalTitle: '📤 استوديو التصدير الاحترافي', printModalTitle: '🖨️ استوديو الطباعة الكامل',
		exportModalDesc: 'ضبط حجم الصفحة والخلفية والهوامش والخطوط والتنسيق مع معاينة مباشرة.',
		expModeExport: '📤 تصدير ملف', expModePrint: '🖨️ طباعة مباشرة',
		expFormatLabel: 'صيغة التصدير', expBgLabel: 'خلفية الصفحة',
		expBgWhite: 'أبيض نقي (ورق الطباعة)', expBgObsidian: 'خلفية أوبسيديان الحالية', expBgSepia: 'كريمي / ورق القراءة', expBgDark: 'الوضع الداكن',
		expPageSizeLabel: 'أبعاد الصفحة', expOrientationLabel: 'اتجاه الصفحة',
		expOrientPortrait: 'عمودي (Portrait)', expOrientLandscape: 'أفقي (Landscape)',
		expCustomWLabel: 'العرض المخصص (mm)', expCustomHLabel: 'الطول المخصص (mm)',
		expMarginPresetLabel: 'الهوامش (المسافة عن الحافة)',
		expMarginNormal: 'عادي (20 mm)', expMarginNarrow: 'ضيق (10 mm)', expMarginWide: 'واسع (30 mm)', expMarginMinimal: 'الحد الأدنى (5 mm)', expMarginNone: 'بدون هوامش (0 mm)', expMarginCustom: 'مخصص',
		expMarginTop: 'أعلى (mm)', expMarginRight: 'يمين (mm)', expMarginBottom: 'أسفل (mm)', expMarginLeft: 'يسار (mm)',
		expFontLabel: 'نوع الخط', expFontObsidian: 'خط أوبسيديان الحالي',
		expFontSizeLabel: 'حجم الخط (px)', expLineHeightLabel: 'تباعد الأسطر',
		expDirLabel: 'اتجاه النص', expDirAuto: 'تلقائي (RTL/LTR)', expDirRtl: 'من اليمين لليسار', expDirLtr: 'من اليسار لليمين',
		expAlignLabel: 'محاذاة النص', expAlignStart: 'طبيعي', expAlignJustify: 'ضبط كامل (Justify)', expAlignCenter: 'توسيط',
		expScopeLabel: 'نطاق النص', expScopeNote: 'كامل الملاحظة', expScopeSel: 'النص المحدد فقط',
		expToggleYaml: 'تضمين YAML Frontmatter', expTogglePageBreak: 'تحويل --- إلى فاصل صفحات',
		expToggleHeader: 'إظهار عنوان الملاحظة في الأعلى', expToggleFooter: 'إظهار التاريخ في الأسفل', expToggleBorder: 'إطار خفيف حول الصفحة',
		expPageRangeModeLabel: 'نطاق الصفحات', expPageRangeAll: 'كامل الملاحظة (كل الصفحات)', expPageRangeCustom: 'صفحات محددة / نطاق',
		expPageRangeSpecLabel: 'أرقام الصفحات (مثل: 1-10 أو 1, 3, 5-8)', expPageRangePlaceholder: 'مثل 1-10 أو 1, 3, 5-8',
		expPageRangeStatus: 'الصفحات المحددة: {{sel}} من {{total}}',
		expPageRangeInvalid: 'تنسيق النطاق غير صالح (مثل 1-10 أو 1,3,5)',
		expToggleWordPagination: 'ترقيم صفحات Word القياسي (Word / PDF)',
		expToggleFootnotesPerPage: 'الحواشي السفلية أسفل كل صفحة (Word / PDF)',
		expImgScaleLabel: 'دقة/مقياس الصورة', expImgQualityLabel: 'جودة ضغط JPG',
		expPreviewTitle: 'معاينة مباشرة للصفحة', expPreviewNote: 'تمت محاكاة الأبعاد والهوامش والخلفية الفعلية.',
		expBtnDownload: '💾 تصدير وتنزيل', expBtnPrintNow: '🖨️ طباعة الآن',
		expNoticeDone: 'تم تجهيز وتنزيل ملف {{fmt}} بنجاح!', expNoticePrintFallback: 'تم فتح نافذة الطباعة؛ يمكنك اختيار الطابعة أو الحفظ كـ PDF.',
		setHijriOffsetName: 'مطابقة التاريخ الهجري مع الشمسي (فرق الأيام)',
		setHijriOffsetDesc: 'اضبط التاريخ الهجري بمقدار 0 أو -1 أو +1 يوم للمطابقة. معاينة اليوم: {{preview}}',
		setHijriOffset0: '0 (افتراضي)', setHijriOffsetMinus1: '-1 (يوم واحد للخلف)', setHijriOffsetPlus1: '+1 (يوم واحد للأمام)',
		pagAppliedNotice: 'تم تقسيم الملاحظة إلى {{pages}} صفحة ({{size}})!', pagStrippedNotice: 'تمت إزالة التقسيم السابق.',
		searchNoteTitle: 'بحث في الملاحظة الحالية', searchVaultTitle: 'بحث في كامل الخزنة',
		searchDesc: 'بحث سطري مرن يتجاهل التشكيل. "عبارة" | + (AND) | / (OR) | -كلمة.',
		searchPlaceholder: 'عبارة البحث...', btnSearch: 'بحث', btnSwitchVault: 'التبديل للخزنة', btnSwitchNote: 'التبديل للملاحظة',
		btnSendSearchLeft: '📌 نقل للوحة اليسرى', searchSummary: '{{count}} نتيجة في {{notes}} ملاحظة.', searchEmpty: 'لا توجد نتائج.', searchShowMore: 'عرض المزيد',
		modelsModalTitle: 'النماذج المتاحة ({{count}})', modelsModalDesc: 'انقر لاختيار النموذج.', modelsFilterPlaceholder: 'تصفية النماذج...',
		advisorTitle: '🧠 المستشار الذكي للنماذج', advisorDesc: 'تحليل النماذج من حيث الجودة وقلة استهلاك الرموز:',
		advisorTabBalanced: '⚡ متوازن وقليل الاستهلاك', advisorTabEconomy: '💰 أقل استهلاك للرموز', advisorTabQuality: '🎓 أعلى دقة علمية',
		advisorSummary: '{{eligible}} نموذج نصي من أصل {{total}}.', advisorCurrentModel: 'الحالي: {{model}}',
		advisorNoModels: 'لا توجد نماذج نصية.', advisorRank1: '🥇 الخيار الأول', advisorRank2: '🥈 الخيار الثاني', advisorRank3: '🥉 الخيار الثالث', advisorRankN: 'الخيار {{n}}',
		advisorScoreLine: 'توفير الرموز: {{token}}/10 | الجودة: {{quality}}/10', advisorCurrentBtn: '✓ النشط حالياً', advisorSelectBtn: 'اختيار النموذج',
		advisorAiHint: 'لم يُستهلك أي رمز أعلاه. لمقارنة أعمق:', advisorAiBtn: '🤖 تحليل إضافي بالذكاء الاصطناعي', advisorAiLoading: '⏳ جارٍ التحليل...', advisorFreeTag: '🎁 مجاني',
		importPromptTitle: 'استيراد أمر من Markdown', importPromptDesc: 'اختر ملفاً من الخزنة أو الجهاز.',
		importTemplateTitle: 'استيراد ملف القالب النموذجي', importTemplateDesc: 'اختر الملاحظة النموذجية من الخزنة أو الجهاز.',
		importDeviceBtn: 'اختيار ملف MD من الجهاز (خارج الخزنة)', importVaultSearch: 'البحث في الخزنة...', importNoMatch: 'لا توجد ملفات مطابقة.',
		setHeadAppearance: PLUGIN_BRAND_NAME + ' (v{{ver}})',
		setLangName: '🌐 لغة الإضافة والأوامر الافتراضية', setLangDesc: 'تغيير اللغة والاتجاه والأوامر الافتراضية تلقائياً.',
		setThemeName: 'المظهر الرسومي المستقل (١٥ مظهراً)', setThemeDesc: 'اختر ألوان الواجهة.',
		setTooltipName: 'التلميحات والجولة التعليمية', setTooltipDesc: 'إظهار شروح عائمة عند تمرير المؤشر.', setTourBtn: '❓ بدء الجولة',
		setHeadApi: '١. إعدادات الاتصال بالذكاء الاصطناعي (API)',
		setPresetName: 'اختيار سريع للمزود', setPresetDesc: 'تعبئة تلقائية للإعدادات.',
		setFormatName: 'صيغة الاتصال', setFormatDesc: 'معظم الخدمات تستخدم OpenAI-Compatible.',
		setBaseUrlName: 'عنوان الخادم', setBaseUrlDesc: 'الرابط الأساسي لخدمة API',
		setApiKeyName: 'مفتاح API', setApiKeyDesc: 'يُحفظ محلياً فقط',
		setModelName: 'معرّف النموذج', setModelDesc: 'مثال: gemini-3.0-flash أو gpt-4o-mini (للاستخدام الأول اترك اسم النموذج فارغاً واستخدم زر عرض قائمة النماذج)',
		setTestRowName: 'اختبار الاتصال والاختيار الذكي', setTestRowDesc: 'اختبار الاتصال، عرض النماذج، أو المستشار الذكي',
		setTestBtn: 'اختبار الاتصال', setModelsBtn: 'عرض قائمة النماذج', setAdvisorBtn: '🧠 اقتراح ذكي للنموذج',
		setProfilesHead: 'ملفات الاتصال المحفوظة', setProfilesDesc: 'حفظ حتى ٢٠ إعدادات اتصال.',
		setProfileNameLabel: 'اسم الاتصال', setProfileNamePlaceholder: 'مثل: غوغل الشخصي', setProfileSaveBtn: 'حفظ الاتصال الحالي',
		setProfilesEmpty: 'لا توجد اتصالات محفوظة.', setProfileRestoreBtn: 'استعادة', setProfileEditBtn: 'تعديل', setProfileActiveBadge: '✓ قيد التشغيل', setDeleteBtn: 'حذف', setAppearanceName: 'تغيير المظهر / القالب العام', setAppearanceDesc: 'بدّل بين ١٥ مظهراً لونياً و٢٠ قالب تخطيط.', setAppearanceModeTheme: 'المظهر', setAppearanceModeLayout: 'القالب',
		setHeadFormat: '٣. إعدادات الترجمة والتاريخ والتلخيص والصفحات',
		setCalloutName: 'نوع صندوق الترجمة', setCalloutDesc: 'نوع Callout للترجمة',
		setSummaryHeadName: 'عنوان الملخص', setSummaryHeadDesc: 'العنوان فوق الملخص',
		setAutoDateName: 'إدراج التاريخ مع الملخص', setAutoDateDesc: 'يضيف تاريخ اليوم تلقائياً.',
		setDateTypesHead: 'أنواع التاريخ والوقت', setDateShamsi: 'التاريخ الشمسي', setDateMiladi: 'التاريخ الميلادي', setDateHijri: 'التاريخ الهجري', setDateTime: 'إدراج الوقت',
		setDateTplName: 'قالب سطر التاريخ', setDateTplDesc: 'المتغيرات: {{weekday}}، {{shamsi}}، {{miladi}}، {{hijri}}، {{time}}.',
		setHashtagCountName: 'عدد الوسوم الافتراضي', setHashtagCountDesc: 'يمكن تعديله أيضاً مباشرة في نافذة المعاينة',
		setPagHead: 'الإعدادات الافتراضية لتقسيم الصفحات (A4 / A5 / B5)',
		setHeadTemplate: '٤. تحويل النص الخام إلى القالب النموذجي', setTemplateIntro: 'استورد ملاحظة نموذجية ليتم تطبيق بنيتها على نصك الخام.',
		setTemplateActiveBadge: '✅ القالب النشط: {{name}}', setTemplateMeta: '{{chars}} حرف · {{headings}} عنوان · {{tags}} وسم',
		setTemplateEmptyBadge: '⚠️ لم يتم استيراد قالب بعد.',
		setTemplateSampleName: 'محتوى القالب النموذجي', setTemplateSampleDesc: 'الملاحظة المرجعية.',
		setTemplateSamplePh: 'استورد ملف MD أو الصق النص هنا...', setTemplateImportBtn: 'استيراد القالب النموذجي', setTemplateClearBtn: 'مسح القالب',
		setTemplatePromptName: 'أمر الهندسة العكسية', setTemplatePromptDesc: 'المتغيرات {{template}} و {{text}}.',
		setHeadPrompts: '٥. إدارة الأوامر', setImportMdBtn: 'استيراد MD',
		setHeadSource: 'التوثيق والتشكيل',
		setHeadContext: '١٠. إظهار الأدوات في قائمة النقر الأيمن', setContextDesc: 'الإخفاء يؤثر فقط على قائمة النقر الأيمن.',
		setHeadCustom: '٦. الأدوات المخصصة', setCustomDesc: 'سلاسل أوامر باستخدام {{text}}.',
		setCustomNameLabel: 'اسم الأداة {{n}}', setCustomPromptLabel: 'الأمر {{n}}', setCustomDelPromptBtn: 'حذف الأمر {{n}}',
		setCustomShowCtx: 'إظهار في النقر الأيمن', setCustomAddPromptBtn: 'إضافة أمر', setCustomDelActionBtn: 'حذف الأداة', setCustomAddActionBtn: 'إضافة أداة مخصصة',
		setResetName: 'إعادة ضبط جميع الأوامر للغة الحالية', setResetDesc: 'استعادة الأوامر القياسية.', setResetBtn: 'إعادة ضبط الأوامر',
		progConnecting: 'جارٍ الاتصال...', progWaitingTtft: 'بانتظار أول استجابة...', progWaitingServer: 'جارٍ المعالجة...',
		progStreaming: 'استقبال مباشر · ~{{tokens}} رمز', progOvertime: 'يستغرق وقتاً أطول من المعتاد...', progFinishing: 'جارٍ الإنهاء...', progDone: 'اكتمل ✓',
		progCancelled: 'تم إلغاء الطلب.', progElapsed: 'المنقضي: {{time}}', progRemaining: 'المتبقي: ~{{time}}', progStep: 'المرحلة {{cur}} من {{total}}',
		noticeLangChanged: 'تم تغيير اللغة والأوامر الافتراضية إلى «{{lang}}».', noticeNoNote: 'يرجى فتح ملاحظة أولاً.',
		noticeEmptyNote: 'الملاحظة فارغة!', noticeNoApiKey: 'يرجى إدخال مفتاح API.',
		noticeNoTemplate: 'لم يتم استيراد قالب نموذجي بعد.', noticeCopied: 'تم النسخ!', noticeResetDone: 'تمت إعادة ضبط الأوامر.',
		dateModalTitle: '📅 اختيار موضع إدراج تاريخ اليوم', dateModalDesc: 'يمكنك مراجعة سطر التاريخ أو تعديله ثم اختيار موضع إدراجه في الملاحظة:',
		dateBtnCursor: '📍 إدراج في موضع المؤشر الحالي', dateBtnTop: '⬆️ إدراج في بداية النص', dateBtnBottom: '⬇️ إدراج في نهاية النص', noticeDateInserted: 'تم إدراج تاريخ اليوم بنجاح.',
		paneScaleLabel: 'تكبير اللوحة اليسرى (Ctrl+تمرير):', zoomToastPane: '🔍 حجم اللوحة: {{pct}}%', zoomToastModal: '🔍 حجم النافذة: {{pct}}%', zoomToastAnswer: '🔍 نص الإجابة: {{pct}}%', studyMoveCenter: '🖥️ نقل إلى الوسط', chatEditMsg: '✏️ تعديل', chatSaveEditMsg: '✅ حفظ التعديل',
		setHeadPaneVis: '٩. تخصيص إظهار وإخفاء أزرار وعناصر اللوحة اليسرى', setPaneVisDesc: 'يمكنك تفعيل أو إخفاء أي زر أو شريط في اللوحة اليسرى حسب احتياجك الشخصي.', setPaneVisResetBtn: '🔄 إظهار الكل',
		vis_brandHeader: 'عنوان وشعار الإضافة في الأعلى', vis_zenToggleBtn: 'زر الإظهار / الإخفاء (العين 👁️)', vis_fontMenuBtn: 'زر تغيير الخط والحجم (🔤)',
		vis_tooltipToggleBtn: 'زر تفعيل/إيقاف التلميحات (💬)', vis_helpTourBtn: 'زر الجولة التعليمية (❓)',
		vis_langSelect: 'قائمة اختيار اللغة (FA / EN / AR)', vis_themeSelect: 'قائمة اختيار المظهر في اللوحة',
		vis_modelSelect: 'مبدّل أفضل ٥ نماذج API وزر التحديث (🔄)', vis_usagePill: 'زر الاستهلاك اليومي (📊)',
		vis_activeNoteRibbon: 'شريط «الملاحظة النشطة»', vis_scopeBar: 'أزرار نطاق التنفيذ («النص المحدد» / «كامل النص»)',
		vis_chatPromptDropdowns: 'القوائم المنسدلة الثلاث لأوامر المحادثة', vis_chatZoomBar: 'شريط تكبير النص في المحادثة',
		vis_studyZoomBar: 'شريط تكبير النص في المطالعة', vis_studyContextBanner: 'شريط تفاصيل الملف والنص المرجعي في المطالعة'
	}
};

function tLang(lang, key, vars = null) {
	const dict = I18N[lang] || I18N.fa;
	let str = (dict && dict[key] !== undefined) ? dict[key] : (I18N.fa[key] !== undefined ? I18N.fa[key] : key);
	if (vars) Object.keys(vars).forEach(k => { str = str.split('{{' + k + '}}').join(String(vars[k])); });
	return str;
}

function getThemeLabels(lang, plugin = AI_ACTIVE_PLUGIN_REF) {
	const map = {};
	const all = plugin && plugin.getAllThemePresets ? plugin.getAllThemePresets() : NOOR_BUILT_IN_PRESETS;
	all.forEach(p => { map[String(p.id)] = getPresetDisplayName(p, lang); });
	return map;
}
function getProviderLabel(lang, presetKey) { return (LOCALIZED_PROVIDERS[lang] || LOCALIZED_PROVIDERS.fa)[presetKey] || presetKey; }
function formatDurationMMSS(totalSeconds) { const s = Math.max(0, Math.round(totalSeconds || 0)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }

function normalizeSearchText(value) {
	return String(value || '').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ۀة]/g, 'ه').replace(/[‌ـ]/g, ' ').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function boundedEditDistance(a, b, limit) {
	if (Math.abs(a.length - b.length) > limit) return limit + 1;
	let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const cur = [i]; let rowMin = i;
		for (let j = 1; j <= b.length; j++) {
			cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
			rowMin = Math.min(rowMin, cur[j]);
		}
		if (rowMin > limit) return limit + 1;
		prev = cur;
	}
	return prev[b.length];
}

function splitContentSearchOrGroups(value) {
	const groups = []; let current = '';
	for (let i = 0; i < value.length; i++) {
		const ch = value[i];
		if (ch !== '/') { current += ch; continue; }
		const prev = value[i - 1] || '', next = value[i + 1] || '';
		if ((/\d/.test(prev) && /\d/.test(next)) || (prev === ':' && next === '/') || prev === '/' || /https?:\/\/[^\s]*$/i.test(current)) current += ch;
		else { if (current.trim()) groups.push(current.trim()); current = ''; }
	}
	if (current.trim()) groups.push(current.trim());
	return groups;
}

function parseContentSearchQuery(rawQuery) {
	let cleaned = String(rawQuery || ''); const phrases = [], negative = [];
	cleaned = cleaned.replace(/"([^"]+)"|'([^']+)'/g, (_, dq, sq) => { const ph = '\uE000PH' + phrases.length + '\uE001'; phrases.push({ ph, val: dq !== undefined ? dq : sq }); return ' ' + ph + ' '; });
	cleaned = cleaned.replace(/(?:^|\s)-(\S+)/g, (_, term) => { negative.push(term); return ' '; });
	const toTerm = raw => { const p = phrases.find(item => raw.includes(item.ph)); const v = p ? p.val : raw; return { raw: v, normalized: normalizeSearchText(v), exactPhrase: !!p }; };
	const groups = splitContentSearchOrGroups(cleaned).map(g => g.replace(/\+/g, ' ').split(/\s+/).map(toTerm).flatMap(t => t.exactPhrase ? [t] : t.normalized.split(' ').filter(Boolean).map(w => ({ raw: w, normalized: w, exactPhrase: false }))).filter(t => t.normalized.length > 1 || t.exactPhrase).slice(0, 32)).filter(g => g.length);
	return { groups, negative: negative.map(term => { const p = phrases.find(i => term.includes(i.ph)); return normalizeSearchText(p ? p.val : term); }).filter(Boolean) };
}

function scoreSearchBlock(parsedQuery, block) {
	if (!block.normalized || !parsedQuery.groups.length) return 0;
	if (parsedQuery.negative.some(term => term.includes(' ') ? block.normalized.includes(term) : block.tokenSet.has(term))) return 0;
	let bestScore = 0;
	for (const terms of parsedQuery.groups) {
		const groupPhrase = terms.map(t => t.normalized).join(' ');
		if (terms.length > 1 && block.normalized.includes(groupPhrase)) { bestScore = Math.max(bestScore, 1000 + groupPhrase.length); continue; }
		let exactHits = 0, fuzzyHits = 0, allMatched = true;
		for (const term of terms) {
			if (term.exactPhrase) { if (block.normalized.includes(term.normalized)) { exactHits++; continue; } allMatched = false; break; }
			const qt = term.normalized;
			if (block.tokenSet.has(qt)) { exactHits++; continue; }
			let bestDist = Infinity, bestPartial = false;
			const maxD = qt.length <= 4 ? 1 : qt.length <= 8 ? 2 : 3;
			for (let len = Math.max(2, qt.length - maxD); len <= qt.length + maxD; len++) {
				for (const tok of block.tokenBuckets[len] || []) {
					if (tok.length >= 3 && (tok.startsWith(qt) || qt.startsWith(tok))) bestPartial = true;
					const d = boundedEditDistance(qt, tok, maxD);
					if (d <= maxD) bestDist = Math.min(bestDist, d);
				}
			}
			if (bestDist < Infinity || bestPartial) fuzzyHits++; else { allMatched = false; break; }
		}
		if (!allMatched) continue;
		bestScore = Math.max(bestScore, (terms.length === 1 && terms[0].exactPhrase && exactHits) ? 1000 + terms[0].normalized.length : exactHits * 100 + fuzzyHits * 10);
	}
	return bestScore;
}

function splitSearchBlocks(content) {
	const blocks = [];
	String(content || '').split(/\r?\n/).forEach((text, line) => {
		if (!text.trim()) return;
		const normalized = normalizeSearchText(text);
		const tokens = Array.from(new Set(normalized.split(' ').filter(t => t.length > 1)));
		const tokenBuckets = {};
		tokens.forEach(t => { if (!tokenBuckets[t.length]) tokenBuckets[t.length] = []; tokenBuckets[t.length].push(t); });
		blocks.push({ line, text, normalized, tokens, tokenSet: new Set(tokens), tokenBuckets });
	});
	return blocks;
}

function createMarkdownFilePicker(parentEl, lang, onLoad) {
	const label = parentEl.createEl('label', { cls: 'ai-md-file-picker mod-cta' });
	label.createSpan({ text: tLang(lang, 'importDeviceBtn') });
	const input = label.createEl('input', { type: 'file' });
	input.accept = '.md,.markdown,text/markdown,text/plain';
	input.addEventListener('change', async () => {
		const file = input.files && input.files[0];
		if (!file) return;
		try { await onLoad(await file.text(), file.name); } catch (error) { new Notice(error.message, 7000); }
		input.value = '';
	});
	return label;
}

function analyzeModelForAssistant(model, lang = 'fa') {
	const id = String(model.id || ''), name = String(model.name || ''), combined = (id + ' ' + name).toLowerCase();
	const excluded = [/embed/, /whisper/, /\btts\b/, /dall-e/, /imagen/, /\bveo\b/, /sora/, /moderation/, /transcribe/, /realtime/, /audio/, /speech/, /lyria/, /\baqa\b/, /babbage/, /davinci/, /image-gen/, /stable-diffusion/, /\bflux\b/, /computer-use/, /vision-preview/, /robotics/, /learnlm/];
	if (excluded.some(rx => rx.test(combined))) return null;
	const isFree = combined.includes(':free') || /\bfree\b/.test(combined);
	const isReasoning = /(^|[/:_-])(o1|o3|o4)($|[/:_-])|reasoner|deepseek-r1|\br1\b|thinking|qwq|magistral/.test(combined);
	const isLite = /flash-lite|nano|mini|haiku|lite|8b|7b|9b|3b|small|micro|gemma-3-12b|gemma-2-9b/.test(combined);
	const isFlash = /flash|deepseek-chat|deepseek-v3|gpt-4o-mini|gpt-4\.1-mini|llama-3\.3-70b|qwen-?2\.5|qwen-?3|mistral-small|sonar/.test(combined);
	const isFlagship = /gpt-4o(?!-mini)|gpt-4\.1(?!-mini|-nano)|gpt-5(?!-mini|-nano)|claude-3-5-sonnet|claude-3-7-sonnet|claude-sonnet-4|claude-opus|gemini-2\.5-pro|gemini-1\.5-pro|gemini-3.*pro|llama-3\.1-405b/.test(combined);
	const isOpusOrUltra = /opus|ultra|gpt-4-32k|gpt-4-turbo/.test(combined);
	const isLegacy = /gpt-3\.5|gemini-1\.0|claude-2|claude-instant|llama-2/.test(combined);

	const L = {
		fa: { fast: 'سریع', vfast: 'بسیار سریع', med: 'متوسط', slowThink: 'کندتر (تفکر داخلی)', medFast: 'متوسط تا سریع', tokBal: 'مصرف متعادل', tokReason: 'پرمصرف (توکن تفکر)', tokLite: 'بسیار کم‌مصرف', tokFlash: 'کم‌مصرف و بهینه', tokExp: 'گران و پرمصرف', tokMed: 'مصرف متوسط', langGood: 'خوب', langGreat: 'عالی در فارسی/عربی/انگلیسی', langExc: 'ممتاز', langVGood: 'بسیار خوب', langOld: 'قدیمی‌تر', nFree: 'نسخه رایگان است.', nReason: 'مدل استدلالی با توکن تفکر پنهان (مصرف بالاتر).', nLite: 'بسیار سبک و کم‌مصرف برای کارهای روزمره.', nFlash: 'تعادل عالی سرعت، کیفیت و مصرف پایین توکن.', nExp: 'دقت بالا اما هزینه توکن بیشتر.', nFlag: 'عالی برای قالب‌بندی پیچیده و ترجمه تخصصی.', nMulti: 'بسیار پایدار در Markdown و JSON.', nOld: 'نسل قدیمی‌تر.', nDefault: 'مدل متنی قابل استفاده.' },
		en: { fast: 'Fast', vfast: 'Very Fast', med: 'Moderate', slowThink: 'Slower (Reasoning)', medFast: 'Medium-Fast', tokBal: 'Balanced', tokReason: 'High Token (Thinking)', tokLite: 'Ultra-Low Cost', tokFlash: 'Low-Cost & Fast', tokExp: 'Expensive', tokMed: 'Moderate Cost', langGood: 'Good', langGreat: 'Excellent FA/AR/EN', langExc: 'Top Quality', langVGood: 'Strong', langOld: 'Legacy', nFree: 'Free tier.', nReason: 'Reasoning model with hidden thinking tokens.', nLite: 'Lightweight & budget-friendly.', nFlash: 'Great balance of speed, quality & low token use.', nExp: 'High quality but higher per-token cost.', nFlag: 'Great for complex templates & academic tasks.', nMulti: 'Reliable Markdown & JSON output.', nOld: 'Older generation.', nDefault: 'Suitable text model.' },
		ar: { fast: 'سريع', vfast: 'سريع جداً', med: 'متوسط', slowThink: 'أبطأ (تفكير)', medFast: 'متوسط-سريع', tokBal: 'متوازن', tokReason: 'استهلاك مرتفع', tokLite: 'اقتصادي جداً', tokFlash: 'قليل الاستهلاك', tokExp: 'مكلف', tokMed: 'متوسط', langGood: 'جيد', langGreat: 'ممتاز متعدد اللغات', langExc: 'دقة فائقة', langVGood: 'جيد جداً', langOld: 'أقدم', nFree: 'نسخة مجانية.', nReason: 'نموذج استدلالي يستهلك رموزاً أكثر.', nLite: 'خفيف واقتصادي للمهام اليومية.', nFlash: 'توازن ممتاز بين السرعة وقلة الرموز.', nExp: 'جودة عالية وتكلفة أعلى.', nFlag: 'ممتاز للقوالب المعقدة والترجمة.', nMulti: 'مستقر في Markdown و JSON.', nOld: 'جيل أقدم.', nDefault: 'نموذج نصي مناسب.' }
	}[lang] || {};

	let tokenScore = 6, qualityScore = 6, speedLabel = L.fast, tokenLabel = L.tokBal, persianLabel = L.langGood;
	const notes = [];
	if (isFree) { tokenScore += 3; notes.push(L.nFree); }
	if (isReasoning) { tokenScore = Math.max(1, tokenScore - 4); qualityScore += 2.5; speedLabel = L.slowThink; tokenLabel = L.tokReason; notes.push(L.nReason); }
	else if (isLite) { tokenScore += 3; speedLabel = L.vfast; tokenLabel = L.tokLite; notes.push(L.nLite); }
	else if (isFlash) { tokenScore += 2; speedLabel = L.vfast; tokenLabel = L.tokFlash; notes.push(L.nFlash); }
	else if (isOpusOrUltra) { tokenScore = Math.max(1, tokenScore - 3.5); qualityScore += 3; speedLabel = L.med; tokenLabel = L.tokExp; notes.push(L.nExp); }
	else if (isFlagship) { tokenScore -= 1; qualityScore += 2.5; speedLabel = L.medFast; tokenLabel = L.tokMed; notes.push(L.nFlag); }

	if (/gemini-2\.5-flash|gemini-3.*flash|gemini-2\.0-flash|gpt-4\.1-mini|gpt-4o-mini|claude-3-5-haiku|claude-haiku-4|deepseek-chat|deepseek-v3/.test(combined)) { qualityScore += 2.8; persianLabel = L.langGreat; notes.push(L.nMulti); }
	else if (/gemini-2\.5-pro|gemini-3.*pro|gpt-4\.1(?!-)|gpt-4o(?!-mini)|gpt-5|claude.*sonnet|claude.*opus/.test(combined)) { qualityScore += 3.5; persianLabel = L.langExc; }
	else if (/qwen|llama-3\.3|mistral|gemma-3|command-r/.test(combined)) { qualityScore += 1.6; persianLabel = L.langVGood; }
	else if (isLegacy) { qualityScore -= 2.5; persianLabel = L.langOld; notes.push(L.nOld); }
	if (/2\.5|3\.0|3\.5|4\.1|4o|v3|3\.3|sonnet-4|haiku-4|gpt-5/.test(combined)) qualityScore += 0.8;

	tokenScore = Math.min(10, Math.max(1, Number(tokenScore.toFixed(1))));
	qualityScore = Math.min(10, Math.max(1, Number(qualityScore.toFixed(1))));
	const ctxLen = Number(model.contextLength || model.inputTokenLimit || 0);
	const outLen = Number(model.outputLimit || model.outputTokenLimit || 0);
	const ownedBy = String(model.ownedBy || '').trim();
	const detailMap = {
		fa: {
			bestFor: isReasoning ? 'تحلیل عمیق، استدلال منطقی و مسائل پیچیده (نامناسب برای پاسخ‌های سریع)' : (isLite ? 'چت روزمره، ترجمه‌های کوتاه، برچسب‌گذاری و خلاصه‌سازی سریع' : (isFlash ? 'کاربرد همه‌جانبه در ابسیدین: ترجمه، خلاصه‌سازی، ویراستاری و چت با کمترین مصرف' : (isFlagship || isOpusOrUltra ? 'نگارش علمی، مهندسی معکوس قالب‌های پیچیده و تحلیل متون طولانی' : 'کارهای عمومی متنی، پرسش‌وپاسخ و خلاصه‌سازی'))),
			tokenDetail: isFree ? 'دارای برچسب رایگان (:free)؛ مناسب تست و مصرف بدون هزینه مستقیم.' : (isReasoning ? 'به‌دلیل تولید توکن‌های تفکر پنهان (Thinking Tokens)، مصرف خروجی و هزینه بالاتری دارد.' : (isLite ? 'فوق‌العاده کم‌مصرف و اقتصادی؛ مناسب حجم بالای درخواست‌ها.' : (isFlash ? 'بهینه‌شده برای مصرف پایین توکن در ازای کیفیت بسیار مطلوب.' : (isOpusOrUltra ? 'مدل سنگین با مصرف توکن و هزینه بالا؛ فقط برای متن‌های حساس پیشنهاد می‌شود.' : 'مصرف توکن متعادل و قابل پیش‌بینی برای کارهای روزانه.')))),
			langDetail: (persianLabel === L.langExc || persianLabel === L.langGreat) ? 'پشتیبانی بسیار قوی از فارسی و عربی، دقت بالا در حفظ ساختار Markdown و Callout.' : (persianLabel === L.langVGood ? 'کیفیت مناسب در متن فارسی/عربی و ساختاردهی استاندارد.' : 'مناسب‌تر برای متون انگلیسی و دستورات ساده.'),
			tierLabel: isReasoning ? 'استدلالی (Reasoning)' : (isLite ? 'سبک (Lite / Mini)' : (isFlash ? 'سریع و بهینه (Flash)' : (isOpusOrUltra ? 'پرچم‌دار سنگین (Ultra / Opus)' : (isFlagship ? 'پرچم‌دار (Flagship)' : (isLegacy ? 'نسل قدیمی (Legacy)' : 'استاندارد'))))),
			metaText: [ownedBy ? ('ارائه‌دهنده: ' + ownedBy) : '', ctxLen ? ('ظرفیت ورودی: ' + ctxLen.toLocaleString('en-US') + ' توکن') : '', outLen ? ('حداکثر خروجی: ' + outLen.toLocaleString('en-US') + ' توکن') : ''].filter(Boolean).join(' · ')
		},
		en: {
			bestFor: isReasoning ? 'Complex logic, deep reasoning & multi-step analysis (slower for quick chat)' : (isLite ? 'Daily chat, quick translations, tagging & fast summaries' : (isFlash ? 'All-around Obsidian tasks: translation, summaries, rewriting & chat at low cost' : (isFlagship || isOpusOrUltra ? 'Academic writing, complex template transforms & long-document analysis' : 'General writing, Q&A and summarization'))),
			tokenDetail: isFree ? 'Free-tier tagged (:free); ideal for zero-cost testing and regular runs.' : (isReasoning ? 'Generates hidden thinking tokens, increasing output token usage and latency.' : (isLite ? 'Ultra-low token footprint; great for high-volume workflows.' : (isFlash ? 'Optimized for low token consumption while preserving strong output quality.' : (isOpusOrUltra ? 'Heavyweight model with high token cost; reserve for critical tasks.' : 'Balanced, predictable token usage for everyday notes.')))),
			langDetail: (persianLabel === L.langExc || persianLabel === L.langGreat) ? 'Strong multilingual fluency (FA/AR/EN) with reliable Markdown & JSON formatting.' : (persianLabel === L.langVGood ? 'Good multilingual support and clean Markdown structure.' : 'Best suited for English or straightforward prompts.'),
			tierLabel: isReasoning ? 'Reasoning' : (isLite ? 'Lite / Mini' : (isFlash ? 'Flash / Fast' : (isOpusOrUltra ? 'Heavy Flagship' : (isFlagship ? 'Flagship' : (isLegacy ? 'Legacy' : 'Standard'))))),
			metaText: [ownedBy ? ('Provider: ' + ownedBy) : '', ctxLen ? ('Context: ' + ctxLen.toLocaleString('en-US') + ' tok') : '', outLen ? ('Max Output: ' + outLen.toLocaleString('en-US') + ' tok') : ''].filter(Boolean).join(' · ')
		},
		ar: {
			bestFor: isReasoning ? 'التحليل العميق والاستدلال المنطقي للمسائل المعقدة' : (isLite ? 'الدردشة اليومية والترجمة السريعة والوسوم' : (isFlash ? 'مهام أوبسيديان اليومية: ترجمة وتلخيص وتحرير باستهلاك منخفض' : (isFlagship || isOpusOrUltra ? 'الكتابة الأكاديمية وتحويل القوالب المعقدة والنصوص الطويلة' : 'المهام النصية العامة والأسئلة والتلخيص'))),
			tokenDetail: isFree ? 'نموذج مجاني (:free) مناسب للتجربة والاستخدام اليومي بدون تكلفة.' : (isReasoning ? 'يستهلك رموز تفكير إضافية مما يزيد التكلفة وزمن الاستجابة.' : (isLite ? 'اقتصادي جداً في الرموز ومناسب للاستخدام المكثف.' : (isFlash ? 'توازن ممتاز بين انخفاض استهلاك الرموز وجودة الإخراج.' : (isOpusOrUltra ? 'نموذج ثقيل بتكلفة عالية؛ يُنصح به للمهام الحساسة فقط.' : 'استهلاك متوازن ومناسب للاستخدام اليومي.')))),
			langDetail: (persianLabel === L.langExc || persianLabel === L.langGreat) ? 'دعم قوي جداً للعربية والفارسية ودقة عالية في Markdown.' : (persianLabel === L.langVGood ? 'دعم جيد للغات المتعددة وتنسيق Markdown.' : 'أنسب للنصوص الإنجليزية والمهام البسيطة.'),
			tierLabel: isReasoning ? 'استدلالي' : (isLite ? 'خفيف (Lite)' : (isFlash ? 'سريع (Flash)' : (isOpusOrUltra ? 'رائد ثقيل' : (isFlagship ? 'رائد (Flagship)' : (isLegacy ? 'قديم' : 'قياسي'))))),
			metaText: [ownedBy ? ('المزود: ' + ownedBy) : '', ctxLen ? ('السياق: ' + ctxLen.toLocaleString('en-US')) : '', outLen ? ('المخرجات: ' + outLen.toLocaleString('en-US')) : ''].filter(Boolean).join(' · ')
		}
	}[lang] || {};
	return {
		id, name, isFree, isReasoning, tokenScore, qualityScore,
		balancedScore: Number((tokenScore * 0.56 + qualityScore * 0.44 + (isReasoning ? -1.5 : 0)).toFixed(2)),
		economyScore: Number((tokenScore * 0.78 + qualityScore * 0.22 + (isFree ? 2 : 0) + (isReasoning ? -2.5 : 0)).toFixed(2)),
		qualityModeScore: Number((qualityScore * 0.78 + tokenScore * 0.22).toFixed(2)),
		tokenLabel, persianLabel, speedLabel, reason: notes.join(' ') || L.nDefault,
		details: detailMap, apiDescription: String(model.description || '').trim()
	};
}

let AI_ACTIVE_FONT_CSS = '';
let AI_ACTIVE_FONT_SCALE = 100;
let AI_ACTIVE_PLUGIN_REF = null;

function resolveUiFontCss(fontId) {
	if (!fontId || fontId === 'default') return '';
	const preset = BUILTIN_UI_FONTS.find(f => f.id === fontId);
	if (preset) return preset.css;
	return "'" + String(fontId).replace(/'/g, '') + "', 'Vazirmatn', var(--font-interface), sans-serif";
}

function applyGlobalFontVars(el) {
	if (!el) return;
	if (AI_ACTIVE_FONT_CSS) {
		el.style.setProperty('--ai-ui-font', AI_ACTIVE_FONT_CSS);
		el.classList.add('ai-has-custom-font');
	} else {
		el.style.removeProperty('--ai-ui-font');
		el.classList.remove('ai-has-custom-font');
	}
	el.style.setProperty('--ai-ui-font-scale', String((AI_ACTIVE_FONT_SCALE || 100) / 100));
}

function makeModalShellDraggable(modalShell) {
	if (!modalShell || modalShell.dataset.aiDraggable === '1') return;
	modalShell.dataset.aiDraggable = '1';
	modalShell.classList.add('ai-modal-draggable');
	modalShell.addEventListener('pointerdown', (e) => {
		if (e.button !== 0 && e.pointerType === 'mouse') return;
		const target = e.target;
		if (!target || typeof target.closest !== 'function') return;
		// فقط هنگام گرفتن عنوان بالای مودال (h2 / ردیف هدر) یا ناحیه خالی بالای پنجره جابجا شود تا مزاحم انتخاب متن و دکمه‌ها نشود
		if (target.closest('button, input, textarea, select, label, a, .ai-textarea-box, .ai-search-results, .ai-advisor-list, .ai-model-list')) return;
		const isHeaderDrag = !!target.closest('h2, .ai-modal-header-row, .modal-title');
		const rect = modalShell.getBoundingClientRect();
		const isTopEdge = (e.clientY - rect.top) <= 44;
		if (!isHeaderDrag && !isTopEdge) return;

		const startX = e.clientX, startY = e.clientY;
		modalShell.style.position = 'fixed';
		modalShell.style.margin = '0';
		modalShell.style.transform = 'none';
		modalShell.style.left = Math.round(rect.left) + 'px';
		modalShell.style.top = Math.round(rect.top) + 'px';
		modalShell.classList.add('is-dragging');

		const onMove = (ev) => {
			const dx = ev.clientX - startX, dy = ev.clientY - startY;
			const nx = Math.max(8, Math.min(window.innerWidth - Math.min(rect.width, window.innerWidth - 16) - 8, rect.left + dx));
			const ny = Math.max(8, Math.min(window.innerHeight - 52, rect.top + dy));
			modalShell.style.left = Math.round(nx) + 'px';
			modalShell.style.top = Math.round(ny) + 'px';
		};
		const onUp = () => {
			modalShell.classList.remove('is-dragging');
			document.removeEventListener('pointermove', onMove);
			document.removeEventListener('pointerup', onUp);
		};
		document.addEventListener('pointermove', onMove);
		document.addEventListener('pointerup', onUp);
	});
}

function applyAssistantLayoutGlobal(layout) {
	const safe = ASSISTANT_LAYOUT_KEYS.includes(layout) ? layout : 'sectionless';
	if (document.body) {
		ASSISTANT_LAYOUT_KEYS.forEach(key => document.body.classList.remove('ai-layout-' + key));
		document.body.classList.add('ai-layout-' + safe);
		document.body.setAttribute('data-ai-layout', safe);
	}
	document.querySelectorAll('.ai-plugin-themed').forEach(el => {
		ASSISTANT_LAYOUT_KEYS.forEach(key => el.classList.remove('ai-layout-' + key));
		el.classList.add('ai-layout-' + safe);
		el.setAttribute('data-ai-layout', safe);
	});
}

function applyAssistantTheme(element, theme = null, mode = 'modal', lang = 'fa') {
	if (!element) return;
	const ltr = !isRtlLang(lang);
	const plugin = AI_ACTIVE_PLUGIN_REF;
	const isSettingsMode = (mode !== 'modal' && mode !== true && mode !== 'pane');
	const richPanel = !isSettingsMode && (plugin && plugin.settings ? plugin.settings.floatingPanelRichColors !== false : true);
	element.classList.add('ai-plugin-themed');
	element.classList.toggle('is-rich-panel', richPanel);
	if (isSettingsMode) element.classList.add('is-obsidian-default');
	element.classList.toggle('ai-dir-ltr', ltr);
	element.classList.toggle('ai-dir-rtl', !ltr);
	element.classList.remove('ai-lang-fa', 'ai-lang-en', 'ai-lang-ar');
	element.classList.add('ai-lang-' + (SUPPORTED_LANGUAGES[lang] ? lang : 'fa'));
	element.setAttribute('dir', ltr ? 'ltr' : 'rtl');
	element.classList.remove('ai-plugin-modal', 'ai-plugin-settings', 'ai-plugin-pane');
	if (mode === 'modal' || mode === true) element.classList.add('ai-plugin-modal');
	else if (mode === 'pane') element.classList.add('ai-plugin-pane');
	else element.classList.add('ai-plugin-settings');
	const layout = element.getAttribute('data-ai-layout') || (document.body && document.body.getAttribute('data-ai-layout')) || 'sectionless';
	ASSISTANT_LAYOUT_KEYS.forEach(key => element.classList.remove('ai-layout-' + key));
	element.classList.add('ai-layout-' + (ASSISTANT_LAYOUT_KEYS.includes(layout) ? layout : 'sectionless'));
	applyGlobalFontVars(element);
	if (mode === 'pane') {
		const leafContent = element.closest('.workspace-leaf-content');
		if (leafContent) {
			leafContent.classList.add('ai-plugin-themed');
			leafContent.classList.toggle('is-rich-panel', richPanel);
		}
	}
	if (mode === 'modal' || mode === true) {
		const modalShell = element.closest('.modal');
		if (modalShell) {
			modalShell.classList.add('ai-plugin-modal-shell', 'ai-plugin-themed');
			modalShell.classList.toggle('is-rich-panel', richPanel);
			modalShell.classList.toggle('ai-dir-ltr', ltr);
			modalShell.classList.toggle('ai-dir-rtl', !ltr);
			modalShell.classList.remove('ai-lang-fa', 'ai-lang-en', 'ai-lang-ar');
			modalShell.classList.add('ai-lang-' + (SUPPORTED_LANGUAGES[lang] ? lang : 'fa'));
			modalShell.setAttribute('dir', ltr ? 'ltr' : 'rtl');
			applyGlobalFontVars(modalShell);
			makeModalShellDraggable(modalShell);
			attachModalWheelZoom(element, modalShell);
		}
	}
}

function showModalZoomToast(modalShell, message) {
	if (!modalShell) return;
	let toast = modalShell.querySelector('.ai-pane-zoom-toast');
	if (!toast) toast = modalShell.createDiv({ cls: 'ai-pane-zoom-toast' });
	toast.setText(message);
	toast.classList.add('is-visible');
	if (modalShell._aiZoomToastTimer) window.clearTimeout(modalShell._aiZoomToastTimer);
	modalShell._aiZoomToastTimer = window.setTimeout(() => {
		if (toast) toast.classList.remove('is-visible');
	}, 1100);
}

function attachModalWheelZoom(element, modalShell) {
	if (!modalShell) return;
	const plugin = AI_ACTIVE_PLUGIN_REF;
	const getModalScale = () => {
		const val = parseInt(plugin && plugin.settings ? plugin.settings.modalScale : 100, 10);
		return (!isNaN(val) && val >= 70 && val <= 150) ? val : 100;
	};
	const getModalFontScale = () => {
		const val = parseInt(plugin && plugin.settings ? plugin.settings.modalFontScale : 100, 10);
		return (!isNaN(val) && val >= 60 && val <= 220) ? val : 100;
	};
	const applyScales = () => {
		const ms = String(getModalScale() / 100);
		const mfs = String(getModalFontScale() / 100);
		modalShell.style.setProperty('--ai-modal-scale', ms);
		modalShell.style.setProperty('--ai-modal-font-scale', mfs);
		if (element) {
			element.style.setProperty('--ai-modal-scale', ms);
			element.style.setProperty('--ai-modal-font-scale', mfs);
		}
	};
	applyScales();
	if (modalShell.dataset.aiWheelZoom === '1') return;
	modalShell.dataset.aiWheelZoom = '1';
	modalShell.addEventListener('wheel', (e) => {
		if (!(e.ctrlKey || e.metaKey)) return;
		e.preventDefault();
		e.stopPropagation();
		const step = e.deltaY < 0 ? 5 : -5;
		const target = e.target;
		const onTextResult = target && typeof target.closest === 'function' && !!target.closest('.ai-textarea-box, .ai-pane-study-box, .ai-search-results, .ai-titles-list, .ai-pagination-pages, .ai-floating-answer-body');
		if (onTextResult) {
			const next = Math.max(60, Math.min(220, Math.round((getModalFontScale() + step) / 5) * 5));
			if (plugin && plugin.settings) {
				plugin.settings.modalFontScale = next;
				if (modalShell._aiZoomSaveTimer) window.clearTimeout(modalShell._aiZoomSaveTimer);
				modalShell._aiZoomSaveTimer = window.setTimeout(() => { plugin.saveData(plugin.settings).catch(() => {}); }, 200);
			}
			applyScales();
			const msg = plugin ? plugin.t('zoomToastAnswer', { pct: next }) : ('🔍 ' + next + '%');
			showModalZoomToast(modalShell, msg);
		} else {
			const next = Math.max(70, Math.min(150, Math.round((getModalScale() + step) / 5) * 5));
			if (plugin && plugin.settings) {
				plugin.settings.modalScale = next;
				if (modalShell._aiZoomSaveTimer) window.clearTimeout(modalShell._aiZoomSaveTimer);
				modalShell._aiZoomSaveTimer = window.setTimeout(() => { plugin.saveData(plugin.settings).catch(() => {}); }, 200);
			}
			applyScales();
			const msg = plugin ? plugin.t('zoomToastModal', { pct: next }) : ('🔍 ' + next + '%');
			showModalZoomToast(modalShell, msg);
		}
	}, { passive: false });
}


/* ================= ردیاب واقعی پیشرفت و زمان درخواست‌های هوش مصنوعی ================= */
class AIProgressTracker {
	constructor(plugin) { this.plugin = plugin; this.activeTask = null; this.timerId = null; this.hideTimerId = null; this.floatingEl = null; }

	estimateTimings(modelName, promptLength) {
		const stat = (this.plugin.settings.modelSpeedStats || {})[modelName];
		const lower = String(modelName || '').toLowerCase();
		const isReasoning = /(^|[/:_-])(o1|o3|o4)($|[/:_-])|reasoner|deepseek-r1|\br1\b|thinking|qwq/.test(lower);
		const isPro = /pro|sonnet|opus|gpt-4o(?!-mini)|gpt-4\.1(?!-mini|-nano)|gpt-5(?!-mini|-nano)/.test(lower);
		let expectedTtftMs = isReasoning ? 9000 : (isPro ? 3200 : 1600);
		let expectedCharsPerSec = isReasoning ? 35 : (isPro ? 55 : 110);
		let expectedOutputChars = Math.max(450, Math.min(6000, Math.round(promptLength * 0.42)));
		if (stat && stat.samples > 0) {
			if (stat.avgTtftMs) expectedTtftMs = stat.avgTtftMs;
			if (stat.avgCharsPerSec) expectedCharsPerSec = Math.max(15, stat.avgCharsPerSec);
			if (stat.avgOutputRatio) expectedOutputChars = Math.max(350, Math.min(9000, Math.round(promptLength * stat.avgOutputRatio)));
		}
		return { expectedTtftMs, expectedCharsPerSec, expectedOutputChars, expectedTotalMs: Math.max(3500, expectedTtftMs + (expectedOutputChars / expectedCharsPerSec) * 1000) };
	}

	startTask({ label, promptLength = 1000, modelName = '', totalSteps = 1, stepIndex = 0, abortController = null }) {
		if (this.hideTimerId) { window.clearTimeout(this.hideTimerId); this.hideTimerId = null; }
		this.activeTask = {
			label: label || PLUGIN_BRAND_NAME, modelName, promptLength,
			totalSteps: Math.max(1, totalSteps), stepIndex: Math.max(0, stepIndex),
			startTime: Date.now(), firstChunkTime: null, stage: 'connecting', isStreaming: false,
			receivedChars: 0, percent: 2, abortController, cancelled: false, done: false,
			...this.estimateTimings(modelName, promptLength)
		};
		if (this.timerId) window.clearInterval(this.timerId);
		this.timerId = window.setInterval(() => this.tick(), 250);
		this.renderAll();
	}

	setStage(stage) { if (this.activeTask) { this.activeTask.stage = stage; this.tick(); } }

	onStreamChunk(deltaText) {
		if (!this.activeTask || !deltaText) return;
		const task = this.activeTask;
		if (!task.firstChunkTime) task.firstChunkTime = Date.now();
		task.isStreaming = true; task.stage = 'streaming'; task.receivedChars += String(deltaText).length;
		if (task.receivedChars > task.expectedOutputChars * 0.85) task.expectedOutputChars = Math.round(task.receivedChars * 1.25);
		this.tick();
	}

	computeCurrentMetrics() {
		const task = this.activeTask; if (!task) return null;
		const now = Date.now(), elapsedMs = Math.max(0, now - task.startTime), elapsedSec = elapsedMs / 1000;
		let stepFraction = 0.03, remainingSec = Math.max(1, (task.expectedTotalMs - elapsedMs) / 1000);
		if (task.done) { stepFraction = 1; remainingSec = 0; }
		else if (task.isStreaming && task.receivedChars > 0) {
			const streamSec = Math.max(0.2, (now - (task.firstChunkTime || task.startTime)) / 1000);
			const liveCps = task.receivedChars / streamSec;
			stepFraction = 0.22 + Math.min(0.95, task.receivedChars / Math.max(200, task.expectedOutputChars)) * 0.74;
			remainingSec = liveCps > 1 ? (Math.max(40, task.expectedOutputChars - task.receivedChars) / liveCps) : 3;
		} else {
			if (task.stage === 'connecting') stepFraction = Math.min(0.12, 0.03 + (elapsedMs / 1500) * 0.09);
			else {
				const ratio = elapsedMs / Math.max(4000, task.expectedTotalMs);
				if (ratio <= 0.92) stepFraction = 0.12 + ratio * 0.80;
				else { stepFraction = 0.86 + 0.09 * (1 - Math.exp(-(ratio - 0.92) * 0.8)); task.stage = 'overtime'; }
			}
			remainingSec = Math.max(0, (task.expectedTotalMs - elapsedMs) / 1000);
		}
		const percent = Math.min(100, Math.max(1, Math.round((task.done ? 1 : Math.min(0.99, (task.stepIndex + stepFraction) / task.totalSteps)) * 100)));
		task.percent = percent;
		return { percent, elapsedSec, remainingSec, tokens: Math.max(1, Math.round(task.receivedChars / 3.5)) };
	}

	tick() { if (this.activeTask) this.renderAll(); }

	finishTask(outputChars = 0) {
		if (!this.activeTask) return;
		const task = this.activeTask, totalMs = Math.max(200, Date.now() - task.startTime);
		if (task.modelName && outputChars > 0) {
			if (!this.plugin.settings.modelSpeedStats) this.plugin.settings.modelSpeedStats = {};
			const prev = this.plugin.settings.modelSpeedStats[task.modelName] || { samples: 0 };
			const alpha = prev.samples === 0 ? 1 : 0.35;
			const actualTtft = task.firstChunkTime ? Math.max(300, task.firstChunkTime - task.startTime) : Math.min(totalMs * 0.3, 4000);
			const actualCps = outputChars / (Math.max(300, totalMs - actualTtft) / 1000);
			const actualRatio = Math.min(3.5, Math.max(0.12, outputChars / Math.max(150, task.promptLength)));
			this.plugin.settings.modelSpeedStats[task.modelName] = {
				samples: Math.min(50, (prev.samples || 0) + 1),
				avgTtftMs: Math.round((prev.avgTtftMs || actualTtft) * (1 - alpha) + actualTtft * alpha),
				avgCharsPerSec: Math.round((prev.avgCharsPerSec || actualCps) * (1 - alpha) + actualCps * alpha),
				avgOutputRatio: Number(((prev.avgOutputRatio || actualRatio) * (1 - alpha) + actualRatio * alpha).toFixed(2))
			};
			this.plugin.saveData(this.plugin.settings).catch(() => {});
		}
		task.done = true; task.stage = 'done'; task.percent = 100;
		if (this.timerId) { window.clearInterval(this.timerId); this.timerId = null; }
		this.renderAll();
		this.hideTimerId = window.setTimeout(() => this.clear(), 1200);
	}

	cancelActive() {
		if (!this.activeTask) return;
		this.activeTask.cancelled = true;
		if (this.activeTask.abortController) { try { this.activeTask.abortController.abort(); } catch (_e) {} }
		new Notice(this.plugin.t('progCancelled'));
		this.clear();
	}

	clear() {
		if (this.timerId) { window.clearInterval(this.timerId); this.timerId = null; }
		if (this.hideTimerId) { window.clearTimeout(this.hideTimerId); this.hideTimerId = null; }
		this.activeTask = null;
		if (this.floatingEl && this.floatingEl.parentNode) this.floatingEl.parentNode.removeChild(this.floatingEl);
		this.floatingEl = null;
		this.syncLeftPaneSlots();
	}

	buildCardContent(container, metrics) {
		const task = this.activeTask, t = (k, v) => this.plugin.t(k, v);
		container.empty();
		const top = container.createDiv({ cls: 'ai-progress-top' });
		const stepPrefix = task.totalSteps > 1 ? ('[' + t('progStep', { cur: task.stepIndex + 1, total: task.totalSteps }) + '] ') : '';
		top.createSpan({ cls: 'ai-progress-title', text: '⏳ ' + stepPrefix + task.label });
		const rightBox = top.createDiv({ cls: 'ai-progress-top-right' });
		rightBox.createSpan({ cls: 'ai-progress-pct', text: metrics.percent + '%' });
		if (!task.done) rightBox.createEl('button', { cls: 'ai-progress-cancel-btn', text: '✕' }).addEventListener('click', (e) => { e.stopPropagation(); this.cancelActive(); });
		container.createDiv({ cls: 'ai-progress-track' }).createDiv({ cls: 'ai-progress-fill' }).style.width = metrics.percent + '%';
		const meta = container.createDiv({ cls: 'ai-progress-meta' });
		let stageText = t('progWaitingServer');
		if (task.done) stageText = t('progDone');
		else if (task.isStreaming) stageText = t('progStreaming', { tokens: metrics.tokens });
		else if (task.stage === 'connecting') stageText = t('progConnecting');
		else if (task.stage === 'waiting_ttft') stageText = t('progWaitingTtft');
		else if (task.stage === 'overtime') stageText = t('progOvertime');
		meta.createSpan({ cls: 'ai-progress-stage', text: stageText });
		const elapsedStr = t('progElapsed', { time: formatDurationMMSS(metrics.elapsedSec) });
		const remStr = (!task.done && task.stage !== 'overtime' && metrics.remainingSec > 0.5) ? (' · ' + t('progRemaining', { time: formatDurationMMSS(metrics.remainingSec) })) : '';
		meta.createSpan({ cls: 'ai-progress-timer', text: elapsedStr + remStr });
	}

	syncLeftPaneSlots() {
		this.plugin.app.workspace.getLeavesOfType(AI_LEFT_PANE_VIEW_TYPE).forEach(leaf => {
			if (leaf.view instanceof AILeftPaneView && leaf.view.progressSlotEl) {
				const slot = leaf.view.progressSlotEl;
				if (!this.activeTask) slot.empty();
				else {
					let card = slot.querySelector('.ai-progress-card');
					if (!card) { slot.empty(); card = slot.createDiv({ cls: 'ai-progress-card' }); }
					this.buildCardContent(card, this.computeCurrentMetrics());
				}
			}
		});
	}

	renderAll() {
		if (!this.activeTask) return;
		const metrics = this.computeCurrentMetrics(), lang = this.plugin.getLang();
		this.syncLeftPaneSlots();
		if (!this.floatingEl || !document.body.contains(this.floatingEl)) {
			this.floatingEl = document.createElement('div');
			this.floatingEl.className = 'ai-progress-card ai-progress-floating ai-plugin-themed';
			document.body.appendChild(this.floatingEl);
		}
		const ltr = !isRtlLang(lang);
		this.floatingEl.classList.toggle('ai-dir-ltr', ltr); this.floatingEl.classList.toggle('ai-dir-rtl', !ltr);
		this.floatingEl.setAttribute('dir', ltr ? 'ltr' : 'rtl');
		this.floatingEl.classList.toggle('is-rich-panel', this.plugin.settings.floatingPanelRichColors !== false);
		this.buildCardContent(this.floatingEl, metrics);
	}
}

/* ================= تولتیپ سه‌زبانه ================= */
const AI_TOOLTIP_GUIDE_I18N = {
	fa: {
		pane_top5_model: { title: 'انتخاب سریع ۵ مدل برتر API', desc: '۵ مدل برتر و بهینهٔ API فعلی شما را نمایش می‌دهد تا بدون رفتن به تنظیمات، با یک کلیک مدل را تغییر دهید.' },
		pane_top5_refresh: { title: 'بروزرسانی ۵ مدل برتر از سرور', desc: 'مدل‌های واقعی API شما را دریافت، تحلیل و ۵ مدل برتر را در منوی کشویی به‌روز می‌کند.' },
		pane_usage_pill: { title: 'آمار مصرف روزانه دیتا و توکن', desc: 'تعداد درخواست‌ها، توکن مصرفی و حجم دیتای امروز را نشان می‌دهد؛ برای جزئیات کامل کلیک کنید.' },
		title_refresh_one: { title: 'تولید تیتر جایگزین', desc: 'اگر این تیتر را نپسندیدید، با کلیک یک تیتر جدید و متفاوت به‌جای آن تولید می‌شود.' },
		title_refresh_all: { title: 'تولید ۳ تیتر کاملاً جدید', desc: 'هر ۳ تیتر را با پیشنهادهای تازه بازتولید می‌کند.' },
		hashtag_refresh_btn: { title: 'بازتولید هشتگ‌ها با تعداد دلخواه', desc: 'دقیقاً به تعداد انتخاب‌شده در کادر کنار، هشتگ‌های استاندارد جدید تولید می‌کند.' },
		pane_lang: { title: 'تغییر زبان کل پلاگین', desc: 'زبان رابط کاربری، جهت صفحه و پرامپت‌های پیش‌فرض را تغییر می‌دهد.' },
		pane_theme: { title: 'تغییر پوستهٔ گرافیکی', desc: 'تغییر بین ۱۰ پوستهٔ خوانا.' },
		pane_help_tour: { title: 'تور آموزشی گام‌به‌گام', desc: 'معرفی بخش‌های پلاگین روی رابط کاربری.' },
		pane_font_menu: { title: 'تغییر فونت و اندازه متن کل پلاگین', desc: 'انتخاب فونت اینترفیس (وزیر، ساحل، تیتر، نازنین، ایران‌سنس، نبی، کالیبری و فونت‌های سفارشی شما) همراه با کوچک و بزرگ کردن کل فونت‌های پلاگین.' },
		pane_zen_toggle: { title: 'نمایش / مخفی', desc: 'مخفی کردن تمام منوها و نوارها برای خواندن راحت‌تر و تمام‌صفحه پاسخ در تب گفتگو یا تب مطالعه؛ با کلیک مجدد همه منوها برمی‌گردند.' },
		pane_tip_toggle: { title: 'روشن/خاموش کردن تولتیپ‌ها', desc: 'نمایش راهنمای شناور را کنترل می‌کند.' },
		pane_active_note: { title: 'یادداشت متصل به دستیار', desc: 'تمام ابزارها و چت روی همین یادداشت اعمال می‌شود.' },
		tab_chat: { title: 'تب گفتگو با یادداشت', desc: 'چت علمی بر اساس کل نوت یا متن انتخاب‌شده.' },
		tab_tools: { title: 'تب جعبه ابزارها', desc: 'دسترسی سریع به تمام ابزارهای متنی و صفحه‌بندی.' },
		tab_study: { title: 'تب میز مطالعه (با تاریخچه ۱۵ مورد آخر)', desc: 'وقتی در تب مطالعه هستید، دوباره روی آن کلیک کنید تا فهرست کشویی ۱۵ مورد آخر با امکان انتخاب و حذف موردی باز شود.' },
		chat_scope_note: { title: 'اجرا روی کل متن', desc: 'تمام ابزارها، تیتر/هشتگ و چت‌بات روی کل متن یادداشت اعمال می‌شوند.' },
		chat_scope_selection: { title: 'اجرا روی متن انتخابی یا هیدینگ‌های تیک‌خورده', desc: 'با کلیک روی این گزینه، کنار هیدینگ‌های متن نوت نیز چک‌باکس ظاهر می‌شود تا علاوه بر انتخاب دستی متن، بتوانید یک یا چند هیدینگ را تیک بزنید.' },
		chat_clear: { title: 'شروع مجدد گفتگو', desc: 'پاک کردن تاریخچه پیام‌ها.' },
		chat_input: { title: 'کادر پرسش', desc: 'Enter ارسال · Shift+Enter خط جدید.' },
		chat_constraints_bar: { title: 'پنج قید علمی و انسانی‌سازی همیشه فعال', desc: 'این پنج قید (شامل طبیعی‌سازی و انسانی‌سازی متن با ۶ معیار دقیق) به‌صورت پیش‌فرض و هم‌زمان به انتهای هر پرسش شما در گفتگو اضافه می‌شوند.' },
		chat_research_dropdown: { title: '۲۰۰ پرامپت متنی پژوهشی علمی (۱۰ بخش بازشونده)', desc: 'ابتدا ۱۰ بخش اصلی نمایش داده می‌شود؛ با کلیک روی علامت + هر بخش، ۲۰ پرامپت آن باز می‌شود و می‌توانید چند مورد را با هم تیک بزنید.' },
		chat_curated_dropdown: { title: 'مجموعه منتخب پرامپت برای پژوهش و مطالعه حرفه‌ای', desc: '۳۱ پرامپت برگزیده (شامل طبیعی‌سازی و انسانی‌سازی متن) برای مطالعه عمیق و پژوهشی با قابلیت انتخاب چندتایی (عطفی).' },
		chat_short_dropdown: { title: '۱۰۰ پرامپت کوتاه متنی', desc: 'فهرست ۱۰۰ پرامپت کاربردی کوتاه برای ویرایش، بازنویسی و کارهای سریع متنی با قابلیت انتخاب چندتایی (عطفی).' },
		chat_msg_copy: { title: 'کپی پاسخ', desc: 'کپی در کلیپ‌بورد.' },
		chat_msg_append: { title: 'درج در انتهای نوت', desc: 'درج با تیتر H2 در انتهای نوت.' },
		chat_msg_callout: { title: 'درج Callout', desc: 'درج به‌صورت باکس تاشو.' },
		chat_msg_study: { title: 'انتقال به تب مطالعه', desc: 'نمایش در تب مطالعه.' },
		tool_translatePersian: { title: 'ترجمه به فارسی', desc: 'ترجمه تخصصی متن به فارسی.' },
		tool_translateArabic: { title: 'ترجمه به عربی', desc: 'ترجمه تخصصی متن به عربی فصیح.' },
		tool_translateEnglish: { title: 'ترجمه به انگلیسی', desc: 'ترجمه تخصصی متن به انگلیسی آکادمیک.' },
		tool_summarize: { title: 'خلاصه‌سازی جامع', desc: 'استخراج عصاره و استدلال‌های اصلی.' },
		tool_explain: { title: 'توضیح و تبیین', desc: 'شرح مرحله‌به‌مرحله اصطلاحات و مفاهیم.' },
		tool_keypoints: { title: 'استخراج نکات کلیدی', desc: 'فهرست ساختارمند نکات کلیدی.' },
		tool_sources: { title: 'یافتن منابع', desc: 'پیشنهاد شواهد بدون جعل منبع.' },
		tool_organize: { title: 'ویرایش ساختاری', desc: 'پاراگراف‌بندی، املا و تیترهای فرعی.' },
		tool_rewrite: { title: 'بازنویسی ادبی', desc: 'ارتقای شیوایی بدون تغییر معنا.' },
		tool_formal: { title: 'تبدیل لحن به رسمی', desc: 'تبدیل گفتاری به نوشتاری رسمی.' },
		tool_tashkeel: { title: 'اعراب و نشانه‌گذاری', desc: 'نشانه‌گذاری فارسی و اعراب عربی.' },
		tool_templateTransform: { title: 'تبدیل به قالب نمونه', desc: 'مهندسی معکوس فایل MD نمونه روی متن خام.' },
		tool_titles: { title: 'تیتر و هشتگ پیشرفته', desc: 'تیترهای قابل ویرایش و رفرش + هشتگ‌زنی هوشمند و چندزبانه.' },
		tool_paginateNote: { title: 'صفحه‌بندی استاندارد (A4/A5)', desc: 'صفحه‌بندی تمیز بدون تگ HTML مزاحم در حالت ادیتینگ.' },
		tool_exportNote: { title: 'خروجی', desc: 'خروجی حرفه‌ای یادداشت به PDF، Word (.docx)، HTML، JPG، PNG، MD و TXT با تنظیمات کامل صفحه، پس‌زمینه و حاشیه.' },
		tool_printNote: { title: 'پرینت یادداشت', desc: 'چاپ مستقیم یادداشت با تنظیمات کامل پس‌زمینه، ابعاد صفحه، حاشیه و فونت.' },
		tool_date: { title: 'درج تاریخ امروز', desc: 'درج تاریخ شمسی، میلادی یا قمری.' },
		tool_inlinePrompts: { title: 'پرامپت‌های داخل متن', desc: 'اجرای دستورات %%ai: ... %% داخل نوت یا متن انتخابی.' },
		tool_searchNote: { title: 'جستجو در نوت جاری', desc: 'جستجوی فازی بی‌حساسیت به اعراب.' },
		tool_searchVault: { title: 'جستجو در کل ولت', desc: 'جستجوی فازی سریع روی کل ولت.' },
		tool_custom: { title: 'عملیات سفارشی', desc: 'اجرای پرامپت‌های زنجیره‌ای شخصی.' },
		study_toggle_mode: { title: 'حالت مطالعه / ویرایش', desc: 'تغییر بین نمایش Markdown و ویرایش متن خام.' },
		study_move_center: { title: 'انتقال به پنل وسط', desc: 'انتقال همین محتوای مطالعه به پنجره بزرگ‌تر در پنل وسط برای ادامه مطالعه و ویرایش.' },
		chat_msg_edit: { title: 'ویرایش متن پاسخ', desc: 'ویرایش مستقیم متن پاسخ هوش مصنوعی با همان اندازه پنجره نمایش.' },
		study_zoom_bar: { title: 'بزرگ‌نمایی و کوچک‌نمایی متن مطالعه', desc: 'نوار لغزنده را بکشید، روی آن اسکرول کنید یا روی متن با Ctrl + اسکرول ماوس اندازه فونت را تنظیم کنید.' },
		study_zoom_reset: { title: 'بازنشانی اندازه متن (۱۰۰٪)', desc: 'اندازه متن مطالعه را به حالت استاندارد ۱۰۰٪ برمی‌گرداند.' },
		study_close: { title: 'بستن میز مطالعه', desc: 'خالی کردن تب مطالعه.' },
		study_save_note: { title: 'منوی ذخیره فایل مجزا (۴ مسیر)', desc: 'امکان ذخیره خروجی با نام «منبع + پرسش یا ابزار» در پوشه دیتای پلاگین، پوشه پیش‌فرض تنظیمات، پوشه منبع یا زیرپوشه‌ای به اسم منبع.' },
		setting_save_folder: { title: 'محل ذخیره پیش‌فرض', desc: 'پوشه پیش‌فرض داخل ولت برای گزینه «ذخیره در پوشه پیش‌فرض».' },
		setting_save_name: { title: 'نام ذخیره پیش‌فرض', desc: 'نام پیش‌فرض فایل برای گزینه «ذخیره در پوشه پیش‌فرض» در کنار نام منبع و پرسش/ابزار.' },
		study_context_banner: { title: 'مشخصات فایل و متن مبنا', desc: 'نشان می‌دهد این خروجی دقیقاً برای کدام یادداشت و نسبت به کدام بخش از متن تولید شده است.' },
		heading_checkbox_mode: { title: 'انتخاب هیدینگ‌ها با تیک داخل متن', desc: 'چک‌باکس‌های کنار هیدینگ‌ها در یادداشت فعال هستند؛ با تیک زدن هر هیدینگ، کل زیرمجموعه آن بخش برای چت یا ابزارها انتخاب می‌شود.' },
		action_transfer_left: { title: 'انتقال به پنل چپ', desc: 'نمایش خروجی در تب مطالعه پنل چپ.' },
		action_replace_danger: { title: 'جایگزینی مستقیم', desc: 'جایگزینی در نوت (قابل برگشت با Ctrl+Z).' },
		search_input_ops: { title: 'عملگرهای جستجو', desc: '"عبارت" · + (AND) · / (OR) · -حذف.' },
		hub_left_toggle: { title: 'ارسال مستقیم به پنل چپ', desc: 'خروجی مستقیم در پنل چپ باز می‌شود.' },
		advisor_tab_balanced: { title: 'متعادل و کم‌مصرف', desc: 'بهترین تعادل کیفیت و مصرف توکن.' },
		advisor_tab_economy: { title: 'کم‌ترین مصرف توکن', desc: 'اقتصادی‌ترین مدل‌ها.' },
		advisor_tab_quality: { title: 'بیشترین دقت علمی', desc: 'قوی‌ترین مدل‌ها برای کارهای پیچیده.' },
		advisor_ai_deep_btn: { title: 'تحلیل با هوش مصنوعی', desc: 'مقایسه ۳ مدل برتر توسط مدل فعلی.' },
		setting_language: { title: 'زبان کل پلاگین', desc: 'تغییر زبان رابط کاربری و پرامپت‌های پیش‌فرض.' },
		setting_theme: { title: 'پوستهٔ گرافیکی', desc: '۱۰ پوسته خوانا با کنتراست استاندارد.' },
		setting_tooltips: { title: 'تولتیپ‌ها و تور', desc: 'کنترل نمایش راهنمای شناور.' },
		setting_tour_btn: { title: 'شروع تور آموزشی', desc: 'اجرای تور تعاملی.' },
		setting_api_preset: { title: 'سرویس‌دهنده', desc: 'پرکردن خودکار تنظیمات اتصال.' },
		setting_api_format: { title: 'قالب API', desc: 'OpenAI-Compatible، Gemini یا Anthropic.' },
		setting_api_baseurl: { title: 'آدرس سرور', desc: 'نشانی پایه API.' },
		setting_api_key: { title: 'کلید API', desc: 'ذخیره‌شده فقط روی دستگاه شما.' },
		setting_api_model: { title: 'شناسه مدل', desc: 'مدل فعال فعلی.' },
		setting_api_test_row: { title: 'تست و انتخاب مدل', desc: 'تست اتصال، فهرست مدل‌ها و پیشنهاد هوشمند.' },
		setting_api_test_btn: { title: 'تست اتصال', desc: 'ارسال پیام آزمایشی.' },
		setting_api_models_btn: { title: 'فهرست مدل‌ها', desc: 'نمایش تمام مدل‌های API.' },
		setting_api_smart_recommend: { title: 'پیشنهاد هوشمند مدل', desc: 'انتخاب کم‌مصرف‌ترین و مناسب‌ترین مدل.' },
		setting_api_usage: { title: 'آمار مصرف روزانه دیتا و توکن', desc: 'نمایش دقیق تعداد درخواست‌ها، توکن‌ها و حجم دیتای مصرفی روزانه و تفکیک هر مدل.' },
		setting_profiles: { title: 'پروفایل‌های اتصال', desc: 'ذخیره تا ۲۰ اتصال کامل.' },
		setting_profile_name: { title: 'ذخیره اتصال فعلی', desc: 'ثبت اتصال در فهرست پروفایل‌ها.' },
		setting_profile_restore: { title: 'بازیابی', desc: 'فعال‌سازی فوری این پروفایل.' }, setting_profile_edit: { title: 'ویرایش پروفایل', desc: 'ویرایش نام، سرویس، فرمت، آدرس سرور، کلید و مدل این پروفایل.' },
		setting_profile_delete: { title: 'حذف پروفایل', desc: 'پاک کردن این پروفایل.' },
		setting_callout_type: { title: 'نوع کال‌اوت ترجمه', desc: 'ظاهر باکس کال‌اوت.' },
		setting_summary_heading: { title: 'تیتر خلاصه', desc: 'هیدینگ بالای خلاصه.' },
		setting_auto_date_summary: { title: 'تاریخ خودکار با خلاصه', desc: 'درج تاریخ همراه با خلاصه.' },
		setting_date_shamsi: { title: 'تاریخ شمسی', desc: 'فعال/غیرفعال.' },
		setting_date_miladi: { title: 'تاریخ میلادی', desc: 'فعال/غیرفعال.' },
		setting_date_hijri: { title: 'تاریخ قمری', desc: 'فعال/غیرفعال.' },
		setting_hijri_offset: { title: 'تطبیق تاریخ قمری با شمسی', desc: 'تنظیم اختلاف روز تقویم قمری (۰، -۱ یا +۱ روز) برای تطبیق دقیق با تاریخ شمسی.' },
		setting_date_template: { title: 'قالب تاریخ', desc: 'متغیرهای {{shamsi}}، {{miladi}}، {{hijri}}.' },
		setting_hashtag_count: { title: 'تعداد هشتگ پیش‌فرض', desc: 'تعداد پیش‌فرض هشتگ‌ها.' },
		setting_pagination: { title: 'تنظیمات صفحه‌بندی استاندارد', desc: 'سایز صفحه، شماره صفحه و دیوایدر تمیز.' },
		setting_template_section: { title: 'تبدیل به قالب نمونه', desc: 'مهندسی معکوس یک نوت MD نمونه.' },
		setting_template_sample: { title: 'فایل MD قالب نمونه', desc: 'قابل ورود از داخل ولت یا دستگاه.' },
		setting_template_import_btn: { title: 'واردکردن قالب نمونه', desc: 'انتخاب فایل MD.' },
		setting_template_clear_btn: { title: 'پاک کردن قالب', desc: 'حذف قالب فعلی.' },
		setting_template_prompt: { title: 'پرامپت مهندسی معکوس', desc: 'با متغیرهای {{template}} و {{text}}.' },
		setting_prompts: { title: 'مدیریت پرامپت‌ها', desc: 'ویرایش یا واردکردن از فایل MD.' },
		setting_prompt_import_btn: { title: 'واردکردن MD', desc: 'بارگذاری از فایل Markdown.' },
		setting_prompt_chatSystemPrompt: { title: 'پرامپت چت‌بات', desc: 'شخصیت چت‌بات پنل چپ.' },
		setting_prompt_translatePrompt: { title: 'پرامپت ترجمه', desc: 'با متغیر {{targetLang}}.' },
		setting_prompt_summaryPrompt: { title: 'پرامپت خلاصه‌سازی', desc: 'دستورالعمل خلاصه.' },
		setting_prompt_organizePrompt: { title: 'پرامپت ویرایش ساختاری', desc: 'پاراگراف و تیتربندی.' },
		setting_prompt_rewritePrompt: { title: 'پرامپت بازنویسی', desc: 'ارتقای ادبی متن.' },
		setting_prompt_formalTonePrompt: { title: 'پرامپت رسمی‌سازی', desc: 'تبدیل گفتاری به رسمی.' },
		setting_prompt_keypointsPrompt: { title: 'پرامپت نکات کلیدی', desc: 'استخراج بولت‌پوینت‌ها.' },
		setting_prompt_explainPrompt: { title: 'پرامپت توضیح مطلب', desc: 'تبیین با متغیر {{text}}.' },
		setting_prompt_titleHashtagPrompt: { title: 'پرامپت تیتر و هشتگ', desc: 'مجهز به قوانین روز هشتگ‌زنی.' },
		setting_prompt_sourcePrompt: { title: 'پرامپت منبع‌یابی', desc: 'بررسی شواهد بدون جعل.' },
		setting_prompt_tashkeelPrompt: { title: 'پرامپت اعراب‌گذاری', desc: 'نشانه‌گذاری و اعراب.' },
		setting_context_menu_section: { title: 'منوی کلیک راست', desc: 'انتخاب ابزارهای فعال در کلیک راست.' },
		setting_custom_actions: { title: 'امکانات سفارشی', desc: 'پرامپت‌های زنجیره‌ای شخصی.' },
		setting_custom_name: { title: 'نام ابزار سفارشی', desc: 'عنوان دکمه.' },
		setting_custom_prompt: { title: 'پرامپت مرحله', desc: 'دستور با {{text}}.' },
		setting_custom_context_toggle: { title: 'نمایش در کلیک راست', desc: 'تغییر وضعیت نمایش.' },
		setting_custom_add_prompt: { title: 'افزودن مرحله', desc: 'افزودن پرامپت بعدی.' },
		setting_custom_delete_prompt: { title: 'حذف مرحله', desc: 'حذف پرامپت.' },
		setting_custom_delete_action: { title: 'حذف ابزار', desc: 'حذف کامل ابزار سفارشی.' },
		setting_custom_add_action: { title: 'افزودن ابزار سفارشی', desc: 'ساخت ابزار جدید.' },
		setting_reset_prompts: { title: 'بازنشانی پرامپت‌ها', desc: 'بازگشت به پیش‌فرض زبان فعلی.' }
	},
	en: {
		pane_top5_model: { title: 'Top 5 API Models Quick Switcher', desc: 'Switch between the top 5 models of your active API in 1 click without opening Settings.' },
		pane_top5_refresh: { title: 'Refresh Top 5 Models from API', desc: 'Fetches live models from your API, ranks them, and updates the Top 5 dropdown.' },
		pane_usage_pill: { title: 'Daily Data & Token Usage', desc: 'Shows today\'s tokens and data volume; click for full breakdown.' },
		pane_font_menu: { title: 'Plugin Font & Global Text Size', desc: 'Switch interface font (Vazir, Sahel, Titr, Nazanin, IRANSans, Nabi, Calibri, or custom fonts) and scale global plugin font size.' },
		pane_zen_toggle: { title: 'Show / Hide', desc: 'Hide all toolbars, tabs, and menus to read Chat or Study outputs full-size; click again to restore everything.' },
		tab_study: { title: 'Study Tab (Last 15 History)', desc: 'Click again while on the Study tab to open the dropdown of the last 15 items with selective checkbox deletion.' },
		study_zoom_bar: { title: 'Study Text Zoom', desc: 'Drag or scroll the slider, or use Ctrl + Mouse Wheel over the study text to resize comfortably.' },
		study_zoom_reset: { title: 'Reset Zoom to 100%', desc: 'Restores study text size back to default 100%.' },
		chat_scope_note: { title: 'Run on Full Note', desc: 'Applies all tools, titles/hashtags, and chat to the full note.' },
		chat_scope_selection: { title: 'Selection & Heading Checkboxes', desc: 'Activates checkboxes next to headings inside your note so you can tick one or more sections in addition to highlighting text.' },
		study_save_note: { title: 'Save Menu (4 Destinations)', desc: 'Save output named "Source + Question/Tool" to Plugin Data, Default Folder, Source Folder, or Source Subfolder.' },
		setting_save_folder: { title: 'Default Save Location', desc: 'Vault folder used by "Save in Default Folder".' },
		setting_save_name: { title: 'Default Save Name', desc: 'Default name prefix used by "Save in Default Folder".' },
		study_context_banner: { title: 'Source Note & Text Context', desc: 'Shows which note and which text excerpt this study result was generated for.' },
		heading_checkbox_mode: { title: 'In-Note Heading Selection', desc: 'Tick checkboxes beside headings in your note to select entire sections for Chat or any tool.' },
		title_refresh_one: { title: 'Regenerate This Title', desc: 'Generates a fresh alternative title to replace this one.' },
		title_refresh_all: { title: 'Regenerate All 3 Titles', desc: 'Generates 3 brand-new title suggestions.' },
		hashtag_refresh_btn: { title: 'Regenerate Hashtags', desc: 'Generates fresh hashtags matching the exact count you set.' },
		setting_api_usage: { title: 'Daily Data & Token Usage', desc: 'View today\'s requests, input/output tokens, data volume (KB/MB), and per-model breakdown.' },
		chat_constraints_bar: { title: 'Always-Active Academic & Humanize Guardrails', desc: 'All 5 constraints (including the 6-point Humanize Text rule) are automatically appended to every chat prompt you send.' },
		chat_research_dropdown: { title: '200 Academic Research Prompts', desc: 'Multi-select checklist of 200 scholarly prompts across 10 study phases.' },
		chat_curated_dropdown: { title: 'Curated Pro Research & Study Prompts', desc: 'Multi-select checklist of 30 essential prompts for serious research and deep reading.' },
		chat_short_dropdown: { title: '100 Short Text Prompts', desc: 'Multi-select checklist of 100 quick text-editing prompts that can be combined additively.' }
	},
	ar: {
		pane_top5_model: { title: 'التبديل السريع بين أفضل ٥ نماذج', desc: 'اختر من بين أفضل ٥ نماذج في API الحالي بنقرة واحدة مباشرة من اللوحة.' },
		pane_top5_refresh: { title: 'تحديث أفضل ٥ نماذج من الخادم', desc: 'يجلب النماذج الحية من API ويرتّب أفضل ٥ نماذج.' },
		pane_usage_pill: { title: 'الاستهلاك اليومي للبيانات والرموز', desc: 'يعرض استهلاك اليوم؛ انقر لعرض التقرير المفصّل.' },
		pane_font_menu: { title: 'تغيير خط وحجم نص الإضافة', desc: 'اختر خط الواجهة وقم بتكبير أو تصغير جميع خطوط الإضافة.' },
		pane_zen_toggle: { title: 'إظهار / إخفاء', desc: 'إخفاء جميع القوائم والأشرطة لقراءة الرد بمساحة كاملة في المحادثة أو المطالعة.' },
		tab_study: { title: 'تبويب المطالعة (آخر ١٥ عنصراً)', desc: 'عند النقر عليه مجدداً أثناء وجودك في المطالعة تفتح قائمة منسدلة بآخر ١٥ عنصراً مع إمكانية تحديد وحذف العناصر.' },
		study_zoom_bar: { title: 'تكبير وتصغير نص المطالعة', desc: 'اسحب الشريط أو مرّر عجلة الفأرة عليه، أو استخدم Ctrl + عجلة الفأرة فوق النص لتغيير الحجم بسهولة.' },
		study_zoom_reset: { title: 'إعادة الحجم إلى ١٠٠٪', desc: 'يعيد حجم نص المطالعة إلى الوضع القياسي ١٠٠٪.' },
		chat_scope_note: { title: 'التنفيذ على كامل الملاحظة', desc: 'تطبيق جميع الأدوات والمحادثة على كامل الملاحظة.' },
		chat_scope_selection: { title: 'النص المحدد أو العناوين المحددة', desc: 'يفعّل مربعات اختيار بجانب عناوين الملاحظة لتتمكن من اختيار أقسام كاملة بالإضافة إلى التحديد اليدوي للنص.' },
		study_save_note: { title: 'قائمة الحفظ (٤ خيارات)', desc: 'حفظ النتيجة باسم «المصدر + السؤال/الأداة» في مجلد بيانات الإضافة أو المجلد الافتراضي أو مجلد المصدر أو مجلد فرعي باسم المصدر.' },
		setting_save_folder: { title: 'مكان الحفظ الافتراضي', desc: 'المجلد الافتراضي داخل الخزنة لخيار «حفظ في المجلد الافتراضي».' },
		setting_save_name: { title: 'اسم الحفظ الافتراضي', desc: 'بادئة الاسم الافتراضي لخيار «حفظ في المجلد الافتراضي».' },
		study_context_banner: { title: 'سياق الملف والنص المرجعي', desc: 'يوضّح لأي ملف ولأي جزء من النص تم توليد هذه النتيجة.' },
		heading_checkbox_mode: { title: 'اختيار العناوين داخل النص', desc: 'ضع علامة بجانب العناوين داخل الملاحظة لتحديد أقسام كاملة للمحادثة أو الأدوات.' },
		title_refresh_one: { title: 'توليد عنوان بديل', desc: 'ينشئ عنواناً جديداً بدلاً من هذا العنوان.' },
		title_refresh_all: { title: 'اقتراح ٣ عناوين جديدة', desc: 'يعيد توليد العناوين الثلاثة بالكامل.' },
		hashtag_refresh_btn: { title: 'إعادة توليد الوسوم بالعدد المحدد', desc: 'ينشئ وسوماً حديثة بالعدد الذي اخترته.' },
		setting_api_usage: { title: 'الاستهلاك اليومي للبيانات والرموز', desc: 'عرض تفصيلي لطلبات اليوم والرموز وحجم البيانات لكل نموذج.' },
		chat_constraints_bar: { title: 'القيود العلمية المفعّلة دائماً', desc: 'تُطبَّق هذه القيود الأربعة تلقائياً وبشكل متزامن على كل سؤال ترسله في المحادثة.' },
		chat_research_dropdown: { title: '٢٠٠ أمر للبحث العلمي', desc: 'قائمة اختيار متعدد لـ ٢٠٠ أمر بحثي في ١٠ أقسام يمكن دمجها معاً.' },
		chat_curated_dropdown: { title: 'المجموعة المختارة للبحث والدراسة الاحترافية', desc: '٣٠ أمراً منتخباً للدراسة العميقة والبحث الأكاديمي مع إمكانية الاختيار المتعدد.' },
		chat_short_dropdown: { title: '١٠٠ أمر نصي قصير', desc: 'قائمة اختيار متعدد لـ ١٠٠ أمر نصي سريع يمكن دمج عدة أوامر منها معاً.' }
	}
};

function getTooltipEntry(lang, key) {
	const table = AI_TOOLTIP_GUIDE_I18N[lang] || AI_TOOLTIP_GUIDE_I18N.fa;
	return table[key] || AI_TOOLTIP_GUIDE_I18N.fa[key] || null;
}

function attachTooltip(el, key, customData = null) {
	if (!el) return el;
	if (key) el.setAttribute('data-ai-tip-key', key);
	if (customData) {
		if (customData.title) el.setAttribute('data-ai-tip-title', customData.title);
		if (customData.desc) el.setAttribute('data-ai-tip-desc', customData.desc);
		if (customData.tip) el.setAttribute('data-ai-tip-hint', customData.tip);
	}
	return el;
}

class AITooltipManager {
	constructor(plugin) {
		this.plugin = plugin; this.tooltipEl = null; this.activeTarget = null; this.showTimer = null;
		this.boundOver = this.onPointerOver.bind(this); this.boundOut = this.onPointerOut.bind(this);
		this.boundFocus = this.onFocusIn.bind(this); this.boundBlur = this.onFocusOut.bind(this);
		this.boundHide = this.hide.bind(this); this.boundKeyDown = (e) => { if (e.key === 'Escape') this.hide(); };
		document.addEventListener('mouseover', this.boundOver, true);
		document.addEventListener('mouseout', this.boundOut, true);
		document.addEventListener('focusin', this.boundFocus, true);
		document.addEventListener('focusout', this.boundBlur, true);
		document.addEventListener('mousedown', this.boundHide, true);
		document.addEventListener('scroll', this.boundHide, true);
		document.addEventListener('keydown', this.boundKeyDown, true);
	}
	isEnabled() { return this.plugin.settings.enableTooltips !== false; }
	findTipTarget(node) { return (node && typeof node.closest === 'function') ? node.closest('[data-ai-tip-key], [data-ai-tip-desc]') : null; }
	resolveTipData(el) {
		const key = el.getAttribute('data-ai-tip-key');
		const base = key ? (getTooltipEntry(this.plugin.getLang(), key) || {}) : {};
		const title = el.getAttribute('data-ai-tip-title') || base.title || '';
		const desc = el.getAttribute('data-ai-tip-desc') || base.desc || '';
		const tip = el.getAttribute('data-ai-tip-hint') || base.tip || '';
		return (!title && !desc) ? null : { title, desc, tip };
	}
	onPointerOver(e) { if (!this.isEnabled() || (this.plugin.tooltipTour && this.plugin.tooltipTour.isActive)) return; const t = this.findTipTarget(e.target); if (t && t !== this.activeTarget) this.scheduleShow(t, 240); }
	onPointerOut(e) { if (this.activeTarget && (!e.relatedTarget || !this.activeTarget.contains(e.relatedTarget))) this.hide(); }
	onFocusIn(e) { if (!this.isEnabled() || (this.plugin.tooltipTour && this.plugin.tooltipTour.isActive)) return; const t = this.findTipTarget(e.target); if (t) this.scheduleShow(t, 320); }
	onFocusOut() { this.hide(); }
	scheduleShow(target, delay) { this.clearTimer(); this.activeTarget = target; this.showTimer = window.setTimeout(() => { if (this.activeTarget === target && document.body.contains(target)) this.show(target); }, delay); }
	clearTimer() { if (this.showTimer) { window.clearTimeout(this.showTimer); this.showTimer = null; } }
	ensureTooltipEl() {
		if (!this.tooltipEl || !document.body.contains(this.tooltipEl)) {
			this.tooltipEl = document.createElement('div');
			this.tooltipEl.className = 'ai-rich-tooltip ai-plugin-themed';
			this.tooltipEl.setAttribute('role', 'tooltip');
			document.body.appendChild(this.tooltipEl);
		}
		const ltr = !isRtlLang(this.plugin.getLang());
		this.tooltipEl.classList.toggle('ai-dir-ltr', ltr); this.tooltipEl.classList.toggle('ai-dir-rtl', !ltr); this.tooltipEl.classList.remove('ai-lang-fa', 'ai-lang-en', 'ai-lang-ar'); this.tooltipEl.classList.add('ai-lang-' + this.plugin.getLang());
		this.tooltipEl.setAttribute('dir', ltr ? 'ltr' : 'rtl');
		this.tooltipEl.classList.toggle('is-rich-panel', this.plugin.settings.floatingPanelRichColors !== false);
		return this.tooltipEl;
	}
	show(target) {
		const data = this.resolveTipData(target); if (!data) return;
		const el = this.ensureTooltipEl(); el.empty();
		if (data.title) el.createDiv({ cls: 'ai-rich-tooltip-title' }).setText(data.title);
		if (data.desc) el.createDiv({ cls: 'ai-rich-tooltip-desc' }).setText(data.desc);
		if (data.tip) el.createDiv({ cls: 'ai-rich-tooltip-hint' }).setText('💡 ' + data.tip);
		el.classList.add('is-visible');
		const rect = target.getBoundingClientRect(), tipRect = el.getBoundingClientRect(), margin = 10;
		let top = rect.bottom + margin;
		if (top + tipRect.height > window.innerHeight - margin) top = rect.top - tipRect.height - margin;
		if (top < margin) top = Math.max(margin, window.innerHeight - tipRect.height - margin);
		let left = rect.left + (rect.width / 2) - (tipRect.width / 2);
		if (left + tipRect.width > window.innerWidth - margin) left = window.innerWidth - tipRect.width - margin;
		if (left < margin) left = margin;
		el.style.top = Math.round(top) + 'px'; el.style.left = Math.round(left) + 'px';
	}
	hide() { this.clearTimer(); this.activeTarget = null; if (this.tooltipEl) this.tooltipEl.classList.remove('is-visible'); }
	destroy() {
		this.hide();
		document.removeEventListener('mouseover', this.boundOver, true); document.removeEventListener('mouseout', this.boundOut, true);
		document.removeEventListener('focusin', this.boundFocus, true); document.removeEventListener('focusout', this.boundBlur, true);
		document.removeEventListener('mousedown', this.boundHide, true); document.removeEventListener('scroll', this.boundHide, true);
		document.removeEventListener('keydown', this.boundKeyDown, true);
		if (this.tooltipEl && this.tooltipEl.parentNode) this.tooltipEl.parentNode.removeChild(this.tooltipEl);
		this.tooltipEl = null;
	}
}

class AITooltipTour {
	constructor(plugin) {
		this.plugin = plugin; this.isActive = false; this.stepIndex = 0; this.popoverEl = null; this.highlightedEl = null;
		this.boundKeyDown = (e) => { if (!this.isActive) return; if (e.key === 'Escape') this.stop(); else if (e.key === 'ArrowLeft') isRtlLang(this.plugin.getLang()) ? this.next() : this.prev(); else if (e.key === 'ArrowRight') isRtlLang(this.plugin.getLang()) ? this.prev() : this.next(); };
		this.boundResize = () => { if (this.isActive) this.repositionCurrent(); };
	}
	getSteps() {
		const lang = this.plugin.getLang();
		if (lang === 'en') return [
			{ tab: 'chat', selector: '.ai-pane-topbar', title: '1. Language, Theme & Help Bar', desc: 'Switch between English, Persian, and Arabic, or pick from 10 high-contrast themes.' },
			{ tab: 'chat', selector: '.ai-global-scope-bar', title: '2. Selection & In-Note Heading Checkboxes', desc: 'Click "Selection Only" to reveal checkboxes beside every heading inside your note—tick whole sections or highlight text manually.' },
			{ tab: 'chat', selector: '.ai-chat-input-shell', title: '3. Auto-Active 4 Academic Guardrails', desc: 'Hover or click the chat input box to view the 4 scholarly guardrails that are automatically enforced on every message.' },
			{ tab: 'chat', selector: '.ai-chat-prompt-dropdowns', title: '4. 3 Multi-Select Prompt Libraries (200 / 30 / 100)', desc: 'Open 200 Research Prompts (10 collapsible + sections), 30 Curated Pro Prompts, or 100 Short Prompts and combine multiple checkboxes additively.' },
			{ tab: 'chat', selector: '.ai-pane-tabs-wrap', title: '5. Study History (File & Source) + Save as Note', desc: 'Click the Study tab again to see your last 10 outputs with exact source file and text, zoom live, or save any output as a separate child note.' },
			{ tab: 'tools', selector: '.ai-tool-tile[data-ai-tip-key="tool_titles"]', title: '6. Smart Titles & Multilingual Hashtags', desc: 'Works on selected text, checked headings, or full note with language-matched hashtags.' }
		];
		if (lang === 'ar') return [
			{ tab: 'chat', selector: '.ai-pane-topbar', title: '١. شريط اللغة والمظهر', desc: 'بدّل لغة الإضافة والأوامر الافتراضية بين العربية والإنجليزية والفارسية.' },
			{ tab: 'chat', selector: '.ai-global-scope-bar', title: '٢. نطاق التنفيذ ومربعات اختيار العناوين', desc: 'عند النقر على «النص المحدد» تظهر مربعات اختيار بجانب كل عنوان داخل الملاحظة لتحديد أقسام كاملة أو تحديد النص يدوياً.' },
			{ tab: 'chat', selector: '.ai-chat-input-shell', title: '٣. القيود العلمية الأربعة التلقائية', desc: 'عند تمرير المؤشر أو النقر للكتابة في مربع المحادثة تظهر القيود العلمية الأربعة المطبّقة تلقائياً على كل سؤال.' },
			{ tab: 'chat', selector: '.ai-chat-prompt-dropdowns', title: '٤. ثلاث قوائم منسدلة للأوامر (٢٠٠ / ٣٠ / ١٠٠)', desc: 'افتح ٢٠٠ أمر بحثي (١٠ أقسام قابلة للتوسيع بعلامة +)، أو ٣٠ أمراً منتخباً، أو ١٠٠ أمر قصير وادمج عدة أوامر معاً.' },
			{ tab: 'chat', selector: '.ai-pane-tabs-wrap', title: '٥. سجل المطالعة (الملف والنص) + حفظ كملف مستقل', desc: 'انقر مجدداً على تبويب المطالعة لمشاهدة آخر ١٠ نتائج مع اسم الملف والنص المرجعي، أو احفظ أي نتيجة كملف مستقل فرعي.' },
			{ tab: 'tools', selector: '.ai-tool-tile[data-ai-tip-key="tool_titles"]', title: '٦. العناوين والوسوم متعددة اللغات', desc: 'يعمل على التحديد أو العناوين المحددة أو كامل الملاحظة مع وسوم مطابقة للغة النص.' }
		];
		return [
			{ tab: 'chat', selector: '.ai-pane-topbar', title: '۱. نوار زبان، پوسته و راهنما', desc: 'زبان کل پلاگین و پرامپت‌های پیش‌فرض را تغییر دهید یا از بین ۱۰ پوسته انتخاب کنید.' },
			{ tab: 'chat', selector: '.ai-global-scope-bar', title: '۲. انتخاب محدوده + تیک کنار هیدینگ‌های متن', desc: 'با کلیک روی «✂️ متن انتخابی»، علاوه بر انتخاب دستی متن، کنار تمام هیدینگ‌های داخل یادداشت چک‌باکس ظاهر می‌شود تا بخش‌های دلخواه را تیک بزنید.' },
			{ tab: 'chat', selector: '.ai-chat-input-shell', title: '۳. پنج قید علمی و انسانی‌سازی خودکار (نمایش هنگام نوشتن)', desc: 'هنگام بردن ماوس یا کلیک روی کادر پرسش، پنج قید فعال (شامل طبیعی‌سازی و انسانی‌سازی متن) نمایش داده می‌شوند و به‌صورت پیش‌فرض روی تمام گفتگوها اعمال می‌گردند.' },
			{ tab: 'chat', selector: '.ai-chat-prompt-dropdowns', title: '۴. سه منوی کشویی پرامپت (۲۰۰ / ۳۱ / ۱۰۰)', desc: 'در ۲۰۰ پرامپت پژوهشی ابتدا ۱۰ بخش باز می‌شود و با علامت + زیرمجموعه هر بخش را باز کرده و چند پرامپت را عطفی تیک بزنید.' },
			{ tab: 'chat', selector: '.ai-pane-tabs-wrap', title: '۵. تاریخچه مطالعه (فایل و متن مبنا) + ذخیره فایل مجزا', desc: 'در منوی کشویی تب مطالعه مشخص است هر پاسخ برای کدام فایل و کدام متن بوده؛ همچنین می‌توانید خروجی را با تیتر خودکار بصورت نوت مجزا ذخیره کنید.' },
			{ tab: 'tools', selector: '.ai-tool-tile[data-ai-tip-key="tool_titles"]', title: '۶. تیتر و هشتگ هوشمند و چندزبانه', desc: 'روی متن انتخابی، هیدینگ‌های تیک‌خورده یا کل نوت عمل می‌کند و هشتگ هم‌زبان با متن می‌دهد.' }
		];
	}
	async start(startIndex = 0) {
		if (this.plugin.tooltipManager) this.plugin.tooltipManager.hide();
		if (!(await this.plugin.activateLeftPaneView())) return;
		this.isActive = true; this.stepIndex = startIndex;
		document.addEventListener('keydown', this.boundKeyDown, true); window.addEventListener('resize', this.boundResize);
		await this.renderStep();
	}
	async next() { if (this.stepIndex < this.getSteps().length - 1) { this.stepIndex++; await this.renderStep(); } else this.stop(); }
	async prev() { if (this.stepIndex > 0) { this.stepIndex--; await this.renderStep(); } }
	clearHighlight() { if (this.highlightedEl) { this.highlightedEl.classList.remove('ai-tour-highlight'); this.highlightedEl = null; } }
	ensurePopoverEl() {
		if (!this.popoverEl || !document.body.contains(this.popoverEl)) {
			this.popoverEl = document.createElement('div');
			this.popoverEl.className = 'ai-tour-popover ai-plugin-themed';
			document.body.appendChild(this.popoverEl);
		}
		const ltr = !isRtlLang(this.plugin.getLang());
		this.popoverEl.classList.toggle('ai-dir-ltr', ltr); this.popoverEl.classList.toggle('ai-dir-rtl', !ltr); this.popoverEl.classList.remove('ai-lang-fa', 'ai-lang-en', 'ai-lang-ar'); this.popoverEl.classList.add('ai-lang-' + this.plugin.getLang());
		this.popoverEl.setAttribute('dir', ltr ? 'ltr' : 'rtl');
		this.popoverEl.classList.toggle('is-rich-panel', this.plugin.settings.floatingPanelRichColors !== false);
		return this.popoverEl;
	}
	async renderStep() {
		const steps = this.getSteps(), step = steps[this.stepIndex];
		if (!step) { this.stop(); return; }
		const view = await this.plugin.activateLeftPaneView();
		if (view && step.tab && view.activeTab !== step.tab) view.switchTab(step.tab);
		await new Promise(r => window.setTimeout(r, 60));
		if (!this.isActive) return;
		this.clearHighlight();
		const target = (step.selector && (view ? view.contentEl : document).querySelector(step.selector)) || null;
		if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); target.classList.add('ai-tour-highlight'); this.highlightedEl = target; }
		const pop = this.ensurePopoverEl(), lang = this.plugin.getLang();
		pop.empty();
		const topRow = pop.createDiv({ cls: 'ai-tour-top' });
		topRow.createSpan({ cls: 'ai-tour-step-badge', text: (this.stepIndex + 1) + ' / ' + steps.length });
		topRow.createEl('button', { cls: 'ai-tour-close-btn', text: '✕' }).addEventListener('click', () => this.stop());
		pop.createEl('h4', { cls: 'ai-tour-title', text: step.title });
		pop.createEl('p', { cls: 'ai-tour-desc', text: step.desc });
		const footer = pop.createDiv({ cls: 'ai-tour-footer' });
		const prevBtn = footer.createEl('button', { text: lang === 'en' ? '← Prev' : (lang === 'ar' ? 'السابق' : 'قبلی') });
		prevBtn.disabled = this.stepIndex === 0; prevBtn.addEventListener('click', () => this.prev());
		const isLast = this.stepIndex === steps.length - 1;
		footer.createEl('button', { cls: 'mod-cta', text: isLast ? (lang === 'en' ? 'Finish ✓' : (lang === 'ar' ? 'إنهاء ✓' : 'پایان ✓')) : (lang === 'en' ? 'Next →' : (lang === 'ar' ? 'التالي' : 'بعدی')) }).addEventListener('click', () => this.next());
		pop.classList.add('is-visible');
		this.positionPopover(pop, target);
	}
	repositionCurrent() { if (this.popoverEl) this.positionPopover(this.popoverEl, this.highlightedEl); }
	positionPopover(pop, target) {
		const margin = 14, vw = window.innerWidth, vh = window.innerHeight, popRect = pop.getBoundingClientRect();
		if (!target) { pop.style.top = Math.max(margin, Math.round((vh - popRect.height) / 2)) + 'px'; pop.style.left = Math.max(margin, Math.round((vw - popRect.width) / 2)) + 'px'; return; }
		const rect = target.getBoundingClientRect();
		let top = rect.top, left = rect.right + margin;
		if (left + popRect.width > vw - margin) left = rect.left - popRect.width - margin;
		if (left < margin) { left = Math.max(margin, Math.min(vw - popRect.width - margin, rect.left + (rect.width - popRect.width) / 2)); top = rect.bottom + margin; if (top + popRect.height > vh - margin) top = rect.top - popRect.height - margin; }
		pop.style.top = Math.round(Math.max(margin, Math.min(vh - popRect.height - margin, top))) + 'px';
		pop.style.left = Math.round(Math.max(margin, Math.min(vw - popRect.width - margin, left))) + 'px';
	}
	stop() {
		this.isActive = false; this.clearHighlight();
		document.removeEventListener('keydown', this.boundKeyDown, true); window.removeEventListener('resize', this.boundResize);
		if (this.popoverEl && this.popoverEl.parentNode) this.popoverEl.parentNode.removeChild(this.popoverEl);
		this.popoverEl = null;
	}
}

/* ================= سیستم تیک‌زدن کنار هیدینگ‌های داخل متن یادداشت (v6.5.0) ================= */
function parseNoteHeadingsWithRanges(rawText) {
	const lines = String(rawText || '').split(/\r?\n/);
	const headings = [];
	let inCodeFence = false;
	for (let i = 0; i < lines.length; i++) {
		const trimmed = lines[i].trim();
		if (/^```/.test(trimmed)) { inCodeFence = !inCodeFence; continue; }
		if (inCodeFence) continue;
		const m = lines[i].match(/^(#{1,6})\s+(.+?)\s*#*$/);
		if (m) {
			headings.push({ line: i, level: m[1].length, title: m[2].trim(), endLine: lines.length - 1 });
		}
	}
	for (let i = 0; i < headings.length; i++) {
		for (let j = i + 1; j < headings.length; j++) {
			if (headings[j].level <= headings[i].level) {
				headings[i].endLine = headings[j].line - 1;
				break;
			}
		}
		headings[i].text = lines.slice(headings[i].line, headings[i].endLine + 1).join('\n').trim();
	}
	return headings;
}

class HeadingCheckboxOverlayManager {
	constructor(plugin) {
		this.plugin = plugin;
		this.selectedByFile = new Map();
		this.activeOverlays = new Set();
		this.boundScrollHandlers = new Map();
		this.rafId = null;
	}

	getSelectedSet(filePath) {
		if (!filePath) return new Set();
		if (!this.selectedByFile.has(filePath)) this.selectedByFile.set(filePath, new Set());
		return this.selectedByFile.get(filePath);
	}

	getSelectedCount(filePath) {
		return filePath && this.selectedByFile.has(filePath) ? this.selectedByFile.get(filePath).size : 0;
	}

	clearForFile(filePath) {
		if (filePath && this.selectedByFile.has(filePath)) {
			this.selectedByFile.get(filePath).clear();
		}
		this.sync();
		this.plugin.refreshLeftPaneScopeBars();
	}

	toggleLine(filePath, lineNum) {
		if (!filePath) return;
		const set = this.getSelectedSet(filePath);
		if (set.has(lineNum)) set.delete(lineNum);
		else set.add(lineNum);
		this.sync();
		this.plugin.refreshLeftPaneScopeBars();
	}

	getCombinedSelectedSections(mdView) {
		if (!mdView || !mdView.file || !mdView.editor) return null;
		const filePath = mdView.file.path;
		const set = this.selectedByFile.get(filePath);
		if (!set || set.size === 0) return null;
		const headings = parseNoteHeadingsWithRanges(mdView.editor.getValue());
		const checked = headings.filter(h => set.has(h.line));
		if (!checked.length) {
			set.clear();
			return null;
		}
		// حذف تکراری زیرهیدینگ‌هایی که هیدینگ والدشان قبلاً انتخاب شده است
		const deduped = checked.filter(h => !checked.some(other => other !== h && other.line < h.line && other.endLine >= h.endLine));
		const combinedText = deduped.map(h => h.text).join('\n\n');
		const titles = deduped.map(h => h.title);
		const first = deduped[0], last = deduped[deduped.length - 1];
		const lastLineLen = mdView.editor.getLine(last.endLine) ? mdView.editor.getLine(last.endLine).length : 0;
		return {
			text: combinedText,
			titles,
			count: deduped.length,
			selectionFrom: deduped.length === 1 ? { line: first.line, ch: 0 } : null,
			selectionTo: deduped.length === 1 ? { line: last.endLine, ch: lastLineLen } : null
		};
	}

	clearAllOverlays() {
		this.activeOverlays.forEach(el => { if (el && el.parentNode) el.parentNode.removeChild(el); });
		this.activeOverlays.clear();
		this.boundScrollHandlers.forEach((fn, scroller) => {
			try { scroller.removeEventListener('scroll', fn); } catch (_e) {}
		});
		this.boundScrollHandlers.clear();
	}

	scheduleSync() {
		if (this.rafId) return;
		this.rafId = window.requestAnimationFrame(() => {
			this.rafId = null;
			this.sync();
		});
	}

	sync() {
		this.clearAllOverlays();
		if (this.plugin.scopeOverride !== 'selection') return;
		const mdView = this.plugin.getTargetMarkdownView();
		if (!mdView || !mdView.file || !mdView.editor || !mdView.contentEl) return;

		const filePath = mdView.file.path;
		const headings = parseNoteHeadingsWithRanges(mdView.editor.getValue());
		if (!headings.length) return;
		const selectedSet = this.getSelectedSet(filePath);
		const validLines = new Set(headings.map(h => h.line));
		Array.from(selectedSet).forEach(ln => { if (!validLines.has(ln)) selectedSet.delete(ln); });

		const viewEl = mdView.contentEl;
		const cmScroller = viewEl.querySelector('.cm-scroller');
		const cmContent = viewEl.querySelector('.cm-content');
		const isPreview = typeof mdView.getMode === 'function' && mdView.getMode() === 'preview';

		if (!isPreview && cmScroller && cmContent) {
			const overlay = document.createElement('div');
			overlay.className = 'ai-heading-overlay-layer';
			const scrollerStyle = window.getComputedStyle(cmScroller);
			if (scrollerStyle.position === 'static') cmScroller.style.position = 'relative';
			cmScroller.appendChild(overlay);
			this.activeOverlays.add(overlay);

			const cmView = mdView.editor.cm;
			const scrollerRect = cmScroller.getBoundingClientRect();
			const contentRect = cmContent.getBoundingClientRect();
			const isRtlDoc = window.getComputedStyle(cmContent).direction === 'rtl';
			const visibleHeaderLines = Array.from(cmContent.querySelectorAll('.cm-line.HyperMD-header'));
			const usedLines = new Set();

			visibleHeaderLines.forEach(lineEl => {
				let matchedHeading = null;
				if (cmView && typeof cmView.posAtDOM === 'function' && cmView.state && cmView.state.doc) {
					try {
						const pos = cmView.posAtDOM(lineEl);
						const lineZero = cmView.state.doc.lineAt(pos).number - 1;
						matchedHeading = headings.find(h => h.line === lineZero) || null;
					} catch (_e) {}
				}
				if (!matchedHeading) {
					const normText = normalizeSearchText(String(lineEl.textContent || '').replace(/^#+\s*/, ''));
					matchedHeading = headings.find(h => !usedLines.has(h.line) && normalizeSearchText(h.title) === normText) || null;
				}
				if (!matchedHeading || usedLines.has(matchedHeading.line)) return;
				usedLines.add(matchedHeading.line);

				const rect = lineEl.getBoundingClientRect();
				const topPx = (rect.top - scrollerRect.top) + cmScroller.scrollTop + Math.max(2, Math.round((rect.height - 20) / 2));
				const xPx = isRtlDoc
					? Math.min(cmScroller.clientWidth - 26, Math.max(6, (contentRect.right - scrollerRect.left) + cmScroller.scrollLeft + 4))
					: Math.max(6, (contentRect.left - scrollerRect.left) + cmScroller.scrollLeft - 24);

				const cbWrap = document.createElement('label');
				cbWrap.className = 'ai-heading-chk-wrap' + (selectedSet.has(matchedHeading.line) ? ' is-checked' : '');
				cbWrap.style.top = Math.round(topPx) + 'px';
				cbWrap.style.left = Math.round(xPx) + 'px';
				attachTooltip(cbWrap, 'heading_checkbox_mode');

				const cb = document.createElement('input');
				cb.type = 'checkbox';
				cb.className = 'ai-heading-chk-input';
				cb.checked = selectedSet.has(matchedHeading.line);
				cb.addEventListener('mousedown', (e) => e.stopPropagation());
				cb.addEventListener('click', (e) => e.stopPropagation());
				cb.addEventListener('change', () => this.toggleLine(filePath, matchedHeading.line));
				cbWrap.appendChild(cb);
				overlay.appendChild(cbWrap);
			});

			const onScroll = () => this.scheduleSync();
			cmScroller.addEventListener('scroll', onScroll, { passive: true });
			this.boundScrollHandlers.set(cmScroller, onScroll);
		} else {
			const previewView = viewEl.querySelector('.markdown-preview-view');
			const previewSizer = viewEl.querySelector('.markdown-preview-sizer');
			if (previewView && previewSizer) {
				const overlay = document.createElement('div');
				overlay.className = 'ai-heading-overlay-layer';
				if (window.getComputedStyle(previewSizer).position === 'static') previewSizer.style.position = 'relative';
				previewSizer.appendChild(overlay);
				this.activeOverlays.add(overlay);

				const sizerRect = previewSizer.getBoundingClientRect();
				const isRtlDoc = window.getComputedStyle(previewSizer).direction === 'rtl';
				const domHeadings = Array.from(previewSizer.querySelectorAll('h1, h2, h3, h4, h5, h6'));
				const usedLines = new Set();

				domHeadings.forEach(hEl => {
					const normText = normalizeSearchText(hEl.textContent || '');
					const matchedHeading = headings.find(h => !usedLines.has(h.line) && normalizeSearchText(h.title) === normText);
					if (!matchedHeading) return;
					usedLines.add(matchedHeading.line);

					const rect = hEl.getBoundingClientRect();
					const topPx = (rect.top - sizerRect.top) + Math.max(2, Math.round((rect.height - 20) / 2));
					const xPx = isRtlDoc ? Math.max(4, sizerRect.width - 22) : 2;

					const cbWrap = document.createElement('label');
					cbWrap.className = 'ai-heading-chk-wrap' + (selectedSet.has(matchedHeading.line) ? ' is-checked' : '');
					cbWrap.style.top = Math.round(topPx) + 'px';
					cbWrap.style.left = Math.round(xPx) + 'px';
					attachTooltip(cbWrap, 'heading_checkbox_mode');

					const cb = document.createElement('input');
					cb.type = 'checkbox';
					cb.className = 'ai-heading-chk-input';
					cb.checked = selectedSet.has(matchedHeading.line);
					cb.addEventListener('click', (e) => e.stopPropagation());
					cb.addEventListener('change', () => this.toggleLine(filePath, matchedHeading.line));
					cbWrap.appendChild(cb);
					overlay.appendChild(cbWrap);
				});
			}
		}
	}

	destroy() {
		if (this.rafId) { window.cancelAnimationFrame(this.rafId); this.rafId = null; }
		this.clearAllOverlays();
		this.selectedByFile.clear();
	}
}

/* ================= انتخابگر سراسری محدوده اجرا (کل نوت / متن انتخابی) ================= */
function renderScopeSelectorBar(container, plugin, opts = {}) {
	const t = (k, v) => plugin.t(k, v);
	const wrap = container.createDiv({ cls: 'ai-global-scope-bar' + (opts.inline ? ' is-inline' : '') });
	const seg = wrap.createDiv({ cls: 'ai-scope-segmented' });
	const selBtn = attachTooltip(seg.createEl('button', { cls: 'ai-scope-btn' }), 'chat_scope_selection');
	const noteBtn = attachTooltip(seg.createEl('button', { cls: 'ai-scope-btn' }), 'chat_scope_note');
	const headingHintBar = opts.inline ? null : attachTooltip(wrap.createDiv({ cls: 'ai-heading-mode-hint' }), 'heading_checkbox_mode');

	const syncVisual = () => {
		const v = plugin.getTargetMarkdownView();
		const ed = opts.getEditor ? opts.getEditor() : (v ? v.editor : null);
		const filePath = (v && v.file) ? v.file.path : '';
		const selText = ed ? ed.getSelection() : '';
		const selLen = selText && selText.trim() ? selText.trim().length : 0;
		const hCount = (plugin.headingOverlay && filePath) ? plugin.headingOverlay.getSelectedCount(filePath) : 0;
		const effective = opts.getLocalScope ? opts.getLocalScope() : plugin.getEffectiveScope(ed);

		selBtn.empty();
		selBtn.createSpan({ text: t('scopeSelection') });
		if (hCount > 0) selBtn.createSpan({ cls: 'ai-scope-sel-pill', text: '☑️ ' + toLocalizedDigits(hCount, plugin.getLang(), true) });
		else if (selLen > 0) selBtn.createSpan({ cls: 'ai-scope-sel-pill', text: formatCompactNumber(selLen) });
		selBtn.classList.toggle('is-active', effective === 'selection');

		noteBtn.empty();
		noteBtn.createSpan({ text: t('scopeNote') });
		noteBtn.classList.toggle('is-active', effective === 'note');

		if (headingHintBar) {
			if (!opts.getLocalScope && plugin.scopeOverride === 'selection') {
				headingHintBar.style.display = 'flex';
				headingHintBar.empty();
				headingHintBar.createSpan({
					cls: 'ai-heading-hint-text',
					text: hCount > 0
						? t('headingModeHint', { count: toLocalizedDigits(hCount, plugin.getLang(), true) })
						: t('headingModeReady')
				});
				if (hCount > 0 && filePath) {
					const clr = headingHintBar.createEl('button', { cls: 'ai-heading-clear-btn ai-btn-danger', text: t('headingModeClear') });
					clr.addEventListener('click', (e) => { e.stopPropagation(); plugin.headingOverlay.clearForFile(filePath); });
				}
			} else {
				headingHintBar.style.display = 'none';
			}
		}
	};

	selBtn.addEventListener('click', () => {
		if (opts.onChange) opts.onChange('selection');
		else plugin.setScopeOverride('selection');
		syncVisual();
	});
	noteBtn.addEventListener('click', () => {
		if (opts.onChange) opts.onChange('note');
		else plugin.setScopeOverride('note');
		syncVisual();
	});

	syncVisual();
	return { wrap, syncVisual };
}

/* ================= منوی کشویی ۴گزینه‌ای ذخیره خروجی (مشترک برای چت‌بات و تب مطالعه) ================= */
function createSaveDropdownControl(parentEl, plugin, getPayloadFn, btnCls = 'ai-save-note-btn', labelKey = 'btnSaveSeparateNote') {
	const t = (k, v) => plugin.t(k, v);
	const wrap = parentEl.createDiv({ cls: 'ai-save-dd-wrap' });
	const btn = attachTooltip(wrap.createEl('button', { cls: btnCls + ' ai-save-dd-trigger', text: t(labelKey) }), 'study_save_note');
	let menuEl = null;

	const closeMenu = () => {
		if (menuEl && menuEl.parentNode) menuEl.parentNode.removeChild(menuEl);
		menuEl = null;
		btn.classList.remove('is-open');
		document.removeEventListener('mousedown', onDocDown, true);
		document.removeEventListener('keydown', onEsc, true);
	};
	const onDocDown = (e) => {
		if (wrap.contains(e.target) || (menuEl && menuEl.contains(e.target))) return;
		closeMenu();
	};
	const onEsc = (e) => { if (e.key === 'Escape') closeMenu(); };

	btn.addEventListener('click', (e) => {
		e.stopPropagation();
		if (menuEl) { closeMenu(); return; }
		const lang = plugin.getLang();
		menuEl = document.createElement('div');
		menuEl.className = 'ai-save-dd-menu ai-plugin-themed ai-lang-' + lang + (isRtlLang(lang) ? ' ai-dir-rtl' : ' ai-dir-ltr');
		menuEl.classList.toggle('is-rich-panel', plugin.settings.floatingPanelRichColors !== false);
		menuEl.setAttribute('dir', isRtlLang(lang) ? 'rtl' : 'ltr');

		const options = [
			{ mode: 'defaultFolder', icon: '⭐', label: t('saveOptDefaultFolder'), primary: true },
			{ mode: 'sourceDir', icon: '📂', label: t('saveOptSourceDir'), primary: false },
			{ mode: 'sourceSubfolder', icon: '🗂️', label: t('saveOptSourceSubfolder'), primary: false },
			{ mode: 'pickFolder', icon: '📁', label: t('saveOptPluginData'), primary: false }
		];
		options.forEach(opt => {
			const itemBtn = menuEl.createEl('button', { cls: 'ai-save-dd-option' + (opt.primary ? ' is-primary-opt' : '') });
			itemBtn.createSpan({ cls: 'ai-save-dd-opt-icon', text: opt.icon });
			itemBtn.createSpan({ cls: 'ai-save-dd-opt-text', text: opt.label });
			itemBtn.addEventListener('click', async (ev) => {
				ev.stopPropagation();
				closeMenu();
				const payload = typeof getPayloadFn === 'function' ? getPayloadFn() : getPayloadFn;
				if (opt.mode === 'pickFolder') {
					new SaveFolderPickerModal(plugin.app, plugin, payload).open();
					return;
				}
				await plugin.saveOutputToDestination(payload, opt.mode);
			});
		});

		document.body.appendChild(menuEl);
		btn.classList.add('is-open');

		// موقعیت‌یابی دقیق شناور بدون برش در صفحه‌نمایش‌های کوچک
		const btnRect = btn.getBoundingClientRect();
		const menuRect = menuEl.getBoundingClientRect();
		const margin = 8;
		let top = btnRect.top - menuRect.height - 6;
		if (top < margin) top = btnRect.bottom + 6;
		if (top + menuRect.height > window.innerHeight - margin) top = Math.max(margin, window.innerHeight - menuRect.height - margin);
		let left = isRtlLang(lang) ? (btnRect.right - menuRect.width) : btnRect.left;
		if (left + menuRect.width > window.innerWidth - margin) left = window.innerWidth - menuRect.width - margin;
		if (left < margin) left = margin;
		menuEl.style.top = Math.round(top) + 'px';
		menuEl.style.left = Math.round(left) + 'px';

		document.addEventListener('mousedown', onDocDown, true);
		document.addEventListener('keydown', onEsc, true);
	});
	return wrap;
}

/* ================= رابط مشترک و پیشرفته مدیریت تیترها و هشتگ‌ها (با پشتیبانی از انتخاب متن و چندزبانگی) ================= */
function renderEnhancedTitlesUI(container, plugin, opts) {
	const t = (k, v) => plugin.t(k, v);
	const rawTitles = Array.isArray(opts.titles) ? opts.titles : [];
	const cleanTitles = rawTitles.map(raw => String(raw || '').replace(/^[\d۱-۹]+[\.\-\)]\s*/, '').replace(/["'*]/g, '').trim()).filter(Boolean);
	if (!cleanTitles.length) cleanTitles.push('Title 1');

	const state = {
		titles: cleanTitles.slice(),
		renameIndex: 0,
		h1Index: 0,
		extraH2Set: new Set(),
		includeTagsEnd: true,
		includeTagsYaml: false,
		includeInlineTags: false,
		inlineHashtaggedText: '',
		hashtagCount: Math.max(1, Math.min(60, parseInt(plugin.settings.hashtagCount, 10) || 20)),
		hashtags: String(opts.hashtags || '').replace(/\n+/g, ' ').trim(),
		scopeMode: opts.isSelection ? 'selection' : 'note',
		capturedSelection: opts.isSelection ? String(opts.sourceText || '') : ''
	};

	const groupNameSuffix = String(Date.now()) + '_' + Math.floor(Math.random() * 10000);
	const getEditor = () => (typeof opts.getEditor === 'function' ? opts.getEditor() : opts.editor);
	const getView = () => opts.activeView || plugin.getTargetMarkdownView();
	const titleInputs = [];

	// انتخابگر محدوده بالای ابزار تیتر و هشتگ (کل نوت / متن انتخابی)
	renderScopeSelectorBar(container, plugin, {
		inline: true,
		getEditor,
		getLocalScope: () => state.scopeMode,
		onChange: (newMode) => { state.scopeMode = newMode; }
	});

	const getActiveTargetForRefresh = () => {
		const ed = getEditor();
		if (!ed) return null;
		if (state.scopeMode === 'selection') {
			const liveSel = ed.getSelection();
			if (liveSel && liveSel.trim()) {
				state.capturedSelection = liveSel;
				return { text: liveSel, isSelection: true };
			}
			if (state.capturedSelection && state.capturedSelection.trim()) {
				return { text: state.capturedSelection, isSelection: true };
			}
			new Notice(t('noticeNoSelection'));
			return null;
		}
		return { text: ed.getValue(), isSelection: false };
	};

	// دکمه رفرش همگانی ۳ تیتر
	const topRefreshBar = container.createDiv({ cls: 'ai-btn-group' });
	const refreshAllBtn = attachTooltip(topRefreshBar.createEl('button', { text: t('btnRefreshAllTitles') }), 'title_refresh_all');
	refreshAllBtn.addEventListener('click', async () => {
		const target = getActiveTargetForRefresh(); if (!target) return;
		refreshAllBtn.disabled = true;
		try {
			const newTitles = await plugin.regenerateTitlesOnly(target.text, state.titles);
			newTitles.forEach((nt, idx) => {
				if (idx < state.titles.length) {
					state.titles[idx] = nt;
					if (titleInputs[idx]) titleInputs[idx].value = nt;
				}
			});
			if (opts.onTitlesChange) opts.onTitlesChange(state.titles.slice());
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 8000); }
		finally { refreshAllBtn.disabled = false; }
	});

	state.titles.forEach((initialTitle, idx) => {
		const card = container.createDiv({ cls: 'ai-title-card' });

		const inputRow = card.createDiv({ cls: 'ai-title-input-row' });
		const titleInput = inputRow.createEl('input', { type: 'text', cls: 'ai-title-input' });
		titleInput.value = initialTitle;
		titleInput.addEventListener('input', () => {
			state.titles[idx] = titleInput.value.trim();
			if (opts.onTitlesChange) opts.onTitlesChange(state.titles.slice());
		});
		titleInputs.push(titleInput);

		const refreshOneBtn = attachTooltip(inputRow.createEl('button', { cls: 'ai-refresh-icon-btn', text: '🔄' }), 'title_refresh_one');
		refreshOneBtn.addEventListener('click', async () => {
			const target = getActiveTargetForRefresh(); if (!target) return;
			refreshOneBtn.disabled = true; refreshOneBtn.setText('⏳');
			try {
				const freshTitle = await plugin.regenerateSingleTitle(target.text, state.titles);
				if (freshTitle) {
					state.titles[idx] = freshTitle;
					titleInput.value = freshTitle;
					if (opts.onTitlesChange) opts.onTitlesChange(state.titles.slice());
				}
			} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 8000); }
			finally { refreshOneBtn.disabled = false; refreshOneBtn.setText('🔄'); }
		});

		const rolesRow = card.createDiv({ cls: 'ai-title-roles-row' });
		const renameLbl = rolesRow.createEl('label', { cls: 'ai-role-chip' });
		const renameRadio = renameLbl.createEl('input', { type: 'radio', attr: { name: 'ai-rename-' + groupNameSuffix } });
		renameRadio.checked = state.renameIndex === idx;
		renameRadio.addEventListener('change', () => { if (renameRadio.checked) state.renameIndex = idx; });
		renameLbl.createSpan({ text: t('roleRename') });

		const h1Lbl = rolesRow.createEl('label', { cls: 'ai-role-chip' });
		const h1Radio = h1Lbl.createEl('input', { type: 'radio', attr: { name: 'ai-h1-' + groupNameSuffix } });
		h1Radio.checked = state.h1Index === idx;
		h1Radio.addEventListener('change', () => { if (h1Radio.checked) state.h1Index = idx; });
		h1Lbl.createSpan({ text: t('roleH1') });

		const extraLbl = rolesRow.createEl('label', { cls: 'ai-role-chip' });
		const extraCheck = extraLbl.createEl('input', { type: 'checkbox' });
		extraCheck.checked = state.extraH2Set.has(idx);
		extraCheck.addEventListener('change', () => { if (extraCheck.checked) state.extraH2Set.add(idx); else state.extraH2Set.delete(idx); });
		extraLbl.createSpan({ text: t('roleExtraH2') });

		const btnGroup = card.createDiv({ cls: 'ai-btn-group' });
		btnGroup.createEl('button', { text: t('btnRenameFile') }).addEventListener('click', async () => { if (state.titles[idx]) await plugin.renameNoteFile(getView(), state.titles[idx]); });
		btnGroup.createEl('button', { text: t('btnInsertH1') }).addEventListener('click', () => { const ed = getEditor(); if (ed && state.titles[idx]) plugin.insertOrReplaceH1(ed, state.titles[idx]); });
		btnGroup.createEl('button', { text: t('btnInsertH2') }).addEventListener('click', () => { const ed = getEditor(); if (ed && state.titles[idx]) plugin.insertSubtitleH2(ed, [state.titles[idx]]); });
		btnGroup.createEl('button', { text: t('btnCopy') }).addEventListener('click', async () => { await navigator.clipboard.writeText(state.titles[idx] || ''); new Notice(t('noticeCopied')); });
	});

	const hashtagHeader = container.createDiv({ cls: 'ai-hashtag-header-bar' });
	hashtagHeader.createEl('h4', { text: t('hashtagsHeading') });

	const countCtrl = hashtagHeader.createDiv({ cls: 'ai-hashtag-count-controls' });
	countCtrl.createSpan({ text: t('hashtagCountInlineLabel') });
	const minusBtn = countCtrl.createEl('button', { cls: 'ai-pane-icon-btn', text: '−' });
	const countInput = countCtrl.createEl('input', { type: 'number', cls: 'ai-hashtag-count-input', value: String(state.hashtagCount) });
	countInput.min = '1'; countInput.max = '60';
	const plusBtn = countCtrl.createEl('button', { cls: 'ai-pane-icon-btn', text: '+' });
	const refreshTagsBtn = attachTooltip(countCtrl.createEl('button', { cls: 'ai-pane-small-btn', text: t('btnRefreshHashtags') }), 'hashtag_refresh_btn');

	const syncCount = (val) => {
		state.hashtagCount = Math.max(1, Math.min(60, parseInt(val, 10) || 20));
		countInput.value = String(state.hashtagCount);
		plugin.settings.hashtagCount = String(state.hashtagCount);
		plugin.saveData(plugin.settings).catch(() => {});
	};
	minusBtn.addEventListener('click', () => syncCount(state.hashtagCount - 1));
	plusBtn.addEventListener('click', () => syncCount(state.hashtagCount + 1));
	countInput.addEventListener('change', () => syncCount(countInput.value));

	const hashtagBox = container.createEl('textarea', { cls: 'ai-hashtag-box' });
	hashtagBox.value = state.hashtags;
	hashtagBox.addEventListener('input', () => {
		state.hashtags = hashtagBox.value;
		if (opts.onHashtagsChange) opts.onHashtagsChange(state.hashtags);
	});

	refreshTagsBtn.addEventListener('click', async () => {
		const target = getActiveTargetForRefresh(); if (!target) return;
		syncCount(countInput.value);
		refreshTagsBtn.disabled = true;
		try {
			const freshTags = await plugin.regenerateHashtagsOnly(target.text, state.hashtagCount, target.isSelection);
			if (freshTags) {
				state.hashtags = freshTags;
				hashtagBox.value = freshTags;
				if (opts.onHashtagsChange) opts.onHashtagsChange(freshTags);
			}
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 8000); }
		finally { refreshTagsBtn.disabled = false; }
	});

	const tagQuickBtns = container.createDiv({ cls: 'ai-btn-group' });
	tagQuickBtns.createEl('button', { text: t('btnAppendHashtags') }).addEventListener('click', () => { const ed = getEditor(); if (ed) plugin.appendHashtagsToEditor(ed, hashtagBox.value); });
	tagQuickBtns.createEl('button', { text: t('btnYamlHashtags') }).addEventListener('click', () => { const ed = getEditor(); if (ed) { plugin.addHashtagsToYaml(ed, hashtagBox.value); new Notice(t('noticeYamlTagsAdded')); } });
	tagQuickBtns.createEl('button', { text: t('btnCopyHashtags') }).addEventListener('click', async () => { await navigator.clipboard.writeText(hashtagBox.value.trim()); new Notice(t('noticeCopied')); });

	const advDetails = container.createEl('details', { cls: 'ai-adv-hashtag-details' });
	advDetails.createEl('summary', { text: t('advHashtagSettingsTitle') });
	const advBody = advDetails.createDiv({ cls: 'ai-adv-hashtag-body' });

	const advEnableLbl = advBody.createEl('label', { cls: 'ai-role-chip' });
	const advInlineChk = advEnableLbl.createEl('input', { type: 'checkbox' });
	advInlineChk.checked = state.includeInlineTags;
	advEnableLbl.createSpan({ text: t('advInlineHashtagsEnable') });

	advBody.createDiv({ cls: 'ai-adv-hashtag-hint', text: t('advInlineHashtagsHint') });

	const advActionsRow = advBody.createDiv({ cls: 'ai-btn-group' });
	const genInlineBtn = advActionsRow.createEl('button', { text: t('btnGenerateInlineTags') });
	const applyInlineBtn = advActionsRow.createEl('button', { cls: 'mod-cta', text: t('btnApplyInlineTags') });
	applyInlineBtn.style.display = 'none';

	const inlinePreviewLabel = advBody.createEl('div', { cls: 'ai-adv-hashtag-hint', text: t('inlineHashtagsPreviewLabel') });
	inlinePreviewLabel.style.display = 'none';
	const inlinePreviewBox = advBody.createEl('textarea', { cls: 'ai-hashtag-box ai-inline-hashtag-preview' });
	inlinePreviewBox.style.display = 'none';
	inlinePreviewBox.addEventListener('input', () => { state.inlineHashtaggedText = inlinePreviewBox.value; });

	genInlineBtn.addEventListener('click', async () => {
		const target = getActiveTargetForRefresh(); if (!target) return;
		syncCount(countInput.value);
		genInlineBtn.disabled = true;
		try {
			const taggedText = await plugin.generateInlineHashtaggedText(target.text, state.hashtagCount, target.isSelection);
			if (taggedText) {
				state.inlineHashtaggedText = taggedText;
				inlinePreviewBox.value = taggedText;
				inlinePreviewLabel.style.display = 'block';
				inlinePreviewBox.style.display = 'block';
				applyInlineBtn.style.display = 'inline-flex';
				state.includeInlineTags = true;
				advInlineChk.checked = true;
				batchInlineChk.checked = true;
			}
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 8000); }
		finally { genInlineBtn.disabled = false; }
	});

	applyInlineBtn.addEventListener('click', () => {
		const ed = getEditor();
		if (!ed || !inlinePreviewBox.value.trim()) return;
		plugin.applyInlineHashtaggedText(ed, inlinePreviewBox.value, state.scopeMode === 'selection', state.capturedSelection);
		new Notice(t('noticeInlineTagsApplied'));
	});

	const batchBox = container.createDiv({ cls: 'ai-batch-apply-box' });
	const optRow = batchBox.createDiv({ cls: 'ai-batch-options-row' });
	const endTagLbl = optRow.createEl('label', { cls: 'ai-role-chip' });
	const endTagChk = endTagLbl.createEl('input', { type: 'checkbox' }); endTagChk.checked = state.includeTagsEnd;
	endTagChk.addEventListener('change', () => { state.includeTagsEnd = endTagChk.checked; });
	endTagLbl.createSpan({ text: t('batchIncludeTagsEnd') });

	const yamlTagLbl = optRow.createEl('label', { cls: 'ai-role-chip' });
	const yamlTagChk = yamlTagLbl.createEl('input', { type: 'checkbox' }); yamlTagChk.checked = state.includeTagsYaml;
	yamlTagChk.addEventListener('change', () => { state.includeTagsYaml = yamlTagChk.checked; });
	yamlTagLbl.createSpan({ text: t('batchIncludeTagsYaml') });

	const batchInlineLbl = optRow.createEl('label', { cls: 'ai-role-chip' });
	const batchInlineChk = batchInlineLbl.createEl('input', { type: 'checkbox' }); batchInlineChk.checked = state.includeInlineTags;
	batchInlineLbl.createSpan({ text: t('batchIncludeInlineTags') });

	const syncInlineChk = (val) => {
		state.includeInlineTags = !!val;
		advInlineChk.checked = state.includeInlineTags;
		batchInlineChk.checked = state.includeInlineTags;
	};
	advInlineChk.addEventListener('change', () => syncInlineChk(advInlineChk.checked));
	batchInlineChk.addEventListener('change', () => syncInlineChk(batchInlineChk.checked));

	const batchBtns = batchBox.createDiv({ cls: 'ai-btn-group' });
	batchBtns.createEl('button', { cls: 'mod-cta', text: t('batchApplyBtn') }).addEventListener('click', async () => {
		const ed = getEditor();
		if (ed) {
			if (state.includeInlineTags) {
				let inlineTxt = inlinePreviewBox.value.trim();
				if (!inlineTxt) {
					const target = getActiveTargetForRefresh();
					if (target) inlineTxt = await plugin.generateInlineHashtaggedText(target.text, state.hashtagCount, target.isSelection);
				}
				if (inlineTxt) plugin.applyInlineHashtaggedText(ed, inlineTxt, state.scopeMode === 'selection', state.capturedSelection);
			}
			if (state.titles[state.h1Index]) plugin.insertOrReplaceH1(ed, state.titles[state.h1Index]);
			const extras = Array.from(state.extraH2Set).filter(i => i !== state.h1Index && state.titles[i]).map(i => state.titles[i]);
			if (extras.length) plugin.insertSubtitleH2(ed, extras);
			if (state.includeTagsEnd) plugin.appendHashtagsToEditor(ed, hashtagBox.value);
			if (state.includeTagsYaml) plugin.addHashtagsToYaml(ed, hashtagBox.value);
		}
		if (state.titles[state.renameIndex]) await plugin.renameNoteFile(getView(), state.titles[state.renameIndex]);
		new Notice(t('noticeBatchApplied'));
		if (opts.onClose) opts.onClose();
	});

	batchBtns.createEl('button', { text: t('batchInsertAllTitlesBtn') }).addEventListener('click', () => {
		const ed = getEditor(); if (!ed) return;
		const valid = state.titles.filter(Boolean); if (!valid.length) return;
		plugin.insertOrReplaceH1(ed, valid[0]);
		if (valid.length > 1) plugin.insertSubtitleH2(ed, valid.slice(1));
		new Notice(t('noticeAllTitlesInserted'));
	});

	if (opts.showPinLeftBtn) {
		attachTooltip(batchBtns.createEl('button', { cls: 'ai-left-pane-transfer-btn', text: t('btnTransferLeft') }), 'action_transfer_left').addEventListener('click', async () => {
			const curTags = hashtagBox.value;
			if (opts.onClose) opts.onClose();
			await plugin.showInLeftPane({
				kind: 'titles', title: t('titlesModalTitle'), titles: state.titles.slice(), hashtags: curTags,
				isSelection: state.scopeMode === 'selection', sourceText: state.capturedSelection,
				activeView: getView(), editor: getEditor()
			});
		});
	}
}


/* ================= موتور کامل خروجی (PDF / DOCX / HTML / JPG / PNG / MD / TXT) و پرینت (v7.4.0) ================= */
const EXPORT_PAGE_DIMENSIONS = {
	A4: { w: 210, h: 297, label: { fa: 'A4 (210×297 mm)', en: 'A4 (210×297 mm)', ar: 'A4 (210×297 mm)' } },
	A5: { w: 148, h: 210, label: { fa: 'A5 (148×210 mm)', en: 'A5 (148×210 mm)', ar: 'A5 (148×210 mm)' } },
	B5: { w: 176, h: 250, label: { fa: 'B5 (176×250 mm)', en: 'B5 (176×250 mm)', ar: 'B5 (176×250 mm)' } },
	B6: { w: 125, h: 176, label: { fa: 'B6 (125×176 mm)', en: 'B6 (125×176 mm)', ar: 'B6 (125×176 mm)' } },
	Letter: { w: 215.9, h: 279.4, label: { fa: 'Letter (216×279 mm)', en: 'Letter (8.5×11 in)', ar: 'Letter (216×279 mm)' } },
	Legal: { w: 215.9, h: 355.6, label: { fa: 'Legal (216×356 mm)', en: 'Legal (8.5×14 in)', ar: 'Legal (216×356 mm)' } },
	A3: { w: 297, h: 420, label: { fa: 'A3 (297×420 mm)', en: 'A3 (297×420 mm)', ar: 'A3 (297×420 mm)' } },
	custom: { w: 210, h: 297, label: { fa: 'ابعاد سفارشی (mm)', en: 'Custom Size (mm)', ar: 'أبعاد مخصصة (mm)' } }
};

const EXPORT_MARGIN_PRESETS = {
	normal: { t: 20, r: 20, b: 20, l: 20 },
	narrow: { t: 10, r: 10, b: 10, l: 10 },
	wide: { t: 30, r: 30, b: 30, l: 30 },
	minimal: { t: 5, r: 5, b: 5, l: 5 },
	none: { t: 0, r: 0, b: 0, l: 0 }
};

function stripYamlFrontmatter(md) {
	const text = String(md || '');
	if (text.startsWith('---\n')) {
		const idx = text.indexOf('\n---\n', 4);
		if (idx !== -1) return text.slice(idx + 5).replace(/^\n+/, '');
		const idx2 = text.indexOf('\n---', 4);
		if (idx2 !== -1 && idx2 + 4 >= text.length - 1) return '';
	}
	return text;
}

function getEffectivePageMm(cfg) {
	const base = EXPORT_PAGE_DIMENSIONS[cfg.pageSize] || EXPORT_PAGE_DIMENSIONS.A4;
	let w = cfg.pageSize === 'custom' ? (parseFloat(cfg.customWidthMm) || 210) : base.w;
	let h = cfg.pageSize === 'custom' ? (parseFloat(cfg.customHeightMm) || 297) : base.h;
	w = Math.max(50, Math.min(1000, w));
	h = Math.max(50, Math.min(1500, h));
	if (cfg.orientation === 'landscape' && w < h) { const tmp = w; w = h; h = tmp; }
	if (cfg.orientation === 'portrait' && w > h) { const tmp = w; w = h; h = tmp; }
	return { w, h };
}

function getEffectiveMarginsMm(cfg) {
	if (cfg.marginPreset && cfg.marginPreset !== 'custom' && EXPORT_MARGIN_PRESETS[cfg.marginPreset]) {
		return Object.assign({}, EXPORT_MARGIN_PRESETS[cfg.marginPreset]);
	}
	const clamp = v => Math.max(0, Math.min(80, isNaN(parseFloat(v)) ? 20 : parseFloat(v)));
	return { t: clamp(cfg.marginTopMm), r: clamp(cfg.marginRightMm), b: clamp(cfg.marginBottomMm), l: clamp(cfg.marginLeftMm) };
}

function resolveExportThemeColors(bgMode) {
	if (bgMode === 'obsidian') {
		try {
			const cs = getComputedStyle(document.body);
			const g = (v, fb) => (cs.getPropertyValue(v) || '').trim() || fb;
			return {
				bg: g('--background-primary', '#ffffff'),
				text: g('--text-normal', '#1e1e1e'),
				muted: g('--text-muted', '#666666'),
				accent: g('--text-accent', '#4f46e5'),
				border: g('--background-modifier-border', '#d1d5db'),
				codeBg: g('--code-background', 'rgba(128,128,128,0.12)'),
				blockquoteBg: g('--background-secondary', 'rgba(128,128,128,0.06)'),
				isDark: document.body.classList.contains('theme-dark')
			};
		} catch (e) {}
	}
	if (bgMode === 'sepia') return { bg: '#fbf5e6', text: '#2c2219', muted: '#6e5a47', accent: '#8b4513', border: '#dfd0b4', codeBg: '#f1e7d0', blockquoteBg: '#f6eedb', isDark: false };
	if (bgMode === 'dark') return { bg: '#1e1e24', text: '#e5e7eb', muted: '#9ca3af', accent: '#60a5fa', border: '#374151', codeBg: '#2b2b35', blockquoteBg: '#25252e', isDark: true };
	return { bg: '#ffffff', text: '#111827', muted: '#4b5563', accent: '#1d4ed8', border: '#d1d5db', codeBg: '#f3f4f6', blockquoteBg: '#f9fafb', isDark: false };
}

function resolveExportFontCss(fontKey) {
	if (!fontKey || fontKey === 'obsidian') {
		try {
			const cs = getComputedStyle(document.body);
			return (cs.getPropertyValue('--font-text') || '').trim() || 'Vazirmatn, Tahoma, system-ui, sans-serif';
		} catch (e) { return 'Vazirmatn, Tahoma, system-ui, sans-serif'; }
	}
	return fontKey;
}

function detectExportTextDir(text, cfgDir) {
	if (cfgDir === 'rtl' || cfgDir === 'ltr') return cfgDir;
	const rtlCount = (String(text || '').match(/[\u0600-\u06FF]/g) || []).length;
	const ltrCount = (String(text || '').match(/[A-Za-z]/g) || []).length;
	return rtlCount >= ltrCount ? 'rtl' : 'ltr';
}

function escapeHtmlAttr(s) {
	return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}


function normalizeDigitsAscii(s) {
	return String(s || '')
		.replace(/[۰-۹]/g, ch => String(ch.charCodeAt(0) - 1776))
		.replace(/[٠-٩]/g, ch => String(ch.charCodeAt(0) - 1632));
}

function parsePageSelectionSpec(spec, totalPages) {
	const total = Math.max(1, parseInt(totalPages, 10) || 1);
	const raw = normalizeDigitsAscii(spec).trim();
	if (!raw) return { pages: Array.from({ length: total }, (_, i) => i + 1), valid: true };
	const tokens = raw.split(/[,،؛;\s]+/).map(x => x.trim()).filter(Boolean);
	if (!tokens.length) return { pages: [], valid: false };
	const set = new Set();
	for (const tok of tokens) {
		if (/^\d+$/.test(tok)) {
			const n = parseInt(tok, 10);
			if (n >= 1 && n <= total) set.add(n);
		} else {
			const rm = tok.match(/^(\d*)-(\d*)$/);
			if (!rm || (!rm[1] && !rm[2])) return { pages: [], valid: false };
			const start = rm[1] ? Math.max(1, parseInt(rm[1], 10)) : 1;
			const end = rm[2] ? Math.min(total, parseInt(rm[2], 10)) : total;
			if (start > end) return { pages: [], valid: false };
			for (let p = start; p <= end; p++) set.add(p);
		}
	}
	const pages = Array.from(set).sort((a, b) => a - b);
	return { pages, valid: pages.length > 0 };
}

function computeWordStandardCharsPerPage(cfg) {
	const pageMm = getEffectivePageMm(cfg);
	const m = getEffectiveMarginsMm(cfg);
	const contentW = Math.max(40, pageMm.w - m.l - m.r);
	const contentH = Math.max(50, pageMm.h - m.t - m.b);
	const areaRatio = (contentW * contentH) / (170 * 257); // normalized to A4 normal margins
	const fontPx = Math.max(9, Math.min(28, parseInt(cfg.fontSizePx, 10) || 14));
	const lineH = Math.max(1.1, Math.min(2.8, parseFloat(cfg.lineHeight) || 1.8));
	const scale = (14 / fontPx) * (1.8 / lineH);
	return Math.max(450, Math.min(8000, Math.round(1650 * areaRatio * scale)));
}

function splitMarkdownIntoExportPages(mdText, cfg, lang = 'fa') {
	const text = String(mdText || '');
	if (!text.trim()) return [''];
	const hasExplicitHr = /^---+$/m.test(text);
	if (cfg.pageBreakOnHr !== false && !cfg.wordStandardPagination && hasExplicitHr) {
		const parts = text.split(/\r?\n---+\r?\n/g).map(s => s.trim()).filter(Boolean);
		if (parts.length > 0) return parts;
	}
	const charsPerPage = computeWordStandardCharsPerPage(cfg);
	const pagRes = paginateMarkdownText(text, {
		pageSize: 'custom',
		customChars: charsPerPage,
		addNumbers: false,
		addDivider: false
	}, lang);
	return (pagRes.pages && pagRes.pages.length) ? pagRes.pages : [text];
}

function extractMarkdownFootnotes(mdText) {
	const lines = String(mdText || '').split(/\r?\n/);
	const defs = new Map();
	const bodyLines = [];
	let currentId = null;

	for (let i = 0; i < lines.length; i++) {
		const ln = lines[i];
		const dm = ln.match(/^\[\^([^\]]+)\]:\s*(.*)$/);
		if (dm) {
			currentId = dm[1].trim();
			defs.set(currentId, dm[2].trim());
			continue;
		}
		if (currentId !== null && /^(?:\t| {2,})\S/.test(ln)) {
			defs.set(currentId, (defs.get(currentId) ? defs.get(currentId) + ' ' : '') + ln.trim());
			continue;
		}
		if (currentId !== null && !ln.trim()) {
			continue;
		}
		currentId = null;
		bodyLines.push(ln);
	}

	const bodyText = bodyLines.join('\n').trimEnd();
	const orderedFootnotes = [];
	const idToNum = new Map();
	const refRegex = /\[\^([^\]]+)\]/g;
	let m;
	while ((m = refRegex.exec(bodyText)) !== null) {
		const id = m[1].trim();
		if (defs.has(id) && !idToNum.has(id)) {
			const num = orderedFootnotes.length + 1;
			idToNum.set(id, num);
			orderedFootnotes.push({ id, num, text: defs.get(id) });
		}
	}
	return { bodyText, defs, idToNum, orderedFootnotes };
}

function buildExportHtmlDocument(renderedInnerHtml, cfg, title, dateStr, themeColors, rawText) {
	const pageMm = getEffectivePageMm(cfg);
	const m = getEffectiveMarginsMm(cfg);
	const fontCss = resolveExportFontCss(cfg.fontFamily);
	const dir = detectExportTextDir(rawText, cfg.textDir);
	const align = cfg.textAlign === 'justify' ? 'justify' : (cfg.textAlign === 'center' ? 'center' : (dir === 'rtl' ? 'right' : 'left'));
	const fontSize = Math.max(9, Math.min(28, parseInt(cfg.fontSizePx, 10) || 14));
	const lineHeight = Math.max(1.1, Math.min(2.8, parseFloat(cfg.lineHeight) || 1.8));
	const processedBody = cfg.pageBreakOnHr
		? String(renderedInnerHtml || '').replace(/<hr\s*\/?>/gi, '<div class="ai-exp-page-break"></div>')
		: String(renderedInnerHtml || '');

	const headerHtml = cfg.showHeader && title ? `<header class="ai-exp-header">${escapeHtmlAttr(title)}</header>` : '';
	const footerHtml = cfg.showFooter && dateStr ? `<footer class="ai-exp-footer">${escapeHtmlAttr(dateStr)}</footer>` : '';
	const borderCss = cfg.showBorder ? `border: 1px solid ${themeColors.border};` : '';

	return `<!DOCTYPE html>
<html lang="${dir === 'rtl' ? 'fa' : 'en'}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtmlAttr(title || 'Obsidian Note')}</title>
<style>
@page {
	size: ${pageMm.w}mm ${pageMm.h}mm;
	margin: ${m.t}mm ${m.r}mm ${m.b}mm ${m.l}mm;
}
* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
html, body {
	margin: 0;
	padding: 0;
	background: ${themeColors.bg};
	color: ${themeColors.text};
	font-family: ${fontCss};
	font-size: ${fontSize}px;
	line-height: ${lineHeight};
	direction: ${dir};
}
.ai-exp-sheet {
	width: 100%;
	max-width: ${pageMm.w}mm;
	margin: 0 auto;
	background: ${themeColors.bg};
	color: ${themeColors.text};
	padding: ${m.t}mm ${m.r}mm ${m.b}mm ${m.l}mm;
	min-height: ${pageMm.h}mm;
	${borderCss}
}
@media print {
	html, body { background: ${themeColors.bg} !important; }
	.ai-exp-sheet { max-width: none !important; padding: 0 !important; margin: 0 !important; min-height: auto !important; border: none !important; }
}
.ai-exp-header {
	font-size: 0.85em;
	color: ${themeColors.muted};
	border-bottom: 1px solid ${themeColors.border};
	padding-bottom: 6px;
	margin-bottom: 16px;
	font-weight: 700;
}
.ai-exp-footer {
	font-size: 0.8em;
	color: ${themeColors.muted};
	border-top: 1px solid ${themeColors.border};
	padding-top: 8px;
	margin-top: 22px;
	text-align: center;
}
.ai-exp-content {
	text-align: ${align};
	overflow-wrap: anywhere;
	word-break: break-word;
}
.ai-exp-content h1, .ai-exp-content h2, .ai-exp-content h3, .ai-exp-content h4 {
	color: ${themeColors.text};
	margin: 1.1em 0 0.45em;
	line-height: 1.35;
	page-break-after: avoid;
	break-after: avoid;
}
.ai-exp-content h1 { font-size: 1.65em; border-bottom: 1px solid ${themeColors.border}; padding-bottom: 0.25em; }
.ai-exp-content h2 { font-size: 1.35em; }
.ai-exp-content h3 { font-size: 1.15em; }
.ai-exp-content p { margin: 0 0 0.8em; }
.ai-exp-content a { color: ${themeColors.accent}; text-decoration: underline; }
.ai-exp-content blockquote {
	margin: 0.9em 0;
	padding: 0.6em 1em;
	background: ${themeColors.blockquoteBg};
	border-inline-start: 3px solid ${themeColors.accent};
	border-radius: 4px;
}
.ai-exp-content pre, .ai-exp-content code {
	background: ${themeColors.codeBg};
	border-radius: 4px;
	font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.ai-exp-content code { padding: 0.12em 0.35em; font-size: 0.9em; }
.ai-exp-content pre { padding: 0.8em 1em; overflow-x: auto; direction: ltr; text-align: left; }
.ai-exp-content table { width: 100%; border-collapse: collapse; margin: 1em 0; }
.ai-exp-content th, .ai-exp-content td { border: 1px solid ${themeColors.border}; padding: 6px 10px; }
.ai-exp-content th { background: ${themeColors.codeBg}; font-weight: 700; }
.ai-exp-content img { max-width: 100%; height: auto; border-radius: 4px; }
.ai-exp-content hr { border: none; border-top: 1px solid ${themeColors.border}; margin: 1.2em 0; }
.ai-exp-page-break { page-break-after: always; break-after: page; height: 0; margin: 0; padding: 0; border: none; }
.ai-exp-page-block { display: flex; flex-direction: column; justify-content: space-between; min-height: calc(${pageMm.h - m.t - m.b}mm - 20px); page-break-after: always; break-after: page; }
.ai-exp-page-block:last-child { page-break-after: auto; break-after: auto; }
.ai-exp-page-footnotes { margin-top: 18px; padding-top: 8px; border-top: 1px solid ${themeColors.border}; font-size: 0.82em; color: ${themeColors.muted}; line-height: 1.5; }
.ai-exp-page-footnotes p { margin: 0 0 4px; }
</style>
</head>
<body>
<div class="ai-exp-sheet">
${headerHtml}
<main class="ai-exp-content">${processedBody}</main>
${footerHtml}
</div>
</body>
</html>`;
}

function downloadBlobFile(blob, filename) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	window.setTimeout(() => { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 1500);
}

/* سازنده استاندارد فایل ZIP بدون وابستگی خارجی برای تولید DOCX واقعی */
const AI_CRC32_TABLE = (() => {
	const t = new Uint32Array(256);
	for (let i = 0; i < 256; i++) {
		let c = i;
		for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
		t[i] = c >>> 0;
	}
	return t;
})();

function aiCrc32(bytes) {
	let c = 0xFFFFFFFF;
	for (let i = 0; i < bytes.length; i++) c = AI_CRC32_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
	return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZipUint8Array(entries) {
	const enc = new TextEncoder();
	const localParts = [], centralParts = [];
	let offset = 0;
	for (const entry of entries) {
		const nameBytes = enc.encode(entry.name);
		const dataBytes = entry.data instanceof Uint8Array ? entry.data : enc.encode(String(entry.data || ''));
		const crc = aiCrc32(dataBytes);
		const lf = new Uint8Array(30 + nameBytes.length);
		const lv = new DataView(lf.buffer);
		lv.setUint32(0, 0x04034b50, true);
		lv.setUint16(4, 20, true);
		lv.setUint16(6, 0x0800, true);
		lv.setUint16(8, 0, true);
		lv.setUint16(10, 0, true);
		lv.setUint16(12, 0x5421, true);
		lv.setUint32(14, crc, true);
		lv.setUint32(18, dataBytes.length, true);
		lv.setUint32(22, dataBytes.length, true);
		lv.setUint16(26, nameBytes.length, true);
		lv.setUint16(28, 0, true);
		lf.set(nameBytes, 30);
		localParts.push(lf, dataBytes);

		const cf = new Uint8Array(46 + nameBytes.length);
		const cv = new DataView(cf.buffer);
		cv.setUint32(0, 0x02014b50, true);
		cv.setUint16(4, 20, true);
		cv.setUint16(6, 20, true);
		cv.setUint16(8, 0x0800, true);
		cv.setUint16(10, 0, true);
		cv.setUint16(12, 0, true);
		cv.setUint16(14, 0x5421, true);
		cv.setUint32(16, crc, true);
		cv.setUint32(20, dataBytes.length, true);
		cv.setUint32(24, dataBytes.length, true);
		cv.setUint16(28, nameBytes.length, true);
		cv.setUint16(30, 0, true);
		cv.setUint16(32, 0, true);
		cv.setUint16(34, 0, true);
		cv.setUint16(36, 0, true);
		cv.setUint32(38, 0, true);
		cv.setUint32(42, offset, true);
		cf.set(nameBytes, 46);
		centralParts.push(cf);
		offset += lf.length + dataBytes.length;
	}
	const centralSize = centralParts.reduce((a, b) => a + b.length, 0);
	const eocd = new Uint8Array(22);
	const ev = new DataView(eocd.buffer);
	ev.setUint32(0, 0x06054b50, true);
	ev.setUint16(8, entries.length, true);
	ev.setUint16(10, entries.length, true);
	ev.setUint32(12, centralSize, true);
	ev.setUint32(16, offset, true);

	const total = offset + centralSize + 22;
	const out = new Uint8Array(total);
	let pos = 0;
	for (const p of localParts) { out.set(p, pos); pos += p.length; }
	for (const p of centralParts) { out.set(p, pos); pos += p.length; }
	out.set(eocd, pos);
	return out;
}

function xmlEscapeDocx(s) {
	return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function cssColorToHex6(c, fallback = 'FFFFFF') {
	const s = String(c || '').trim();
	if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.slice(1).toUpperCase();
	if (/^#[0-9a-fA-F]{3}$/.test(s)) return (s[1]+s[1]+s[2]+s[2]+s[3]+s[3]).toUpperCase();
	const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
	if (m) return [m[1], m[2], m[3]].map(n => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0')).join('').toUpperCase();
	return fallback;
}

function buildDocxBytes(mdText, cfg, title, dateStr, themeColors) {
	const pageMm = getEffectivePageMm(cfg);
	const m = getEffectiveMarginsMm(cfg);
	const mmToTwip = mm => Math.round(mm * 56.6929);
	const wTwip = mmToTwip(pageMm.w), hTwip = mmToTwip(pageMm.h);
	const usePerPageFootnotes = !!cfg.footnotesPerPage;
	const fnData = usePerPageFootnotes ? extractMarkdownFootnotes(mdText) : { bodyText: String(mdText || ''), idToNum: new Map(), orderedFootnotes: [] };
	const effectiveMd = fnData.bodyText;
	const dir = detectExportTextDir(effectiveMd, cfg.textDir);
	const isRtl = dir === 'rtl';
	const fontName = (resolveExportFontCss(cfg.fontFamily).split(',')[0] || 'Tahoma').replace(/["']/g, '').trim() || 'Tahoma';
	const halfPts = Math.round((parseInt(cfg.fontSizePx, 10) || 14) * 1.5);
	const lineTwip = Math.round((parseFloat(cfg.lineHeight) || 1.8) * 240);
	const bgHex = cssColorToHex6(themeColors.bg, 'FFFFFF');
	const textHex = cssColorToHex6(themeColors.text, '111827');
	const jcVal = cfg.textAlign === 'justify' ? 'both' : (cfg.textAlign === 'center' ? 'center' : 'left');

	const makeRuns = (text, extraBold = false, sizeHp = halfPts, colorHex = textHex, allowFootnotes = true) => {
		const tokenRe = usePerPageFootnotes && allowFootnotes
			? /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[\^[^\]]+\])/g
			: /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
		const parts = String(text || '').split(tokenRe).filter(Boolean);
		if (!parts.length) parts.push('');
		return parts.map(part => {
			if (usePerPageFootnotes && allowFootnotes && /^\[\^([^\]]+)\]$/.test(part)) {
				const id = part.slice(2, -1).trim();
				const num = fnData.idToNum.get(id);
				if (num) {
					return `<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="${num}"/></w:r>`;
				}
			}
			let b = extraBold, it = false, content = part;
			if (part.startsWith('**') && part.endsWith('**') && part.length > 4) { b = true; content = part.slice(2, -2); }
			else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) { it = true; content = part.slice(1, -1); }
			else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) { content = part.slice(1, -1); }
			const runRtl = isRtl || /[\u0600-\u06FF]/.test(content);
			return `<w:r><w:rPr><w:rFonts w:ascii="${xmlEscapeDocx(fontName)}" w:hAnsi="${xmlEscapeDocx(fontName)}" w:cs="${xmlEscapeDocx(fontName)}"/>${b ? '<w:b/><w:bCs/>' : ''}${it ? '<w:i/><w:iCs/>' : ''}<w:color w:val="${colorHex}"/><w:sz w:val="${sizeHp}"/><w:szCs w:val="${sizeHp}"/>${runRtl ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${xmlEscapeDocx(content)}</w:t></w:r>`;
		}).join('');
	};

	const makePara = (runsXml, opts = {}) => {
		const pBidi = isRtl ? '<w:bidi/>' : '';
		const pJc = `<w:jc w:val="${opts.jc || jcVal}"/>`;
		const spAfter = opts.after !== undefined ? opts.after : 140;
		const spBefore = opts.before !== undefined ? opts.before : 0;
		const ind = opts.indent ? `<w:ind w:start="${opts.indent}"/>` : '';
		return `<w:p><w:pPr>${pBidi}${pJc}<w:spacing w:before="${spBefore}" w:after="${spAfter}" w:line="${lineTwip}" w:lineRule="auto"/>${ind}</w:pPr>${runsXml}</w:p>`;
	};

	const bodyParas = [];
	if (cfg.showHeader && title) {
		bodyParas.push(makePara(makeRuns(title, true, Math.max(18, halfPts - 2), cssColorToHex6(themeColors.muted, '666666'), false), { after: 200 }));
	}

	const lines = effectiveMd.split(/\r?\n/);
	for (let i = 0; i < lines.length; i++) {
		const raw = lines[i];
		const tr = raw.trim();
		if (!tr) { bodyParas.push(makePara('', { after: 80 })); continue; }
		if (/^---+$/.test(tr)) {
			if (cfg.pageBreakOnHr || cfg.wordStandardPagination) bodyParas.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
			else bodyParas.push(makePara(makeRuns('────────────────────────', false, halfPts, cssColorToHex6(themeColors.muted, '888888'), false), { jc: 'center' }));
			continue;
		}
		const hm = tr.match(/^(#{1,6})\s+(.+)$/);
		if (hm) {
			const lvl = hm[1].length;
			const hSize = Math.max(halfPts, halfPts + (7 - lvl) * 4);
			bodyParas.push(makePara(makeRuns(hm[2], true, hSize), { before: 160, after: 120 }));
			continue;
		}
		if (tr.startsWith('>')) {
			bodyParas.push(makePara(makeRuns(tr.replace(/^>\s?/, ''), false, halfPts), { indent: 420 }));
			continue;
		}
		if (/^[-*+]\s+/.test(tr)) {
			bodyParas.push(makePara(makeRuns('• ' + tr.replace(/^[-*+]\s+/, '')), { indent: 360 }));
			continue;
		}
		bodyParas.push(makePara(makeRuns(raw)));
	}

	if (cfg.showFooter && dateStr) {
		bodyParas.push(makePara(makeRuns(dateStr, false, Math.max(16, halfPts - 4), cssColorToHex6(themeColors.muted, '666666'), false), { before: 240, jc: 'center' }));
	}

	const hasFootnotesXml = usePerPageFootnotes && fnData.orderedFootnotes.length > 0;
	const sectPr = `<w:sectPr><w:pgSz w:w="${wTwip}" w:h="${hTwip}"${cfg.orientation === 'landscape' ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${mmToTwip(m.t)}" w:right="${mmToTwip(m.r)}" w:bottom="${mmToTwip(m.b)}" w:left="${mmToTwip(m.l)}" w:header="720" w:footer="720" w:gutter="0"/>${isRtl ? '<w:bidi/>' : ''}</w:sectPr>`;
	const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:background w:color="${bgHex}"/>
<w:body>${bodyParas.join('')}${sectPr}</w:body>
</w:document>`;

	const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:displayBackgroundShape/>${hasFootnotesXml ? '<w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr>' : ''}</w:settings>`;

	const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="FootnoteText"><w:name w:val="footnote text"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:style>
<w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>
</w:styles>`;

	const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
${hasFootnotesXml ? '<Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>' : ''}
</Types>`;

	const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

	const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
${hasFootnotesXml ? '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/>' : ''}
</Relationships>`;

	const zipEntries = [
		{ name: '[Content_Types].xml', data: contentTypesXml },
		{ name: '_rels/.rels', data: rootRelsXml },
		{ name: 'word/_rels/document.xml.rels', data: docRelsXml },
		{ name: 'word/styles.xml', data: stylesXml },
		{ name: 'word/settings.xml', data: settingsXml },
		{ name: 'word/document.xml', data: documentXml }
	];

	if (hasFootnotesXml) {
		const fnSize = Math.max(16, halfPts - 4);
		const fnItemsXml = fnData.orderedFootnotes.map(fn => {
			const fnBidi = isRtl ? '<w:bidi/>' : '';
			return `<w:footnote w:id="${fn.num}"><w:p><w:pPr><w:pStyle w:val="FootnoteText"/>${fnBidi}<w:spacing w:after="60"/></w:pPr><w:r><w:rPr><w:rStyle w:val="FootnoteReference"/><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteRef/></w:r><w:r><w:rPr><w:rFonts w:ascii="${xmlEscapeDocx(fontName)}" w:hAnsi="${xmlEscapeDocx(fontName)}" w:cs="${xmlEscapeDocx(fontName)}"/><w:sz w:val="${fnSize}"/><w:szCs w:val="${fnSize}"/>${isRtl ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve"> ${xmlEscapeDocx(fn.text)}</w:t></w:r></w:p></w:footnote>`;
		}).join('');
		const footnotesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote>
<w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>
${fnItemsXml}
</w:footnotes>`;
		zipEntries.push({ name: 'word/footnotes.xml', data: footnotesXml });
	}

	return buildZipUint8Array(zipEntries);
}
function printHtmlViaIframe(htmlDoc) {
	return new Promise((resolve) => {
		const iframe = document.createElement('iframe');
		iframe.style.position = 'fixed';
		iframe.style.right = '-9999px';
		iframe.style.bottom = '-9999px';
		iframe.style.width = '1px';
		iframe.style.height = '1px';
		iframe.style.opacity = '0';
		iframe.style.pointerEvents = 'none';
		document.body.appendChild(iframe);
		const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
		if (!doc) { try { document.body.removeChild(iframe); } catch (e) {} resolve(false); return; }
		doc.open();
		doc.write(htmlDoc);
		doc.close();
		window.setTimeout(() => {
			try {
				iframe.contentWindow.focus();
				iframe.contentWindow.print();
			} catch (e) { window.print(); }
			window.setTimeout(() => { try { document.body.removeChild(iframe); } catch (e) {} resolve(true); }, 2500);
		}, 350);
	});
}

async function exportHtmlAsPdf(htmlDoc, cfg, baseFileName) {
	try {
		let electronMod = null;
		try { electronMod = require('electron'); } catch (e) {}
		let remoteMod = null;
		if (electronMod && electronMod.remote) remoteMod = electronMod.remote;
		else { try { remoteMod = require('@electron/remote'); } catch (e) {} }
		const BrowserWindow = remoteMod && remoteMod.BrowserWindow;
		if (BrowserWindow) {
			const win = new BrowserWindow({ show: false, width: 1000, height: 1200, webPreferences: { offscreen: true } });
			await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(htmlDoc));
			await new Promise(r => window.setTimeout(r, 400));
			const pageMm = getEffectivePageMm(cfg);
			const pdfBuffer = await win.webContents.printToPDF({
				printBackground: true,
				landscape: cfg.orientation === 'landscape',
				pageSize: { width: pageMm.w / 25.4, height: pageMm.h / 25.4 },
				margins: { marginType: 'none' }
			});
			try { win.destroy(); } catch (e) {}
			downloadBlobFile(new Blob([pdfBuffer], { type: 'application/pdf' }), baseFileName + '.pdf');
			return 'downloaded';
		}
	} catch (e) {}
	await printHtmlViaIframe(htmlDoc);
	return 'print-fallback';
}

async function exportNoteAsRasterImage(renderedHtml, cfg, baseFileName, themeColors, title, dateStr, rawText, ext) {
	const pageMm = getEffectivePageMm(cfg);
	const m = getEffectiveMarginsMm(cfg);
	const scale = Math.max(1, Math.min(3, parseFloat(cfg.imageScale) || 2));
	const pxPerMm = 3.7795275591;
	const pageW = Math.round(pageMm.w * pxPerMm);
	const minPageH = Math.round(pageMm.h * pxPerMm);

	const measurer = document.createElement('div');
	measurer.style.position = 'fixed';
	measurer.style.left = '-99999px';
	measurer.style.top = '0';
	measurer.style.width = pageW + 'px';
	measurer.style.padding = `${m.t}mm ${m.r}mm ${m.b}mm ${m.l}mm`;
	measurer.style.fontFamily = resolveExportFontCss(cfg.fontFamily);
	measurer.style.fontSize = (parseInt(cfg.fontSizePx, 10) || 14) + 'px';
	measurer.style.lineHeight = String(parseFloat(cfg.lineHeight) || 1.8);
	measurer.style.direction = detectExportTextDir(rawText, cfg.textDir);
	measurer.style.boxSizing = 'border-box';
	measurer.innerHTML = (cfg.showHeader && title ? `<div style="font-weight:700;margin-bottom:12px;">${escapeHtmlAttr(title)}</div>` : '') + renderedHtml + (cfg.showFooter && dateStr ? `<div style="margin-top:16px;text-align:center;">${escapeHtmlAttr(dateStr)}</div>` : '');
	document.body.appendChild(measurer);
	const contentH = Math.max(minPageH, Math.min(14000, Math.ceil(measurer.scrollHeight + 24)));
	document.body.removeChild(measurer);

	const fullHtmlDoc = buildExportHtmlDocument(renderedHtml, cfg, title, dateStr, themeColors, rawText);
	const bodyMatch = fullHtmlDoc.match(/<style>([\s\S]*?)<\/style>[\s\S]*?<body>([\s\S]*?)<\/body>/i);
	const styleCss = bodyMatch ? bodyMatch[1] : '';
	const bodyInner = bodyMatch ? bodyMatch[2] : '';

	const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${contentH}">
<foreignObject width="100%" height="100%">
<div xmlns="http://www.w3.org/1999/xhtml" style="width:${pageW}px;min-height:${contentH}px;background:${themeColors.bg};color:${themeColors.text};">
<style>${styleCss}</style>
${bodyInner}
</div>
</foreignObject>
</svg>`;

	const canvas = document.createElement('canvas');
	canvas.width = Math.round(pageW * scale);
	canvas.height = Math.round(contentH * scale);
	const ctx = canvas.getContext('2d');
	ctx.fillStyle = themeColors.bg;
	ctx.fillRect(0, 0, canvas.width, canvas.height);

	let drawn = false;
	try {
		const img = new Image();
		const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
		await new Promise((res, rej) => {
			img.onload = () => { try { ctx.scale(scale, scale); ctx.drawImage(img, 0, 0); drawn = true; res(); } catch (e) { rej(e); } };
			img.onerror = rej;
			img.src = svgUrl;
		});
	} catch (e) { drawn = false; }

	if (!drawn) {
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
		ctx.fillStyle = themeColors.bg;
		ctx.fillRect(0, 0, pageW, contentH);
		ctx.fillStyle = themeColors.text;
		const fSize = parseInt(cfg.fontSizePx, 10) || 14;
		ctx.font = `${fSize}px ${resolveExportFontCss(cfg.fontFamily)}`;
		const dir = detectExportTextDir(rawText, cfg.textDir);
		ctx.direction = dir;
		ctx.textAlign = dir === 'rtl' ? 'right' : 'left';
		const padX = Math.round((dir === 'rtl' ? (pageW - m.r * pxPerMm) : (m.l * pxPerMm)));
		let y = Math.round(m.t * pxPerMm) + fSize;
		const maxW = Math.max(100, pageW - (m.l + m.r) * pxPerMm);
		const stepY = Math.round(fSize * (parseFloat(cfg.lineHeight) || 1.8));
		for (const ln of String(rawText || '').split(/\r?\n/)) {
			const words = ln.split(/\s+/);
			let cur = '';
			for (const w of words) {
				const test = cur ? cur + ' ' + w : w;
				if (ctx.measureText(test).width > maxW && cur) {
					ctx.fillText(cur, padX, y);
					y += stepY;
					cur = w;
				} else cur = test;
			}
			ctx.fillText(cur, padX, y);
			y += stepY;
			if (y > contentH - 20) break;
		}
	}

	const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
	const quality = ext === 'jpg' ? Math.max(0.5, Math.min(1, parseFloat(cfg.imageQuality) || 0.92)) : undefined;
	await new Promise(resolve => {
		canvas.toBlob(blob => {
			if (blob) downloadBlobFile(blob, baseFileName + '.' + ext);
			resolve();
		}, mime, quality);
	});
}

class ExportPrintModal extends Modal {
	constructor(app, plugin, opts = {}) {
		super(app);
		this.plugin = plugin;
		this.opts = opts || {};
		this.mode = this.opts.mode === 'print' ? 'print' : 'export';
	}

	async onOpen() {
		const root = this.contentEl, t = (k, v) => this.plugin.t(k, v), lang = this.plugin.getLang();
		root.empty();
		if (this.modalEl) this.modalEl.classList.add('ai-plugin-modal-shell', 'ai-plugin-themed', 'ai-export-print-modal-shell');
		applyAssistantTheme(root, null, 'modal', lang);

		const activeView = this.opts.activeView || this.plugin.getTargetMarkdownView();
		const noteFile = this.opts.file || (activeView && activeView.file) || null;
		const noteTitle = this.opts.title || (noteFile && noteFile.basename) || 'Obsidian-Note';
		const rawFullText = this.opts.text !== undefined ? String(this.opts.text) : (activeView && activeView.editor ? activeView.editor.getValue() : '');
		const selText = this.opts.selectedText !== undefined ? String(this.opts.selectedText) : (activeView && activeView.editor ? (activeView.editor.getSelection() || '') : '');
		const hasSelection = !!(selText && selText.trim());

		const cfg = Object.assign({}, DEFAULT_SETTINGS.exportSettings, this.plugin.settings.exportSettings || {});
		if (!hasSelection) cfg.scope = 'note';

		const saveExportPrefs = async () => {
			this.plugin.settings.exportSettings = Object.assign({}, DEFAULT_SETTINGS.exportSettings, cfg);
			await this.plugin.saveData(this.plugin.settings);
		};

		const headerBar = root.createDiv({ cls: 'ai-export-header-bar' });
		const titleEl = headerBar.createEl('h2', { text: this.mode === 'print' ? t('printModalTitle') : t('exportModalTitle') });
		const modeSwitch = headerBar.createDiv({ cls: 'ai-export-mode-switch' });
		const btnModeExport = modeSwitch.createEl('button', { text: t('expModeExport') });
		const btnModePrint = modeSwitch.createEl('button', { text: t('expModePrint') });
		root.createEl('p', { cls: 'ai-export-subtitle', text: t('exportModalDesc') });

		const layout = root.createDiv({ cls: 'ai-export-layout' });
		const controlsPane = layout.createDiv({ cls: 'ai-export-controls' });
		const previewPane = layout.createDiv({ cls: 'ai-export-preview-pane' });

		const controlsGrid = controlsPane.createDiv({ cls: 'ai-export-grid' });
		const mkField = (labelTxt, fullWidth = false) => {
			const f = controlsGrid.createDiv({ cls: 'ai-pagination-field' + (fullWidth ? ' full-width' : '') });
			f.createEl('label', { text: labelTxt });
			return f;
		};

		const formatField = mkField(t('expFormatLabel'));
		const formatSelect = formatField.createEl('select');
		[
			['pdf', 'PDF (.pdf)'],
			['docx', 'Word (.docx)'],
			['html', 'HTML (.html)'],
			['jpg', 'JPG Image (.jpg)'],
			['png', 'PNG Image (.png)'],
			['md', 'Markdown (.md)'],
			['txt', 'Plain Text (.txt)']
		].forEach(([val, lbl]) => { const o = formatSelect.createEl('option', { value: val, text: lbl }); if (cfg.format === val) o.selected = true; });

		const bgField = mkField(t('expBgLabel'));
		const bgSelect = bgField.createEl('select');
		[
			['white', t('expBgWhite')],
			['obsidian', t('expBgObsidian')],
			['sepia', t('expBgSepia')],
			['dark', t('expBgDark')]
		].forEach(([val, lbl]) => { const o = bgSelect.createEl('option', { value: val, text: lbl }); if (cfg.bgMode === val) o.selected = true; });

		const pageRangeRow = controlsGrid.createDiv({ cls: 'ai-export-page-range-row full-width' });
		const pageRangeField = pageRangeRow.createDiv({ cls: 'ai-pagination-field' });
		pageRangeField.createEl('label', { text: t('expPageRangeModeLabel') });
		const pageRangeSelect = pageRangeField.createEl('select');
		[['all', t('expPageRangeAll')], ['custom', t('expPageRangeCustom')]].forEach(([val, lbl]) => {
			const o = pageRangeSelect.createEl('option', { value: val, text: lbl });
			if ((cfg.pageRangeMode || 'all') === val) o.selected = true;
		});

		const pageRangeSpecField = pageRangeRow.createDiv({ cls: 'ai-pagination-field' });
		pageRangeSpecField.createEl('label', { text: t('expPageRangeSpecLabel') });
		const pageRangeSpecInput = pageRangeSpecField.createEl('input', { type: 'text', value: String(cfg.pageRangeSpec || '1-10'), attr: { placeholder: t('expPageRangePlaceholder') } });
		const pageRangeBadge = pageRangeRow.createDiv({ cls: 'ai-export-page-range-badge full-width' });

		const sizeField = mkField(t('expPageSizeLabel'));
		const sizeSelect = sizeField.createEl('select');
		Object.keys(EXPORT_PAGE_DIMENSIONS).forEach(k => {
			const d = EXPORT_PAGE_DIMENSIONS[k];
			const o = sizeSelect.createEl('option', { value: k, text: d.label[lang] || d.label.fa });
			if (cfg.pageSize === k) o.selected = true;
		});

		const orientField = mkField(t('expOrientationLabel'));
		const orientSelect = orientField.createEl('select');
		[['portrait', t('expOrientPortrait')], ['landscape', t('expOrientLandscape')]].forEach(([val, lbl]) => {
			const o = orientSelect.createEl('option', { value: val, text: lbl }); if (cfg.orientation === val) o.selected = true;
		});

		const customWField = mkField(t('expCustomWLabel'));
		const customWInput = customWField.createEl('input', { type: 'number', value: String(cfg.customWidthMm || 210) });
		customWInput.min = '50'; customWInput.max = '1000';
		const customHField = mkField(t('expCustomHLabel'));
		const customHInput = customHField.createEl('input', { type: 'number', value: String(cfg.customHeightMm || 297) });
		customHInput.min = '50'; customHInput.max = '1500';

		const marginField = mkField(t('expMarginPresetLabel'), true);
		const marginSelect = marginField.createEl('select');
		[
			['normal', t('expMarginNormal')],
			['narrow', t('expMarginNarrow')],
			['wide', t('expMarginWide')],
			['minimal', t('expMarginMinimal')],
			['none', t('expMarginNone')],
			['custom', t('expMarginCustom')]
		].forEach(([val, lbl]) => { const o = marginSelect.createEl('option', { value: val, text: lbl }); if (cfg.marginPreset === val) o.selected = true; });

		const customMarginsRow = controlsGrid.createDiv({ cls: 'ai-export-margins-row full-width' });
		const mkMarginInput = (lbl, key) => {
			const box = customMarginsRow.createDiv({ cls: 'ai-pagination-field' });
			box.createEl('label', { text: lbl });
			const inp = box.createEl('input', { type: 'number', value: String(cfg[key]) });
			inp.min = '0'; inp.max = '80';
			inp.addEventListener('input', () => { cfg[key] = parseFloat(inp.value) || 0; refreshPreview(); });
			return inp;
		};
		mkMarginInput(t('expMarginTop'), 'marginTopMm');
		mkMarginInput(t('expMarginRight'), 'marginRightMm');
		mkMarginInput(t('expMarginBottom'), 'marginBottomMm');
		mkMarginInput(t('expMarginLeft'), 'marginLeftMm');

		const fontField = mkField(t('expFontLabel'));
		const fontSelect = fontField.createEl('select');
		[
			['obsidian', t('expFontObsidian')],
			['Vazirmatn, Tahoma, sans-serif', 'Vazirmatn'],
			['Sahel, Tahoma, sans-serif', 'Sahel'],
			['B Nazanin, Nazanin, Tahoma, serif', 'B Nazanin'],
			['IRANSans, Tahoma, sans-serif', 'IRANSans'],
			['Tahoma, sans-serif', 'Tahoma'],
			['Georgia, serif', 'Georgia'],
			['Inter, system-ui, sans-serif', 'Inter / System']
		].forEach(([val, lbl]) => { const o = fontSelect.createEl('option', { value: val, text: lbl }); if (cfg.fontFamily === val) o.selected = true; });

		const fontSizeField = mkField(t('expFontSizeLabel'));
		const fontSizeInput = fontSizeField.createEl('input', { type: 'number', value: String(cfg.fontSizePx || 14) });
		fontSizeInput.min = '9'; fontSizeInput.max = '28';

		const lineHeightField = mkField(t('expLineHeightLabel'));
		const lineHeightInput = lineHeightField.createEl('input', { type: 'number', step: '0.1', value: String(cfg.lineHeight || 1.8) });
		lineHeightInput.min = '1.1'; lineHeightInput.max = '2.8';

		const dirField = mkField(t('expDirLabel'));
		const dirSelect = dirField.createEl('select');
		[['auto', t('expDirAuto')], ['rtl', t('expDirRtl')], ['ltr', t('expDirLtr')]].forEach(([val, lbl]) => {
			const o = dirSelect.createEl('option', { value: val, text: lbl }); if (cfg.textDir === val) o.selected = true;
		});

		const alignField = mkField(t('expAlignLabel'));
		const alignSelect = alignField.createEl('select');
		[['start', t('expAlignStart')], ['justify', t('expAlignJustify')], ['center', t('expAlignCenter')]].forEach(([val, lbl]) => {
			const o = alignSelect.createEl('option', { value: val, text: lbl }); if (cfg.textAlign === val) o.selected = true;
		});

		let scopeSelect = null;
		if (hasSelection) {
			const scopeField = mkField(t('expScopeLabel'), true);
			scopeSelect = scopeField.createEl('select');
			[['note', t('expScopeNote')], ['selection', t('expScopeSel')]].forEach(([val, lbl]) => {
				const o = scopeSelect.createEl('option', { value: val, text: lbl }); if (cfg.scope === val) o.selected = true;
			});
		}

		const imgScaleField = mkField(t('expImgScaleLabel'));
		const imgScaleSelect = imgScaleField.createEl('select');
		[['1', '1x (Standard)'], ['1.5', '1.5x'], ['2', '2x (HD)'], ['3', '3x (Ultra)']].forEach(([val, lbl]) => {
			const o = imgScaleSelect.createEl('option', { value: val, text: lbl }); if (String(cfg.imageScale) === val) o.selected = true;
		});

		const imgQualField = mkField(t('expImgQualityLabel'));
		const imgQualSelect = imgQualField.createEl('select');
		[['0.75', '75%'], ['0.85', '85%'], ['0.92', '92% (Recommended)'], ['1', '100%']].forEach(([val, lbl]) => {
			const o = imgQualSelect.createEl('option', { value: val, text: lbl }); if (String(cfg.imageQuality) === val) o.selected = true;
		});

		const togglesRow = controlsPane.createDiv({ cls: 'ai-pagination-toggles' });
		const mkToggle = (checked, labelTxt, onChange) => {
			const lbl = togglesRow.createEl('label', { cls: 'ai-role-chip' });
			const chk = lbl.createEl('input', { type: 'checkbox' }); chk.checked = checked;
			chk.addEventListener('change', () => onChange(chk.checked));
			lbl.createSpan({ text: labelTxt });
		};


		mkToggle(!!cfg.includeYaml, t('expToggleYaml'), v => { cfg.includeYaml = v; refreshPreview(); });
		mkToggle(cfg.pageBreakOnHr !== false, t('expTogglePageBreak'), v => { cfg.pageBreakOnHr = v; refreshPreview(); });
		mkToggle(!!cfg.wordStandardPagination, t('expToggleWordPagination'), v => { cfg.wordStandardPagination = v; refreshPreview(); });
		mkToggle(!!cfg.footnotesPerPage, t('expToggleFootnotesPerPage'), v => { cfg.footnotesPerPage = v; refreshPreview(); });
		mkToggle(cfg.showHeader !== false, t('expToggleHeader'), v => { cfg.showHeader = v; refreshPreview(); });
		mkToggle(cfg.showFooter !== false, t('expToggleFooter'), v => { cfg.showFooter = v; refreshPreview(); });
		mkToggle(!!cfg.showBorder, t('expToggleBorder'), v => { cfg.showBorder = v; refreshPreview(); });

		const previewHeader = previewPane.createDiv({ cls: 'ai-export-preview-head' });
		previewHeader.createEl('strong', { text: t('expPreviewTitle') });
		const previewMetaSpan = previewHeader.createSpan({ cls: 'ai-export-preview-meta' });
		previewPane.createDiv({ cls: 'ai-export-preview-sub', text: t('expPreviewNote') });
		const previewStage = previewPane.createDiv({ cls: 'ai-export-preview-stage' });
		const previewPaper = previewStage.createDiv({ cls: 'ai-export-preview-paper' });

		const getActiveRawText = () => {
			const src = (hasSelection && cfg.scope === 'selection') ? selText : rawFullText;
			return cfg.includeYaml ? src : stripYamlFrontmatter(src);
		};

		const resolveExportPagesAndText = () => {
			const fullRaw = getActiveRawText();
			const fnExtracted = cfg.footnotesPerPage ? extractMarkdownFootnotes(fullRaw) : null;
			const baseText = fnExtracted ? fnExtracted.bodyText : fullRaw;
			const allPages = splitMarkdownIntoExportPages(baseText, cfg, lang);
			const totalPages = allPages.length;
			let selectedNums = Array.from({ length: totalPages }, (_, i) => i + 1);
			let rangeValid = true;
			if (cfg.pageRangeMode === 'custom') {
				const parsed = parsePageSelectionSpec(cfg.pageRangeSpec, totalPages);
				selectedNums = parsed.pages;
				rangeValid = parsed.valid;
			}
			const selectedPages = selectedNums.map(n => allPages[n - 1]).filter(Boolean);
			const joinedSep = (cfg.wordStandardPagination || cfg.pageBreakOnHr !== false) ? '\n\n---\n\n' : '\n\n';
			let finalRawForDocx = selectedPages.join(joinedSep);
			if (fnExtracted && fnExtracted.orderedFootnotes.length) {
				const usedFns = [];
				const seen = new Set();
				for (const pg of selectedPages) {
					const re = /\[\^([^\]]+)\]/g;
					let mm;
					while ((mm = re.exec(pg)) !== null) {
						const fid = mm[1].trim();
						if (fnExtracted.defs.has(fid) && !seen.has(fid)) {
							seen.add(fid);
							usedFns.push(`[^${fid}]: ${fnExtracted.defs.get(fid)}`);
						}
					}
				}
				if (usedFns.length) finalRawForDocx += '\n\n' + usedFns.join('\n');
			}
			return { fullRaw, allPages, totalPages, selectedNums, selectedPages, rangeValid, fnExtracted, finalRawForDocx };
		};

		const renderMdInto = async (mdStr, targetEl) => {
			try {
				if (typeof MarkdownRenderer !== 'undefined' && typeof MarkdownRenderer.render === 'function') {
					await MarkdownRenderer.render(this.app, mdStr, targetEl, noteFile ? noteFile.path : '', this.plugin);
				} else if (typeof MarkdownRenderer !== 'undefined' && typeof MarkdownRenderer.renderMarkdown === 'function') {
					await MarkdownRenderer.renderMarkdown(mdStr, targetEl, noteFile ? noteFile.path : '', this.plugin);
				} else {
					targetEl.createEl('pre', { text: mdStr });
				}
			} catch (e) {
				targetEl.createEl('pre', { text: mdStr });
			}
		};

		let latestRenderedHtml = '';
		let latestEffectiveText = '';
		const refreshPreview = async () => {
			const isPrintMode = this.mode === 'print';
			titleEl.setText(isPrintMode ? t('printModalTitle') : t('exportModalTitle'));
			btnModeExport.classList.toggle('mod-cta', !isPrintMode);
			btnModePrint.classList.toggle('mod-cta', isPrintMode);
			formatField.style.display = isPrintMode ? 'none' : 'flex';
			customWField.style.display = cfg.pageSize === 'custom' ? 'flex' : 'none';
			customHField.style.display = cfg.pageSize === 'custom' ? 'flex' : 'none';
			customMarginsRow.style.display = cfg.marginPreset === 'custom' ? 'grid' : 'none';
			pageRangeSpecField.style.display = cfg.pageRangeMode === 'custom' ? 'flex' : 'none';
			const isImg = !isPrintMode && (cfg.format === 'jpg' || cfg.format === 'png');
			imgScaleField.style.display = isImg ? 'flex' : 'none';
			imgQualField.style.display = (!isPrintMode && cfg.format === 'jpg') ? 'flex' : 'none';
			actionBtn.setText(isPrintMode ? t('expBtnPrintNow') : t('expBtnDownload'));

			const pageMm = getEffectivePageMm(cfg);
			const m = getEffectiveMarginsMm(cfg);
			const colors = resolveExportThemeColors(cfg.bgMode);
			const resolved = resolveExportPagesAndText();
			latestEffectiveText = resolved.finalRawForDocx || resolved.fullRaw;

			pageRangeBadge.classList.toggle('is-error', cfg.pageRangeMode === 'custom' && !resolved.rangeValid);
			pageRangeBadge.setText((cfg.pageRangeMode === 'custom' && !resolved.rangeValid)
				? t('expPageRangeInvalid')
				: t('expPageRangeStatus', { sel: resolved.selectedNums.length, total: resolved.totalPages }));

			const dir = detectExportTextDir(latestEffectiveText, cfg.textDir);
			const fontCss = resolveExportFontCss(cfg.fontFamily);
			const align = cfg.textAlign === 'justify' ? 'justify' : (cfg.textAlign === 'center' ? 'center' : (dir === 'rtl' ? 'right' : 'left'));

			previewMetaSpan.setText(`${Math.round(pageMm.w)}×${Math.round(pageMm.h)} mm · ${m.t}/${m.r}/${m.b}/${m.l} mm · ${resolved.selectedNums.length}/${resolved.totalPages}p`);
			previewPaper.empty();
			previewPaper.style.background = colors.bg;
			previewPaper.style.color = colors.text;
			previewPaper.style.aspectRatio = `${pageMm.w} / ${pageMm.h}`;
			previewPaper.style.padding = `${(m.t / pageMm.h * 100).toFixed(2)}% ${(m.r / pageMm.w * 100).toFixed(2)}% ${(m.b / pageMm.h * 100).toFixed(2)}% ${(m.l / pageMm.w * 100).toFixed(2)}%`;
			previewPaper.style.fontFamily = fontCss;
			previewPaper.style.fontSize = Math.max(8, Math.round((parseInt(cfg.fontSizePx, 10) || 14) * 0.72)) + 'px';
			previewPaper.style.lineHeight = String(parseFloat(cfg.lineHeight) || 1.8);
			previewPaper.style.direction = dir;
			previewPaper.style.textAlign = align;
			previewPaper.style.border = cfg.showBorder ? `1px solid ${colors.border}` : `1px solid rgba(128,128,128,0.22)`;

			if (cfg.showHeader && noteTitle) {
				const hdr = previewPaper.createDiv({ cls: 'ai-export-paper-hdr', text: noteTitle });
				hdr.style.color = colors.muted;
				hdr.style.borderBottomColor = colors.border;
			}
			const bodyHost = previewPaper.createDiv({ cls: 'ai-export-paper-body' });

			if (cfg.footnotesPerPage && resolved.fnExtracted) {
				const fnExt = resolved.fnExtracted;
				const htmlBlocks = [];
				for (let pi = 0; pi < resolved.selectedPages.length; pi++) {
					const pgMd = resolved.selectedPages[pi];
					const pageFns = [];
					const seenOnPage = new Set();
					const pgRenderedMd = pgMd.replace(/\[\^([^\]]+)\]/g, (full, rawId) => {
						const fid = rawId.trim();
						const num = fnExt.idToNum.get(fid);
						if (!num) return full;
						if (!seenOnPage.has(fid)) {
							seenOnPage.add(fid);
							pageFns.push({ num, text: fnExt.defs.get(fid) || '' });
						}
						return `<sup>[${num}]</sup>`;
					});
					const pgDiv = bodyHost.createDiv({ cls: 'ai-exp-page-block' });
					const pgContent = pgDiv.createDiv();
					await renderMdInto(pgRenderedMd, pgContent);
					if (pageFns.length) {
						const fnBox = pgDiv.createDiv({ cls: 'ai-exp-page-footnotes' });
						pageFns.sort((a, b) => a.num - b.num).forEach(fn => {
							fnBox.createEl('p', { text: `[${fn.num}] ${fn.text}` });
						});
					}
					htmlBlocks.push(pgDiv.outerHTML);
				}
				latestRenderedHtml = htmlBlocks.join('');
			} else {
				const mdToRender = (cfg.pageRangeMode === 'custom' || cfg.wordStandardPagination)
					? resolved.selectedPages.join((cfg.wordStandardPagination || cfg.pageBreakOnHr !== false) ? '\n\n---\n\n' : '\n\n')
					: resolved.fullRaw;
				await renderMdInto(mdToRender, bodyHost);
				latestRenderedHtml = bodyHost.innerHTML;
			}

			if (cfg.showFooter) {
				const ftr = previewPaper.createDiv({ cls: 'ai-export-paper-ftr', text: this.plugin.getFormattedDateLine() || new Date().toLocaleDateString() });
				ftr.style.color = colors.muted;
				ftr.style.borderTopColor = colors.border;
			}
		};

		btnModeExport.addEventListener('click', () => { this.mode = 'export'; refreshPreview(); });
		btnModePrint.addEventListener('click', () => { this.mode = 'print'; refreshPreview(); });
		formatSelect.addEventListener('change', () => { cfg.format = formatSelect.value; refreshPreview(); });
		bgSelect.addEventListener('change', () => { cfg.bgMode = bgSelect.value; refreshPreview(); });
		sizeSelect.addEventListener('change', () => { cfg.pageSize = sizeSelect.value; refreshPreview(); });
		orientSelect.addEventListener('change', () => { cfg.orientation = orientSelect.value; refreshPreview(); });
		customWInput.addEventListener('input', () => { cfg.customWidthMm = parseFloat(customWInput.value) || 210; refreshPreview(); });
		customHInput.addEventListener('input', () => { cfg.customHeightMm = parseFloat(customHInput.value) || 297; refreshPreview(); });
		marginSelect.addEventListener('change', () => { cfg.marginPreset = marginSelect.value; refreshPreview(); });
		fontSelect.addEventListener('change', () => { cfg.fontFamily = fontSelect.value; refreshPreview(); });
		fontSizeInput.addEventListener('input', () => { cfg.fontSizePx = parseInt(fontSizeInput.value, 10) || 14; refreshPreview(); });
		lineHeightInput.addEventListener('input', () => { cfg.lineHeight = parseFloat(lineHeightInput.value) || 1.8; refreshPreview(); });
		dirSelect.addEventListener('change', () => { cfg.textDir = dirSelect.value; refreshPreview(); });
		alignSelect.addEventListener('change', () => { cfg.textAlign = alignSelect.value; refreshPreview(); });
		if (scopeSelect) scopeSelect.addEventListener('change', () => { cfg.scope = scopeSelect.value; refreshPreview(); });
		pageRangeSelect.addEventListener('change', () => { cfg.pageRangeMode = pageRangeSelect.value; refreshPreview(); });
		pageRangeSpecInput.addEventListener('input', () => { cfg.pageRangeSpec = pageRangeSpecInput.value; refreshPreview(); });
		imgScaleSelect.addEventListener('change', () => { cfg.imageScale = parseFloat(imgScaleSelect.value) || 2; });
		imgQualSelect.addEventListener('change', () => { cfg.imageQuality = parseFloat(imgQualSelect.value) || 0.92; });

		const footerBtns = root.createDiv({ cls: 'ai-btn-grid ai-export-footer-btns' });
		const actionBtn = footerBtns.createEl('button', { cls: 'mod-cta', text: this.mode === 'print' ? t('expBtnPrintNow') : t('expBtnDownload') });
		footerBtns.createEl('button', { text: t('btnClose') }).addEventListener('click', () => this.close());

		actionBtn.addEventListener('click', async () => {
			await saveExportPrefs();
			const activeText = latestEffectiveText || getActiveRawText();
			const colors = resolveExportThemeColors(cfg.bgMode);
			const dateStr = this.plugin.getFormattedDateLine() || new Date().toLocaleDateString();
			const safeBase = (noteTitle || 'note').replace(/[\\/:*?"<>|]/g, '_').trim() || 'note';
			const htmlDoc = buildExportHtmlDocument(latestRenderedHtml, cfg, noteTitle, dateStr, colors, activeText);

			if (this.mode === 'print') {
				await printHtmlViaIframe(htmlDoc);
				new Notice(t('expNoticePrintFallback'));
				return;
			}
			const fmt = cfg.format || 'pdf';
			if (fmt === 'html') {
				downloadBlobFile(new Blob([htmlDoc], { type: 'text/html;charset=utf-8' }), safeBase + '.html');
				new Notice(t('expNoticeDone', { fmt: 'HTML' }));
			} else if (fmt === 'md') {
				downloadBlobFile(new Blob([activeText], { type: 'text/markdown;charset=utf-8' }), safeBase + '.md');
				new Notice(t('expNoticeDone', { fmt: 'Markdown' }));
			} else if (fmt === 'txt') {
				const plain = activeText.replace(/^#{1,6}\s+/gm, '').replace(/[*_`~>]/g, '');
				downloadBlobFile(new Blob([plain], { type: 'text/plain;charset=utf-8' }), safeBase + '.txt');
				new Notice(t('expNoticeDone', { fmt: 'TXT' }));
			} else if (fmt === 'docx') {
				const bytes = buildDocxBytes(activeText, cfg, noteTitle, dateStr, colors);
				downloadBlobFile(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), safeBase + '.docx');
				new Notice(t('expNoticeDone', { fmt: 'Word (.docx)' }));
			} else if (fmt === 'jpg' || fmt === 'png') {
				await exportNoteAsRasterImage(latestRenderedHtml, cfg, safeBase, colors, noteTitle, dateStr, activeText, fmt);
				new Notice(t('expNoticeDone', { fmt: fmt.toUpperCase() }));
			} else {
				const res = await exportHtmlAsPdf(htmlDoc, cfg, safeBase);
				new Notice(res === 'downloaded' ? t('expNoticeDone', { fmt: 'PDF' }) : t('expNoticePrintFallback'));
			}
		});

		await refreshPreview();
	}

	onClose() { this.contentEl.empty(); }
}


/* ================= رابط صفحه‌بندی تمیز و استاندارد ================= */
function renderPaginationUI(container, plugin, opts) {
	const lang = plugin.getLang(), t = (k, v) => plugin.t(k, v);
	const getEditor = () => (typeof opts.getEditor === 'function' ? opts.getEditor() : opts.editor);
	const getSourceText = () => { const ed = getEditor(); return !ed ? '' : ((opts.isSelection && opts.selectedText) ? opts.selectedText : ed.getValue()); };

	const cfg = {
		pageSize: plugin.settings.paginationPageSize || 'A4',
		density: plugin.settings.paginationDensity || 'standard',
		customChars: plugin.settings.paginationCustomChars || 1500,
		addNumbers: plugin.settings.paginationAddNumbers !== false,
		numberPosition: plugin.settings.paginationNumberPosition || 'bottom',
		numberFormat: plugin.settings.paginationNumberFormat || getDefaultMeta(lang).paginationNumberFormat,
		addDivider: plugin.settings.paginationAddDivider !== false,
		dividerStyle: ['hr', 'stars', 'blank'].includes(plugin.settings.paginationDividerStyle) ? plugin.settings.paginationDividerStyle : 'hr',
		localizedDigits: plugin.settings.paginationLocalizedDigits !== false
	};

	const savePagPrefs = async () => {
		plugin.settings.paginationPageSize = cfg.pageSize; plugin.settings.paginationDensity = cfg.density;
		plugin.settings.paginationCustomChars = cfg.customChars; plugin.settings.paginationAddNumbers = cfg.addNumbers;
		plugin.settings.paginationNumberPosition = cfg.numberPosition; plugin.settings.paginationNumberFormat = cfg.numberFormat;
		plugin.settings.paginationAddDivider = cfg.addDivider; plugin.settings.paginationDividerStyle = cfg.dividerStyle;
		plugin.settings.paginationLocalizedDigits = cfg.localizedDigits;
		await plugin.saveData(plugin.settings);
	};

	const summaryCard = container.createDiv({ cls: 'ai-pagination-summary-card' });
	const bigStatEl = summaryCard.createDiv({ cls: 'ai-pagination-big-stat' });
	const subStatEl = summaryCard.createDiv({ cls: 'ai-pagination-sub-stat' });

	const grid = container.createDiv({ cls: 'ai-pagination-grid' });
	const sizeField = grid.createDiv({ cls: 'ai-pagination-field' });
	sizeField.createEl('label', { text: t('pagSizeLabel') });
	const sizeSelect = sizeField.createEl('select');
	Object.keys(STANDARD_PAGE_SIZES).forEach(k => { const o = sizeSelect.createEl('option', { value: k, text: STANDARD_PAGE_SIZES[k].label[lang] || STANDARD_PAGE_SIZES[k].label.fa }); if (cfg.pageSize === k) o.selected = true; });

	const densityField = grid.createDiv({ cls: 'ai-pagination-field' });
	densityField.createEl('label', { text: t('pagDensityLabel') });
	const densitySelect = densityField.createEl('select');
	[['standard', t('pagDensityStandard')], ['compact', t('pagDensityCompact')], ['spacious', t('pagDensitySpacious')]].forEach(([val, lbl]) => { const o = densitySelect.createEl('option', { value: val, text: lbl }); if (cfg.density === val) o.selected = true; });

	const customField = grid.createDiv({ cls: 'ai-pagination-field full-width' });
	customField.createEl('label', { text: t('pagCustomCharsLabel') });
	const customInput = customField.createEl('input', { type: 'number', value: String(cfg.customChars) });
	customInput.min = '200'; customInput.max = '20000';

	const posField = grid.createDiv({ cls: 'ai-pagination-field' });
	posField.createEl('label', { text: t('pagNumPosLabel') });
	const posSelect = posField.createEl('select');
	[['bottom', t('pagPosBottom')], ['top', t('pagPosTop')], ['both', t('pagPosBoth')]].forEach(([val, lbl]) => { const o = posSelect.createEl('option', { value: val, text: lbl }); if (cfg.numberPosition === val) o.selected = true; });

	const divField = grid.createDiv({ cls: 'ai-pagination-field' });
	divField.createEl('label', { text: t('pagDividerStyleLabel') });
	const divSelect = divField.createEl('select');
	[['hr', t('pagDivHr')], ['stars', t('pagDivStars')], ['blank', t('pagDivBlank')]].forEach(([val, lbl]) => { const o = divSelect.createEl('option', { value: val, text: lbl }); if (cfg.dividerStyle === val) o.selected = true; });

	const fmtField = grid.createDiv({ cls: 'ai-pagination-field full-width' });
	fmtField.createEl('label', { text: t('pagNumFormatLabel') });
	const fmtInput = fmtField.createEl('input', { type: 'text', value: cfg.numberFormat });

	const togglesRow = container.createDiv({ cls: 'ai-pagination-toggles' });
	const mkToggle = (checked, labelTxt, onChange) => {
		const lbl = togglesRow.createEl('label', { cls: 'ai-role-chip' });
		const chk = lbl.createEl('input', { type: 'checkbox' }); chk.checked = checked;
		chk.addEventListener('change', () => onChange(chk.checked));
		lbl.createSpan({ text: labelTxt });
	};
	mkToggle(cfg.addNumbers, t('pagToggleNumbers'), v => { cfg.addNumbers = v; updatePreview(); });
	mkToggle(cfg.addDivider, t('pagToggleDivider'), v => { cfg.addDivider = v; updatePreview(); });
	if (lang !== 'en') mkToggle(cfg.localizedDigits, t('pagToggleLocDigits'), v => { cfg.localizedDigits = v; updatePreview(); });

	const previewBox = container.createDiv({ cls: 'ai-pagination-preview-box' });
	let latestResult = null;
	const updatePreview = () => {
		customField.style.display = cfg.pageSize === 'custom' ? 'flex' : 'none';
		const raw = getSourceText();
		latestResult = paginateMarkdownText(raw, cfg, lang);
		bigStatEl.setText(t('pagSummaryStat', { pages: toLocalizedDigits(latestResult.pageCount, lang, cfg.localizedDigits), size: cfg.pageSize === 'custom' ? (cfg.customChars + 'c') : cfg.pageSize }));
		subStatEl.setText(t('pagSummarySub', { chars: toLocalizedDigits(latestResult.charsPerPage, lang, cfg.localizedDigits), len: toLocalizedDigits(stripExistingPagination(raw, cfg.numberFormat).length, lang, cfg.localizedDigits) }));
		previewBox.setText(latestResult.text.slice(0, 1600) + (latestResult.text.length > 1600 ? '\n...\n' : ''));
	};

	sizeSelect.addEventListener('change', () => { cfg.pageSize = sizeSelect.value; updatePreview(); });
	densitySelect.addEventListener('change', () => { cfg.density = densitySelect.value; updatePreview(); });
	customInput.addEventListener('input', () => { cfg.customChars = parseInt(customInput.value, 10) || 1500; updatePreview(); });
	posSelect.addEventListener('change', () => { cfg.numberPosition = posSelect.value; updatePreview(); });
	divSelect.addEventListener('change', () => { cfg.dividerStyle = divSelect.value; updatePreview(); });
	fmtInput.addEventListener('input', () => { cfg.numberFormat = fmtInput.value; updatePreview(); });
	updatePreview();

	const btnGrid = container.createDiv({ cls: 'ai-btn-grid' });
	btnGrid.createEl('button', { cls: 'mod-cta', text: t('pagApplyBtn') }).addEventListener('click', async () => {
		const ed = getEditor(); if (!ed || !latestResult) return;
		await savePagPrefs();
		if (opts.isSelection && opts.selectionFrom && opts.selectionTo) ed.replaceRange(latestResult.text, opts.selectionFrom, opts.selectionTo);
		else ed.setValue(latestResult.text);
		new Notice(t('pagAppliedNotice', { pages: toLocalizedDigits(latestResult.pageCount, lang, cfg.localizedDigits), size: cfg.pageSize }));
		if (opts.onClose) opts.onClose();
	});
	btnGrid.createEl('button', { cls: 'ai-btn-danger', text: t('pagStripBtn') }).addEventListener('click', () => {
		const ed = getEditor(); if (!ed) return;
		ed.setValue(stripExistingPagination(ed.getValue(), cfg.numberFormat) + '\n');
		new Notice(t('pagStrippedNotice'));
		updatePreview();
	});
	btnGrid.createEl('button', { text: t('btnCopyClipboard') }).addEventListener('click', async () => { if (latestResult) { await navigator.clipboard.writeText(latestResult.text); new Notice(t('noticeCopied')); } });
	btnGrid.createEl('button', { cls: 'ai-pag-export-btn', text: t('pagExportBtn') }).addEventListener('click', async () => {
		await savePagPrefs();
		const av = plugin.getTargetMarkdownView();
		new ExportPrintModal(plugin.app, plugin, { mode: 'export', text: latestResult ? latestResult.text : getSourceText(), activeView: opts.activeView || av, file: av && av.file }).open();
	});
	btnGrid.createEl('button', { cls: 'ai-pag-print-btn', text: t('pagPrintBtn') }).addEventListener('click', async () => {
		await savePagPrefs();
		const av = plugin.getTargetMarkdownView();
		new ExportPrintModal(plugin.app, plugin, { mode: 'print', text: latestResult ? latestResult.text : getSourceText(), activeView: opts.activeView || av, file: av && av.file }).open();
	});
	if (opts.showPinLeftBtn) {
		attachTooltip(btnGrid.createEl('button', { cls: 'ai-left-pane-transfer-btn', text: t('btnTransferLeft') }), 'action_transfer_left').addEventListener('click', async () => {
			await savePagPrefs(); if (opts.onClose) opts.onClose();
			await plugin.showInLeftPane({ kind: 'paginate', title: t('pagModalTitle'), isSelection: opts.isSelection, selectedText: opts.selectedText, selectionFrom: opts.selectionFrom, selectionTo: opts.selectionTo, editor: getEditor() });
		});
	}
}

const DEFAULT_SETTINGS = {
	uiLanguage: 'fa', chatResponseLanguageMode: 'plugin', favoritePromptIds: [], uiLayout: 'sectionless', uiAppearanceMode: 'theme', preset: 'gemini', apiFormat: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
	apiKey: '', modelName: 'gemini-3.0-flash', connectionProfiles: [], modelSpeedStats: {},
	cachedTopModels: {}, dailyUsage: {}, studyHistory: [], studyFontScale: 100, chatFontScale: 100, paneScale: 100, modalScale: 100, modalFontScale: 100, defaultSaveFolder: '', defaultSaveName: '', uiFontFamily: 'default', uiFontScale: 100, customFonts: '', enableSelectionFab: true, enableSelectionSearchFab: false, selectionToolbarStyle: 'classic', selectionToolbarOpacity: 68,
	leftPaneVisibility: {
		brandHeader: true, zenToggleBtn: true, fontMenuBtn: true, tooltipToggleBtn: true, helpTourBtn: true,
		langSelect: true, themeSelect: true, modelSelect: true, usagePill: true,
		activeNoteRibbon: true, scopeBar: true, chatPromptDropdowns: true,
		chatZoomBar: true, studyZoomBar: true, studyContextBanner: true
	},
	leftPaneTopIconsOrder: ['helpTourBtn', 'tooltipToggleBtn', 'fontMenuBtn', 'zenToggleBtn'],
	leftPaneUnifiedOrder: ['langSelect', 'themeSelect', 'modelSelect', 'usagePill'],
	leftPaneSectionsOrder: ['unifiedBar', 'scopeBar', 'tabsArea', 'brandHeader'],
	leftPaneToolCatOrder: ['translation', 'analysis', 'writing', 'metadata', 'search', 'custom'],
	leftPaneToolOrder: {},
	leftPaneHiddenTools: [],
	temperature: '0.5', hashtagCount: '20',
	summaryHeading: LOCALIZED_META_DEFAULTS.fa.summaryHeading, autoAddDateWithSummary: true,
	dateFormatTemplate: LOCALIZED_META_DEFAULTS.fa.dateFormatTemplate, timeFormatTemplate: 'HH:mm', dateTypes: { shamsi: true, miladi: true, hijri: false, time: true }, hijriOffsetDays: 0,
	exportSettings: {
		format: 'pdf', bgMode: 'white', pageSize: 'A4', customWidthMm: 210, customHeightMm: 297,
		orientation: 'portrait', marginPreset: 'normal', marginTopMm: 20, marginRightMm: 20, marginBottomMm: 20, marginLeftMm: 20,
		fontFamily: 'obsidian', fontSizePx: 14, lineHeight: 1.8, textDir: 'auto', textAlign: 'start',
		includeYaml: false, pageBreakOnHr: true, showHeader: true, showFooter: true, showBorder: false,
		imageScale: 2, imageQuality: 0.92, scope: 'note',
		pageRangeMode: 'all', pageRangeSpec: '1-10', wordStandardPagination: false, footnotesPerPage: false
	},
	translationCalloutType: 'quote',
	paginationPageSize: 'A4', paginationDensity: 'standard', paginationCustomChars: 1500,
	paginationAddNumbers: true, paginationNumberPosition: 'bottom', paginationNumberFormat: LOCALIZED_META_DEFAULTS.fa.paginationNumberFormat,
	paginationAddDivider: true, paginationDividerStyle: 'hr', paginationLocalizedDigits: true,
	titleHashtagPrompt: LOCALIZED_DEFAULT_PROMPTS.fa.titleHashtagPrompt, summaryPrompt: LOCALIZED_DEFAULT_PROMPTS.fa.summaryPrompt,
	organizePrompt: LOCALIZED_DEFAULT_PROMPTS.fa.organizePrompt, rewritePrompt: LOCALIZED_DEFAULT_PROMPTS.fa.rewritePrompt,
	formalTonePrompt: LOCALIZED_DEFAULT_PROMPTS.fa.formalTonePrompt, keypointsPrompt: LOCALIZED_DEFAULT_PROMPTS.fa.keypointsPrompt,
	explainPrompt: LOCALIZED_DEFAULT_PROMPTS.fa.explainPrompt, sourcePrompt: LOCALIZED_DEFAULT_PROMPTS.fa.sourcePrompt,
	translatePrompt: LOCALIZED_DEFAULT_PROMPTS.fa.translatePrompt, tashkeelPrompt: LOCALIZED_DEFAULT_PROMPTS.fa.tashkeelPrompt,
	chatSystemPrompt: LOCALIZED_DEFAULT_PROMPTS.fa.chatSystemPrompt, templateTransformPrompt: LOCALIZED_DEFAULT_PROMPTS.fa.templateTransformPrompt,
	templateSampleContent: '', templateSampleName: '', activeStylePresetId: 1, themePresetApplyMode: 'direct-css', floatingPanelRichColors: true, customStylePresets: [], presetOverrides: {}, enableTooltips: true, customActions: [],
	contextActions: {
		translatePersian: true, translateArabic: true, translateEnglish: true, summarize: true, explain: true, date: true,
		organize: true, rewrite: true, formal: true, keypoints: true, titles: true, paginateNote: true, sources: true,
		tashkeel: true, templateTransform: true, searchNote: true, searchVault: true, inlinePrompts: true, exportNote: true, printNote: true
	}
};

const CONTEXT_ACTION_KEYS = [
	'translatePersian', 'translateArabic', 'translateEnglish', 'summarize', 'explain', 'date',
	'organize', 'rewrite', 'formal', 'keypoints', 'titles', 'paginateNote', 'sources',
	'tashkeel', 'templateTransform', 'searchNote', 'searchVault', 'inlinePrompts', 'exportNote', 'printNote'
];

module.exports = class AITextAssistantPlugin extends Plugin {
	getLang() { const l = this.settings && this.settings.uiLanguage; return SUPPORTED_LANGUAGES[l] ? l : 'fa'; }
	t(key, vars = null) { return tLang(this.getLang(), key, vars); }

	/* ================= سیستم سراسری انتخاب محدوده (متن انتخاب‌شده در برابر کل نوت) ================= */
	getEffectiveScope(editor = null) {
		const ed = editor || (this.getTargetMarkdownView() ? this.getTargetMarkdownView().editor : null);
		const hasSel = !!(ed && ed.getSelection() && ed.getSelection().trim());
		if (this.scopeOverride === 'note') return 'note';
		if (this.scopeOverride === 'selection') return 'selection';
		return hasSel ? 'selection' : 'note';
	}

	setScopeOverride(mode) {
		this.scopeOverride = (mode === 'selection' || mode === 'note') ? mode : null;
		if (this.headingOverlay) this.headingOverlay.sync();
		this.refreshLeftPaneScopeBars();
	}

	resolveTargetText(editor, explicitScope = null) {
		if (!editor) return { text: '', isSelection: false, selectionFrom: null, selectionTo: null, mode: 'note', sourceKind: 'note', headingTitles: [], emptySelectionError: false };
		const selectedText = editor.getSelection() || '';
		const hasSelection = !!(selectedText && selectedText.trim());
		const mode = explicitScope || this.getEffectiveScope(editor);
		if (mode === 'selection') {
			const mdView = this.getTargetMarkdownView();
			const headingSel = (this.headingOverlay && mdView && mdView.editor === editor)
				? this.headingOverlay.getCombinedSelectedSections(mdView)
				: null;
			if (headingSel && headingSel.text) {
				this.lastResolvedScopeMeta = { sourceKind: 'headings', headingTitles: headingSel.titles, timestamp: Date.now() };
				return {
					text: headingSel.text,
					isSelection: true,
					selectionFrom: headingSel.selectionFrom,
					selectionTo: headingSel.selectionTo,
					mode: 'selection',
					sourceKind: 'headings',
					headingTitles: headingSel.titles,
					emptySelectionError: false
				};
			}
			if (hasSelection) {
				this.lastResolvedScopeMeta = { sourceKind: 'selection', headingTitles: [], timestamp: Date.now() };
				return {
					text: selectedText,
					isSelection: true,
					selectionFrom: editor.getCursor('from'),
					selectionTo: editor.getCursor('to'),
					mode: 'selection',
					sourceKind: 'selection',
					headingTitles: [],
					emptySelectionError: false
				};
			}
			return { text: '', isSelection: true, selectionFrom: null, selectionTo: null, mode: 'selection', sourceKind: 'selection', headingTitles: [], emptySelectionError: true };
		}
		return { text: editor.getValue(), isSelection: false, selectionFrom: null, selectionTo: null, mode: 'note', sourceKind: 'note', headingTitles: [], emptySelectionError: false };
	}

	refreshLeftPaneScopeBars() {
		this.app.workspace.getLeavesOfType(AI_LEFT_PANE_VIEW_TYPE).forEach(leaf => {
			if (leaf.view instanceof AILeftPaneView) leaf.view.updateScopeBar();
		});
	}

	/* ================= ذخیره سریع پاسخ هوش مصنوعی به صورت نوت مجزا (زیرمجموعه نوت فعال) ================= */
	deriveTitleFromAIContent(content, fallbackTitle = 'AI Note') {
		const raw = String(content || '').trim();
		const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
		let candidate = '';
		// ۱. اولویت با اولین هیدینگ مارک‌داون
		for (const line of lines.slice(0, 8)) {
			const hm = line.match(/^#{1,6}\s+(.+)$/);
			if (hm && hm[1].trim().length >= 3) { candidate = hm[1].trim(); break; }
		}
		// ۲. اگر هیدینگ نبود، اولین خط بولد یا اولین جمله معنادار
		if (!candidate) {
			for (const line of lines.slice(0, 8)) {
				const clean = line
					.replace(/^>\s*(\[![^\]]+\][+-]?\s*)?/, '')
					.replace(/^[-*•\d۰-۹٠-٩]+[\.)]?\s+/, '')
					.replace(/\*\*|__|`|~~/g, '')
					.trim();
				if (clean.length >= 4) { candidate = clean; break; }
			}
		}
		if (!candidate) candidate = String(fallbackTitle || 'AI Note');
		candidate = candidate
			.replace(/\*\*|__|`|~~|\[|\]/g, '')
			.replace(/[\\/:*?"<>|#^]/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
		// کوتاه‌سازی تمیز در مرز کلمه یا جمله (حداکثر ۶۵ کاراکتر)
		const stopMatch = candidate.match(/^(.{10,65}?)[\.!؟?؛:](?:\s|$)/);
		if (stopMatch) candidate = stopMatch[1].trim();
		else if (candidate.length > 65) {
			const cut = candidate.slice(0, 65);
			const sp = cut.lastIndexOf(' ');
			candidate = (sp > 20 ? cut.slice(0, sp) : cut).trim();
		}
		return candidate || 'AI Note';
	}

	sanitizeFileSegment(text, maxLen = 58) {
		let s = String(text || '')
			.replace(/\r?\n+/g, ' ')
			.replace(/\*\*|__|`|~~|\[|\]/g, '')
			.replace(/[\\/:*?"<>|#^]/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
		if (s.length > maxLen) {
			const cut = s.slice(0, maxLen);
			const sp = cut.lastIndexOf(' ');
			s = (sp > 18 ? cut.slice(0, sp) : cut).trim();
		}
		return s;
	}

	async ensureVaultFolderTree(folderPath) {
		const clean = String(folderPath || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
		if (!clean) return '';
		const parts = clean.split('/').filter(Boolean);
		let acc = '';
		for (const p of parts) {
			acc = acc ? (acc + '/' + p) : p;
			if (!this.app.vault.getAbstractFileByPath(acc)) {
				try { await this.app.vault.createFolder(acc); } catch (_e) {}
			}
		}
		return clean;
	}

	resolveSaveContext(stateData) {
		const content = String((stateData && stateData.resultText) || '').trim();
		let parentFile = null;
		if (stateData && stateData.notePath) {
			const f = this.app.vault.getAbstractFileByPath(stateData.notePath);
			if (f && typeof f.basename === 'string') parentFile = f;
		}
		if (!parentFile) {
			const activeView = (stateData && stateData.activeView && stateData.activeView.file) ? stateData.activeView : this.getTargetMarkdownView();
			if (activeView && activeView.file) parentFile = activeView.file;
		}
		const sourceRawName = (parentFile && parentFile.basename) || (stateData && stateData.noteName) || 'Note';
		const safeSource = this.sanitizeFileSegment(sourceRawName, 50) || 'Note';
		const rawContext = (stateData && stateData.sourceQuestion && String(stateData.sourceQuestion).trim())
			? String(stateData.sourceQuestion).trim().split(/\r?\n/)[0]
			: ((stateData && stateData.title && String(stateData.title).trim()) ? String(stateData.title).trim() : this.deriveTitleFromAIContent(content, PLUGIN_BRAND_NAME));
		const safeContext = this.sanitizeFileSegment(rawContext, 58) || 'Output';
		return { content, parentFile, sourceRawName, safeSource, safeContext };
	}

	buildDefaultSaveFileName(stateData, mode = 'sourceSubfolder') {
		const { safeSource, safeContext } = this.resolveSaveContext(stateData);
		let baseFileName = safeSource + ' - ' + safeContext;
		if (mode === 'defaultFolder') {
			const defPrefix = this.sanitizeFileSegment(this.settings.defaultSaveName || '', 45);
			if (defPrefix) {
				if (defPrefix.includes('{{source}}') || defPrefix.includes('{{topic}}')) {
					baseFileName = this.sanitizeFileSegment(
						defPrefix.split('{{source}}').join(safeSource).split('{{topic}}').join(safeContext),
						120
					);
				} else {
					baseFileName = defPrefix + ' - ' + safeSource + ' - ' + safeContext;
				}
			}
		}
		if (baseFileName.length > 130) baseFileName = baseFileName.slice(0, 130).trim();
		return baseFileName;
	}

	async saveOutputToDestination(stateData, mode = 'sourceSubfolder', customOpts = null) {
		const { content, parentFile, sourceRawName, safeSource } = this.resolveSaveContext(stateData);
		if (!content) { new Notice(this.t('noticeSaveNoteEmpty')); return null; }

		let baseFileName = this.buildDefaultSaveFileName(stateData, mode);
		if (customOpts && customOpts.customFileName && String(customOpts.customFileName).trim()) {
			const cleaned = String(customOpts.customFileName).trim().replace(/\.md$/i, '');
			const safeCustom = this.sanitizeFileSegment(cleaned, 130);
			if (safeCustom) baseFileName = safeCustom;
		}

		const yamlLines = ['---', 'created: ' + getTodayDateKey()];
		if (sourceRawName) yamlLines.push('parent: "[[' + sourceRawName.replace(/"/g, "'") + ']]"');
		if (stateData && stateData.title) yamlLines.push('source_tool: "' + String(stateData.title).replace(/"/g, "'") + '"');
		if (stateData && stateData.sourceQuestion) yamlLines.push('question: "' + String(stateData.sourceQuestion).replace(/\s+/g, ' ').replace(/"/g, "'").slice(0, 160) + '"');
		yamlLines.push('---', '');

		const hasTopH1 = /^#\s+/.test(content);
		const fileBody = yamlLines.join('\n') + (hasTopH1 ? content : ('# ' + baseFileName + '\n\n' + content)) + '\n';

		// تعیین پوشه مقصد داخل ولت
		let targetDir = '';
		const parentDir = (parentFile && parentFile.parent && parentFile.parent.path && parentFile.parent.path !== '/') ? parentFile.parent.path : '';
		if (mode === 'customFolder') {
			const rawFolder = customOpts && typeof customOpts.customFolder === 'string' ? customOpts.customFolder : '';
			targetDir = await this.ensureVaultFolderTree(rawFolder);
		} else if (mode === 'defaultFolder') {
			targetDir = await this.ensureVaultFolderTree(this.settings.defaultSaveFolder || '');
		} else if (mode === 'sourceDir') {
			targetDir = parentDir;
		} else {
			// sourceSubfolder: ذیل پوشه منبع داخل یک پوشه به اسم همان منبع
			const subPath = parentDir ? (parentDir + '/' + safeSource) : safeSource;
			targetDir = await this.ensureVaultFolderTree(subPath);
		}

		let filePath = (targetDir ? (targetDir + '/') : '') + baseFileName + '.md';
		let counter = 2;
		while (this.app.vault.getAbstractFileByPath(filePath)) {
			filePath = (targetDir ? (targetDir + '/') : '') + baseFileName + ' (' + counter + ').md';
			counter++;
		}

		const newFile = await this.app.vault.create(filePath, fileBody);
		new Notice(this.t('noticeSavedSeparateNote', { path: newFile.path }), 6000);
		try {
			const leaf = this.app.workspace.getLeaf('tab');
			await leaf.openFile(newFile);
		} catch (_e) {}
		return newFile;
	}

	async saveStudyOutputAsSeparateNote(stateData) {
		return this.saveOutputToDestination(stateData, 'sourceSubfolder');
	}

	/* ================= تاریخچه ۱۰ مورد آخر تب مطالعه ================= */
	addToStudyHistory(stateData) {
		if (!stateData) return;
		const id = stateData.id || (String(Date.now()) + '_' + Math.random().toString(36).slice(2, 7));
		stateData.id = id;
		const mdView = stateData.activeView || this.getTargetMarkdownView();
		const noteName = stateData.noteName || ((mdView && mdView.file) ? mdView.file.basename : '');
		const notePath = stateData.notePath || ((mdView && mdView.file) ? mdView.file.path : '');
		const rawSource = String(stateData.sourceQuestion || stateData.sourceText || stateData.selectedText || '').replace(/\s+/g, ' ').trim();
		const recentMeta = (this.lastResolvedScopeMeta && (Date.now() - this.lastResolvedScopeMeta.timestamp) < 120000) ? this.lastResolvedScopeMeta : null;
		const effHeadings = (Array.isArray(stateData.headingTitles) && stateData.headingTitles.length) ? stateData.headingTitles : (stateData.isSelection && recentMeta && recentMeta.sourceKind === 'headings' ? recentMeta.headingTitles : []);
		let sourceKind = stateData.sourceKind || (stateData.sourceQuestion ? 'chat' : (effHeadings.length ? 'headings' : (stateData.isSelection ? 'selection' : 'note')));
		let sourceLabel = stateData.sourceLabel || '';
		if (!sourceLabel && effHeadings.length) {
			sourceKind = 'headings';
			sourceLabel = effHeadings.join('، ');
		}
		if (!sourceLabel) {
			if (rawSource) sourceLabel = rawSource.slice(0, 90) + (rawSource.length > 90 ? '…' : '');
			else if (mdView && mdView.editor) {
				const noteSnippet = mdView.editor.getValue().replace(/^---[\s\S]*?---\s*/, '').replace(/\s+/g, ' ').trim();
				sourceLabel = noteSnippet.slice(0, 80) + (noteSnippet.length > 80 ? '…' : '');
			}
		}
		stateData.noteName = noteName;
		stateData.notePath = notePath;
		stateData.sourceKind = sourceKind;
		stateData.sourceLabel = sourceLabel;
		const entry = {
			id,
			kind: stateData.kind || 'text',
			title: stateData.title || PLUGIN_BRAND_NAME,
			resultText: typeof stateData.resultText === 'string' ? stateData.resultText : '',
			titles: Array.isArray(stateData.titles) ? stateData.titles.slice() : null,
			hashtags: typeof stateData.hashtags === 'string' ? stateData.hashtags : '',
			actionType: stateData.actionType || 'text',
			isSelection: !!stateData.isSelection,
			sourceText: typeof stateData.sourceText === 'string' ? stateData.sourceText : '',
			sourceKind,
			sourceLabel,
			sourceQuestion: typeof stateData.sourceQuestion === 'string' ? stateData.sourceQuestion : '',
			targetLanguage: typeof stateData.targetLanguage === 'string' ? stateData.targetLanguage : '',
			selectedText: typeof stateData.selectedText === 'string' ? stateData.selectedText : '',
			scope: stateData.scope || 'note',
			query: typeof stateData.query === 'string' ? stateData.query : '',
			noteName,
			notePath,
			timestamp: stateData.timestamp || Date.now()
		};
		this.studyHistory = [entry, ...(this.studyHistory || []).filter(item => item.id !== id)].slice(0, MAX_STUDY_HISTORY);
		this.settings.studyHistory = this.studyHistory;
		this.saveData(this.settings).catch(() => {});
	}

	clearStudyHistory() {
		this.studyHistory = [];
		this.settings.studyHistory = [];
		this.saveData(this.settings).catch(() => {});
	}

	deleteStudyHistoryByIds(idsSet) {
		if (!idsSet || !idsSet.size) return;
		this.studyHistory = (this.studyHistory || []).filter(item => !idsSet.has(item.id));
		this.settings.studyHistory = this.studyHistory;
		this.saveData(this.settings).catch(() => {});
	}

	getApiCacheKey() {
		return (this.settings.apiFormat || 'openai') + '|' + (this.settings.baseUrl || '').trim().replace(/\/+$/, '');
	}

	getTop5ModelsForCurrentApi() {
		const cacheKey = this.getApiCacheKey();
		const cached = this.settings.cachedTopModels && Array.isArray(this.settings.cachedTopModels[cacheKey]) ? this.settings.cachedTopModels[cacheKey] : null;
		const presetFallback = (PROVIDER_PRESETS[this.settings.preset] && PROVIDER_PRESETS[this.settings.preset].top5) || PROVIDER_PRESETS.custom.top5;
		const baseList = (cached && cached.length > 0) ? cached.slice(0, 5) : presetFallback.slice(0, 5);
		const cur = (this.settings.modelName || '').trim();
		if (cur && !baseList.includes(cur)) return [cur, ...baseList].slice(0, 6);
		return baseList;
	}

	async refreshTop5ModelsForCurrentApi() {
		const models = await this.fetchAvailableModels();
		const ranked = models.map(m => analyzeModelForAssistant(m, this.getLang())).filter(Boolean)
			.sort((a, b) => b.balancedScore - a.balancedScore || b.tokenScore - a.tokenScore)
			.slice(0, 5).map(m => m.id);
		if (ranked.length > 0) {
			if (!this.settings.cachedTopModels || typeof this.settings.cachedTopModels !== 'object') this.settings.cachedTopModels = {};
			this.settings.cachedTopModels[this.getApiCacheKey()] = ranked;
			await this.saveSettings();
		}
		return ranked;
	}

	getTodayUsage() {
		const key = getTodayDateKey();
		const entry = (this.settings.dailyUsage && this.settings.dailyUsage[key]) || null;
		return entry || { requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0, bytes: 0, byModel: {} };
	}

	recordDailyUsage(modelName, promptText, responseText, exactUsage = null) {
		const key = getTodayDateKey();
		if (!this.settings.dailyUsage || typeof this.settings.dailyUsage !== 'object') this.settings.dailyUsage = {};
		const cur = this.settings.dailyUsage[key] || { requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0, bytes: 0, byModel: {} };
		const inChars = String(promptText || '').length;
		const outChars = String(responseText || '').length;
		const inTok = (exactUsage && exactUsage.inputTokens) ? exactUsage.inputTokens : Math.max(1, Math.round(inChars / 3.5));
		const outTok = (exactUsage && exactUsage.outputTokens) ? exactUsage.outputTokens : Math.max(1, Math.round(outChars / 3.5));
		const totTok = (exactUsage && exactUsage.totalTokens) ? exactUsage.totalTokens : (inTok + outTok);
		const byteLen = (typeof TextEncoder !== 'undefined')
			? (new TextEncoder().encode(String(promptText || '') + String(responseText || '')).length)
			: ((inChars + outChars) * 2);

		cur.requests += 1;
		cur.inputTokens += inTok;
		cur.outputTokens += outTok;
		cur.totalTokens += totTok;
		cur.bytes += byteLen;
		const mKey = modelName || 'unknown';
		if (!cur.byModel) cur.byModel = {};
		const mStat = cur.byModel[mKey] || { requests: 0, totalTokens: 0, bytes: 0 };
		mStat.requests += 1; mStat.totalTokens += totTok; mStat.bytes += byteLen;
		cur.byModel[mKey] = mStat;
		this.settings.dailyUsage[key] = cur;

		const allKeys = Object.keys(this.settings.dailyUsage).sort();
		while (allKeys.length > 14) delete this.settings.dailyUsage[allKeys.shift()];

		this.saveData(this.settings).catch(() => {});
		this.refreshLeftPaneUsageBadges();
	}

	refreshLeftPaneUsageBadges() {
		this.app.workspace.getLeavesOfType(AI_LEFT_PANE_VIEW_TYPE).forEach(leaf => {
			if (leaf.view instanceof AILeftPaneView) leaf.view.updateUsagePill();
		});
	}

	async setPluginLanguage(newLang) {
		if (!SUPPORTED_LANGUAGES[newLang] || this.getLang() === newLang) return;
		this.settings.uiLanguage = newLang;
		const newPrompts = getDefaultPrompts(newLang), newMeta = getDefaultMeta(newLang);
		PROMPT_SETTING_KEYS.forEach(key => {
			const cur = String(this.settings[key] || '').trim();
			if (!cur || ['fa', 'en', 'ar'].some(l => String(LOCALIZED_DEFAULT_PROMPTS[l][key] || '').trim() === cur)) this.settings[key] = newPrompts[key];
		});
		if (!this.settings.summaryHeading || ['fa', 'en', 'ar'].some(l => LOCALIZED_META_DEFAULTS[l].summaryHeading === this.settings.summaryHeading)) this.settings.summaryHeading = newMeta.summaryHeading;
		if (!this.settings.dateFormatTemplate || ['fa', 'en', 'ar'].some(l => LOCALIZED_META_DEFAULTS[l].dateFormatTemplate === this.settings.dateFormatTemplate)) this.settings.dateFormatTemplate = newMeta.dateFormatTemplate;
		if (!this.settings.paginationNumberFormat || ['fa', 'en', 'ar'].some(l => LOCALIZED_META_DEFAULTS[l].paginationNumberFormat === this.settings.paginationNumberFormat)) this.settings.paginationNumberFormat = newMeta.paginationNumberFormat;
		await this.saveSettings();
		new Notice(this.t('noticeLangChanged', { lang: getLocalizedLanguageLabel(newLang, newLang) }));
	}

	async onload() {
		AI_ACTIVE_PLUGIN_REF = this;
		await this.loadSettings();
		this.searchIndex = new Map();
		this.lastActiveMarkdownView = null;
		this.leftPaneState = null;
		this.chatHistory = [];
		this.studyHistory = Array.isArray(this.settings.studyHistory) ? this.settings.studyHistory.slice(0, MAX_STUDY_HISTORY) : [];
		this.scopeOverride = null;
		this.lastSelectionSnapshot = '';
		this.selectionSyncTimer = null;
		this.lastContextMenuPos = null;
		this.floatingChatEl = null;
		this.tooltipManager = new AITooltipManager(this);
		this.tooltipTour = new AITooltipTour(this);
		this.progressTracker = new AIProgressTracker(this);
		this.headingOverlay = new HeadingCheckboxOverlayManager(this);

		const currentMdView = this.app.workspace.getActiveViewOfType(MarkdownView);
		if (currentMdView) this.lastActiveMarkdownView = currentMdView;

		this.syncThemePresetCSS();
		this.registerEvent(this.app.workspace.on('css-change', () => { this.syncThemePresetCSS(); }));
		this.registerEvent(this.app.workspace.on('active-leaf-change', (leaf) => {
			if (leaf && leaf.view instanceof MarkdownView) {
				this.lastActiveMarkdownView = leaf.view;
				this.refreshLeftPaneHeaderOnly();
				this.refreshLeftPaneScopeBars();
				if (this.headingOverlay) this.headingOverlay.scheduleSync();
			}
		}));

		this.registerEvent(this.app.workspace.on('editor-change', () => {
			if (this.scopeOverride === 'selection' && this.headingOverlay) this.headingOverlay.scheduleSync();
		}));
		this.registerEvent(this.app.workspace.on('layout-change', () => {
			if (this.scopeOverride === 'selection' && this.headingOverlay) this.headingOverlay.scheduleSync();
		}));

		// رصد خودکار تغییر متن انتخاب‌شده در ادیتور + نمایش دکمه شناور فیداین چت‌بات کنار متن انتخابی
		this.selectionFabEl = null;
		this.hideSelectionFab = () => {
			if (this.selectionFabEl) {
				this.selectionFabEl.classList.remove('is-visible');
				const elRef = this.selectionFabEl;
				window.setTimeout(() => { if (elRef && !elRef.classList.contains('is-visible') && elRef.parentNode) elRef.parentNode.removeChild(elRef); }, 180);
				this.selectionFabEl = null;
			}
		};
		this.openQuickSearchWithText = async (queryText, scope, selMeta = null) => {
			const q = String(queryText || '').trim();
			if (!q) return;
			const v = this.getTargetMarkdownView();
			const edSel = (v && v.editor && typeof v.editor.getSelection === 'function') ? v.editor.getSelection() : '';
			const sourceFilePath = (selMeta && selMeta.sourceFilePath) ? selMeta.sourceFilePath : ((v && v.file) ? v.file.path : '');
			const selectedText = (selMeta && selMeta.selectedText !== undefined && String(selMeta.selectedText).trim()) ? String(selMeta.selectedText) : (edSel && edSel.trim() ? edSel : q);
			const selectionFrom = (selMeta && selMeta.selectionFrom) ? selMeta.selectionFrom : ((v && v.editor && edSel && edSel.trim()) ? v.editor.getCursor('from') : null);
			const selectionTo = (selMeta && selMeta.selectionTo) ? selMeta.selectionTo : ((v && v.editor && edSel && edSel.trim()) ? v.editor.getCursor('to') : null);
			const linkCtx = { selectedText, selectionFrom, selectionTo, sourceFilePath };
			const title = scope === 'note' ? this.t('searchNoteTitle') : this.t('searchVaultTitle');
			let results = [];
			try {
				if (scope === 'vault' || (v && v.file)) {
					results = await this.findContentMatches(q, scope, v, () => {});
				}
			} catch (e) { results = []; }
			if (this.settings.preferLeftPane !== false) {
				await this.showInLeftPane({ kind: 'search', scope, title, query: q, results, sourceFilePath, selectedText, selectionFrom, selectionTo });
			} else {
				const m = new ContentSearchModal(this.app, this, scope, q, results, linkCtx);
				m.open();
			}
		};
		this.showSelectionFabNear = (rect, selText = '') => {
			const wantChat = this.settings.enableSelectionFab !== false;
			const wantSearch = !!this.settings.enableSelectionSearchFab;
			if ((!wantChat && !wantSearch) || this.floatingChatEl) return;
			const lang = this.getLang();
			const fa = lang === 'fa', ar = lang === 'ar';
			const styleId = ['classic', 'medium', 'notion', 'apple', 'readwise', 'linear'].includes(this.settings.selectionToolbarStyle) ? this.settings.selectionToolbarStyle : 'classic';
			const opPct = Math.max(40, Math.min(100, Number(this.settings.selectionToolbarOpacity ?? 68)));
			const _srcView = this.getTargetMarkdownView();
			const _edSel = (_srcView && _srcView.editor && typeof _srcView.editor.getSelection === 'function') ? _srcView.editor.getSelection() : '';
			const capturedText = String(selText || _edSel || this.lastSelectionSnapshot || '').trim();
			const _capturedMeta = {
				selectedText: (_edSel && _edSel.trim()) ? _edSel : capturedText,
				sourceFilePath: (_srcView && _srcView.file) ? _srcView.file.path : '',
				selectionFrom: (_srcView && _srcView.editor && _edSel && _edSel.trim()) ? _srcView.editor.getCursor('from') : null,
				selectionTo: (_srcView && _srcView.editor && _edSel && _edSel.trim()) ? _srcView.editor.getCursor('to') : null
			};
			if (this.selectionFabEl && this.selectionFabEl.parentNode) {
				this.selectionFabEl.parentNode.removeChild(this.selectionFabEl);
				this.selectionFabEl = null;
			}
			const bar = document.createElement('div');
			bar.className = 'ai-selection-fab ai-selection-toolbar ai-sel-style-' + styleId + ' ai-plugin-themed ai-lang-' + lang + (isRtlLang(lang) ? ' ai-dir-rtl' : ' ai-dir-ltr');
			bar.classList.toggle('is-rich-panel', this.settings.floatingPanelRichColors !== false);
			bar.style.setProperty('--ai-sel-opacity', (opPct / 100).toFixed(2));
			applyGlobalFontVars(bar);
			const row = bar.createDiv({ cls: 'ai-sel-row' });
			const subRow = bar.createDiv({ cls: 'ai-sel-subrow is-hidden' });
			bar.addEventListener('mousedown', (ev) => { ev.preventDefault(); ev.stopPropagation(); });

			if (wantChat) {
				const chatBtn = row.createEl('button', { type: 'button', cls: 'ai-sel-btn is-chat' });
				chatBtn.setText(fa ? '✨ چت شناور' : (ar ? '✨ الدردشة العائمة' : '✨ Floating Chat'));
				chatBtn.addEventListener('click', (ev) => {
					ev.preventDefault(); ev.stopPropagation();
					const r = bar.getBoundingClientRect();
					this.lastContextMenuPos = { x: Math.round(r.left + r.width / 2), y: Math.round(r.bottom) };
					this.hideSelectionFab();
					this.openFloatingChatPopover();
				});
			}
			if (wantChat && wantSearch) {
				row.createDiv({ cls: 'ai-sel-divider' });
			}
			if (wantSearch) {
				const srchBtn = row.createEl('button', { type: 'button', cls: 'ai-sel-btn is-search' });
				srchBtn.setText(fa ? '🔍 جستجوی شناور' : (ar ? '🔍 البحث العائم' : '🔍 Floating Search'));
				srchBtn.addEventListener('click', (ev) => {
					ev.preventDefault(); ev.stopPropagation();
					subRow.toggleClass('is-hidden', !subRow.hasClass('is-hidden'));
					// Reposition after expanding
					const fr = bar.getBoundingClientRect();
					let t = rect.top - fr.height - 8;
					if (t < 10) t = rect.bottom + 8;
					let l = rect.left + (rect.width / 2) - (fr.width / 2);
					l = Math.max(10, Math.min(window.innerWidth - fr.width - 10, l));
					bar.style.top = Math.round(t) + 'px';
					bar.style.left = Math.round(l) + 'px';
				});

				const noteBtn = subRow.createEl('button', { type: 'button', cls: 'ai-sel-subbtn' });
				noteBtn.setText(fa ? '📄 جستجو در محتوای یادداشت' : (ar ? '📄 البحث في الملاحظة الحالية' : '📄 Search in Note'));
				noteBtn.addEventListener('click', async (ev) => {
					ev.preventDefault(); ev.stopPropagation();
					this.hideSelectionFab();
					await this.openQuickSearchWithText(capturedText, 'note', _capturedMeta);
				});
				const vaultBtn = subRow.createEl('button', { type: 'button', cls: 'ai-sel-subbtn' });
				vaultBtn.setText(fa ? '🗂️ جستجو در کل ولت' : (ar ? '🗂️ البحث في كل الخزنة' : '🗂️ Search in Vault'));
				vaultBtn.addEventListener('click', async (ev) => {
					ev.preventDefault(); ev.stopPropagation();
					this.hideSelectionFab();
					await this.openQuickSearchWithText(capturedText, 'vault', _capturedMeta);
				});
			}

			document.body.appendChild(bar);
			this.selectionFabEl = bar;
			const fabRect = bar.getBoundingClientRect();
			const margin = 10;
			let top = rect.top - fabRect.height - 8;
			if (top < margin) top = rect.bottom + 8;
			let left = rect.left + (rect.width / 2) - (fabRect.width / 2);
			left = Math.max(margin, Math.min(window.innerWidth - fabRect.width - margin, left));
			bar.style.top = Math.round(top) + 'px';
			bar.style.left = Math.round(left) + 'px';
			window.requestAnimationFrame(() => { if (bar) bar.classList.add('is-visible'); });
		};
		this.boundSelectionSync = (ev) => {
			if (this.selectionSyncTimer) window.clearTimeout(this.selectionSyncTimer);
			this.selectionSyncTimer = window.setTimeout(() => {
				const mdView = this.getTargetMarkdownView();
				const curSel = (mdView && mdView.editor) ? (mdView.editor.getSelection() || '').trim() : '';
				if (curSel !== this.lastSelectionSnapshot) {
					this.lastSelectionSnapshot = curSel;
					if (curSel) this.scopeOverride = null;
					this.refreshLeftPaneScopeBars();
				}
				const targetNode = ev && ev.target;
				if (targetNode && typeof targetNode.closest === 'function' && (targetNode.closest('.ai-floating-chat-popover') || targetNode.closest('.ai-plugin-pane') || targetNode.closest('.ai-selection-fab'))) return;
				const winSel = window.getSelection();
				const winText = winSel ? String(winSel.toString() || '').trim() : '';
				const inMarkdown = !!(winSel && winSel.anchorNode && winSel.anchorNode.parentElement && winSel.anchorNode.parentElement.closest('.markdown-source-view, .markdown-preview-view'));
				if (inMarkdown && (curSel.length >= 2 || winText.length >= 2) && winSel.rangeCount > 0) {
					const r = winSel.getRangeAt(0).getBoundingClientRect();
					if (r && (r.width > 0 || r.height > 0)) {
						this.showSelectionFabNear(r, curSel || winText);
						return;
					}
				}
				this.hideSelectionFab();
			}, 140);
		};
		document.addEventListener('selectionchange', this.boundSelectionSync);
		document.addEventListener('mouseup', this.boundSelectionSync);
		document.addEventListener('keyup', this.boundSelectionSync);
		this.boundContextPos = (e) => { this.lastContextMenuPos = { x: e.clientX, y: e.clientY }; };
		document.addEventListener('contextmenu', this.boundContextPos, true);

		this.registerView(AI_LEFT_PANE_VIEW_TYPE, (leaf) => new AILeftPaneView(leaf, this));

		addIcon('ai-bot-sparkles-color', `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="aiSpkG1" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse"><stop stop-color="#8B5CF6"/><stop offset="0.55" stop-color="#3B82F6"/><stop offset="1" stop-color="#06B6D4"/></linearGradient><linearGradient id="aiSpkG2" x1="0" y1="100" x2="100" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#F59E0B"/><stop offset="1" stop-color="#EC4899"/></linearGradient></defs><path d="M50 8L59 35L86 44L59 53L50 80L41 53L14 44L41 35L50 8Z" fill="url(#aiSpkG1)"/><circle cx="78" cy="22" r="9" fill="url(#aiSpkG2)"/><circle cx="22" cy="76" r="6" fill="#10B981"/></svg>`);
		addIcon('ai-bot-chat-color', `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="aiChtG1" x1="8" y1="12" x2="92" y2="88" gradientUnits="userSpaceOnUse"><stop stop-color="#0EA5E9"/><stop offset="1" stop-color="#6366F1"/></linearGradient></defs><rect x="10" y="14" width="80" height="58" rx="18" fill="url(#aiChtG1)"/><path d="M28 72L22 90L46 72H28Z" fill="#4F46E5"/><circle cx="34" cy="43" r="6" fill="#FFFFFF"/><circle cx="50" cy="43" r="6" fill="#FEF08A"/><circle cx="66" cy="43" r="6" fill="#A7F3D0"/></svg>`);
		addIcon('ai-bot-hashtag-color', `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="aiHashG1" x1="12" y1="12" x2="88" y2="88" gradientUnits="userSpaceOnUse"><stop stop-color="#F59E0B"/><stop offset="0.5" stop-color="#EC4899"/><stop offset="1" stop-color="#6366F1"/></linearGradient><linearGradient id="aiHashG2" x1="88" y1="12" x2="12" y2="88" gradientUnits="userSpaceOnUse"><stop stop-color="#06B6D4"/><stop offset="1" stop-color="#10B981"/></linearGradient></defs><path d="M39 14L27 86" stroke="url(#aiHashG1)" stroke-width="11" stroke-linecap="round"/><path d="M73 14L61 86" stroke="url(#aiHashG1)" stroke-width="11" stroke-linecap="round"/><path d="M14 37H88" stroke="url(#aiHashG2)" stroke-width="11" stroke-linecap="round"/><path d="M10 65H84" stroke="url(#aiHashG2)" stroke-width="11" stroke-linecap="round"/></svg>`);

		const getRibbonLabel = (kind) => {
			const l = this.getLang();
			if (kind === 'chat') {
				if (l === 'fa') return `پنل چپ (${PLUGIN_BRAND_NAME})`;
				if (l === 'ar') return `اللوحة الجانبية (${PLUGIN_BRAND_NAME})`;
				return `Left Pane (${PLUGIN_BRAND_NAME})`;
			}
			if (kind === 'tags') {
				if (l === 'fa') return `پیشنهاد تیتر و هشتگ (${PLUGIN_BRAND_NAME})`;
				if (l === 'ar') return `اقتراح العناوين والوسوم (${PLUGIN_BRAND_NAME})`;
				return `(${PLUGIN_BRAND_NAME}) Titles & Hashtags`;
			}
			return `${PLUGIN_BRAND_NAME} (v${PLUGIN_VERSION})`;
		};
		this.ribbonMainEl = this.addRibbonIcon('ai-bot-sparkles-color', getRibbonLabel('main'), () => new AssistantHubModal(this.app, this).open());
		if (this.ribbonMainEl) this.ribbonMainEl.addClass('ai-ribbon-colored', 'ai-ribbon-main');
		this.ribbonChatEl = this.addRibbonIcon('ai-bot-chat-color', getRibbonLabel('chat'), async () => { const v = await this.activateLeftPaneView(); if (v) v.switchTab('chat'); });
		if (this.ribbonChatEl) this.ribbonChatEl.addClass('ai-ribbon-colored', 'ai-ribbon-chat');
		this.ribbonTagsEl = this.addRibbonIcon('ai-bot-hashtag-color', getRibbonLabel('tags'), async () => await this.generateTitlesAndHashtags(false));
		if (this.ribbonTagsEl) this.ribbonTagsEl.addClass('ai-ribbon-colored', 'ai-ribbon-tags');
		this.updateRibbonTooltips = () => {
			const setTip = (el, txt) => {
				if (!el) return;
				el.setAttribute('aria-label', txt);
				el.setAttribute('data-tooltip-position', 'right');
				el.title = txt;
			};
			setTip(this.ribbonMainEl, getRibbonLabel('main'));
			setTip(this.ribbonChatEl, getRibbonLabel('chat'));
			setTip(this.ribbonTagsEl, getRibbonLabel('tags'));
		};
		this.updateRibbonTooltips();

		this.registerEvent(this.app.workspace.on('editor-menu', (menu) => {
			menu.addItem((item) => {
				item.setTitle(PLUGIN_BRAND_NAME + ' (v' + PLUGIN_VERSION + ')').setIcon('sparkles');
				if (typeof item.setSubmenu === 'function') {
					const submenu = item.setSubmenu();
					submenu.addItem(sub => {
						sub.setTitle(this.t('menuFloatingChat')).setIcon('sparkles').onClick(() => this.openFloatingChatPopover());
						if (sub.dom) sub.dom.classList.add('ai-floating-chat-menu-item');
					});
					submenu.addItem(sub => sub.setTitle(this.t('menuChatLeft')).onClick(async () => { const v = await this.activateLeftPaneView(); if (v) v.switchTab('chat'); }));
					submenu.addItem(sub => sub.setTitle(this.t('menuToolsLeft')).onClick(async () => { const v = await this.activateLeftPaneView(); if (v) v.switchTab('tools'); }));
					this.getAssistantActions(true, false).forEach(action => submenu.addItem(sub => sub.setTitle(action.title).onClick(() => action.fn())));
				} else item.onClick(() => new AssistantHubModal(this.app, this, true).open());
			});
		}));

		this.addCommand({ id: 'start-ai-assistant-tooltip-tour', name: PLUGIN_BRAND_NAME + ': Start Guided Tour', callback: async () => await this.tooltipTour.start(0) });
		this.addCommand({ id: 'open-ai-assistant-hub', name: PLUGIN_BRAND_NAME + ': Open Hub', callback: () => new AssistantHubModal(this.app, this).open() });
		this.addCommand({ id: 'open-ai-assistant-floating-chat', name: PLUGIN_BRAND_NAME + ': Floating Chatbot', callback: () => this.openFloatingChatPopover() });
		this.addCommand({ id: 'open-ai-assistant-left-pane-chat', name: PLUGIN_BRAND_NAME + ': Open Left Pane Chat', callback: async () => { const v = await this.activateLeftPaneView(); if (v) v.switchTab('chat'); } });
		this.addCommand({ id: 'open-ai-assistant-left-pane', name: PLUGIN_BRAND_NAME + ': Open Left Pane', callback: async () => await this.activateLeftPaneView() });
		this.addCommand({ id: 'open-ai-daily-usage', name: PLUGIN_BRAND_NAME + ': Daily Data Usage', callback: () => new DataUsageModal(this.app, this).open() });
		this.addCommand({ id: 'ai-translate-to-persian', name: 'Translate to Persian / ترجمه به فارسی', editorCallback: async () => await this.translateAndInsertCallout('fa', false) });
		this.addCommand({ id: 'ai-translate-to-arabic', name: 'Translate to Arabic / ترجمه به عربی', editorCallback: async () => await this.translateAndInsertCallout('ar', false) });
		this.addCommand({ id: 'ai-translate-to-english', name: 'Translate to English / ترجمه به انگلیسی', editorCallback: async () => await this.translateAndInsertCallout('en', false) });
		this.addCommand({ id: 'ai-summarize-note', name: 'Summarize Note / خلاصه‌سازی', editorCallback: async () => await this.summarizeAndSuggest(false) });
		this.addCommand({ id: 'ai-explain-text', name: 'Explain Text / توضیح و تبیین', editorCallback: async () => await this.processTextAction('explain', false) });
		this.addCommand({ id: 'insert-shamsi-miladi-date', name: 'Insert Date & Time / درج تاریخ و ساعت', editorCallback: (editor) => this.insertShamsiMiladiDate(editor, false) });
		this.addCommand({ id: 'ai-organize-text', name: 'Structural Edit / ویرایش ساختاری', editorCallback: async () => await this.processTextAction('organize', false) });
		this.addCommand({ id: 'ai-rewrite-text', name: 'Rewrite & Polish / بازنویسی', editorCallback: async () => await this.processTextAction('rewrite', false) });
		this.addCommand({ id: 'ai-formal-tone', name: 'Formal Tone / تبدیل لحن به رسمی', editorCallback: async () => await this.processTextAction('formal', false) });
		this.addCommand({ id: 'ai-extract-keypoints', name: 'Extract Key Points / نکات کلیدی', editorCallback: async () => await this.processTextAction('keypoints', false) });
		this.addCommand({ id: 'ai-add-diacritics', name: 'Punctuation & Diacritics / اعراب‌گذاری', editorCallback: async () => await this.addDiacritics(false) });
		this.addCommand({ id: 'ai-template-transform', name: 'Convert to Sample Template / تبدیل به قالب نمونه', editorCallback: async () => await this.transformWithTemplate(false) });
		this.addCommand({ id: 'ai-paginate-note', name: 'Standard Pagination (A4/A5) / صفحه‌بندی استاندارد', editorCallback: async () => await this.openPaginationTool(false) });
		this.addCommand({ id: 'ai-export-note', name: 'Export Note (PDF / Word / HTML / JPG) / خروجی به ...', callback: () => this.openExportPrintTool('export') });
		this.addCommand({ id: 'ai-print-note', name: 'Print Note / پرینت یادداشت', callback: () => this.openExportPrintTool('print') });
		this.addCommand({ id: 'ai-find-sources', name: 'Find Sources / منبع‌یابی', editorCallback: async () => await this.findSources(false) });
		this.addCommand({ id: 'ai-search-current-note', name: 'Search Current Note / جستجو در نوت جاری', callback: () => new ContentSearchModal(this.app, this, 'note').open() });
		this.addCommand({ id: 'ai-search-entire-vault', name: 'Search Entire Vault / جستجو در کل ولت', callback: () => new ContentSearchModal(this.app, this, 'vault').open() });
		this.addCommand({ id: 'ai-run-inline-prompts', name: 'Run Inline Prompts / اجرای پرامپت‌های داخل متن', editorCallback: async () => await this.runInlinePrompts(false) });
		this.addCommand({ id: 'generate-titles-and-hashtags-modal', name: 'Smart Titles & Hashtags / تیتر و هشتگ پیشرفته', editorCallback: async () => await this.generateTitlesAndHashtags(false) });

		this.addSettingTab(new AITextAssistantSettingTab(this.app, this));
	}

	onunload() {
		const _noorCssEl = document.getElementById('ai-noor-preset-css');
		if (_noorCssEl) _noorCssEl.remove();
		if (this.selectionSyncTimer) window.clearTimeout(this.selectionSyncTimer);
		if (this.boundSelectionSync) {
			document.removeEventListener('selectionchange', this.boundSelectionSync);
			document.removeEventListener('mouseup', this.boundSelectionSync);
			document.removeEventListener('keyup', this.boundSelectionSync);
		}
		if (this.progressTracker) this.progressTracker.clear();
		if (this.tooltipTour) this.tooltipTour.stop();
		if (this.boundContextPos) document.removeEventListener('contextmenu', this.boundContextPos, true);
		if (typeof this.hideSelectionFab === 'function') this.hideSelectionFab();
		this.closeFloatingChatPopover();
		if (this.headingOverlay) this.headingOverlay.destroy();
		if (this.tooltipManager) this.tooltipManager.destroy();
		this.app.workspace.detachLeavesOfType(AI_LEFT_PANE_VIEW_TYPE);
	}

	getTargetMarkdownView() {
		const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
		if (activeView) { this.lastActiveMarkdownView = activeView; return activeView; }
		if (this.lastActiveMarkdownView && this.lastActiveMarkdownView.leaf && this.lastActiveMarkdownView.file) {
			if (this.app.workspace.getLeavesOfType('markdown').includes(this.lastActiveMarkdownView.leaf)) return this.lastActiveMarkdownView;
		}
		const fallback = this.app.workspace.getLeavesOfType('markdown');
		if (fallback.length > 0 && fallback[0].view instanceof MarkdownView) { this.lastActiveMarkdownView = fallback[0].view; return this.lastActiveMarkdownView; }
		return null;
	}

	async activateLeftPaneView() {
		const { workspace } = this.app;
		const leaves = workspace.getLeavesOfType(AI_LEFT_PANE_VIEW_TYPE);
		let leaf = leaves.length > 0 ? leaves[0] : (workspace.getLeftLeaf(false) || workspace.getLeftLeaf(true));
		if (!leaves.length) await leaf.setViewState({ type: AI_LEFT_PANE_VIEW_TYPE, active: true });
		workspace.revealLeaf(leaf);
		if (leaf.view instanceof AILeftPaneView) { leaf.view.render(); return leaf.view; }
		return null;
	}


	closeFloatingChatPopover() {
		if (this.floatingChatEsc) {
			document.removeEventListener('keydown', this.floatingChatEsc, true);
			this.floatingChatEsc = null;
		}
		if (this.floatingChatEl && this.floatingChatEl.parentNode) {
			this.floatingChatEl.parentNode.removeChild(this.floatingChatEl);
		}
		this.floatingChatEl = null;
	}


	getAllChatPromptPools() {
		return [
			...CHAT_RESEARCH_PROMPTS.map(p => Object.assign({}, p, { _group: 'research' })),
			...CHAT_CURATED_PROMPTS.map(p => Object.assign({}, p, { _group: 'curated' })),
			...CHAT_SHORT_TEXT_PROMPTS.map(p => Object.assign({}, p, { _group: 'short' }))
		];
	}

	getFavoritePromptItems() {
		const favSet = new Set(Array.isArray(this.settings.favoritePromptIds) ? this.settings.favoritePromptIds : []);
		if (!favSet.size) return [];
		return this.getAllChatPromptPools().filter(p => favSet.has(p.id));
	}

	toggleFavoritePromptId(promptId) {
		const id = String(promptId || '').trim();
		if (!id) return false;
		if (!Array.isArray(this.settings.favoritePromptIds)) this.settings.favoritePromptIds = [];
		const idx = this.settings.favoritePromptIds.indexOf(id);
		let isNowFav = false;
		if (idx !== -1) {
			this.settings.favoritePromptIds.splice(idx, 1);
			isNowFav = false;
		} else {
			this.settings.favoritePromptIds.push(id);
			isNowFav = true;
		}
		this.saveData(this.settings).catch(() => {});
		return isNowFav;
	}

	createChatPromptPicker(opts) {
		const {
			dropdownsParent,
			selectedBar,
			selectedIdsRef,
			stateRef,
			compactMode = false
		} = opts;
		const lang = this.getLang();
		const t = (k, v) => this.t(k, v);

		const triggerRow = dropdownsParent.createDiv({ cls: 'ai-prompt-dropdown-row-4' + (compactMode ? ' is-compact-floating' : '') });
		const resBtn = attachTooltip(triggerRow.createEl('button', { cls: 'ai-prompt-dropdown-btn' }), 'chat_research_dropdown');
		const curBtn = attachTooltip(triggerRow.createEl('button', { cls: 'ai-prompt-dropdown-btn is-curated is-curated-long' }), 'chat_curated_dropdown');
		const shtBtn = attachTooltip(triggerRow.createEl('button', { cls: 'ai-prompt-dropdown-btn' }), 'chat_short_dropdown');
		const favBtn = attachTooltip(triggerRow.createEl('button', { cls: 'ai-prompt-dropdown-btn is-favorites' }), 'chat_favorites_dropdown');

		const dropdownPanel = dropdownsParent.createDiv({ cls: 'ai-prompt-dropdown-panel' + (compactMode ? ' is-floating-panel' : '') });
		dropdownPanel.style.display = 'none';

		const formatPromptPayload = (p) => {
			if (lang === 'fa') return p.faDesc ? (p.fa + ' (' + p.faDesc + ')') : p.fa;
			if (lang === 'en') return p.cmd ? (p.en + ' (' + p.cmd + ')') : p.en;
			return p.ar || p.fa;
		};

		const allPool = this.getAllChatPromptPools();
		const findPrompt = (id) => allPool.find(p => p.id === id);

		const getSelectedPromptsOrdered = () => {
			return selectedIdsRef
				.map(id => findPrompt(id))
				.filter(Boolean)
				.map(p => ({ id: p.id, group: p._group, chipLabel: p[lang] || p.fa, payload: formatPromptPayload(p) }));
		};

		const getMenuConfig = (menuType) => {
			if (menuType === 'research') return { items: CHAT_RESEARCH_PROMPTS, icon: '🎓', title: t('chatResearchDropdown'), hasSections: true };
			if (menuType === 'curated') return { items: CHAT_CURATED_PROMPTS, icon: '❤️', title: t('chatCuratedDropdown'), hasSections: false };
			if (menuType === 'favorites') return { items: this.getFavoritePromptItems(), icon: '⭐', title: t('chatFavoritesDropdown'), hasSections: false };
			return { items: CHAT_SHORT_TEXT_PROMPTS, icon: '⚡', title: t('chatShortDropdown'), hasSections: false };
		};

		const countSelectedInItems = (items) => {
			const selSet = new Set(selectedIdsRef);
			return items.filter(p => selSet.has(p.id)).length;
		};

		const renderTriggerBtn = (btnEl, menuType, icon, titleText, totalCount, selCount) => {
			btnEl.empty();
			btnEl.classList.toggle('is-open', stateRef.openPromptMenu === menuType);
			btnEl.classList.toggle('has-selection', selCount > 0);
			btnEl.createSpan({ cls: 'ai-prompt-btn-text', text: icon + ' ' + titleText });
			if (selCount > 0) btnEl.createSpan({ cls: 'ai-prompt-count-badge', text: toLocalizedDigits(selCount, lang, true) });
			else btnEl.createSpan({ cls: 'ai-prompt-total-pill', text: toLocalizedDigits(totalCount, lang, true) });
			btnEl.createSpan({ cls: 'ai-prompt-caret', text: '▾' });
		};

		const updateTriggerButtons = () => {
			const favItems = this.getFavoritePromptItems();
			renderTriggerBtn(resBtn, 'research', '🎓', t('chatResearchShort'), CHAT_RESEARCH_PROMPTS.length, countSelectedInItems(CHAT_RESEARCH_PROMPTS));
			renderTriggerBtn(curBtn, 'curated', '❤️', t('chatCuratedShort'), CHAT_CURATED_PROMPTS.length, countSelectedInItems(CHAT_CURATED_PROMPTS));
			renderTriggerBtn(favBtn, 'favorites', '⭐', t('chatFavoritesShort'), favItems.length, countSelectedInItems(favItems));
			renderTriggerBtn(shtBtn, 'short', '⚡', t('chatShortShort'), CHAT_SHORT_TEXT_PROMPTS.length, countSelectedInItems(CHAT_SHORT_TEXT_PROMPTS));
		};

		let currentSearchQuery = '';
		const renderSelectedChipsBar = () => {
			selectedBar.empty();
			const allSel = getSelectedPromptsOrdered();
			if (!allSel.length) {
				selectedBar.style.display = 'none';
				return;
			}
			selectedBar.style.display = 'flex';
			allSel.forEach(item => {
				const chip = selectedBar.createSpan({ cls: 'ai-selected-prompt-chip' });
				chip.createSpan({ cls: 'ai-selected-prompt-text', text: item.chipLabel });
				const rm = chip.createEl('button', { cls: 'ai-selected-prompt-rm', text: '×' });
				rm.addEventListener('click', (e) => {
					e.stopPropagation();
					const idx = selectedIdsRef.indexOf(item.id);
					if (idx !== -1) selectedIdsRef.splice(idx, 1);
					updateTriggerButtons();
					renderSelectedChipsBar();
					if (stateRef.openPromptMenu) renderDropdownPanel(stateRef.openPromptMenu, currentSearchQuery);
				});
			});
			const clearAllBtn = selectedBar.createEl('button', { cls: 'ai-selected-clear-btn ai-btn-danger', text: t('chatPromptClearSel') });
			clearAllBtn.addEventListener('click', (e) => {
				e.stopPropagation();
				selectedIdsRef.length = 0;
				updateTriggerButtons();
				renderSelectedChipsBar();
				if (stateRef.openPromptMenu) renderDropdownPanel(stateRef.openPromptMenu, currentSearchQuery);
			});
		};

		const renderDropdownPanel = (menuType, preserveQuery = '') => {
			currentSearchQuery = preserveQuery;
			if (!menuType) {
				dropdownPanel.style.display = 'none';
				dropdownPanel.empty();
				updateTriggerButtons();
				return;
			}
			dropdownPanel.style.display = 'flex';
			dropdownPanel.empty();

			const cfg = getMenuConfig(menuType);
			const items = cfg.items;

			const head = dropdownPanel.createDiv({ cls: 'ai-prompt-dropdown-head' });
			head.createSpan({ cls: 'ai-prompt-dropdown-title', text: cfg.icon + ' ' + cfg.title + ' (' + toLocalizedDigits(items.length, lang, true) + ')' });
			const headActions = head.createDiv({ cls: 'ai-prompt-dropdown-actions' });
			const clearMenuBtn = headActions.createEl('button', { cls: 'ai-pane-small-btn ai-btn-danger', text: t('chatPromptClearSel') });
			clearMenuBtn.addEventListener('click', (e) => {
				e.stopPropagation();
				const itemSet = new Set(items.map(x => x.id));
				for (let i = selectedIdsRef.length - 1; i >= 0; i--) {
					if (itemSet.has(selectedIdsRef[i])) selectedIdsRef.splice(i, 1);
				}
				updateTriggerButtons();
				renderSelectedChipsBar();
				renderDropdownPanel(menuType, searchInput.value);
			});
			headActions.createEl('button', { cls: 'ai-pane-icon-btn', text: '✕' }).addEventListener('click', (e) => {
				e.stopPropagation();
				stateRef.openPromptMenu = null;
				renderDropdownPanel(null);
			});

			const searchInput = dropdownPanel.createEl('input', {
				type: 'search',
				cls: 'ai-prompt-dropdown-search',
				placeholder: t('chatPromptSearchPh', { count: toLocalizedDigits(items.length, lang, true) })
			});
			searchInput.value = preserveQuery;
			const listEl = dropdownPanel.createDiv({ cls: 'ai-prompt-dropdown-list' });

			const renderItems = () => {
				listEl.empty();
				const liveCfg = getMenuConfig(menuType);
				const liveItems = liveCfg.items;
				if (menuType === 'favorites' && !liveItems.length) {
					listEl.createDiv({ cls: 'ai-study-history-empty', text: t('chatFavoritesEmpty') });
					return;
				}
				const q = normalizeSearchText(searchInput.value);
				const filtered = liveItems.filter(p => {
					if (!q) return true;
					const hay = [p[lang] || p.fa, p.faDesc || '', p.cmd || ''].join(' ');
					return normalizeSearchText(hay).includes(q) || String(p.n).includes(searchInput.value.trim());
				});
				if (!filtered.length) {
					listEl.createDiv({ cls: 'ai-study-history-empty', text: t('chatPromptNoMatch') });
					return;
				}
				const appendPromptRow = (parentEl, p) => {
					const checked = selectedIdsRef.includes(p.id);
					const favSet = new Set(Array.isArray(this.settings.favoritePromptIds) ? this.settings.favoritePromptIds : []);
					const isFav = favSet.has(p.id);
					const row = parentEl.createDiv({ cls: 'ai-prompt-check-item' + (checked ? ' is-checked' : '') });
					const cb = row.createEl('input', { type: 'checkbox' });
					cb.checked = checked;
					row.createSpan({ cls: 'ai-prompt-num', text: toLocalizedDigits(p.n, lang, true) + '.' });
					const textCol = row.createDiv({ cls: 'ai-prompt-text-col' });
					textCol.createSpan({ cls: 'ai-prompt-label', text: p[lang] || p.fa });
					if (lang === 'fa' && p.faDesc) textCol.createSpan({ cls: 'ai-prompt-desc', text: p.faDesc });

					const favToggleBtn = row.createEl('button', {
						type: 'button',
						cls: 'ai-prompt-fav-btn' + (isFav ? ' is-fav' : ''),
						text: isFav ? '⭐' : '☆'
					});
					favToggleBtn.title = isFav ? t('chatFavoriteRemoveTip') : t('chatFavoriteAddTip');
					favToggleBtn.addEventListener('click', (e) => {
						e.preventDefault();
						e.stopPropagation();
						const nowFav = this.toggleFavoritePromptId(p.id);
						favToggleBtn.setText(nowFav ? '⭐' : '☆');
						favToggleBtn.classList.toggle('is-fav', nowFav);
						favToggleBtn.title = nowFav ? t('chatFavoriteRemoveTip') : t('chatFavoriteAddTip');
						updateTriggerButtons();
						if (menuType === 'favorites') {
							head.querySelector('.ai-prompt-dropdown-title')?.setText(liveCfg.icon + ' ' + liveCfg.title + ' (' + toLocalizedDigits(this.getFavoritePromptItems().length, lang, true) + ')');
							renderItems();
						}
					});

					const toggleSelection = (nextState) => {
						cb.checked = nextState;
						if (nextState) {
							if (!selectedIdsRef.includes(p.id)) selectedIdsRef.push(p.id);
						} else {
							const idx = selectedIdsRef.indexOf(p.id);
							if (idx !== -1) selectedIdsRef.splice(idx, 1);
						}
						row.classList.toggle('is-checked', nextState);
						updateTriggerButtons();
						renderSelectedChipsBar();
						if (liveCfg.hasSections && !q) {
							const secBadge = parentEl.parentElement && parentEl.parentElement.querySelector('.ai-sec-sel-badge');
							if (secBadge) {
								const cnt = liveItems.filter(x => x.s === p.s && selectedIdsRef.includes(x.id)).length;
								secBadge.setText(cnt > 0 ? toLocalizedDigits(cnt, lang, true) : '');
								secBadge.style.display = cnt > 0 ? 'inline-flex' : 'none';
							}
						}
					};

					cb.addEventListener('click', (e) => e.stopPropagation());
					cb.addEventListener('change', () => toggleSelection(cb.checked));
					row.addEventListener('click', (e) => {
						if (e.target && e.target.closest && e.target.closest('.ai-prompt-fav-btn')) return;
						toggleSelection(!cb.checked);
					});
				};

				if (liveCfg.hasSections && !q) {
					CHAT_RESEARCH_SECTIONS.forEach((secObj, secIdx) => {
						const secItems = liveItems.filter(p => p.s === secIdx);
						const isExpanded = stateRef.expandedResearchSections.has(secIdx);
						const secCheckedCount = secItems.filter(p => selectedIdsRef.includes(p.id)).length;
						const secGroup = listEl.createDiv({ cls: 'ai-prompt-sec-group' + (isExpanded ? ' is-open' : '') });
						const secBtn = secGroup.createEl('button', { cls: 'ai-prompt-sec-toggle' });
						secBtn.createSpan({ cls: 'ai-sec-plus-icon', text: isExpanded ? '−' : '+' });
						secBtn.createSpan({ cls: 'ai-sec-title-text', text: secObj[lang] || secObj.fa });
						const badge = secBtn.createSpan({ cls: 'ai-sec-sel-badge', text: secCheckedCount > 0 ? toLocalizedDigits(secCheckedCount, lang, true) : '' });
						badge.style.display = secCheckedCount > 0 ? 'inline-flex' : 'none';
						secBtn.addEventListener('click', (e) => {
							e.stopPropagation();
							if (stateRef.expandedResearchSections.has(secIdx)) stateRef.expandedResearchSections.delete(secIdx);
							else stateRef.expandedResearchSections.add(secIdx);
							renderItems();
						});
						if (isExpanded) {
							const secBody = secGroup.createDiv({ cls: 'ai-prompt-sec-body' });
							secItems.forEach(p => appendPromptRow(secBody, p));
						}
					});
				} else {
					let lastSection = -1;
					filtered.forEach(p => {
						if (liveCfg.hasSections && p.s !== lastSection) {
							lastSection = p.s;
							const secObj = CHAT_RESEARCH_SECTIONS[p.s];
							if (secObj) listEl.createDiv({ cls: 'ai-prompt-section-title', text: secObj[lang] || secObj.fa });
						}
						appendPromptRow(listEl, p);
					});
				}
			};

			searchInput.addEventListener('input', () => {
				currentSearchQuery = searchInput.value;
				renderItems();
			});
			renderItems();
			updateTriggerButtons();
		};

		const toggleMenu = (menuType, e) => {
			if (e) e.stopPropagation();
			stateRef.openPromptMenu = stateRef.openPromptMenu === menuType ? null : menuType;
			renderDropdownPanel(stateRef.openPromptMenu, '');
		};
		resBtn.addEventListener('click', (e) => toggleMenu('research', e));
		curBtn.addEventListener('click', (e) => toggleMenu('curated', e));
		favBtn.addEventListener('click', (e) => toggleMenu('favorites', e));
		shtBtn.addEventListener('click', (e) => toggleMenu('short', e));

		updateTriggerButtons();
		renderSelectedChipsBar();
		if (stateRef.openPromptMenu) renderDropdownPanel(stateRef.openPromptMenu, '');

		return {
			getSelectedPromptsOrdered,
			closeMenu: () => { stateRef.openPromptMenu = null; renderDropdownPanel(null); },
			refresh: () => {
				updateTriggerButtons();
				renderSelectedChipsBar();
				if (stateRef.openPromptMenu) renderDropdownPanel(stateRef.openPromptMenu, currentSearchQuery);
			}
		};
	}

	createResponseLanguageSelect(parentEl, onChanged = null) {
		const t = (k, v) => this.t(k, v);
		const wrap = parentEl.createDiv({ cls: 'ai-chat-resp-lang-wrap' });
		wrap.createSpan({ cls: 'ai-chat-resp-lang-lbl', text: '🌐 ' + t('chatRespLangLabel') });
		const sel = wrap.createEl('select', { cls: 'ai-chat-resp-lang-select' });
		[
			['plugin', t('chatRespLangPlugin')],
			['note', t('chatRespLangNote')]
		].forEach(([val, lbl]) => {
			const opt = sel.createEl('option', { value: val, text: lbl });
			if ((this.settings.chatResponseLanguageMode || 'plugin') === val) opt.selected = true;
		});
		sel.addEventListener('change', () => {
			this.settings.chatResponseLanguageMode = sel.value === 'note' ? 'note' : 'plugin';
			this.saveData(this.settings).catch(() => {});
			if (typeof onChanged === 'function') onChanged(this.settings.chatResponseLanguageMode);
		});
		return sel;
	}

	openFloatingChatPopover() {
		if (typeof this.hideSelectionFab === 'function') this.hideSelectionFab();
		this.closeFloatingChatPopover();
		const lang = this.getLang(), t = (k, v) => this.t(k, v);
		const mdView = this.getTargetMarkdownView();
		const editor = mdView ? mdView.editor : null;
		const baseTitle = (mdView && mdView.file) ? mdView.file.basename : t('noActiveNote');
		const notePath = (mdView && mdView.file) ? mdView.file.path : '';

		let capturedText = '', capturedIsSelection = false, effScope = 'note';
		if (editor) {
			const liveSel = (editor.getSelection() || '').trim();
			const headingSel = (this.scopeOverride === 'selection' && this.headingOverlay) ? this.headingOverlay.getCombinedSelectedSections(mdView) : null;
			if (liveSel) {
				capturedText = liveSel;
				capturedIsSelection = true;
				effScope = 'selection';
			} else if (headingSel && headingSel.text) {
				capturedText = headingSel.text;
				capturedIsSelection = true;
				effScope = 'selection';
			} else {
				capturedText = editor.getValue();
				capturedIsSelection = false;
				effScope = 'note';
			}
		}

		const pop = document.createElement('div');
		pop.className = 'ai-floating-chat-popover ai-plugin-themed ai-lang-' + lang + (isRtlLang(lang) ? ' ai-dir-rtl' : ' ai-dir-ltr');
		pop.classList.toggle('is-rich-panel', this.settings.floatingPanelRichColors !== false);
		const safeLayout = ASSISTANT_LAYOUT_KEYS.includes(this.settings.uiLayout) ? this.settings.uiLayout : 'sectionless';
		pop.classList.add('ai-layout-' + safeLayout);
		pop.setAttribute('data-ai-layout', safeLayout);
		pop.setAttribute('dir', isRtlLang(lang) ? 'rtl' : 'ltr');
		applyGlobalFontVars(pop);

		// هدر قابل جابجایی (Drag & Move) بدون بسته شدن پنجره
		const head = pop.createDiv({ cls: 'ai-floating-chat-head is-draggable' });
		const titleGroup = head.createDiv({ cls: 'ai-floating-chat-title-group' });
		titleGroup.createSpan({ cls: 'ai-floating-drag-grip', text: '⋮⋮' });
		titleGroup.createSpan({ cls: 'ai-floating-chat-title', text: t('floatingChatTitle') });
		titleGroup.createSpan({
			cls: 'ai-floating-chat-scope-pill',
			text: capturedIsSelection
				? ('✂️ ' + formatCompactNumber(capturedText.length))
				: ('📄 ' + baseTitle.slice(0, 20))
		});
		const closeBtn = head.createEl('button', { cls: 'ai-pane-icon-btn', text: '✕' });
		closeBtn.addEventListener('mousedown', (e) => e.stopPropagation());
		closeBtn.addEventListener('click', () => this.closeFloatingChatPopover());

		// منطق جابجایی روان با ماوس یا لمس
		head.addEventListener('pointerdown', (e) => {
			if (e.button !== 0 && e.pointerType === 'mouse') return;
			const startX = e.clientX, startY = e.clientY;
			const startRect = pop.getBoundingClientRect();
			const onMove = (ev) => {
				const dx = ev.clientX - startX, dy = ev.clientY - startY;
				const nx = Math.max(8, Math.min(window.innerWidth - startRect.width - 8, startRect.left + dx));
				const ny = Math.max(8, Math.min(window.innerHeight - 48, startRect.top + dy));
				pop.style.left = Math.round(nx) + 'px';
				pop.style.top = Math.round(ny) + 'px';
			};
			const onUp = () => {
				document.removeEventListener('pointermove', onMove);
				document.removeEventListener('pointerup', onUp);
			};
			document.addEventListener('pointermove', onMove);
			document.addEventListener('pointerup', onUp);
		});

		const answerSlot = pop.createDiv({ cls: 'ai-floating-chat-answer-slot' });
		answerSlot.style.display = 'none';

		const floatingPromptWrap = pop.createDiv({ cls: 'ai-chat-prompt-dropdowns ai-floating-prompt-dropdowns' });
		const floatingSelectedBar = pop.createDiv({ cls: 'ai-selected-prompts-bar' });
		const floatingSelectedIds = [];
		const floatingPickerState = { openPromptMenu: null, expandedResearchSections: new Set() };
		const floatingPicker = this.createChatPromptPicker({
			dropdownsParent: floatingPromptWrap,
			selectedBar: floatingSelectedBar,
			selectedIdsRef: floatingSelectedIds,
			stateRef: floatingPickerState,
			compactMode: true
		});

		const ta = pop.createEl('textarea', { cls: 'ai-floating-chat-input', placeholder: t('floatingChatPlaceholder') });
		const foot = pop.createDiv({ cls: 'ai-floating-chat-foot' });
		foot.createSpan({ cls: 'ai-chat-hint', text: t('chatHint') });
		const footActions = foot.createDiv({ cls: 'ai-chat-footer-actions' });
		this.createResponseLanguageSelect(footActions);
		const sendBtn = footActions.createEl('button', { cls: 'mod-cta ai-floating-chat-send', text: t('floatingChatSend') });

		let isBusy = false;
		const submitFloating = async () => {
			const typedText = (ta.value || '').trim();
			const selectedPrompts = floatingPicker.getSelectedPromptsOrdered();
			if ((!typedText && !selectedPrompts.length) || isBusy) return;

			const parts = [];
			if (selectedPrompts.length === 1 && !typedText) {
				parts.push(selectedPrompts[0].payload);
			} else if (selectedPrompts.length > 0) {
				parts.push(t('chatMultiPromptLead') + '\n' + selectedPrompts.map((p, i) => toLocalizedDigits(i + 1, lang, true) + '. ' + p.payload).join('\n'));
				if (typedText) parts.push(t('chatExtraNoteLead') + '\n' + typedText);
			} else {
				parts.push(typedText);
			}
			const question = parts.join('\n\n').trim();
			if (!question) return;

			isBusy = true;
			sendBtn.disabled = true;
			sendBtn.setText(t('floatingChatThinking'));
			floatingSelectedIds.length = 0;
			floatingPicker.closeMenu();
			floatingPicker.refresh();

			const noteTitle = capturedIsSelection ? ('✂️ ' + baseTitle) : baseTitle;
			this.chatHistory.push({
				role: 'user',
				content: question,
				noteTitle,
				rawNoteName: baseTitle,
				notePath,
				isSelection: capturedIsSelection,
				sourceText: (capturedText || '').slice(0, 240)
			});

			try {
				const ans = (await this.sendChatMessageWithNoteContext(question, effScope, {
					text: capturedText,
					isSelection: capturedIsSelection,
					noteTitle: baseTitle,
					responseLanguageMode: this.settings.chatResponseLanguageMode || 'plugin'
				}) || '').trim();
				this.chatHistory.push({ role: 'assistant', content: ans, noteTitle, rawNoteName: baseTitle, notePath });

				const lineCount = ans.split(/\r?\n/).length;
				const isShortAnswer = ans.length <= 750 && lineCount <= 12;

				if (isShortAnswer && this.floatingChatEl === pop && document.body.contains(pop)) {
					// نمایش جواب کوتاه مستقیم در همان پنجره شناور با امکان انتقال اختیاری به پنل چپ
					ta.value = '';
					answerSlot.style.display = 'flex';
					answerSlot.empty();
					const ansBody = answerSlot.createDiv({ cls: 'ai-floating-answer-body markdown-rendered' });
					safeRenderMarkdown(this.app, ans, ansBody, notePath, this);
					const ansActions = answerSlot.createDiv({ cls: 'ai-floating-answer-actions' });
					ansActions.createEl('button', { cls: 'ai-pane-small-btn', text: t('btnCopy') }).addEventListener('click', async () => {
						await navigator.clipboard.writeText(ans);
						new Notice(t('noticeCopied'));
					});
					ansActions.createEl('button', { cls: 'ai-pane-small-btn mod-cta', text: t('floatingChatTransfer') }).addEventListener('click', async () => {
						this.closeFloatingChatPopover();
						const pv = await this.activateLeftPaneView();
						if (pv) pv.switchTab('chat');
					});
					this.refreshAllLeftPanes();
				} else {
					// جواب‌های بلند به‌صورت خودکار در پنل چپ باز و نمایش داده می‌شوند
					this.closeFloatingChatPopover();
					const pv = await this.activateLeftPaneView();
					if (pv) pv.switchTab('chat');
				}
			} catch (err) {
				if (err.name !== 'AbortError') {
					const errTxt = '⚠️ **Error:** ' + err.message;
					this.chatHistory.push({ role: 'assistant', content: errTxt });
					answerSlot.style.display = 'flex';
					answerSlot.empty();
					answerSlot.createDiv({ cls: 'ai-floating-answer-body', text: errTxt });
				}
			} finally {
				isBusy = false;
				if (document.body.contains(sendBtn)) {
					sendBtn.disabled = false;
					sendBtn.setText(t('floatingChatSend'));
				}
			}
		};

		sendBtn.addEventListener('click', submitFloating);
		ta.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitFloating(); }
		});

		document.body.appendChild(pop);
		this.floatingChatEl = pop;

		const pos = this.lastContextMenuPos || { x: Math.round(window.innerWidth / 2), y: Math.round(window.innerHeight / 3) };
		const rect = pop.getBoundingClientRect();
		const margin = 12;
		let left = pos.x - Math.round(rect.width / 2);
		let top = pos.y + 10;
		if (left + rect.width > window.innerWidth - margin) left = window.innerWidth - rect.width - margin;
		if (left < margin) left = margin;
		if (top + rect.height > window.innerHeight - margin) top = pos.y - rect.height - 10;
		if (top < margin) top = margin;
		pop.style.left = Math.round(left) + 'px';
		pop.style.top = Math.round(top) + 'px';

		this.floatingChatEsc = (e) => { if (e.key === 'Escape') this.closeFloatingChatPopover(); };
		window.setTimeout(() => {
			document.addEventListener('keydown', this.floatingChatEsc, true);
			ta.focus();
		}, 20);
	}

	async showInLeftPane(stateData) {
		this.leftPaneState = Object.assign({}, stateData, { timestamp: Date.now() });
		this.addToStudyHistory(this.leftPaneState);
		const view = await this.activateLeftPaneView();
		if (view) view.setStateData(this.leftPaneState, true);
	}

	syncGlobalFontStyles() {
		AI_ACTIVE_FONT_CSS = resolveUiFontCss(this.settings.uiFontFamily);
		AI_ACTIVE_FONT_SCALE = this.settings.uiFontScale || 100;
		document.querySelectorAll('.ai-plugin-themed').forEach(el => applyGlobalFontVars(el));
	}
	refreshAllLeftPanes() { this.syncGlobalFontStyles();
		if (!this.settings.activeStylePresetId) this.settings.activeStylePresetId = 1;
		this.settings.themePresetApplyMode = 'direct-css';
		if (this.settings.floatingPanelRichColors === undefined) this.settings.floatingPanelRichColors = true;
		if (!Array.isArray(this.settings.customStylePresets)) this.settings.customStylePresets = [];
		if (!this.settings.presetOverrides || typeof this.settings.presetOverrides !== 'object') this.settings.presetOverrides = {}; this.app.workspace.getLeavesOfType(AI_LEFT_PANE_VIEW_TYPE).forEach(l => { if (l.view instanceof AILeftPaneView) l.view.render(); }); }
	refreshLeftPaneHeaderOnly() { this.app.workspace.getLeavesOfType(AI_LEFT_PANE_VIEW_TYPE).forEach(l => { if (l.view instanceof AILeftPaneView) l.view.updateActiveNoteBadge(); }); }

	getCategorizedActions(contextOnly = false, preferLeftPane = false) {
		const categories = [
			{
				id: 'translation', title: this.t('catTranslationTitle'), subtitle: this.t('catTranslationSub'), columns: 3,
				items: [
					{ key: 'translatePersian', title: this.t('act_translatePersian'), icon: '🇮🇷', fn: () => this.translateAndInsertCallout('fa', preferLeftPane) },
					{ key: 'translateArabic', title: this.t('act_translateArabic'), icon: '🇸🇦', fn: () => this.translateAndInsertCallout('ar', preferLeftPane) },
					{ key: 'translateEnglish', title: this.t('act_translateEnglish'), icon: '🇬🇧', fn: () => this.translateAndInsertCallout('en', preferLeftPane) }
				]
			},
			{
				id: 'analysis', title: this.t('catAnalysisTitle'), subtitle: this.t('catAnalysisSub'), columns: 2,
				items: [
					{ key: 'summarize', title: this.t('act_summarize'), icon: '📝', fn: () => this.summarizeAndSuggest(preferLeftPane) },
					{ key: 'explain', title: this.t('act_explain'), icon: '💡', fn: () => this.processTextAction('explain', preferLeftPane) },
					{ key: 'keypoints', title: this.t('act_keypoints'), icon: '📌', fn: () => this.processTextAction('keypoints', preferLeftPane) },
					{ key: 'sources', title: this.t('act_sources'), icon: '🔎', fn: () => this.findSources(preferLeftPane) }
				]
			},
			{
				id: 'writing', title: this.t('catWritingTitle'), subtitle: this.t('catWritingSub'), columns: 2,
				items: [
					{ key: 'templateTransform', title: this.t('act_templateTransform'), icon: '📐', fn: () => this.transformWithTemplate(preferLeftPane) },
					{ key: 'organize', title: this.t('act_organize'), icon: '🪄', fn: () => this.processTextAction('organize', preferLeftPane) },
					{ key: 'rewrite', title: this.t('act_rewrite'), icon: '✒️', fn: () => this.processTextAction('rewrite', preferLeftPane) },
					{ key: 'formal', title: this.t('act_formal'), icon: '📖', fn: () => this.processTextAction('formal', preferLeftPane) },
					{ key: 'tashkeel', title: this.t('act_tashkeel'), icon: '🔤', fn: () => this.addDiacritics(preferLeftPane) },
					{ key: 'titles', title: this.t('act_titles'), icon: '🏷️', fn: () => this.generateTitlesAndHashtags(preferLeftPane) }
				]
			},
			{
				id: 'metadata', title: this.t('catMetadataTitle'), subtitle: this.t('catMetadataSub'), columns: 2,
				items: [
					{ key: 'paginateNote', title: this.t('act_paginateNote'), icon: '📑', fn: () => this.openPaginationTool(preferLeftPane) },
					{ key: 'exportNote', title: this.t('act_exportNote'), icon: '📤', fn: () => this.openExportPrintTool('export') },
					{ key: 'printNote', title: this.t('act_printNote'), icon: '🖨️', fn: () => this.openExportPrintTool('print') },
					{ key: 'date', title: this.t('act_date'), icon: '📅', fn: () => this.insertShamsiMiladiDate(null, preferLeftPane) },
					{ key: 'inlinePrompts', title: this.t('act_inlinePrompts'), icon: '▶️', fn: () => this.runInlinePrompts(preferLeftPane) }
				]
			},
			{
				id: 'search', title: this.t('catSearchTitle'), subtitle: this.t('catSearchSub'), columns: 2,
				items: [
					{ key: 'searchNote', title: this.t('act_searchNote'), icon: '📄', fn: () => preferLeftPane ? this.showInLeftPane({ kind: 'search', scope: 'note', title: this.t('searchNoteTitle') }) : new ContentSearchModal(this.app, this, 'note').open() },
					{ key: 'searchVault', title: this.t('act_searchVault'), icon: '🗂️', fn: () => preferLeftPane ? this.showInLeftPane({ kind: 'search', scope: 'vault', title: this.t('searchVaultTitle') }) : new ContentSearchModal(this.app, this, 'vault').open() }
				]
			}
		];
		const customItems = [];
		this.settings.customActions.forEach(action => {
			if (action.name && ((action.prompts && action.prompts.some(p => p && p.trim())) || action.prompt)) {
				customItems.push({ customAction: action, title: action.name, icon: '✨', fn: () => this.runCustomAction(action, preferLeftPane) });
			}
		});
		if (customItems.length > 0) categories.push({ id: 'custom', title: this.t('catCustomTitle'), subtitle: this.t('catCustomSub'), columns: 2, items: customItems });
		if (!contextOnly) return categories;
		return categories.map(cat => Object.assign({}, cat, {
			items: cat.items.filter(item => item.customAction ? item.customAction.showInContextMenu !== false : this.settings.contextActions[item.key] !== false)
		})).filter(cat => cat.items.length > 0);
	}

	getAssistantActions(contextOnly = false, preferLeftPane = false) {
		const flat = [];
		this.getCategorizedActions(contextOnly, preferLeftPane).forEach(cat => cat.items.forEach(item => flat.push({ key: item.key, customAction: item.customAction, title: (item.icon ? item.icon + ' ' : '') + item.title, fn: item.fn })));
		return flat;
	}

	openExportPrintTool(mode = 'export') {
		const activeView = this.getTargetMarkdownView();
		if (!activeView) { new Notice(this.t('noticeNoNote')); return; }
		const editor = activeView.editor;
		const text = editor ? editor.getValue() : '';
		const sel = editor ? (editor.getSelection() || '') : '';
		if (!text.trim() && !sel.trim()) { new Notice(this.t('noticeEmptyNote')); return; }
		new ExportPrintModal(this.app, this, { mode, activeView, file: activeView.file, text, selectedText: sel }).open();
	}

	async openPaginationTool(preferLeftPane = false) {
		const activeView = this.getTargetMarkdownView();
		if (!activeView) { new Notice(this.t('noticeNoNote')); return; }
		const editor = activeView.editor;
		const resolved = this.resolveTargetText(editor);
		if (resolved.emptySelectionError) { new Notice(this.t('noticeNoSelection')); return; }
		if (!resolved.text || !resolved.text.trim()) { new Notice(this.t('noticeEmptyNote')); return; }
		if (preferLeftPane) await this.showInLeftPane({ kind: 'paginate', title: this.t('pagModalTitle'), isSelection: resolved.isSelection, selectedText: resolved.text, selectionFrom: resolved.selectionFrom, selectionTo: resolved.selectionTo, editor, activeView });
		else new PaginationModal(this.app, this, editor, resolved.isSelection, resolved.text, resolved.selectionFrom, resolved.selectionTo).open();
	}

	async regenerateSingleTitle(noteContent, existingTitles = []) {
		const lang = this.getLang();
		const langName = lang === 'en' ? 'English' : (lang === 'ar' ? 'Arabic' : 'Persian');
		const avoid = existingTitles.filter(Boolean).map(x => '- ' + x).join('\n');
		const prompt = [
			'Suggest ONE fresh, distinct, compelling title in ' + langName + ' for the text below.',
			'Do NOT repeat or closely paraphrase any of these existing titles:',
			avoid || '(none)',
			'Return ONLY the single new title line with no numbering, quotes, or extra explanation.',
			'',
			String(noteContent || '').slice(0, 12000)
		].join('\n');
		const res = await this.callUniversalAI(prompt, { label: this.t('act_titles') });
		return String(res || '').split('\n')[0].replace(/^[\d۱-۹]+[\.\-\)]\s*/, '').replace(/["'*#]/g, '').trim();
	}

	async regenerateTitlesOnly(noteContent, existingTitles = []) {
		const lang = this.getLang();
		const langName = lang === 'en' ? 'English' : (lang === 'ar' ? 'Arabic' : 'Persian');
		const avoid = existingTitles.filter(Boolean).map(x => '- ' + x).join('\n');
		const prompt = [
			'Suggest exactly 3 fresh, distinct titles in ' + langName + ' for the text below.',
			'Avoid repeating these previous titles:',
			avoid || '(none)',
			'Return ONLY valid JSON: {"titles": ["Title 1", "Title 2", "Title 3"]}',
			'',
			String(noteContent || '').slice(0, 12000)
		].join('\n');
		const res = await this.callUniversalAI(prompt, { label: this.t('btnRefreshAllTitles') });
		return this.parseJsonResponse(res).titles.map(x => String(x || '').replace(/^[\d۱-۹]+[\.\-\)]\s*/, '').replace(/["'*]/g, '').trim()).filter(Boolean).slice(0, 3);
	}

	async regenerateHashtagsOnly(noteContent, count, _isSelection = false) {
		const lang = this.getLang();
		const detectedLangs = detectNoteLanguages(noteContent, lang);
		const langDirective = buildMultilingualHashtagDirective(detectedLangs, lang);
		const prompt = [
			'Generate exactly ' + count + ' modern, high-signal Obsidian hashtags for the text below.',
			'Rules: ~30% broad domain tags, ~50% specific topical tags, ~20% conceptual/nested tags (#parent/child where fitting).',
			'All hashtags MUST be on ONE single line separated by a single space. Use underscores (_) for multi-word tags. No generic filler tags (#note, #text, #یادداشت, #متن).',
			langDirective,
			'Return ONLY the single line of hashtags with zero extra text.',
			'',
			String(noteContent || '').slice(0, 14000)
		].filter(Boolean).join('\n');
		const res = await this.callUniversalAI(prompt, { label: this.t('btnRefreshHashtags') });
		const tags = String(res || '').match(/#[\p{L}\p{N}_/-]+/gu) || [];
		return Array.from(new Set(tags)).slice(0, count).join(' ');
	}

	async findContentMatches(queryText, scope, activeView, onProgress) {
		const parsedQuery = parseContentSearchQuery(queryText);
		const targetView = activeView || this.getTargetMarkdownView();
		const files = scope === 'note' ? (targetView && targetView.file ? [targetView.file] : []) : this.app.vault.getMarkdownFiles();
		if (!parsedQuery.groups.length) return [];
		const results = [];
		for (let start = 0; start < files.length; start += 6) {
			const batch = files.slice(start, start + 6);
			const indexed = await Promise.all(batch.map(async file => {
				const isActive = targetView && targetView.file && targetView.file.path === file.path;
				if (isActive) return { file, blocks: splitSearchBlocks(targetView.editor.getValue()) };
				const cached = this.searchIndex.get(file.path);
				if (cached && cached.mtime === file.stat.mtime) return { file, blocks: cached.blocks };
				const blocks = splitSearchBlocks(await this.app.vault.cachedRead(file));
				if (blocks.length <= 20000) { this.searchIndex.set(file.path, { mtime: file.stat.mtime, blocks }); while (this.searchIndex.size > 80) this.searchIndex.delete(this.searchIndex.keys().next().value); }
				return { file, blocks };
			}));
			for (const doc of indexed) for (const block of doc.blocks) { const score = scoreSearchBlock(parsedQuery, block); if (score > 0) results.push({ file: doc.file, line: block.line, text: block.text, score }); }
			if (onProgress) onProgress(Math.min(start + batch.length, files.length), files.length);
			await new Promise(r => window.setTimeout(r, 0));
		}
		return results.sort((a, b) => b.score - a.score || a.file.path.localeCompare(b.file.path) || a.line - b.line);
	}

	getHijriFormatted(offsetDays = null) {
		const lang = this.getLang();
		const rawOff = offsetDays !== null ? offsetDays : this.settings.hijriOffsetDays;
		const off = [-1, 0, 1].includes(Number(rawOff)) ? Number(rawOff) : 0;
		const hijriDate = new Date(Date.now() + off * 86400000);
		try { return new Intl.DateTimeFormat(lang === 'en' ? 'en-US-u-ca-islamic' : (lang === 'ar' ? 'ar-SA-u-ca-islamic' : 'fa-IR-u-ca-islamic'), { year: 'numeric', month: 'long', day: 'numeric' }).format(hijriDate); } catch (e) { return ''; }
	}

	getFormattedDateLine() {
		const now = new Date(), lang = this.getLang();
		const pad2 = n => String(n).padStart(2, '0');
		const toLocDigits = s => lang === 'fa' ? String(s).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]) : (lang === 'ar' ? String(s).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]) : String(s));
		let weekday = '', shamsi = '', miladi = '', hijri = '';
		try { weekday = new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR-u-ca-persian' : (lang === 'ar' ? 'ar-SA' : 'en-US'), { weekday: 'long' }).format(now); } catch (e) { weekday = ''; }
		try {
			const sParts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(now);
			const sDay = (sParts.find(p => p.type === 'day') || {}).value || '';
			const sMonth = (sParts.find(p => p.type === 'month') || {}).value || '';
			const sYear = (sParts.find(p => p.type === 'year') || {}).value || '';
			shamsi = [sDay, sMonth, sYear].filter(Boolean).join(' ');
		} catch (e) { shamsi = now.toLocaleDateString('fa-IR'); }
		try { miladi = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }).format(now); } catch (e) { miladi = now.toISOString().split('T')[0]; }
		hijri = this.getHijriFormatted();
		const tFmt = (this.settings.timeFormatTemplate || 'HH:mm').trim() || 'HH:mm';
		const h24 = now.getHours();
		const h12 = h24 % 12 || 12;
		const ampm = lang === 'fa' ? (h24 < 12 ? 'ق.ظ' : 'ب.ظ') : (lang === 'ar' ? (h24 < 12 ? 'ص' : 'م') : (h24 < 12 ? 'AM' : 'PM'));
		let timeStr = tFmt
			.replace(/HH/g, pad2(h24))
			.replace(/H/g, String(h24))
			.replace(/hh/g, pad2(h12))
			.replace(/h/g, String(h12))
			.replace(/mm/g, pad2(now.getMinutes()))
			.replace(/ss/g, pad2(now.getSeconds()))
			.replace(/A/g, ampm);
		timeStr = toLocDigits(timeStr);
		const template = this.settings.dateFormatTemplate || getDefaultMeta(lang).dateFormatTemplate;
		const dt = Object.assign({}, DEFAULT_SETTINGS.dateTypes, this.settings.dateTypes || {});
		const hasTimeVar = template.includes('{{time}}');
		const vals = { weekday, shamsi: dt.shamsi ? shamsi : '', miladi: dt.miladi ? miladi : '', hijri: dt.hijri ? hijri : '', time: dt.time ? timeStr : '' };
		let formatted = template;
		Object.keys(vals).forEach(k => { formatted = formatted.split('{{' + k + '}}').join(vals[k]); });
		if (!dt.miladi) formatted = formatted.replace(/\|\s*\*\*(?:میلادی|Persian|الميلادي|Gregorian):\*\*\s*/g, '| ').replace(/\*\*(?:میلادی|Gregorian|الميلادي):\*\*\s*\|/g, '|');
		if (!dt.hijri) formatted = formatted.replace(/\|\s*\*\*(?:قمری|Hijri|الهجري):\*\*\s*/g, '| ').replace(/\*\*(?:قمری|Hijri|الهجري):\*\*\s*\|/g, '|');
		formatted = formatted.replace(/\s*\|\s*\|\s*/g, ' | ').replace(/^\s*\|\s*/, '').replace(/\s*\|\s*$/, '').replace(/[،,]\s*$/, '').trim();
		if (dt.time && !hasTimeVar && timeStr) {
			const timeLbl = lang === 'fa' ? 'ساعت ' : (lang === 'ar' ? 'الساعة ' : '');
			const boldTime = `**${timeLbl}${timeStr}**`;
			formatted = formatted ? (formatted + ' | ' + boldTime) : boldTime;
		}
		return formatted;
	}

	applyDateInsertion(editor, dateLine, position = 'top', cursorPos = null) {
		const clean = String(dateLine || '').trim();
		if (!editor || !clean) return;
		if (position === 'cursor') {
			const sel = editor.getSelection();
			if (sel && sel.length > 0) {
				editor.replaceSelection(clean);
			} else {
				const pos = cursorPos || editor.getCursor();
				editor.replaceRange(clean, pos, pos);
			}
			new Notice(this.t('noticeDateInserted'));
			return;
		}
		if (position === 'bottom') {
			editor.setValue(editor.getValue().trimEnd() + '\n\n' + clean + '\n');
			new Notice(this.t('noticeDateInserted'));
			return;
		}
		const cur = editor.getValue();
		if (cur.startsWith('---\n') && cur.indexOf('\n---\n', 4) !== -1) {
			const end = cur.indexOf('\n---\n', 4);
			editor.setValue(cur.slice(0, end + 5) + '\n' + clean + '\n\n' + cur.slice(end + 5).replace(/^\n+/, ''));
		} else {
			editor.setValue(clean + '\n\n' + cur);
		}
		new Notice(this.t('noticeDateInserted'));
	}

	insertShamsiMiladiDate(editorInstance, _preferLeftPane = false) {
		let editor = editorInstance, activeView = null;
		if (!editor) { activeView = this.getTargetMarkdownView(); if (!activeView) { new Notice(this.t('noticeNoNote')); return; } editor = activeView.editor; }
		if (!Object.values(this.settings.dateTypes || DEFAULT_SETTINGS.dateTypes).some(Boolean)) return;
		const dateLine = this.getFormattedDateLine();
		const cursorPos = editor.getCursor();
		new DateInsertModal(this.app, this, editor, dateLine, cursorPos).open();
	}

	validateSetup() {
		const activeView = this.getTargetMarkdownView();
		if (!activeView) { new Notice(this.t('noticeNoNote')); return null; }
		const content = activeView.editor.getValue();
		if (!content || !content.trim()) { new Notice(this.t('noticeEmptyNote')); return null; }
		const isLocal = this.settings.baseUrl.includes('localhost') || this.settings.baseUrl.includes('127.0.0.1');
		if (!isLocal && (!this.settings.apiKey || !this.settings.apiKey.trim())) { new Notice(this.t('noticeNoApiKey')); return null; }
		return { activeView, editor: activeView.editor, content };
	}

	formatWithH2Heading(title, bodyText) {
		const cleanTitle = String(title || PLUGIN_BRAND_NAME).replace(/^#+\s*/, '').trim(), cleanBody = String(bodyText || '').trim();
		return !cleanBody ? '' : (cleanBody.startsWith('## ') ? cleanBody : ('## ' + cleanTitle + '\n\n' + cleanBody));
	}

	stripMarkdownFence(rawText) {
		const trimmed = String(rawText || '').trim(), m = trimmed.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i);
		return m ? m[1].trim() : trimmed;
	}

	/* ================= عملیات‌های یکپارچه درج و جایگزینی (۷ گزینه استاندارد) ================= */
	prependBlockToEditor(editor, blockText) {
		const clean = String(blockText || '').trim(); if (!clean) return;
		const cur = editor.getValue();
		if (cur.startsWith('---\n') && cur.indexOf('\n---\n', 4) !== -1) {
			const end = cur.indexOf('\n---\n', 4);
			editor.setValue(cur.slice(0, end + 5) + '\n' + clean + '\n\n---\n\n' + cur.slice(end + 5).replace(/^\n+/, ''));
			return;
		}
		editor.setValue(clean + '\n\n---\n\n' + cur);
	}

	appendBlockToEditor(editor, blockText) {
		const clean = String(blockText || '').trim(); if (!clean) return;
		editor.setValue(editor.getValue().trimEnd() + '\n\n---\n\n' + clean + '\n');
	}

	replaceTargetInEditor(editor, newText, isSelection, sourceText, selectionFrom, selectionTo) {
		const val = String(newText || '').trim(); if (!val) return;
		if (isSelection) {
			if (selectionFrom && selectionTo && (!sourceText || editor.getRange(selectionFrom, selectionTo) === sourceText)) {
				editor.replaceRange(val, selectionFrom, selectionTo);
				return;
			}
			if (editor.getSelection() && editor.getSelection().trim()) {
				editor.replaceSelection(val);
				return;
			}
		}
		editor.setValue(val);
	}

	formatCalloutTitle(rawTitle, fallback = PLUGIN_BRAND_NAME) {
		const cleaned = String(rawTitle || '').replace(/^#+\s*/, '').replace(/\s+/g, ' ').trim();
		const base = cleaned || String(fallback || PLUGIN_BRAND_NAME).replace(/^#+\s*/, '').replace(/\s+/g, ' ').trim() || PLUGIN_BRAND_NAME;
		return base.length > 140 ? (base.slice(0, 139).trim() + '…') : base;
	}

	insertBlockAtCursor(editor, block) {
		if (!editor) return false;
		const cursor = editor.somethingSelected() ? editor.getCursor('to') : editor.getCursor();
		const lineText = editor.getLine(cursor.line) || '';
		const before = lineText.slice(0, cursor.ch);
		const after = lineText.slice(cursor.ch);
		const prevLine = cursor.line > 0 ? (editor.getLine(cursor.line - 1) || '') : '';
		const nextLine = cursor.line < editor.lastLine() ? (editor.getLine(cursor.line + 1) || '') : '';
		let prefix = '';
		if (before.trim().length > 0) prefix = '\n\n';
		else if (cursor.line > 0 && prevLine.trim().length > 0) prefix = '\n';
		let suffix = '';
		if (after.trim().length > 0) suffix = '\n\n';
		else if (cursor.line < editor.lastLine() && nextLine.trim().length > 0) suffix = '\n';
		else if (cursor.line === editor.lastLine()) suffix = '\n';
		const insertion = prefix + String(block || '').trim() + suffix;
		editor.replaceRange(insertion, cursor, cursor);
		const insertedLines = insertion.split('\n');
		const endLine = cursor.line + insertedLines.length - 1;
		const endCh = insertedLines.length === 1 ? (cursor.ch + insertedLines[0].length) : insertedLines[insertedLines.length - 1].length;
		try { editor.setCursor({ line: endLine, ch: endCh }); } catch (_e) {}
		return true;
	}

	insertTranslationBlockIntoEditor(editor, translatedText, targetLanguage, isSelection, selectedText, selectionFrom, selectionTo) {
		const calloutType = (this.settings.translationCalloutType || 'quote').trim();
		const calloutTitle = this.formatCalloutTitle(targetLanguage, PLUGIN_BRAND_NAME);
		const block = '> [!' + calloutType + ']+ ' + calloutTitle + '\n' + translatedText.trim().split('\n').map(l => '> ' + l).join('\n');
		this.insertBlockAtCursor(editor, block);
	}

	insertSummaryIntoEditor(editor, finalSummary, asCallout) {
		const cleanText = (finalSummary || '').trim(); if (!cleanText) return;
		const heading = this.settings.summaryHeading || getDefaultMeta(this.getLang()).summaryHeading;
		const summaryBlock = asCallout
			? ('## ' + heading.replace(/^#+\s*/, '') + '\n\n> [!abstract]+ ' + heading.replace(/^#+\s*/, '') + '\n' + cleanText.split('\n').map(l => '> ' + l).join('\n') + '\n\n---\n\n')
			: (heading + '\n\n' + cleanText + '\n\n---\n\n');
		let cur = editor.getValue(), datePrefix = '';
		if (this.settings.autoAddDateWithSummary) { const dl = this.getFormattedDateLine(); if (!cur.slice(0, 300).includes(dl)) datePrefix = dl + '\n\n'; }
		if (cur.startsWith('---\n') && cur.indexOf('\n---\n', 4) !== -1) {
			const end = cur.indexOf('\n---\n', 4);
			editor.setValue(cur.slice(0, end + 5) + '\n' + datePrefix + summaryBlock + cur.slice(end + 5).replace(/^\n+/, ''));
			return;
		}
		editor.setValue(datePrefix + summaryBlock + cur);
	}

	insertResultAsCalloutOrFootnote(editor, text, mode, actionType, actionTitle, isSelection, sourceText, selectionFrom, selectionTo, targetLanguage = '') {
		const body = String(text || '').trim(); if (!body) return false;
		const calloutType = actionType === 'summary' ? 'abstract' : (actionType === 'translate' ? ((this.settings.translationCalloutType || 'quote').trim()) : 'info');
		const calloutTitle = this.formatCalloutTitle(actionTitle || targetLanguage, PLUGIN_BRAND_NAME);
		if (mode === 'callout') {
			const block = '> [!' + calloutType + ']+ ' + calloutTitle + '\n' + body.split('\n').map(l => '> ' + l).join('\n');
			return this.insertBlockAtCursor(editor, block);
		}
		const fpMap = { sources: 'source', explain: 'explanation', summary: 'summary', translate: 'translation', keypoints: 'keypoints' };
		const fp = fpMap[actionType] || 'ai';
		const selected = isSelection ? sourceText : '';
		let validSel = isSelection;
		if (validSel && selectionFrom && selectionTo && sourceText && editor.getRange(selectionFrom, selectionTo) !== sourceText) validSel = false;

		let idx = 1; while (new RegExp('\\[\\^' + fp + '-' + idx + '\\]').test(editor.getValue())) idx++;
		const replacement = (validSel && selected ? selected : '') + '[^' + fp + '-' + idx + ']';
		const lines = body.split('\n');
		const suffix = '\n\n[^' + fp + '-' + idx + ']: ' + lines[0] + (lines.length > 1 ? '\n    ' + lines.slice(1).join('\n    ') : '') + '\n';
		if (validSel && selectionFrom && selectionTo) editor.replaceRange(replacement, selectionFrom, selectionTo);
		else if (replacement) { const last = editor.lastLine(); editor.replaceRange(' ' + replacement, { line: last, ch: editor.getLine(last).length }); }
		if (suffix) { const last = editor.lastLine(); editor.replaceRange(suffix, { line: last, ch: editor.getLine(last).length }); }
		return true;
	}

	async translateAndInsertCallout(targetLangCode, preferLeftPane = false) {
		const setup = this.validateSetup(); if (!setup) return;
		const resolved = this.resolveTargetText(setup.editor);
		if (resolved.emptySelectionError) { new Notice(this.t('noticeNoSelection')); return; }
		const targetLanguage = getDefaultMeta(this.getLang()).targetLangs[targetLangCode] || targetLangCode;
		const title = this.t(targetLangCode === 'fa' ? 'act_translatePersian' : (targetLangCode === 'ar' ? 'act_translateArabic' : 'act_translateEnglish'));
		try {
			const translatedText = await this.callUniversalAI((this.settings.translatePrompt || getDefaultPrompts(this.getLang()).translatePrompt).split('{{targetLang}}').join(targetLanguage) + '\n\n' + resolved.text, { label: title });
			if (translatedText) {
				const clean = translatedText.trim();
				if (preferLeftPane) await this.showInLeftPane({ kind: 'text', title, resultText: clean, isSelection: resolved.isSelection, actionType: 'translate', targetLanguage: title, sourceText: resolved.text, selectionFrom: resolved.selectionFrom, selectionTo: resolved.selectionTo, editor: setup.editor, activeView: setup.activeView });
				else new TextResultModal(this.app, this, setup.editor, title, clean, resolved.isSelection, 'translate', resolved.text, resolved.selectionFrom, resolved.selectionTo, title).open();
			}
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 9000); }
	}

	async summarizeAndSuggest(preferLeftPane = false) {
		const setup = this.validateSetup(); if (!setup) return;
		const resolved = this.resolveTargetText(setup.editor);
		if (resolved.emptySelectionError) { new Notice(this.t('noticeNoSelection')); return; }
		try {
			const res = await this.callUniversalAI((this.settings.summaryPrompt || getDefaultPrompts(this.getLang()).summaryPrompt) + '\n\n' + resolved.text, { label: this.t('act_summarize') });
			if (res) {
				if (preferLeftPane) await this.showInLeftPane({ kind: 'summary', title: this.t('summaryModalTitle'), resultText: res.trim(), isSelection: resolved.isSelection, actionType: 'summary', sourceText: resolved.text, selectionFrom: resolved.selectionFrom, selectionTo: resolved.selectionTo, editor: setup.editor, activeView: setup.activeView });
				else new SummaryPreviewModal(this.app, this, setup.editor, res.trim(), setup.activeView, resolved.isSelection, resolved.text, resolved.selectionFrom, resolved.selectionTo).open();
			}
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 9000); }
	}

	async processTextAction(actionType, preferLeftPane = false) {
		const setup = this.validateSetup(); if (!setup) return;
		const resolved = this.resolveTargetText(setup.editor);
		if (resolved.emptySelectionError) { new Notice(this.t('noticeNoSelection')); return; }
		const def = getDefaultPrompts(this.getLang());
		const tpl = { organize: this.settings.organizePrompt || def.organizePrompt, rewrite: this.settings.rewritePrompt || def.rewritePrompt, formal: this.settings.formalTonePrompt || def.formalTonePrompt, keypoints: this.settings.keypointsPrompt || def.keypointsPrompt, explain: this.settings.explainPrompt || def.explainPrompt }[actionType] || '';
		const title = this.t('act_' + actionType);
		try {
			const res = await this.callUniversalAI(tpl.includes('{{text}}') ? tpl.split('{{text}}').join(resolved.text) : tpl + '\n\n' + resolved.text, { label: title });
			if (res) {
				if (preferLeftPane) await this.showInLeftPane({ kind: 'text', title, resultText: res.trim(), isSelection: resolved.isSelection, actionType, sourceText: resolved.text, selectionFrom: resolved.selectionFrom, selectionTo: resolved.selectionTo, editor: setup.editor, activeView: setup.activeView });
				else new TextResultModal(this.app, this, setup.editor, title, res.trim(), resolved.isSelection, actionType, resolved.text, resolved.selectionFrom, resolved.selectionTo).open();
			}
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 9000); }
	}

	async transformWithTemplate(preferLeftPane = false) {
		const setup = this.validateSetup(); if (!setup) return;
		const templateSample = (this.settings.templateSampleContent || '').trim();
		if (!templateSample) { new Notice(this.t('noticeNoTemplate'), 8000); return; }
		const resolved = this.resolveTargetText(setup.editor);
		if (resolved.emptySelectionError) { new Notice(this.t('noticeNoSelection')); return; }
		const title = this.t('act_templateTransform') + (this.settings.templateSampleName ? ' (' + this.settings.templateSampleName + ')' : '');
		try {
			const tpl = this.settings.templateTransformPrompt || getDefaultPrompts(this.getLang()).templateTransformPrompt;
			let full = tpl.split('{{template}}').join(templateSample).split('{{text}}').join(resolved.text);
			if (!tpl.includes('{{template}}')) full += '\n\n=== TEMPLATE ===\n' + templateSample;
			if (!tpl.includes('{{text}}')) full += '\n\n=== RAW TEXT ===\n' + resolved.text;
			const raw = await this.callUniversalAI(full, { label: title });
			if (raw) {
				const clean = this.stripMarkdownFence(raw);
				if (preferLeftPane) await this.showInLeftPane({ kind: 'text', title, resultText: clean, isSelection: resolved.isSelection, actionType: 'templateTransform', sourceText: resolved.text, selectionFrom: resolved.selectionFrom, selectionTo: resolved.selectionTo, editor: setup.editor, activeView: setup.activeView });
				else new TextResultModal(this.app, this, setup.editor, title, clean, resolved.isSelection, 'templateTransform', resolved.text, resolved.selectionFrom, resolved.selectionTo).open();
			}
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 9000); }
	}

	async applyPromptAction(promptTemplate, title, actionType, preferLeftPane = false) {
		const setup = this.validateSetup(); if (!setup) return;
		const resolved = this.resolveTargetText(setup.editor);
		if (resolved.emptySelectionError) { new Notice(this.t('noticeNoSelection')); return; }
		try {
			const res = await this.callUniversalAI((promptTemplate || '').includes('{{text}}') ? promptTemplate.split('{{text}}').join(resolved.text) : promptTemplate + '\n\n' + resolved.text, { label: title });
			if (res) {
				if (preferLeftPane) await this.showInLeftPane({ kind: 'text', title, resultText: res.trim(), isSelection: resolved.isSelection, actionType, sourceText: resolved.text, selectionFrom: resolved.selectionFrom, selectionTo: resolved.selectionTo, editor: setup.editor, activeView: setup.activeView });
				else new TextResultModal(this.app, this, setup.editor, title, res.trim(), resolved.isSelection, actionType, resolved.text, resolved.selectionFrom, resolved.selectionTo).open();
			}
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 9000); }
	}

	async addDiacritics(preferLeftPane = false) { return this.applyPromptAction(this.settings.tashkeelPrompt || getDefaultPrompts(this.getLang()).tashkeelPrompt, this.t('act_tashkeel'), 'tashkeel', preferLeftPane); }
	async findSources(preferLeftPane = false) { return this.applyPromptAction(this.settings.sourcePrompt || getDefaultPrompts(this.getLang()).sourcePrompt, this.t('act_sources'), 'sources', preferLeftPane); }

	async runCustomAction(action, preferLeftPane = false) {
		const setup = this.validateSetup(); if (!setup) return;
		const resolved = this.resolveTargetText(setup.editor);
		if (resolved.emptySelectionError) { new Notice(this.t('noticeNoSelection')); return; }
		const prompts = Array.isArray(action.prompts) ? action.prompts.filter(p => p && p.trim()) : (action.prompt ? [action.prompt] : []);
		if (!prompts.length) return;
		const title = action.name || 'Custom Action';
		try {
			let result = resolved.text;
			for (let i = 0; i < prompts.length; i++) result = await this.callUniversalAI(prompts[i].includes('{{text}}') ? prompts[i].split('{{text}}').join(result) : prompts[i] + '\n\n' + result, { label: title, totalSteps: prompts.length, stepIndex: i });
			if (preferLeftPane) await this.showInLeftPane({ kind: 'text', title, resultText: result.trim(), isSelection: resolved.isSelection, actionType: 'custom', sourceText: resolved.text, selectionFrom: resolved.selectionFrom, selectionTo: resolved.selectionTo, editor: setup.editor, activeView: setup.activeView });
			else new TextResultModal(this.app, this, setup.editor, title, result.trim(), resolved.isSelection, 'custom', resolved.text, resolved.selectionFrom, resolved.selectionTo).open();
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 9000); }
	}

	async runInlinePrompts(preferLeftPane = false) {
		const setup = this.validateSetup(); if (!setup) return;
		const resolved = this.resolveTargetText(setup.editor);
		if (resolved.emptySelectionError) { new Notice(this.t('noticeNoSelection')); return; }
		const targetText = resolved.text;
		const baseOffset = (resolved.isSelection && resolved.selectionFrom) ? setup.editor.posToOffset(resolved.selectionFrom) : 0;
		const matches = Array.from(targetText.matchAll(/%%ai:\s*([\s\S]*?)%%/g));
		if (!matches.length) { new Notice('%%ai: ... %% not found.'); return; }
		try {
			const context = targetText.replace(/%%ai:\s*[\s\S]*?%%/g, '').trim(), replacements = [];
			for (let i = 0; i < matches.length; i++) {
				const instr = matches[i][1].trim(); if (!instr) continue;
				const text = await this.callUniversalAI(instr.includes('{{text}}') ? instr.split('{{text}}').join(context) : instr + '\n\n' + context, { label: this.t('act_inlinePrompts'), totalSteps: matches.length, stepIndex: i });
				replacements.push({ instruction: instr, start: baseOffset + matches[i].index, end: baseOffset + matches[i].index + matches[i][0].length, text });
			}
			for (const r of replacements.slice().reverse()) setup.editor.replaceRange(r.text.trim(), setup.editor.offsetToPos(r.start), setup.editor.offsetToPos(r.end));
			if (preferLeftPane) await this.showInLeftPane({ kind: 'text', title: this.t('act_inlinePrompts'), resultText: replacements.map((r, i) => '### ' + (i + 1) + '. ' + r.instruction + '\n\n' + r.text.trim()).join('\n\n---\n\n'), isSelection: resolved.isSelection, actionType: 'inlinePrompts', editor: setup.editor, activeView: setup.activeView });
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 9000); }
	}

	async sendChatMessageWithNoteContext(userQuestion, explicitScope = null, capturedContext = null) {
		const isLocal = this.settings.baseUrl.includes('localhost') || this.settings.baseUrl.includes('127.0.0.1');
		if (!isLocal && (!this.settings.apiKey || !this.settings.apiKey.trim())) throw new Error(this.t('noticeNoApiKey'));
		const targetView = this.getTargetMarkdownView();
		let noteContext = '', noteTitle = this.t('noActiveNote'), isSelection = false;
		if (capturedContext && typeof capturedContext.text === 'string' && capturedContext.text.trim()) {
			noteTitle = capturedContext.noteTitle || noteTitle;
			noteContext = capturedContext.text.trim();
			isSelection = !!capturedContext.isSelection;
		} else if (targetView && targetView.editor) {
			noteTitle = targetView.file ? targetView.file.basename : noteTitle;
			const resolved = this.resolveTargetText(targetView.editor, explicitScope);
			if (resolved.emptySelectionError) throw new Error(this.t('noticeNoSelection'));
			noteContext = (resolved.text || '').trim();
			isSelection = resolved.isSelection;
		}
		const recentTurns = this.chatHistory.slice(-8).map(turn => (turn.role === 'user' ? 'User: ' : 'Assistant: ') + turn.content).join('\n\n');
		const contextHeader = isSelection ? 'Selected Text Excerpt (answer strictly based on this selection):' : 'Full Note Content:';
		const uiLang = this.getLang();
		const respLangMode = (capturedContext && capturedContext.responseLanguageMode) || this.settings.chatResponseLanguageMode || 'plugin';
		const langNames = { fa: 'Persian (فارسی)', ar: 'Arabic (العربية)', en: 'English' };
		let respLangDirective = '';
		if (respLangMode === 'note' && noteContext) {
			const detectedLangs = detectNoteLanguages(noteContext, uiLang);
			const primaryNoteLang = detectedLangs.includes('ar') && !detectedLangs.includes('fa')
				? 'ar'
				: (detectedLangs.includes('en') && !detectedLangs.includes('fa') && !detectedLangs.includes('ar')
					? 'en'
					: (detectedLangs[0] || uiLang));
			const targetName = langNames[primaryNoteLang] || primaryNoteLang;
			respLangDirective = 'CRITICAL RESPONSE LANGUAGE OVERRIDE: Ignore any prior instruction to reply in the plugin UI language. '
				+ 'Respond strictly in the language of the provided Note Content / Selected Text (detected primary language: ' + targetName + '). '
				+ 'Write your entire answer naturally and fluently in ' + targetName + '.';
		} else {
			const targetName = langNames[uiLang] || 'Persian (فارسی)';
			respLangDirective = 'Response Language Requirement: Write your entire response in ' + targetName + ' (matching the plugin interface language), regardless of the language of the note or prior turns.';
		}
		const defaultConstraintsBlock = this.t('chatConstraintsLead') + '\n' + CHAT_ACADEMIC_CONSTRAINTS.map(c => '- ' + (c[uiLang] || c.fa)).join('\n');
		const fullPrompt = [
			this.settings.chatSystemPrompt || getDefaultPrompts(uiLang).chatSystemPrompt,
			'', 'Note Title: ' + noteTitle,
			noteContext ? (contextHeader + '\n"""\n' + noteContext.slice(0, 28000) + '\n"""') : '(No active note content.)',
			recentTurns ? ('\nRecent Chat History:\n' + recentTurns) : '',
			'\nUser Question:\n' + userQuestion,
			'\n' + defaultConstraintsBlock,
			'\n' + respLangDirective
		].filter(Boolean).join('\n');
		return await this.callUniversalAI(fullPrompt, { label: this.t('chatTaskLabel') });
	}

	async fetchAvailableModels() {
		const format = this.settings.apiFormat || 'openai';
		const base = (this.settings.baseUrl || '').trim().replace(/\/+$/, '').replace(/\/(chat\/completions|messages|models)$/i, '');
		const apiKey = (this.settings.apiKey || '').trim(), models = [];
		let pageToken = '';
		for (let page = 0; page < 20; page++) {
			let url; const headers = { 'Content-Type': 'application/json' };
			if (format === 'gemini') url = (base || 'https://generativelanguage.googleapis.com/v1beta') + '/models?pageSize=1000' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '') + (apiKey ? '&key=' + encodeURIComponent(apiKey) : '');
			else {
				url = (base || 'https://api.openai.com/v1') + '/models';
				if (format === 'anthropic') { headers['x-api-key'] = apiKey; headers['anthropic-version'] = '2023-06-01'; url += '?limit=100' + (pageToken ? '&after_id=' + encodeURIComponent(pageToken) : ''); }
				else if (apiKey) headers.Authorization = 'Bearer ' + apiKey;
			}
			const response = await requestUrl({ url, method: 'GET', headers, throw: false });
			if (response.status < 200 || response.status >= 300) {
				const errJson = response.json || {};
				throw new Error(String((errJson.error && errJson.error.message) || errJson.message || response.text || ('HTTP ' + response.status)).slice(0, 400));
			}
			const body = response.json || {};
			if (format === 'gemini') {
				(body.models || []).filter(m => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent')).forEach(m => models.push({ id: String(m.name || '').replace(/^models\//, ''), name: m.displayName || '', description: m.description || '', inputTokenLimit: m.inputTokenLimit || 0, outputTokenLimit: m.outputTokenLimit || 0, ownedBy: 'Google' }));
				pageToken = body.nextPageToken || '';
			} else {
				(body.data || []).forEach(m => models.push({ id: m.id, name: m.display_name || m.name || '', description: m.description || '', contextLength: m.context_length || (m.top_provider && m.top_provider.context_length) || 0, outputLimit: m.max_output_tokens || (m.top_provider && m.top_provider.max_completion_tokens) || 0, ownedBy: m.owned_by || '' }));
				pageToken = (format === 'anthropic' && body.has_more && body.last_id) ? body.last_id : '';
			}
			if (!pageToken) break;
		}
		return models.filter(m => m.id).sort((a, b) => a.id.localeCompare(b.id));
	}

	async generateTitlesAndHashtags(preferLeftPane = false) {
		const setup = this.validateSetup(); if (!setup) return;
		const resolved = this.resolveTargetText(setup.editor);
		if (resolved.emptySelectionError) { new Notice(this.t('noticeNoSelection')); return; }
		try {
			const count = this.settings.hashtagCount || '20';
			const lang = this.getLang();
			let customPrompt = (this.settings.titleHashtagPrompt || getDefaultPrompts(lang).titleHashtagPrompt).split('{{hashtagCount}}').join(count);
			// تطبیق هوشمند زبان هشتگ‌ها دقیقاً با زبان(های) واقعی متن جاری (تک‌زبانه، دوزبانه یا سه‌زبانه)
			const detectedLangs = detectNoteLanguages(resolved.text, lang);
			const langDirective = buildMultilingualHashtagDirective(detectedLangs, lang);
			if (langDirective) customPrompt += '\n' + langDirective;
			const rawResponse = await this.callUniversalAI(customPrompt + '\n\n' + resolved.text, { label: this.t('act_titles') });
			const parsedData = this.parseJsonResponse(rawResponse);
			if (preferLeftPane) {
				await this.showInLeftPane({
					kind: 'titles', title: this.t('titlesModalTitle'), titles: parsedData.titles, hashtags: parsedData.hashtags,
					isSelection: resolved.isSelection, sourceText: resolved.text,
					activeView: setup.activeView, editor: setup.editor
				});
			} else {
				new TitleHashtagModal(this.app, this, setup.activeView, setup.editor, parsedData.titles, parsedData.hashtags, resolved.isSelection, resolved.text).open();
			}
		} catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 9000); }
	}

	async renameNoteFile(activeView, newTitle) {
		const view = activeView || this.getTargetMarkdownView(), file = view && view.file ? view.file : null;
		if (!file) return;
		const safeTitle = newTitle.replace(/[\\/:*?"<>|]/g, '-').trim();
		const parentPath = (file.parent && file.parent.path !== '/') ? (file.parent.path + '/') : '';
		try { await this.app.fileManager.renameFile(file, parentPath + safeTitle + '.md'); } catch (err) { new Notice(err.message); }
	}

	insertOrReplaceH1(editor, newTitle) {
		const cur = editor.getValue();
		if (cur.startsWith('---\n') && cur.indexOf('\n---\n', 4) !== -1) {
			const end = cur.indexOf('\n---\n', 4), before = cur.slice(0, end + 5), after = cur.slice(end + 5).replace(/^\n+/, ''), lines = after.split('\n');
			if (lines[0] && lines[0].startsWith('# ')) { lines[0] = '# ' + newTitle; editor.setValue(before + '\n' + lines.join('\n')); }
			else editor.setValue(before + '\n# ' + newTitle + '\n\n' + after);
			return;
		}
		const lines = cur.split('\n');
		if (lines.length > 0 && lines[0].startsWith('# ')) { lines[0] = '# ' + newTitle; editor.setValue(lines.join('\n')); }
		else editor.setValue('# ' + newTitle + '\n\n' + cur);
	}

	insertSubtitleH2(editor, titlesList) {
		const cleanList = (titlesList || []).map(x => String(x || '').trim()).filter(Boolean);
		if (!cleanList.length) return;
		const block = cleanList.map(x => '## ' + x).join('\n'), cur = editor.getValue(), lines = cur.split('\n');
		let idx = 0;
		if (cur.startsWith('---\n') && cur.indexOf('\n---\n', 4) !== -1) idx = cur.slice(0, cur.indexOf('\n---\n', 4) + 5).split('\n').length;
		while (idx < lines.length && !lines[idx].trim()) idx++;
		if (idx < lines.length && lines[idx].startsWith('# ')) { lines.splice(idx + 1, 0, '', block); editor.setValue(lines.join('\n')); }
		else editor.setValue(block + '\n\n' + cur);
	}


	async generateInlineHashtaggedText(noteContent, count, _isSelection = false) {
		const lang = this.getLang();
		const detectedLangs = detectNoteLanguages(noteContent, lang);
		const langDirective = buildMultilingualHashtagDirective(detectedLangs, lang);
		const prompt = [
			'Apply inline Obsidian hashtagging directly inside the text below.',
			'Rules:',
			'1. Identify up to ' + count + ' key entities, places, people, organizations, or core concepts that already appear in the text.',
			'2. Convert those exact words/phrases IN PLACE into standard Obsidian hashtags (e.g., تهران -> #تهران, امیر کبیر -> #امیر_کبیر, artificial intelligence -> #artificial_intelligence).',
			'3. Use underscores (_) for multi-word hashtags with zero spaces or half-spaces inside a hashtag.',
			'4. Do NOT alter, summarize, or rewrite the rest of the text, and do NOT add a hashtag list at the end.',
			'5. Preserve all Markdown headings, links, footnotes, YAML frontmatter, and formatting.',
			langDirective,
			'Return ONLY the updated text with inline hashtags, with zero commentary.',
			'',
			String(noteContent || '')
		].filter(Boolean).join('\n');
		const res = await this.callUniversalAI(prompt, { label: this.t('btnGenerateInlineTags') });
		return String(res || '').replace(/^```[a-z]*\n?/i, '').replace(/```$/i, '').trim();
	}

	applyInlineHashtaggedText(editor, taggedText, isSelection = false, capturedSelection = '') {
		if (!editor || !taggedText) return;
		if (isSelection) {
			const liveSel = editor.getSelection();
			if (liveSel && liveSel.trim()) {
				editor.replaceSelection(taggedText);
				return;
			}
			if (capturedSelection && capturedSelection.trim()) {
				const full = editor.getValue();
				const idx = full.indexOf(capturedSelection);
				if (idx !== -1) {
					editor.setValue(full.slice(0, idx) + taggedText + full.slice(idx + capturedSelection.length));
					return;
				}
			}
		}
		editor.setValue(taggedText);
	}

	appendHashtagsToEditor(editor, hashtagLine) {
		const clean = (hashtagLine || '').replace(/\n+/g, ' ').trim();
		if (clean) editor.setValue(editor.getValue().trimEnd() + '\n\n' + clean + '\n');
	}

	addHashtagsToYaml(editor, hashtagLine) {
		const tags = Array.from(new Set((String(hashtagLine || '').match(/#[\p{L}\p{N}_/-]+/gu) || []).map(t => t.replace(/^#/, ''))));
		if (!tags.length) return;
		const yamlTags = 'tags:\n' + tags.map(t => '  - ' + t).join('\n'), cur = editor.getValue();
		if (cur.startsWith('---\n') && cur.indexOf('\n---\n', 4) !== -1) {
			const end = cur.indexOf('\n---\n', 4);
			let body = cur.slice(4, end);
			body = /^tags\s*:/m.test(body) ? body.replace(/^tags\s*:[\s\S]*?(?=\n[a-zA-Z0-9_-]+\s*:|$)/m, yamlTags) : (body.trimEnd() + '\n' + yamlTags);
			editor.setValue('---\n' + body + '\n---\n' + cur.slice(end + 5));
			return;
		}
		editor.setValue('---\n' + yamlTags + '\n---\n\n' + cur);
	}

	parseJsonResponse(rawText) {
		try {
			const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
			const f = cleaned.indexOf('{'), l = cleaned.lastIndexOf('}');
			const parsed = JSON.parse((f !== -1 && l !== -1) ? cleaned.slice(f, l + 1) : cleaned);
			return { titles: Array.isArray(parsed.titles) ? parsed.titles : ['Title 1', 'Title 2', 'Title 3'], hashtags: typeof parsed.hashtags === 'string' ? parsed.hashtags : '' };
		} catch (e) {
			const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
			return { titles: lines.filter(l => !l.includes('#') && !l.includes('{') && !l.includes('}')).slice(0, 3), hashtags: lines.find(l => l.includes('#')) || '' };
		}
	}

	/* ================= ارتباط با API + Streaming + ثبت آمار مصرف روزانه ================= */
	async callUniversalAI(prompt, meta = {}) {
		const format = this.settings.apiFormat || 'openai', modelName = (this.settings.modelName || '').trim();
		const abortController = (typeof AbortController !== 'undefined') ? new AbortController() : null;
		const trackProgress = meta.silent !== true && this.progressTracker;
		if (trackProgress) this.progressTracker.startTask({ label: meta.label || PLUGIN_BRAND_NAME, promptLength: String(prompt || '').length, modelName, totalSteps: meta.totalSteps || 1, stepIndex: meta.stepIndex || 0, abortController });

		try {
			let resObj;
			if (format === 'gemini') resObj = await this.callGeminiWithStreaming(prompt, abortController, trackProgress);
			else if (format === 'anthropic') resObj = await this.callAnthropicWithStreaming(prompt, abortController, trackProgress);
			else resObj = await this.callOpenAIWithStreaming(prompt, abortController, trackProgress);

			this.recordDailyUsage(modelName, prompt, resObj.text, resObj.usage);
			if (trackProgress && (meta.stepIndex || 0) + 1 >= (meta.totalSteps || 1)) this.progressTracker.finishTask(String(resObj.text || '').length);
			return resObj.text;
		} catch (err) {
			if (trackProgress) this.progressTracker.clear();
			throw err;
		}
	}

	async readSseStream(response, extractDelta, trackProgress) {
		const reader = response.body.getReader(), decoder = new TextDecoder('utf-8');
		let buffer = '', fullText = '', usage = null;
		while (true) {
			const { value, done } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });
			const lines = buffer.split(/\r?\n/); buffer = lines.pop() || '';
			for (const rawLine of lines) {
				const line = rawLine.trim(); if (!line.startsWith('data:')) continue;
				const dataStr = line.slice(5).trim(); if (!dataStr || dataStr === '[DONE]') continue;
				try {
					const json = JSON.parse(dataStr);
					const delta = extractDelta(json);
					if (delta) { fullText += delta; if (trackProgress) this.progressTracker.onStreamChunk(delta); }
					if (json.usage) usage = { inputTokens: json.usage.prompt_tokens || json.usage.input_tokens || 0, outputTokens: json.usage.completion_tokens || json.usage.output_tokens || 0, totalTokens: json.usage.total_tokens || 0 };
					else if (json.usageMetadata) usage = { inputTokens: json.usageMetadata.promptTokenCount || 0, outputTokens: json.usageMetadata.candidatesTokenCount || 0, totalTokens: json.usageMetadata.totalTokenCount || 0 };
				} catch (_e) {}
			}
		}
		return { text: fullText, usage };
	}

	async callOpenAIWithStreaming(prompt, abortController, trackProgress) {
		let endpoint = this.settings.baseUrl.trim().replace(/\/+$/, '');
		if (!endpoint.endsWith('/chat/completions')) endpoint += '/chat/completions';
		const headers = { 'Content-Type': 'application/json' };
		if (this.settings.apiKey && this.settings.apiKey.trim()) headers['Authorization'] = 'Bearer ' + this.settings.apiKey.trim();
		const modelName = this.settings.modelName.trim();
		const baseBody = { model: modelName, messages: [{ role: 'system', content: 'You are an expert Persian, Arabic, and English academic assistant and Obsidian editor.' }, { role: 'user', content: prompt }] };
		if (!modelName.includes('reasoner') && !modelName.startsWith('o1') && !modelName.startsWith('o3')) { const t = parseFloat(this.settings.temperature); baseBody.temperature = isNaN(t) ? 0.5 : t; }

		if (typeof fetch === 'function') {
			try {
				if (trackProgress) this.progressTracker.setStage('waiting_ttft');
				const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(Object.assign({}, baseBody, { stream: true })), signal: abortController ? abortController.signal : undefined });
				if (res.ok && res.body && typeof res.body.getReader === 'function') {
					if ((res.headers.get('content-type') || '').toLowerCase().includes('text/event-stream')) {
						const out = await this.readSseStream(res, j => (j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content) || '', trackProgress);
						if (out.text) return out;
					} else {
						const data = await res.json();
						if (data && data.choices && data.choices[0] && data.choices[0].message) {
							return { text: data.choices[0].message.content, usage: data.usage ? { inputTokens: data.usage.prompt_tokens, outputTokens: data.usage.completion_tokens, totalTokens: data.usage.total_tokens } : null };
						}
					}
				} else if (!res.ok) throw new Error('API (' + res.status + '): ' + (await res.text()).slice(0, 220));
			} catch (err) { if (err && (err.name === 'AbortError' || String(err.message || '').startsWith('API ('))) throw err; }
		}

		if (trackProgress) this.progressTracker.setStage('processing');
		const response = await requestUrl({ url: endpoint, method: 'POST', headers, body: JSON.stringify(baseBody), throw: false });
		if (response.status < 200 || response.status >= 300) throw new Error('Server (' + response.status + '): ' + ((response.json && response.json.error && response.json.error.message) || (response.text || '').slice(0, 200)));
		const u = response.json && response.json.usage;
		return { text: response.json.choices[0].message.content, usage: u ? { inputTokens: u.prompt_tokens, outputTokens: u.completion_tokens, totalTokens: u.total_tokens } : null };
	}

	async callGeminiWithStreaming(prompt, abortController, trackProgress) {
		const apiKey = this.settings.apiKey.trim(), model = this.settings.modelName.trim().replace(/^models\//, '');
		const base = this.settings.baseUrl.trim().replace(/\/+$/, '') || 'https://generativelanguage.googleapis.com/v1beta';
		const temp = parseFloat(this.settings.temperature);
		const payload = JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: isNaN(temp) ? 0.5 : temp } });

		if (typeof fetch === 'function') {
			try {
				const sseUrl = base + '/models/' + model + ':streamGenerateContent?alt=sse' + (apiKey ? '&key=' + encodeURIComponent(apiKey) : '');
				if (trackProgress) this.progressTracker.setStage('waiting_ttft');
				const res = await fetch(sseUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, signal: abortController ? abortController.signal : undefined });
				if (res.ok && res.body && typeof res.body.getReader === 'function') {
					const out = await this.readSseStream(res, j => (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) ? j.candidates[0].content.parts.map(p => p.text || '').join('') : '', trackProgress);
					if (out.text) return out;
				} else if (!res.ok) throw new Error('Gemini (' + res.status + '): ' + (await res.text()).slice(0, 220));
			} catch (err) { if (err && (err.name === 'AbortError' || String(err.message || '').startsWith('Gemini ('))) throw err; }
		}

		if (trackProgress) this.progressTracker.setStage('processing');
		const url = base + '/models/' + model + ':generateContent' + (apiKey ? '?key=' + encodeURIComponent(apiKey) : '');
		const response = await requestUrl({ url, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, throw: false });
		if (response.status < 200 || response.status >= 300) throw new Error('Gemini (' + response.status + '): ' + ((response.json && response.json.error && response.json.error.message) || ('HTTP ' + response.status)));
		const u = response.json && response.json.usageMetadata;
		return { text: response.json.candidates[0].content.parts[0].text, usage: u ? { inputTokens: u.promptTokenCount, outputTokens: u.candidatesTokenCount, totalTokens: u.totalTokenCount } : null };
	}

	async callAnthropicWithStreaming(prompt, abortController, trackProgress) {
		let endpoint = this.settings.baseUrl.trim().replace(/\/+$/, '');
		if (!endpoint.endsWith('/messages')) endpoint += '/messages';
		const temp = parseFloat(this.settings.temperature);
		const headers = { 'Content-Type': 'application/json', 'x-api-key': this.settings.apiKey.trim(), 'anthropic-version': '2023-06-01' };
		const baseBody = { model: this.settings.modelName.trim(), max_tokens: 4096, temperature: isNaN(temp) ? 0.5 : temp, messages: [{ role: 'user', content: prompt }] };

		if (typeof fetch === 'function') {
			try {
				if (trackProgress) this.progressTracker.setStage('waiting_ttft');
				const res = await fetch(endpoint, { method: 'POST', headers: Object.assign({}, headers, { 'anthropic-dangerous-direct-browser-access': 'true' }), body: JSON.stringify(Object.assign({}, baseBody, { stream: true })), signal: abortController ? abortController.signal : undefined });
				if (res.ok && res.body && typeof res.body.getReader === 'function') {
					const out = await this.readSseStream(res, j => (j.type === 'content_block_delta' && j.delta && j.delta.text) ? j.delta.text : '', trackProgress);
					if (out.text) return out;
				} else if (!res.ok) throw new Error('Anthropic (' + res.status + '): ' + (await res.text()).slice(0, 220));
			} catch (err) { if (err && (err.name === 'AbortError' || String(err.message || '').startsWith('Anthropic ('))) throw err; }
		}

		if (trackProgress) this.progressTracker.setStage('processing');
		const response = await requestUrl({ url: endpoint, method: 'POST', headers, body: JSON.stringify(baseBody), throw: false });
		if (response.status < 200 || response.status >= 300) throw new Error('Anthropic (' + response.status + '): ' + ((response.json && response.json.error && response.json.error.message) || ('HTTP ' + response.status)));
		const u = response.json && response.json.usage;
		return { text: response.json.content[0].text, usage: u ? { inputTokens: u.input_tokens, outputTokens: u.output_tokens, totalTokens: (u.input_tokens || 0) + (u.output_tokens || 0) } : null };
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
		const lang = this.getLang(), defPrompts = getDefaultPrompts(lang);
		PROMPT_SETTING_KEYS.forEach(k => { if (typeof this.settings[k] !== 'string' || !this.settings[k]) this.settings[k] = defPrompts[k]; });
		if (typeof this.settings.templateSampleContent !== 'string') this.settings.templateSampleContent = '';
		if (typeof this.settings.templateSampleName !== 'string') this.settings.templateSampleName = '';
		if (typeof this.settings.defaultSaveFolder !== 'string') this.settings.defaultSaveFolder = '';
		if (typeof this.settings.defaultSaveName !== 'string') this.settings.defaultSaveName = '';
		const oldV82DateTemplates = [
			'📅 **تاریخ:** {{shamsi}} | **میلادی:** {{miladi}} | **قمری:** {{hijri}}',
			'📅 **Date:** {{miladi}} | **Persian:** {{shamsi}} | **Hijri:** {{hijri}}',
			'📅 **التاريخ:** {{hijri}} | **الميلادي:** {{miladi}} | **الشمسي:** {{shamsi}}',
			'*{{weekday}}*، {{shamsi}} | {{miladi}}',
			'*{{weekday}}*, {{miladi}} | {{shamsi}}',
			'*{{weekday}}*، {{hijri}} | {{miladi}} | {{shamsi}}'
		];
		if (!this.settings.dateFormatTemplate || oldV82DateTemplates.includes(String(this.settings.dateFormatTemplate).trim())) {
			this.settings.dateFormatTemplate = getDefaultMeta(lang).dateFormatTemplate;
		}
		if (typeof this.settings.uiFontFamily !== 'string') this.settings.uiFontFamily = 'default';
		if (!ASSISTANT_LAYOUT_KEYS.includes(this.settings.uiLayout)) this.settings.uiLayout = 'sectionless';
		if (!['theme','layout'].includes(this.settings.uiAppearanceMode)) this.settings.uiAppearanceMode = 'theme';
		if (typeof this.settings.customFonts !== 'string') this.settings.customFonts = '';
		const rawUiScale = parseInt(this.settings.uiFontScale, 10);
		this.settings.uiFontScale = (!isNaN(rawUiScale) && rawUiScale >= 75 && rawUiScale <= 150) ? rawUiScale : 100;
		if (this.settings.enableSelectionFab === undefined) this.settings.enableSelectionFab = true;
		if (this.settings.enableSelectionSearchFab === undefined) this.settings.enableSelectionSearchFab = false;
		if (!['plugin', 'note'].includes(this.settings.chatResponseLanguageMode)) this.settings.chatResponseLanguageMode = 'plugin';
		if (!Array.isArray(this.settings.favoritePromptIds)) this.settings.favoritePromptIds = [];
		else this.settings.favoritePromptIds = Array.from(new Set(this.settings.favoritePromptIds.map(x => String(x || '').trim()).filter(Boolean)));
		this.syncGlobalFontStyles();
		if (!this.settings.modelSpeedStats || typeof this.settings.modelSpeedStats !== 'object') this.settings.modelSpeedStats = {};
		if (!this.settings.cachedTopModels || typeof this.settings.cachedTopModels !== 'object') this.settings.cachedTopModels = {};
		if (!this.settings.dailyUsage || typeof this.settings.dailyUsage !== 'object') this.settings.dailyUsage = {};
		if (!Array.isArray(this.settings.studyHistory)) this.settings.studyHistory = [];
		const rawScale = parseInt(this.settings.studyFontScale, 10);
		this.settings.studyFontScale = (!isNaN(rawScale) && rawScale >= 60 && rawScale <= 220) ? rawScale : 100;
		const rawChatScale = parseInt(this.settings.chatFontScale, 10);
		this.settings.chatFontScale = (!isNaN(rawChatScale) && rawChatScale >= 60 && rawChatScale <= 220) ? rawChatScale : 100;
		const rawPaneScale = parseInt(this.settings.paneScale, 10);
		this.settings.paneScale = (!isNaN(rawPaneScale) && rawPaneScale >= 70 && rawPaneScale <= 150) ? rawPaneScale : 100;
		this.settings.leftPaneVisibility = Object.assign({}, DEFAULT_SETTINGS.leftPaneVisibility, this.settings.leftPaneVisibility || {});
		if (!Array.isArray(this.settings.leftPaneTopIconsOrder) || !this.settings.leftPaneTopIconsOrder.length) this.settings.leftPaneTopIconsOrder = DEFAULT_SETTINGS.leftPaneTopIconsOrder.slice();
		if (!Array.isArray(this.settings.leftPaneUnifiedOrder) || !this.settings.leftPaneUnifiedOrder.length) this.settings.leftPaneUnifiedOrder = DEFAULT_SETTINGS.leftPaneUnifiedOrder.slice();
		if (!Array.isArray(this.settings.leftPaneSectionsOrder) || !this.settings.leftPaneSectionsOrder.length) this.settings.leftPaneSectionsOrder = DEFAULT_SETTINGS.leftPaneSectionsOrder.slice();
		if (!Array.isArray(this.settings.leftPaneToolCatOrder) || !this.settings.leftPaneToolCatOrder.length) this.settings.leftPaneToolCatOrder = DEFAULT_SETTINGS.leftPaneToolCatOrder.slice();
		if (!this.settings.leftPaneToolOrder || typeof this.settings.leftPaneToolOrder !== 'object') this.settings.leftPaneToolOrder = {};
		if (!Array.isArray(this.settings.leftPaneHiddenTools)) this.settings.leftPaneHiddenTools = [];
		this.settings.studyHistory = this.settings.studyHistory.filter(x => x && typeof x === 'object').slice(0, MAX_STUDY_HISTORY);
		this.settings.dateTypes = Object.assign({}, DEFAULT_SETTINGS.dateTypes, this.settings.dateTypes || {});
		const rawHijriOff = Number(this.settings.hijriOffsetDays);
		this.settings.hijriOffsetDays = [-1, 0, 1].includes(rawHijriOff) ? rawHijriOff : 0;
		this.settings.exportSettings = Object.assign({}, DEFAULT_SETTINGS.exportSettings, this.settings.exportSettings || {});
		this.settings.contextActions = Object.assign({}, DEFAULT_SETTINGS.contextActions, this.settings.contextActions || {});
		this.settings.connectionProfiles = Array.isArray(this.settings.connectionProfiles) ? this.settings.connectionProfiles.filter(p => p && typeof p === 'object').slice(0, 20) : [];
		this.settings.customActions = Array.isArray(this.settings.customActions) ? this.settings.customActions : [];
		this.settings.customActions.forEach(a => { if (!Array.isArray(a.prompts)) a.prompts = a.prompt ? [a.prompt] : ['']; if (a.showInContextMenu === undefined) a.showInContextMenu = true; });
		applyAssistantLayoutGlobal(this.settings.uiLayout);
	}

	async saveSettings() { applyAssistantLayoutGlobal(this.settings.uiLayout); this.syncThemePresetCSS(); if (typeof this.updateRibbonTooltips === 'function') this.updateRibbonTooltips(); await this.saveData(this.settings); this.refreshAllLeftPanes(); }

	async saveCurrentConnectionProfile(name = '') {
		const presetName = getProviderLabel(this.getLang(), this.settings.preset || 'custom');
		const profile = { name: name.trim() || (presetName + ' · ' + (this.settings.modelName || 'Model')), preset: this.settings.preset || 'custom', apiFormat: this.settings.apiFormat || 'openai', baseUrl: this.settings.baseUrl || '', apiKey: this.settings.apiKey || '', modelName: this.settings.modelName || '', temperature: this.settings.temperature || '0.5', savedAt: Date.now() };
		const same = item => item.preset === profile.preset && item.apiFormat === profile.apiFormat && item.baseUrl === profile.baseUrl && item.apiKey === profile.apiKey && item.modelName === profile.modelName && item.temperature === profile.temperature;
		this.settings.connectionProfiles = [profile, ...(this.settings.connectionProfiles || []).filter(item => !same(item))].slice(0, 20);
		await this.saveSettings();
	}

	async restoreConnectionProfile(profile) {
		this.settings.preset = profile.preset || 'custom'; this.settings.apiFormat = profile.apiFormat || 'openai';
		this.settings.baseUrl = profile.baseUrl || ''; this.settings.apiKey = profile.apiKey || '';
		this.settings.modelName = profile.modelName || ''; this.settings.temperature = profile.temperature || '0.5';
		await this.saveSettings();
	}

	getAllThemePresets() {
		const overrides = (this.settings && this.settings.presetOverrides && typeof this.settings.presetOverrides === 'object') ? this.settings.presetOverrides : {};
		const builtIn = NOOR_BUILT_IN_PRESETS.map(p => mergePresetWithOverride(p, overrides[String(p.id)]));
		const custom = Array.isArray(this.settings && this.settings.customStylePresets) ? this.settings.customStylePresets.map(p => ({
			id: p.id,
			name_fa: p.name_fa || p.name_en || ('Custom #' + p.id),
			name_en: p.name_en || p.name_fa || ('Custom #' + p.id),
			isCustom: true,
			isModified: false,
			light: Object.assign({ onBorder: getContrastOnFrame((p.light && p.light.frame) || '#4F6E8B') }, p.light || {}),
			dark: Object.assign({ onBorder: getContrastOnFrame((p.dark && p.dark.frame) || '#1A1D22') }, p.dark || {})
		})) : [];
		return [...builtIn, ...custom];
	}

	getActiveThemePreset() {
		const all = this.getAllThemePresets();
		const targetId = this.settings && this.settings.activeStylePresetId;
		return all.find(p => String(p.id) === String(targetId)) || all[0];
	}

	_getStyleSettingsPath() {
		return `${this.app.vault.configDir}/plugins/obsidian-style-settings/data.json`;
	}

	syncThemePresetCSS() {
		const preset = this.getActiveThemePreset();
		const mode = 'direct-css';
		const isDark = !!(document.body && document.body.classList.contains('theme-dark'));
		let el = document.getElementById('ai-noor-preset-css');
		if (!el) {
			el = document.createElement('style');
			el.id = 'ai-noor-preset-css';
			document.head.appendChild(el);
		}
		el.textContent = buildNoorPresetCssText(preset, mode, isDark);
		const _isObsDef = !!(preset && preset.isObsidianDefault);
		const _isRich = !_isObsDef && (this.settings.floatingPanelRichColors !== false);
		if (document.body) {
			document.body.classList.toggle('is-obsidian-default', _isObsDef);
			document.body.classList.toggle('is-rich-panel', _isRich);
		}
		document.querySelectorAll('.ai-plugin-themed, .ai-plugin-settings, .ai-plugin-pane, .ai-plugin-modal-shell, .ai-plugin-modal').forEach(node => {
			if (node.classList.contains('ai-plugin-settings')) {
				node.classList.add('is-obsidian-default');
				node.classList.remove('is-rich-panel');
			} else {
				node.classList.toggle('is-obsidian-default', _isObsDef);
				node.classList.toggle('is-rich-panel', _isRich);
			}
		});
		return preset;
	}

	async saveCurrentColorsAsPreset(customName) {
		const lang = this.getLang();
		const trimmed = String(customName || '').trim();
		if (!trimmed) {
			new Notice(noorT(lang, 'ss.enterNameNotice'));
			return null;
		}
		const active = this.getActiveThemePreset();
		const newId = 'custom_' + Date.now();
		const newPreset = {
			id: newId,
			name_fa: trimmed,
			name_en: trimmed,
			isCustom: true,
			light: Object.assign({}, active.light),
			dark: Object.assign({}, active.dark)
		};
		if (!Array.isArray(this.settings.customStylePresets)) this.settings.customStylePresets = [];
		this.settings.customStylePresets.push(newPreset);
		this.settings.activeStylePresetId = newId;
		await this.saveSettings();
		new Notice(noorT(lang, 'ss.savedNotice'));
		return newPreset;
	}

	async deleteCustomPreset(id) {
		const lang = this.getLang();
		this.settings.customStylePresets = (this.settings.customStylePresets || []).filter(p => String(p.id) !== String(id));
		if (String(this.settings.activeStylePresetId) === String(id)) this.settings.activeStylePresetId = 1;
		await this.saveSettings();
		new Notice(noorT(lang, 'ss.deletedNotice'));
	}

	async applyStyleSettingsPreset(preset, opts = {}) {
		if (!preset) return;
		const lang = this.getLang();
		this.settings.activeStylePresetId = preset.id;
		// Themes apply directly via CSS (no Style Settings reminder/mode needed)
		await this.saveSettings();
		if (!opts.silent) {
			new Notice(noorT(lang, 'ss.appliedNotice') + ': ' + getPresetDisplayName(preset, lang));
		}
	}

	openThemePresetEditor(preset, onDone = null) {
		new ThemePresetEditorModal(this.app, this, preset, onDone).open();
	}

};

class ThemePresetEditorModal extends Modal {
	constructor(app, plugin, preset, onDone = null) {
		super(app);
		this.plugin = plugin;
		this.preset = preset;
		this.onDone = onDone;
		this.draft = {
			light: Object.assign({}, computePresetDerivedColors(preset.light || {}, false)),
			dark: Object.assign({}, computePresetDerivedColors(preset.dark || {}, true))
		};
	}

	onOpen() {
		const lang = this.plugin.getLang();
		const t = (k) => noorT(lang, k);
		const root = this.contentEl;
		root.empty();
		applyAssistantTheme(root, null, 'modal', lang);
		if (this.modalEl) this.modalEl.addClass('hvi-pe-native-modal');

		const wrap = root.createDiv({ cls: 'hvi-preset-editor' });
		const head = wrap.createDiv({ cls: 'hvi-pe-header' });
		head.createEl('h3', { cls: 'hvi-pe-title', text: '✏️ ' + t('pe.editingTitle') + ': ' + getPresetDisplayName(this.preset, lang) });

		const previewPair = head.createDiv({ cls: 'hvi-ss-mockups' });
		previewPair.style.width = '180px';
		const lPrevWrap = previewPair.createDiv({ cls: 'hvi-ss-mockup-col' });
		const dPrevWrap = previewPair.createDiv({ cls: 'hvi-ss-mockup-col' });
		const refreshPreviews = () => {
			lPrevWrap.empty();
			buildPresetMockup(lPrevWrap, this.draft.light, false);
			lPrevWrap.createDiv({ cls: 'hvi-ss-mockup-lbl', text: t('common.light') });
			dPrevWrap.empty();
			buildPresetMockup(dPrevWrap, this.draft.dark, false);
			dPrevWrap.createDiv({ cls: 'hvi-ss-mockup-lbl', text: t('common.dark') });
		};
		refreshPreviews();

		const cols = wrap.createDiv({ cls: 'hvi-pe-cols' });
		const baseBuiltIn = NOOR_BUILT_IN_PRESETS.find(p => String(p.id) === String(this.preset.id));

		const renderModeCol = (modeKey, label, isDark) => {
			const col = cols.createDiv({ cls: 'hvi-pe-col' });
			col.createDiv({ cls: 'hvi-pe-col-head', text: (isDark ? '🌙 ' : '☀️ ') + label });
			const pal = this.draft[modeKey];
			const ctrlRefs = {};

			const addColorRow = (parent, key, isAdv = false) => {
				const row = parent.createDiv({ cls: 'hvi-pe-row' });
				const info = row.createDiv({ cls: 'hvi-pe-row-info' });
				info.createDiv({ cls: 'hvi-pe-row-lbl', text: t('pe.' + key) });
				info.createDiv({ cls: 'hvi-pe-row-desc', text: t('pe.' + key + 'Desc') });

				const ctrl = row.createDiv({ cls: 'hvi-pe-row-ctrl' });
				const colorInput = ctrl.createEl('input', { type: 'color', cls: 'hvi-pe-color' });
				const hexInput = ctrl.createEl('input', { type: 'text', cls: 'hvi-pe-hex' });
				const initHex = noorNormalizeHex(pal[key], '#27547B');
				colorInput.value = initHex;
				hexInput.value = initHex;
				ctrlRefs[key] = { colorInput, hexInput };

				const updateVal = (val) => {
					const norm = noorNormalizeHex(val, pal[key]);
					pal[key] = norm;
					colorInput.value = norm;
					hexInput.value = norm;
					if (key === 'frame') {
						const autoOn = getContrastOnFrame(norm);
						pal.onBorder = autoOn;
						if (ctrlRefs.onBorder) {
							ctrlRefs.onBorder.colorInput.value = autoOn;
							ctrlRefs.onBorder.hexInput.value = autoOn;
						}
					}
					refreshPreviews();
				};

				colorInput.addEventListener('input', () => updateVal(colorInput.value));
				hexInput.addEventListener('change', () => updateVal(hexInput.value));

				if (isAdv) {
					const autoBtn = ctrl.createEl('button', { type: 'button', cls: 'hvi-pe-auto-btn', text: '↺', attr: { title: t('pe.autoTip') } });
					autoBtn.addEventListener('click', () => {
						const basePal = Object.assign({}, pal);
						delete basePal[key];
						const derived = computePresetDerivedColors(basePal, isDark);
						updateVal(derived[key]);
					});
				}
			};

			NOOR_MAIN_COLOR_KEYS.forEach(k => addColorRow(col, k, false));

			const adv = col.createEl('details', { cls: 'hvi-pe-adv-details' });
			adv.createEl('summary', { text: '⚙️ ' + t('pe.advTitle') });
			NOOR_ADVANCED_COLOR_KEYS.forEach(k => addColorRow(adv, k, true));
		};

		renderModeCol('light', t('common.light'), false);
		renderModeCol('dark', t('common.dark'), true);

		const footer = wrap.createDiv({ cls: 'hvi-pe-footer' });
		const leftActions = footer.createDiv({ cls: 'hvi-pe-footer-actions' });
		if (baseBuiltIn && this.preset.isModified) {
			const resetBtn = leftActions.createEl('button', { type: 'button', cls: 'hvi-ss-reset-inline', text: t('common.resetPreset') });
			resetBtn.addEventListener('click', async () => {
				if (this.plugin.settings.presetOverrides) {
					delete this.plugin.settings.presetOverrides[String(this.preset.id)];
				}
				const restored = mergePresetWithOverride(baseBuiltIn, null);
				await this.plugin.applyStyleSettingsPreset(restored, { silent: true });
				new Notice(t('pe.resetNotice'));
				this.close();
				if (this.onDone) this.onDone();
			});
		}

		const rightActions = footer.createDiv({ cls: 'hvi-pe-footer-actions' });
		const saveBtn = rightActions.createEl('button', { type: 'button', cls: 'hvi-ss-save-btn', text: t('common.saveApply') });
		saveBtn.addEventListener('click', async () => {
			if (this.preset.isCustom) {
				const list = this.plugin.settings.customStylePresets || [];
				const idx = list.findIndex(p => String(p.id) === String(this.preset.id));
				if (idx >= 0) {
					list[idx].light = Object.assign({}, this.draft.light);
					list[idx].dark = Object.assign({}, this.draft.dark);
				}
			} else {
				if (!this.plugin.settings.presetOverrides || typeof this.plugin.settings.presetOverrides !== 'object') {
					this.plugin.settings.presetOverrides = {};
				}
				this.plugin.settings.presetOverrides[String(this.preset.id)] = {
					light: Object.assign({}, this.draft.light),
					dark: Object.assign({}, this.draft.dark)
				};
			}
			const updated = Object.assign({}, this.preset, {
				isModified: !this.preset.isCustom,
				light: Object.assign({}, this.draft.light),
				dark: Object.assign({}, this.draft.dark)
			});
			await this.plugin.applyStyleSettingsPreset(updated, { silent: true });
			new Notice(t('pe.savedNotice'));
			this.close();
			if (this.onDone) this.onDone();
		});
	}

	onClose() {
		this.contentEl.empty();
	}
}


class DataUsageModal extends Modal {
	constructor(app, plugin, onReset = null) { super(app); this.plugin = plugin; this.onReset = onReset; }

	onOpen() {
		const root = this.contentEl, t = (k, v) => this.plugin.t(k, v);
		root.empty();
		applyAssistantTheme(root, null, 'modal', this.plugin.getLang());
		root.createEl('h2', { text: t('usageModalTitle') });
		root.createEl('p', { text: t('usageModalDesc') });

		const today = this.plugin.getTodayUsage();
		const kpiGrid = root.createDiv({ cls: 'ai-usage-kpi-grid' });
		const addKpi = (label, val) => {
			const c = kpiGrid.createDiv({ cls: 'ai-usage-kpi-card' });
			c.createSpan({ cls: 'ai-usage-kpi-label', text: label });
			c.createSpan({ cls: 'ai-usage-kpi-val', text: val });
		};
		addKpi(t('usageKpiRequests'), String(today.requests || 0));
		addKpi(t('usageKpiTokens'), formatCompactNumber(today.totalTokens || 0));
		addKpi(t('usageKpiInOut'), formatCompactNumber(today.inputTokens || 0) + ' / ' + formatCompactNumber(today.outputTokens || 0));
		addKpi(t('usageKpiBytes'), formatDataBytes(today.bytes || 0));

		root.createEl('h3', { text: t('usageByModelHead') });
		const modelEntries = Object.entries(today.byModel || {});
		if (!modelEntries.length) {
			root.createEl('p', { text: t('usageNoData') });
		} else {
			const tbl = root.createEl('table', { cls: 'ai-usage-table' });
			const thead = tbl.createEl('thead').createEl('tr');
			[t('usageColModel'), t('usageColReq'), t('usageColTokens'), t('usageColData')].forEach(h => thead.createEl('th', { text: h }));
			const tbody = tbl.createEl('tbody');
			modelEntries.sort((a, b) => (b[1].totalTokens || 0) - (a[1].totalTokens || 0)).forEach(([mId, st]) => {
				const tr = tbody.createEl('tr');
				tr.createEl('td', { text: mId });
				tr.createEl('td', { text: String(st.requests || 0) });
				tr.createEl('td', { text: formatCompactNumber(st.totalTokens || 0) });
				tr.createEl('td', { text: formatDataBytes(st.bytes || 0) });
			});
		}

		const historyKeys = Object.keys(this.plugin.settings.dailyUsage || {}).sort().reverse().slice(0, 7);
		if (historyKeys.length > 0) {
			root.createEl('h3', { text: t('usageHistoryHead') });
			const hTbl = root.createEl('table', { cls: 'ai-usage-table' });
			const hHead = hTbl.createEl('thead').createEl('tr');
			[t('usageColDate'), t('usageColReq'), t('usageColTokens'), t('usageColData')].forEach(h => hHead.createEl('th', { text: h }));
			const hBody = hTbl.createEl('tbody');
			historyKeys.forEach(dateKey => {
				const row = this.plugin.settings.dailyUsage[dateKey] || {};
				const tr = hBody.createEl('tr');
				tr.createEl('td', { text: dateKey });
				tr.createEl('td', { text: String(row.requests || 0) });
				tr.createEl('td', { text: formatCompactNumber(row.totalTokens || 0) });
				tr.createEl('td', { text: formatDataBytes(row.bytes || 0) });
			});
		}

		const btnRow = root.createDiv({ cls: 'ai-btn-group' });
		const resetBtn = btnRow.createEl('button', { cls: 'ai-btn-danger', text: t('usageResetTodayBtn') });
		resetBtn.addEventListener('click', async () => {
			if (this.plugin.settings.dailyUsage) delete this.plugin.settings.dailyUsage[getTodayDateKey()];
			await this.plugin.saveSettings();
			if (this.onReset) this.onReset();
			this.onOpen();
		});
	}

	onClose() { this.contentEl.empty(); }
}

class AILeftPaneView extends ItemView {
	constructor(leaf, plugin) {
		super(leaf);
		this.plugin = plugin; this.stateData = plugin.leftPaneState || (plugin.studyHistory && plugin.studyHistory[0]) || null;
		this.viewMode = 'preview'; this.activeTab = 'chat';
		this.isSendingChat = false; this.progressSlotEl = null; this.usagePillBtn = null;
		this.scopeBarHandle = null; this.studyDropdownOpen = false; this.selectedHistoryIds = new Set(); this.zenFocusMode = false; this.fontMenuEl = null;
		this.selectedResearchIds = []; this.selectedCuratedIds = []; this.selectedShortIds = [];
		this.expandedResearchSections = new Set();
		this.openPromptMenu = null; this.chatDraftText = '';
		this.closePromptMenuDom = null;
		this.boundOutsideClick = (e) => {
			const target = e.target;
			if (this.studyDropdownOpen) {
				if (!(target && typeof target.closest === 'function' && target.closest('.ai-pane-tabs-wrap'))) {
					this.studyDropdownOpen = false;
					this.render();
				}
			}
			if (this.openPromptMenu) {
				if (!(target && typeof target.closest === 'function' && target.closest('.ai-chat-prompt-dropdowns'))) {
					this.openPromptMenu = null;
					if (typeof this.closePromptMenuDom === 'function') this.closePromptMenuDom();
				}
			}
		};
		this.boundEscapeKey = (e) => {
			if (e.key !== 'Escape') return;
			if (this.openPromptMenu) {
				this.openPromptMenu = null;
				if (typeof this.closePromptMenuDom === 'function') this.closePromptMenuDom();
			}
			if (this.studyDropdownOpen) {
				this.studyDropdownOpen = false;
				this.render();
			}
		};
	}

	getViewType() { return AI_LEFT_PANE_VIEW_TYPE; }
	getDisplayText() { return PLUGIN_BRAND_NAME; }
	getIcon() { return 'ai-bot-sparkles-color'; }
	async onOpen() {
		document.addEventListener('mousedown', this.boundOutsideClick, true);
		document.addEventListener('keydown', this.boundEscapeKey, true);
		this.render();
	}
	async onClose() {
		this.closeFontMenuPopover();
		document.removeEventListener('mousedown', this.boundOutsideClick, true);
		document.removeEventListener('keydown', this.boundEscapeKey, true);
	}
	switchTab(tabName) { this.activeTab = tabName; this.studyDropdownOpen = false; this.render(); }
	setStateData(stateData, skipHistory = false) {
		this.stateData = stateData;
		if (!skipHistory && stateData) this.plugin.addToStudyHistory(stateData);
		this.activeTab = 'study';
		this.studyDropdownOpen = false;
		this.render();
	}
	getTargetEditor() { return (this.stateData && this.stateData.editor) ? this.stateData.editor : (this.plugin.getTargetMarkdownView() ? this.plugin.getTargetMarkdownView().editor : null); }

	updateActiveNoteBadge() {
		if (this.activeNoteBadgeEl) {
			const v = this.plugin.getTargetMarkdownView();
			this.activeNoteBadgeEl.setText((v && v.file) ? v.file.basename : this.plugin.t('noActiveNote'));
		}
		if (this.activeTab === 'study' && this.studyDropdownOpen) {
			this.render();
		}
	}

	updateScopeBar() {
		if (this.scopeBarHandle && typeof this.scopeBarHandle.syncVisual === 'function') {
			this.scopeBarHandle.syncVisual();
		}
	}

	updateUsagePill() {
		if (!this.usagePillBtn) return;
		const u = this.plugin.getTodayUsage();
		this.usagePillBtn.setText(this.plugin.t('usagePillTiny', { tokens: formatCompactNumber(u.totalTokens || 0) }));
	}

	getHistoryKindIcon(item) {
		if (!item) return '📖';
		if (item.kind === 'titles') return '🏷️';
		if (item.kind === 'summary') return '📝';
		if (item.kind === 'paginate') return '📑';
		if (item.kind === 'search') return '🔍';
		if (item.actionType === 'translate') return '🌐';
		if (item.actionType === 'sources') return '🔎';
		if (item.actionType === 'templateTransform') return '📐';
		return '✨';
	}

	closeFontMenuPopover() {
		if (this.fontMenuDocDown) { document.removeEventListener('mousedown', this.fontMenuDocDown, true); this.fontMenuDocDown = null; }
		if (this.fontMenuEsc) { document.removeEventListener('keydown', this.fontMenuEsc, true); this.fontMenuEsc = null; }
		if (this.fontMenuEl && this.fontMenuEl.parentNode) this.fontMenuEl.parentNode.removeChild(this.fontMenuEl);
		this.fontMenuEl = null;
	}

	toggleFontMenuPopover(anchorBtn) {
		if (this.fontMenuEl) { this.closeFontMenuPopover(); return; }
		const lang = this.plugin.getLang(), t = (k, v) => this.plugin.t(k, v);
		const pop = document.createElement('div');
		pop.className = 'ai-font-menu-popover ai-plugin-themed ai-lang-' + lang + (isRtlLang(lang) ? ' ai-dir-rtl' : ' ai-dir-ltr');
		pop.classList.toggle('is-rich-panel', this.plugin.settings.floatingPanelRichColors !== false);
		pop.setAttribute('dir', isRtlLang(lang) ? 'rtl' : 'ltr');
		applyGlobalFontVars(pop);

		const head = pop.createDiv({ cls: 'ai-font-menu-head' });
		head.createSpan({ text: t('fontMenuTitle') });
		head.createEl('button', { cls: 'ai-pane-icon-btn', text: '✕' }).addEventListener('click', () => this.closeFontMenuPopover());

		pop.createEl('label', { cls: 'ai-font-menu-lbl', text: t('fontSelectLabel') });
		const sel = pop.createEl('select', { cls: 'ai-font-menu-select' });
		BUILTIN_UI_FONTS.forEach(f => {
			const o = sel.createEl('option', { value: f.id, text: f[lang] || f.fa });
			if ((this.plugin.settings.uiFontFamily || 'default') === f.id) o.selected = true;
		});
		const customList = String(this.plugin.settings.customFonts || '').split(/[,\n،]+/).map(s => s.trim()).filter(Boolean);
		customList.forEach(cf => {
			const o = sel.createEl('option', { value: cf, text: '✨ ' + cf });
			if (this.plugin.settings.uiFontFamily === cf) o.selected = true;
		});
		sel.addEventListener('change', async () => {
			this.plugin.settings.uiFontFamily = sel.value;
			this.plugin.syncGlobalFontStyles();
			await this.plugin.saveData(this.plugin.settings);
		});

		pop.createEl('label', { cls: 'ai-font-menu-lbl', text: t('fontSizeLabel') });
		const sizeRow = pop.createDiv({ cls: 'ai-font-size-row' });
		const minusBtn = sizeRow.createEl('button', { cls: 'ai-pane-icon-btn', text: 'A−' });
		const slider = sizeRow.createEl('input', { type: 'range', cls: 'ai-study-zoom-slider' });
		slider.min = '75'; slider.max = '150'; slider.step = '5';
		slider.value = String(this.plugin.settings.uiFontScale || 100);
		const plusBtn = sizeRow.createEl('button', { cls: 'ai-pane-icon-btn', text: 'A+' });
		const pctBtn = sizeRow.createEl('button', { cls: 'ai-study-zoom-pct', text: (this.plugin.settings.uiFontScale || 100) + '%' });

		const applyUiScale = (val) => {
			const clamped = Math.max(75, Math.min(150, Math.round(val / 5) * 5));
			this.plugin.settings.uiFontScale = clamped;
			slider.value = String(clamped);
			pctBtn.setText(clamped + '%');
			this.plugin.syncGlobalFontStyles();
			this.plugin.saveData(this.plugin.settings).catch(() => {});
		};
		minusBtn.addEventListener('click', () => applyUiScale((this.plugin.settings.uiFontScale || 100) - 5));
		plusBtn.addEventListener('click', () => applyUiScale((this.plugin.settings.uiFontScale || 100) + 5));
		slider.addEventListener('input', () => applyUiScale(parseInt(slider.value, 10) || 100));
		pctBtn.addEventListener('click', () => applyUiScale(100));

		// کنترل مقیاس کل پنل چپ (هم‌زمان با Ctrl+Scroll)
		pop.createEl('label', { cls: 'ai-font-menu-lbl', text: t('paneScaleLabel') });
		const paneRow = pop.createDiv({ cls: 'ai-font-size-row' });
		const pMinus = paneRow.createEl('button', { cls: 'ai-pane-icon-btn', text: '−' });
		const pSlider = paneRow.createEl('input', { type: 'range', cls: 'ai-study-zoom-slider' });
		pSlider.min = '70'; pSlider.max = '150'; pSlider.step = '5';
		pSlider.value = String(this.getPaneScale());
		const pPlus = paneRow.createEl('button', { cls: 'ai-pane-icon-btn', text: '+' });
		const pPct = paneRow.createEl('button', { cls: 'ai-study-zoom-pct', text: this.getPaneScale() + '%' });
		const syncPaneScale = (v) => {
			this.applyPaneScale(v, false);
			const cur = this.getPaneScale();
			pSlider.value = String(cur);
			pPct.setText(cur + '%');
		};
		pMinus.addEventListener('click', () => syncPaneScale(this.getPaneScale() - 5));
		pPlus.addEventListener('click', () => syncPaneScale(this.getPaneScale() + 5));
		pSlider.addEventListener('input', () => syncPaneScale(parseInt(pSlider.value, 10) || 100));
		pPct.addEventListener('click', () => syncPaneScale(100));

		document.body.appendChild(pop);
		this.fontMenuEl = pop;

		const br = anchorBtn.getBoundingClientRect();
		const pr = pop.getBoundingClientRect();
		const margin = 8;
		let left = isRtlLang(lang) ? br.left : (br.right - pr.width);
		left = Math.max(margin, Math.min(window.innerWidth - pr.width - margin, left));
		let top = br.bottom + 6;
		if (top + pr.height > window.innerHeight - margin) top = Math.max(margin, br.top - pr.height - 6);
		pop.style.left = Math.round(left) + 'px';
		pop.style.top = Math.round(top) + 'px';

		this.fontMenuDocDown = (ev) => { if (this.fontMenuEl && !this.fontMenuEl.contains(ev.target) && ev.target !== anchorBtn) this.closeFontMenuPopover(); };
		this.fontMenuEsc = (ev) => { if (ev.key === 'Escape') this.closeFontMenuPopover(); };
		document.addEventListener('mousedown', this.fontMenuDocDown, true);
		document.addEventListener('keydown', this.fontMenuEsc, true);
	}

	getPaneScale() {
		const val = parseInt(this.plugin.settings.paneScale, 10);
		return (!isNaN(val) && val >= 70 && val <= 150) ? val : 100;
	}

	showZoomToast(message) {
		if (!this.contentEl) return;
		if (!this.zoomToastEl || !this.contentEl.contains(this.zoomToastEl)) {
			this.zoomToastEl = this.contentEl.createDiv({ cls: 'ai-pane-zoom-toast' });
		}
		this.zoomToastEl.setText(message);
		this.zoomToastEl.classList.add('is-visible');
		if (this.zoomToastTimer) window.clearTimeout(this.zoomToastTimer);
		this.zoomToastTimer = window.setTimeout(() => {
			if (this.zoomToastEl) this.zoomToastEl.classList.remove('is-visible');
		}, 1100);
	}

	applyPaneScale(newScale, showToast = true) {
		const clamped = Math.max(70, Math.min(150, Math.round(newScale / 5) * 5));
		this.plugin.settings.paneScale = clamped;
		if (this.contentEl) this.contentEl.style.setProperty('--ai-pane-scale', String(clamped / 100));
		if (showToast) this.showZoomToast(this.plugin.t('zoomToastPane', { pct: clamped }));
		if (this.paneZoomSaveTimer) window.clearTimeout(this.paneZoomSaveTimer);
		this.paneZoomSaveTimer = window.setTimeout(() => {
			this.plugin.saveData(this.plugin.settings).catch(() => {});
		}, 200);
	}

	isVis(key) {
		const v = this.plugin.settings && this.plugin.settings.leftPaneVisibility;
		return !v || v[key] !== false;
	}

	ensurePaneWheelListener() {
		if (this.paneWheelBound || !this.contentEl) return;
		this.paneWheelBound = true;
		this.contentEl.addEventListener('wheel', (e) => {
			if (!(e.ctrlKey || e.metaKey)) return;
			const target = e.target;
			if (target && typeof target.closest === 'function') {
				// اگر نشانگر موس روی صفحه مطالعه متن یا روی پاسخ چت‌بات باشد، فقط متن جواب کوچک/بزرگ شود
				if (target.closest('.ai-pane-study-box, .ai-pane-textarea, .ai-msg-row.is-assistant')) return;
			}
			e.preventDefault();
			const step = e.deltaY < 0 ? 5 : -5;
			this.applyPaneScale(this.getPaneScale() + step, true);
		}, { passive: false });
	}

	render() {
		const root = this.contentEl, lang = this.plugin.getLang(), t = (k, v) => this.plugin.t(k, v);
		root.empty();
		this.zoomToastEl = null;
		this.activeNoteBadgeEl = null;
		this.usagePillBtn = null;
		this.scopeBarHandle = null;
		root.setAttribute('data-ai-layout', this.plugin.settings.uiLayout || 'sectionless');
		applyAssistantTheme(root, null, 'pane', lang);
		root.style.setProperty('--ai-pane-scale', String(this.getPaneScale() / 100));
		this.ensurePaneWheelListener();

		root.classList.toggle('is-zen-focus', !!this.zenFocusMode);
		root.classList.toggle('is-pane-customize-mode', !!this.customizeMode);

		const bindCustomizeItem = (el, dragGroup, itemId, onOrderSave, onHide) => {
			if (!this.customizeMode || !el) return el;
			el.classList.add('ai-customizable-item');
			el.setAttribute('draggable', 'true');
			el.setAttribute('data-drag-group', dragGroup);
			el.setAttribute('data-drag-id', itemId);
			el.addEventListener('dragstart', (e) => {
				e.stopPropagation();
				this._dragInfo = { group: dragGroup, id: itemId };
				el.classList.add('is-dragging');
				if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', itemId); }
			});
			el.addEventListener('dragend', () => {
				el.classList.remove('is-dragging');
				this._dragInfo = null;
				root.querySelectorAll('.is-drag-over').forEach(n => n.classList.remove('is-drag-over'));
			});
			el.addEventListener('dragover', (e) => {
				if (!this._dragInfo || this._dragInfo.group !== dragGroup || this._dragInfo.id === itemId) return;
				e.preventDefault();
				e.stopPropagation();
				el.classList.add('is-drag-over');
			});
			el.addEventListener('dragleave', () => el.classList.remove('is-drag-over'));
			el.addEventListener('drop', async (e) => {
				if (!this._dragInfo || this._dragInfo.group !== dragGroup || this._dragInfo.id === itemId) return;
				e.preventDefault();
				e.stopPropagation();
				el.classList.remove('is-drag-over');
				await onOrderSave(this._dragInfo.id, itemId);
			});
			if (typeof onHide === 'function') {
				const delBtn = el.createEl('button', {
					type: 'button',
					cls: 'ai-customize-remove-btn',
					text: '✕',
					attr: { title: lang === 'en' ? 'Hide' : (lang === 'ar' ? 'إخفاء' : 'حذف / مخفی کردن') }
				});
				delBtn.addEventListener('click', async (e) => {
					e.preventDefault();
					e.stopPropagation();
					await onHide();
				});
			}
			return el;
		};

		const reorderIds = (arr, defaults, fromId, toId) => {
			const list = (Array.isArray(arr) && arr.length ? arr.slice() : defaults.slice());
			defaults.forEach(d => { if (!list.includes(d)) list.push(d); });
			const fi = list.indexOf(fromId), ti = list.indexOf(toId);
			if (fi === -1 || ti === -1 || fi === ti) return list;
			const [moved] = list.splice(fi, 1);
			list.splice(ti, 0, moved);
			return list;
		};
		this._bindCustomizeItem = bindCustomizeItem;
		this._reorderIds = reorderIds;

		// ۱. هدر بالای پنل چپ: باکس یادداشت فعال در کنار آیکون‌های کنترل و دکمه شخصی‌سازی
		const topBar = root.createDiv({ cls: 'ai-pane-topbar' });
		if (this.isVis('activeNoteRibbon')) {
			const contextRibbon = topBar.createDiv({ cls: 'ai-pane-note-ribbon is-in-topbar' });
			attachTooltip(contextRibbon, 'pane_active_note');
			contextRibbon.createSpan({ cls: 'ai-note-dot' });
			contextRibbon.createSpan({ cls: 'ai-note-ribbon-label', text: t('activeNoteLabel') });
			const targetMdView = this.plugin.getTargetMarkdownView();
			this.activeNoteBadgeEl = contextRibbon.createSpan({ cls: 'ai-note-ribbon-name', text: (targetMdView && targetMdView.file) ? targetMdView.file.basename : t('noActiveNote') });
			bindCustomizeItem(contextRibbon, 'topbar-items', 'activeNoteRibbon', async () => {}, async () => { this.plugin.settings.leftPaneVisibility.activeNoteRibbon = false; await this.plugin.saveSettings(); });
		} else {
			topBar.style.justifyContent = 'flex-end';
		}

		const topIcons = topBar.createDiv({ cls: 'ai-pane-top-icons' });
		const custTip = lang === 'en' ? 'Customize & reorder panel buttons (drag & drop or hide)' : (lang === 'ar' ? 'تخصيص وترتيب أزرار اللوحة (سحب وإفلات أو إخفاء)' : 'شخصی‌سازی و جابه‌جایی دکمه‌های پنل (درگ و دراپ یا حذف)');
		const customizeBtn = attachTooltip(topIcons.createEl('button', {
			type: 'button',
			cls: 'ai-pane-icon-btn ai-pane-customize-btn' + (this.customizeMode ? ' is-on' : ''),
			text: this.customizeMode ? '✓' : '🎛️',
			attr: { title: custTip, 'aria-label': custTip }
		}), null, { title: lang === 'en' ? 'Customize Panel' : (lang === 'ar' ? 'تخصيص اللوحة' : 'شخصی‌سازی پنل چپ'), desc: custTip });
		customizeBtn.addEventListener('click', (e) => {
			e.stopPropagation();
			this.customizeMode = !this.customizeMode;
			this.render();
		});

		const defaultTopOrder = ['helpTourBtn', 'tooltipToggleBtn', 'fontMenuBtn', 'zenToggleBtn'];
		const topOrder = (Array.isArray(this.plugin.settings.leftPaneTopIconsOrder) && this.plugin.settings.leftPaneTopIconsOrder.length) ? this.plugin.settings.leftPaneTopIconsOrder : defaultTopOrder;
		const orderedTopKeys = [...topOrder.filter(k => defaultTopOrder.includes(k)), ...defaultTopOrder.filter(k => !topOrder.includes(k))];
		orderedTopKeys.forEach(iconKey => {
			if (!this.isVis(iconKey)) return;
			let btnEl = null;
			if (iconKey === 'helpTourBtn') {
				btnEl = attachTooltip(topIcons.createEl('button', { cls: 'ai-pane-icon-btn', text: '❓' }), 'pane_help_tour');
				btnEl.addEventListener('click', () => { if (!this.customizeMode) this.plugin.tooltipTour.start(0); });
			} else if (iconKey === 'tooltipToggleBtn') {
				btnEl = attachTooltip(topIcons.createEl('button', { cls: 'ai-pane-icon-btn' + (this.plugin.settings.enableTooltips !== false ? ' is-on' : ''), text: '💬' }), 'pane_tip_toggle');
				btnEl.addEventListener('click', async () => {
					if (this.customizeMode) return;
					this.plugin.settings.enableTooltips = !(this.plugin.settings.enableTooltips !== false);
					if (!this.plugin.settings.enableTooltips && this.plugin.tooltipManager) this.plugin.tooltipManager.hide();
					await this.plugin.saveSettings();
				});
			} else if (iconKey === 'fontMenuBtn') {
				btnEl = attachTooltip(topIcons.createEl('button', { cls: 'ai-pane-icon-btn ai-font-menu-btn', text: '🔤' }), 'pane_font_menu');
				btnEl.addEventListener('click', (e) => {
					if (this.customizeMode) return;
					e.stopPropagation();
					this.toggleFontMenuPopover(btnEl);
				});
			} else if (iconKey === 'zenToggleBtn') {
				btnEl = attachTooltip(topIcons.createEl('button', { cls: 'ai-pane-icon-btn ai-zen-toggle-btn ' + (this.zenFocusMode ? 'is-hidden-eye' : 'is-active-eye') }), 'pane_zen_toggle');
				btnEl.createSpan({ cls: 'ai-zen-eye-emoji', text: '👁️' });
				btnEl.addEventListener('click', (e) => {
					if (this.customizeMode) return;
					e.stopPropagation();
					this.zenFocusMode = !this.zenFocusMode;
					this.render();
				});
			}
			if (btnEl) {
				bindCustomizeItem(btnEl, 'top-icons', iconKey, async (fromId, toId) => {
					this.plugin.settings.leftPaneTopIconsOrder = reorderIds(this.plugin.settings.leftPaneTopIconsOrder, defaultTopOrder, fromId, toId);
					await this.plugin.saveSettings();
				}, async () => {
					this.plugin.settings.leftPaneVisibility[iconKey] = false;
					await this.plugin.saveSettings();
				});
			}
		});

		if (this.customizeMode) {
			const cBar = root.createDiv({ cls: 'ai-pane-customize-banner' });
			cBar.createSpan({ cls: 'ai-pane-customize-banner-text', text: lang === 'en' ? 'Drag items to reorder or click ✕ to hide.' : (lang === 'ar' ? 'اسحب العناصر لإعادة الترتيب أو اضغط ✕ للإخفاء.' : 'حالت شخصی‌سازی: دکمه‌ها و ابزارها را با درگ و دراپ جابه‌جا کنید یا با ✕ حذف کنید.') });
			const cActs = cBar.createDiv({ cls: 'ai-pane-customize-banner-actions' });
			cActs.createEl('button', { type: 'button', cls: 'ai-pane-small-btn', text: lang === 'en' ? 'Reset' : (lang === 'ar' ? 'إعادة ضبط' : 'بازنشانی') }).addEventListener('click', async () => {
				this.plugin.settings.leftPaneVisibility = Object.assign({}, DEFAULT_SETTINGS.leftPaneVisibility);
				this.plugin.settings.leftPaneTopIconsOrder = DEFAULT_SETTINGS.leftPaneTopIconsOrder.slice();
				this.plugin.settings.leftPaneUnifiedOrder = DEFAULT_SETTINGS.leftPaneUnifiedOrder.slice();
				this.plugin.settings.leftPaneSectionsOrder = DEFAULT_SETTINGS.leftPaneSectionsOrder.slice();
				this.plugin.settings.leftPaneToolCatOrder = DEFAULT_SETTINGS.leftPaneToolCatOrder.slice();
				this.plugin.settings.leftPaneToolOrder = {};
				this.plugin.settings.leftPaneHiddenTools = [];
				await this.plugin.saveSettings();
			});
			cActs.createEl('button', { type: 'button', cls: 'mod-cta ai-pane-small-btn', text: lang === 'en' ? 'Done' : (lang === 'ar' ? 'تم' : 'اتمام') }).addEventListener('click', () => {
				this.customizeMode = false;
				this.render();
			});
		}

		const renderUnifiedBarSection = () => {
			const showAnyUnified = this.isVis('langSelect') || this.isVis('themeSelect') || this.isVis('modelSelect') || this.isVis('usagePill');
			if (!showAnyUnified) return;
			const unifiedBar = root.createDiv({ cls: 'ai-pane-unified-bar' });
			const defaultUOrder = ['langSelect', 'themeSelect', 'modelSelect', 'usagePill'];
			const uOrder = (Array.isArray(this.plugin.settings.leftPaneUnifiedOrder) && this.plugin.settings.leftPaneUnifiedOrder.length) ? this.plugin.settings.leftPaneUnifiedOrder : defaultUOrder;
			const orderedUKeys = [...uOrder.filter(k => defaultUOrder.includes(k)), ...defaultUOrder.filter(k => !uOrder.includes(k))];
			orderedUKeys.forEach(uKey => {
				if (!this.isVis(uKey)) return;
				let uEl = null;
				if (uKey === 'langSelect') {
					const langWrap = unifiedBar.createDiv({ cls: 'ai-pane-unified-item' });
					const langSelect = langWrap.createEl('select', { cls: 'ai-pane-lang-compact', attr: { 'aria-label': 'Language' } });
					attachTooltip(langSelect, 'pane_lang');
					Object.keys(SUPPORTED_LANGUAGES).forEach(code => {
						const o = langSelect.createEl('option', { value: code, text: getLocalizedLanguageLabel(lang, code, true) });
						if (lang === code) o.selected = true;
					});
					langSelect.addEventListener('change', async () => await this.plugin.setPluginLanguage(langSelect.value));
					uEl = langWrap;
				} else if (uKey === 'themeSelect') {
					const styleGroup = unifiedBar.createDiv({ cls: 'ai-pane-style-triggers' });
					const layoutLabels = getLayoutLabels(lang);
					const activePreset = this.plugin.getActiveThemePreset();
					const activePresetName = getPresetDisplayName(activePreset, lang);
					const curLayout = this.plugin.settings.uiLayout || 'sectionless';
					const themeTrigger = attachTooltip(styleGroup.createEl('button', { type: 'button', cls: 'ai-pane-style-trigger' }), 'pane_theme', { desc: activePresetName });
					themeTrigger.createSpan({ cls: 'ai-style-trig-lbl', text: '🎨 ' + t('paneThemeBtn') });
					themeTrigger.createSpan({ cls: 'ai-style-trig-caret', text: '▾' });
					themeTrigger.title = activePresetName;
					const layoutTrigger = styleGroup.createEl('button', { type: 'button', cls: 'ai-pane-style-trigger' });
					layoutTrigger.createSpan({ cls: 'ai-style-trig-lbl', text: '📐 ' + t('paneLayoutBtn') });
					layoutTrigger.createSpan({ cls: 'ai-style-trig-caret', text: '▾' });
					layoutTrigger.title = layoutLabels[curLayout] || curLayout;
					const openStyleMenu = (kind, anchorBtn, ev) => {
						if (this.customizeMode) return;
						ev.stopPropagation();
						const existing = document.querySelector('.ai-style-popover-menu');
						const sameKind = existing && existing.getAttribute('data-kind') === kind;
						if (existing) existing.remove();
						if (sameKind) return;
						const menu = document.createElement('div');
						menu.className = 'ai-style-popover-menu ai-plugin-themed ai-lang-' + lang + (isRtlLang(lang) ? ' ai-dir-rtl' : ' ai-dir-ltr');
						menu.classList.toggle('is-rich-panel', this.plugin.settings.floatingPanelRichColors !== false);
						menu.classList.add('ai-layout-' + (ASSISTANT_LAYOUT_KEYS.includes(this.plugin.settings.uiLayout) ? this.plugin.settings.uiLayout : 'sectionless'));
						menu.setAttribute('dir', isRtlLang(lang) ? 'rtl' : 'ltr');
						menu.setAttribute('data-kind', kind);
						applyGlobalFontVars(menu);
						if (kind === 'theme') {
							const richRow = menu.createEl('label', { cls: 'hvi-fp-rich-toggle' });
							const richChk = richRow.createEl('input', { type: 'checkbox', cls: 'hvi-fp-rich-chk' });
							richChk.checked = this.plugin.settings.floatingPanelRichColors !== false;
							richRow.createSpan({ cls: 'hvi-fp-rich-lbl', text: noorT(lang, 'pe.richPanelChip') });
							richRow.addEventListener('click', (e) => e.stopPropagation());
							richChk.addEventListener('change', async (e) => {
								e.stopPropagation();
								this.plugin.settings.floatingPanelRichColors = richChk.checked;
								menu.classList.toggle('is-rich-panel', richChk.checked);
								await this.plugin.saveSettings();
							});
							const list = menu.createDiv({ cls: 'hvi-fp-theme-list' });
							const isDark = !!(document.body && document.body.classList.contains('theme-dark'));
							const allPresets = this.plugin.getAllThemePresets();
							allPresets.forEach(p => {
								const isActive = String(p.id) === String(this.plugin.settings.activeStylePresetId);
								const rowBtn = list.createEl('button', { type: 'button', cls: 'hvi-fp-theme-item' + (isActive ? ' is-active' : '') });
								rowBtn.createSpan({ cls: 'ai-style-item-chk', text: isActive ? '✓' : '' });
								buildPresetMockup(rowBtn, isDark ? p.dark : p.light, true);
								rowBtn.createSpan({ cls: 'hvi-fp-theme-item-name', text: getPresetDisplayName(p, lang) });
								rowBtn.addEventListener('click', async (e) => {
									e.stopPropagation();
									menu.remove();
									await this.plugin.applyStyleSettingsPreset(p);
								});
							});
						} else {
							const items = ASSISTANT_LAYOUTS.map(([k]) => [k, layoutLabels[k] || k]);
							const activeVal = this.plugin.settings.uiLayout || 'sectionless';
							items.forEach(([val, lbl], idx) => {
								const isActive = val === activeVal;
								const lDesc = getLayoutDesc(val, lang);
								const numTxt = formatLayoutNumber(idx + 1, lang) + '.';
								const itemBtn = attachTooltip(menu.createEl('button', {
									type: 'button',
									cls: 'ai-style-popover-item ai-layout-popover-item' + (isActive ? ' is-active' : ''),
									attr: { title: lDesc, 'aria-label': numTxt + ' ' + lbl + ': ' + lDesc }
								}), null, { title: numTxt + ' ' + lbl, desc: lDesc });
								itemBtn.createSpan({ cls: 'ai-style-item-chk', text: isActive ? '✓' : '' });
								itemBtn.createSpan({ cls: 'ai-layout-item-num', text: numTxt });
								itemBtn.createSpan({ cls: 'ai-style-item-lbl', text: lbl });
								itemBtn.addEventListener('click', async (e) => {
									e.stopPropagation();
									this.plugin.settings.uiLayout = val;
									menu.remove();
									await this.plugin.saveSettings();
								});
							});
						}
						document.body.appendChild(menu);
						const rect = anchorBtn.getBoundingClientRect();
						const menuRect = menu.getBoundingClientRect();
						const leftPos = Math.max(8, Math.min(window.innerWidth - menuRect.width - 8, isRtlLang(lang) ? (rect.right - menuRect.width) : rect.left));
						const topPos = Math.min(window.innerHeight - menuRect.height - 8, rect.bottom + 4);
						menu.style.left = Math.round(leftPos) + 'px';
						menu.style.top = Math.round(Math.max(8, topPos)) + 'px';
						const onDocClick = (docEv) => {
							if (!menu.contains(docEv.target) && docEv.target !== anchorBtn && !anchorBtn.contains(docEv.target)) {
								menu.remove();
								document.removeEventListener('click', onDocClick, true);
							}
						};
						window.setTimeout(() => document.addEventListener('click', onDocClick, true), 0);
					};
					themeTrigger.addEventListener('click', (e) => openStyleMenu('theme', themeTrigger, e));
					layoutTrigger.addEventListener('click', (e) => openStyleMenu('layout', layoutTrigger, e));
					uEl = styleGroup;
				} else if (uKey === 'modelSelect') {
					const modelBox = unifiedBar.createDiv({ cls: 'ai-pane-model-box' });
					const modelSelect = attachTooltip(modelBox.createEl('select', { cls: 'ai-pane-model-select', attr: { 'aria-label': 'Top 5 API Models' } }), 'pane_top5_model');
					const top5 = this.plugin.getTop5ModelsForCurrentApi();
					top5.forEach(mId => {
						const opt = modelSelect.createEl('option', { value: mId, text: mId });
						if (mId === this.plugin.settings.modelName) opt.selected = true;
					});
					modelSelect.addEventListener('change', async () => {
						this.plugin.settings.modelName = modelSelect.value;
						await this.plugin.saveSettings();
						new Notice(t('noticeModelSwitched', { model: modelSelect.value }));
					});
					const syncModelsBtn = attachTooltip(modelBox.createEl('button', { cls: 'ai-pane-icon-btn', text: '🔄' }), 'pane_top5_refresh');
					syncModelsBtn.addEventListener('click', async () => {
						if (this.customizeMode) return;
						syncModelsBtn.disabled = true; syncModelsBtn.setText('⏳');
						try { await this.plugin.refreshTop5ModelsForCurrentApi(); new Notice(t('noticeTop5Updated')); }
						catch (e) { new Notice(e.message, 8000); }
						finally { syncModelsBtn.disabled = false; syncModelsBtn.setText('🔄'); }
					});
					uEl = modelBox;
				} else if (uKey === 'usagePill') {
					const todayUsage = this.plugin.getTodayUsage();
					this.usagePillBtn = attachTooltip(unifiedBar.createEl('button', {
						cls: 'ai-usage-pill-btn',
						text: t('usagePillTiny', { tokens: formatCompactNumber(todayUsage.totalTokens || 0) })
					}), 'pane_usage_pill', { desc: t('usagePillShort', { tokens: formatCompactNumber(todayUsage.totalTokens || 0), bytes: formatDataBytes(todayUsage.bytes || 0) }) });
					this.usagePillBtn.addEventListener('click', () => { if (!this.customizeMode) new DataUsageModal(this.app, this.plugin).open(); });
					uEl = this.usagePillBtn;
				}
				if (uEl) {
					bindCustomizeItem(uEl, 'unified-bar', uKey, async (fromId, toId) => {
						this.plugin.settings.leftPaneUnifiedOrder = reorderIds(this.plugin.settings.leftPaneUnifiedOrder, defaultUOrder, fromId, toId);
						await this.plugin.saveSettings();
					}, async () => {
						this.plugin.settings.leftPaneVisibility[uKey] = false;
						await this.plugin.saveSettings();
					});
				}
			});
			bindCustomizeItem(unifiedBar, 'pane-sections', 'unifiedBar', async (fromId, toId) => {
				this.plugin.settings.leftPaneSectionsOrder = reorderIds(this.plugin.settings.leftPaneSectionsOrder, ['unifiedBar', 'scopeBar', 'tabsArea', 'brandHeader'], fromId, toId);
				await this.plugin.saveSettings();
			});
		};

		const renderScopeSection = () => {
			if (!this.isVis('scopeBar')) return;
			this.scopeBarHandle = renderScopeSelectorBar(root, this.plugin, {});
			if (this.scopeBarHandle && this.scopeBarHandle.barEl) {
				bindCustomizeItem(this.scopeBarHandle.barEl, 'pane-sections', 'scopeBar', async (fromId, toId) => {
					this.plugin.settings.leftPaneSectionsOrder = reorderIds(this.plugin.settings.leftPaneSectionsOrder, ['unifiedBar', 'scopeBar', 'tabsArea', 'brandHeader'], fromId, toId);
					await this.plugin.saveSettings();
				}, async () => {
					this.plugin.settings.leftPaneVisibility.scopeBar = false;
					await this.plugin.saveSettings();
				});
			}
		};

		const renderTabsSection = () => {
			const secWrap = root.createDiv({ cls: 'ai-pane-tabs-section-wrap' });
			this.progressSlotEl = secWrap.createDiv({ cls: 'ai-pane-progress-slot' });
			if (this.plugin.progressTracker && this.plugin.progressTracker.activeTask) this.plugin.progressTracker.syncLeftPaneSlots();
			const tabsWrap = secWrap.createDiv({ cls: 'ai-pane-tabs-wrap' });
			const navTabs = tabsWrap.createDiv({ cls: 'ai-pane-tabs-3' });
			const historyCount = (this.plugin.studyHistory || []).length;
			[
				{ id: 'chat', label: t('tabChat'), badge: this.plugin.chatHistory.length > 0 ? String(Math.ceil(this.plugin.chatHistory.length / 2)) : '' },
				{ id: 'tools', label: t('tabTools'), badge: '' },
				{ id: 'study', label: t('tabStudy'), badge: historyCount > 0 ? String(historyCount) : (this.stateData ? '●' : '') }
			].forEach(tab => {
				const isStudy = tab.id === 'study';
				const btn = navTabs.createEl('button', { cls: 'ai-pane-tab-btn' + (this.activeTab === tab.id ? ' is-active' : '') + (isStudy && this.studyDropdownOpen ? ' is-open' : '') });
				btn.createSpan({ text: tab.label });
				if (tab.badge) btn.createSpan({ cls: 'ai-tab-badge', text: tab.badge });
				if (isStudy && historyCount > 0) btn.createSpan({ cls: 'ai-tab-caret', text: '▾' });
				attachTooltip(btn, 'tab_' + tab.id);
				btn.addEventListener('click', (e) => {
					e.stopPropagation();
					if (isStudy) {
						if (this.activeTab === 'study') { this.studyDropdownOpen = !this.studyDropdownOpen; this.render(); }
						else { this.activeTab = 'study'; this.studyDropdownOpen = false; this.render(); }
					} else { this.switchTab(tab.id); }
				});
			});
			if (this.activeTab === 'study' && this.studyDropdownOpen) this.renderStudyHistoryDropdown(tabsWrap);
			const bodyContainer = secWrap.createDiv({ cls: 'ai-pane-body' });
			if (this.activeTab === 'chat') this.renderChatbotTab(bodyContainer);
			else if (this.activeTab === 'tools') this.renderCategorizedToolsTab(bodyContainer);
			else this.renderStudyOutputTab(bodyContainer);
			bindCustomizeItem(secWrap, 'pane-sections', 'tabsArea', async (fromId, toId) => {
				this.plugin.settings.leftPaneSectionsOrder = reorderIds(this.plugin.settings.leftPaneSectionsOrder, ['unifiedBar', 'scopeBar', 'tabsArea', 'brandHeader'], fromId, toId);
				await this.plugin.saveSettings();
			});
		};

		const renderBrandSection = () => {
			const bottomBrand = root.createDiv({ cls: 'ai-pane-bottom-brand ai-hdr-9-outer is-in-pane' });
			const hdrInner = bottomBrand.createDiv({ cls: 'ai-hdr-9' });
			hdrInner.createSpan({ cls: 'ai-hdr-9-ver', text: 'v' + PLUGIN_VERSION });
			hdrInner.createSpan({ cls: 'ai-hdr-9-title', text: PLUGIN_BRAND_NAME });
			hdrInner.createSpan({ cls: 'ai-hdr-9-author', text: '(' + PLUGIN_AUTHOR + ')' });
			hdrInner.createSpan({ cls: 'ai-hdr-9-spark', text: '✨' });
			const settingsTitle = lang === 'en' ? 'Plugin Settings' : (lang === 'ar' ? 'إعدادات الإضافة' : 'تنظیمات پلاگین');
			const settingsBtn = bottomBrand.createEl('button', {
				type: 'button',
				cls: 'ai-pane-icon-btn ai-pane-bottom-settings-btn',
				text: '⚙️',
				attr: { 'aria-label': settingsTitle, title: settingsTitle }
			});
			settingsBtn.addEventListener('click', (e) => {
				e.stopPropagation();
				if (this.app.setting && typeof this.app.setting.open === 'function') {
					this.app.setting.open();
					if (typeof this.app.setting.openTabById === 'function') this.app.setting.openTabById(this.plugin.manifest.id);
				}
			});
		};

		const defaultSecOrder = ['unifiedBar', 'scopeBar', 'tabsArea'];
		const secOrder = (Array.isArray(this.plugin.settings.leftPaneSectionsOrder) && this.plugin.settings.leftPaneSectionsOrder.length) ? this.plugin.settings.leftPaneSectionsOrder : defaultSecOrder;
		const orderedSecKeys = [...secOrder.filter(k => defaultSecOrder.includes(k)), ...defaultSecOrder.filter(k => !secOrder.includes(k))];
		orderedSecKeys.forEach(sKey => {
			if (sKey === 'unifiedBar') renderUnifiedBarSection();
			else if (sKey === 'scopeBar') renderScopeSection();
			else if (sKey === 'tabsArea') renderTabsSection();
		});
		renderBrandSection();
	}

	renderStudyHistoryDropdown(parentEl) {
		const t = (k, v) => this.plugin.t(k, v);
		const lang = this.plugin.getLang();
		const history = this.plugin.studyHistory || [];
		const validIds = new Set(history.map(h => h.id));
		Array.from(this.selectedHistoryIds).forEach(id => { if (!validIds.has(id)) this.selectedHistoryIds.delete(id); });

		const dropdown = parentEl.createDiv({ cls: 'ai-study-history-dropdown' });

		const head = dropdown.createDiv({ cls: 'ai-study-history-head' });
		head.createSpan({ cls: 'ai-study-history-head-title', text: '📚 ' + t('studyHistoryTitle') });
		const headBtns = head.createDiv({ cls: 'ai-study-history-head-btns' });
		const delSelBtn = headBtns.createEl('button', {
			cls: 'ai-study-history-clear ai-btn-danger',
			text: t('studyHistoryDeleteSel', { count: toLocalizedDigits(this.selectedHistoryIds.size, lang, true) })
		});
		const syncDelSelBtn = () => {
			if (this.selectedHistoryIds.size > 0) {
				delSelBtn.style.display = '';
				delSelBtn.setText(t('studyHistoryDeleteSel', { count: toLocalizedDigits(this.selectedHistoryIds.size, lang, true) }));
			} else {
				delSelBtn.style.display = 'none';
			}
		};
		syncDelSelBtn();
		delSelBtn.addEventListener('click', (e) => {
			e.stopPropagation();
			const toDel = new Set(this.selectedHistoryIds);
			this.plugin.deleteStudyHistoryByIds(toDel);
			if (this.stateData && toDel.has(this.stateData.id)) {
				this.stateData = (this.plugin.studyHistory && this.plugin.studyHistory[0]) || null;
				this.plugin.leftPaneState = this.stateData;
			}
			this.selectedHistoryIds.clear();
			this.render();
		});
		if (history.length > 0) {
			headBtns.createEl('button', { cls: 'ai-study-history-clear ai-btn-danger', text: t('studyHistoryClear') }).addEventListener('click', (e) => {
				e.stopPropagation();
				this.plugin.clearStudyHistory();
				this.selectedHistoryIds.clear();
				this.studyDropdownOpen = false;
				this.render();
			});
		}

		if (!history.length) {
			dropdown.createDiv({ cls: 'ai-study-history-empty', text: t('studyHistoryEmpty') });
			return;
		}

		const activeMdView = this.plugin.getTargetMarkdownView();
		const activeFile = (activeMdView && activeMdView.file) ? activeMdView.file : null;
		const list = dropdown.createDiv({ cls: 'ai-study-history-list' });
		history.slice(0, MAX_STUDY_HISTORY).forEach((item, idx) => {
			const isCurrent = !!(this.stateData && this.stateData.id && item.id === this.stateData.id);
			const isChecked = this.selectedHistoryIds.has(item.id);
			const isActiveNote = !!(activeFile && ((item.notePath && item.notePath === activeFile.path) || (!item.notePath && item.noteName && item.noteName === activeFile.basename)));
			const rowWrap = list.createDiv({ cls: 'ai-study-history-row' + (isActiveNote ? ' is-active-note' : '') + (isCurrent ? ' is-current' : '') + (isChecked ? ' is-checked' : '') });
			const chkWrap = rowWrap.createEl('label', { cls: 'ai-study-history-chk-wrap' });
			const chk = chkWrap.createEl('input', { type: 'checkbox', cls: 'ai-study-history-chk' });
			chk.checked = isChecked;
			chkWrap.addEventListener('click', (e) => e.stopPropagation());
			chk.addEventListener('change', (e) => {
				e.stopPropagation();
				if (chk.checked) this.selectedHistoryIds.add(item.id);
				else this.selectedHistoryIds.delete(item.id);
				rowWrap.classList.toggle('is-checked', chk.checked);
				syncDelSelBtn();
			});

			const rowBtn = rowWrap.createEl('button', { cls: 'ai-study-history-item' + (isCurrent ? ' is-current' : '') });
			const top = rowBtn.createDiv({ cls: 'ai-study-history-item-top' });
			top.createSpan({ cls: 'ai-study-history-item-title', text: toLocalizedDigits(idx + 1, lang, true) + '. ' + this.getHistoryKindIcon(item) + ' ' + (item.title || PLUGIN_BRAND_NAME) });

			const srcBox = rowBtn.createDiv({ cls: 'ai-study-history-context' });
			if (item.noteName) {
				const fileLine = srcBox.createDiv({ cls: 'ai-study-history-file-row' });
				fileLine.createSpan({ cls: 'ai-study-history-k', text: '📄 ' + t('studyHistoryFileLabel') + ' ' });
				fileLine.createSpan({ cls: 'ai-study-history-v', text: item.noteName });
			}
			const kindTag = item.sourceKind === 'headings' ? ('☑️ ' + t('studySourceHeadings'))
				: (item.sourceKind === 'selection' || item.isSelection ? ('✂️ ' + t('studySourceSel'))
				: (item.sourceKind === 'chat' ? ('❓ ' + t('studySourceChat')) : ('📝 ' + t('studySourceNote'))));
			const srcSnippet = String(item.sourceLabel || item.sourceQuestion || item.sourceText || item.selectedText || item.query || '').replace(/\s+/g, ' ').trim();
			const srcLine = srcBox.createDiv({ cls: 'ai-study-history-source-row' });
			srcLine.createSpan({ cls: 'ai-study-history-k', text: t('studyHistorySourceLabel') + ' ' + kindTag + (srcSnippet ? ': ' : '') });
			if (srcSnippet) srcLine.createSpan({ cls: 'ai-study-history-v', text: '«' + srcSnippet.slice(0, 72) + (srcSnippet.length > 72 ? '…' : '') + '»' });

			rowBtn.addEventListener('click', (e) => {
				e.stopPropagation();
				this.stateData = Object.assign({}, item);
				this.plugin.leftPaneState = this.stateData;
				this.studyDropdownOpen = false;
				this.activeTab = 'study';
				this.render();
			});
		});
	}

	renderChatbotTab(container) {
		const t = (k, v) => this.plugin.t(k, v);
		const chatLayout = container.createDiv({ cls: 'ai-chat-layout' });
		if (this.plugin.chatHistory.length > 0) {
			const subHeader = chatLayout.createDiv({ cls: 'ai-chat-subheader' });
			attachTooltip(subHeader.createEl('button', { cls: 'ai-chat-clear-btn ai-btn-danger', text: t('chatClear') }), 'chat_clear').addEventListener('click', () => { this.plugin.chatHistory = []; this.render(); });
		}

		const getChatScale = () => {
			const v = parseInt(this.plugin.settings.chatFontScale, 10);
			return (!isNaN(v) && v >= 60 && v <= 220) ? v : 100;
		};
		let chatZoomSlider = null, chatZoomPct = null;
		const applyChatScale = (newScale) => {
			const clamped = Math.max(60, Math.min(220, Math.round(newScale / 5) * 5));
			this.plugin.settings.chatFontScale = clamped;
			messagesArea.style.setProperty('--ai-chat-font-scale', String(clamped / 100));
			if (chatZoomSlider) chatZoomSlider.value = String(clamped);
			if (chatZoomPct) chatZoomPct.setText(clamped + '%');
			if (this.chatZoomSaveTimer) window.clearTimeout(this.chatZoomSaveTimer);
			this.chatZoomSaveTimer = window.setTimeout(() => { this.plugin.saveData(this.plugin.settings).catch(() => {}); }, 200);
		};

		if (this.plugin.chatHistory.length > 0 && this.isVis('chatZoomBar')) {
			const cScale = getChatScale();
			const chatZoomBar = attachTooltip(chatLayout.createDiv({ cls: 'ai-study-zoom-bar ai-chat-zoom-bar' }), 'study_zoom_bar');
			chatZoomBar.createSpan({ cls: 'ai-study-zoom-label', text: t('studyZoomLabel') });
			const cMinus = chatZoomBar.createEl('button', { cls: 'ai-pane-icon-btn ai-study-zoom-btn', text: 'A−' });
			chatZoomSlider = chatZoomBar.createEl('input', { type: 'range', cls: 'ai-study-zoom-slider' });
			chatZoomSlider.min = '60'; chatZoomSlider.max = '220'; chatZoomSlider.step = '5'; chatZoomSlider.value = String(cScale);
			const cPlus = chatZoomBar.createEl('button', { cls: 'ai-pane-icon-btn ai-study-zoom-btn', text: 'A+' });
			chatZoomPct = attachTooltip(chatZoomBar.createEl('button', { cls: 'ai-study-zoom-pct', text: cScale + '%' }), 'study_zoom_reset');
			cMinus.addEventListener('click', () => applyChatScale(getChatScale() - 10));
			cPlus.addEventListener('click', () => applyChatScale(getChatScale() + 10));
			chatZoomSlider.addEventListener('input', () => applyChatScale(parseInt(chatZoomSlider.value, 10) || 100));
			chatZoomPct.addEventListener('click', () => applyChatScale(100));
			chatZoomBar.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); applyChatScale(getChatScale() + (e.deltaY < 0 ? 5 : -5)); }, { passive: false });
		}

		const messagesArea = chatLayout.createDiv({ cls: 'ai-chat-stream' });
		messagesArea.style.setProperty('--ai-chat-font-scale', String(getChatScale() / 100));
		messagesArea.addEventListener('wheel', (e) => {
			if (!(e.ctrlKey || e.metaKey)) return;
			const onAssistantAnswer = e.target && typeof e.target.closest === 'function' && !!e.target.closest('.ai-msg-row.is-assistant');
			if (onAssistantAnswer) {
				e.preventDefault();
				e.stopPropagation();
				const next = Math.max(60, Math.min(220, Math.round((getChatScale() + (e.deltaY < 0 ? 5 : -5)) / 5) * 5));
				applyChatScale(next);
				this.showZoomToast(t('zoomToastAnswer', { pct: next }));
			}
		}, { passive: false });
		let submitQuestionFn = null;

		if (this.plugin.chatHistory.length === 0) {
			const emptyHero = messagesArea.createDiv({ cls: 'ai-chat-empty-hero' });
			emptyHero.createDiv({ cls: 'ai-chat-empty-orb', text: '🤖' });
			emptyHero.createEl('h4', { text: t('chatEmptyTitle') });
			emptyHero.createEl('p', { text: t('chatEmptyDesc') });
			const starterGrid = emptyHero.createDiv({ cls: 'ai-chat-starter-grid' });
			[{ icon: '💡', title: t('starter1Title'), desc: t('starter1Desc'), prompt: t('starter1Prompt') }, { icon: '⚖️', title: t('starter2Title'), desc: t('starter2Desc'), prompt: t('starter2Prompt') }, { icon: '❓', title: t('starter3Title'), desc: t('starter3Desc'), prompt: t('starter3Prompt') }, { icon: '📖', title: t('starter4Title'), desc: t('starter4Desc'), prompt: t('starter4Prompt') }, { icon: '📚', title: t('starter5Title'), desc: t('starter5Desc'), prompt: t('starter5Prompt') }].forEach(item => {
				const card = starterGrid.createEl('button', { cls: 'ai-chat-starter-card' });
				card.createSpan({ cls: 'ai-starter-icon', text: item.icon });
				const info = card.createDiv({ cls: 'ai-starter-info' });
				info.createDiv({ cls: 'ai-starter-title', text: item.title });
				info.createDiv({ cls: 'ai-starter-desc', text: item.desc });
				card.addEventListener('click', () => { if (submitQuestionFn) submitQuestionFn(item.prompt); });
			});
		} else {
			const targetMd = this.plugin.getTargetMarkdownView(), sourcePath = (targetMd && targetMd.file) ? targetMd.file.path : '';
			this.plugin.chatHistory.forEach((msg) => {
				const row = messagesArea.createDiv({ cls: 'ai-msg-row ' + (msg.role === 'user' ? 'is-user' : 'is-assistant') });
				const card = row.createDiv({ cls: 'ai-msg-card' });
				const header = card.createDiv({ cls: 'ai-msg-header' });
				header.createSpan({ cls: 'ai-msg-author', text: msg.role === 'user' ? t('msgUser') : t('msgAssistant') });
				if (msg.noteTitle && msg.role === 'user') header.createSpan({ cls: 'ai-msg-note-chip', text: msg.noteTitle });
				if (msg.role === 'assistant') {
					const curIdx = this.plugin.chatHistory.indexOf(msg);
					const prevUser = (curIdx > 0 && this.plugin.chatHistory[curIdx - 1] && this.plugin.chatHistory[curIdx - 1].role === 'user') ? this.plugin.chatHistory[curIdx - 1] : null;
					const questionTitle = (prevUser && prevUser.content && String(prevUser.content).trim()) ? prevUser.content : t('chatTaskLabel');
					const footer = card.createDiv({ cls: 'ai-msg-footer is-top-actions' });
					attachTooltip(footer.createEl('button', { cls: 'ai-msg-tool-btn', text: t('btnCopy') }), 'chat_msg_copy').addEventListener('click', async () => { await navigator.clipboard.writeText(msg.content); new Notice(t('noticeCopied')); });
					attachTooltip(footer.createEl('button', { cls: 'ai-msg-tool-btn', text: t('btnAppendEnd') }), 'chat_msg_append').addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.appendBlockToEditor(ed, this.plugin.formatWithH2Heading(questionTitle, msg.content)); });
					attachTooltip(footer.createEl('button', { cls: 'ai-msg-tool-btn', text: t('btnInsertCallout') }), 'chat_msg_callout').addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.insertResultAsCalloutOrFootnote(ed, msg.content, 'callout', 'explain', questionTitle, false, '', null, null); });
					attachTooltip(footer.createEl('button', { cls: 'ai-msg-tool-btn', text: t('btnMoveStudy') }), 'chat_msg_study').addEventListener('click', () => {
						const mdV = this.plugin.getTargetMarkdownView();
						this.setStateData({
							kind: 'text',
							title: t('chatTaskLabel'),
							resultText: msg.content.trim(),
							actionType: 'explain',
							isSelection: !!(prevUser && prevUser.isSelection),
							sourceKind: 'chat',
							sourceQuestion: prevUser ? prevUser.content : '',
							sourceText: (prevUser && prevUser.sourceText) ? prevUser.sourceText : '',
							noteName: (msg.rawNoteName || (mdV && mdV.file ? mdV.file.basename : '')),
							notePath: (msg.notePath || (mdV && mdV.file ? mdV.file.path : '')),
							activeView: mdV,
							editor: this.getTargetEditor()
						});
					});
					createSaveDropdownControl(footer, this.plugin, () => {
						const mdV = this.plugin.getTargetMarkdownView();
						return {
							title: t('chatTaskLabel'),
							resultText: msg.content.trim(),
							sourceQuestion: prevUser ? prevUser.content : '',
							noteName: (msg.rawNoteName || (mdV && mdV.file ? mdV.file.basename : '')),
							notePath: (msg.notePath || (mdV && mdV.file ? mdV.file.path : '')),
							activeView: mdV
						};
					}, 'ai-msg-tool-btn ai-save-note-btn', 'btnSaveShort');
					const editMsgBtn = attachTooltip(footer.createEl('button', { cls: 'ai-msg-tool-btn', text: t('chatEditMsg') }), 'chat_msg_edit');
					const contentWrap = card.createDiv({ cls: 'ai-msg-content-wrap' });
					let isEditingMsg = false;
					const renderMsgBody = (preserveHeight = 0) => {
						contentWrap.empty();
						if (isEditingMsg) {
							editMsgBtn.setText(t('chatSaveEditMsg'));
							const ta = contentWrap.createEl('textarea', { cls: 'ai-textarea-box ai-chat-edit-textarea' });
							ta.value = msg.content;
							const syncTaHeight = () => {
								const minH = Math.max(preserveHeight || 0, 100);
								ta.style.height = 'auto';
								ta.style.height = Math.max(minH, ta.scrollHeight + 4) + 'px';
							};
							requestAnimationFrame(syncTaHeight);
							ta.addEventListener('input', () => { msg.content = ta.value; syncTaHeight(); });
						} else {
							editMsgBtn.setText(t('chatEditMsg'));
							safeRenderMarkdown(this.app, msg.content, contentWrap.createDiv({ cls: 'ai-msg-content markdown-rendered' }), sourcePath, this);
						}
					};
					renderMsgBody(0);
					editMsgBtn.addEventListener('click', () => {
						let h = 0;
						if (!isEditingMsg) {
							const curEl = contentWrap.querySelector('.ai-msg-content');
							if (curEl) h = Math.round(curEl.getBoundingClientRect().height);
						}
						isEditingMsg = !isEditingMsg;
						renderMsgBody(h);
					});
				} else {
					safeRenderMarkdown(this.app, msg.content, card.createDiv({ cls: 'ai-msg-content markdown-rendered' }), sourcePath, this);
				}
			});
		}

		window.setTimeout(() => { messagesArea.scrollTop = messagesArea.scrollHeight; }, 25);
		const lang = this.plugin.getLang();

		const dock = chatLayout.createDiv({ cls: 'ai-chat-dock' });

		// ۱. چهار منوی کشویی چندانتخابی (پژوهشی، پژوهش و مطالعه حرفه‌ای، منتخب کاربر، کوتاه) در یک ردیف ۴تایی کنار هم
		const dropdownsWrap = dock.createDiv({ cls: 'ai-chat-prompt-dropdowns' });
		if (!this.isVis('chatPromptDropdowns')) dropdownsWrap.style.display = 'none';
		const selectedBar = dock.createDiv({ cls: 'ai-selected-prompts-bar' });

		if (!Array.isArray(this.selectedAllPromptIds)) {
			this.selectedAllPromptIds = [].concat(this.selectedResearchIds || [], this.selectedCuratedIds || [], this.selectedShortIds || []);
		}
		const pickerApi = this.plugin.createChatPromptPicker({
			dropdownsParent: dropdownsWrap,
			selectedBar,
			selectedIdsRef: this.selectedAllPromptIds,
			stateRef: this,
			compactMode: false
		});
		const getSelectedPromptsOrdered = pickerApi.getSelectedPromptsOrdered;
		this.closePromptMenuDom = pickerApi.closeMenu;

		// ۲. کادر سوال پرسیدن + پاپ‌اور هوشمند ۴ قید علمی (نمایش بالای ۴ دکمه پرامپت با شفافیت ۵۰٪ و مخفی هنگام تایپ)
		const constraintsPopover = dock.createDiv({ cls: 'ai-chat-constraints-popover ai-constraints-above-prompts' });
		constraintsPopover.createDiv({ cls: 'ai-constraints-notice-head', text: '🔒 ' + t('chatConstraintsActiveHead') });
		const constraintsPills = constraintsPopover.createDiv({ cls: 'ai-constraints-notice-pills' });
		CHAT_ACADEMIC_CONSTRAINTS.forEach(item => {
			const shortKey = lang + 'Short';
			constraintsPills.createSpan({ cls: 'ai-constraint-pill', text: '✓ ' + (item[shortKey] || item.faShort || item[lang] || item.fa) });
		});
		const inputBox = dock.createDiv({ cls: 'ai-chat-input-shell' });
		const chatInput = inputBox.createEl('textarea', { cls: 'ai-chat-textarea', placeholder: t('chatPlaceholder') });
		if (this.chatDraftText) chatInput.value = this.chatDraftText;
		const hideConstraintsOnTyping = () => { dock.classList.add('is-typing-constraints-hidden'); };
		const restoreConstraintsHover = () => { dock.classList.remove('is-typing-constraints-hidden'); };
		inputBox.addEventListener('mouseenter', () => {
			if (document.activeElement !== chatInput) dock.classList.add('is-hovering-chat-input');
		});
		inputBox.addEventListener('mouseleave', () => {
			dock.classList.remove('is-hovering-chat-input');
		});
		chatInput.addEventListener('focus', hideConstraintsOnTyping);
		chatInput.addEventListener('blur', restoreConstraintsHover);
		chatInput.addEventListener('input', () => {
			this.chatDraftText = chatInput.value;
			hideConstraintsOnTyping();
		});
		const dockFooter = inputBox.createDiv({ cls: 'ai-chat-dock-footer' });
		dockFooter.createSpan({ cls: 'ai-chat-hint', text: t('chatHint') });
		const dockActions = dockFooter.createDiv({ cls: 'ai-chat-footer-actions' });
		this.plugin.createResponseLanguageSelect(dockActions);
		const sendBtn = dockActions.createEl('button', { cls: 'mod-cta ai-chat-submit-btn', text: this.isSendingChat ? t('chatSending') : t('chatSend') });
		sendBtn.disabled = this.isSendingChat;

		submitQuestionFn = async (rawText) => {
			if (this.isSendingChat) return;
			const isStarter = typeof rawText === 'string' && rawText.trim().length > 0;
			const typedText = isStarter ? rawText.trim() : (chatInput.value || '').trim();
			const selectedPrompts = isStarter ? [] : getSelectedPromptsOrdered();
			if (!typedText && !selectedPrompts.length) return;

			const parts = [];
			if (selectedPrompts.length === 1 && !typedText) {
				parts.push(selectedPrompts[0].payload);
			} else if (selectedPrompts.length > 0) {
				parts.push(t('chatMultiPromptLead') + '\n' + selectedPrompts.map((p, i) => toLocalizedDigits(i + 1, lang, true) + '. ' + p.payload).join('\n'));
				if (typedText) parts.push(t('chatExtraNoteLead') + '\n' + typedText);
			} else {
				parts.push(typedText);
			}

			const question = parts.join('\n\n').trim();
			const targetMd = this.plugin.getTargetMarkdownView();
			const effScope = this.plugin.getEffectiveScope(targetMd ? targetMd.editor : null);
			const baseTitle = (targetMd && targetMd.file) ? targetMd.file.basename : t('noActiveNote');
			const notePath = (targetMd && targetMd.file) ? targetMd.file.path : '';
			const resolvedMeta = (targetMd && targetMd.editor) ? this.plugin.resolveTargetText(targetMd.editor, effScope) : { text: '', isSelection: false };
			const noteTitle = effScope === 'selection' ? ('✂️ ' + baseTitle) : baseTitle;
			this.plugin.chatHistory.push({ role: 'user', content: question, noteTitle, rawNoteName: baseTitle, notePath, isSelection: resolvedMeta.isSelection, sourceText: (resolvedMeta.text || '').slice(0, 240) });
			if (!isStarter) {
				chatInput.value = '';
				this.chatDraftText = '';
				this.selectedAllPromptIds = [];
				this.selectedResearchIds = [];
				this.selectedCuratedIds = [];
				this.selectedShortIds = [];
			}
			this.openPromptMenu = null;
			this.isSendingChat = true;
			this.render();
			try { this.plugin.chatHistory.push({ role: 'assistant', content: (await this.plugin.sendChatMessageWithNoteContext(question, effScope) || '').trim(), noteTitle, rawNoteName: baseTitle, notePath }); }
			catch (err) { if (err.name !== 'AbortError') this.plugin.chatHistory.push({ role: 'assistant', content: '⚠️ **Error:** ' + err.message }); }
			finally { this.isSendingChat = false; this.render(); }
		};
		sendBtn.addEventListener('click', () => submitQuestionFn());
		chatInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitQuestionFn(); } });
	}

	renderCategorizedToolsTab(container) {
		const toolsWrap = container.createDiv({ cls: 'ai-tools-catalog' });
		const cats = this.plugin.getCategorizedActions(false, true);
		const hiddenTools = Array.isArray(this.plugin.settings.leftPaneHiddenTools) ? this.plugin.settings.leftPaneHiddenTools : [];
		const defaultCatIds = cats.map(c => c.id);
		const savedCatOrder = Array.isArray(this.plugin.settings.leftPaneToolCatOrder) ? this.plugin.settings.leftPaneToolCatOrder : defaultCatIds;
		const orderedCats = [
			...savedCatOrder.map(id => cats.find(c => c.id === id)).filter(Boolean),
			...cats.filter(c => !savedCatOrder.includes(c.id))
		];
		orderedCats.forEach(cat => {
			if (hiddenTools.includes('cat:' + cat.id)) return;
			const catItems = cat.items.map((item, idx) => Object.assign({}, item, { _toolId: item.key || ('custom_' + idx + '_' + item.title) }))
				.filter(item => !hiddenTools.includes(item._toolId));
			if (!catItems.length && !this.customizeMode) return;
			const defaultItemIds = catItems.map(i => i._toolId);
			const savedItemOrder = (this.plugin.settings.leftPaneToolOrder && Array.isArray(this.plugin.settings.leftPaneToolOrder[cat.id])) ? this.plugin.settings.leftPaneToolOrder[cat.id] : defaultItemIds;
			const orderedItems = [
				...savedItemOrder.map(id => catItems.find(i => i._toolId === id)).filter(Boolean),
				...catItems.filter(i => !savedItemOrder.includes(i._toolId))
			];
			const section = toolsWrap.createDiv({ cls: 'ai-tool-category-card' });
			const header = section.createDiv({ cls: 'ai-tool-cat-header' });
			header.createEl('h4', { text: cat.title });
			if (cat.subtitle) header.createSpan({ cls: 'ai-tool-cat-sub', text: cat.subtitle });
			const grid = section.createDiv({ cls: 'ai-tool-cat-grid cols-' + (cat.columns || 2) });
			orderedItems.forEach(item => {
				const btn = attachTooltip(grid.createEl('button', { cls: 'ai-tool-tile' }), item.key ? ('tool_' + item.key) : 'tool_custom', item.customAction ? { title: item.title } : null);
				btn.createSpan({ cls: 'ai-tool-tile-icon', text: item.icon || '✨' });
				btn.createSpan({ cls: 'ai-tool-tile-label', text: item.title });
				btn.addEventListener('click', () => { if (!this.customizeMode) item.fn(); });
				if (this._bindCustomizeItem) {
					this._bindCustomizeItem(btn, 'tool-tiles:' + cat.id, item._toolId, async (fromId, toId) => {
						if (!this.plugin.settings.leftPaneToolOrder || typeof this.plugin.settings.leftPaneToolOrder !== 'object') this.plugin.settings.leftPaneToolOrder = {};
						this.plugin.settings.leftPaneToolOrder[cat.id] = this._reorderIds(this.plugin.settings.leftPaneToolOrder[cat.id], defaultItemIds, fromId, toId);
						await this.plugin.saveSettings();
					}, async () => {
						if (!Array.isArray(this.plugin.settings.leftPaneHiddenTools)) this.plugin.settings.leftPaneHiddenTools = [];
						if (!this.plugin.settings.leftPaneHiddenTools.includes(item._toolId)) this.plugin.settings.leftPaneHiddenTools.push(item._toolId);
						await this.plugin.saveSettings();
					});
				}
			});
			if (this._bindCustomizeItem) {
				this._bindCustomizeItem(section, 'tool-cats', cat.id, async (fromId, toId) => {
					this.plugin.settings.leftPaneToolCatOrder = this._reorderIds(this.plugin.settings.leftPaneToolCatOrder, defaultCatIds, fromId, toId);
					await this.plugin.saveSettings();
				}, async () => {
					if (!Array.isArray(this.plugin.settings.leftPaneHiddenTools)) this.plugin.settings.leftPaneHiddenTools = [];
					if (!this.plugin.settings.leftPaneHiddenTools.includes('cat:' + cat.id)) this.plugin.settings.leftPaneHiddenTools.push('cat:' + cat.id);
					await this.plugin.saveSettings();
				});
			}
		});
	}

	getStudyFontScale() {
		const val = parseInt(this.plugin.settings.studyFontScale, 10);
		return (!isNaN(val) && val >= 60 && val <= 220) ? val : 100;
	}

	applyStudyFontScale(newScale, persist = true) {
		const clamped = Math.max(60, Math.min(220, Math.round(newScale / 5) * 5));
		this.plugin.settings.studyFontScale = clamped;
		if (this.studyZoomTargetEl) {
			this.studyZoomTargetEl.style.setProperty('--ai-study-font-scale', String(clamped / 100));
		}
		if (this.studyZoomSliderEl && String(this.studyZoomSliderEl.value) !== String(clamped)) {
			this.studyZoomSliderEl.value = String(clamped);
		}
		if (this.studyZoomBadgeEl) {
			this.studyZoomBadgeEl.setText(clamped + '%');
		}
		if (persist) {
			if (this.studyZoomSaveTimer) window.clearTimeout(this.studyZoomSaveTimer);
			this.studyZoomSaveTimer = window.setTimeout(() => {
				this.plugin.saveData(this.plugin.settings).catch(() => {});
			}, 200);
		}
	}

	renderStudyZoomBar(container) {
		const t = (k, v) => this.plugin.t(k, v);
		const curScale = this.getStudyFontScale();
		const bar = attachTooltip(container.createDiv({ cls: 'ai-study-zoom-bar' }), 'study_zoom_bar');
		bar.createSpan({ cls: 'ai-study-zoom-label', text: t('studyZoomLabel') });

		const minusBtn = bar.createEl('button', { cls: 'ai-pane-icon-btn ai-study-zoom-btn', text: 'A−' });
		const slider = bar.createEl('input', { type: 'range', cls: 'ai-study-zoom-slider' });
		slider.min = '60';
		slider.max = '220';
		slider.step = '5';
		slider.value = String(curScale);
		const plusBtn = bar.createEl('button', { cls: 'ai-pane-icon-btn ai-study-zoom-btn', text: 'A+' });
		const pctBtn = attachTooltip(bar.createEl('button', { cls: 'ai-study-zoom-pct', text: curScale + '%' }), 'study_zoom_reset');

		this.studyZoomSliderEl = slider;
		this.studyZoomBadgeEl = pctBtn;

		minusBtn.addEventListener('click', () => this.applyStudyFontScale(this.getStudyFontScale() - 10));
		plusBtn.addEventListener('click', () => this.applyStudyFontScale(this.getStudyFontScale() + 10));
		slider.addEventListener('input', () => this.applyStudyFontScale(parseInt(slider.value, 10) || 100));
		pctBtn.addEventListener('click', () => this.applyStudyFontScale(100));

		// اسکرول مستقیم چرخ ماوس روی نوار زوم برای تغییر سریع اندازه متن
		bar.addEventListener('wheel', (e) => {
			e.preventDefault();
			const step = e.deltaY < 0 ? 5 : -5;
			this.applyStudyFontScale(this.getStudyFontScale() + step);
		}, { passive: false });
	}

	renderStudyOutputTab(container) {
		const t = (k, v) => this.plugin.t(k, v), outputContainer = container.createDiv({ cls: 'ai-study-container' });
		this.studyZoomTargetEl = null;
		this.studyZoomSliderEl = null;
		this.studyZoomBadgeEl = null;
		if (!this.stateData) {
			const emptyBox = outputContainer.createDiv({ cls: 'ai-pane-empty-state' });
			emptyBox.createDiv({ cls: 'ai-chat-empty-orb', text: '📖' });
			emptyBox.createEl('h4', { text: t('studyEmptyTitle') });
			emptyBox.createEl('p', { text: t('studyEmptyDesc') });
			emptyBox.createEl('button', { cls: 'mod-cta', text: t('studyGoTools') }).addEventListener('click', () => this.switchTab('tools'));
			return;
		}
		const resultHeader = outputContainer.createDiv({ cls: 'ai-pane-result-header' });
		resultHeader.createEl('h4', { text: this.stateData.title || PLUGIN_BRAND_NAME });
		const headerTools = resultHeader.createDiv({ cls: 'ai-pane-header-tools' });
		const isTextual = this.stateData.kind === 'text' || this.stateData.kind === 'summary';
		if (isTextual) {
			attachTooltip(headerTools.createEl('button', { cls: 'ai-pane-small-btn', text: this.viewMode === 'preview' ? t('studyEditMode') : t('studyPreviewMode') }), 'study_toggle_mode').addEventListener('click', () => {
				if (this.viewMode === 'preview' && this.studyZoomTargetEl) {
					this.lastStudyPreviewHeight = Math.round(this.studyZoomTargetEl.getBoundingClientRect().height);
				}
				this.viewMode = this.viewMode === 'preview' ? 'edit' : 'preview';
				this.render();
			});
		}
		attachTooltip(headerTools.createEl('button', { cls: 'ai-pane-small-btn', text: t('studyMoveCenter') }), 'study_move_center').addEventListener('click', () => {
			const curPreviewH = (this.viewMode === 'preview' && this.studyZoomTargetEl) ? Math.round(this.studyZoomTargetEl.getBoundingClientRect().height) : (this.lastStudyPreviewHeight || 0);
			new CenterStudyModal(this.app, this.plugin, this.stateData, this.viewMode, curPreviewH, () => this.render()).open();
		});
		attachTooltip(headerTools.createEl('button', { cls: 'ai-pane-small-btn ai-btn-danger', text: t('studyClose') }), 'study_close').addEventListener('click', () => { this.stateData = null; this.plugin.leftPaneState = null; this.render(); });

		if (this.isVis('studyContextBanner') && (this.stateData.noteName || this.stateData.sourceLabel)) {
			const ctxBar = attachTooltip(outputContainer.createDiv({ cls: 'ai-study-context-banner' }), 'study_context_banner');
			if (this.stateData.noteName) ctxBar.createSpan({ cls: 'ai-study-ctx-file', text: '📄 ' + t('studyHistoryFileLabel') + ' ' + this.stateData.noteName });
			if (this.stateData.sourceLabel) {
				const sKind = this.stateData.sourceKind === 'headings' ? t('studySourceHeadings') : (this.stateData.sourceKind === 'chat' ? t('studySourceChat') : (this.stateData.isSelection ? t('studySourceSel') : t('studySourceNote')));
				ctxBar.createSpan({ cls: 'ai-study-ctx-src', text: t('studyHistorySourceLabel') + ' ' + sKind + ': «' + String(this.stateData.sourceLabel).slice(0, 68) + (String(this.stateData.sourceLabel).length > 68 ? '…' : '') + '»' });
			}
		}
		if (isTextual && this.isVis('studyZoomBar')) this.renderStudyZoomBar(outputContainer);

		if (this.stateData.kind === 'summary') this.renderSummaryResult(outputContainer);
		else if (this.stateData.kind === 'titles') this.renderTitlesResult(outputContainer);
		else if (this.stateData.kind === 'paginate') this.renderPaginationInPane(outputContainer);
		else if (this.stateData.kind === 'search') this.renderSearchInPane(outputContainer);
		else this.renderTextResult(outputContainer);
	}

	renderTextBoxOrPreview(container) {
		const cur = this.stateData.resultText || '';
		const scale = this.getStudyFontScale();
		let targetEl;
		if (this.viewMode === 'edit') {
			const ta = container.createEl('textarea', { cls: 'ai-textarea-box ai-pane-textarea ai-study-zoomable' });
			ta.value = cur;
			const syncStudyTaHeight = () => {
				const minH = Math.max(this.lastStudyPreviewHeight || 0, 150);
				ta.style.height = 'auto';
				ta.style.height = Math.max(minH, ta.scrollHeight + 4) + 'px';
			};
			requestAnimationFrame(syncStudyTaHeight);
			ta.addEventListener('input', () => { this.stateData.resultText = ta.value; syncStudyTaHeight(); });
			targetEl = ta;
		} else {
			const v = this.plugin.getTargetMarkdownView();
			const box = container.createDiv({ cls: 'ai-pane-study-box ai-study-zoomable markdown-rendered' });
			safeRenderMarkdown(this.app, cur, box, (v && v.file) ? v.file.path : '', this);
			targetEl = box;
		}
		targetEl.style.setProperty('--ai-study-font-scale', String(scale / 100));
		this.studyZoomTargetEl = targetEl;
		// پشتیبانی از Ctrl + اسکرول ماوس (یا Cmd + اسکرول در مک) فقط روی متن مطالعه (بدون تغییر اندازه کل پنل)
		targetEl.addEventListener('wheel', (e) => {
			if (e.ctrlKey || e.metaKey) {
				e.preventDefault();
				e.stopPropagation();
				const step = e.deltaY < 0 ? 5 : -5;
				const next = Math.max(60, Math.min(220, Math.round((this.getStudyFontScale() + step) / 5) * 5));
				this.applyStudyFontScale(next);
				this.showZoomToast(this.plugin.t('zoomToastAnswer', { pct: next }));
			}
		}, { passive: false });
	}

	renderSummaryResult(container) {
		const t = (k, v) => this.plugin.t(k, v);
		const actionTitle = this.stateData.title || t('summaryModalTitle');
		const calloutTitle = (this.stateData.sourceQuestion && String(this.stateData.sourceQuestion).trim()) ? this.stateData.sourceQuestion : actionTitle;
		const actionsWrap = container.createDiv({ cls: 'ai-study-actions-top' });
		const g = actionsWrap.createDiv({ cls: 'ai-btn-grid' });
		g.createEl('button', { cls: 'mod-cta', text: t('btnAddTop') }).addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.insertSummaryIntoEditor(ed, this.stateData.resultText, false); });
		g.createEl('button', { text: t('btnAddBottom') }).addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.appendBlockToEditor(ed, this.plugin.formatWithH2Heading(actionTitle, this.stateData.resultText)); });
		g.createEl('button', { text: t('btnInsertCallout') }).addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.insertResultAsCalloutOrFootnote(ed, this.stateData.resultText, 'callout', 'summary', calloutTitle, this.stateData.isSelection, this.stateData.sourceText, this.stateData.selectionFrom, this.stateData.selectionTo); });
		g.createEl('button', { text: t('btnInsertFootnote') }).addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.insertResultAsCalloutOrFootnote(ed, this.stateData.resultText, 'footnote', 'summary', actionTitle, this.stateData.isSelection, this.stateData.sourceText, this.stateData.selectionFrom, this.stateData.selectionTo); });
		g.createEl('button', { text: t('btnCopyClipboard') }).addEventListener('click', async () => { await navigator.clipboard.writeText((this.stateData.resultText || '').trim()); new Notice(t('noticeCopied')); });
		createSaveDropdownControl(g, this.plugin, () => this.stateData, 'ai-save-note-btn', 'btnSaveSeparateNote');
		actionsWrap.createDiv({ cls: 'ai-action-divider' });
		attachTooltip(actionsWrap.createDiv({ cls: 'ai-btn-grid' }).createEl('button', { cls: 'ai-btn-danger', text: this.stateData.isSelection ? t('btnReplaceSel') : t('btnReplaceAll') }), 'action_replace_danger').addEventListener('click', () => {
			const ed = this.getTargetEditor(); if (!ed) return;
			this.plugin.replaceTargetInEditor(ed, this.stateData.resultText, this.stateData.isSelection, this.stateData.sourceText, this.stateData.selectionFrom, this.stateData.selectionTo);
		});
		this.renderTextBoxOrPreview(container);
	}

	renderTextResult(container) {
		const t = (k, v) => this.plugin.t(k, v);
		const actionType = this.stateData.actionType, actionTitle = this.stateData.title || PLUGIN_BRAND_NAME, isTemplate = actionType === 'templateTransform';
		const calloutTitle = (this.stateData.sourceQuestion && String(this.stateData.sourceQuestion).trim()) ? this.stateData.sourceQuestion : actionTitle;
		const actionsWrap = container.createDiv({ cls: 'ai-study-actions-top' });
		const g = actionsWrap.createDiv({ cls: 'ai-btn-grid' });
		g.createEl('button', { text: t('btnAddTop') }).addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.prependBlockToEditor(ed, isTemplate ? (this.stateData.resultText || '').trim() : this.plugin.formatWithH2Heading(actionTitle, this.stateData.resultText)); });
		g.createEl('button', { text: t('btnAddBottom') }).addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.appendBlockToEditor(ed, isTemplate ? (this.stateData.resultText || '').trim() : this.plugin.formatWithH2Heading(actionTitle, this.stateData.resultText)); });
		g.createEl('button', { cls: 'mod-cta', text: t('btnInsertCallout') }).addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.insertResultAsCalloutOrFootnote(ed, this.stateData.resultText, 'callout', actionType, calloutTitle, this.stateData.isSelection, this.stateData.sourceText, this.stateData.selectionFrom, this.stateData.selectionTo, this.stateData.targetLanguage); });
		g.createEl('button', { text: t('btnInsertFootnote') }).addEventListener('click', () => { const ed = this.getTargetEditor(); if (ed) this.plugin.insertResultAsCalloutOrFootnote(ed, this.stateData.resultText, 'footnote', actionType, actionTitle, this.stateData.isSelection, this.stateData.sourceText, this.stateData.selectionFrom, this.stateData.selectionTo, this.stateData.targetLanguage); });
		g.createEl('button', { text: t('btnCopyClipboard') }).addEventListener('click', async () => { await navigator.clipboard.writeText((this.stateData.resultText || '').trim()); new Notice(t('noticeCopied')); });
		createSaveDropdownControl(g, this.plugin, () => this.stateData, 'ai-save-note-btn', 'btnSaveSeparateNote');

		actionsWrap.createDiv({ cls: 'ai-action-divider' });
		attachTooltip(actionsWrap.createDiv({ cls: 'ai-btn-grid' }).createEl('button', { cls: isTemplate ? 'mod-cta' : 'ai-btn-danger', text: this.stateData.isSelection ? (isTemplate ? t('btnReplaceSelTpl') : t('btnReplaceSel')) : (isTemplate ? t('btnReplaceAllTpl') : t('btnReplaceAll')) }), 'action_replace_danger').addEventListener('click', () => {
			const ed = this.getTargetEditor(); if (!ed) return;
			this.plugin.replaceTargetInEditor(ed, this.stateData.resultText, this.stateData.isSelection, this.stateData.sourceText, this.stateData.selectionFrom, this.stateData.selectionTo);
		});
		this.renderTextBoxOrPreview(container);
	}

	renderTitlesResult(container) {
		renderEnhancedTitlesUI(container, this.plugin, {
			titles: this.stateData.titles, hashtags: this.stateData.hashtags,
			isSelection: !!this.stateData.isSelection, sourceText: this.stateData.sourceText || '',
			activeView: this.stateData.activeView,
			getEditor: () => this.getTargetEditor(),
			onTitlesChange: (arr) => { this.stateData.titles = arr; },
			onHashtagsChange: (val) => { this.stateData.hashtags = val; },
			showPinLeftBtn: false
		});
	}

	renderPaginationInPane(container) {
		renderPaginationUI(container, this.plugin, {
			getEditor: () => this.getTargetEditor(), isSelection: this.stateData.isSelection,
			selectedText: this.stateData.selectedText, selectionFrom: this.stateData.selectionFrom, selectionTo: this.stateData.selectionTo, showPinLeftBtn: false
		});
	}

	insertSearchResultLink(resultObj, linkMode) {
		const srcPath = this.stateData && this.stateData.sourceFilePath ? this.stateData.sourceFilePath : '';
		let view = null;
		if (srcPath && this.plugin.app && this.plugin.app.workspace) {
			const leaves = this.plugin.app.workspace.getLeavesOfType('markdown') || [];
			const foundLeaf = leaves.find(lf => lf && lf.view && lf.view.file && lf.view.file.path === srcPath);
			if (foundLeaf) view = foundLeaf.view;
		}
		if (!view) view = this.plugin.getTargetMarkdownView();
		if (!view || !view.editor) {
			new Notice(this.plugin.t('noticeNoNote'));
			return;
		}
		const file = resultObj && resultObj.file;
		if (!file) return;
		const noteName = file.basename;
		const rawSelected = (this.stateData && this.stateData.selectedText) ? String(this.stateData.selectedText) : (view.editor.getSelection() || '');
		const safeSelected = rawSelected.replace(/[\r\n]+/g, ' ').replace(/[|\[\]]/g, '').trim();
		const cleanPreview = String(resultObj.text || '').replace(/\s+/g, ' ').replace(/[|\[\]]/g, '').trim();
		const shortAlias = cleanPreview.length > 60 ? cleanPreview.slice(0, 60) + '…' : cleanPreview;
		let linkText;
		if (safeSelected) {
			linkText = (safeSelected === noteName && linkMode === 'note') ? `[[${noteName}]]` : `[[${noteName}|${safeSelected}]]`;
		} else if (linkMode === 'match') {
			const lineNum = (typeof resultObj.line === 'number') ? (resultObj.line + 1) : '';
			const alias = shortAlias ? `${shortAlias} (L${lineNum})` : `${noteName} (L${lineNum})`;
			linkText = `[[${noteName}|${alias}]]`;
		} else {
			linkText = `[[${noteName}]]`;
		}
		const selFrom = this.stateData && this.stateData.selectionFrom;
		const selTo = this.stateData && this.stateData.selectionTo;
		let replacedRange = false;
		if (selFrom && selTo && safeSelected) {
			try {
				const currentRangeText = view.editor.getRange(selFrom, selTo);
				if (String(currentRangeText || '').trim() === String(rawSelected || '').trim()) {
					view.editor.replaceRange(linkText, selFrom, selTo);
					replacedRange = true;
					this.stateData.selectionFrom = null;
					this.stateData.selectionTo = null;
				}
			} catch (e) { replacedRange = false; }
		}
		if (!replacedRange) view.editor.replaceSelection(linkText);
		view.editor.focus();
		const lang = this.plugin.getLang();
		new Notice(lang === 'en' ? 'Link inserted into active note.' : (lang === 'ar' ? 'تم إدراج الرابط في الملاحظة الحالية.' : 'لینک با موفقیت در یادداشت فعال درج شد.'));
	}

	renderSearchInPane(container) {
		const t = (k, v) => this.plugin.t(k, v), scope = this.stateData.scope || 'note';
		const input = attachTooltip(container.createEl('input', { type: 'search', placeholder: t('searchPlaceholder') }), 'search_input_ops');
		input.addClass('ai-search-input'); if (this.stateData.query) input.value = this.stateData.query;
		const controls = container.createDiv({ cls: 'ai-search-controls ai-btn-group' });
		const searchButton = controls.createEl('button', { cls: 'mod-cta', text: t('btnSearch') });
		controls.createEl('button', { text: scope === 'note' ? t('btnSwitchVault') : t('btnSwitchNote') }).addEventListener('click', () => { this.stateData.scope = scope === 'note' ? 'vault' : 'note'; this.stateData.title = this.stateData.scope === 'note' ? t('searchNoteTitle') : t('searchVaultTitle'); this.render(); });
		const resultBox = container.createDiv({ cls: 'ai-search-results' });
		let allResults = this.stateData.results || [], shownCount = Math.min(50, allResults.length);
		const renderResults = () => {
			resultBox.empty(); if (!this.stateData.query) return;
			const visible = allResults.slice(0, shownCount), grouped = new Map();
			visible.forEach(r => { if (!grouped.has(r.file.path)) grouped.set(r.file.path, []); grouped.get(r.file.path).push(r); });
			resultBox.createEl('p', { cls: 'ai-search-summary', text: t('searchSummary', { count: allResults.length, notes: new Set(allResults.map(r => r.file.path)).size }) });
			if (!allResults.length) { resultBox.createEl('p', { cls: 'ai-search-empty', text: t('searchEmpty') }); return; }
			Array.from(grouped.entries()).forEach(([path, fileResults], idx) => {
				const g = resultBox.createEl('details', { cls: 'ai-search-file-group' }); if (idx === 0) g.open = true;
				g.createEl('summary', { text: path + ' (' + fileResults.length + ')' });
				const lines = g.createDiv({ cls: 'ai-search-file-lines' });
				fileResults.forEach(r => {
					const card = lines.createDiv({ cls: 'ai-search-result-card' });
					card.createDiv({ cls: 'ai-search-result-line', text: 'L' + (r.line + 1) });
					card.createDiv({ cls: 'ai-search-result-preview', text: r.text.length > 200 ? r.text.slice(0, 200) + '…' : r.text });
					const cardAct = card.createDiv({ cls: 'ai-search-card-actions' });
					const lang = this.plugin.getLang();
					const linkSel = cardAct.createEl('select', { cls: 'ai-search-link-select' });
					linkSel.createEl('option', { value: '', text: lang === 'en' ? '🔗 Link…' : (lang === 'ar' ? '🔗 ربط…' : '🔗 لینک کردن…') });
					linkSel.createEl('option', { value: 'note', text: lang === 'en' ? 'Link to whole note' : (lang === 'ar' ? 'ربط بكامل الملاحظة' : 'لینک به کل یادداشت') });
					linkSel.createEl('option', { value: 'match', text: lang === 'en' ? 'Link to search result' : (lang === 'ar' ? 'ربط بنتيجة البحث' : 'لینک به نتیجه جستجو') });
					linkSel.addEventListener('click', ev => ev.stopPropagation());
					linkSel.addEventListener('change', ev => {
						ev.stopPropagation();
						const val = linkSel.value;
						if (val) this.insertSearchResultLink(r, val);
						linkSel.value = '';
					});
					card.addEventListener('click', async () => { await this.plugin.app.workspace.getLeaf(false).openFile(r.file); const v = this.plugin.app.workspace.getActiveViewOfType(MarkdownView); if (v) { v.editor.setCursor(r.line, 0); v.editor.focus(); } });
				});
			});
			if (shownCount < allResults.length) resultBox.createEl('button', { text: t('searchShowMore') }).addEventListener('click', () => { shownCount = Math.min(shownCount + 50, allResults.length); renderResults(); });
		};
		const runSearch = async () => {
			const q = input.value.trim(); this.stateData.query = q; resultBox.empty(); if (!q) return;
			const v = this.plugin.getTargetMarkdownView();
			if (this.stateData.scope === 'note' && (!v || !v.file)) { resultBox.createEl('p', { text: t('noticeNoNote') }); return; }
			searchButton.disabled = true;
			try { allResults = await this.plugin.findContentMatches(q, this.stateData.scope, v, () => {}); this.stateData.results = allResults; shownCount = Math.min(50, allResults.length); renderResults(); }
			finally { searchButton.disabled = false; }
		};
		searchButton.addEventListener('click', runSearch); input.addEventListener('keydown', e => { if (e.key === 'Enter') runSearch(); });
		if (allResults.length > 0) renderResults();
	}
}

class CenterStudyModal extends Modal {
	constructor(app, plugin, stateData, initialViewMode = 'preview', initialPreviewHeight = 0, onSyncCallback = null) {
		super(app);
		this.plugin = plugin;
		this.stateData = stateData;
		this.viewMode = initialViewMode || 'preview';
		this.lastPreviewHeight = initialPreviewHeight || 0;
		this.onSyncCallback = onSyncCallback;
		this.studyZoomTargetEl = null;
		this.studyZoomSliderEl = null;
		this.studyZoomBadgeEl = null;
	}

	getTargetEditor() {
		const v = this.plugin.getTargetMarkdownView();
		if (v && v.editor) return v.editor;
		if (this.stateData && this.stateData.editor) return this.stateData.editor;
		new Notice(this.plugin.t('noticeNoNote'));
		return null;
	}

	getStudyFontScale() {
		const val = parseInt(this.plugin.settings.studyFontScale, 10);
		return (!isNaN(val) && val >= 60 && val <= 220) ? val : 100;
	}

	applyStudyFontScale(newScale) {
		const clamped = Math.max(60, Math.min(220, Math.round(newScale / 5) * 5));
		this.plugin.settings.studyFontScale = clamped;
		if (this.studyZoomTargetEl) this.studyZoomTargetEl.style.setProperty('--ai-study-font-scale', String(clamped / 100));
		if (this.studyZoomSliderEl) this.studyZoomSliderEl.value = String(clamped);
		if (this.studyZoomBadgeEl) this.studyZoomBadgeEl.setText(clamped + '%');
		if (this.zoomSaveTimer) window.clearTimeout(this.zoomSaveTimer);
		this.zoomSaveTimer = window.setTimeout(() => { this.plugin.saveData(this.plugin.settings).catch(() => {}); }, 250);
	}

	onOpen() {
		this.render();
	}

	onClose() {
		if (typeof this.onSyncCallback === 'function') this.onSyncCallback();
		this.contentEl.empty();
	}

	render() {
		const el = this.contentEl, t = (k, v) => this.plugin.t(k, v), lang = this.plugin.getLang();
		el.empty();
		applyAssistantTheme(el, null, 'modal', lang);
		const modalShell = el.closest('.modal');
		if (modalShell) modalShell.classList.add('ai-center-study-modal-shell');

		if (!this.stateData) { this.close(); return; }
		const isTextual = this.stateData.kind === 'text' || this.stateData.kind === 'summary';

		const headerRow = el.createDiv({ cls: 'ai-modal-header-row' });
		headerRow.createEl('h2', { text: this.stateData.title || PLUGIN_BRAND_NAME });
		const headerTools = headerRow.createDiv({ cls: 'ai-pane-header-tools' });
		if (isTextual) {
			attachTooltip(headerTools.createEl('button', { cls: 'ai-pane-small-btn', text: this.viewMode === 'preview' ? t('studyEditMode') : t('studyPreviewMode') }), 'study_toggle_mode').addEventListener('click', () => {
				if (this.viewMode === 'preview' && this.studyZoomTargetEl) {
					this.lastPreviewHeight = Math.round(this.studyZoomTargetEl.getBoundingClientRect().height);
				}
				this.viewMode = this.viewMode === 'preview' ? 'edit' : 'preview';
				this.render();
			});
		}
		headerTools.createEl('button', { cls: 'ai-pane-small-btn', text: t('studyClose') }).addEventListener('click', () => this.close());

		if (this.stateData.noteName || this.stateData.sourceLabel) {
			const ctxBar = el.createDiv({ cls: 'ai-study-context-banner' });
			if (this.stateData.noteName) ctxBar.createSpan({ cls: 'ai-study-ctx-file', text: '📄 ' + t('studyHistoryFileLabel') + ' ' + this.stateData.noteName });
			if (this.stateData.sourceLabel) {
				const sKind = this.stateData.sourceKind === 'headings' ? t('studySourceHeadings') : (this.stateData.sourceKind === 'chat' ? t('studySourceChat') : (this.stateData.isSelection ? t('studySourceSel') : t('studySourceNote')));
				ctxBar.createSpan({ cls: 'ai-study-ctx-src', text: t('studyHistorySourceLabel') + ' ' + sKind + ': «' + String(this.stateData.sourceLabel).slice(0, 88) + (String(this.stateData.sourceLabel).length > 88 ? '…' : '') + '»' });
			}
		}

		if (isTextual) {
			const scale = this.getStudyFontScale();
			const zoomBar = el.createDiv({ cls: 'ai-study-zoom-bar' });
			zoomBar.createSpan({ cls: 'ai-study-zoom-label', text: '🔎 ' + t('studyZoomLabel') });
			const btnMinus = zoomBar.createEl('button', { cls: 'ai-pane-icon-btn ai-study-zoom-btn', text: 'A-' });
			const slider = zoomBar.createEl('input', { type: 'range', cls: 'ai-study-zoom-slider' });
			slider.min = '60'; slider.max = '220'; slider.step = '5'; slider.value = String(scale);
			const btnPlus = zoomBar.createEl('button', { cls: 'ai-pane-icon-btn ai-study-zoom-btn', text: 'A+' });
			const badge = zoomBar.createEl('button', { cls: 'ai-study-zoom-pct', text: scale + '%' });
			this.studyZoomSliderEl = slider; this.studyZoomBadgeEl = badge;
			btnMinus.addEventListener('click', () => this.applyStudyFontScale(this.getStudyFontScale() - 10));
			btnPlus.addEventListener('click', () => this.applyStudyFontScale(this.getStudyFontScale() + 10));
			slider.addEventListener('input', () => this.applyStudyFontScale(parseInt(slider.value, 10) || 100));
			badge.addEventListener('click', () => this.applyStudyFontScale(100));
		}

		if (this.stateData.kind === 'summary' || this.stateData.kind === 'text') {
			const isSummary = this.stateData.kind === 'summary';
			const actionType = this.stateData.actionType, actionTitle = this.stateData.title || (isSummary ? t('summaryModalTitle') : PLUGIN_BRAND_NAME), isTemplate = actionType === 'templateTransform';
			const calloutTitle = (this.stateData.sourceQuestion && String(this.stateData.sourceQuestion).trim()) ? this.stateData.sourceQuestion : actionTitle;
			const actionsWrap = el.createDiv({ cls: 'ai-study-actions-top' });
			const g = actionsWrap.createDiv({ cls: 'ai-btn-grid' });
			g.createEl('button', { cls: isSummary ? 'mod-cta' : '', text: t('btnAddTop') }).addEventListener('click', () => {
				const ed = this.getTargetEditor(); if (!ed) return;
				if (isSummary) this.plugin.insertSummaryIntoEditor(ed, this.stateData.resultText, false);
				else this.plugin.prependBlockToEditor(ed, isTemplate ? (this.stateData.resultText || '').trim() : this.plugin.formatWithH2Heading(actionTitle, this.stateData.resultText));
			});
			g.createEl('button', { text: t('btnAddBottom') }).addEventListener('click', () => {
				const ed = this.getTargetEditor(); if (!ed) return;
				this.plugin.appendBlockToEditor(ed, isTemplate ? (this.stateData.resultText || '').trim() : this.plugin.formatWithH2Heading(actionTitle, this.stateData.resultText));
			});
			g.createEl('button', { cls: isSummary ? '' : 'mod-cta', text: t('btnInsertCallout') }).addEventListener('click', () => {
				const ed = this.getTargetEditor(); if (!ed) return;
				this.plugin.insertResultAsCalloutOrFootnote(ed, this.stateData.resultText, 'callout', isSummary ? 'summary' : actionType, calloutTitle, this.stateData.isSelection, this.stateData.sourceText, this.stateData.selectionFrom, this.stateData.selectionTo, this.stateData.targetLanguage);
			});
			g.createEl('button', { text: t('btnInsertFootnote') }).addEventListener('click', () => {
				const ed = this.getTargetEditor(); if (!ed) return;
				this.plugin.insertResultAsCalloutOrFootnote(ed, this.stateData.resultText, 'footnote', isSummary ? 'summary' : actionType, actionTitle, this.stateData.isSelection, this.stateData.sourceText, this.stateData.selectionFrom, this.stateData.selectionTo, this.stateData.targetLanguage);
			});
			g.createEl('button', { text: t('btnCopyClipboard') }).addEventListener('click', async () => { await navigator.clipboard.writeText((this.stateData.resultText || '').trim()); new Notice(t('noticeCopied')); });
			createSaveDropdownControl(g, this.plugin, () => this.stateData, 'ai-save-note-btn', 'btnSaveSeparateNote');
			actionsWrap.createDiv({ cls: 'ai-action-divider' });
			actionsWrap.createDiv({ cls: 'ai-btn-grid' }).createEl('button', { cls: isTemplate ? 'mod-cta' : 'ai-btn-danger', text: this.stateData.isSelection ? (isTemplate ? t('btnReplaceSelTpl') : t('btnReplaceSel')) : (isTemplate ? t('btnReplaceAllTpl') : t('btnReplaceAll')) }).addEventListener('click', () => {
				const ed = this.getTargetEditor(); if (!ed) return;
				this.plugin.replaceTargetInEditor(ed, this.stateData.resultText, this.stateData.isSelection, this.stateData.sourceText, this.stateData.selectionFrom, this.stateData.selectionTo);
			});

			const cur = this.stateData.resultText || '';
			let targetEl;
			if (this.viewMode === 'edit') {
				const ta = el.createEl('textarea', { cls: 'ai-textarea-box ai-pane-textarea ai-study-zoomable ai-center-study-textarea' });
				ta.value = cur;
				const syncTa = () => {
					const minH = Math.max(this.lastPreviewHeight || 0, 260);
					ta.style.height = 'auto';
					ta.style.height = Math.max(minH, ta.scrollHeight + 4) + 'px';
				};
				requestAnimationFrame(syncTa);
				ta.addEventListener('input', () => { this.stateData.resultText = ta.value; syncTa(); });
				targetEl = ta;
			} else {
				const v = this.plugin.getTargetMarkdownView();
				const box = el.createDiv({ cls: 'ai-pane-study-box ai-study-zoomable ai-center-study-box markdown-rendered' });
				safeRenderMarkdown(this.app, cur, box, (v && v.file) ? v.file.path : '', this.plugin);
				targetEl = box;
			}
			targetEl.style.setProperty('--ai-study-font-scale', String(this.getStudyFontScale() / 100));
			this.studyZoomTargetEl = targetEl;
			targetEl.addEventListener('wheel', (e) => {
				if (e.ctrlKey || e.metaKey) {
					e.preventDefault(); e.stopPropagation();
					const next = Math.max(60, Math.min(220, Math.round((this.getStudyFontScale() + (e.deltaY < 0 ? 5 : -5)) / 5) * 5));
					this.applyStudyFontScale(next);
					showModalZoomToast(modalShell, t('zoomToastAnswer', { pct: next }));
				}
			}, { passive: false });
		} else if (this.stateData.kind === 'titles') {
			renderEnhancedTitlesUI(el, this.plugin, {
				titles: this.stateData.titles, hashtags: this.stateData.hashtags,
				isSelection: !!this.stateData.isSelection, sourceText: this.stateData.sourceText || '',
				activeView: this.stateData.activeView, getEditor: () => this.getTargetEditor(),
				onTitlesChange: (arr) => { this.stateData.titles = arr; }, onHashtagsChange: (val) => { this.stateData.hashtags = val; },
				showPinLeftBtn: false
			});
		} else if (this.stateData.kind === 'paginate') {
			renderPaginationUI(el, this.plugin, {
				getEditor: () => this.getTargetEditor(), isSelection: this.stateData.isSelection,
				selectedText: this.stateData.selectedText, selectionFrom: this.stateData.selectionFrom, selectionTo: this.stateData.selectionTo, showPinLeftBtn: false
			});
		} else if (this.stateData.kind === 'search') {
			const resultBox = el.createDiv({ cls: 'ai-search-results' });
			const allResults = this.stateData.results || [];
			resultBox.createEl('p', { cls: 'ai-search-summary', text: t('searchSummary', { count: allResults.length, notes: new Set(allResults.map(r => r.file.path)).size }) });
			const grouped = new Map();
			allResults.slice(0, 80).forEach(r => { if (!grouped.has(r.file.path)) grouped.set(r.file.path, []); grouped.get(r.file.path).push(r); });
			Array.from(grouped.entries()).forEach(([path, fileResults], idx) => {
				const g = resultBox.createEl('details', { cls: 'ai-search-file-group' }); if (idx === 0) g.open = true;
				g.createEl('summary', { text: path + ' (' + fileResults.length + ')' });
				const lines = g.createDiv({ cls: 'ai-search-file-lines' });
				fileResults.forEach(r => {
					const card = lines.createDiv({ cls: 'ai-search-result-card' });
					card.createDiv({ cls: 'ai-search-result-line', text: 'L' + (r.line + 1) });
					card.createDiv({ cls: 'ai-search-result-preview', text: r.text.length > 240 ? r.text.slice(0, 240) + '…' : r.text });
					card.addEventListener('click', async () => { await this.plugin.app.workspace.getLeaf(false).openFile(r.file); const v = this.plugin.app.workspace.getActiveViewOfType(MarkdownView); if (v) { v.editor.setCursor(r.line, 0); v.editor.focus(); } this.close(); });
				});
			});
		}
	}
}

class AssistantHubModal extends Modal {
	constructor(app, plugin, contextOnly = false) { super(app); this.plugin = plugin; this.contextOnly = contextOnly; }
	onOpen() {
		const contentEl = this.contentEl, lang = this.plugin.getLang(), t = (k, v) => this.plugin.t(k, v);
		contentEl.empty(); applyAssistantTheme(contentEl, null, 'modal', lang);
		const titleRow = contentEl.createDiv({ cls: 'ai-modal-header-row' });
		titleRow.createEl('h2', { text: t('hubTitle') }); titleRow.createSpan({ cls: 'ai-version-pill', text: 'v' + PLUGIN_VERSION });
		const topBar = contentEl.createDiv({ cls: 'ai-hub-top-bar' });

		// انتخابگر سراسری محدوده (فقط متن انتخابی / کل نوت) در بالای تمامی ابزارهای پنجره هاب
		renderScopeSelectorBar(topBar, this.plugin, {});

		const paneBtnRow = topBar.createDiv({ cls: 'ai-btn-group' });
		attachTooltip(paneBtnRow.createEl('button', { cls: 'mod-cta', text: t('hubOpenChat') }), 'tab_chat').addEventListener('click', async () => { this.close(); const v = await this.plugin.activateLeftPaneView(); if (v) v.switchTab('chat'); });
		attachTooltip(paneBtnRow.createEl('button', { text: t('hubOpenTools') }), 'tab_tools').addEventListener('click', async () => { this.close(); const v = await this.plugin.activateLeftPaneView(); if (v) v.switchTab('tools'); });
		attachTooltip(paneBtnRow.createEl('button', { text: t('hubTour') }), 'pane_help_tour').addEventListener('click', async () => { this.close(); await this.plugin.tooltipTour.start(0); });
		const bottomRow = topBar.createDiv({ cls: 'ai-hub-controls-split' });
		const toggleWrap = attachTooltip(bottomRow.createEl('label', { cls: 'ai-hub-left-toggle' }), 'hub_left_toggle');
		const chk = toggleWrap.createEl('input', { type: 'checkbox' }); toggleWrap.createSpan({ text: t('hubLeftToggle') });
		const langRow = bottomRow.createDiv({ cls: 'ai-pane-theme-row' }); langRow.createSpan({ text: t('hubLangLabel') });
		const langSel = attachTooltip(langRow.createEl('select'), 'pane_lang');
		Object.keys(SUPPORTED_LANGUAGES).forEach(c => { const o = langSel.createEl('option', { value: c, text: getLocalizedLanguageLabel(lang, c) }); if (lang === c) o.selected = true; });
		langSel.addEventListener('change', async () => { await this.plugin.setPluginLanguage(langSel.value); this.onOpen(); });
		const themeRow = bottomRow.createDiv({ cls: 'ai-pane-theme-row' }); themeRow.createSpan({ text: t('hubThemeLabel') });
		const themeSel = attachTooltip(themeRow.createEl('select'), 'pane_theme');
		const allHubPresets = this.plugin.getAllThemePresets();
		allHubPresets.forEach(p => { const o = themeSel.createEl('option', { value: String(p.id), text: getPresetDisplayName(p, lang) }); if (String(this.plugin.settings.activeStylePresetId) === String(p.id)) o.selected = true; });
		themeSel.addEventListener('change', async () => { const chosen = allHubPresets.find(p => String(p.id) === String(themeSel.value)); if (chosen) { await this.plugin.applyStyleSettingsPreset(chosen); applyAssistantTheme(contentEl, null, 'modal', this.plugin.getLang()); } });
		const catalog = contentEl.createDiv({ cls: 'ai-hub-Categorized-container' });
		const renderCats = () => {
			catalog.empty(); const cats = this.plugin.getCategorizedActions(this.contextOnly, chk.checked);
			if (this.contextOnly && !cats.length) { catalog.createEl('p', { text: t('hubAllHidden') }); return; }
			cats.forEach(cat => {
				const card = catalog.createDiv({ cls: 'ai-tool-category-card' }), h = card.createDiv({ cls: 'ai-tool-cat-header' });
				h.createEl('h4', { text: cat.title }); if (cat.subtitle) h.createSpan({ cls: 'ai-tool-cat-sub', text: cat.subtitle });
				const grid = card.createDiv({ cls: 'ai-tool-cat-grid cols-' + (cat.columns || 2) });
				cat.items.forEach(item => { const b = attachTooltip(grid.createEl('button', { cls: 'ai-tool-tile' }), item.key ? ('tool_' + item.key) : 'tool_custom', item.customAction ? { title: item.title } : null); b.createSpan({ cls: 'ai-tool-tile-icon', text: item.icon || '✨' }); b.createSpan({ cls: 'ai-tool-tile-label', text: item.title }); b.addEventListener('click', () => { this.close(); item.fn(); }); });
			});
		};
		chk.addEventListener('change', renderCats); renderCats();
	}
	onClose() { this.contentEl.empty(); }
}

class DateInsertModal extends Modal {
	constructor(app, plugin, editor, dateLine, cursorPos = null) {
		super(app);
		this.plugin = plugin; this.editor = editor; this.dateLine = dateLine; this.cursorPos = cursorPos;
	}
	onOpen() {
		const el = this.contentEl, t = (k, v) => this.plugin.t(k, v);
		el.empty();
		applyAssistantTheme(el, null, 'modal', this.plugin.getLang());
		el.createEl('h2', { text: t('dateModalTitle') });
		el.createEl('p', { text: t('dateModalDesc') });
		const input = el.createEl('input', { type: 'text', cls: 'ai-title-input' });
		input.value = this.dateLine;
		input.style.width = '100%';
		input.style.marginBottom = '10px';

		const g = el.createDiv({ cls: 'ai-btn-grid' });
		g.createEl('button', { cls: 'mod-cta', text: t('dateBtnCursor') }).addEventListener('click', () => {
			this.plugin.applyDateInsertion(this.editor, input.value, 'cursor', this.cursorPos);
			this.close();
		});
		g.createEl('button', { text: t('dateBtnTop') }).addEventListener('click', () => {
			this.plugin.applyDateInsertion(this.editor, input.value, 'top', this.cursorPos);
			this.close();
		});
		g.createEl('button', { text: t('dateBtnBottom') }).addEventListener('click', () => {
			this.plugin.applyDateInsertion(this.editor, input.value, 'bottom', this.cursorPos);
			this.close();
		});
		g.createEl('button', { text: t('btnCopyClipboard') }).addEventListener('click', async () => {
			await navigator.clipboard.writeText((input.value || '').trim());
			new Notice(t('noticeCopied'));
			this.close();
		});
	}
	onClose() { this.contentEl.empty(); }
}

class PaginationModal extends Modal {
	constructor(app, plugin, editor, isSelection, selectedText, selectionFrom, selectionTo) { super(app); this.plugin = plugin; this.editor = editor; this.isSelection = isSelection; this.selectedText = selectedText; this.selectionFrom = selectionFrom; this.selectionTo = selectionTo; }
	onOpen() {
		const root = this.contentEl, t = (k, v) => this.plugin.t(k, v);
		root.empty(); applyAssistantTheme(root, null, 'modal', this.plugin.getLang());
		root.createEl('h2', { text: t('pagModalTitle') }); root.createEl('p', { text: t('pagModalDesc') });
		renderPaginationUI(root, this.plugin, { editor: this.editor, isSelection: this.isSelection, selectedText: this.selectedText, selectionFrom: this.selectionFrom, selectionTo: this.selectionTo, showPinLeftBtn: true, onClose: () => this.close() });
	}
	onClose() { this.contentEl.empty(); }
}

class SaveFolderPickerModal extends Modal {
	constructor(app, plugin, payload) {
		super(app);
		this.plugin = plugin;
		this.payload = payload || {};
	}
	onOpen() {
		const el = this.contentEl, t = (k, v) => this.plugin.t(k, v);
		el.empty();
		if (this.modalEl) this.modalEl.classList.add('ai-plugin-modal-shell', 'ai-plugin-themed');
		applyAssistantTheme(el, null, 'modal', this.plugin.getLang());
		el.addClass('ai-save-picker-modal');

		el.createEl('h2', { text: t('savePickerTitle') });
		el.createEl('p', { cls: 'ai-save-picker-desc', text: t('savePickerDesc') });

		const fileWrap = el.createDiv({ cls: 'ai-save-picker-field' });
		fileWrap.createEl('label', { text: t('savePickerFileNameLabel') });
		const fileInput = fileWrap.createEl('input', { type: 'text', cls: 'ai-save-picker-input' });
		fileInput.value = this.plugin.buildDefaultSaveFileName(this.payload, 'customFolder');

		const folderWrap = el.createDiv({ cls: 'ai-save-picker-field' });
		const folderHead = folderWrap.createDiv({ cls: 'ai-save-picker-label-row' });
		folderHead.createEl('label', { text: t('savePickerFolderLabel') });
		const rootBtn = folderHead.createEl('button', { cls: 'ai-pane-small-btn', text: t('savePickerRootLabel') });
		const folderInput = folderWrap.createEl('input', { type: 'text', cls: 'ai-save-picker-input', placeholder: t('savePickerFolderPh') });
		let defaultDir = '';
		if (this.payload && this.payload.notePath) {
			const f = this.app.vault.getAbstractFileByPath(this.payload.notePath);
			if (f && f.parent && f.parent.path && f.parent.path !== '/') defaultDir = f.parent.path;
		}
		folderInput.value = defaultDir;

		const searchInput = el.createEl('input', { type: 'search', cls: 'ai-save-picker-search', placeholder: t('savePickerSearchPh') });
		const listEl = el.createDiv({ cls: 'ai-save-picker-list' });

		const allFolders = [''];
		const loaded = (typeof this.app.vault.getAllLoadedFiles === 'function')
			? this.app.vault.getAllLoadedFiles().filter(f => f && Array.isArray(f.children) && f.path && f.path !== '/').map(f => f.path).sort((a, b) => a.localeCompare(b))
			: [];
		loaded.forEach(p => { if (!allFolders.includes(p)) allFolders.push(p); });

		const doSave = async () => {
			const chosenFolder = String(folderInput.value || '').trim().replace(/^\/+|\/+$/g, '');
			const chosenFile = String(fileInput.value || '').trim();
			this.close();
			await this.plugin.saveOutputToDestination(this.payload, 'customFolder', {
				customFolder: chosenFolder,
				customFileName: chosenFile
			});
		};

		const renderList = (query = '') => {
			listEl.empty();
			const q = String(query || '').trim().toLowerCase();
			const cur = String(folderInput.value || '').trim().replace(/^\/+|\/+$/g, '');
			const matches = allFolders.filter(p => {
				if (!q) return true;
				const label = p === '' ? t('savePickerRootLabel').toLowerCase() + ' /' : p.toLowerCase();
				return label.includes(q);
			});
			if (!matches.length) {
				listEl.createDiv({ cls: 'ai-save-picker-empty', text: t('savePickerEmptyMatch') });
				return;
			}
			matches.forEach(p => {
				const isRoot = p === '';
				const row = listEl.createEl('button', { cls: 'ai-save-picker-item' + (cur === p ? ' is-selected' : '') });
				row.createSpan({ cls: 'ai-save-picker-item-icon', text: isRoot ? '🏠' : '📁' });
				row.createSpan({ cls: 'ai-save-picker-item-text', text: isRoot ? t('savePickerRootLabel') : p });
				row.addEventListener('click', () => {
					folderInput.value = p;
					renderList(searchInput.value);
				});
				row.addEventListener('dblclick', () => {
					folderInput.value = p;
					doSave();
				});
			});
		};

		rootBtn.addEventListener('click', () => { folderInput.value = ''; renderList(searchInput.value); });
		searchInput.addEventListener('input', () => renderList(searchInput.value));
		folderInput.addEventListener('input', () => renderList(searchInput.value));
		fileInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } });
		folderInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } });

		renderList('');

		const footer = el.createDiv({ cls: 'ai-save-picker-actions' });
		footer.createEl('button', { cls: 'mod-cta', text: t('savePickerBtnSave') }).addEventListener('click', doSave);
		footer.createEl('button', { text: t('btnCancel') }).addEventListener('click', () => this.close());
	}
	onClose() { this.contentEl.empty(); }
}

class SummaryPreviewModal extends Modal {
	constructor(app, plugin, editor, summaryText, activeView = null, isSelection = false, sourceText = '', selectionFrom = null, selectionTo = null) {
		super(app); this.plugin = plugin; this.editor = editor; this.summaryText = summaryText; this.activeView = activeView;
		this.isSelection = isSelection; this.sourceText = sourceText;
		this.selectionFrom = selectionFrom || (editor ? editor.getCursor('from') : null);
		this.selectionTo = selectionTo || (editor ? editor.getCursor('to') : null);
	}
	onOpen() {
		const el = this.contentEl, t = (k, v) => this.plugin.t(k, v);
		el.empty(); applyAssistantTheme(el, null, 'modal', this.plugin.getLang());
		el.createEl('h2', { text: t('summaryModalTitle') });
		el.createDiv({ cls: 'ai-scope-status-badge', text: this.isSelection ? t('scopeBadgeSelection', { chars: formatCompactNumber((this.sourceText || '').length) }) : t('scopeBadgeNote') });
		el.createEl('p', { text: t('summaryModalDesc') });
		this.textarea = el.createEl('textarea', { cls: 'ai-textarea-box' }); this.textarea.value = this.summaryText;

		// هر ۷ گزینه استاندارد در پنجره نتیجه خلاصه‌سازی
		const g = el.createDiv({ cls: 'ai-btn-grid' });
		g.createEl('button', { cls: 'mod-cta', text: t('btnAddTop') }).addEventListener('click', () => { this.plugin.insertSummaryIntoEditor(this.editor, this.textarea.value, false); this.close(); });
		g.createEl('button', { text: t('btnAddBottom') }).addEventListener('click', () => { this.plugin.appendBlockToEditor(this.editor, this.plugin.formatWithH2Heading(t('summaryModalTitle'), this.textarea.value)); this.close(); });
		g.createEl('button', { text: t('btnInsertCallout') }).addEventListener('click', () => { if (this.plugin.insertResultAsCalloutOrFootnote(this.editor, this.textarea.value, 'callout', 'summary', t('summaryModalTitle'), this.isSelection, this.sourceText, this.selectionFrom, this.selectionTo)) this.close(); });
		g.createEl('button', { text: t('btnInsertFootnote') }).addEventListener('click', () => { if (this.plugin.insertResultAsCalloutOrFootnote(this.editor, this.textarea.value, 'footnote', 'summary', t('summaryModalTitle'), this.isSelection, this.sourceText, this.selectionFrom, this.selectionTo)) this.close(); });
		attachTooltip(g.createEl('button', { cls: 'ai-left-pane-transfer-btn', text: t('btnTransferLeft') }), 'action_transfer_left').addEventListener('click', async () => {
			const v = this.textarea.value.trim(); this.close();
			await this.plugin.showInLeftPane({ kind: 'summary', title: t('summaryModalTitle'), resultText: v, actionType: 'summary', isSelection: this.isSelection, sourceText: this.sourceText, selectionFrom: this.selectionFrom, selectionTo: this.selectionTo, editor: this.editor, activeView: this.activeView });
		});
		g.createEl('button', { text: t('btnCopyClipboard') }).addEventListener('click', async () => { await navigator.clipboard.writeText(this.textarea.value.trim()); new Notice(t('noticeCopied')); });
		createSaveDropdownControl(g, this.plugin, () => {
			const mdV = this.activeView || this.plugin.getTargetMarkdownView();
			return {
				title: t('summaryModalTitle'),
				resultText: this.textarea.value.trim(),
				noteName: (mdV && mdV.file) ? mdV.file.basename : '',
				notePath: (mdV && mdV.file) ? mdV.file.path : '',
				activeView: mdV
			};
		}, 'ai-save-note-btn', 'btnSaveSeparateNote');

		el.createDiv({ cls: 'ai-action-divider' });
		const bottomGrid = el.createDiv({ cls: 'ai-btn-grid' });
		attachTooltip(bottomGrid.createEl('button', { cls: 'ai-btn-danger', text: this.isSelection ? t('btnReplaceSel') : t('btnReplaceAll') }), 'action_replace_danger').addEventListener('click', () => {
			this.plugin.replaceTargetInEditor(this.editor, this.textarea.value, this.isSelection, this.sourceText, this.selectionFrom, this.selectionTo);
			this.close();
		});
		bottomGrid.createEl('button', { text: t('btnCancel') }).addEventListener('click', () => this.close());
	}
	onClose() { this.contentEl.empty(); }
}

class TextResultModal extends Modal {
	constructor(app, plugin, editor, title, resultText, isSelection, actionType, sourceText = '', selectionFrom = null, selectionTo = null, targetLanguage = '') {
		super(app); this.plugin = plugin; this.editor = editor; this.title = title; this.resultText = resultText;
		this.isSelection = isSelection; this.actionType = actionType; this.sourceText = sourceText;
		this.selectionFrom = selectionFrom || editor.getCursor('from'); this.selectionTo = selectionTo || editor.getCursor('to'); this.targetLanguage = targetLanguage;
	}
	onOpen() {
		const el = this.contentEl, t = (k, v) => this.plugin.t(k, v), isTemplate = this.actionType === 'templateTransform';
		el.empty(); applyAssistantTheme(el, null, 'modal', this.plugin.getLang());
		el.createEl('h2', { text: this.title });
		el.createDiv({ cls: 'ai-scope-status-badge', text: this.isSelection ? t('scopeBadgeSelection', { chars: formatCompactNumber((this.sourceText || '').length) }) : t('scopeBadgeNote') });
		el.createEl('p', { text: t('resultModalDesc') });
		this.textarea = el.createEl('textarea', { cls: 'ai-textarea-box' }); this.textarea.value = this.resultText;

		// هر ۷ گزینه استاندارد بدون استثنا در تمامی ابزارها:
		// ۱. افزودن به ابتدای یادداشت  ۲. افزودن به انتهای یادداشت  ۳. درج بصورت کال‌اوت
		// ۴. درج بصورت پاورقی  ۵. نمایش در پنل چپ  ۶. کپی در کلیپ‌بورد  ۷. جایگزینی با متن انتخاب‌شده
		const g = el.createDiv({ cls: 'ai-btn-grid' });
		g.createEl('button', { text: t('btnAddTop') }).addEventListener('click', () => {
			this.plugin.prependBlockToEditor(this.editor, isTemplate ? this.textarea.value.trim() : this.plugin.formatWithH2Heading(this.title, this.textarea.value));
			this.close();
		});
		g.createEl('button', { text: t('btnAddBottom') }).addEventListener('click', () => {
			this.plugin.appendBlockToEditor(this.editor, isTemplate ? this.textarea.value.trim() : this.plugin.formatWithH2Heading(this.title, this.textarea.value));
			this.close();
		});
		g.createEl('button', { cls: 'mod-cta', text: t('btnInsertCallout') }).addEventListener('click', () => {
			if (this.plugin.insertResultAsCalloutOrFootnote(this.editor, this.textarea.value, 'callout', this.actionType, this.title, this.isSelection, this.sourceText, this.selectionFrom, this.selectionTo, this.targetLanguage)) this.close();
		});
		g.createEl('button', { text: t('btnInsertFootnote') }).addEventListener('click', () => {
			if (this.plugin.insertResultAsCalloutOrFootnote(this.editor, this.textarea.value, 'footnote', this.actionType, this.title, this.isSelection, this.sourceText, this.selectionFrom, this.selectionTo, this.targetLanguage)) this.close();
		});
		attachTooltip(g.createEl('button', { cls: 'ai-left-pane-transfer-btn', text: t('btnTransferLeft') }), 'action_transfer_left').addEventListener('click', async () => {
			const txt = this.textarea.value.trim(); this.close();
			await this.plugin.showInLeftPane({ kind: 'text', title: this.title, resultText: txt, isSelection: this.isSelection, actionType: this.actionType, targetLanguage: this.targetLanguage, sourceText: this.sourceText, selectionFrom: this.selectionFrom, selectionTo: this.selectionTo, editor: this.editor });
		});
		g.createEl('button', { text: t('btnCopyClipboard') }).addEventListener('click', async () => {
			await navigator.clipboard.writeText(this.textarea.value.trim());
			new Notice(t('noticeCopied'));
		});
		createSaveDropdownControl(g, this.plugin, () => {
			const mdV = this.plugin.getTargetMarkdownView();
			return {
				title: this.title,
				resultText: this.textarea.value.trim(),
				noteName: (mdV && mdV.file) ? mdV.file.basename : '',
				notePath: (mdV && mdV.file) ? mdV.file.path : '',
				activeView: mdV
			};
		}, 'ai-save-note-btn', 'btnSaveSeparateNote');

		el.createDiv({ cls: 'ai-action-divider' });
		const bottomGrid = el.createDiv({ cls: 'ai-btn-grid' });
		attachTooltip(bottomGrid.createEl('button', { cls: isTemplate ? 'mod-cta' : 'ai-btn-danger', text: this.isSelection ? (isTemplate ? t('btnReplaceSelTpl') : t('btnReplaceSel')) : (isTemplate ? t('btnReplaceAllTpl') : t('btnReplaceAll')) }), 'action_replace_danger').addEventListener('click', () => {
			this.plugin.replaceTargetInEditor(this.editor, this.textarea.value, this.isSelection, this.sourceText, this.selectionFrom, this.selectionTo);
			this.close();
		});
		bottomGrid.createEl('button', { text: t('btnCancel') }).addEventListener('click', () => this.close());
	}
	onClose() { this.contentEl.empty(); }
}

class ContentSearchModal extends Modal {
	constructor(app, plugin, scope, initialQuery = '', initialResults = null, linkCtx = null) { super(app); this.plugin = plugin; this.scope = scope; this.initialQuery = initialQuery; this.initialResults = initialResults; this.linkCtx = linkCtx || null; }
	onOpen() {
		const root = this.contentEl, t = (k, v) => this.plugin.t(k, v);
		root.empty(); applyAssistantTheme(root, null, 'modal', this.plugin.getLang());
		root.createEl('h2', { text: this.scope === 'note' ? t('searchNoteTitle') : t('searchVaultTitle') });
		root.createEl('p', { text: t('searchDesc') });
		const input = attachTooltip(root.createEl('input', { type: 'search', placeholder: t('searchPlaceholder') }), 'search_input_ops'); input.addClass('ai-search-input');
		if (this.initialQuery) input.value = this.initialQuery;
		const controls = root.createDiv({ cls: 'ai-search-controls ai-btn-group' });
		const searchBtn = controls.createEl('button', { cls: 'mod-cta', text: t('btnSearch') });
		const sendLeft = attachTooltip(controls.createEl('button', { cls: 'ai-left-pane-transfer-btn', text: t('btnSendSearchLeft') }), 'action_transfer_left');
		const resultBox = root.createDiv({ cls: 'ai-search-results' }); let allResults = Array.isArray(this.initialResults) ? this.initialResults : [], shown = Math.min(50, allResults.length);
		sendLeft.addEventListener('click', async () => { const q = input.value.trim(); const ctx = this.linkCtx || {}; this.close(); await this.plugin.showInLeftPane({ kind: 'search', scope: this.scope, title: this.scope === 'note' ? t('searchNoteTitle') : t('searchVaultTitle'), query: q, results: allResults, sourceFilePath: ctx.sourceFilePath || '', selectedText: ctx.selectedText || '', selectionFrom: ctx.selectionFrom || null, selectionTo: ctx.selectionTo || null }); });
		const renderRes = () => {
			resultBox.empty(); const vis = allResults.slice(0, shown), grp = new Map();
			vis.forEach(r => { if (!grp.has(r.file.path)) grp.set(r.file.path, []); grp.get(r.file.path).push(r); });
			resultBox.createEl('p', { cls: 'ai-search-summary', text: t('searchSummary', { count: allResults.length, notes: new Set(allResults.map(r => r.file.path)).size }) });
			if (!allResults.length) { resultBox.createEl('p', { cls: 'ai-search-empty', text: t('searchEmpty') }); return; }
			Array.from(grp.entries()).forEach(([p, arr], i) => {
				const d = resultBox.createEl('details', { cls: 'ai-search-file-group' }); if (i === 0) d.open = true;
				d.createEl('summary', { text: p + ' (' + arr.length + ')' });
				const l = d.createDiv({ cls: 'ai-search-file-lines' });
				arr.forEach(r => {
					const c = l.createDiv({ cls: 'ai-search-result-card' });
					c.createDiv({ cls: 'ai-search-result-line', text: 'L' + (r.line + 1) });
					c.createDiv({ cls: 'ai-search-result-preview', text: r.text.length > 240 ? r.text.slice(0, 240) + '…' : r.text });
					const lang = this.plugin.getLang();
					const act = c.createDiv({ cls: 'ai-search-card-actions' });
					const linkSel = act.createEl('select', { cls: 'ai-search-link-select' });
					linkSel.createEl('option', { value: '', text: lang === 'en' ? '🔗 Link…' : (lang === 'ar' ? '🔗 ربط…' : '🔗 لینک کردن…') });
					linkSel.createEl('option', { value: 'note', text: lang === 'en' ? 'Link to whole note' : (lang === 'ar' ? 'ربط بكامل الملاحظة' : 'لینک به کل یادداشت') });
					linkSel.createEl('option', { value: 'match', text: lang === 'en' ? 'Link to search result' : (lang === 'ar' ? 'ربط بنتيجة البحث' : 'لینک به نتیجه جستجو') });
					linkSel.addEventListener('click', ev => ev.stopPropagation());
					linkSel.addEventListener('change', ev => {
						ev.stopPropagation();
						const val = linkSel.value;
						if (val) {
							const ctx = this.linkCtx || {};
							let v = null;
							if (ctx.sourceFilePath && this.plugin.app && this.plugin.app.workspace) {
								const leaves = this.plugin.app.workspace.getLeavesOfType('markdown') || [];
								const foundLeaf = leaves.find(lf => lf && lf.view && lf.view.file && lf.view.file.path === ctx.sourceFilePath);
								if (foundLeaf) v = foundLeaf.view;
							}
							if (!v) v = this.plugin.getTargetMarkdownView();
							if (!v || !v.editor) { new Notice(this.plugin.t('noticeNoNote')); }
							else {
								const rawSel = ctx.selectedText ? String(ctx.selectedText) : (v.editor.getSelection() || '');
								const safeSel = rawSel.replace(/[\r\n]+/g, ' ').replace(/[|\[\]]/g, '').trim();
								const clean = String(r.text || '').replace(/\s+/g, ' ').replace(/[|\[\]]/g, '').trim();
								const alias = clean.length > 60 ? clean.slice(0, 60) + '…' : clean;
								let txt;
								if (safeSel) {
									txt = (safeSel === r.file.basename && val === 'note') ? `[[${r.file.basename}]]` : `[[${r.file.basename}|${safeSel}]]`;
								} else {
									txt = val === 'match' ? `[[${r.file.basename}|${alias} (L${r.line + 1})]]` : `[[${r.file.basename}]]`;
								}
								let didRange = false;
								if (ctx.selectionFrom && ctx.selectionTo && safeSel) {
									try {
										if (String(v.editor.getRange(ctx.selectionFrom, ctx.selectionTo) || '').trim() === String(rawSel || '').trim()) {
											v.editor.replaceRange(txt, ctx.selectionFrom, ctx.selectionTo);
											didRange = true;
											ctx.selectionFrom = null; ctx.selectionTo = null;
										}
									} catch (e) { didRange = false; }
								}
								if (!didRange) v.editor.replaceSelection(txt);
								v.editor.focus();
								new Notice(lang === 'en' ? 'Link inserted into active note.' : (lang === 'ar' ? 'تم إدراج الرابط في الملاحظة الحالية.' : 'لینک با موفقیت در یادداشت فعال درج شد.'));
							}
						}
						linkSel.value = '';
					});
					c.addEventListener('click', async () => { this.close(); await this.plugin.app.workspace.getLeaf(false).openFile(r.file); const v = this.plugin.app.workspace.getActiveViewOfType(MarkdownView); if (v) { v.editor.setCursor(r.line, 0); v.editor.focus(); } });
				});
			});
			if (shown < allResults.length) resultBox.createEl('button', { text: t('searchShowMore') }).addEventListener('click', () => { shown = Math.min(shown + 50, allResults.length); renderRes(); });
		};
		const run = async () => {
			const q = input.value.trim(); resultBox.empty(); if (!q) return;
			const v = this.plugin.getTargetMarkdownView(); if (this.scope === 'note' && (!v || !v.file)) { resultBox.createEl('p', { text: t('noticeNoNote') }); return; }
			searchBtn.disabled = true; try { allResults = await this.plugin.findContentMatches(q, this.scope, v, () => {}); shown = Math.min(50, allResults.length); renderRes(); } finally { searchBtn.disabled = false; }
		};
		searchBtn.addEventListener('click', run); input.addEventListener('keydown', e => { if (e.key === 'Enter') run(); }); if (allResults.length > 0) renderRes(); input.focus();
	}
	onClose() { this.contentEl.empty(); }
}

class ModelListModal extends Modal {
	constructor(app, plugin, models, onSelect) { super(app); this.plugin = plugin; this.models = models; this.onSelect = onSelect; }
	onOpen() {
		const root = this.contentEl, t = (k, v) => this.plugin.t(k, v);
		root.empty(); applyAssistantTheme(root, null, 'modal', this.plugin.getLang());
		root.createEl('h2', { text: t('modelsModalTitle', { count: this.models.length }) }); root.createEl('p', { text: t('modelsModalDesc') });
		const filter = root.createEl('input', { type: 'search', placeholder: t('modelsFilterPlaceholder') }); filter.addClass('ai-search-input');
		const list = root.createDiv({ cls: 'ai-model-list' });
		const render = () => {
			list.empty(); const q = filter.value.trim().toLocaleLowerCase();
			this.models.filter(m => (m.id + ' ' + m.name).toLocaleLowerCase().includes(q)).forEach(m => {
				const b = list.createEl('button', { cls: 'ai-model-option' });
				b.createEl('strong', { cls: 'ai-model-option-id', text: m.id });
				if (m.name && m.name !== m.id) b.createEl('span', { cls: 'ai-model-option-name', text: m.name });
				const info = analyzeModelForAssistant(m, this.plugin.getLang());
				if (info) {
					b.createEl('span', {
						cls: 'ai-model-option-meta',
						text: '🪙 ' + info.tokenLabel + ' · ⚡ ' + info.speedLabel + ' · ' + info.reason
					});
				}
				b.addEventListener('click', async () => { this.plugin.settings.modelName = m.id; await this.plugin.saveSettings(); if (this.onSelect) this.onSelect(m.id); this.close(); });
			});
		};
		filter.addEventListener('input', render); render();
	}
	onClose() { this.contentEl.empty(); }
}

class FreeApiSourcesModal extends Modal {
	constructor(app, plugin, onApply = null) { super(app); this.plugin = plugin; this.onApply = onApply; }
	onOpen() {
		const root=this.contentEl, lang=this.plugin.getLang(), fa=lang==='fa', ar=lang==='ar'; root.empty(); applyAssistantTheme(root, null,'modal',lang);
		root.createEl('h2',{text:fa?'منابع API و مدل‌های رایگان':(ar?'مصادر API والنماذج المجانية':'Free API and model sources')});
		root.createEl('p',{text:fa?'این سرویس‌ها ممکن است سهمیهٔ رایگان، مدل رایگان یا اعتبار آزمایشی داشته باشند؛ شرایط و محدودیت هر سایت را پیش از استفاده بررسی کنید.':(ar?'قد توفر هذه الخدمات حصصاً أو نماذج مجانية أو رصيداً تجريبياً؛ راجع شروط كل موقع قبل الاستخدام.':'These providers may offer free models, quotas, or trial credits. Check each provider’s current terms and limits.')});
		const items = [
			{
				name: 'Google AI Studio',
				url: 'https://aistudio.google.com/api-keys',
				preset: 'gemini',
				apiFormat: 'gemini',
				baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
				badge: fa ? 'رسمی گوگل · سهمیه رایگان روزانه' : (ar ? 'رسمي من جوجل · حصة يومية مجانية' : 'Official Google · Free Daily Tier'),
				models: fa ? 'Gemini 2.5 Flash، Gemini 2.5 Flash-Lite، Gemini 2.5 Pro و مدل‌های جدید Gemini 3.0' : (ar ? 'Gemini 2.5 Flash و Gemini 2.5 Flash-Lite و Gemini 2.5 Pro و Gemini 3.0' : 'Gemini 2.5 Flash, Gemini 2.5 Flash-Lite, Gemini 2.5 Pro & Gemini 3.0'),
				quota: fa ? 'سهمیه رایگان روزانه (Free Tier) بدون نیاز به کارت بانکی برای مدل‌های Flash و Pro با محدودیت RPM/RPD' : (ar ? 'حصة يومية مجانية بدون بطاقة بنكية لنماذج Flash و Pro ضمن حدود RPM/RPD' : 'Free daily tier (no card required) for Flash & Pro models subject to RPM/RPD limits'),
				duration: fa ? 'دائمی در پلن رایگان Google AI Studio (داده‌ها در پلن رایگان ممکن است برای بهبود سرویس استفاده شوند)' : (ar ? 'مستمر في الخطة المجانية لـ Google AI Studio' : 'Ongoing free tier on Google AI Studio (free-tier prompts may be used to improve services)'),
				notes: fa ? 'ساختار بومی Google Gemini Native | Base URL: https://generativelanguage.googleapis.com/v1beta | پس از ورود با حساب گوگل روی Create API key کلیک کنید.' : (ar ? 'صيغة Google Gemini Native | Base URL: https://generativelanguage.googleapis.com/v1beta' : 'Native Google Gemini format | Base URL: https://generativelanguage.googleapis.com/v1beta | Sign in and click Create API key.')
			},
			{
				name: 'GapGPT',
				url: 'https://gapgpt.ir/',
				preset: 'custom',
				apiFormat: 'openai',
				baseUrl: 'https://api.gapgpt.ir/v1',
				badge: fa ? 'ایرانی · بدون تحریم‌شکن' : (ar ? 'إيراني · متعدد النماذج' : 'Multi-Model · No Sanctions'),
				models: fa ? 'GPT-4o / GPT-4 / GPT-3.5، Claude، Gemini و DeepSeek با یک کلید API' : (ar ? 'GPT-4o / Claude / Gemini / DeepSeek بمفتاح واحد' : 'GPT-4o / GPT-4 / GPT-3.5, Claude, Gemini & DeepSeek via one key'),
				quota: fa ? 'کلید تستی / سهمیه روزانه محدود رایگان (بسته به طرح حساب)؛ پس از اتمام به‌صورت پرداخت ریالی بر اساس مصرف' : (ar ? 'حصة يومية مجانية محدودة / مفتاح تجريبي حسب الخطة' : 'Limited free test/daily quota depending on account plan; Pay-as-you-go afterward'),
				duration: fa ? 'موقتی / تستی برای ارزیابی پیش از شارژ کیف‌پول' : (ar ? 'تجريبي قبل الشحن' : 'Trial / limited free tier before wallet top-up'),
				notes: fa ? 'دارای داشبورد فارسی، پرداخت ریالی (شتاب) و سازگار با ساختار OpenAI (Bearer Token).' : (ar ? 'لوحة تحكم فارسية وواجهة متوافقة مع OpenAI.' : 'Persian dashboard, local payment, OpenAI-compatible Bearer auth.')
			},
			{
				name: 'One AI API Key',
				url: 'https://oneaiapikey.com/',
				preset: 'custom',
				apiFormat: 'openai',
				baseUrl: 'https://api.oneaiapikey.com/v1',
				badge: fa ? 'سهمیه روزانه + اعتبار اولیه' : (ar ? 'حصة يومية + رصيد ترحيبي' : 'Daily Quota + $10 Credit'),
				models: fa ? '۱۹ تا ۳۳ مدل رایگان (با پسوند :free) شامل Step 5، DeepSeek V4.1 Flash، Qwen 3.8/4، GLM 4.7 Flash، Nemotron 3 و Kimi K3' : (ar ? '١٩–٣٣ نموذجاً مجانياً (:free) مثل Step 5 و DeepSeek و Qwen و Kimi' : '19–33 :free models including Step 5, DeepSeek V4.1 Flash, Qwen 3.8/4, GLM 4.7 Flash, Kimi K3'),
				quota: fa ? 'روزانه ۳,۰۰۰,۰۰۰ توکن و ۱۰۰ درخواست مشترک (ریست روزانه ساعت ۰۰:۰۰ UTC) + ۱۰ دلار اعتبار اولیه ثبت‌نام با گوگل' : (ar ? '٣ مليون توكن و ١٠٠ طلب يومياً (إعادة ضبط يومية) + ١٠ دولار عند التسجيل' : '3,000,000 tokens & 100 requests/day shared (resets daily 00:00 UTC) + $10 sign-up credit'),
				duration: fa ? 'دائمی بدون تاریخ انقضا برای بخش رایگان وب؛ توجه: دریافت API Key اختصاصی اکنون نیازمند اشتراک Verified Go (۵ دلار/ماه با ۱۰M توکن روزانه) است' : (ar ? 'مستمر في الويب؛ مفتاح API يتطلب Verified Go (٥$/شهر لـ ١٠M توكن يومياً)' : 'No end date for free web lane; Note: API key access now requires Verified Go ($5/mo for 10M tokens/day)'),
				notes: fa ? 'Base URL: https://api.oneaiapikey.com/v1 | حداکثر ۳ درخواست هم‌زمان | مدل‌های سنگین وزن ۲ تا ۳ برابری در سهمیه دارند.' : (ar ? 'Base URL: https://api.oneaiapikey.com/v1 | بحد أقصى ٣ طلبات متزامنة.' : 'Base URL: https://api.oneaiapikey.com/v1 | Max 3 concurrent requests.')
			},
			{
				name: 'FreeModel',
				url: 'https://freemodel.in/',
				preset: 'custom',
				apiFormat: 'openai',
				baseUrl: 'https://freemodel.in/v1',
				badge: fa ? '۱ میلیون توکن ماهانه' : (ar ? '١ مليون توكن شهرياً' : '1M Tokens / Month'),
				models: fa ? '۶ مدل سریع رایگان: GPT-6.2 Astra، GPT-6 Luna، Grok 4.7، Claude Haiku 5.5، GLM-5.3 Flash و DeepSeek V4.1 Flash 1017' : (ar ? '٦ نماذج سريعة مجانية: GPT-6.2 Astra و GPT-6 Luna و Grok 4.7 و Claude Haiku 5.5 و GLM-5.3 و DeepSeek V4.1' : '6 fast free models: GPT-6.2 Astra, GPT-6 Luna, Grok 4.7, Claude Haiku 5.5, GLM-5.3 Flash, DeepSeek V4.1 Flash 1017'),
				quota: fa ? '۱,۰۰۰,۰۰۰ توکن رایگان در ماه (ریست ماهانه هر ۳۰ روز، بدون سقف روزانه؛ توکن مصرف‌نشده منتقل نمی‌شود)' : (ar ? '١,٠٠٠,٠٠٠ توكن مجاني شهرياً (تتجدد كل ٣٠ يوماً، لا ترحيل للمتبقي)' : '1,000,000 free tokens/month (resets every 30 days, no daily cap, no rollover)'),
				duration: fa ? 'ماهانه تمدیدشونده (بدون نیاز به کارت بانکی؛ نیازمند تایید حساب تلگرام)' : (ar ? 'يتجدد شهرياً بدون بطاقة بنكية (يتطلب تفعيل تيليغرام)' : 'Ongoing monthly free tier (no card; requires Telegram verification)'),
				notes: fa ? 'Base URL: https://freemodel.in/v1 | محدودیت: ۳۰ درخواست/دقیقه، ۴۰۰K توکن/دقیقه، ۳ هم‌زمان | مناسب تست (در شلوغی ممکن است موقتاً متوقف شود).' : (ar ? 'Base URL: https://freemodel.in/v1 | ٣٠ طلب/دقيقة و ٤٠٠K توكن/دقيقة.' : 'Base URL: https://freemodel.in/v1 | 30 RPM, 400K TPM, 3 concurrent; best for testing.')
			},
			{
				name: 'APInex',
				url: 'https://apinex.bond/',
				preset: 'custom',
				apiFormat: 'openai',
				baseUrl: 'https://api.apinex.bond/v1',
				badge: fa ? 'مدل‌های رایگان $0 + تا ۲۵M توکن روزانه' : (ar ? 'نماذج مجانية $0 + حتى ٢٥M توكن يومياً' : 'Free Models ($0) · Up to 25M/day'),
				models: fa ? 'مدل‌های رایگان (free/drex-v2.0، free/hy4-flash، free/kimi-k2.8، free/jev-1.13) + ۵۶ مدل پولی (GLM 5.3، DeepSeek V4 Flash، MiniMax M4 و ...)' : (ar ? 'نماذج مجانية (free/drex-v2.0 و free/hy4-flash و free/kimi-k2.8) + ٥٦ نموذجاً مدفوعاً' : 'Free models (free/drex-v2.0, free/hy4-flash, free/kimi-k2.8, free/jev-1.13) + 56 paid models'),
				quota: fa ? 'اعتبار آزمایشی رایگان بدون نیاز به کارت؛ نرخ $0.00 به ازای هر ۱M توکن در مدل‌های Free. با پرداخت ۷ دلار یا بیشتر، روزانه ۲۵,۰۰۰,۰۰۰ توکن روی مدل‌های رایگان باز می‌شود.' : (ar ? 'رصيد تجريبي مجاني بدون بطاقة؛ $0.00 لكل مليون توكن في نماذج Free. دفعة ٧$ أو أكثر تفتح ٢٥M توكن يومياً.' : 'Free starter credits (no card); $0.00/1M tokens on Free models. A payment of $7+ unlocks 25M daily tokens on Free models.'),
				duration: fa ? 'دائمی برای پلن رایگان؛ نیاز به Check-in روزانه برای استفاده از سهمیه (اشتراک‌های فعال نیازی به Check-in ندارند).' : (ar ? 'مستمر للخطة المجانية؛ يتطلب تسجيل حضور يومي ما لم يوجد اشتراك فعال.' : 'Ongoing free tier; daily check-in required to use quota (active subscriptions exempt).'),
				notes: fa ? 'Base URL: https://api.apinex.bond/v1 | محدودیت رایگان: ۱۵ درخواست/دقیقه (RPM) برای کل اکانت | پلن‌های $20+ دارای ۳۰ RPM.' : (ar ? 'Base URL: https://api.apinex.bond/v1 | حد ١٥ طلب/دقيقة في المجاني.' : 'Base URL: https://api.apinex.bond/v1 | Free tier rate limit: 15 RPM per account (30 RPM on $20+ plans).')
			},
			{
				name: 'Inferway',
				url: 'https://inferway.ai/',
				preset: 'custom',
				apiFormat: 'openai',
				baseUrl: 'https://api.inferway.ai/v1',
				badge: fa ? '۲ میلیون توکن روزانه + ۵ تصویر رایگان' : (ar ? '٢ مليون توكن يومياً + ٥ صور مجانية' : '2M Tokens/day + 5 Free Images'),
				models: fa ? 'مدل‌های رایگان روزانه: Qwen4 35B-A3B Uncensored و Qwen3.8 27B Uncensored + ۳۳ مدل چت، تصویر و ویدئو (Claude، GPT-6، DeepSeek V4.1، GLM-5.3، MiniMax M4)' : (ar ? 'Qwen4 35B-A3B Uncensored و Qwen3.8 27B Uncensored + ٣٣ نموذجاً للدردشة والصور والفيديو' : 'Daily free models: Qwen4 35B-A3B Uncensored, Qwen3.8 27B Uncensored + 33 chat/image/video models'),
				quota: fa ? 'Qwen4 35B-A3B Uncensored: روزانه ۲,۰۰۰,۰۰۰ توکن رایگان | Qwen3.8 27B Uncensored: روزانه ۶۰۰,۰۰۰ توکن رایگان | Image 2.1: روزانه ۵ تصویر استاندارد رایگان (ریست ۰۰:۰۰ UTC).' : (ar ? 'Qwen4 Uncensored: ٢M توكن/يوم | Qwen3.8 Uncensored: ٦٠٠K توكن/يوم | Image 2.1: ٥ صور مجانية/يوم (تتجدد 00:00 UTC).' : 'Qwen4 35B-A3B Uncensored: 2M tokens/day free | Qwen3.8 27B Uncensored: 600K tokens/day free | Image 2.1: 5 free images/day (resets 00:00 UTC).'),
				duration: fa ? 'تمدید روزانه بدون نیاز به کارت بانکی (اعتبار هدیه اولین شارژ: ۱۵٪ تا سقف ۱۰۰ دلار).' : (ar ? 'يتجدد يومياً بدون بطاقة بنكية (مكافأة أول شحن ١٥٪ حتى ١٠٠$).' : 'Daily reset (no credit card required). First top-up reward: 15% up to $100.'),
				notes: fa ? 'Base URL: https://api.inferway.ai/v1 | سازگار با OpenAI | مدل‌های متنی خودمیزبان در حافظه رم اجرا می‌شوند و روی دیسک ذخیره نمی‌شوند.' : (ar ? 'Base URL: https://api.inferway.ai/v1 | متوافق مع OpenAI | خصوصية عالية في الذاكرة فقط.' : 'Base URL: https://api.inferway.ai/v1 | OpenAI-compatible | Self-hosted text stays in memory (Zero Data Retention on marked models).')
			},
			{
				name: 'Canada Quant Labs (CQL)',
				url: 'https://cql.ca/',
				preset: 'custom',
				apiFormat: 'openai',
				baseUrl: 'https://api.cql.ca/v1',
				badge: fa ? '$20 CAD اعتبار خوش‌آمدگویی · ZDR' : (ar ? 'رصيد ترحيبي $20 CAD · ZDR' : '$20 CAD Credit · Zero Retention'),
				models: fa ? 'Digby-Dart-1 (1M ctx، $0.14/$0.70 CAD)، Muse-Glimmer-1.5-30B ($0.20/$0.80 CAD) و DeepSeek-V4.1-Flash-1214 ($0.40/$1.60 CAD)' : (ar ? 'Digby-Dart-1 و Muse-Glimmer-1.5-30B و DeepSeek-V4.1-Flash-1214' : 'Digby-Dart-1 (1M ctx, $0.14/$0.70 CAD), Muse-Glimmer-1.5-30B ($0.20/$0.80 CAD), DeepSeek-V4.1-Flash-1214 ($0.40/$1.60 CAD)'),
				quota: fa ? '۲۰ دلار کانادا ($20 CAD) اعتبار خوش‌آمدگویی خودکار برای حساب‌های تاییدشده کانادایی؛ با توجه به تعرفه پایین، معادل ده‌ها میلیون توکن ورودی روی Digby-Dart-1 است.' : (ar ? 'رصيد ترحيبي ٢٠ دولار كندي تلقائي للحسابات الكندية الموثقة؛ يعادل عشرات الملايين من توكنات الإدخال.' : '$20 CAD welcome credit added automatically for verified Canadian accounts; covers tens of millions of input tokens on Digby-Dart-1.'),
				duration: fa ? 'اعتبار هدیه ثبت‌نام برای شروع و تست API کانادایی (دارای ۹۵٪ تا ۹۸٪ تخفیف روی خواندن کش).' : (ar ? 'رصيد ترحيبي للبدء مع خصم ٩٥٪–٩٨٪ على الكاش.' : 'Welcome credit for Canadian accounts; 95%–98% off cached prompt reads.'),
				notes: fa ? 'Base URL: https://api.cql.ca/v1 (یا direct.api.cql.ca/v1) | سازگار با OpenAI و Anthropic | عدم ذخیره داده (Zero Data Retention)؛ ابزار جستجوی وب: $0.011 CAD/جستجو.' : (ar ? 'Base URL: https://api.cql.ca/v1 | متوافق مع OpenAI و Anthropic | Zero Data Retention.' : 'Base URL: https://api.cql.ca/v1 (or direct.api.cql.ca/v1) | OpenAI & Anthropic compatible | Strict Zero Data Retention; optional web_search $0.011 CAD/call.')
			},
			{
				name: 'Coarena',
				url: 'https://coarena.ai/',
				preset: 'custom',
				apiFormat: 'openai',
				baseUrl: 'https://coarena.ai/api/v1',
				badge: fa ? 'سهمیه رایگان روزانه' : (ar ? 'حصة يومية مجانية' : 'Daily Free Allowance'),
				models: fa ? 'Gemini 3.8 Flash، Gemini 4 Argon، GPT-6.1 Terra، GPT-6.2 Astra، GPT-6 Luna، Grok 4.7 و Ergo 1.0' : (ar ? 'Gemini 3.8 Flash و Gemini 4 Argon و GPT-6.1/6.2 و Grok 4.7 و Ergo 1.0' : 'Gemini 3.8 Flash, Gemini 4 Argon, GPT-6.1 Terra, GPT-6.2 Astra, GPT-6 Luna, Grok 4.7, Ergo 1.0'),
				quota: fa ? 'سهمیه روزانه رایگان (ریست روزانه ساعت ۰۰:۰۰ UTC)؛ بدون سقف تعداد درخواست روزانه روی اکانت اما دارای سقف مصرف روزانه رایگان' : (ar ? 'حصة يومية مجانية (تتجدد 00:00 UTC)؛ بلا حد لعدد الطلبات اليومية مع سقف استهلاك يومي' : 'Daily free allowance (resets 00:00 UTC); no fixed daily request count, capped by daily free usage budget'),
				duration: fa ? 'مداوم تا زمان فعال بودن طرح رایگان (بدون ضمانت SLA؛ ممکن است هنگام شلوغی با مدل ارزان‌تر پاسخ دهد)' : (ar ? 'مستمر ما دامت الخطة المجانية متاحة' : 'Ongoing while free plan is active (no SLA; may route to lower-cost model under load)'),
				notes: fa ? 'Base URL: https://coarena.ai/api/v1 (OpenAI) یا https://coarena.ai/api (Anthropic) | ۳۰ RPM، ۲ هم‌زمان | هشدار: تمام پیام‌ها ذخیره می‌شود (برای متن حساس استفاده نشود).' : (ar ? 'Base URL: https://coarena.ai/api/v1 | ٣٠ طلب/دقيقة | تنبيه: يتم حفظ جميع الطلبات.' : 'Base URL: https://coarena.ai/api/v1 (OpenAI) or /api (Anthropic) | 30 RPM, 2 concurrent | Warning: logs all requests.')
			}
		];
		const list = root.createDiv({ cls: 'ai-free-api-list' });
		items.forEach((item) => {
			const row = list.createDiv({ cls: 'ai-free-api-item ai-free-api-card' });
			const info = row.createDiv({ cls: 'ai-free-api-info' });
			const headRow = info.createDiv({ cls: 'ai-free-api-head' });
			headRow.createEl('strong', { text: item.name });
			headRow.createSpan({ cls: 'ai-free-api-badge', text: item.badge });
			const urlSub = info.createDiv({ cls: 'ai-free-api-url' });
			urlSub.createEl('span', { text: item.url });
			const specs = info.createDiv({ cls: 'ai-free-api-specs' });
			const addSpec = (lbl, val) => {
				const line = specs.createDiv({ cls: 'ai-free-api-spec-row' });
				line.createSpan({ cls: 'ai-free-api-spec-k', text: lbl + ': ' });
				line.createSpan({ cls: 'ai-free-api-spec-v', text: val });
			};
			addSpec(fa ? '🤖 مدل‌های رایگان' : (ar ? '🤖 النماذج المجانية' : '🤖 Free Models'), item.models);
			addSpec(fa ? '🪙 میزان و دوره توکن' : (ar ? '🪙 الحصة والفترة' : '🪙 Quota & Reset'), item.quota);
			addSpec(fa ? '⏳ مدت استفاده' : (ar ? '⏳ المدة والصلاحية' : '⏳ Duration / Terms'), item.duration);
			addSpec(fa ? 'ℹ️ نکات فنی و کاربردی' : (ar ? 'ℹ️ ملاحظات تقنية' : 'ℹ️ Tech Notes'), item.notes);

			const actionsCol = row.createDiv({ cls: 'ai-free-api-actions' });
			const link = actionsCol.createEl('button', { cls: 'ai-free-api-open-btn', text: fa ? 'باز کردن سایت' : (ar ? 'فتح الموقع' : 'Open site') });
			link.addEventListener('click', () => { try { Promise.resolve(openUrlInDefaultBrowser(item.url)).catch(e => new Notice(e.message || String(e), 7000)); } catch (e) { new Notice(e.message || String(e), 7000); } });

			const plusDesc = fa
				? 'پرکردن خودکار سرویس، فرمت و آدرس سرور'
				: (ar ? 'تعبئة تلقائية لإعدادات الاتصال' : 'Auto-fill preset, format & URL');
			const plusBtn = attachTooltip(actionsCol.createEl('button', {
				type: 'button',
				cls: 'ai-free-api-apply-btn mod-cta',
				text: '+',
				attr: { 'aria-label': plusDesc }
			}), null, {
				title: item.name,
				desc: plusDesc
			});
			plusBtn.addEventListener('click', async () => {
				this.plugin.settings.preset = item.preset;
				this.plugin.settings.apiFormat = item.apiFormat;
				this.plugin.settings.baseUrl = item.baseUrl;
				await this.plugin.saveSettings();
				if (typeof this.onApply === 'function') this.onApply();
				new Notice(fa ? ('تنظیمات اتصال «' + item.name + '» پر شد. اکنون فقط کلید API و نام دقیق مدل را وارد کنید.') : (ar ? ('تمت تعبئة إعدادات «' + item.name + '». أدخل مفتاح API واسم النموذج الآن.') : ('Filled connection settings for ' + item.name + '. Now enter your API Key and Model ID.')), 7000);
				this.close();
			});
		});
		const aiSection=root.createDiv({cls:'ai-free-api-ai'});aiSection.createEl('h3',{text:fa?'پیشنهاد هوش مصنوعی':'AI suggestions'});aiSection.createEl('p',{text:fa?'مدل متصل‌شده را برای معرفی منابع دیگر بپرسید. پاسخ مدل ممکن است به وب زنده دسترسی نداشته باشد؛ لینک‌ها و شرایط را بررسی کنید.':'Ask your connected model for other providers. Its answer may not have live web access; verify links and terms.'});
		const result=aiSection.createDiv({cls:'ai-free-api-result'});const btn=aiSection.createEl('button',{cls:'mod-cta',text:fa?'پیشنهاد سایت‌های دیگر':'Suggest other sites'});
		btn.addEventListener('click',async()=>{btn.disabled=true;btn.setText(fa?'در حال دریافت پیشنهاد…':'Getting suggestions…');result.empty();try{const prompt='As of today, suggest up to 5 additional legitimate services that currently provide a free or no-cost API for text AI models. Do not repeat GapGPT, One AI API Key, FreeModel, or Coarena. For each, provide exact official URL, what is free (free models, daily quota, trial credits), key limits/eligibility if known, and an official source URL. Clearly label uncertain or possibly outdated claims. If you cannot verify current information, say so instead of guessing. Reply in '+(fa?'Persian':'English')+'.';const answer=await this.plugin.callUniversalAI(prompt,{label:fa?'پیشنهاد سایت‌های API رایگان':'Free API providers'});result.createEl('div',{text:answer|| (fa?'پاسخی دریافت نشد.':'No response received.')});}catch(e){result.createEl('div',{text:e.message||String(e)});}finally{btn.disabled=false;btn.setText(fa?'پیشنهاد سایت‌های دیگر':'Suggest other sites');}});
	}
	onClose(){this.contentEl.empty();}
}


class EditConnectionProfileModal extends Modal {
	constructor(app, plugin, profileIndex, onSave) {
		super(app);
		this.plugin = plugin;
		this.profileIndex = profileIndex;
		this.onSave = onSave;
	}
	onOpen() {
		const root = this.contentEl, lang = this.plugin.getLang(), fa = lang === 'fa', ar = lang === 'ar';
		const profile = (this.plugin.settings.connectionProfiles || [])[this.profileIndex];
		if (!profile) { this.close(); return; }
		root.empty();
		applyAssistantTheme(root, null, 'modal', lang);
		root.createEl('h2', { text: fa ? 'ویرایش پروفایل اتصال' : (ar ? 'تعديل ملف الاتصال' : 'Edit Connection Profile') });

		const draft = {
			name: profile.name || '',
			preset: profile.preset || 'custom',
			apiFormat: profile.apiFormat || 'openai',
			baseUrl: profile.baseUrl || '',
			apiKey: profile.apiKey || '',
			modelName: profile.modelName || '',
			temperature: profile.temperature || '0.5'
		};

		const wasActive = (
			(profile.preset || 'custom') === (this.plugin.settings.preset || 'custom') &&
			(profile.apiFormat || 'openai') === (this.plugin.settings.apiFormat || 'openai') &&
			String(profile.baseUrl || '').trim() === String(this.plugin.settings.baseUrl || '').trim() &&
			String(profile.apiKey || '').trim() === String(this.plugin.settings.apiKey || '').trim() &&
			String(profile.modelName || '').trim() === String(this.plugin.settings.modelName || '').trim()
		);

		let formatDropdown, baseUrlInput, modelInput;
		new Setting(root).setName(fa ? 'نام پروفایل' : (ar ? 'اسم الملف' : 'Profile Name'))
			.addText(x => x.setValue(draft.name).onChange(v => { draft.name = v; }));

		new Setting(root).setName(this.plugin.t('setPresetName'))
			.addDropdown(d => {
				Object.keys(PROVIDER_PRESETS).forEach(k => d.addOption(k, getProviderLabel(lang, k)));
				d.setValue(draft.preset).onChange(v => {
					draft.preset = v;
					const p = PROVIDER_PRESETS[v];
					if (p && v !== 'custom') {
						draft.apiFormat = p.format;
						draft.baseUrl = p.baseUrl;
						if (formatDropdown) formatDropdown.setValue(p.format);
						if (baseUrlInput) baseUrlInput.setValue(p.baseUrl);
					}
				});
			});

		new Setting(root).setName(this.plugin.t('setFormatName'))
			.addDropdown(d => {
				formatDropdown = d;
				d.addOption('openai', 'OpenAI-Compatible').addOption('gemini', 'Google Gemini Native').addOption('anthropic', 'Anthropic Claude Native');
				d.setValue(draft.apiFormat).onChange(v => { draft.apiFormat = v; });
			});

		new Setting(root).setName(this.plugin.t('setBaseUrlName'))
			.addText(x => { baseUrlInput = x; x.setValue(draft.baseUrl).onChange(v => { draft.baseUrl = v; }); });

		new Setting(root).setName(this.plugin.t('setApiKeyName'))
			.addText(x => x.setValue(draft.apiKey).onChange(v => { draft.apiKey = v; }));

		new Setting(root).setName(this.plugin.t('setModelName'))
			.addText(x => { modelInput = x; x.setValue(draft.modelName).onChange(v => { draft.modelName = v; }); });

		new Setting(root).setName('Temperature')
			.addText(x => x.setValue(String(draft.temperature)).onChange(v => { draft.temperature = v; }));

		const btnRow = root.createDiv({ cls: 'ai-modal-actions-row' });
		const saveChanges = async (activateAlso) => {
			const presetName = getProviderLabel(lang, draft.preset || 'custom');
			this.plugin.settings.connectionProfiles[this.profileIndex] = {
				name: draft.name.trim() || (presetName + ' · ' + (draft.modelName || 'Model')),
				preset: draft.preset || 'custom',
				apiFormat: draft.apiFormat || 'openai',
				baseUrl: draft.baseUrl.trim(),
				apiKey: draft.apiKey.trim(),
				modelName: draft.modelName.trim(),
				temperature: String(draft.temperature || '0.5').trim() || '0.5',
				savedAt: Date.now()
			};
			if (activateAlso || wasActive) {
				await this.plugin.restoreConnectionProfile(this.plugin.settings.connectionProfiles[this.profileIndex]);
			} else {
				await this.plugin.saveSettings();
			}
			if (typeof this.onSave === 'function') this.onSave();
			this.close();
		};
		btnRow.createEl('button', { cls: 'mod-cta', text: fa ? 'ذخیره تغییرات' : (ar ? 'حفظ التعديلات' : 'Save Changes') }).addEventListener('click', () => saveChanges(false));
		btnRow.createEl('button', { text: fa ? 'ذخیره و فعال‌سازی' : (ar ? 'حفظ وتفعيل' : 'Save & Activate') }).addEventListener('click', () => saveChanges(true));
		btnRow.createEl('button', { text: fa ? 'انصراف' : (ar ? 'إلغاء' : 'Cancel') }).addEventListener('click', () => this.close());
	}
	onClose() { this.contentEl.empty(); }
}

class SmartModelAdvisorModal extends Modal {
	constructor(app, plugin, models, onSelect) {
		super(app); this.plugin = plugin; this.models = models || []; this.onSelect = onSelect; this.mode = 'balanced';
		this.analyzedModels = this.models.map(m => analyzeModelForAssistant(m, plugin.getLang())).filter(Boolean);
	}
	onOpen() {
		const root = this.contentEl, lang = this.plugin.getLang(), t = (k, v) => this.plugin.t(k, v);
		root.empty(); applyAssistantTheme(root, null, 'modal', lang);
		root.createEl('h2', { text: t('advisorTitle') }); root.createEl('p', { text: t('advisorDesc') });
		const tabsRow = root.createDiv({ cls: 'ai-advisor-tabs' }), listContainer = root.createDiv();
		const renderList = () => {
			listContainer.empty();
			const sorted = this.analyzedModels.slice().sort((a, b) => this.mode === 'economy' ? (b.economyScore - a.economyScore) : (this.mode === 'quality' ? (b.qualityModeScore - a.qualityModeScore) : (b.balancedScore - a.balancedScore)));
			const sb = listContainer.createDiv({ cls: 'ai-advisor-summary-bar' });
			sb.createSpan({ text: t('advisorSummary', { total: this.models.length, eligible: this.analyzedModels.length }) });
			sb.createSpan({ text: t('advisorCurrentModel', { model: this.plugin.settings.modelName || '-' }) });
			if (!sorted.length) { listContainer.createEl('p', { text: t('advisorNoModels') }); return; }
			const wrap = listContainer.createDiv({ cls: 'ai-advisor-list' }), ranks = [t('advisorRank1'), t('advisorRank2'), t('advisorRank3')];
			const fa = lang === 'fa', ar = lang === 'ar';
			sorted.slice(0, 12).forEach((item, idx) => {
				const card = wrap.createDiv({ cls: 'ai-advisor-card' + (idx === 0 ? ' is-top-pick' : '') });
				const top = card.createDiv({ cls: 'ai-advisor-card-top' });
				top.createSpan({ cls: 'ai-advisor-rank', text: ranks[idx] || t('advisorRankN', { n: idx + 1 }) });
				top.createSpan({ cls: 'ai-advisor-model-id', text: item.id });
				if (item.name && item.name !== item.id) {
					card.createDiv({ cls: 'ai-advisor-model-subname', text: item.name });
				}
				const badges = card.createDiv({ cls: 'ai-advisor-badges' });
				badges.createSpan({ cls: 'ai-advisor-pill' + (item.tokenScore >= 8 ? ' is-good' : (item.isReasoning ? ' is-warn' : '')), text: '🪙 ' + item.tokenLabel });
				badges.createSpan({ cls: 'ai-advisor-pill is-good', text: '📝 ' + item.persianLabel });
				badges.createSpan({ cls: 'ai-advisor-pill', text: '⚡ ' + item.speedLabel });
				if (item.details && item.details.tierLabel) badges.createSpan({ cls: 'ai-advisor-pill', text: '🏷️ ' + item.details.tierLabel });
				if (item.isFree) badges.createSpan({ cls: 'ai-advisor-pill is-good', text: t('advisorFreeTag') });

				const detBox = card.createDiv({ cls: 'ai-advisor-details-grid' });
				const addDetRow = (k, v) => {
					if (!v) return;
					const r = detBox.createDiv({ cls: 'ai-advisor-detail-row' });
					r.createSpan({ cls: 'ai-advisor-detail-k', text: k + ': ' });
					r.createSpan({ cls: 'ai-advisor-detail-v', text: v });
				};
				const rankNum = idx + 1;
				const activeScore = this.mode === 'economy' ? item.economyScore : (this.mode === 'quality' ? item.qualityModeScore : item.balancedScore);
				const modeName = this.mode === 'economy'
					? (fa ? 'اقتصادی / کم‌مصرف' : (ar ? 'الأقل استهلاكاً' : 'Economy'))
					: (this.mode === 'quality'
						? (fa ? 'بالاترین کیفیت' : (ar ? 'أعلى جودة' : 'Quality'))
						: (fa ? 'تعادل کیفیت و مصرف' : (ar ? 'التوازن' : 'Balanced')));
				const whyRank = fa
					? ('رتبه ' + rankNum + ' در حالت «' + modeName + '» با امتیاز ' + activeScore + ' — ' + (item.isFree ? 'به‌دلیل رایگان بودن و صرفه‌جویی بالا، ' : '') + (item.isReasoning ? 'دارای دقت استدلالی بالا اما مصرف توکن بیشتر به‌دلیل تفکر داخلی.' : (item.tokenScore >= 8 ? 'به‌دلیل مصرف بسیار پایین توکن (' + item.tokenScore + '/10) در کنار کیفیت ' + item.qualityScore + '/10.' : 'به‌دلیل کیفیت بالای متن (' + item.qualityScore + '/10) و دقت مناسب در خروجی‌های ساختاریافته.')))
					: (ar
						? ('المرتبة ' + rankNum + ' في وضع «' + modeName + '» بنتيجة ' + activeScore + ' — ' + (item.isFree ? 'لأنه مجاني واقتصادي، ' : '') + (item.isReasoning ? 'دقة استدلال عالية لكن باستهلاك أكبر للرموز.' : 'توازن بين استهلاك الرموز (' + item.tokenScore + '/10) والجودة (' + item.qualityScore + '/10).'))
						: ('Rank #' + rankNum + ' in ' + modeName + ' mode (score ' + activeScore + ') — ' + (item.isFree ? 'free-tier bonus, ' : '') + (item.isReasoning ? 'strong reasoning with higher hidden token cost.' : 'token score ' + item.tokenScore + '/10 vs quality ' + item.qualityScore + '/10.')));

				const tokLevel = item.isFree
					? (fa ? 'رایگان / بسیار کم‌مصرف' : (ar ? 'مجاني / منخفض جداً' : 'Free / Minimal'))
					: (item.isReasoning
						? (fa ? 'بالا (توکن تفکر داخلی)' : (ar ? 'مرتفع (تفكير داخلي)' : 'High (thinking tokens)'))
						: (item.tokenScore >= 8.5
							? (fa ? 'بسیار کم' : (ar ? 'منخفض جداً' : 'Very Low'))
							: (item.tokenScore >= 7
								? (fa ? 'کم و بهینه' : (ar ? 'منخفض ومحسّن' : 'Low & Efficient'))
								: (fa ? 'متوسط تا بالا' : (ar ? 'متوسط إلى مرتفع' : 'Moderate–High')))));
				const taskUsage = fa
					? ('چت روزمره: ' + tokLevel + ' · ترجمه و ویراستاری: ' + (item.tokenScore >= 7 ? 'کم‌مصرف' : (item.isReasoning ? 'پرمصرف' : 'متوسط')) + ' · خلاصه‌سازی متن بلند: ' + (item.tokenScore >= 8 ? 'بسیار اقتصادی' : (item.isReasoning ? 'سنگین و گران' : 'متوسط')) + ' · قالب‌های پیچیده: ' + (item.qualityScore >= 8 ? 'کیفیت عالی' : 'مناسب'))
					: (ar
						? ('الدردشة: ' + tokLevel + ' · الترجمة والتحرير: ' + (item.tokenScore >= 7 ? 'منخفض' : 'متوسط/مرتفع') + ' · التلخيص الطويل: ' + (item.tokenScore >= 8 ? 'اقتصادي جداً' : 'متوسط/ثقيل'))
						: ('Chat: ' + tokLevel + ' · Translate/Edit: ' + (item.tokenScore >= 7 ? 'Low' : (item.isReasoning ? 'High' : 'Moderate')) + ' · Long Summaries: ' + (item.tokenScore >= 8 ? 'Very Efficient' : (item.isReasoning ? 'Heavy' : 'Moderate')) + ' · Complex Templates: ' + (item.qualityScore >= 8 ? 'Excellent' : 'Good')));

				addDetRow(fa ? '🏆 دلیل انتخاب در این رتبه' : (ar ? '🏆 سبب الترتيب' : '🏆 Why Ranked Here'), whyRank);
				addDetRow(fa ? '📊 مصرف تخمینی برای هر کار' : (ar ? '📊 الاستهلاك التقديري حسب المهمة' : '📊 Usage by Task'), taskUsage);
				if (item.details) {
					addDetRow(fa ? '🎯 کاربردهای پیشنهادی' : (ar ? '🎯 الاستخدامات الموصى بها' : '🎯 Best For'), item.details.bestFor);
					addDetRow(fa ? '💰 تحلیل مصرف توکن' : (ar ? '💰 تحليل استهلاك الرموز' : '💰 Token & Cost'), item.details.tokenDetail);
					addDetRow(fa ? '🌐 زبان و قالب‌بندی' : (ar ? '🌐 اللغة والتنسيق' : '🌐 Language & Formatting'), item.details.langDetail);
					if (item.details.metaText) addDetRow(fa ? '⚙️ مشخصات فنی' : (ar ? '⚙️ المواصفات التقنية' : '⚙️ Technical Specs'), item.details.metaText);
				}
				if (item.apiDescription) {
					addDetRow(fa ? '📄 توضیح ارائه‌دهنده' : (ar ? '📄 وصف المزود' : '📄 Provider Info'), item.apiDescription.slice(0, 220) + (item.apiDescription.length > 220 ? '…' : ''));
				}
				card.createEl('p', { cls: 'ai-advisor-reason', text: (fa ? '📌 جمع‌بندی: ' : (ar ? '📌 الخلاصة: ' : '📌 Summary: ')) + item.reason });

				const foot = card.createDiv({ cls: 'ai-advisor-card-footer' });
				const overallTxt = fa
					? (t('advisorScoreLine', { token: item.tokenScore, quality: item.qualityScore }) + ' · ' + 'امتیاز تعادل: ' + item.balancedScore)
					: (t('advisorScoreLine', { token: item.tokenScore, quality: item.qualityScore }) + ' · Balanced: ' + item.balancedScore);
				foot.createSpan({ cls: 'ai-advisor-score-text', text: overallTxt });
				const isCur = item.id === this.plugin.settings.modelName;
				const sel = foot.createEl('button', { cls: isCur ? '' : 'mod-cta', text: isCur ? t('advisorCurrentBtn') : t('advisorSelectBtn') });
				sel.disabled = isCur;
				sel.addEventListener('click', async () => { this.plugin.settings.modelName = item.id; await this.plugin.saveSettings(); if (this.onSelect) this.onSelect(item.id); this.close(); });
			});
		};
		const tabBtns = [];
		[{ id: 'balanced', label: t('advisorTabBalanced'), tipKey: 'advisor_tab_balanced' }, { id: 'economy', label: t('advisorTabEconomy'), tipKey: 'advisor_tab_economy' }, { id: 'quality', label: t('advisorTabQuality'), tipKey: 'advisor_tab_quality' }].forEach(d => {
			const b = attachTooltip(tabsRow.createEl('button', { cls: 'ai-advisor-tab' + (this.mode === d.id ? ' is-active' : ''), text: d.label }), d.tipKey);
			b.addEventListener('click', () => { this.mode = d.id; tabBtns.forEach(x => x.el.classList.toggle('is-active', x.id === d.id)); renderList(); });
			tabBtns.push({ id: d.id, el: b });
		});
		renderList();
		const aiBox = root.createDiv({ cls: 'ai-advisor-ai-box' }), aiRow = aiBox.createDiv({ cls: 'ai-advisor-card-footer' });
		aiRow.createSpan({ cls: 'ai-advisor-score-text', text: t('advisorAiHint') });
		const aiBtn = attachTooltip(aiRow.createEl('button', { text: t('advisorAiBtn') }), 'advisor_ai_deep_btn'), aiRes = aiBox.createDiv();
		aiBtn.addEventListener('click', async () => {
			if (!this.analyzedModels.length) return;
			aiBtn.disabled = true; aiBtn.setText(t('advisorAiLoading')); aiRes.empty();
			try {
				const ids = this.analyzedModels.slice().sort((a, b) => b.balancedScore - a.balancedScore).slice(0, 35).map(m => m.id).join('\n');
				const langName = lang === 'en' ? 'English' : (lang === 'ar' ? 'Arabic' : 'Persian');
				const ans = await this.plugin.callUniversalAI('Pick the top 3 models from this list prioritizing best text quality and lowest token cost for an Obsidian assistant, and explain briefly in ' + langName + ':\n\n' + ids, { label: t('advisorAiBtn') });
				safeRenderMarkdown(this.app, ans, aiRes.createDiv({ cls: 'ai-advisor-ai-result markdown-rendered' }), '', this.plugin);
			} catch (e) { if (e.name !== 'AbortError') aiRes.createEl('p', { text: e.message }); }
			finally { aiBtn.disabled = false; aiBtn.setText(t('advisorAiBtn')); }
		});
	}
	onClose() { this.contentEl.empty(); }
}

class MarkdownPromptImportModal extends Modal {
	constructor(app, plugin, onLoad, options = {}) { super(app); this.plugin = plugin; this.onLoad = onLoad; this.options = options || {}; }
	onOpen() {
		const root = this.contentEl, lang = this.plugin.getLang(), t = (k, v) => this.plugin.t(k, v);
		root.empty(); applyAssistantTheme(root, null, 'modal', lang);
		root.createEl('h2', { text: this.options.title || t('importPromptTitle') }); root.createEl('p', { text: this.options.desc || t('importPromptDesc') });
		createMarkdownFilePicker(root, lang, async (content, name) => { await this.onLoad(content, name); this.close(); });
		const filter = root.createEl('input', { type: 'search', placeholder: t('importVaultSearch') }); filter.addClass('ai-search-input');
		const list = root.createDiv({ cls: 'ai-prompt-file-list' }), files = this.plugin.app.vault.getMarkdownFiles().sort((a, b) => a.path.localeCompare(b.path));
		const render = () => {
			list.empty(); const q = filter.value.trim().toLocaleLowerCase(), m = files.filter(f => f.path.toLocaleLowerCase().includes(q));
			if (!m.length) list.createEl('p', { text: t('importNoMatch') });
			m.slice(0, 100).forEach(file => list.createEl('button', { cls: 'ai-prompt-file-option', text: file.path }).addEventListener('click', async () => { try { await this.onLoad(await this.plugin.app.vault.cachedRead(file), file.name); this.close(); } catch (e) { new Notice(e.message, 7000); } }));
		};
		filter.addEventListener('input', render); render();
	}
	onClose() { this.contentEl.empty(); }
}

class TitleHashtagModal extends Modal {
	constructor(app, plugin, activeView, editor, titles, hashtags, isSelection = false, sourceText = '') {
		super(app); this.plugin = plugin; this.activeView = activeView; this.editor = editor;
		this.titles = titles; this.hashtags = hashtags; this.isSelection = isSelection; this.sourceText = sourceText;
	}
	onOpen() {
		const el = this.contentEl, t = (k, v) => this.plugin.t(k, v);
		el.empty(); applyAssistantTheme(el, null, 'modal', this.plugin.getLang());
		el.createEl('h2', { text: t('titlesModalTitle') });
		el.createDiv({ cls: 'ai-scope-status-badge', text: this.isSelection ? t('scopeBadgeSelection', { chars: formatCompactNumber((this.sourceText || '').length) }) : t('scopeBadgeNote') });
		el.createEl('p', { text: t('titlesModalDesc') });
		renderEnhancedTitlesUI(el, this.plugin, {
			titles: this.titles, hashtags: this.hashtags, isSelection: this.isSelection, sourceText: this.sourceText,
			activeView: this.activeView, editor: this.editor, showPinLeftBtn: true, onClose: () => this.close()
		});
	}
	onClose() { this.contentEl.empty(); }
}

class HotkeyCaptureModal extends Modal {
	constructor(app, plugin, fullCommandId, commandTitle, onDone) {
		super(app); this.plugin = plugin; this.fullCommandId = fullCommandId; this.commandTitle = commandTitle; this.onDone = onDone;
	}
	onOpen() {
		const el = this.contentEl, t = (k, v) => this.plugin.t(k, v);
		el.empty(); applyAssistantTheme(el, null, 'modal', this.plugin.getLang());
		el.createEl('h2', { text: '⌨️ ' + this.commandTitle });
		el.createEl('p', { text: t('setHotkeyPressPrompt') });
		const preview = el.createDiv({ cls: 'ai-hotkey-capture-box', text: '...' });

		this.boundKey = async (e) => {
			e.preventDefault(); e.stopPropagation();
			if (e.key === 'Escape') { this.close(); return; }
			if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
			const modifiers = [];
			if (e.ctrlKey || e.metaKey) modifiers.push('Mod');
			if (e.altKey) modifiers.push('Alt');
			if (e.shiftKey) modifiers.push('Shift');
			const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
			const hk = { modifiers, key };
			const label = modifiers.concat([key]).join('+');
			preview.setText(label);
			try {
				const hm = this.app.hotkeyManager;
				if (hm && typeof hm.setHotkeys === 'function') {
					hm.setHotkeys(this.fullCommandId, [hk]);
					if (typeof hm.save === 'function') await hm.save();
				}
				new Notice(t('setHotkeySaved', { key: label }));
			} catch (err) { new Notice(err.message, 6000); }
			if (this.onDone) this.onDone();
			this.close();
		};
		document.addEventListener('keydown', this.boundKey, true);
	}
	onClose() {
		if (this.boundKey) document.removeEventListener('keydown', this.boundKey, true);
		this.contentEl.empty();
	}
}

class AITextAssistantSettingTab extends PluginSettingTab {
	constructor(app, plugin) {
		super(app, plugin);
		this.plugin = plugin;
		this.expandedSections = new Set();
	}

	/* عنوان‌هایی مثل «۱. تنظیمات ...» به نشان شماره + متن تبدیل می‌شوند */
	fillSectionTitle(headingEl, titleText, icon = '') {
		const m = String(titleText).match(/^([0-9۰-۹٠-٩]+)\.\s*(.+)$/);
		const badge = m ? m[1] : icon;
		if (badge) headingEl.createSpan({ cls: 'ai-set-badge', text: badge, attr: { 'aria-hidden': 'true' } });
		headingEl.createSpan({ cls: 'ai-settings-collapse-title', text: m ? m[2] : titleText });
	}

	/* سطح ۱: کادر بخش اصلی که همیشه باز است */
	createStaticSection(parentEl, titleText, icon = '', extraCls = '') {
		const wrap = parentEl.createDiv({ cls: 'ai-set-section' + (extraCls ? ' ' + extraCls : '') });
		this.fillSectionTitle(wrap.createEl('h2', { cls: 'ai-set-section-head' }), titleText, icon);
		return wrap.createDiv({ cls: 'ai-set-section-body' });
	}

	/* سطح ۲: کادر زیرمجموعه داخل هر بخش */
	createSubGroup(parentEl, titleText = '', opts = {}) {
		const group = parentEl.createDiv({ cls: 'ai-set-group' + (opts.grid ? ' is-grid' : '') });
		if (titleText) {
			const h = group.createEl('h3', { cls: 'ai-set-group-head', text: titleText });
			if (opts.tip) attachTooltip(h, opts.tip);
		}
		return group.createDiv({ cls: 'ai-set-group-body' });
	}

	createCollapsibleSection(parentEl, sectionId, headingTag, titleText, tooltipKey = null) {
		const isOpen = this.expandedSections.has(sectionId);
		const sectionWrap = parentEl.createDiv({
			cls: 'ai-settings-collapsible' + (headingTag === 'h3' ? ' is-sub' : '') + (isOpen ? ' is-open' : ''),
			attr: { 'data-section-id': sectionId }
		});
		const headingEl = sectionWrap.createEl(headingTag, { cls: 'ai-settings-collapse-heading' });
		const toggleIcon = headingEl.createSpan({
			cls: 'ai-settings-collapse-icon',
			text: isOpen ? '−' : '+'
		});
		this.fillSectionTitle(headingEl, titleText, headingTag === 'h2' ? '☰' : '');
		headingEl.setAttribute('role', 'button');
		headingEl.setAttribute('tabindex', '0');
		headingEl.setAttribute('aria-expanded', String(isOpen));
		if (tooltipKey) attachTooltip(headingEl, tooltipKey);

		const bodyEl = sectionWrap.createDiv({ cls: 'ai-settings-collapse-body' });
		if (!isOpen) bodyEl.style.display = 'none';

		const toggleSection = (e) => {
			e.stopPropagation();
			const nowOpen = !this.expandedSections.has(sectionId);
			if (nowOpen) this.expandedSections.add(sectionId);
			else this.expandedSections.delete(sectionId);
			sectionWrap.classList.toggle('is-open', nowOpen);
			toggleIcon.setText(nowOpen ? '−' : '+');
			bodyEl.style.display = nowOpen ? 'block' : 'none';
			headingEl.setAttribute('aria-expanded', String(nowOpen));
		};
		headingEl.addEventListener('click', toggleSection);
		headingEl.addEventListener('keydown', (e) => {
			if (e.key !== 'Enter' && e.key !== ' ') return;
			e.preventDefault();
			toggleSection(e);
		});

		return bodyEl;
	}

	display() {
		const containerEl = this.containerEl, lang = this.plugin.getLang(), t = (k, v) => this.plugin.t(k, v);
		const L = (fa, ar, en) => lang === 'en' ? en : (lang === 'ar' ? ar : fa);
		containerEl.empty();
		containerEl.setAttribute('data-ai-layout', this.plugin.settings.uiLayout || 'sectionless');
		applyAssistantTheme(containerEl, null, 'settings', lang);

		const setHdrOuter = containerEl.createDiv({ cls: 'ai-hdr-9-outer is-in-settings' });
		const setHdr = setHdrOuter.createDiv({ cls: 'ai-hdr-9' });
		setHdr.createSpan({ cls: 'ai-hdr-9-ver', text: 'v' + PLUGIN_VERSION });
		setHdr.createSpan({ cls: 'ai-hdr-9-title', text: PLUGIN_BRAND_NAME });
		setHdr.createSpan({ cls: 'ai-hdr-9-author', text: '(' + PLUGIN_AUTHOR + ')' });
		setHdr.createSpan({ cls: 'ai-hdr-9-spark', text: '✨' });

		const searchWrap = containerEl.createDiv({ cls: 'ai-settings-search-wrap' });
		searchWrap.createSpan({ cls: 'ai-settings-search-icon', text: '🔍' });
		const searchInput = searchWrap.createEl('input', {
			cls: 'ai-settings-search-input',
			type: 'search',
			attr: {
				placeholder: L('جستجو در تنظیمات...', 'البحث في الإعدادات...', 'Search settings...'),
				'aria-label': L('جستجو در تنظیمات', 'البحث في الإعدادات', 'Search settings')
			}
		});
		const searchClearBtn = searchWrap.createEl('button', {
			cls: 'ai-settings-search-clear',
			text: '✕',
			attr: {
				type: 'button',
				'aria-label': L('پاک کردن جستجو', 'مسح البحث', 'Clear search')
			}
		});
		searchClearBtn.style.display = 'none';
		const searchEmptyEl = containerEl.createDiv({
			cls: 'ai-settings-search-empty',
			text: L('موردی در تنظیمات پیدا نشد.', 'لم يتم العثور على إعدادات مطابقة.', 'No matching settings found.')
		});
		searchEmptyEl.style.display = 'none';

		const generalBody = this.createSubGroup(this.createCollapsibleSection(containerEl, 'general', 'h2', L('عمومی', 'عام', 'General')));
		const appearanceBody = this.createCollapsibleSection(containerEl, 'appearance', 'h2', L('ظاهر و چیدمان', 'المظهر والتخطيط', 'Appearance & Layout'));

		attachTooltip(new Setting(generalBody).setName(t('setLangName')).setDesc(t('setLangDesc')).addDropdown(d => {
			Object.keys(SUPPORTED_LANGUAGES).forEach(code => d.addOption(code, getLocalizedLanguageLabel(lang, code)));
			d.setValue(lang).onChange(async v => { await this.plugin.setPluginLanguage(v); this.display(); });
		}).settingEl, 'setting_language');

		const allThemePresets = this.plugin.getAllThemePresets();
		const activePresetObj = this.plugin.getActiveThemePreset();
		const activePresetLabel = getPresetDisplayName(activePresetObj, lang);
		const layoutLabelsSet = getLayoutLabels(lang);
		const curLayoutKey = this.plugin.settings.uiLayout || 'sectionless';
		const selArrow = isRtlLang(lang) ? ' ← ' : ' → ';

		const themeCard = appearanceBody.createDiv({ cls: 'ai-settings-choice-card' });
		const themeSectionBody = this.createCollapsibleSection(
			themeCard,
			'appearanceTheme',
			'h3',
			'🎨 ' + noorT(lang, 'ss.title') + selArrow + activePresetLabel,
			'setting_theme'
		);

		// Themes apply directly (reminder and apply-mode selector removed in v8.2.0)

		// 3) Richer panel toggle + reset
		new Setting(themeSectionBody)
			.setName(noorT(lang, 'pe.richPanelName'))
			.setDesc(noorT(lang, 'pe.richPanelDesc'))
			.addToggle(tg => {
				tg.setValue(this.plugin.settings.floatingPanelRichColors !== false);
				tg.onChange(async (val) => {
					this.plugin.settings.floatingPanelRichColors = val;
					await this.plugin.saveSettings();
					this.display();
				});
			})
			.addButton(b => b.setButtonText('↺').setTooltip(noorT(lang, 'common.reset')).onClick(async () => {
				this.plugin.settings.floatingPanelRichColors = true;
				await this.plugin.saveSettings();
				this.display();
			}));

		// 4) Save current colors as custom preset bar
		const saveBar = themeSectionBody.createDiv({ cls: 'hvi-ss-save-bar' });
		const saveNameInput = saveBar.createEl('input', {
			type: 'text',
			cls: 'hvi-ss-save-input',
			attr: { placeholder: noorT(lang, 'ss.savePlaceholder') }
		});
		const savePresetBtn = saveBar.createEl('button', { type: 'button', cls: 'hvi-ss-save-btn', text: noorT(lang, 'ss.saveBtn') });
		savePresetBtn.addEventListener('click', async () => {
			const created = await this.plugin.saveCurrentColorsAsPreset(saveNameInput.value);
			if (created) {
				saveNameInput.value = '';
				this.display();
			}
		});

		// 5) 45 Built-in (incl. Obsidian Default) + Custom Preset Cards Grid with Light/Dark 3-pane mockups
		const ssGrid = themeSectionBody.createDiv({ cls: 'hvi-ss-grid' });
		allThemePresets.forEach(preset => {
			const isActive = String(preset.id) === String(this.plugin.settings.activeStylePresetId);
			const card = ssGrid.createDiv({ cls: 'hvi-ss-card' + (isActive ? ' is-active' : '') });
			const cHead = card.createDiv({ cls: 'hvi-ss-card-header' });
			const titleEl = cHead.createDiv({ cls: 'hvi-ss-card-title', text: getPresetDisplayName(preset, lang) });
			if (preset.isModified) {
				titleEl.createSpan({ cls: 'hvi-ss-mod-dot', text: '•', attr: { title: noorT(lang, 'pe.modifiedBadge') } });
			}
			const actions = cHead.createDiv({ cls: 'hvi-ss-card-actions' });
			const editBtn = actions.createEl('button', { type: 'button', cls: 'hvi-ss-action-btn', text: '✏️', attr: { title: noorT(lang, 'pe.editBtnTip') } });
			editBtn.addEventListener('click', (ev) => {
				ev.stopPropagation();
				this.plugin.openThemePresetEditor(preset, () => this.display());
			});
			if (preset.isCustom) {
				const delBtn = actions.createEl('button', { type: 'button', cls: 'hvi-ss-action-btn is-danger', text: '✕', attr: { title: noorT(lang, 'common.delete') } });
				delBtn.addEventListener('click', async (ev) => {
					ev.stopPropagation();
					await this.plugin.deleteCustomPreset(preset.id);
					this.display();
				});
			} else {
				actions.createSpan({ cls: 'hvi-ss-id-badge', text: '#' + preset.id });
			}

			const mockups = card.createDiv({ cls: 'hvi-ss-mockups' });
			const lCol = mockups.createDiv({ cls: 'hvi-ss-mockup-col' });
			buildPresetMockup(lCol, preset.light, false);
			lCol.createDiv({ cls: 'hvi-ss-mockup-lbl', text: noorT(lang, 'ss.lightLbl') });
			const dCol = mockups.createDiv({ cls: 'hvi-ss-mockup-col' });
			buildPresetMockup(dCol, preset.dark, false);
			dCol.createDiv({ cls: 'hvi-ss-mockup-lbl', text: noorT(lang, 'ss.darkLbl') });

			card.addEventListener('click', async () => {
				await this.plugin.applyStyleSettingsPreset(preset);
				this.display();
			});
		});

		const layoutCard = appearanceBody.createDiv({ cls: 'ai-settings-choice-card' });
		const layoutSectionBody = this.createCollapsibleSection(
			layoutCard,
			'appearanceLayout',
			'h3',
			'📐 ' + t('setAppearanceModeLayout') + selArrow + (layoutLabelsSet[curLayoutKey] || curLayoutKey)
		);
		const layoutGrid = layoutSectionBody.createDiv({ cls: 'ai-settings-choice-grid' });
		ASSISTANT_LAYOUTS.forEach(([k], idx) => {
			const isActive = k === curLayoutKey;
			const lLabel = layoutLabelsSet[k] || k;
			const lDesc = getLayoutDesc(k, lang);
			const numTxt = formatLayoutNumber(idx + 1, lang) + '.';
			const btn = attachTooltip(layoutGrid.createEl('button', {
				type: 'button',
				cls: 'ai-settings-choice-item ai-layout-choice-card' + (isActive ? ' is-active' : ''),
				attr: { title: lDesc, 'aria-label': numTxt + ' ' + lLabel + ': ' + lDesc }
			}), null, { title: numTxt + ' ' + lLabel, desc: lDesc });
			const rowTop = btn.createDiv({ cls: 'ai-layout-card-top' });
			rowTop.createSpan({ cls: 'ai-layout-item-num', text: (isActive ? '✓ ' : '') + numTxt });
			btn.createSpan({ cls: 'ai-layout-card-lbl', text: lLabel });
			btn.addEventListener('click', async () => {
				this.plugin.settings.uiLayout = k;
				await this.plugin.saveSettings();
				this.display();
			});
		});

		new Setting(generalBody).setName(t('setCustomFontsName')).setDesc(t('setCustomFontsDesc')).addText(x => x.setPlaceholder(t('setCustomFontsPh')).setValue(this.plugin.settings.customFonts || '').onChange(async v => { this.plugin.settings.customFonts = v; await this.plugin.saveData(this.plugin.settings); }));

		attachTooltip(new Setting(generalBody).setName(t('setTooltipName')).setDesc(t('setTooltipDesc'))
			.addToggle(tg => tg.setValue(this.plugin.settings.enableTooltips !== false).onChange(async v => { this.plugin.settings.enableTooltips = v; if (!v && this.plugin.tooltipManager) this.plugin.tooltipManager.hide(); await this.plugin.saveSettings(); }))
			.addButton(b => { b.setCta().setButtonText(t('setTourBtn')).onClick(async () => { if (this.app.setting && typeof this.app.setting.close === 'function') this.app.setting.close(); await this.plugin.tooltipTour.start(0); }); attachTooltip(b.buttonEl, 'setting_tour_btn'); }).settingEl, 'setting_tooltips');

		const apiBody = this.createCollapsibleSection(containerEl, 'api', 'h2', t('setHeadApi'));
		const apiConnBody = this.createSubGroup(apiBody, L('سرویس، کلید و مدل', 'الخدمة والمفتاح والنموذج', 'Provider, Key & Model'));
		const apiUsageBody = this.createSubGroup(apiBody, L('مصرف امروز', 'استهلاك اليوم', 'Usage Today'));

		attachTooltip(new Setting(apiConnBody).setName(t('setPresetName')).setDesc(t('setPresetDesc')).addDropdown(d => {
			Object.keys(PROVIDER_PRESETS).forEach(k => d.addOption(k, getProviderLabel(lang, k)));
			d.setValue(this.plugin.settings.preset || 'custom').onChange(async v => {
				this.plugin.settings.preset = v; const p = PROVIDER_PRESETS[v];
				if (p && v !== 'custom') { this.plugin.settings.apiFormat = p.format; this.plugin.settings.baseUrl = p.baseUrl; this.plugin.settings.modelName = p.defaultModel; }
				await this.plugin.saveSettings(); this.display();
			});
		}).settingEl, 'setting_api_preset');

		attachTooltip(new Setting(apiConnBody).setName(t('setFormatName')).setDesc(t('setFormatDesc')).addDropdown(d => d.addOption('openai', 'OpenAI-Compatible').addOption('gemini', 'Google Gemini Native').addOption('anthropic', 'Anthropic Claude Native').setValue(this.plugin.settings.apiFormat).onChange(async v => { this.plugin.settings.apiFormat = v; await this.plugin.saveSettings(); this.display(); })).settingEl, 'setting_api_format');
		attachTooltip(new Setting(apiConnBody).setName(t('setBaseUrlName')).setDesc(t('setBaseUrlDesc')).addText(x => x.setPlaceholder('https://api.openai.com/v1').setValue(this.plugin.settings.baseUrl).onChange(async v => { this.plugin.settings.baseUrl = v; await this.plugin.saveSettings(); })).settingEl, 'setting_api_baseurl');
		attachTooltip(new Setting(apiConnBody).setName(t('setApiKeyName')).setDesc(t('setApiKeyDesc')).addText(x => x.setPlaceholder('sk-... / AIzaSy...').setValue(this.plugin.settings.apiKey).onChange(async v => { this.plugin.settings.apiKey = v; await this.plugin.saveSettings(); })).settingEl, 'setting_api_key');

		let modelNameInput;
		attachTooltip(new Setting(apiConnBody).setName(t('setModelName')).setDesc(t('setModelDesc')).addText(x => { modelNameInput = x; x.setPlaceholder('model-id').setValue(this.plugin.settings.modelName).onChange(async v => { this.plugin.settings.modelName = v; await this.plugin.saveSettings(); }); }).settingEl, 'setting_api_model');

		const apiActionRow = new Setting(apiConnBody).setName('').setDesc('')
			.addButton(b => { b.setCta().setButtonText(t('setTestBtn')).onClick(async () => { try { const r = await this.plugin.callUniversalAI('Reply with OK only.', { label: t('setTestBtn') }); new Notice('OK: ' + r.trim(), 6000); } catch (e) { if (e.name !== 'AbortError') new Notice(e.message, 9000); } }); attachTooltip(b.buttonEl, 'setting_api_test_btn'); })
			.addButton(b => { b.setButtonText(t('setModelsBtn')).onClick(async () => { try { new ModelListModal(this.app, this.plugin, await this.plugin.fetchAvailableModels(), id => modelNameInput.setValue(id)).open(); } catch (e) { new Notice(e.message, 9000); } }); attachTooltip(b.buttonEl, 'setting_api_models_btn'); })
			.addButton(b => { b.setButtonText(t('setAdvisorBtn')).onClick(async () => { try { const models = await this.plugin.fetchAvailableModels(); const ranked = models.map(m => analyzeModelForAssistant(m, lang)).filter(Boolean).sort((a, b) => b.balancedScore - a.balancedScore).slice(0, 5).map(m => m.id); if (ranked.length) { this.plugin.settings.cachedTopModels[this.plugin.getApiCacheKey()] = ranked; await this.plugin.saveData(this.plugin.settings); } new SmartModelAdvisorModal(this.app, this.plugin, models, id => modelNameInput.setValue(id)).open(); } catch (e) { new Notice(e.message, 9000); } }); attachTooltip(b.buttonEl, 'setting_api_smart_recommend'); })
			.addButton(b => { b.setButtonText(lang==='fa'?'🌐 منابع API رایگان':(lang==='ar'?'🌐 مصادر API مجانية':'🌐 Free API sources')).onClick(()=>new FreeApiSourcesModal(this.app,this.plugin,()=>this.display()).open()); })
		apiActionRow.settingEl.addClass('ai-api-actions-row'); attachTooltip(apiActionRow.settingEl, 'setting_api_test_row');

		const uToday = this.plugin.getTodayUsage();
		attachTooltip(new Setting(apiUsageBody)
			.setName(t('setUsageName'))
			.setDesc(t('setUsageDesc', { req: uToday.requests || 0, tokens: formatCompactNumber(uToday.totalTokens || 0), bytes: formatDataBytes(uToday.bytes || 0) }))
			.addButton(b => b.setCta().setButtonText(t('setUsageBtn')).onClick(() => new DataUsageModal(this.app, this.plugin, () => this.display()).open())).settingEl, 'setting_api_usage');

		const profilesBody = this.createCollapsibleSection(apiBody, 'savedProfiles', 'h3', t('setProfilesHead'), 'setting_profiles');
		profilesBody.createEl('p', { text: t('setProfilesDesc') });
		let profileNameInput;
		attachTooltip(new Setting(profilesBody).setName(t('setProfileNameLabel')).addText(x => { profileNameInput = x; x.setPlaceholder(t('setProfileNamePlaceholder')); }).addButton(b => { b.setCta().setButtonText(t('setProfileSaveBtn')).onClick(async () => { await this.plugin.saveCurrentConnectionProfile(profileNameInput.getValue()); this.display(); }); }).settingEl, 'setting_profile_name');

		const profiles = this.plugin.settings.connectionProfiles || [];
		const isProfileActive = (p) => {
			const s = this.plugin.settings;
			return (p.preset || 'custom') === (s.preset || 'custom') &&
				(p.apiFormat || 'openai') === (s.apiFormat || 'openai') &&
				String(p.baseUrl || '').trim() === String(s.baseUrl || '').trim() &&
				String(p.apiKey || '').trim() === String(s.apiKey || '').trim() &&
				String(p.modelName || '').trim() === String(s.modelName || '').trim();
		};
		if (!profiles.length) profilesBody.createEl('p', { text: t('setProfilesEmpty') });
		else profiles.forEach((profile, idx) => {
			const active = isProfileActive(profile);
			const pSetting = new Setting(profilesBody)
				.setName((active ? '✓ ' : '') + (idx + 1) + '. ' + profile.name + (active ? ('  [' + t('setProfileActiveBadge') + ']') : ''))
				.setDesc([profile.apiFormat, profile.modelName, profile.baseUrl].filter(Boolean).join(' · '))
				.addButton(b => { b.setCta().setButtonText(t('setProfileRestoreBtn')).onClick(async () => { await this.plugin.restoreConnectionProfile(profile); this.display(); }); attachTooltip(b.buttonEl, 'setting_profile_restore'); })
				.addButton(b => { b.setButtonText(t('setProfileEditBtn')).onClick(() => { new EditConnectionProfileModal(this.app, this.plugin, idx, () => this.display()).open(); }); attachTooltip(b.buttonEl, 'setting_profile_edit'); })
				.addButton(b => { b.setButtonText(t('setDeleteBtn')).onClick(async () => { this.plugin.settings.connectionProfiles.splice(idx, 1); await this.plugin.saveSettings(); this.display(); }); b.buttonEl.addClass('ai-btn-danger'); attachTooltip(b.buttonEl, 'setting_profile_delete'); });
			pSetting.settingEl.addClass('ai-saved-profile-row');
			if (active) pSetting.settingEl.addClass('is-active-profile');
			attachTooltip(pSetting.settingEl, 'setting_profiles');
		});

		const selectionBody = this.createSubGroup(this.createCollapsibleSection(containerEl, 'selection', 'h2', L('۲. نوار شناور انتخاب متن', '٢. شريط تحديد النص العائم', '2. Text Selection Toolbar')));
		new Setting(selectionBody)
			.setName(t('setSelectionFabName'))
			.setDesc(t('setSelectionFabDesc'))
			.addToggle(tg => tg.setValue(this.plugin.settings.enableSelectionFab !== false).onChange(async v => {
				this.plugin.settings.enableSelectionFab = v;
				if (!v && !this.plugin.settings.enableSelectionSearchFab && typeof this.plugin.hideSelectionFab === 'function') this.plugin.hideSelectionFab();
				await this.plugin.saveData(this.plugin.settings);
			}));
		new Setting(selectionBody)
			.setName(lang === 'en' ? 'Floating Search on Text Selection' : (lang === 'ar' ? 'البحث العائم عند تحديد النص' : 'جستجوی شناور هنگام انتخاب متن'))
			.setDesc(lang === 'en' ? 'When enabled alongside Floating Chat, both appear together with a smooth fade-in.' : (lang === 'ar' ? 'عند التفعيل مع الدردشة العائمة، يظهران معاً بتأثير تلاشٍ سلس.' : 'با فعال بودن همراه چت شناور، هر دو با هم و با حالت Fade-In نمایش داده می‌شوند.'))
			.addToggle(tg => tg.setValue(!!this.plugin.settings.enableSelectionSearchFab).onChange(async v => {
				this.plugin.settings.enableSelectionSearchFab = v;
				if (!v && this.plugin.settings.enableSelectionFab === false && typeof this.plugin.hideSelectionFab === 'function') this.plugin.hideSelectionFab();
				await this.plugin.saveData(this.plugin.settings);
			}));
		new Setting(selectionBody)
			.setName(lang === 'en' ? 'Selection Floating Toolbar Layout & Style' : (lang === 'ar' ? 'تخطيط ومظهر شريط التحديد العائم' : 'چیدمان و ظاهر نوار شناور انتخاب متن'))
			.setDesc(lang === 'en' ? 'Choose how the floating Chat and Search buttons are arranged and styled when selecting text.' : (lang === 'ar' ? 'اختر كيفية ترتيب ومظهر زري الدردشة والبحث العائمين عند تحديد النص.' : 'چیدمان و شکل نمایش دکمه‌های چت و جستجوی شناور هنگام انتخاب متن (افقی، عمودی، جداگانه یا کلاسیک قبلی).'))
			.addDropdown(d => {
				d.addOption('classic', lang === 'en' ? 'Classic Pill (Previous v8.1 Fade-In)' : (lang === 'ar' ? 'كلاسيكي عائم (الإصدار السابق)' : '۱. کلاسیک شناور (حالت فید-این قبلی)'));
				d.addOption('medium', lang === 'en' ? 'Horizontal Dark Bar (Medium)' : (lang === 'ar' ? 'شريط أفقي داكن (Medium)' : '۲. افقی تیره مینیمال (Medium)'));
				d.addOption('notion', lang === 'en' ? 'Vertical Compact Card (Notion)' : (lang === 'ar' ? 'بطاقة عمودية مدمجة (Notion)' : '۳. عمودی فشرده روی هم (Notion)'));
				d.addOption('apple', lang === 'en' ? 'Dual Glass Pills (Apple)' : (lang === 'ar' ? 'كبسولتان زجاجيتان (Apple)' : '۴. دوقلوی شیشه‌ای کنار هم با فاصله (Apple)'));
				d.addOption('readwise', lang === 'en' ? 'Stacked Warm Cards (Readwise)' : (lang === 'ar' ? 'بطاقتان دافئتان عمودياً (Readwise)' : '۵. عمودی جداگانه گرم با فاصله (Readwise)'));
				d.addOption('linear', lang === 'en' ? 'Sharp Command Strip (Linear)' : (lang === 'ar' ? 'شريط أوامر حاد (Linear)' : '۶. نوار خط‌کشی مدرن و دقیق (Linear)'));
				d.setValue(this.plugin.settings.selectionToolbarStyle || 'classic');
				d.onChange(async v => { this.plugin.settings.selectionToolbarStyle = v; await this.plugin.saveData(this.plugin.settings); });
			});
		new Setting(selectionBody)
			.setName(lang === 'en' ? 'Selection Toolbar Opacity (Default 68%)' : (lang === 'ar' ? 'شفافية شريط التحديد (الافتراضي ٦٨٪)' : 'میزان شفافیت پنجره چت و جستجوی شناور'))
			.setDesc(lang === 'en' ? 'Adjust initial transparency (recommended 60%–70%). Becomes crisp on hover.' : (lang === 'ar' ? 'اضبط الشفافية الأولية (يُوصى ٦٠٪–٧٠٪).' : 'شفافیت اولیه (پیشنهاد ۶۰٪ تا ۷۰٪). هنگام رفتن موس روی آن کامل واضح می‌شود.'))
			.addSlider(s => s.setLimits(40, 100, 1).setValue(Number(this.plugin.settings.selectionToolbarOpacity ?? 68)).setDynamicTooltip().onChange(async v => {
				this.plugin.settings.selectionToolbarOpacity = Number(v);
				await this.plugin.saveData(this.plugin.settings);
			}));

		const formatBody = this.createCollapsibleSection(containerEl, 'format', 'h2', t('setHeadFormat'));
		const outputBody = this.createSubGroup(formatBody, L('ترجمه، خلاصه و هشتگ', 'الترجمة والتلخيص والوسوم', 'Translation, Summary & Hashtags'));
		attachTooltip(new Setting(outputBody).setName(t('setCalloutName')).setDesc(t('setCalloutDesc')).addText(x => x.setPlaceholder('quote').setValue(this.plugin.settings.translationCalloutType).onChange(async v => { this.plugin.settings.translationCalloutType = v; await this.plugin.saveSettings(); })).settingEl, 'setting_callout_type');
		attachTooltip(new Setting(outputBody).setName(t('setSummaryHeadName')).setDesc(t('setSummaryHeadDesc')).addText(x => x.setValue(this.plugin.settings.summaryHeading).onChange(async v => { this.plugin.settings.summaryHeading = v; await this.plugin.saveSettings(); })).settingEl, 'setting_summary_heading');
		attachTooltip(new Setting(outputBody).setName(t('setAutoDateName')).setDesc(t('setAutoDateDesc')).addToggle(x => x.setValue(this.plugin.settings.autoAddDateWithSummary).onChange(async v => { this.plugin.settings.autoAddDateWithSummary = v; await this.plugin.saveSettings(); })).settingEl, 'setting_auto_date_summary');

		const dateBody = this.createSubGroup(formatBody, t('setDateTypesHead'));
		[['shamsi', t('setDateShamsi'), 'setting_date_shamsi'], ['miladi', t('setDateMiladi'), 'setting_date_miladi'], ['hijri', t('setDateHijri'), 'setting_date_hijri'], ['time', t('setDateTime'), 'setting_date_time']].forEach(([k, l, tk]) => attachTooltip(new Setting(dateBody).setName(l).addToggle(x => x.setValue(this.plugin.settings.dateTypes[k]).onChange(async v => { this.plugin.settings.dateTypes[k] = v; await this.plugin.saveSettings(); })).settingEl, tk));
		const hijriOffsetSetting = new Setting(dateBody)
			.setName(t('setHijriOffsetName'))
			.setDesc(t('setHijriOffsetDesc', { preview: this.plugin.getHijriFormatted() }))
			.addDropdown(d => {
				d.addOption('0', t('setHijriOffset0'))
				 .addOption('-1', t('setHijriOffsetMinus1'))
				 .addOption('1', t('setHijriOffsetPlus1'))
				 .setValue(String(this.plugin.settings.hijriOffsetDays ?? 0))
				 .onChange(async v => {
					this.plugin.settings.hijriOffsetDays = [-1, 0, 1].includes(Number(v)) ? Number(v) : 0;
					await this.plugin.saveSettings();
					hijriOffsetSetting.setDesc(t('setHijriOffsetDesc', { preview: this.plugin.getHijriFormatted() }));
				 });
			});
		attachTooltip(hijriOffsetSetting.settingEl, 'setting_hijri_offset');
		const dtTitle = lang === 'en' ? 'Change Date & Time Format' : (lang === 'ar' ? 'تغيير صيغة التاريخ والوقت' : 'تغییر قالب تاریخ و ساعت');
		const dtDesc = lang === 'en'
			? 'Customize both date template ({{weekday}}, {{shamsi}}, {{miladi}}, {{hijri}}, {{time}}) and time format (HH:mm, HH:mm:ss, hh:mm A).'
			: (lang === 'ar'
				? 'خصّص قالب التاريخ ({{weekday}}, {{shamsi}}, {{miladi}}, {{hijri}}, {{time}}) وصيغة الوقت (HH:mm, HH:mm:ss, hh:mm A).'
				: 'قالب تاریخ ({{weekday}} نام روز، {{shamsi}}، {{miladi}}، {{hijri}}، {{time}}) و قالب ساعت (HH:mm، HH:mm:ss، hh:mm A) را دلخواه ویرایش کنید.');
		const dtSetting = new Setting(dateBody).setName(dtTitle).setDesc(dtDesc);
		dtSetting.addText(x => {
			x.setPlaceholder(lang === 'en' ? 'Date template' : 'قالب تاریخ')
				.setValue(this.plugin.settings.dateFormatTemplate || '')
				.onChange(async v => { this.plugin.settings.dateFormatTemplate = v; await this.plugin.saveSettings(); });
			x.inputEl.style.minWidth = '210px';
		});
		dtSetting.addText(x => {
			x.setPlaceholder('HH:mm')
				.setValue(this.plugin.settings.timeFormatTemplate || 'HH:mm')
				.onChange(async v => { this.plugin.settings.timeFormatTemplate = v || 'HH:mm'; await this.plugin.saveSettings(); });
			x.inputEl.style.width = '105px';
			x.inputEl.style.direction = 'ltr';
		});
		attachTooltip(dtSetting.settingEl, 'setting_date_template');
		attachTooltip(new Setting(outputBody).setName(t('setHashtagCountName')).setDesc(t('setHashtagCountDesc')).addText(x => x.setValue(this.plugin.settings.hashtagCount).onChange(async v => { this.plugin.settings.hashtagCount = v; await this.plugin.saveSettings(); })).settingEl, 'setting_hashtag_count');

		const pagBody = this.createSubGroup(formatBody, t('setPagHead'), { tip: 'setting_pagination' });
		attachTooltip(new Setting(pagBody).setName(t('pagSizeLabel')).addDropdown(d => { Object.keys(STANDARD_PAGE_SIZES).forEach(k => d.addOption(k, STANDARD_PAGE_SIZES[k].label[lang] || STANDARD_PAGE_SIZES[k].label.fa)); d.setValue(this.plugin.settings.paginationPageSize || 'A4').onChange(async v => { this.plugin.settings.paginationPageSize = v; await this.plugin.saveSettings(); this.display(); }); }).settingEl, 'setting_pagination');
		if (this.plugin.settings.paginationPageSize === 'custom') attachTooltip(new Setting(pagBody).setName(t('pagCustomCharsLabel')).addText(x => x.setValue(String(this.plugin.settings.paginationCustomChars || 1500)).onChange(async v => { this.plugin.settings.paginationCustomChars = parseInt(v, 10) || 1500; await this.plugin.saveSettings(); })).settingEl, 'setting_pagination');
		attachTooltip(new Setting(pagBody).setName(t('pagDensityLabel')).addDropdown(d => d.addOption('standard', t('pagDensityStandard')).addOption('compact', t('pagDensityCompact')).addOption('spacious', t('pagDensitySpacious')).setValue(this.plugin.settings.paginationDensity || 'standard').onChange(async v => { this.plugin.settings.paginationDensity = v; await this.plugin.saveSettings(); })).settingEl, 'setting_pagination');
		attachTooltip(new Setting(pagBody).setName(t('pagToggleNumbers')).addToggle(x => x.setValue(this.plugin.settings.paginationAddNumbers !== false).onChange(async v => { this.plugin.settings.paginationAddNumbers = v; await this.plugin.saveSettings(); })).settingEl, 'setting_pagination');
		attachTooltip(new Setting(pagBody).setName(t('pagNumPosLabel')).addDropdown(d => d.addOption('bottom', t('pagPosBottom')).addOption('top', t('pagPosTop')).addOption('both', t('pagPosBoth')).setValue(this.plugin.settings.paginationNumberPosition || 'bottom').onChange(async v => { this.plugin.settings.paginationNumberPosition = v; await this.plugin.saveSettings(); })).settingEl, 'setting_pagination');
		attachTooltip(new Setting(pagBody).setName(t('pagNumFormatLabel')).addText(x => x.setValue(this.plugin.settings.paginationNumberFormat || getDefaultMeta(lang).paginationNumberFormat).onChange(async v => { this.plugin.settings.paginationNumberFormat = v; await this.plugin.saveSettings(); })).settingEl, 'setting_pagination');
		attachTooltip(new Setting(pagBody).setName(t('pagToggleDivider')).addToggle(x => x.setValue(this.plugin.settings.paginationAddDivider !== false).onChange(async v => { this.plugin.settings.paginationAddDivider = v; await this.plugin.saveSettings(); })).settingEl, 'setting_pagination');
		attachTooltip(new Setting(pagBody).setName(t('pagDividerStyleLabel')).addDropdown(d => d.addOption('hr', t('pagDivHr')).addOption('stars', t('pagDivStars')).addOption('blank', t('pagDivBlank')).setValue(['hr', 'stars', 'blank'].includes(this.plugin.settings.paginationDividerStyle) ? this.plugin.settings.paginationDividerStyle : 'hr').onChange(async v => { this.plugin.settings.paginationDividerStyle = v; await this.plugin.saveSettings(); })).settingEl, 'setting_pagination');

		const templateBody = this.createCollapsibleSection(containerEl, 'template', 'h2', t('setHeadTemplate'), 'setting_template_section');
		templateBody.createEl('p', { text: t('setTemplateIntro') });
		const sampleContent = (this.plugin.settings.templateSampleContent || '').trim();
		const statusBadge = templateBody.createDiv({ cls: 'ai-template-status-badge' });
		if (sampleContent) {
			statusBadge.createSpan({ text: t('setTemplateActiveBadge', { name: this.plugin.settings.templateSampleName || 'Custom' }) });
			statusBadge.createSpan({ cls: 'ai-template-status-meta', text: t('setTemplateMeta', { chars: sampleContent.length, headings: (sampleContent.match(/^#{1,6}\s+/gm) || []).length, tags: (sampleContent.match(/(^|\s)#[\p{L}\p{N}_/-]+/gu) || []).length }) });
		} else statusBadge.createSpan({ text: t('setTemplateEmptyBadge') });
		attachTooltip(statusBadge, 'setting_template_sample');

		const templateGroup = this.createSubGroup(templateBody);
		let tplCtrl;
		const tplSample = new Setting(templateGroup).setName(t('setTemplateSampleName')).setDesc(t('setTemplateSampleDesc'))
			.addTextArea(x => { tplCtrl = x; x.setPlaceholder(t('setTemplateSamplePh')).setValue(this.plugin.settings.templateSampleContent || '').onChange(async v => { this.plugin.settings.templateSampleContent = v; if (!v.trim()) this.plugin.settings.templateSampleName = ''; await this.plugin.saveSettings(); }); })
			.addButton(b => { b.setCta().setButtonText(t('setTemplateImportBtn')).onClick(() => new MarkdownPromptImportModal(this.app, this.plugin, async (c, n) => { this.plugin.settings.templateSampleContent = c; this.plugin.settings.templateSampleName = n || 'template.md'; tplCtrl.setValue(c); await this.plugin.saveSettings(); this.display(); }, { title: t('importTemplateTitle'), desc: t('importTemplateDesc') }).open()); attachTooltip(b.buttonEl, 'setting_template_import_btn'); });
		if (sampleContent) tplSample.addButton(b => { b.setButtonText(t('setTemplateClearBtn')).onClick(async () => { this.plugin.settings.templateSampleContent = ''; this.plugin.settings.templateSampleName = ''; await this.plugin.saveSettings(); this.display(); }); b.buttonEl.addClass('ai-btn-danger'); attachTooltip(b.buttonEl, 'setting_template_clear_btn'); });
		tplSample.settingEl.addClass('ai-settings-textarea'); attachTooltip(tplSample.settingEl, 'setting_template_sample');

		let tplPromptCtrl;
		const tplPrompt = new Setting(templateGroup).setName(t('setTemplatePromptName')).setDesc(t('setTemplatePromptDesc'))
			.addTextArea(x => { tplPromptCtrl = x; x.setValue(this.plugin.settings.templateTransformPrompt || getDefaultPrompts(lang).templateTransformPrompt).onChange(async v => { this.plugin.settings.templateTransformPrompt = v; await this.plugin.saveSettings(); }); })
			.addButton(b => { b.setButtonText(t('setImportMdBtn')).onClick(() => new MarkdownPromptImportModal(this.app, this.plugin, async (c) => { this.plugin.settings.templateTransformPrompt = c; tplPromptCtrl.setValue(c); await this.plugin.saveSettings(); }).open()); attachTooltip(b.buttonEl, 'setting_prompt_import_btn'); });
		tplPrompt.settingEl.addClass('ai-settings-textarea'); attachTooltip(tplPrompt.settingEl, 'setting_template_prompt');

		const promptsBody = this.createCollapsibleSection(containerEl, 'prompts', 'h2', t('setHeadPrompts'), 'setting_prompts');
		const promptsGroup = this.createSubGroup(promptsBody);
		const addPromptBox = (key, targetBody) => {
			const info = getTooltipEntry(lang, 'setting_prompt_' + key) || { title: key, desc: '' };
			let ctrl;
			const s = new Setting(targetBody).setName(info.title).setDesc(info.desc)
				.addTextArea(x => { ctrl = x; x.setValue(this.plugin.settings[key]).onChange(async v => { this.plugin.settings[key] = v; await this.plugin.saveSettings(); }); })
				.addButton(b => { b.setButtonText(t('setImportMdBtn')).onClick(() => new MarkdownPromptImportModal(this.app, this.plugin, async (c) => { this.plugin.settings[key] = c; ctrl.setValue(c); await this.plugin.saveSettings(); }).open()); attachTooltip(b.buttonEl, 'setting_prompt_import_btn'); });
			s.settingEl.addClass('ai-settings-textarea'); attachTooltip(s.settingEl, 'setting_prompt_' + key);
		};
		['chatSystemPrompt', 'translatePrompt', 'summaryPrompt', 'organizePrompt', 'rewritePrompt', 'formalTonePrompt', 'keypointsPrompt', 'explainPrompt', 'titleHashtagPrompt'].forEach(k => addPromptBox(k, promptsGroup));

		const sourceBody = this.createCollapsibleSection(promptsBody, 'source', 'h3', t('setHeadSource'));
		const sourceGroup = this.createSubGroup(sourceBody);
		['sourcePrompt', 'tashkeelPrompt'].forEach(k => addPromptBox(k, sourceGroup));

		const customBody = this.createCollapsibleSection(containerEl, 'custom', 'h2', t('setHeadCustom'), 'setting_custom_actions');
		customBody.createEl('p', { text: t('setCustomDesc') });
		this.plugin.settings.customActions.forEach((action, index) => {
			const card = this.createSubGroup(customBody, L('امکان', 'الأداة', 'Action') + ' ' + (index + 1).toLocaleString(L('fa', 'ar-EG', 'en')) + (action.name ? ': ' + action.name : ''));
			attachTooltip(new Setting(card).setName(t('setCustomNameLabel', { n: index + 1 })).addText(x => x.setValue(action.name || '').onChange(async v => { action.name = v; await this.plugin.saveSettings(); })).settingEl, 'setting_custom_name');
			action.prompts.forEach((prompt, pIdx) => {
				const ps = new Setting(card).setName(t('setCustomPromptLabel', { n: pIdx + 1 })).addTextArea(x => x.setValue(prompt || '').onChange(async v => { action.prompts[pIdx] = v; action.prompt = action.prompts[0]; await this.plugin.saveSettings(); }))
					.addButton(b => { b.setButtonText(t('setImportMdBtn')).onClick(() => new MarkdownPromptImportModal(this.app, this.plugin, async (c) => { action.prompts[pIdx] = c; action.prompt = action.prompts[0] || ''; await this.plugin.saveSettings(); this.display(); }).open()); attachTooltip(b.buttonEl, 'setting_prompt_import_btn'); });
				ps.settingEl.addClass('ai-settings-textarea'); attachTooltip(ps.settingEl, 'setting_custom_prompt');
				if (action.prompts.length > 1) attachTooltip(new Setting(card).addButton(b => { b.setButtonText(t('setCustomDelPromptBtn', { n: pIdx + 1 })).onClick(async () => { action.prompts.splice(pIdx, 1); action.prompt = action.prompts[0] || ''; await this.plugin.saveSettings(); this.display(); }); b.buttonEl.addClass('ai-btn-danger'); }).settingEl, 'setting_custom_delete_prompt');
			});
			attachTooltip(new Setting(card).setName(t('setCustomShowCtx')).addToggle(x => x.setValue(action.showInContextMenu !== false).onChange(async v => { action.showInContextMenu = v; await this.plugin.saveSettings(); })).settingEl, 'setting_custom_context_toggle');
			attachTooltip(new Setting(card).addButton(b => b.setButtonText(t('setCustomAddPromptBtn')).onClick(async () => { action.prompts.push('{{text}}'); action.prompt = action.prompts[0]; await this.plugin.saveSettings(); this.display(); })).settingEl, 'setting_custom_add_prompt');
			attachTooltip(new Setting(card).addButton(b => { b.setButtonText(t('setCustomDelActionBtn')).onClick(async () => { this.plugin.settings.customActions.splice(index, 1); await this.plugin.saveSettings(); this.display(); }); b.buttonEl.addClass('ai-btn-danger'); }).settingEl, 'setting_custom_delete_action');
		});
		attachTooltip(new Setting(customBody).addButton(b => b.setCta().setButtonText(t('setCustomAddActionBtn')).onClick(async () => { this.plugin.settings.customActions.push({ name: 'Custom Action', prompts: ['{{text}}'], showInContextMenu: true }); await this.plugin.saveSettings(); this.display(); })).settingEl, 'setting_custom_add_action');

		const saveBody = this.createCollapsibleSection(containerEl, 'save', 'h2', t('setHeadSave'));
		const saveGroup = this.createSubGroup(saveBody);

		let saveFolderInput;
		const existingFolders = (typeof this.app.vault.getAllLoadedFiles === 'function')
			? this.app.vault.getAllLoadedFiles().filter(f => f && Array.isArray(f.children) && f.path && f.path !== '/').map(f => f.path).sort()
			: [];
		const folderSetting = new Setting(saveGroup)
			.setName(t('setSaveFolderName'))
			.setDesc(t('setSaveFolderDesc'))
			.addText(x => {
				saveFolderInput = x;
				x.setPlaceholder(t('setSaveFolderPh'))
					.setValue(this.plugin.settings.defaultSaveFolder || '')
					.onChange(async v => { this.plugin.settings.defaultSaveFolder = v.trim(); await this.plugin.saveData(this.plugin.settings); });
			});
		if (existingFolders.length > 0) {
			folderSetting.addDropdown(d => {
				d.addOption('', t('setSaveFolderPickPh'));
				existingFolders.slice(0, 120).forEach(fp => d.addOption(fp, fp));
				d.setValue(existingFolders.includes(this.plugin.settings.defaultSaveFolder) ? this.plugin.settings.defaultSaveFolder : '');
				d.onChange(async v => {
					if (!v) return;
					this.plugin.settings.defaultSaveFolder = v;
					if (saveFolderInput) saveFolderInput.setValue(v);
					await this.plugin.saveData(this.plugin.settings);
				});
			});
		}
		attachTooltip(folderSetting.settingEl, 'setting_save_folder');

		attachTooltip(
			new Setting(saveGroup)
				.setName(t('setSaveNameLabel'))
				.setDesc(t('setSaveNameDesc'))
				.addText(x => x.setPlaceholder(t('setSaveNamePh'))
					.setValue(this.plugin.settings.defaultSaveName || '')
					.onChange(async v => { this.plugin.settings.defaultSaveName = v.trim(); await this.plugin.saveData(this.plugin.settings); })
				).settingEl,
			'setting_save_name'
		);

		const hotkeysBody = this.createCollapsibleSection(containerEl, 'hotkeys', 'h2', t('setHeadHotkeys'));
		hotkeysBody.createEl('p', { text: t('setHotkeysDesc') });

		const openObsHkSetting = new Setting(hotkeysBody).addButton(b => b.setCta().setButtonText(t('setHotkeyOpenObsidian')).onClick(() => {
			if (this.app.setting && typeof this.app.setting.openTabById === 'function') {
				this.app.setting.openTabById('hotkeys');
			}
		}));
		openObsHkSetting.settingEl.addClass('ai-hotkey-top-btn-row');

		const hotkeysGroup = this.createSubGroup(hotkeysBody);
		const pluginId = (this.plugin.manifest && this.plugin.manifest.id) || 'ai-assistant-chat-bot';
		const hotkeyCommands = [
			{ id: 'open-ai-assistant-floating-chat', label: t('menuFloatingChat') },
			{ id: 'open-ai-assistant-left-pane-chat', label: t('menuChatLeft') },
			{ id: 'ai-translate-to-persian', label: t('act_translatePersian') },
			{ id: 'ai-translate-to-arabic', label: t('act_translateArabic') },
			{ id: 'ai-translate-to-english', label: t('act_translateEnglish') },
			{ id: 'ai-summarize-note', label: t('act_summarize') },
			{ id: 'ai-explain-text', label: t('act_explain') },
			{ id: 'ai-extract-keypoints', label: t('act_keypoints') },
			{ id: 'ai-find-sources', label: t('act_sources') },
			{ id: 'ai-template-transform', label: t('act_templateTransform') },
			{ id: 'ai-organize-text', label: t('act_organize') },
			{ id: 'ai-rewrite-text', label: t('act_rewrite') },
			{ id: 'ai-formal-tone', label: t('act_formal') },
			{ id: 'ai-add-diacritics', label: t('act_tashkeel') },
			{ id: 'generate-titles-and-hashtags-modal', label: t('act_titles') },
			{ id: 'ai-paginate-note', label: t('act_paginateNote') },
			{ id: 'ai-export-note', label: t('act_exportNote') },
			{ id: 'ai-print-note', label: t('act_printNote') },
			{ id: 'insert-shamsi-miladi-date', label: t('act_date') },
			{ id: 'ai-run-inline-prompts', label: t('act_inlinePrompts') },
			{ id: 'ai-search-current-note', label: t('act_searchNote') },
			{ id: 'ai-search-entire-vault', label: t('act_searchVault') },
			{ id: 'open-ai-daily-usage', label: t('usageModalTitle') }
		];

		const hm = this.app.hotkeyManager;
		hotkeyCommands.forEach(cmd => {
			const fullId = pluginId + ':' + cmd.id;
			const curKeys = (hm && typeof hm.getHotkeys === 'function') ? (hm.getHotkeys(fullId) || []) : [];
			const fmtKey = curKeys.length
				? curKeys.map(k => ((k.modifiers || []).concat([k.key || '']).join('+'))).join(' , ')
				: t('setHotkeyNotSet');
			const s = new Setting(hotkeysGroup).setName(cmd.label).setDesc(fmtKey);
			s.addButton(b => b.setButtonText(t('setHotkeySetBtn')).onClick(() => {
				new HotkeyCaptureModal(this.app, this.plugin, fullId, cmd.label, () => this.display()).open();
			}));
			if (curKeys.length) {
				s.addButton(b => {
					b.buttonEl.addClass('ai-btn-danger');
					b.setButtonText(t('setHotkeyClearBtn')).onClick(async () => {
						if (hm && typeof hm.setHotkeys === 'function') {
							hm.setHotkeys(fullId, []);
							if (typeof hm.save === 'function') await hm.save();
							new Notice(t('setHotkeyCleared'));
							this.display();
						}
					});
				});
			}
		});

		const paneVisBody = this.createCollapsibleSection(containerEl, 'paneVis', 'h2', t('setHeadPaneVis'));
		paneVisBody.createEl('p', { text: t('setPaneVisDesc') });
		if (!this.plugin.settings.leftPaneVisibility || typeof this.plugin.settings.leftPaneVisibility !== 'object') {
			this.plugin.settings.leftPaneVisibility = Object.assign({}, DEFAULT_SETTINGS.leftPaneVisibility);
		}
		const paneVisGroup = this.createSubGroup(paneVisBody, '', { grid: true });
		const leftPaneVisKeys = [
			'zenToggleBtn', 'fontMenuBtn', 'tooltipToggleBtn', 'helpTourBtn',
			'langSelect', 'themeSelect', 'modelSelect', 'usagePill',
			'activeNoteRibbon', 'scopeBar', 'chatPromptDropdowns',
			'chatZoomBar', 'studyZoomBar', 'studyContextBanner'
		];
		leftPaneVisKeys.forEach(vKey => {
			new Setting(paneVisGroup)
				.setName(t('vis_' + vKey))
				.addToggle(tg => tg.setValue(this.plugin.settings.leftPaneVisibility[vKey] !== false).onChange(async val => {
					this.plugin.settings.leftPaneVisibility[vKey] = val;
					await this.plugin.saveSettings();
				}));
		});
		new Setting(paneVisBody).addButton(b => b.setButtonText(t('setPaneVisResetBtn')).onClick(async () => {
			this.plugin.settings.leftPaneVisibility = Object.assign({}, DEFAULT_SETTINGS.leftPaneVisibility);
			await this.plugin.saveSettings();
			this.display();
		}));

		const contextBody = this.createCollapsibleSection(containerEl, 'contextMenu', 'h2', t('setHeadContext'), 'setting_context_menu_section');
		contextBody.createEl('p', { text: t('setContextDesc') });
		const contextGroup = this.createSubGroup(contextBody, '', { grid: true });
		CONTEXT_ACTION_KEYS.forEach(key => {
			const lbl = t('act_' + key), info = getTooltipEntry(lang, 'tool_' + key);
			attachTooltip(new Setting(contextGroup).setName(lbl).addToggle(tg => tg.setValue(this.plugin.settings.contextActions[key] !== false).onChange(async v => { this.plugin.settings.contextActions[key] = v; await this.plugin.saveSettings(); })).settingEl, null, { title: lbl, desc: info ? info.desc : '' });
		});

		const resetBody = this.createSubGroup(this.createStaticSection(containerEl, L('بازنشانی', 'إعادة الضبط', 'Reset'), '↺', 'is-danger'));
		attachTooltip(new Setting(resetBody).setName(t('setResetName')).setDesc(t('setResetDesc')).addButton(btn => {
			btn.buttonEl.addClass('ai-btn-danger');
			btn.setButtonText(t('setResetBtn')).onClick(async () => {
				const curDefaults = getDefaultPrompts(this.plugin.getLang()), meta = getDefaultMeta(this.plugin.getLang());
				PROMPT_SETTING_KEYS.forEach(k => { this.plugin.settings[k] = curDefaults[k]; });
				this.plugin.settings.summaryHeading = meta.summaryHeading; this.plugin.settings.dateFormatTemplate = meta.dateFormatTemplate;
				this.plugin.settings.paginationNumberFormat = meta.paginationNumberFormat;
				await this.plugin.saveSettings(); this.display(); new Notice(t('noticeResetDone'));
			});
		}).settingEl, 'setting_reset_prompts');

		const footer = containerEl.createDiv({ cls: 'ai-settings-footer' });
		footer.createEl('strong', { text: PLUGIN_BRAND_NAME + ' v' + PLUGIN_VERSION });
		footer.createSpan({ text: ' · ' + PLUGIN_AUTHOR + ' (' });
		footer.createEl('a', { text: PLUGIN_EMAIL, href: 'mailto:' + PLUGIN_EMAIL });
		footer.createSpan({ text: ')' });

		const normSearch = (s) => String(s || '').toLowerCase().replace(/[\u200c\u064b-\u065f\u0670]/g, '').trim();
		const allTopCollapsibles = Array.from(containerEl.querySelectorAll(':scope > .ai-settings-collapsible'));
		const allSubCollapsibles = Array.from(containerEl.querySelectorAll('.ai-settings-collapsible.is-sub'));
		const applySearchFilter = () => {
			const q = normSearch(searchInput.value);
			searchClearBtn.style.display = q ? 'inline-flex' : 'none';
			const allStaticSections = Array.from(containerEl.querySelectorAll(':scope > .ai-set-section'));

			if (!q) {
				searchEmptyEl.style.display = 'none';
				containerEl.querySelectorAll('.setting-item, .ai-set-group, .ai-settings-choice-card, .ai-set-section, .ai-settings-collapsible').forEach(el => {
					el.style.display = '';
				});
				allTopCollapsibles.concat(allSubCollapsibles).forEach(sec => {
					const sid = sec.getAttribute('data-section-id');
					const body = sec.querySelector(':scope > .ai-settings-collapse-body');
					const icon = sec.querySelector(':scope > .ai-settings-collapse-heading .ai-settings-collapse-icon');
					const head = sec.querySelector(':scope > .ai-settings-collapse-heading');
					const isOpen = sid ? this.expandedSections.has(sid) : sec.classList.contains('is-open');
					sec.classList.toggle('is-open', isOpen);
					if (body) body.style.display = isOpen ? 'block' : 'none';
					if (icon) icon.setText(isOpen ? '−' : '+');
					if (head) head.setAttribute('aria-expanded', String(isOpen));
				});
				return;
			}

			let anyVisible = false;
			const filterSection = (sec) => {
				const head = sec.querySelector(':scope > .ai-settings-collapse-heading, :scope > .ai-set-section-head');
				const headText = normSearch(head ? head.textContent : '');
				const headMatches = headText.includes(q);
				const body = sec.querySelector(':scope > .ai-settings-collapse-body, :scope > .ai-set-section-body');
				if (!body) return headMatches;

				let bodyHasMatch = false;
				const subSecs = Array.from(body.querySelectorAll('.ai-settings-collapsible.is-sub'));
				subSecs.forEach(sub => {
					const subHead = sub.querySelector(':scope > .ai-settings-collapse-heading');
					const subBody = sub.querySelector(':scope > .ai-settings-collapse-body');
					const subIcon = sub.querySelector(':scope > .ai-settings-collapse-heading .ai-settings-collapse-icon');
					const subHeadMatch = headMatches || normSearch(subHead ? subHead.textContent : '').includes(q);
					let subItemMatch = false;
					if (subBody) {
						subBody.querySelectorAll('.setting-item').forEach(item => {
							const m = subHeadMatch || normSearch(item.textContent).includes(q);
							item.style.display = m ? '' : 'none';
							if (m) subItemMatch = true;
						});
						if (!subBody.querySelector('.setting-item')) {
							subItemMatch = subHeadMatch || normSearch(subBody.textContent).includes(q);
						}
					}
					const showSub = subHeadMatch || subItemMatch;
					sub.style.display = showSub ? '' : 'none';
					const cardParent = sub.closest('.ai-settings-choice-card');
					if (cardParent) cardParent.style.display = showSub ? '' : 'none';
					if (showSub) {
						bodyHasMatch = true;
						sub.classList.add('is-open');
						if (subBody) subBody.style.display = 'block';
						if (subIcon) subIcon.setText('−');
						if (subHead) subHead.setAttribute('aria-expanded', 'true');
					}
				});

				Array.from(body.querySelectorAll('.setting-item')).forEach(item => {
					if (item.closest('.ai-settings-collapsible.is-sub')) return;
					const m = headMatches || normSearch(item.textContent).includes(q);
					item.style.display = m ? '' : 'none';
					if (m) bodyHasMatch = true;
				});

				Array.from(body.querySelectorAll('.ai-set-group')).forEach(grp => {
					if (grp.closest('.ai-settings-collapsible.is-sub')) return;
					const grpHead = grp.querySelector(':scope > .ai-set-group-head');
					const grpHeadMatch = headMatches || normSearch(grpHead ? grpHead.textContent : '').includes(q);
					if (grpHeadMatch) {
						grp.querySelectorAll('.setting-item').forEach(item => { item.style.display = ''; });
						grp.style.display = '';
						bodyHasMatch = true;
					} else {
						const anyItem = Array.from(grp.querySelectorAll('.setting-item')).some(item => item.style.display !== 'none');
						grp.style.display = anyItem ? '' : 'none';
						if (anyItem) bodyHasMatch = true;
					}
				});

				const show = headMatches || bodyHasMatch;
				sec.style.display = show ? '' : 'none';
				if (show && sec.classList.contains('ai-settings-collapsible')) {
					sec.classList.add('is-open');
					body.style.display = 'block';
					const icon = sec.querySelector(':scope > .ai-settings-collapse-heading .ai-settings-collapse-icon');
					if (icon) icon.setText('−');
					if (head) head.setAttribute('aria-expanded', 'true');
				}
				if (show) anyVisible = true;
			};

			allTopCollapsibles.forEach(filterSection);
			allStaticSections.forEach(filterSection);
			searchEmptyEl.style.display = anyVisible ? 'none' : 'block';
		};
		searchInput.addEventListener('input', applySearchFilter);
		searchClearBtn.addEventListener('click', () => {
			searchInput.value = '';
			applySearchFilter();
			searchInput.focus();
		});
	}
}