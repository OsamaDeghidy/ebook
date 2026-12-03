# التقرير 01: التدقيق الشامل لقاعدة بيانات Supabase الحقيقية وربطها بالكود البرمجي (26 جدولاً)

> **نطاق التقرير (R1 & R6):** تدقيق قرائي صارم (Read-Only Audit) يطابق البنية الحية لقاعدة بيانات Supabase (26 جدولاً، الأعمدة الفعلية، القيود، سياسات RLS، وإحصائيات الصفوف الحالية) مع الكود البرمجي الفعلي في المستودع (`server.ts`, `server/services/`, `src/`, `supabase/`) **دون إجراء أي تعديلات على الكود البرمجي أو قاعدة البيانات**.

---

## 1. الملخص التنفيذي (Executive Summary)

يكشف الفحص المتقاطع بين مخطط Supabase الحي (`RAW_SUPABASE_SCHEMA.md`) وملفات التطبيق عن فجوة هيكلية حرجة بين التصميم الموجود في قاعدة البيانات وما ينفذه الكود فعلياً:

1. **8 جداول مأهولة بالبيانات مقابل 18 جدولاً فارغاً (`0` صفوف):**
   - **الجداول الـ 8 التي تحتوي على صفوف:** `books` (**15**)، `chapter_exercises` (**43**)، `chapter_pages` (**31**)، `vouchers` (**34**)، `wallet_transactions` (**13**)، `profiles` (**9**)، `platform_settings` (**1** من بذرة SQL فقط)، `withdrawals` (**1**).
   - **الجداول الـ 18 ذات الـ `0` صفوف:** تنقسم إلى 4 أسباب جذرية:
     - **10 جداول مهجورة كلياً (Unlinked / Dead Schemas):** لا يوجد أي استدعاء `.from("<table_name>")` لها في كامل الكود (`chapter_paragraphs`, `edu_reels`, `reel_interactions`, `device_sessions`, `ai_essay_submissions`, `ai_tutor_queries`, `study_sessions`, `student_preferences`, `instructor_payout_requests`, `student_exercise_submissions`).
     - **جدولان معزولان في ملفات JSON محلية (Local-JSON-Only):** `student_telemetry` و `teacher_tickets` — يقرأ ويكتب الكود في `data/student_telemetry.json` و `data/teacher_tickets.json` دون لمس Supabase إطلاقاً.
     - **3 جداول تفشل كل عمليات الكتابة إليها بسبب تعارض الأعمدة أو الأنواع (`PGRST204` / `22P02`):** `reels`, `user_purchases`, `ai_pedagogical_memory`.
     - **3 جداول محجوبة بسبب مسارات معطوبة أو تضارب Route Shadowing أو قيود Auth:** `payments`, `purchases`, `quiz_attempts`.

2. **3 جداول شبحية (Ghost Tables) يستعلم عنها الكود وهي غير موجودة في قاعدة البيانات:**
   - `interactive_augmented_ebooks` (`server.ts:8202`)
   - `voucher_codes` (`server.ts:13134`)
   - `support_tickets` (`server.ts:13760, 13798, 13861, 13907`)

3. **الابتلاع الصامت للأخطاء في `@supabase/supabase-js` v2 (Silent `{ error }` Swallowing):**
   في مكتبة `@supabase/supabase-js` v2، أخطاء PostgREST مثل `PGRST204` (عمود غير موجود)، `22P02` (صيغة UUID غير صالحة)، `23502` (خرق `NOT NULL`)، و`42501` (رفض RLS) **تُرجع كائن `{ data: null, error }` ولا تُطلق استثناءً (Throw)**؛ ومع ذلك تلتف عشرات عمليات الكتابة في `server.ts` و `src/` داخل `try { await supabase.from(...).insert/upsert/update(...); } catch (e) {}` دون فحص `{ error }` (مثل `server.ts:1369, 1375, 1492, 1533, 3545, 5530, 5561, 8893, 9025, 9697, 10554, 11434, 11727, 12003, 12014, 12757, 13760` و `src/App.tsx:101, 256, 359, 370, 377` و `src/components/QuizSection.tsx:336` و `server/services/pedagogicalMemory.ts:137`)، مما يُخفي فشل الحفظ تماماً ويدفع التطبيق للاعتماد الصامت على ملفات JSON المحلية أو `localStorage`.

4. **غياب `SUPABASE_SERVICE_ROLE_KEY` في البيئة المحلية (`.env`):**
   ملف `.env` المحلي يحتوي على `VITE_SUPABASE_URL` و `VITE_SUPABASE_PUBLISHABLE_KEY` فقط، **ويفتقر إلى `SUPABASE_SERVICE_ROLE_KEY`**. بالتالي يعمل الخادم الخلفي محلياً بصلاحيات مفتاح `anon`/`publishable` الخاضع لـ RLS، بينما خدمة `pedagogicalMemory.ts` لا تتهيأ أصلاً محلياً (`supabase = null`) لأنها لا تقرأ `VITE_SUPABASE_PUBLISHABLE_KEY`.

---

## 2. تهيئة عملاء Supabase ووضعية سياسات الأمان (RLS Posture)

### 2.1 عملاء Supabase في الكود البرمجي

| العميل | الموقع (`file:line`) | أولوية اختيار المفتاح | الدور الفعلي المرصود محلياً | الأثر على RLS |
|---|---|---|---|---|
| **Frontend Browser** | `src/lib/supabase.ts:24-27` | `VITE_SUPABASE_PUBLISHABLE_KEY \|\| VITE_SUPABASE_ANON_KEY` (مع قيمة احتياطية مشفرة `sb_publishable_...` في `:19`) | `anon` (أو `authenticated` عند تسجيل الدخول عبر `supabase.auth`) | يفرض RLS؛ قيمة `auth.uid()` تكون `null` إذا لم يكن الطالب مسجلاً عبر Supabase Auth |
| **Backend Express** | `server.ts:72-85` | `SUPABASE_SERVICE_ROLE_KEY \|\| SERVICE_ROLE_KEY \|\| SUPABASE_KEY \|\| VITE_SUPABASE_PUBLISHABLE_KEY \|\| VITE_SUPABASE_ANON_KEY` (`:76-81`) | **مفتاح Publishable/Anon محلياً** (بسبب غياب `SUPABASE_SERVICE_ROLE_KEY` من `.env`) | عند غياب `SERVICE_ROLE_KEY` يخضع الخادم الخلفي بالكامل لسياسات RLS! |
| **Pedagogical Memory** | `server/services/pedagogicalMemory.ts:8-13` | `SUPABASE_ANON_KEY \|\| VITE_SUPABASE_ANON_KEY \|\| SUPABASE_SERVICE_ROLE_KEY` (`:9`) | **`null` محلياً** (لا يتحقق من `VITE_SUPABASE_PUBLISHABLE_KEY`، كما يسبق `ANON_KEY` مفتاح `SERVICE_ROLE_KEY`) | يتعطل الربط كلياً محلياً ويسقط إلى `data/pedagogical-memory.json` |

> **ملاحظة بيئة الإنتاج (Cloud Run):** ملف `cloudbuild.yaml` لا يُصرّح عن حقن `SUPABASE_SERVICE_ROLE_KEY` في متغيرات البيئة؛ وسواء حُقن في Cloud Run أم لا، فإن أخطاء تعارض الأعمدة (`PGRST204`) وأخطاء تحويل UUID (`22P02`) وتضارب المسارات (`10718`) والجداول غير المربوطة **تفشل بنفس الطريقة حتى مع `service_role`**.

### 2.2 ملخص وضعية سياسات RLS (`RAW_SUPABASE_SCHEMA.md:544-742`)

1. **الجداول ذات السياسات المفتوحة بالكامل (`PERMISSIVE` مع `USING (true)` / `WITH CHECK (true)`):**
   لأن سياسات PostgreSQL من نوع `PERMISSIVE` تُجمع منطقياً بعامل `OR`، فإن وجود سياسة `FOR ALL` أو `SELECT/INSERT/UPDATE` بشرط `true` يسمح بالوصول حتى لمفتاح `anon`، ويشمل ذلك: `profiles`, `books`, `purchases`, `quiz_attempts`, `vouchers`, `study_sessions`, `reels`, `reel_interactions`, `student_preferences`, `wallet_transactions`, `platform_settings`, `payments`, `user_purchases`, `withdrawals`, `chapter_pages`, `chapter_exercises`, `edu_reels`, `chapter_paragraphs`. *(ملاحظة أمنية: هذا يجعل الجداول المالية والحساسة مفتوحة نظرياً أمام استعلامات `anon` المباشرة ما لم تُضبط السياسات بعد تفعيل `service_role` في الخادم).*
2. **الجداول ذات السياسات الصارمة أو الجزئية (تُحجب تحت مفتاح `anon` بدون `service_role` أو جلسة `auth.uid()`):**
   - `device_sessions` (`:597`): `ALL` يشترط `(auth.uid() = user_id)`.
   - `ai_tutor_queries` (`:610`): `ALL` يشترط `(auth.uid() = user_id)`.
   - `ai_pedagogical_memory` (`:708-714`): `SELECT` (`true`) و `INSERT` (`true`) فقط — **لا توجد سياسة `UPDATE` أو `DELETE`**.
   - `teacher_tickets` (`:693-700`): `INSERT`, `SELECT`, `UPDATE` (`true`) — **لا توجد سياسة `DELETE`**.
   - `instructor_payout_requests` (`:701-707`): `INSERT`, `SELECT` (`true`) فقط — **لا توجد سياسة `UPDATE` أو `DELETE`** (اعتماد/رفض الأدمن عبر `UPDATE` محجوب بدون `service_role`).
   - `student_telemetry` (`:686-692`): `INSERT`, `SELECT` (`true`) فقط — **لا توجد سياسة `UPDATE` أو `DELETE`** (تحديث التقدم عبر `upsert`/`update` محجوب بدون `service_role`).
   - `student_exercise_submissions` (`:729-735`): `SELECT`, `INSERT` (`true`) فقط — **لا توجد سياسة `UPDATE` أو `DELETE`**.

---

## 3. مصفوفة التدقيق الشاملة للجداول الـ 26 الحية (Master Audit Matrix)

| # | الجدول | الصفوف الحية | حالة الربط | ملفات SQL المعرِّفة | مواضع القراءة (`file:line`) | مواضع الكتابة (`file:line`) | ملخص تعارضات السكيما والسبب الجذري |
|---|---|---|---|---|---|---|---|
| 1 | `books` | **15** | مربوط فعلياً (R+W) + انحراف جزئي | `schema.sql:35`, `ALL_SUPABASE_DATABASE_MASTER.sql:136`, `20261104_*:8`, `20261124_*:8`, `supabasemastroedits.sql:40`, `withdrawals_*:30` | `server.ts:1048,1332,6585,7688,7942,9075,10077,11150,11462,12031,12108`; `src/App.tsx:276`; `BookDetailsRoute.tsx:410` | `server.ts:934,950,1375,1391,1492,1533,1702,5561,7445,7637,7641,7728,7783,8502,9150,9187,9421,9926,9946,9971,9995,10963,13330`; `App.tsx:359,377,409,416,480,487,683`; `BookDetailsRoute.tsx:651,688,753,788,886,900,929,942,1746,2108,2136` | العمود الحي `id` نوعه `uuid` (عكس `TEXT` في المهاجرات). `server.ts:13330` يكتب عموداً غير موجود `is_blocked_by_admin`. `server.ts:8064` (`page-offset`) و `server.ts:1400` (`PUT`) يحدثان JSON محلياً فقط. `server.ts:8202` يكتب في جدول شبحي `interactive_augmented_ebooks`. |
| 2 | `chapter_exercises` | **43** | مربوط فعلياً (R+W) | `20261104_*:48`, `20261124_*:34` | `server.ts:8680` | `server.ts:8893,9025` | يمتلئ عند استخراج التمارين بالرؤية/الذكاء. `upsert` في `8893` و`9025` لا يمرر `id` ولا `onConflict` مما يسبب تكرار الصفوف عند `force=true`. مسار `upload-exercise-sheet` (`8382-8520`) يكتب في JSONB داخل `books.chapters` فقط وليس هنا. |
| 3 | `chapter_pages` | **31** | مربوط فعلياً (R+W) + أعمدة وصفية مفقودة | `20261104_*:15`, `20261124_*:18` | `server.ts:7855` | `server.ts:3545` | الجدول الحي يفتقر إلى `page_type` و `heading` و `physical_page_number`. إعادة البناء في `7862-7866` تُسقط `pageType` فتعطل اكتشاف صفحات التمارين (`8815`). مسار `page-offset` (`8059`) يمسح `ch.pages` في الذاكرة دون حذف صفوف `chapter_pages` فتُعاد الصفحات القديمة فوراً. |
| 4 | `vouchers` | **34** | مربوط فعلياً (R+W) + Route Shadowing + انحراف | `20260913_*:101`, `enhanced_*:25`, `wallet_*:13`, `schema.sql:208`, `ALL_SUPABASE_*:81`, `supabasemastroedits.sql:36` | `server.ts:10695,10743,12533(معطل)`; `AdminInstructorHub.tsx:296,301` | `server.ts:9697,10791,12594(معطل)` | `server.ts:13134` يستعلم عن جدول شبحي `voucher_codes`. `server.ts:9722` (`/api/vouchers/cancel`) لا يحدّث Supabase. المسار `server.ts:10718` يحجب المسار الكامل `server.ts:12498` فيعلّم `is_used=true` دون منح الكتاب أو شحن المحفظة. `book_id` من نوع `uuid`. `InstructorDashboard.tsx:81` يولد `SMP-*` في المتصفح فقط. |
| 5 | `wallet_transactions` | **13** | مربوط فعلياً (R+W) + إدراج مكسور | `schema.sql:162`, `ALL_SUPABASE_*:53` | `server.ts:9792,13127` | `server.ts:5530(مكسور),9646,9766,9818,9863,12074,12126,12432,12745,12899,12993,13044` | `server.ts:5530` (رسوم توليد كتاب AI) يرسل `type` و `status` غير الموجودين ويهمل `transaction_type` و `balance_after` (`NOT NULL`) فيفشل بصمت. `GET /api/instructor/wallet` (`10587`) يقرأ JSON محلي + رقم وهمي احتياطي `4800` بدلاً من هذا الجدول. |
| 6 | `profiles` | **9** | مربوط فعلياً (R+W) | `schema.sql:12`, `ALL_SUPABASE_*:16`, `enhanced_*:12`, `wallet_*:7` | `server.ts:9621,9763,9791,9814,9847,11103,11823,12055,12061,12101,12428,12605,12702,12986,13027,13030,13106,13460`; `App.tsx:215,232`; `AuthModal.tsx:95`; `AdminInstructorHub.tsx:113`; `StudentStreakBadge.tsx:32` | `server.ts:5529,9642,9765,9817,9860,11105,11825,12072,12123,12431,12608,12715,12990,13042,13266,13290`; `App.tsx:256`; `AuthModal.tsx:62,107`; تريغر SQL `handle_new_user` | يعمل بصورة صحيحة في الأساس. أعمدة غير مستخدمة: `current_device_id`, `total_study_minutes`, `last_active_date`. `server.ts:13195` يقرأ عموداً غير موجود `profile.updated_at`. |
| 7 | `platform_settings` | **1** | قراءة جزئية + كتابة مكسورة (`PGRST204`) | `20260913_*:6`, `schema.sql:237`, `ALL_SUPABASE_*:292` | `server.ts:9603,11904,12039,12690` | `server.ts:13562` (مكسور) | الصف الوحيد قادم من بذرة SQL فقط (`INSERT ... ON CONFLICT`). `GET /api/platform/settings` (`13497`) يقرأ `platform_settings.json` فقط. `POST /api/platform/settings` (`13528-13563`) يرسل `commission_rate`, `min_withdrawal`, `generation_cost` بينما الأعمدة الحية هي `platform_commission_rate`, `min_withdrawal_amount`, `book_generation_cost` -> يفشل! والقراءات في `9604,12041,12691,11908` تقرأ الأسماء الخاطئة أيضاً. |
| 8 | `withdrawals` | **1** | R+W عند الطلب/العرض؛ تحديث مكسور | `withdrawals_*:7`, `schema.sql:179`, `ALL_SUPABASE_*:258` | `server.ts:12790,12868,12872,12876,12949,12953,12957` | `server.ts:9874,12757,12885(مكسور),12972(مكسور)` | الجدول الحي لا يحتوي على `updated_at`. مسارا الاعتماد (`12890`) والرفض (`12976`) يرسلان `updated_at` فيرفض PostgREST التحديث ويبقى الطلب `'pending'` في القاعدة بينما يتحدث `withdrawals.json` فقط. |
| 9 | `chapter_paragraphs` | **0** | غير مربوط / مهجور | `20261104_*:31` | لا يوجد | لا يوجد | صفر استدعاءات `.from('chapter_paragraphs')` في المشروع. `/api/paragraphs/narrate` (`8222`) يبث TTS مباشرة من نص الطلب. |
| 10 | `edu_reels` | **0** | غير مربوط / مهجور (مكرر لـ `reels`) | `supabasemastroedits.sql:20` | لا يوجد | لا يوجد | صفر استدعاءات `.from('edu_reels')`. الكود يستخدم `reels` و `data/reels.json`. |
| 11 | `reels` | **0** | تعارض أعمدة وأنواع (كل الكتابات تفشل) | `edureels_master_schema.sql:12`, `schema.sql:63`, `ALL_SUPABASE_*:186` | `server.ts:11755,11794` | `server.ts:1369,11434,11727,11843,11860,11873`; `App.tsx:370` | **لماذا `0` صفوف:** (1) `id` الحي `uuid` لكن الكود (`11402, 11695`) يرسل `"reel-<ts>-..."`؛ (2) يرسل 6–7 أعمدة غير موجودة (`book_title`, `author_name`, `category`, `subcategory`, `thumbnail_url`, `style`, `language`)؛ (3) الابتلاع الصامت للخطأ يسقط البيانات لـ `data/reels.json`. |
| 12 | `reel_interactions` | **0** | غير مربوط / مهجور | `edureels_master_schema.sql:54` | لا يوجد | لا يوجد | صفر استدعاءات `.from('reel_interactions')`. `/api/reels/:id/interact` (`11806`) يعدّل `data/reels.json` و `profiles.xp_points` فقط. |
| 13 | `payments` | **0** | كتابة فقط في مسارات مكسورة/غير مُدرَكة | `20260913_*:50`, `supabase_sovereign_*:83`, `schema.sql:140`, `ALL_SUPABASE_*:379` | لا يوجد | `server.ts:12014` | **لماذا `0` صفوف:** لا يوجد إدراج `pending` عند بدء الدفع (`10500,12157,12311`)؛ Paymob لا يمرر `book_id`/`user_id` في الـ metadata فـ callback (`12287`) يتخطى التنفيذ؛ استرداد الكوبون يضرب المسار المحجوب `10718`؛ `PurchaseModal.tsx:125` يستدعي `/api/wallet/purchase` غير الموجود؛ `/api/payments/webhook` (`10528`) يكتب في `data/payment_transactions.json` فقط. |
| 14 | `purchases` | **0** | R+W (مسارات سابقة مسدودة) | `enhanced_*:82`, `schema.sql:125`, `ALL_SUPABASE_*:362` | `server.ts:13113`; `AdminInstructorHub.tsx:107` | `server.ts:12003` | **لماذا `0` صفوف:** يُكتب فقط داخل `processBookPurchaseFulfillment` (`12003`) المحجوبة بنفس الأعطال الأربعة أعلاه، كما أن `book_id` من نوع `uuid`. لذا يظهر الإيراد وعدد المشتريات `0` في `AdminInstructorHub.tsx:995,1271`. |
| 15 | `user_purchases` | **0** | تعارض أعمدة (`PGRST204` في كل الكتابات الـ 3) | `20260913_*:86`, `supabase_schema_migration.sql:30`, `schema.sql:112`, `ALL_SUPABASE_*:343` | `App.tsx:119` | `App.tsx:101`; `server.ts:10554,11987` | **لماذا `0` صفوف:** الأعمدة الحية هي فقط `id, user_id, book_id, payment_id, access_type, granted_at`. جميع الكتابات الـ 3 ترسل أعمدة غير موجودة (`amount_paid`, `purchase_date`, `payment_gateway`, `payment_reference`, `created_at`). كل عملية `upsert` تفشل بصمت وتعتمد المنصة على `localStorage`. |
| 16 | `quiz_attempts` | **0** | كتابة مشروطة بجلسة Auth + قراءة أدمن مكسورة | `supabase-migrations-update.sql:27`, `schema.sql:95`, `ALL_SUPABASE_*:223` | `server.ts:13120`(مكسور); `AdminInstructorHub.tsx:110` | `QuizSection.tsx:336` | **لماذا `0` صفوف:** تُحفظ المحاولة فقط إذا كان لدى الطالب جلسة `supabase.auth.getUser()` صالحة و`bookId` بصيغة `uuid` وعند تسليم الاختبار الشامل فقط في `QuizSection.tsx`. قراءة الأدمن (`server.ts:13120`) تفشل لأنها ترتب بعمود غير موجود `created_at` (العمود الحي هو `completed_at`). |
| 17 | `device_sessions` | **0** | غير مربوط / مهجور + RLS صارم | `enhanced_*:59` | لا يوجد | لا يوجد | صفر استدعاءات. `deviceFingerprint.ts` يستخدم `localStorage` فقط. RLS يشترط `auth.uid() = user_id`. |
| 18 | `ai_essay_submissions` | **0** | غير مربوط / مهجور | `enhanced_*:94` | لا يوجد | لا يوجد | صفر استدعاءات. `/api/ebooks/grade-essay` (`11035`) غير مستخدم في الواجهة ولا يحفظ في القاعدة. |
| 19 | `ai_tutor_queries` | **0** | غير مربوط / مهجور + RLS صارم | `enhanced_*:122` | لا يوجد | لا يوجد | صفر استدعاءات. `/api/ebooks/explain` (`10987`) و `/api/ai/stem-tutor` (`10066`) لا يسجلان الاستفسارات في القاعدة. RLS يشترط `auth.uid() = user_id`. |
| 20 | `study_sessions` | **0** | غير مربوط / مهجور | `wallet_*:18`, `ALL_SUPABASE_*:239` | لا يوجد | لا يوجد | صفر استدعاءات. وقت القراءة يُرسل إلى `/api/telemetry/sync` -> `data/student_telemetry.json`. |
| 21 | `student_preferences` | **0** | غير مربوط / مهجور | `edureels_master_schema.sql:79` | لا يوجد | لا يوجد | صفر استدعاءات في كامل المشروع. |
| 22 | `student_telemetry` | **0** | JSON محلي فقط (غير مربوط بـ Supabase) | `supabase_sovereign_*:16` | لا يوجد (يقرأ `data/student_telemetry.json` في `10257`) | لا يوجد (يكتب `data/student_telemetry.json` في `7801,8355,10245`) | صفر استدعاءات `.from('student_telemetry')`. البيانات تذهب إلى `data/student_telemetry.json` (133.8 KB محلياً، ويضيع على Cloud Run). |
| 23 | `teacher_tickets` | **0** | JSON محلي فقط (غير مربوط بـ Supabase) | `supabase_sovereign_*:52` | لا يوجد (يقرأ `data/teacher_tickets.json` في `10441`) | لا يوجد (يكتب `data/teacher_tickets.json` في `10429,10490`) | صفر استدعاءات `.from('teacher_tickets')`. مسارات الدعم الفني للمعلم تستخدم `data/teacher_tickets.json`، بينما الدعم العام (`13760-13907`) يستعلم عن جدول شبحي `support_tickets`. |
| 24 | `instructor_payout_requests` | **0** | غير مربوط / مكرر لـ `withdrawals` | `supabase_sovereign_*:111` | لا يوجد | لا يوجد | صفر استدعاءات `.from('instructor_payout_requests')`. مسار `/api/instructor/payout-request` (`10658`, يُستدعى من `AdminInstructorHub.tsx:212`) يكتب في `data/payout_requests.json` فقط. |
| 25 | `ai_pedagogical_memory` | **0** | تعارض أعمدة + مفتاح مفقود | `supabasemastroedits.sql:6` | `server/services/pedagogicalMemory.ts:170` | `server/services/pedagogicalMemory.ts:137` | **لماذا `0` صفوف:** (1) `pedagogicalMemory.ts:9` يتجاهل `VITE_SUPABASE_PUBLISHABLE_KEY` فتبقى `supabase = null` محلياً؛ (2) `insert` (`137-145`) يرسل `failure_rate`, `context_type`, `active` غير الموجودة ويترك `grade_level` اختيارياً رغم أنه `NOT NULL`؛ (3) `select` (`170,175`) يفلتر بـ `active` و `context_type` غير الموجودين. يسقط إلى `data/pedagogical-memory.json`. |
| 26 | `student_exercise_submissions` | **0** | غير مربوط / مهجور | `20261104_*:67` | لا يوجد | لا يوجد | صفر استدعاءات `.from('student_exercise_submissions')`. `POST /api/exercises/evaluate` (`8267-8379`) يسجل التقييم في `data/student_telemetry.json` فقط (`8355`). |

---

## 4. التحليل التفصيلي لجميع الجداول الـ 26 (الأعمدة، حالة كل عمود، سياسات RLS، ومسارات القراءة/الكتابة)

> **دليل رموز حالة الأعمدة:**
> - `✅ مربوط`: يُقرأ أو يُكتب بنجاح باسم ونوع متوافقين.
> - `⚠️ مهمل / غير مستخدم`: عمود حقيقي في Supabase لا يقرؤه أو لا يكتبه الكود الحالي.
> - `❌ متعارض / مكسور`: يُرسل أو يُقرأ بنوع خاطئ أو اسم غير مطابق، أو يُرسل الكود عموداً وهمياً غير موجود في القاعدة.

---

### 4.1 الجداول الثمانية المأهولة بالبيانات (Populated Tables)

#### 1) جدول `books` — عدد الصفوف: `15` — الحالة: `مربوط فعلياً (R+W) مع انحراف جزئي`

- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:26-83`) وحالة ربطها:**

| العمود | النوع | القيد | حالة الربط في الكود والملاحظات |
|---|---|---|---|
| `id` | `uuid` | `Primary` | ⚠️ **تعارض نوعي في بعض المسارات:** المهاجرات تعرفه `TEXT` بينما الحي `uuid`. الكتب ذات المعرّفات غير الـ UUID (مثل `book-...` أو `stem-book-1`) تفشل كتابتها بصمت، بينما كتب UUID مثل `5f95b2e0-637c-4a6b-9f5a-51c8b30989e5` تُحفظ بنجاح. |
| `title`, `description`, `author_name`, `category`, `tags`, `price`, `is_external`, `external_url`, `is_published`, `thumbnail_url`, `rating`, `reviews_count`, `chapters`, `mind_map`, `question_bank`, `created_at`, `author_id`, `approval_status`, `admin_rejection_reason`, `edit_request_notes`, `approved_by`, `approved_at`, `is_stem_enhanced`, `academic_system`, `education_level`, `preview_video_url`, `academic_year`, `grade_level`, `semester`, `subcategory`, `curriculum_explanation`, `curriculum_mindmap`, `language`, `is_language_learning`, `target_learning_language`, `exams`, `pregeneration_status`, `pregeneration_percent`, `curriculum_stage`, `has_voice_narrator`, `has_interactive_lab`, `extracted_images`, `blueprint`, `source_file_url`, `original_text`, `total_pages`, `has_dual_canvas`, `page_offset`, `last_processed_page`, `is_fully_completed` | كما في الجدول الحي (`text`, `numeric`, `bool`, `jsonb`, `uuid`, `int4`, `varchar`, `timestamptz`, `_text`) | `Primary` على `id`، والبقية `Nullable` عدا `title` | ✅ **مربوطة عبر `syncBookToSupabase` و`PUT/PATCH/UPDATE`** في `server.ts` و`App.tsx` و`BookDetailsRoute.tsx`. ⚠️ لكن عمود `page_offset` لا يُحدَّث عبر `POST /api/ebooks/:id/page-offset` (`server.ts:8064`)؛ و`PUT /api/ebooks/:id` (`server.ts:1400`) يحدّث `ebooks-db.json` فقط. |
| *(عمود غير موجود يرسله الكود)* `is_blocked_by_admin` | — | — | ❌ **عمود مفقود:** `server.ts:13330` يرسله عند حظر/فك حظر كتاب، فيفشل التحديث بـ `PGRST204` وتبقى الحالة في `blocked_books.json` فقط. |

- **سياسات RLS (`RAW_SUPABASE_SCHEMA.md:555-564`):**

| Policy | Command | Roles | Action | USING | WITH CHECK |
|---|---|---|---|---|---|
| `Published books are viewable by everyone` | `SELECT` | `public` | `PERMISSIVE` | `((is_published = true) OR (auth.role() = 'authenticated'::text))` | — |
| `Admins can insert books` | `INSERT` | `public` | `PERMISSIVE` | — | `true` |
| `Admins can update books` | `UPDATE` | `public` | `PERMISSIVE` | `true` | — |
| `Admins can delete books` | `DELETE` | `public` | `PERMISSIVE` | `true` | — |
| `Allow all books` | `ALL` | `public` | `PERMISSIVE` | `true` | — |
| `Allow all manage books` | `ALL` | `public` | `PERMISSIVE` | `true` | `true` |

- **القراءة والكتابة والتفسير:** يُقرأ في `server.ts:1048,1332,6585,7688,7942,9075,10077,11150,11462,12031,12108` و`src/App.tsx:276` و`src/routes/BookDetailsRoute.tsx:410`؛ ويُكتب في `server.ts:934,950,1375,1391,1492,1533,1702,5561,7445,7637,7641,7728,7783,8502,9150,9187,9421,9926,9946,9971,9995,10963,13330` و`App.tsx:359,377,409,416,480,487,683` و`BookDetailsRoute.tsx:651,688,753,788,886,900,929,942,1746,2108,2136`. يحتوي على 15 كتاباً حقيقياً (منها كتاب الاختبار `5f95b2e0-637c-4a6b-9f5a-51c8b30989e5` غير الموجود في لقطة `ebooks-db.json` المحلية)، غير أن مسار نسخ الصوت (`server.ts:8202`) يستهدف الجدول الشبحي `interactive_augmented_ebooks` بدلاً من `books`.

---

#### 2) جدول `chapter_exercises` — عدد الصفوف: `43` — الحالة: `مربوط فعلياً (R+W)`

- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:503-522`):**

| العمود | النوع | القيد | حالة الربط في الكود |
|---|---|---|---|
| `id` | `uuid` | `Primary` | ⚠️ لا يمرره `server.ts:8893, 9025` ولا يضع `onConflict` |
| `book_id` | `text` | `NOT NULL` | ✅ مقروء ومكتوب (`8680, 8893, 9025`) |
| `chapter_id` | `text` | `NOT NULL` | ✅ مقروء ومكتوب |
| `page_source` | `int4` | `Nullable` | ✅ مكتوب عند الاستخراج البصري |
| `question_text` | `text` | `NOT NULL` | ✅ مقروء ومكتوب |
| `question_type` | `text` | `NOT NULL` | ✅ مقروء ومكتوب |
| `options` | `jsonb` | `Nullable` | ✅ مقروء ومكتوب |
| `model_answer` | `text` | `NOT NULL` | ✅ مقروء ومكتوب |
| `rubric_criteria` | `jsonb` | `Nullable` | ✅ مقروء ومكتوب |
| `max_score` | `numeric` | `Nullable` | ✅ مقروء ومكتوب |
| `is_generated` | `bool` | `Nullable` | ✅ مكتوب (`false` للأسئلة المستخرجة، `true` للمولدة) |
| `difficulty` | `text` | `Nullable` | ✅ مقروء ومكتوب |
| `created_at` | `timestamptz` | `Nullable` | ✅ تلقائي |

- **سياسات RLS (`RAW_SUPABASE_SCHEMA.md:736-742`):**

| Policy | Command | Roles | Action | USING | WITH CHECK |
|---|---|---|---|---|---|
| `System manage chapter exercises` | `ALL` | `public` | `PERMISSIVE` | `true` | — |
| `Public read chapter exercises` | `SELECT` | `public` | `PERMISSIVE` | `true` | — |
| `Allow write chapter exercises` | `ALL` | `public` | `PERMISSIVE` | `true` | `true` |

- **التفسير:** يُقرأ في `server.ts:8680` ويُكتب في `server.ts:8893, 9025` أثناء طلب `GET /api/ebooks/:id/chapters/:chapterId/exercises`. لكنه **لا يُعبأ** أثناء إنشاء الكتاب أو استكماله، ومسار رفع ورقة تمارين يدوية `upload-exercise-sheet` (`server.ts:8382-8520`) يكتب في `books.chapters` فقط دون الحفظ هنا، كما أن غياب قيد فريد (`UNIQUE`) وغياب `id`/`onConflict` يسبب تكرار الصفوف عند `force=true`.

---

#### 3) جدول `chapter_pages` — عدد الصفوف: `31` — الحالة: `مربوط فعلياً (R+W) مع نقص أعمدة وصفية`

- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:469-484`):**

| العمود | النوع | القيد | حالة الربط في الكود |
|---|---|---|---|
| `id` | `uuid` | `Primary` | ✅ تلقائي |
| `book_id` | `text` | `NOT NULL` | ✅ مقروء (`7855`) ومكتوب (`3545`) |
| `chapter_id` | `text` | `NOT NULL` | ✅ مقروء ومكتوب |
| `page_number` | `int4` | `NOT NULL` | ✅ مقروء ومكتوب (رقم الصفحة المطبوع/المنطقي فقط) |
| `image_url` | `text` | `NOT NULL` | ✅ مقروء ومكتوب (رابط Supabase Storage `'book-pages'`) |
| `page_label` | `text` | `Nullable` | ✅ مقروء ومكتوب |
| `width` | `int4` | `Nullable` | ⚠️ غير مكتوب من `persistPageImagesToDisk` (`server.ts:3545`) |
| `height` | `int4` | `Nullable` | ⚠️ غير مكتوب من `persistPageImagesToDisk` (`server.ts:3545`) |
| `created_at` | `timestamptz` | `Nullable` | ✅ تلقائي |
| *(أعمدة ناقصة في السكيما الحية)* `page_type`, `heading`, `physical_page_number` | — | — | ❌ **سبب جوهري لمشاكل R2:** لا توجد في الجدول الحي، فتُسقط إعادة البناء في `7862-7866` تصنيف الصفحة (`'exercise'` vs `'study'`) وتسمح بتكرار نفس الصفحة الفيزيائية عبر عدة فصول. |

- **سياسات RLS (`RAW_SUPABASE_SCHEMA.md:678-685`):**

| Policy | Command | Roles | Action | USING | WITH CHECK |
|---|---|---|---|---|---|
| `Public read chapter pages` | `SELECT` | `public` | `PERMISSIVE` | `true` | — |
| `System manage chapter pages` | `ALL` | `public` | `PERMISSIVE` | `true` | — |
| `Allow write chapter pages` | `ALL` | `public` | `PERMISSIVE` | `true` | `true` |

- **التفسير:** تُكتب الصفحات في `server.ts:3545` وتُقرأ في `server.ts:7855`. عند استدعاء `POST /api/ebooks/:id/page-offset` (`server.ts:8059`) يُمسح `ch.pages` من الذاكرة فقط دون حذف صفوف `chapter_pages`، لذا تُعيد `GET .../pages` (`7855`) تحميل الصفحات القديمة غير المعايرة فوراً.

---

#### 4) جدول `vouchers` — عدد الصفوف: `34` — الحالة: `مربوط فعلياً (R+W) + تضارب مسارات وانحراف`

- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:116-149`):**

| العمود | النوع | القيد | حالة الربط في الكود |
|---|---|---|---|
| `id` | `uuid` | `Primary` | ✅ تلقائي |
| `code` | `text` | `Unique` | ✅ مقروء ومكتوب (`9697, 10695, 10743, 10791`) |
| `book_id` | `uuid` | `Nullable` | ⚠️ حيوي: أي كتاب معرفه غير `uuid` يفشل إدراجه في `9697` |
| `created_by` | `text` | `Nullable` | ✅ مكتوب |
| `author_name` | `text` | `Nullable` | ✅ مكتوب / مقروء |
| `discount_percent` | `numeric` | `Nullable` | ✅ مكتوب (`100` غالباً) |
| `is_used` | `bool` | `Nullable` | ✅ مكتوب ومقروء |
| `used_by` | `text` | `Nullable` | ✅ مكتوب |
| `used_by_user_id` | `uuid` | `Nullable` | ✅ مكتوب في `10791` |
| `used_at` | `timestamptz` | `Nullable` | ✅ مكتوب |
| `expires_at` | `timestamptz` | `Nullable` | ✅ مكتوب |
| `created_at` | `timestamptz` | `Nullable` | ✅ تلقائي |
| `voucher_type` | `text` | `Nullable` | ✅ (`book_unlock` / `wallet_credit`) لكنه معطل وظيفياً في المسار المحجوب `10718` |
| `credit_amount` | `numeric` | `Nullable` | ✅ مكتوب؛ لا يُصرف للمحفظة بسبب الحجب في `10718` |
| `price_printed` | `numeric` | `Nullable` | ✅ مكتوب |
| `commission_rate` | `numeric` | `Nullable` | ✅ مكتوب |
| `commission_amount` | `numeric` | `Nullable` | ✅ مكتوب |
| `created_by_user_id` | `uuid` | `Nullable` | ✅ مكتوب |
| `is_cancelled` | `bool` | `Nullable` | ❌ لا يُحدَّث في Supabase عند الإلغاء (`server.ts:9722` يعدل JSON فقط) |
| `cancelled_at` | `timestamptz` | `Nullable` | ❌ غير محدَّث في `9722` |
| `cancellation_deadline` | `timestamptz` | `Nullable` | ✅ مكتوب |
| `max_uses`, `current_uses`, `is_active`, `created_by_name`, `target_role`, `batch_id` | `int4`/`bool`/`text` | `Nullable` | ✅/⚠️ مستخدمة جزئياً في الإنشاء والعرض (`AdminInstructorHub.tsx:296,301`) |

- **سياسات RLS (`RAW_SUPABASE_SCHEMA.md:584-592`):**

| Policy | Command | Roles | Action | USING | WITH CHECK |
|---|---|---|---|---|---|
| `Admins and instructors can manage vouchers` | `ALL` | `public` | `PERMISSIVE` | `true` | `true` |
| `Students can redeem unused vouchers` | `UPDATE` | `public` | `PERMISSIVE` | `(is_used = false)` | — |
| `Public can view active vouchers` | `SELECT` | `public` | `PERMISSIVE` | `(is_active = true)` | — |
| `Allow all vouchers` | `ALL` | `public` | `PERMISSIVE` | `true` | `true` |

- **التفسير:** يُقرأ في `server.ts:10695,10743,12533(ميت)` و`AdminInstructorHub.tsx:296,301`، ويُكتب في `server.ts:9697,10791,12594(ميت)`. توجد 3 أعطال حرجة: (1) مسار `POST /api/vouchers/redeem` الأول (`server.ts:10718`) يحجب المسار الثاني (`12498`) ولا ينفذ `processBookPurchaseFulfillment` ولا يشحن `wallet_balance`؛ (2) `server.ts:13134` يستعلم عن الجدول الشبحي `voucher_codes`؛ (3) `InstructorDashboard.tsx:81` يولد أكواد `SMP-*` في واجهة العميل فقط دون حفظها.

---

#### 5) جدول `wallet_transactions` — عدد الصفوف: `13` — الحالة: `مربوط فعلياً (R+W) + إدراج واحد مكسور`

- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:213-228`):**

| العمود | النوع | القيد | حالة الربط في الكود |
|---|---|---|---|
| `id` | `uuid` | `Primary` | ✅ تلقائي |
| `user_id` | `uuid` | `Nullable` | ✅ مكتوب ومقروء |
| `transaction_type` | `text` | `NOT NULL` | ✅ مكتوب في `9646,9766,9818,...` ❌ مفقود في `5530` |
| `amount` | `numeric` | `NOT NULL` | ✅ مكتوب |
| `balance_after` | `numeric` | `NOT NULL` | ✅ مكتوب في معظم المسارات ❌ مفقود في `5530` |
| `description` | `text` | `Nullable` | ✅ مكتوب |
| `reference_id` | `text` | `Nullable` | ✅ مكتوب ومقروء (`12899`) |
| `created_at` | `timestamptz` | `Nullable` | ✅ تلقائي |
| `book_id` | `text` | `Nullable` | ✅/⚠️ اختياري في عمليات الكتب |
| *(أعمدة وهمية في `5530`)* `type`, `status` | — | — | ❌ `server.ts:5530` (رسوم توليد كتاب AI) يرسل `type` و `status` بدلاً من `transaction_type` و `balance_after` فيفشل بصمت |

- **سياسات RLS (`RAW_SUPABASE_SCHEMA.md:641-647`):**

| Policy | Command | Roles | Action | USING | WITH CHECK |
|---|---|---|---|---|---|
| `Allow all wallet transactions` | `ALL` | `public` | `PERMISSIVE` | `true` | — |
| `Allow all wallet transactions access` | `ALL` | `public` | `PERMISSIVE` | `true` | `true` |

- **التفسير:** يُقرأ في `server.ts:9792, 13127` ويُكتب في `server.ts:5530(مكسور), 9646, 9766, 9818, 9863, 12074, 12126, 12432, 12745, 12899, 12993, 13044`. نقطة الضعف الإضافية هي أن `GET /api/instructor/wallet` (`server.ts:10587`) يقرأ ملف JSON محلي ويعود إلى رصيد افتراضي وهمي `4800` وحركة `TX-9901` بدلاً من القراءة من هذا الجدول.

---

#### 6) جدول `profiles` — عدد الصفوف: `9` — الحالة: `مربوط فعلياً (R+W)`

- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:3-25`):**

| العمود | النوع | القيد | حالة الربط في الكود |
|---|---|---|---|
| `id` | `uuid` | `Primary` | ✅ مقروء ومكتوب (`AuthModal.tsx`, `App.tsx`, `server.ts`) |
| `email` | `text` | `Unique` | ✅ مقروء ومكتوب |
| `full_name` | `text` | `Nullable` | ✅ مقروء ومكتوب |
| `role` | `text` | `NOT NULL` | ✅ مقروء ومكتوب |
| `avatar_url`, `created_at`, `phone`, `study_streak`, `xp_points`, `last_study_date`, `badges`, `is_blocked`, `wallet_balance` | — | `Nullable` | ✅ مقروءة ومكتوبة (أرصدة المحفظة، النقاط، الحظر، الحضور) |
| `current_device_id`, `total_study_minutes`, `last_active_date` | `text`/`int4`/`date` | `Nullable` | ⚠️ غير مستخدمة فعلياً في استعلامات `profiles` |
| *(عمود وهمي في القراءة)* `updated_at` | — | — | ❌ `server.ts:13195` يقرأ `profile.updated_at` غير الموجود في الجدول الحي |

- **سياسات RLS (`RAW_SUPABASE_SCHEMA.md:546-554`):**

| Policy | Command | Roles | Action | USING | WITH CHECK |
|---|---|---|---|---|---|
| `Users can insert their own profile` | `INSERT` | `public` | `PERMISSIVE` | — | `(auth.uid() = id)` |
| `Users can update own profile` | `UPDATE` | `public` | `PERMISSIVE` | `(auth.uid() = id)` | — |
| `Allow all profiles` | `ALL` | `public` | `PERMISSIVE` | `true` | — |
| `Allow all manage profiles` | `ALL` | `public` | `PERMISSIVE` | `true` | `true` |

- **التفسير:** الجدول الأساسي للمستخدمين والأرصدة وهو الأكثر استقراراً؛ يُقرأ في 18 موضعاً في `server.ts` وفي `App.tsx:215,232` و`AuthModal.tsx:95` و`AdminInstructorHub.tsx:113` و`StudentStreakBadge.tsx:32`، ويُكتب في 16 موضعاً في `server.ts` و`App.tsx:256` و`AuthModal.tsx:62,107` وتريغر `handle_new_user`.

---

#### 7) جدول `platform_settings` — عدد الصفوف: `1` — الحالة: `قراءة جزئية + كتابة مكسورة (PGRST204)`

- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:308-330`):**

| العمود | النوع | القيد | حالة الربط في الكود |
|---|---|---|---|
| `id` | `text` | `Primary` | ✅ `'default_settings'` |
| `brand_name`, `brand_subtitle`, `brand_logo_url`, `company_name`, `founder_name`, `support_phone`, `support_email`, `whatsapp_number`, `copyright_text`, `features`, `updated_at` | `text`/`jsonb`/`timestamptz` | `NOT NULL` (عدا `brand_logo_url`) | ✅ مُرسلة في `server.ts:13529-13558` لكن العملية كلها تفشل بسبب الأعمدة المالية الثلاثة التالية! |
| `platform_commission_rate` | `numeric` | `Nullable` | ❌ **اسم خاطئ في الكود:** يكتب `commission_rate` (`13539`) ويقرأه في `9604,12041,12691,11908` |
| `min_withdrawal_amount` | `numeric` | `Nullable` | ❌ **اسم خاطئ في الكود:** يكتب `min_withdrawal` (`13540`) |
| `book_generation_cost` | `numeric` | `Nullable` | ❌ **اسم خاطئ في الكود:** يكتب `generation_cost` (`13541`) |
| `allow_wallet_payment` | `bool` | `Nullable` | ⚠️ موضوعة داخل `features` JSONB في `13547` بدلاً من العمود المستقل |

- **سياسات RLS (`RAW_SUPABASE_SCHEMA.md:648-655`):**

| Policy | Command | Roles | Action | USING | WITH CHECK |
|---|---|---|---|---|---|
| `Public read platform settings` | `SELECT` | `public` | `PERMISSIVE` | `true` | — |
| `Service role manage platform settings` | `ALL` | `public` | `PERMISSIVE` | `true` | — |
| `Allow all platform settings access` | `ALL` | `public` | `PERMISSIVE` | `true` | `true` |

- **التفسير:** الصف الوحيد الموجود (`'default_settings'`) جاء من `INSERT ... ON CONFLICT` في `ALL_SUPABASE_DATABASE_MASTER.sql:322`. أي تعديل من لوحة التحكم عبر `POST /api/platform/settings` (`server.ts:13562`) يفشل برمز `PGRST204`، كما أن `GET /api/platform/settings` (`13497`) لا يقرأ من Supabase بل من `platform_settings.json` فقط.

---

#### 8) جدول `withdrawals` — عدد الصفوف: `1` — الحالة: `إنشاء وعرض يعملان؛ الاعتماد والرفض مكسوران`

- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:288-307`):**

| العمود | النوع | القيد | حالة الربط في الكود |
|---|---|---|---|
| `id` | `uuid` | `Primary` | ✅ مقروء (`12868, 12949`) |
| `user_id` | `uuid` | `Nullable` | ✅ مكتوب (`9874, 12757`) |
| `amount`, `payout_method`, `payout_details`, `status` | `numeric`/`text` | `NOT NULL` | ✅ مكتوبة ومقروءة عند الإنشاء (`12757`) |
| `admin_notes`, `processed_at`, `created_at`, `user_name`, `user_email`, `reference_number` | `text`/`timestamptz` | `Nullable` | ✅ مكتوبة ومقروءة |
| `admin_note` | `text` | `Nullable` | ⚠️ مكرر غير مستخدم (الكود يستخدم `admin_notes`) |
| *(عمود وهمي يرسله التحديث)* `updated_at` | — | — | ❌ **سبب فشل الاعتماد والرفض:** غير موجود في السكيما الحية، ويرسله الكود في `12890` و`12976` |

- **سياسات RLS (`RAW_SUPABASE_SCHEMA.md:672-677`):**

| Policy | Command | Roles | Action | USING | WITH CHECK |
|---|---|---|---|---|---|
| `Allow withdrawals access` | `ALL` | `public` | `PERMISSIVE` | `true` | `true` |

- **التفسير:** عند إنشاء طلب سحب عبر `/api/withdrawals/request` (`12757`) يُحفظ الصف في Supabase بنجاح. لكن عند موافقة أو رفض الأدمن (`12885`, `12972`) يفشل `update()` بسبب إرسال `updated_at` غير الموجود، فيبقى الطلب `'pending'` داخل Supabase بينما يتحدث ملف `withdrawals.json` محلياً فقط.

---

### 4.2 الجداول الـ 18 ذات الـ `0` صفوف (Empty Tables)

#### 9) جدول `chapter_paragraphs` — الصفوف: `0` — الحالة: `غير مربوط / مهجور`
- **الأعمدة (`RAW_SUPABASE_SCHEMA.md:485-502`):** `id` (`uuid`, PK), `book_id` (`text`), `chapter_id` (`text`), `paragraph_order` (`int4`), `paragraph_title` (`text`, Nullable), `original_text` (`text`), `summary_capsule` (`text`, Nullable), `audio_url` (`text`, Nullable), `audio_duration_seconds` (`int4`, Nullable), `key_terms` (`jsonb`, Nullable), `created_at` (`timestamptz`, Nullable). *(جميع الأعمدة غير مستخدمة في الكود).*
- **RLS (`:722-728`):** `Public read chapter paragraphs` (`SELECT`, `true`), `System manage chapter paragraphs` (`ALL`, `true`).
- **التفسير:** صفر استدعاءات `.from('chapter_paragraphs')` في المشروع؛ مسار `/api/paragraphs/narrate` (`server.ts:8222`) يولّد الصوت مباشرة من نص الطلب.

#### 10) جدول `edu_reels` — الصفوف: `0` — الحالة: `غير مربوط / مكرر لجدول reels`
- **الأعمدة (`RAW_SUPABASE_SCHEMA.md:450-468`):** `id` (`text`, PK), `book_id` (`text`), `chapter_id` (`text`, Nullable), `title` (`text`), `hook` (`text`), `script` (`text`), `audio_url` (`text`, Nullable), `style` (`jsonb`, Nullable), `scenes` (`jsonb`, Nullable), `is_published` (`bool`, Nullable), `author_id` (`text`, Nullable), `created_at` (`timestamptz`, Nullable). *(جميع الأعمدة غير مستخدمة).*
- **RLS (`:715-721`):** `Public read reels` (`SELECT`, `(is_published = true)`), `Instructors manage own reels` (`ALL`, `true` / `true`).
- **التفسير:** مسودة سكيما بديلة من `supabasemastroedits.sql:20` لم يُربط بها أي سطر كود؛ الكود حاول ربط جدول `reels` بدلاً منه.

#### 11) جدول `reels` — الصفوف: `0` — الحالة: `تعارض أعمدة وأنواع (كل الكتابات تفشل بصمت)`
- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:229-258`) ومقارنتها بـ `server.ts:11401-11435, 11695-11727`:**

| العمود الحي | النوع | القيد | الحالة في الكود |
|---|---|---|---|
| `id` | `uuid` | `Primary` | ❌ الكود يولد نصاً `"reel-${Date.now()}-..."` (`11402, 11695`) -> خطأ `22P02` |
| `book_id` | `uuid` | `Nullable` | ⚠️ يفشل إذا كان `bookId` غير UUID |
| `chapter_id`, `chapter_title`, `style_type`, `duration_seconds`, `audio_url`, `narration_script`, `word_timings`, `visual_cards`, `interactive_quiz`, `likes_count`, `views_count`, `completions_count`, `is_public_teaser`, `created_at`, `voice`, `scenes` | كما في الحي | `NOT NULL` على `chapter_id`, `chapter_title`, `style_type`, `duration_seconds`, `narration_script` | ✅ مرسلة من الكود |
| `hook_headline`, `key_takeaway`, `xp_reward` | `text`/`int4` | `Nullable` | ⚠️ موجودة في الجدول الحي ولم تُرسل في `reelRecord` |
| *(7 أعمدة وهمية يرسلها الكود)* `book_title`, `author_name`, `category`, `subcategory`, `thumbnail_url`, `style`, `language` | — | — | ❌ غير موجودة في السكيما الحية -> تفشل `upsert` برمز `PGRST204` |

- **RLS (`:620-628`):** `Public reels are viewable by everyone` (`SELECT`, `true`), `Instructors and Admins can manage reels` (`ALL`, `true`/`true`), `Allow all reels` (`ALL`, `true`), `Allow all manage reels` (`ALL`, `true`/`true`).
- **التفسير:** يُقرأ في `server.ts:11755,11794` ويُكتب في `server.ts:1369,11434,11727,11843,11860,11873` و`App.tsx:370`. تفشل كل عملية كتابة بسبب `id` غير الـ UUID والأعمدة السبعة الوهمية، فينزلق الكود في `catch` الصامت نحو `data/reels.json` فقط.

#### 12) جدول `reel_interactions` — الصفوف: `0` — الحالة: `غير مربوط / مهجور`
- **الأعمدة (`RAW_SUPABASE_SCHEMA.md:259-274`):** `id` (`uuid`, PK), `user_id` (`uuid`, Nullable), `reel_id` (`uuid`, Nullable), `watch_time_seconds` (`numeric`, Nullable), `is_completed` (`bool`, Nullable), `is_liked` (`bool`, Nullable), `quiz_answered` (`bool`, Nullable), `quiz_is_correct` (`bool`, Nullable), `created_at` (`timestamptz`, Nullable).
- **RLS (`:629-634`):** `Users can manage their reel interactions` (`ALL`, `true`/`true`).
- **التفسير:** صفر استدعاءات. `/api/reels/:id/interact` (`server.ts:11806`) يعدّل `data/reels.json` و`profiles.xp_points` فقط.

#### 13) جدول `payments` — الصفوف: `0` — الحالة: `كتابة فقط داخل مسار لا يتم بلوغه`
- **الأعمدة (`RAW_SUPABASE_SCHEMA.md:331-356`):** `id` (`uuid`, PK), `user_id` (`uuid`, Nullable), `user_email` (`text`, Nullable), `book_id` (`text`), `book_title` (`text`, Nullable), `amount` (`numeric`), `currency` (`text`), `gateway` (`text`), `status` (`text`), `transaction_ref` (`text`, Nullable), `paymob_order_id` (`text`, Nullable), `paypal_order_id` (`text`, Nullable), `sender_phone` (`text`, Nullable), `metadata` (`jsonb`, Nullable), `created_at` (`timestamptz`), `updated_at` (`timestamptz`), `idempotency_key` (`text`, Nullable), `hmac_signature` (`text`, Nullable), `fulfilled_at` (`timestamptz`, Nullable).
  - يُكتب فقط `user_id, user_email, book_id, amount, currency, gateway, status, transaction_ref` داخل `server.ts:12014` (والأعمدة الـ 10 الباقية مثل `paymob_order_id`, `paypal_order_id`, `idempotency_key`, `hmac_signature`, `fulfilled_at` غير مستخدمة).
- **RLS (`:656-663`):** `Users can view own payments` (`SELECT`, `auth.uid() = user_id`), `Service role full access payments` (`ALL`, `true`), `Allow all payments` (`ALL`, `true`/`true`).
- **التفسير:** يبقى عند `0` صفوف لأن: (1) مسارات بدء الدفع (`10500, 12157, 12311`) لا تدرج صف `pending`؛ (2) بدء الدفع عبر Paymob (`12157-12266`) لا يمرر `book_id`/`user_id` في الـ metadata، لذا يتخطى الـ callback (`12287`) تنفيذ `processBookPurchaseFulfillment`؛ (3) استرداد الكوبون يضرب المسار المحجوب `10718`؛ (4) `PurchaseModal.tsx:125` يستدعي مساراً غير موجود `/api/wallet/purchase`؛ (5) `/api/payments/webhook` (`10528`) يكتب في `data/payment_transactions.json` فقط.

#### 14) جدول `purchases` — الصفوف: `0` — الحالة: `R+W مسدود المنبع`
- **الأعمدة (`RAW_SUPABASE_SCHEMA.md:84-99`):** `id` (`uuid`, PK), `user_id` (`uuid`, Nullable), `book_id` (`uuid`, Nullable), `created_at` (`timestamptz`, Nullable), `payment_method` (`text`, Nullable), `reference_number` (`text`, Nullable), `sender_phone` (`text`, Nullable), `amount` (`numeric`, Nullable), `status` (`text`, Nullable). *(المكتوب في `server.ts:12003`: `user_id, book_id, payment_method, reference_number, amount, status`؛ غير مستخدم: `sender_phone`).*
- **RLS (`:566-573`):** `Users can view their purchases` (`SELECT`, `auth.uid() = user_id`), `Users can insert purchase` (`INSERT`, `auth.uid() = user_id`), `Allow all purchases` (`ALL`, `true`/`true`).
- **التفسير:** يُقرأ في `server.ts:13113` و`AdminInstructorHub.tsx:107`، ويُكتب فقط في `server.ts:12003` داخل `processBookPurchaseFulfillment`. وبسبب الأعطال الأربعة في مسارات الدفع والكوبون أعلاه (إضافةً لكون `book_id` من نوع `uuid`) يبقى الجدول فارغاً، فتظهر الإيرادات والمبيعات `0` في `AdminInstructorHub.tsx:995,1271`.

#### 15) جدول `user_purchases` — الصفوف: `0` — الحالة: `فشل PGRST204 في جميع مواضع الكتابة الـ 3`
- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:357-369`):** `id` (`uuid`, PK), `user_id` (`uuid`), `book_id` (`text`), `payment_id` (`uuid`, Nullable), `access_type` (`text`), `granted_at` (`timestamptz`).
- **التعارض القاتل:**
  - `src/App.tsx:101`: يرسل `amount_paid`, `purchase_date` ❌ غير موجودين.
  - `server.ts:11987`: يرسل `amount_paid`, `payment_gateway`, `payment_reference` ❌ غير موجودين.
  - `server.ts:10554`: يرسل `amount_paid`, `payment_gateway`, `payment_reference`, `created_at` ❌ غير موجودين.
  - **النتيجة:** كل عملية `upsert` تفشل بصمت بـ `PGRST204`، وتقرأ `App.tsx:119` صفراً من الصفوف، فتعتمد المنصة بالكامل على `localStorage` لمنح صلاحية الكتب.
- **RLS (`:664-671`):** `Users can view own purchases` (`SELECT`, `auth.uid() = user_id`), `Service role full access user purchases` (`ALL`, `true`), `Allow all user purchases` (`ALL`, `true`/`true`).

#### 16) جدول `quiz_attempts` — الصفوف: `0` — الحالة: `كتابة مشروطة بـ Auth + قراءة أدمن مكسورة`
- **الأعمدة الحية (`RAW_SUPABASE_SCHEMA.md:100-115`):** `id` (`uuid`, PK), `user_id` (`uuid`, Nullable), `book_id` (`uuid`, Nullable), `score` (`numeric`), `total_questions` (`int4`), `answers_log` (`jsonb`, Nullable), `completed_at` (`timestamptz`, Nullable).
- **RLS (`:574-583`):** `Allow all quiz attempts` (`ALL`, `true`/`true`) بالإضافة لسياسات `auth.uid() = user_id`.
- **التفسير:** `QuizSection.tsx:336` لا يكتب إلا إذا وُجد مستخدم نشط في `supabase.auth.getUser()` وكان `bookId` بصيغة `uuid` وعند تسليم الاختبار الشامل فقط (اختبارات الفصول لا تسجل هنا). أما قراءة الأدمن في `server.ts:13120` فترتب النتائج بـ `.order("created_at")` غير الموجود في الجدول الحي (العمود الحي هو `completed_at`) فتفشل دائماً وتعيد `quizAttempts: []`.

#### 17) جدول `device_sessions` — الصفوف: `0` — الحالة: `غير مربوط + RLS صارم`
- **الأعمدة (`:150-165`):** `id`, `user_id`, `device_id`, `device_name`, `ip_address`, `user_agent`, `last_active_at`, `is_active`, `created_at`.
- **RLS (`:593-598`):** `ALL` مشروط بـ `(auth.uid() = user_id)`.
- **التفسير:** صفر استدعاءات؛ البصمة الجهازيه (`deviceFingerprint.ts`) تعمل عبر `localStorage` فقط.

#### 18) جدول `ai_essay_submissions` — الصفوف: `0` — الحالة: `غير مربوط / مهجور`
- **الأعمدة (`:166-184`):** `id`, `user_id`, `book_id`, `chapter_id`, `question`, `model_answer`, `student_answer`, `ai_score`, `max_score`, `ai_feedback`, `ideal_points_covered`, `created_at`.
- **RLS (`:599-605`):** `Students can view and submit their own essay answers` (`ALL`, `auth.uid() = user_id`), `Admins can review all essay submissions` (`SELECT`, `true`).
- **التفسير:** صفر استدعاءات؛ مسار `/api/ebooks/grade-essay` (`server.ts:11035`) غير مستدعى من الواجهة ولا يكتب للقاعدة.

#### 19) جدول `ai_tutor_queries` — الصفوف: `0` — الحالة: `غير مربوط + RLS صارم`
- **الأعمدة (`:185-199`):** `id`, `user_id`, `book_id`, `chapter_title`, `selected_text`, `query_type`, `ai_explanation`, `created_at`.
- **RLS (`:606-611`):** `ALL` مشروط بـ `(auth.uid() = user_id)`.
- **التفسير:** صفر استدعاءات؛ مسارا `/api/ebooks/explain` (`10987`) و `/api/ai/stem-tutor` (`10066`) لا يسجلان في القاعدة.

#### 20) جدول `study_sessions` — الصفوف: `0` — الحالة: `غير مربوط / مهجور`
- **الأعمدة (`:200-212`):** `id`, `user_id`, `book_id`, `chapter_id`, `duration_minutes`, `created_at`.
- **RLS (`:612-619`):** `Allow study sessions access` (`ALL`, `true`/`true`).
- **التفسير:** صفر استدعاءات؛ وقت الدراسة يُرسل إلى `/api/telemetry/sync` ويُكتب في `data/student_telemetry.json`.

#### 21) جدول `student_preferences` — الصفوف: `0` — الحالة: `غير مربوط / مهجور`
- **الأعمدة (`:275-287`):** `user_id` (`uuid`, PK), `education_level`, `academic_system`, `preferred_topics` (`jsonb`), `preferred_styles` (`jsonb`), `updated_at`.
- **RLS (`:635-640`):** `Users can view and edit their preferences` (`ALL`, `true`/`true`).
- **التفسير:** صفر استدعاءات في المشروع.

#### 22) جدول `student_telemetry` — الصفوف: `0` — الحالة: `JSON محلي فقط (غير مربوط بـ Supabase)`
- **الأعمدة (`:370-389`):** `id`, `student_id`, `student_name`, `student_email`, `book_id`, `book_title`, `chapter_id`, `chapter_title`, `active_reading_seconds`, `audio_listened_seconds`, `quiz_attempts` (`jsonb`), `last_active`, `created_at`.
- **RLS (`:686-692`):** `Public insert telemetry` (`INSERT`, `true`), `Authenticated read telemetry` (`SELECT`, `true`) — **بدون سياسة `UPDATE`/`DELETE`**.
- **التفسير:** صفر استدعاءات `.from('student_telemetry')`. الكود يقرأ ويكتب حصراً في `data/student_telemetry.json` (`server.ts:7801, 8355, 10245, 10257`).

#### 23) جدول `teacher_tickets` — الصفوف: `0` — الحالة: `JSON محلي فقط (غير مربوط بـ Supabase)`
- **الأعمدة (`:390-412`):** `id`, `book_id`, `book_title`, `chapter_id`, `chapter_title`, `instructor_id`, `student_id`, `student_name`, `student_email`, `selected_snippet`, `question_text`, `status`, `teacher_answer`, `teacher_audio_url`, `created_at`, `answered_at`.
- **RLS (`:693-700`):** `INSERT`, `SELECT`, `UPDATE` (`true`) — **بدون `DELETE`**.
- **التفسير:** صفر استدعاءات `.from('teacher_tickets')`. تذاكر المعلم تُحفظ في `data/teacher_tickets.json` (`server.ts:10429, 10441, 10490`)، بينما مسارات الدعم العام (`13760-13907`) تستعلم خطأً عن جدول شبحي `support_tickets`.

#### 24) جدول `instructor_payout_requests` — الصفوف: `0` — الحالة: `غير مربوط / مكرر لجدول withdrawals`
- **الأعمدة (`:413-432`):** `id`, `instructor_id`, `instructor_name`, `instructor_email`, `amount`, `platform_fee`, `net_amount`, `method`, `account_details`, `status`, `admin_notes`, `requested_at`, `processed_at`.
- **RLS (`:701-707`):** `INSERT`, `SELECT` (`true`) فقط — **بدون `UPDATE`/`DELETE`**.
- **التفسير:** صفر استدعاءات. نموذج السحب في `AdminInstructorHub.tsx:212` يضرب `/api/instructor/payout-request` (`server.ts:10658`) الذي يكتب في `data/payout_requests.json` فقط.

#### 25) جدول `ai_pedagogical_memory` — الصفوف: `0` — الحالة: `تعارض أعمدة + غياب المفتاح محلياً`
- **الأعمدة الحية (`:433-449`):** `id` (`uuid`, PK), `subject` (`text`), `grade_level` (`text`, **NOT NULL**), `mistake_pattern` (`text`), `correction_rule` (`text`), `source_context` (`text`, Nullable), `severity` (`text`, Nullable), `applied_count` (`int4`, Nullable), `created_at`, `updated_at`.
- **RLS (`:708-714`):** `SELECT` و `INSERT` (`true`) فقط — **بدون `UPDATE`/`DELETE`**.
- **التفسير:** `server/services/pedagogicalMemory.ts:9` لا يقرأ `VITE_SUPABASE_PUBLISHABLE_KEY` فتكون `supabase = null` محلياً؛ وحتى عند وجود مفتاح، فإن `insert` (`137-145`) يرسل 3 أعمدة غير موجودة (`failure_rate`, `context_type`, `active`) ويترك `grade_level` (`NOT NULL`) اختيارياً، كما أن `select` (`170, 175`) يفلتر بـ `active` و `context_type` غير الموجودين! فتبقى الذاكرة في `data/pedagogical-memory.json` فقط.

#### 26) جدول `student_exercise_submissions` — الصفوف: `0` — الحالة: `غير مربوط / مهجور`
- **الأعمدة (`:523-543`):** `id`, `book_id`, `chapter_id`, `question_id`, `student_id`, `student_answer`, `score`, `max_score`, `is_passed`, `ai_feedback`, `strengths`, `missing_points`, `model_correction`, `submitted_at`.
- **RLS (`:729-735`):** `SELECT`, `INSERT` (`true`) فقط — **بدون `UPDATE`/`DELETE`**.
- **التفسير:** صفر استدعاءات. `POST /api/exercises/evaluate` (`server.ts:8267-8379`) يسجل النتائج في `data/student_telemetry.json` فقط (`8355`).

---

## 5. الجداول الشبحية، والدوال المخزنة المهملة، وتشظي البيانات (Split-Brain)

### 5.1 الجداول الشبحية الثلاثة (Ghost Tables)
استدعاءات نشطة في `server.ts` لأسماء جداول **غير موجودة إطلاقاً** في الجداول الـ 26 الحية:
1. **`interactive_augmented_ebooks` (`server.ts:8202`):** في `POST /api/ebooks/:id/chapters/:chapterId/transcribe` لتحديث `chapters` JSONB. الجدول الصحيح هو `books`.
2. **`voucher_codes` (`server.ts:13134`):** في `GET /api/admin/users-detailed` لجلب كوبونات المستخدمين. الجدول الصحيح هو `vouchers` — وبسببه تظهر عدادات `vouchersRedeemed` و`vouchersGenerated` في `UsersManagementTab.tsx` بقيمة **`0` دائماً**.
3. **`support_tickets` (`server.ts:13760, 13798, 13861, 13907`):** في مسارات `/api/support/tickets` و `/api/admin/support/tickets*` (تستدعيها `SupportModal.tsx:94` و `SupportTicketsTab.tsx:45,95,120`). غير موجود في Supabase ولا في أي ملف `.sql`، فتُحفظ التذاكر في `support_tickets.json` محلياً فقط.

### 5.2 الدوال المخزنة (Unused SQL RPCs)
عرّفت ملفات SQL ثلاث دوال ذرية لمعالجة الكوبونات والمحافظ، لكن البحث الشامل عن `.rpc(` في الكود أعاد **صفر نتائج**:
- `public.cancel_voucher_with_refund(p_voucher_code, p_instructor_id)` (`supabase/ALL_SUPABASE_DATABASE_MASTER.sql:399-461`)
- `public.redeem_smart_voucher(p_code, p_user_id, p_target_book_id)` (`supabase/wallet_and_analytics_schema.sql:38-114`)
- `public.redeem_voucher_and_unlock(p_code, p_user_id, p_book_id)` (`supabase/enhanced_security_and_vouchers_schema.sql:141-188`)

### 5.3 بؤر التضارب والانقسام (Split-Brain & Duplicate Table Clusters)
1. **`edu_reels` [0] مقابل `reels` [0] مقابل `data/reels.json`:** `edu_reels` مهمل كلياً، و`reels` تفشل كل كتاباته (UUID + 7 أعمدة زائدة)، فيبقى `data/reels.json` المخزن الفعلي الوحيد.
2. **منظومة المدفوعات (`purchases` [0] / `user_purchases` [0] / `payments` [0] / `vouchers` [34]):**
   - الكوبونات تُنشأ في `vouchers` (`9697`)، لكن استردادها عبر `POST /api/vouchers/redeem` يقع في **Route Shadowing**: المسار الأول `server.ts:10718` يسبق ويحجب المسار الكامل `server.ts:12498`، فيعلّم `is_used=true` دون استدعاء `processBookPurchaseFulfillment` ودون شحن `wallet_balance` للكوبونات من نوع `wallet_credit`.
   - الدفع بالمحفظة في `PurchaseModal.tsx:125` يرسل إلى `/api/wallet/purchase` غير الموجود (المسار الصحيح `/api/payment/wallet/pay` في `12092`).
   - بدء Paymob (`12157-12266`) لا يرسل `book_id`/`user_id` في الـ metadata، فيتخطى callback (`12287`) التنفيذ.
   - `user_purchases` يرفض الكتابات الـ 3 كلها (`PGRST204`). النتيجة: لوحة `AdminInstructorHub.tsx:107,995,1271` تعرض `0` مبيعات و`0` أرباح، و`App.tsx:119` يقرأ `0` مشتريات ويعتمد على `localStorage`.
3. **`withdrawals` [1] مقابل `instructor_payout_requests` [0]:** تبويبان داخل `AdminInstructorHub.tsx` متصلان بخلفيتين منفصلتين (`10658` -> `data/payout_requests.json` فقط، مقابل `12678` -> `withdrawals` مع تعطل تحديث الاعتماد/الرفض بسبب `updated_at`).
4. **`chapter_pages` [31] مقابل `chapter_paragraphs` [0]:** `chapter_paragraphs` مهمل، و`chapter_pages` يفتقد `page_type` و`heading` و`physical_page_number`، ولا يُنظَّف عند `page-offset` (`8059`).
5. **البيانات التحليلية وتذاكر الدعم (`student_telemetry`, `teacher_tickets`, و14 ملف JSON محلي مقابل Cloud Run):** يعتمد `server.ts` على 14 ملف JSON محلياً (`ebooks-db.json`, `vouchers.json`, `withdrawals.json`, `platform_settings.json`, `support_tickets.json`, `blocked_users.json`, `blocked_books.json`, `teacher_ai_usage.json`, `data/student_telemetry.json`, `data/teacher_tickets.json`, `data/payment_transactions.json`, `data/payout_requests.json`, `data/reels.json`, `data/pedagogical-memory.json`). ولأن حاويات **Cloud Run عديمة الحالة (Stateless/Ephemeral)**، فإن كل إعادة تشغيل أو توسع أفقي يمسح هذه الملفات ويفقد البيانات التي فشل حفظها في Supabase، بينما تعرض لوحات التحكم أرقاماً وهمية احتياطية (`std-01`, `4800`, `TX-9901` في `server.ts:10254, 10587` و`rosterStudents` في `InstructorDashboard.tsx:36-43`).

---

## 6. خارطة طريق المعالجة ذات الأولوية (Remediation Roadmap — بدون تعديل الكود الآن)

| الأولوية | الإجراء المنطقي / المعماري المقترح | المواضع المتأثرة | الأثر المتوقع |
|---|---|---|---|
| **P0 (حرج)** | **إلغاء الابتلاع الصامت للأخطاء** وإضافة فحص صريح لـ `{ error }` وتسجيله في جميع استعلامات Supabase | جميع مواضع `server.ts`, `src/`, `pedagogicalMemory.ts` | كشف أي فشل `PGRST204` / `22P02` / `RLS` فوراً بدلاً من التسرب الصامت |
| **P0 (حرج)** | **إصلاح سلسلة الشراء والكوبونات والمدفوعات:** إزالة المسار المكرر المحجوب `10718`، وتصحيح `/api/wallet/purchase` -> `/api/payment/wallet/pay`، وتمرير `book_id`/`user_id` في Paymob، ومواءمة `user_purchases` (أو استدعاء `redeem_smart_voucher` RPC) | `server.ts:10718, 11987, 10554, 12157, 12498`; `PurchaseModal.tsx:125`; `App.tsx:101` | تفعيل `purchases`, `user_purchases`, `payments` وإظهار الإيرادات الحقيقية |
| **P0 (حرج)** | **إصلاح تضارب الأعمدة في الجداول النشطة:** `platform_settings` (`platform_commission_rate`, `min_withdrawal_amount`, `book_generation_cost`)، `withdrawals` (حذف `updated_at` أو إضافته للقاعدة)، `wallet_transactions:5530`، `quiz_attempts:13120` (`completed_at`)، `reels` (UUID + إزالة الأعمدة الزائدة)، `books:13330`، و`ai_pedagogical_memory` | `server.ts:5530, 9604, 11402, 12890, 12976, 13120, 13330, 13539`; `pedagogicalMemory.ts:9,137,170` | توقف أخطاء `PGRST204` و`22P02` وتزامن الإعدادات والريلز والسحوبات |
| **P0 (حرج)** | **إزالة الجداول الشبحية الثلاثة:** `interactive_augmented_ebooks` -> `books`، `voucher_codes` -> `vouchers`، وإنشاء جدول `support_tickets` (أو دمجه مع `teacher_tickets`) | `server.ts:8202, 13134, 13760-13907` | تفعيل إحصائيات الكوبونات وتذاكر الدعم في Cloud Run |
| **P1 (عالي)** | **ترقية `chapter_pages` و `chapter_exercises`:** إضافة `page_type` و `physical_page_number`، وتنظيف `chapter_pages` عند `page-offset`، ومنع تكرار `chapter_exercises` عبر قيد فريد | `chapter_pages`, `chapter_exercises`, `server.ts:3545, 7855, 8059, 8893, 9025` | أساس تقني مباشر لحل مشاكل R2 (حدود الدروس واستخراج التمارين) |
| **P1 (عالي)** | **نقل `student_telemetry` و `teacher_tickets` و `student_exercise_submissions` و `reel_interactions` من JSON المحلي إلى Supabase** وتوحيد `withdrawals` مع `instructor_payout_requests` | `server.ts:7801, 8355, 10245, 10429, 10658, 11806` | إنهاء فقدان البيانات على Cloud Run وإلغاء الأرقام الوهمية في لوحة المعلم |
| **P2 (متوسط)** | **حقن `SUPABASE_SERVICE_ROLE_KEY`** في بيئة الخادم (Cloud Run و`.env` الآمن للخادم)، ثم **تضييق سياسات RLS** المفتوحة `USING (true)` على الجداول المالية والخاصة، وتقرير مصير الجداول المهجورة المتبقية (`chapter_paragraphs`, `edu_reels`, `device_sessions`, `ai_essay_submissions`, `ai_tutor_queries`, `study_sessions`, `student_preferences`) | `.env` / Cloud Run Secrets + سياسات RLS في Supabase | أمان إنتاجي متكامل وإنهاء تشظي السكيما |
