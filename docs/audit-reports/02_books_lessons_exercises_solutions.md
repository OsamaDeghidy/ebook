# التقرير 02: التحليل الجذري والحلول المنطقية لمشاكل استكمال الكتب، حدود الدروس، التمارين، ومشاهد فيديو `explainroo/`

> **نطاق التقرير (R2 & R3 & R6):** يقدّم هذا التقرير تشخيصاً برمجياً دقيقاً مدعوماً بمواضع الكود (`file:line`) وخطة حلول منطقية ومعمارية متكاملة **دون تعديل أي ملف برمجي حالياً**.

---

## الجزء الأول — (R2): استكمال الكتب، حدود الدروس، استخراج التمارين، وتكرار الشرح

### 1.1 سياق كتاب الاختبار المرجعي ومطابقة اللقطات الست (Screenshots Correlation)

- **الكتاب المرجعي:** `book_id = 5f95b2e0-637c-4a6b-9f5a-51c8b30989e5` | **الفصل المستهدف:** `ch-5f95b2e0-637c-4a6b-9f5a-51c8b30989e5-8`.
- **موقع البيانات الحية:** هذا الكتاب غير موجود في لقطة `ebooks-db.json` المحلية (التي تضم 78 كتاباً)، وإنما يعيش في Supabase الحية (`books` [15]، `chapter_pages` [31]، `chapter_exercises` [43]).

| لقطة الشاشة | الدليل البصري المرصود | المطابقة المباشرة في الكود والمكونات |
|---|---|---|
| `media_1796240479969_8ce4fb5d.png` | الشريط الجانبي `"فهرس فصول الكتاب"`، شارة `"0/7 مكتمل"`، وزر `"جاري الاستكمال..."` نشطاً. الفصول 1–6 الظاهرة: `1: حالات المادة`، `2: تغير حالات المادة`، `3: الطاقة الداخلية ودرجة الحرارة`، `4: طرق انتقال الحرارة`، `5: عملية التنفس الخلوي وتدفق ال...`، `6: تغير سطح الأرض`. | `BookDetailsRoute.tsx:1336` (`فهرس فصول الكتاب`)، `:1338-1340` (`0/7 مكتمل`)، `:1362` (`isExpandingChapters ? 'جاري الاستكمال...' : 'استكمال بالـ AI 📤'`). يثبت وجود 7 فصول وجارٍ توليد الفصل الثامن (`ch-...-8`). |
| `media_1796240479971_449956c3.png` | بداية `"الدرس الأول: حالات المادة"` في عارض القراءة المظلم مع شريط مصغرات سفلي وزر `"استمع للشرح صوتياً"`. | `ReadSection.tsx:1312-1323` -> `AuthenticBookletViewer.tsx:280-368`. |
| `media_1796240479961_9e3baada.png` | الصفحة المطبوعة **`51`** بتذييل `51 الدرس الثاني: المعادلة الكيميائية` ومحتوى `"وزن المعادلة الكيميائية وقانون بقاء الكتلة"` + `"نشاط 1 عملي"`. | `AuthenticBookletViewer.tsx:317-322`. يكشف قفزاً واختلالاً في نطاقات الدروس مقارنةً بالفصول 1–6 في الفهرس الجانبي. |
| `media_1796240479960_d9e732aa.png` | الصفحة المطبوعة **`56`** بعنوان بنفسجي **`"أسئلة تقييم الدرس الثاني"`** وتذييل `56 الوحدة الثانية: المادة والتفاعلات الكيميائية`، وتحتوي أقسام أسئلة `1` (اختيار من متعدد 1–4) و`2` (`زن المعادلات الرمزية التالية:`) و`3` (`اكتب المعادلات الرمزية الموزونة...`). **لا يظهر الشريط الكهرماني (Amber Banner) الخاص بالتمارين** أعلى الصفحة. | `AuthenticBookletViewer.tsx:256-277` يعرض الشريط الكهرماني **فقط** عندما يكون `activePage?.pageType === 'exercise'`. غيابه يثبت أن ص `56` حُفظت/أُعيد بناؤها بـ `pageType !== 'exercise'` ورُحّلت كصفحة قراءة عادية إلى الدرس التالي. |
| `media_1796240479957_bfb32320.png` و `media_1796240479971_4c3ac2bd.png` | شريط المصغرات السفلي (`ص 57` محددة، `ص 58`، `ص 59`، `ص 60`)، وتبدأ `ص 57` بعنوان قسم جديد. | `AuthenticBookletViewer.tsx:347-368` (`ص {p.pageNumber}`). يؤكد انقطاع ص `56` عن درسها وترحيلها مع `ص 57–60` عبر حدود الفصول. |

---

### 1.2 خريطة تدفق الاستدعاءات من البداية للنهاية (End-to-End Call Flows)

1. **مسار الإنشاء الأولي (`runBackgroundEbookConversion`):** `ContentUploader.tsx:100-350` -> `POST /api/ebooks` (`server.ts:5428-5488`) -> `runBackgroundEbookConversion()` (`server.ts:4489-5114`): يحسب `getPdfTotalPages` (`4544`)، يستخرج النص عبر `parseDocumentBuffer()` (`4551` — **يقص ملفات PDF > 10MB عند `{ first: 35 }` صفحة** في `documentParser.ts:216-217`)، ثم `extractPdfTextViaVisionPages` (`1..14` + آخر صفحتين في `4568-4572`)، ثم `extractDocumentBlueprint()` (`4693` على أول `300,000` حرف)، ثم `extractVisualSyllabusFromToc()` (`4732` — **يفحص الصفحات `[2..7]` فقط** في `documentParser.ts:512`)، ثم `detectBookGlobalOffset()` (`4769` — **يسقط لرقم ثابت `7`** في `documentParser.ts:863`)، ثم يولد أول 4 دروس عبر `buildGroundedBatchPrompt()` (`4820`) ثم يستدعي `Promise.all(generateFaithfulLessonContent(...))` (`4912-4938`) ويكتب فوق `ch.content` (`4960`). *لا يرندر صوراً ولا يستخرج `chapter_exercises` هنا.*
2. **مسار الاستكمال (`POST /api/ebooks/:id/expand-chapters`):** النقر على `"استكمال بالـ AI"` (`BookDetailsRoute.tsx:764-816`) يرسل `{ additionalCount: 1 }` -> `server.ts:6571-7324`: يعيد تحميل بعض الحقول فقط إذا غاب `blueprint` أو `source_file_url` (`6582-6599`)، يحسب `resumeStartPage = terminalPage + 1` (`6793-6795`)، يجلب `pendingLessons` (`6816`)، وإن فرغت يسقط إلى `Maestro Auto-Discovery` (`6924-7003`)، ثم يولد JSON (`7006-7042`) و`generateFaithfulLessonContent` (`7045-7071`)، **ثم يعيد تعيين `start_page`/`end_page` عبر `currentResumeCursor` و`lessonSpan` المقيد بـ `[3, 8]`** (`7131-7135`)، ويرندر الصفحات (`7238-7247`) -> `persistPageImagesToDisk` (`3502-3571`)، ويرجع `newChapters` غير المفلترة (`7313`) لتدمجها الواجهة مباشرة (`BookDetailsRoute.tsx:780`).
3. **مسار عرض الصفحات وإعادة البناء (`GET /api/ebooks/:id/chapters/:chapterId/pages`):** `AuthenticBookletViewer.tsx:51` -> `server.ts:7832-8043`: يقرأ من الذاكرة (`7847`)، وإلا من جدول `chapter_pages` (`7854-7870` — **بدون `pageType`**)، وإلا من القرص (`7877-7903` — **بدون `pageType`**)، وإلا يرندر باستخدام `detectLessonAnchorPage` (`8004-8015`) التي تعدّل `effectiveOffset` محلياً للفصل فقط دون تحديث بقية الفصول.
4. **مسار استخراج التمارين (`GET /api/ebooks/:id/chapters/:chapterId/exercises`):** يفتح المستخدم التبويب الفرعي الثالث `sandbox` (`BookDetailsRoute.tsx:1296-1304` -> `DynamicDomainSandbox.tsx:353-361`) أو تبويب `labs` (`1252-1260` -> `InteractiveLabView.tsx:273-283`) -> `AuthenticExerciseBank.tsx:74-127` -> `server.ts:8664-9059`: يفلتر `pageType === 'exercise'`، وإلا يسقط إلى `allPages.slice(1)` (`8819-8828`)، ويحول الصور عبر `resolvePageBase64` (`8948`, `3577-3608`)، ثم يرسلها لـ Gemini Vision (`8994-9000`) ويحفظ في `chapter_exercises` (`9025`).

---

### 1.3 المشاكل الأربع: الأسباب الجذرية (`file:line`) والحلول المنطقية

#### المشكلة (1): إعادة توليد صفحات تم توليدها مسبقاً (تكرار الصفحات)

- **الأسباب الجذرية:**
  1. **إرجاع `newChapters` غير المفلترة من الخادم وإلحاقها عمياء في الواجهة (`server.ts:7263-7318` + `BookDetailsRoute.tsx:780-791`):** الخادم يحسب `nonDuplicateNewChapters` ويحفظها في `ebook.chapters` (`7264, 7274`)، لكنه في السطر `7313` يرد للواجهة بـ `newChapters` **قبل الفلترة**! والواجهة (`BookDetailsRoute.tsx:780`) تتجاهل `data.book.chapters` وتنفذ `[...(book.chapters || []), ...data.newChapters]` ثم تحفظ التكرارات في Supabase (`788-791`).
  2. **طمس حدود الـ Blueprint بـ `lessonSpan` المقيد بـ `[3, 8]` (`server.ts:7131-7135`):** إذا كان طول الدرس الحقيقي 12 صفحة (مثلاً 35–46)، يُقص `endPg` عند `42`، فيبدأ الدرس التالي من `43` ويعيد توليد الصفحات `43–46`.
  3. **تعديل `effectiveOffset` محلياً بواسطة `AutoAnchor` (`server.ts:7999-8025`):** يُغير نطاق الصفحات الفيزيائية لفصل واحد أثناء `GET /pages` دون تحديث `book.page_offset` أو `chapter.end_page`، فتتداخل نطاقاته مع الفصل المجاور.
  4. **مضاعفة الإزاحة في PDF الممسوح ضوئياً (`server.ts:6851-6852` + `6888-6889`) وإهمالها في `Auto-Discovery` (`6951-6955`):** يضيف `lastScannedPage` ثم يضيف `pageOffset` مرة ثانية؛ بينما `Auto-Discovery` يقرأ النص بدون `pageOffset` ثم يرندر الصور مع `pageOffset` (`7242`).
  5. **غياب منع تكرار الصفحات الفيزيائية على مستوى الكتاب وغياب القفل التزامني (Concurrency Lock):** مفتاح الفرادة في `chapter_pages` هو `(book_id, chapter_id, page_number)` وليس `(book_id, physical_page_number)`، كما لا يوجد قفل `in-flight` على `/expand-chapters` لمنع النقر المزدوج.
  6. **إعادة تحميل ناقصة من Supabase (`server.ts:6582-6599`)** وتصادم معادلات الاحتياط (`safeIdx * 8 + 11` في `7929-7934`).

- **الحل المنطقي المقترح:**
  1. تصحيح استجابة `server.ts:7313` لإرجاع `nonDuplicateNewChapters` وتعديل `BookDetailsRoute.tsx:780-782` لاعتماد `data.book.chapters` كمصدر حقيقة وحيد بدلاً من الدمج اليدوي.
  2. فرض قفل تزامني `expandingBooksInFlight` لكل `bookId` في `/expand-chapters`، وإضافة عمود `physical_page_number` مع فهرس فريد `(book_id, physical_page_number)` في `chapter_pages` لمنع إسناد أي صفحة فيزيائية لفصلين.
  3. الفصل الصارم بين إحداثيات `printed_start_page / printed_end_page` و `physical_start_page / physical_end_page` عبر دالة تحويل واحدة (`calculatePhysicalPage`)، ومنع جمع `lastScannedPage + pageOffset` مرتين، ومقارنة اكتمال الكتاب `maxPhysicalEndPage >= total_pdf_pages` في النظام الفيزيائي.
  4. تحديث حالة الكتاب كاملةً من Supabase (`chapters`, `blueprint`, `last_processed_page`, `page_offset`, `total_pages`) في بداية كل طلب `expand-chapters`، ومسح `chapter_pages` عند استدعاء `page-offset`.

---

#### المشكلة (2): الفشل في تحديد بداية ونهاية كل درس بدقة وتراكم الترحيل (Shifting — مثل ص 56)

- **الأسباب الجذرية:**
  1. **بتر مسح الكتاب والفهرس عند الإنشاء الأولي:** ملفات PDF > 10MB تقرأ `{ first: 35 }` صفحة فقط (`documentParser.ts:216-217`)، وVision OCR يقرأ `1..14` فقط (`server.ts:4571`)، والفهرس البصري يفحص `[2..7]` فقط (`documentParser.ts:512`)؛ لذا تغيب الدروس المتأخرة (مثل ص `51–56`) أو تحصل على نطاقات تقديرية `idx * 8 + 1` (`server.ts:4740-4741`).
  2. **إهمال `ending_text_anchor` وخلط فهارس النصوص في `documentBlueprint.ts:80-83, 146-183, 340-372`:** السكيما تطلب `ending_text_anchor` لكن `locateLessons` لا تقرؤه إطلاقاً! كما تُمرَّر فهارس النص الخام إلى `normalizedDoc.indexOf(...)` وتُعاد فهارس `normalizedDoc` لقص `extractedText` الخام، مما يسبب انزياحاً متراكماً (Shift) يزداد كلما تقدّم الكتاب.
  3. **انفصال نطاق النص عن نطاق الصور وتقييد `lessonSpan` (`server.ts:6885-6908` مقابل `7131-7135` مقابل `7239-7247`):** النص يُستخرج من `matchedLesson.start_page..end_page`، ثم تُلغى تلك الأرقام عند `7133-7134` وتُستبدل بـ `currentResumeCursor` وطول محصور في `[3, 8]`، ثم تُرندر الصور من الأرقام الجديدة! وعند وجود صفحات فواصل وحدات أو دروس أطول من 8 صفحات، ينزاح `currentResumeCursor` للأبد وتنزاح ص `56` (`"أسئلة تقييم الدرس الثاني"`) خارج الدرس الثاني إلى بداية الدرس الثالث (`ص 57–60`).
  4. **اختلال فحص الاكتمال (`server.ts:6799, 7292-7294`)** بسبب مقارنة `resumeStartPage` (المطبوع) مع `total_pdf_pages` (الفيزيائي) بدون `page_offset`، إضافةً إلى أن `AutoAnchor` يبحث ضمن نافذة `[-3, +6]` فقط (`documentParser.ts:881`) فتعجز بمجرد تجاوز الترحيل 6 صفحات.

- **الحل المنطقي المقترح:**
  1. إزالة حد `{ first: 35 }` أثناء فحص الفهرس/العناوين في `parseDocumentBuffer` عبر فحص نصي خفيف لكل صفحة، وتوسيع `extractVisualSyllabusFromToc` لفحص الصفحات `1..12` وآخر `6` صفحات من الملف بحثاً عن الفهرس (`فهرس` / `المحتويات` / `توزيع المنهج`).
  2. **إلغاء الحصر الأعمى `Math.min(8, lessonSpan)` و`currentResumeCursor` (`server.ts:7131-7135`):** إذا كان الدرس مرتبطاً بـ TOC موثق، يجب الحفاظ على مداه الحقيقي حتى لو بلغ 12–14 صفحة (مع تقسيم Vision OCR لدفعتين)، وتوحيد نفس النطاق الفيزيائي لاستخراج النص ورندرة الصور.
  3. **تنفيذ التثبيت البصري للحدود (`Boundary-Aware Optical Anchoring`) أثناء `expand-chapters` قبل الحفظ:** فحص نافذة حول البداية المتوقعة (`[-3, +5]`) لتحديد عنوان الدرس الحالي، وفحص نافذة حول النهاية المتوقعة (`[-2, +6]`) للعثور على **عنوان الدرس التالي** (`nextLesson.lesson_title`) وتثبيت `physEnd = nextLessonStartPhysPage - 1` بحيث تبقى ص `56` (`أسئلة تقييم الدرس الثاني`) داخل الدرس الثاني قبل بداية ص `57` مباشرة.
  4. إصلاح خرائط الإزاحة في `documentBlueprint.ts` بالبحث داخل مصفوفة صفحات مفهرسة برقم الصفحة واستخدام `ending_text_anchor` فعلياً كحد إيقاف.

---

#### المشكلة (3): ضعف مسح صفحات التمارين وأسئلتها وعدم حفظها في `chapter_exercises` / الواجهة

- **الأسباب الجذرية:**
  1. **عطل قاتل في `resolvePageBase64()` (`server.ts:3577-3608` و `8948-8957`):** عند رفع الصفحات إلى Supabase Storage (`persistPageImagesToDisk` في `3539, 3559`) أو استعادتها من `chapter_pages` (`7864`)، تصبح `page.dataUrl` رابطاً سحابياً `https://...`. لكن `resolvePageBase64` يدعم فقط `data:image/...` و `/api/page-cache/...` ويفتقر كلياً لجلب روابط `http(s)://` أو العودة لـ `PAGE_CACHE_DIR`، **فيُرجع `null` دائماً!** كما أن `lessonContext` (`8959`) **لا يُضاف أصلاً إلى `promptText`**. وبالتالي يتلقى Gemini Vision طلباً بلا صور وبلا نص فيرجع `[]` أو أسئلة مختلقة.
  2. **فشل `classifyPageType()` مع ملفات PDF الممسوحة/المعكوسة ونقص أنماط الكيمياء/الرياضيات (`documentParser.ts:629-745, 1022-1061`):** عند فشل `pdfParser.getText()` أو انعكاس الحروف العربية، يرجع `classifyPageType("")` قيمة `'study'` فوراً (`668-670`). كما تُمرَّر `pageHeading = undefined` (`1056`) وتغيب أنماط مثل `أسئلة تقييم`، `زن المعادلات`، `اكتب المعادلات`، `احسب`، `أوجد`، ودوائر الاختيارات `أ ب ج د`.
  3. **غياب عمود `page_type` في `chapter_pages` (`RAW_SUPABASE_SCHEMA.md:469-484` و`server.ts:3545, 7862-7866`):** تضيع علامة `pageType: 'exercise'` عند أي إعادة بناء من Supabase أو القرص (ولهذا اختفى الشريط الكهرماني في لقطة ص `56`).
  4. **الاحتياط الخطير `allPages.slice(1)` (`server.ts:8819-8828`):** عند غياب صفحات موسومة بـ `'exercise'`، يُرسل الكود جميع صفحات الشرح (عدا الأولى) إلى مستخرج التمارين!
  5. **عدم استخراج `chapter_exercises` أثناء الإنشاء/الاستكمال + تكرار الصفوف:** مسارات الإنشاء والاستكمال و`upload-exercise-sheet` (`8496-8504`) تكتب في `books.chapters` JSONB فقط، و`chapter_exercises` يفتقر لقيد `UNIQUE` فتتكرر الصفوف عند `force=true` (`8893, 9025`).
  6. **تشتت الواجهة وعطل زر الانتقال:** تُفتح `QuizSection` افتراضياً (`BookDetailsRoute.tsx:1686-1752`) بينما يُدفن `AuthenticExerciseBank` في التبويب الفرعي الثالث `sandbox`، وزر الشريط الكهرماني (`AuthenticBookletViewer.tsx:268-275`) يبحث عن `button[title*="أنشطة"]` غير الموجود في `BookDetailsRoute.tsx:1252-1260`.

- **الحل المنطقي المقترح:**
  1. **إصلاح `resolvePageBase64()` فوراً:** فحص `PAGE_CACHE_DIR` المحلي أولاً ثم دعم `fetch(url)` لروابط `https://` وتحويلها إلى Base64، مع حقن `lessonContext` فعلياً في `promptText` (`server.ts:8959`).
  2. **إضافة `page_type TEXT DEFAULT 'study'` إلى `chapter_pages`** وحفظها وإعادتها في `3545` و`7862`؛ وفي `renderPdfPagesToImages` (`documentParser.ts:1055`) تشغيل مصنف رؤية سريع (thumbnail batch على `gemini-3.5-flash-lite` أو `gemini-3.1-flash-lite`) متى فشل استخراج النص العربي، وتوسيع `classifyPageType()` بأنماط `أسئلة تقييم` و`زن المعادلات` و`اكتب المعادلات` و`احسب` و`أوجد`.
  3. **إلغاء احتياط `allPages.slice(1)` (`server.ts:8819`)** واستبداله بفحص بصري لآخر 2–3 صفحات من الفصل أو الاستخراج من `exerciseText`.
  4. **تفعيل الاستخراج التلقائي للتمارين وحفظها في `chapter_exercises`** بعد رندرة صفحات كل فصل أثناء الاستكمال وأثناء `upload-exercise-sheet`، مع إضافة قيد فريد أو حذف-ثم-إدراج حسب `(book_id, chapter_id, page_source)`.
  5. **توحيد واجهة التمارين:** تمرير دالة React (`onOpenExerciseBank`) بدلاً من `document.querySelector` المعطوب في `AuthenticBookletViewer.tsx:268`، وإبراز `AuthenticExerciseBank` مباشرة تحت مسمى `"بنك تمارين المذكرة"`.

---

#### المشكلة (4): تكرار مواضيع الشرح عبر الدروس المتتالية (الأول -> الثاني -> الثالث)

- **الحكم التحقيقي القاطع:** تكرار الشرح **ليس ناتجاً عن ترحيل الصفحات فقط**، بل هو نتيجة **تضافر سببين مستقلين**: **(أ) تداخل شرائح النصوص والصفحات** + **(ب) عيوب مستقلة في هندسة البرومبت والسياق الاحتياطي**.

- **الأسباب الجذرية:**
  1. **تداخل نصي بنسبة 83% في `Auto-Discovery` (`server.ts:6928-6945`):** عند فراغ `pendingLessons`، يحسب الكود `startChar = currentChapters.length * 2500` ويقص `15000` حرفاً! فيتلقى الدرس 1 `[0..15000]`، والدرس 2 `[2500..17500]`، والدرس 3 `[5000..20000]` — أي **12,500 حرفاً متطابقاً** في كل خطوة!
  2. **التداخل النسبي في `documentBlueprint.ts:347-380`:** عند فشل مطابقة العنوان، يسقط `monotonicCursor` إلى تقسيم نسبي لنص مبتور أصلاً (14 صفحة Vision أو 35 صفحة `pdf-parse`) فتتكرر افتتاحيات الوحدة في الدروس المتتالية.
  3. **انعدام الذاكرة الاستبعادية (`Covered-Topics Exclusion`) في جميع برومبتات الشرح:** لا `buildGroundedBatchPrompt()` (`groundedLessonBuilder.ts:8-18`) ولا `generateFaithfulLessonContent()` (`server.ts:4142-4150`) ولا `buildInteractiveExplanationPrompt()` (`interactiveExplanationV2.ts:40-50`) تستقبل قائمة `previousChapters` / `alreadyCoveredTopics` / `nextLessonTitle`. الأسوأ أن `generateFaithfulLessonContent` تعمل بالتوازي (`Promise.all` في `4912` و`7045`) وتكتب فوق `ch.content` (`4960`, `7093`) بمعزل تام عن الدروس السابقة واللاحقة.
  4. **الاحتياط العام عند فراغ `rawSlice` (`server.ts:4158-4172, 6970-6991`):** إذا فرغ النص المستخرج أو نفد، يأخذ النموذج اسم الكتاب والفصل العام فقط، ويأخذ `syntheticLesson` عنواناً عاماً (`"${book.title} - الدرس ${nextOrder}"`) مع `sub_topics` عامة، فيعيد النموذج نفس المقدمة المنهجية للدرس الأول والثاني والثالث.
  5. **القالب الخماسي الثابت وتحيز الأمثلة في `interactiveExplanationV2.ts:407-622`:** كل درس يولد حوار كريم وفرح بمعزل عن غيره مع مثال فيزيائي/وحدات قياس ثابت في البرومبت (`553-605`).
  6. **البتر المبكر في `separateStudyAndExerciseText()` (`documentBlueprint.ts:520-528`):** يقطع `studyText` عند أول ظهور لكلمة `تدريب` أو `اختبر نفسك` في منتصف الدرس، مما يحرم `generateFaithfulLessonContent` من بقية مفاهيم الدرس ويدفعه لتكرار أساسيات بداية الوحدة.

- **الحل المنطقي المقترح:**
  1. إلغاء القص المتداخل (`* 2500` بطول `15000`) في `server.ts:6929-6945` واستبداله بتقسيم دلالي غير متداخل (`nextStartChar = previousChapterEndChar` عند حدود العناوين بتداخل `0` أو `<= 200` حرف).
  2. تعديل `separateStudyAndExerciseText()` (`documentBlueprint.ts:515-549`) لقص كتل التمارين **الختامية** فقط (أو الفصل صفحة بصفحة عبر `classifyPageType`) دون بتر الدرس عند تدريبات المنتصف.
  3. تمرير `coveredTopicsOutline` (عناوين ومفاهيم الدروس السابقة) و`nextLessonTitle` إلى جميع دوال الشرح (`buildGroundedBatchPrompt`, `generateFaithfulLessonContent`, `buildInteractiveExplanationPrompt`) مع قاعدة استبعاد صارمة تمنع إعادة شرح المفاهيم المغطاة مسبقاً وتُحظر التوليد العام عند فراغ `rawSlice` دون وجود `sub_topics` حصرية للدرس.

---

## الجزء الثاني — (R3): تحليل وحلول مشاهد فيديو `explainroo/` والنص السفلي المتزامن

### 2.1 ملخص معمارية `explainroo/` في المشروع

- **واجهة الاستوديو:** `src/components/interactive/ExplainrooStudioView.tsx:15-845` (تُعرض من `BookDetailsRoute.tsx:26,424,1264,2078`)، وتختار `aspectRatio` (`16:9` / `9:16`)، والسمة (`paper | chalk | midnight | clean`)، والموسيقى (`warm | calm | upbeat | tech | none`)، ونوع الشرح (`shakhbata | masterclass | exercises | concepts | reels`)، وهوية المعلم، وترسل إلى `POST /api/explainroo/generate-lesson-video` (`server.ts:3237`) أو `batch-generate-book` (`server.ts:3428`). *(ملاحظة: `VideoSection.tsx` مخصص فقط لروابط يوتيوب خارجية ولا يستدعي `explainroo/`).*
- **المولّد الخلفي (`server.ts:2018-3234` — `generateLessonVideoCore`):** يستدعي Gemini عبر `DEFAULT_GEMINI_MODELS` لإنشاء JSON المشاهد، ثم يُركّب ملف `scenes.js` (`2599-2963`) و`video.json` (`2500-2525`)، ثم يولّد الصوت عبر Google Cloud TTS `ar-XA-Chirp3-HD-*` (`3026`, `5917-5936`) بمقاطع `<= 450` حرفاً، ثم يشغل `node bin/explainroo.js render` (`3110-3126`) عبر Playwright Chromium (`workers <= 2`) وFFmpeg `libx264` (`explainroo/src/render.js`, `ffmpeg.js`) مع موسيقى ومؤثرات JS إجرائية (`explainroo/engine/audio/soundtrack.js`).

### 2.2 السبب الجذري لغياب الصور والرسومات التوضيحية (`file:line`)

المفاجأة التقنية الحاسمة هي أن **محرك `explainroo/` يمتلك بالفعل قدرات رسم وصور متكاملة في `explainroo/engine/stage.js` و`explainroo/src/images.js`:**
- `s.image(src, o)` (`stage.js:1183-1289` + `runtime.js:52-67`): يعرض PNG/JPG/WebP/SVG من `assets/` مع إطارات (`card`, `browser`, `phone`) و`kenburns`.
- `s.path(d, o)` (`stage.js:948-969` + `pen.js:83-210`): رسم مسارات SVG يدوية بـ `Rough.js` مع حركة الرسم التدريجي.
- `s.draw(o, fn)` (`stage.js:606-619`): رسم حر على Canvas2D (مطبّق فعلياً في `explainroo/examples/circle-area/scenes.js`).
- رسوم بيانية مدمجة: `s.bars()`, `s.lineChart()`, `s.pie()` (`stage.js:1444-1655`)، و`1,800+` أيقونة Lucide (`stage.js:1133-1181`).
- توليد صور AI جاهز في `explainroo/src/images.js:10-141` عبر OpenRouter (`google/gemini-3.1-flash-image` / `openai/gpt-5.4-image-2`).

**سبب اقتصار الفيديوهات الحالية على نصوص وصناديق متحركة يعود 100% إلى طبقة التنسيق في `server.ts`:**
1. **حصر البرومبت والسكيما في النصوص والرموز الصغيرة (`server.ts:2103-2306`):** يقصر `generateLessonVideoCore` طلب Gemini على `allowedBuiltinIcons` (32 اسم أيقونة Lucide فقط في `2103`) وحقول `heading`, `layoutType`, `mathFormula`, `boxes: [{ label, icon, color }]`, `heroNumber` — مع **صفر حقول** لـ `imagePrompt` أو `svgPaths` أو `doodleId` أو `chartData` أو `sourcePageNumber`.
2. **مخطط `EXPLAINROO_SHAKHBATA_BLUEPRINT.md:135-215` غير مُنفذ:** ملف `explainroo/engine/doodles.json` ودالة `s.doodle()` لم يُبنَيا أصلاً في الكود (`Test-Path explainroo\engine\doodles.json` -> `False`).
3. **مولّد `scenes.js` لا يُصدر سوى بطاقات نصوص (`server.ts:2599-2963`):** حتى قالب `doodle_story` (`2721-2755`) لا يرسم سوى صندوقين `s.box()` بأيقونة صغيرة 38px! ولا يوجد أي استدعاء لـ `s.image` أو `s.path` أو `s.draw` أو `s.bars`/`s.lineChart`/`s.pie` (وهو ما يظهر حرفياً في `explainroo/projects/ch-26063f08-.../scenes.js:1-62`، مع تسرب نص برومبت في `scene1` السطر `4`).
4. **عدم استدعاء `images.js` أو صور الكتاب:** `server.ts` لا يستورد `explainroo/src/images.js` ولا يستخدم صور صفحات المذكرة المرفوعة.

### 2.3 الحل المنطقي لإضافة الرسومات والصور التوضيحية (استراتيجية هجينة من 3 مستويات)

1. **المستوى أ (مجاني فوري — `$0` تكلفة إضافية): مكتبة متجهات يدوية `doodles.json` + `s.doodle()` + رسوم إجرائية (`Diagrams/Charts`):**
   - تنفيذ تصميم `EXPLAINROO_SHAKHBATA_BLUEPRINT.md` بإضافة `explainroo/engine/doodles.json` (40–60 رسماً تعليمياً متعدد المسارات في نطاق `0..100` مثل `atom_orbit`, `beaker_reaction`, `balance_scale`, `dna_helix`, `circuit_bulb`, `rocket_force`, `student_thinking`, `exam_trap_warning`) ودالة `s.doodle(name, o)` المبنية على `Pen.draw` و`Rough.js`.
   - تمكين Gemini من إرجاع مواصفات رسوم إجرائية (`diagramType`: `number_line`, `fraction_bar`, `coordinate_grid`, `force_vectors`, `venn_2`, `cycle_loop`) وبيانات الرسوم البيانية (`s.bars`, `s.lineChart`, `s.pie`).
2. **المستوى ب (`$0` تكلفة إضافية — أعلى مطابقة للمنهج): إعادة استخدام أشكال وصفحات الكتاب المرجعي:**
   - ربط المشهد بصورة صفحة المذكرة عالية الدقة من `chapter_pages` (مثل رسم ميزان الكيمياء في ص `51`) وعرضها عبر `s.image('assets/page_X.png', { frame: 'card', fit: 'contain', kenburns: true })`.
3. **المستوى ج (انتقائي 2–4 مشاهد رئيسية/فيديو): صور توضيحية بالذكاء الاصطناعي (`s.image`):**
   - توليد 2–4 صور فقط لمشاهد `doodle_story` و`concept_hero` عبر Gemini Image API المباشر (`gemini-3.1-flash-image` / `gemini-2.5-flash-image`) أو `explainroo/src/images.js`، بأسلوب سبورة بيضاء نظيف بدون نصوص مدمجة داخل الصورة (لمنع تشويه الحروف العربية)، مع إعادة تصميم القالب في `server.ts:2599-2963` ليصبح **تخطيطاً مقسوماً (Split-Frame)**: الرسم التوضيحي يحتل 55–65% من الشاشة والعناوين الموجزة (2–4 كلمات) مع المعادلات تحتل الجانب الآخر بتزامن `[#m1..#m4]`.

---

### 2.4 تقييم الجدوى وخطة التنفيذ للنص السفلي المتزامن كلمةً بكلمة (Bottom Word-Highlighted Captions)

- **حكم الجدوى الواضح:** **عملي ومجدي وموصى بتضمينه (Practical — تعقيد منخفض إلى متوسط، ~1–2 يوم عمل)**؛ والسبب الحاسم أن **المحرك التحتي موجود ومبني مسبقاً في `explainroo/`!**
  - `explainroo/engine/runtime.js:108, 379-382` و `explainroo/engine/captions.js:83-131` (`drawCaptions`) ينفذان فعلياً شريط الترجمة السفلي وتقسيم الجمل (`buildPhrases`) وتلوين الكلمة النشطة (`T >= w.start ? theme.caption.active : theme.caption.fg` في السطر `125`) مع دعم ألوان `caption` في جميع السمات الست (`themes.js`) وحجز المنطقة الآمنة تلقائياً في `layout.js:15-61` لتفادي تداخل الكاميرا والنصوص، إضافةً لتصدير `.srt`/`.vtt` في `subtitles.js`.

- **العوائق الثلاثة الحالية التي تُصلحها خطة التنفيذ المنطقية من 4 خطوات:**
  1. **الخطوة 1 — إصلاح اتجاه الكلمات العربية RTL في `explainroo/engine/captions.js:119-128`:**
     - السطور `119-128` ترسم الكلمات حالياً من اليسار لليمين (`x += widths[i] + space`) مما يعكس ترتيب الجملة العربية! في المقابل، `explainroo/engine/text.js:65-76` يحوي بالفعل دالة الكشف عن العربية (`arabicRegex`) والترتيب العكسي من اليمين لليسار (`curX -= w.w`). يجب تطبيق نفس منطق `isRtl` داخل `drawCaptions` في `captions.js:119-128` مع ضمان استخدام خط `Cairo`.
  2. **الخطوة 2 — استبدال التوقيت الخطي الوهمي بتوقيت حقيقي للكلمات (`server.ts:3026-3100`):**
     - حالياً يولّد `server.ts:3056-3062` توقيتاً متساوياً اصطناعياً (`(idx / words.length) * duration` — نحو 0.57 ثانية لكل كلمة كما ثبت في `build/voice/scene1.json:4-80`) لأن Google TTS REST `v1/text:synthesize` (`5917-5936`) لا يعيد توقيت الكلمات بصيغة MP3.
     - **الخيار أ (الأدق — `$0` تكلفة API):** تفعيل Whisper المحلي الموجود أصلاً في `explainroo/src/models.js:9, 94-103` (`onnx-community/whisper-small_timestamped` يدعم `'ar'`) مع تضمين `@huggingface/transformers` في `explainroo/package.json` وتحديث `normWord()` في `explainroo/src/script.js:19-27` لحذف التشكيل العربي (`\u064B-\u065F`, `\u0670`) وتوحيد الألف والتاء المربوطة قبل استدعاء `alignWords()` (`align.js:201`). *(ملاحظة ذاكرة Cloud Run: تشغيل Whisper متسلسلاً قبل إطلاق عمال Chromium يمنع استنفاد الـ RAM).*
     - **الخيار ب (الأخف وزناً — `$0` RAM/CPU إضافي):** بما أن `server.ts:5888-5936` يقطع النص بالفعل إلى جمل فرعية `<= 130` حرفاً، يتم قياس مدة كل مقطع صوتي بدقة عبر `ffprobe` وتوزيع زمن الكلمات داخل كل جملة فرعية **بوزن عدد الحروف غير المشكّلة + أوزان وقفات علامات الترقيم** (بدلاً من القسمة المتساوية على المشهد كله).
  3. **الخطوة 3 — تفعيل `captions: true` وإزاحة شعار المعلم عن المنطقة السفلية (`server.ts:2505, 2956-2958`):**
     - تغيير `captions: false` في `server.ts:2505` إلى `true` (أو خيار مُفعل افتراضياً في `ExplainrooStudioView.tsx`).
     - نقل `teacherBrandText` من أسفل الشاشة (`y: 1025` في 16:9 و`y: 1830` في 9:16، حيث يتصادم مباشرة مع `captionArea` في `layout.js:43-47`) إلى أعلى الشاشة (`y: 52` / `72`) أو استخدام خاصية `watermark` المدعومة في `runtime.js:383-416`.
  4. **الخطوة 4 — التحقق:** تشغيل `explainroo check` (لفحص عدم دخول أي عنصر في `captionBand`) و`explainroo still` على مشاهد عربية للتأكد من صحة الترتيب اليميني (RTL) ودقة التظليل الفوري للكلمة المنطوقة.
