# حزمة تقارير التدقيق والحلول والبحث التقني (R1 – R5)

> **حالة النطاق (R6 — Zero Code Modifications):** تم إعداد هذه الحزمة كـ **وثائق تدقيق وبحث وحلول معمارية/منطقية فقط**، دون إجراء أي تعديلات على الكود البرمجي أو ملفات الإعدادات أو قاعدة البيانات في هذه المرحلة.

---

## فهرس التقارير

| التقرير | النطاق المغطى | أبرز المخرجات |
|---|---|---|
| **[01_supabase_database_audit.md](./01_supabase_database_audit.md)** | **R1 — تدقيق قاعدة بيانات Supabase الكامل (26 جدولاً)** | مطابقة جميع الجداول الـ 26 وأعمدتها وسياسات RLS وعدد الصفوف مع مسارات القراءة/الكتابة (`file:line`)، وتشخيص الجداول الـ 18 الفارغة، والـ 3 جداول شبحية، والـ 3 دوال RPC مهملة، وتشظي ملفات JSON على Cloud Run. |
| **[02_books_lessons_exercises_solutions.md](./02_books_lessons_exercises_solutions.md)** | **R2 + R3 — مشاكل الكتب والدروس والتمارين وفيديو `explainroo/`** | تشخيص وحلول منطقية لـ (1) تكرار الصفحات، (2) فشل حدود الدروس وترحيل ص `56`، (3) فشل استخراج التمارين وحفظها في `chapter_exercises`، (4) تكرار الشرح (تداخل نصي 83% + نقص ذاكرة الاستبعاد)، بالإضافة لخطة الرسومات التوضيحية و3-خطوات لتفعيل النص السفلي المتزامن في `explainroo/`. |
| **[03_stickman_and_gemini_models_research.md](./03_stickman_and_gemini_models_research.md)** | **R4 + R5 — فيديوهات Stick Man وموديلات جوجل (Hydrogen / Carbon)** | مقارنة تقنية وتكلفة رقمية لـ 5 سيناريوهات بين `explainroo/` وClaude Code/Remotion وVeo/Kling، وتقييم رسمي لعائلة Gemini 4 (`Carbon`, `Hydrogen`, `Neon`, `Argon`, `Live`) وGemini 3.x مقابل الموديلات المستخدمة حالياً في `server.ts`. |

---

## ملخص أبرز النتائج الحاسمة

1. **قاعدة بيانات Supabase (R1):**
   - **8 جداول مأهولة فقط** (`books` [15]، `chapter_exercises` [43]، `chapter_pages` [31]، `vouchers` [34]، `wallet_transactions` [13]، `profiles` [9]، `platform_settings` [1 من بذرة SQL]، `withdrawals` [1]) مقابل **18 جدولاً بـ `0` صفوف**.
   - السبب الجذري يشمل: **10 جداول مهجورة** بلا أي استدعاء `.from()`، **جدولين** (`student_telemetry`, `teacher_tickets`) يكتبان في JSON محلي فقط، **3 جداول** (`reels`, `user_purchases`, `ai_pedagogical_memory`) تفشل فيها الكتابات بـ `PGRST204`/`22P02` مع ابتلاع صامت للأخطاء، و**3 جداول** (`payments`, `purchases`, `quiz_attempts`) محجوبة بـ Route Shadowing (`server.ts:10718` يحجب `12498`) ورابط خاطئ (`/api/wallet/purchase` في `PurchaseModal.tsx:125`)، فضلاً عن **3 جداول شبحية** (`interactive_augmented_ebooks`, `voucher_codes`, `support_tickets`) وغياب `SUPABASE_SERVICE_ROLE_KEY` محلياً.

2. **استكمال الكتب وحدود الدروس والتمارين والتكرار (R2):**
   - **إعادة التوليد:** الخادم يرجع `newChapters` غير المفلترة (`server.ts:7313`) والواجهة تدمجها يدوياً (`BookDetailsRoute.tsx:780`)، مع غياب قفل تزامني وفرادة `(book_id, physical_page_number)`.
   - **ترحيل ص `56` (`أسئلة تقييم الدرس الثاني`):** تقييد طول الدرس بـ `[3, 8]` صفحات (`server.ts:7131-7135`)، وبتر الفهرس الأولي عند 35 صفحة أو `[2..7]`، وإهمال `ending_text_anchor`، وعدم تطبيق تثبيت بصري للحد التالي أثناء الاستكمال.
   - **فشل `chapter_exercises`:** دالة `resolvePageBase64` (`server.ts:3577-3608`) ترجع `null` لجميع روابط `https://` في Supabase Storage، و`chapter_pages` يفتقد عمود `page_type`، واحتياط `allPages.slice(1)` يمرر صفحات الشرح كتمارين.
   - **تكرار الشرح:** ناجم عن **عاملين معاً**: تداخل نصي **83%** في `Auto-Discovery` (`server.ts:6928-6945`) + غياب `coveredTopicsOutline` والاستدعاء المتوازي المعزول في جميع برومبتات الشرح.

3. **محرك فيديو `explainroo/` (R3):**
   - المحرك يمتلك أصلاً `s.image`, `s.path`, `s.draw`, `s.bars`, `s.lineChart`, `s.pie`, و`captions.js`؛ لكن `server.ts` يحصر البرومبت في البطاقات النصية ويطفئ `captions: false` (`2505`) ويولّد توقيت كلمات متساوٍ وهمياً (`3056-3062`)، بينما يحتاج `captions.js:119-128` لتصحيح اتجاه RTL فقط ليعمل النص السفلي المتزامن بنجاح (جدوى عالية وتكلفة تنفيذ منخفضة ~1–2 يوم).

4. **مقارنة Stick Man البرمجي (R4):**
   - استبدال `explainroo/` بتوليد كود عبر Claude Code + Remotion لكل درس يرفع التكلفة **5× إلى 22×** (`$0.68–$2.50+` مقابل `~$0.11` حالياً لفيديو 3 دقائق)، بينما بناء **Parametric Stickman Rig + مكتبة رسوم إجرائية داخل `explainroo/`** (`السيناريو B1`) يحقق ~80% من الجاذبية البصرية بتكلفة `~$0.114–$0.130` فقط (**+10–15%**) وبثبات تام للعربية RTL.

5. **موديلات جوجل الجديدة وتحديث Gemini API (R5):**
   - عائلة **Gemini 4** (`gemini-4-carbon`, `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-live`) متاحة رسمياً (`GA`) في 2 ديسمبر 2026، بينما توقفت `1.5-*`, `2.0-flash`, `3.1-flash-lite-preview` (404) وتقاعدت `2.5-flash` و `2.5-pro`.
   - الترقية العمياء إلى `Carbon` أو `Hydrogen` بدون `thinkingConfig` ترفع التكلفة **3× إلى 13×**؛ المسار الأمثل هو **التوجيه الطبقي**: `gemini-3.8-flash` / `gemini-4-hydrogen` (`thinkingLevel: "LOW"`) لمهام الفهرس والحدود والتمارين وسكربت الفيديو، وإبقاء `gemini-3.5-flash-lite` / `3.1-flash-lite` للمحادثة والنسخ الكثيف، وإصلاح مسارات `gemini-1.5-flash` الميتة.

---

## مصفوفة الأولويات المقترحة للتنفيذ المستقبلي

| الأولوية | المسار | الإجراء المقترح | الأثر الأساسي |
|---|---|---|---|
| **P0** | Supabase | تفعيل فحص `{ error }`، وإصلاح مسارات الشراء والكوبون (`10718`/`PurchaseModal`/`user_purchases`)، وإصلاح تعارض الأعمدة (`platform_settings`, `withdrawals`, `reels`, `quiz_attempts`, `pedagogicalMemory`)، وإزالة الجداول الشبحية الثلاثة | وقف فقدان البيانات وإظهار الأرصدة والمبيعات الحقيقية |
| **P0** | الكتب والتمارين (R2) | إصلاح `resolvePageBase64` لروابط `https://`، إرجاع `nonDuplicateNewChapters`، إلغاء حصر `lessonSpan` `[3,8]`، ربط `Boundary-Aware Optical Anchoring` أثناء الاستكمال، وإزالة تداخل `83%` وإضافة `coveredTopicsOutline` | إنهاء تكرار الصفحات والشرح، تثبيت ص `56` داخل درسها، وحفظ التمارين |
| **P1** | `explainroo/` (R3 + R4) | إضافة `doodles.json` + `StickmanRig` + Split-Frame، تفعيل `captions: true` مع إصلاح RTL في `captions.js` وتوقيت Whisper/chunk-`ffprobe` | فيديوهات تفاعلية غنية بالرسومات وترجمة سفلية متزامنة بتكلفة `~$0.12`/فيديو |
| **P1** | Gemini API (R5) | إزالة `3.1-flash-lite-preview` و`1.5-flash` و`2.5-flash`، اعتماد توجيه طبقي (`3.8-flash`/`3-flash-preview` للهيكلة والرؤية + `3.5-flash-lite` للكميّات) مع `thinkingLevel` صريح | تحسين جودة الفهارس والتمارين دون انفجار في فاتورة التوكنات |
| **P2** | البنية السحابية | ترحيل ملفات JSON الـ 14 (`student_telemetry`, `teacher_tickets`, إلخ) إلى Supabase وحقن `SUPABASE_SERVICE_ROLE_KEY` وتضييق سياسات RLS | جاهزية كاملة لبيئة Cloud Run عديمة الحالة وأمان بيانات الإنتاج |
