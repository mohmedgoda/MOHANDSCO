# التوافق — متصفح فقط (تحديث 28 تشرين الثاني/نوفمبر 2026)

## القاعدة

واجهة مهندسكو تعرض فقط طرقًا موثقة للمتصفح فقط، ولا تقدم أي طريقة تحتاج USB أو Ethernet أو Blu-ray على أنها «متصفح فقط». التنقل إلى مسار لا يعني نجاح التشغيل على الجهاز؛ عدد عمليات GoldHEN المثبتة ماديًا لهذا الفرع: 0، وسلوك PS4 غير مؤكد حتى اختبار حقيقي.

## حالة 9.00 — المشكلة المؤكدة والحل

- المشكلة: اختُبر الموقع على PS4 حقيقي بإصدار 9.00 وظهرت رسالة USB. السبب أن `mohandsco/device.js` كان يوجّه 9.00 إلى `/900goldhen/index.html`، وهو مضيف pOOBs4 القديم.
- pOOBs4 (ChendoChap/pOOBs4): يبدأ من المتصفح لكنه يتطلب قرص USB منسقًا exFAT ويطلب إدخاله أثناء التشغيل — لذلك ليس متصفحًا فقط، ولم يعد هذا المسار يُعرض.
- الحل: أُعيد توجيه 9.00 في `device.js` إلى `/g2all/index.html`، أي مسار PSFree/Lapse من المتصفح فقط (انظر الجدول). لم يُختبر هذا المسار الجديد على جهاز حقيقي بعد.

## الجدول المحسوم

| الإصدارات | التصنيف | الطريقة | المصدر |
|---|---|---|---|
| 5.05، 5.07 | متصفح فقط | WebKit | GamerHack 505 / Sleirsgoevy ps4jb |
| 6.72 | متصفح فقط | WebKit | GamerHack 672goldhen / Sleirsgoevy ps4jb |
| 7.00، 7.01، 7.02، 7.50، 7.51، 7.55 | متصفح فقط | PSFree/Lapse | Al-Azif/psfree-lapse — سلسلة المتصفح المدعومة والمختبرة 7.00-9.60؛ g2all/700 (700/alert.js هو PSFree) |
| 8.00، 8.01، 8.03، 8.50، 8.52 | متصفح فقط | PSFree/Lapse | Al-Azif/psfree-lapse (نطاق PSFree 6.00-9.60، وLapse 7.00-9.60)؛ g2all/700 |
| 9.00 | متصفح فقط | PSFree/Lapse | Al-Azif/psfree-lapse (7.00-9.60)؛ g2all/900 (900/alert.js هو PSFree). مسار pOOBs4/USB السابق أُلغي من الواجهة. |
| 9.03، 9.04، 9.50، 9.51، 9.60 | متصفح فقط | PSFree/Lapse | Al-Azif/psfree-lapse (7.00-9.60)؛ g2all/900 |
| 10.00، 10.50، 11.00، 11.02 | متصفح فقط | Lapse | سلسلة GamerHack/g2all في المستودع: g2all/css/main.js تحمّل ps4/userland.js (WebKit) ثم ps4/lapse.js ثم GoldHEN. لم يؤكدها Al-Azif/psfree-lapse الذي يدعم حتى 9.60 فقط، ولم تُختبر على جهاز حقيقي. |
| 11.50، 11.52 | متصفح فقط | Lapse | سلسلة GamerHack/g2all في المستودع: g2all/slopkit (chain_lapse.js). نطاق ثغرة Lapse حتى 12.02. لم تُختبر على جهاز حقيقي. |
| 12.00، 12.02 | متصفح فقط | afterglow | well0nez/afterglow-web (WebKit + ثغرة نواة APM UaF، ليست Lapse)؛ سلسلة المستودع g2all/slopkit (jb.js / patches/1200.bin و1202.bin). إزاحات 12.00 في المستودع مكتوب عليها UNTESTED-on-hardware. لم تُختبر على جهاز حقيقي. |
| 12.50، 12.52 | متصفح فقط | afterglow | well0nez/afterglow-web (WebKit + ثغرة نواة APM UaF، ليست Lapse)؛ سلسلة المستودع g2all/slopkit (jb.js / patches/1250.bin و1252.bin). إزاحات النواة في ملف الإزاحات STILL-UNVERIFIED لـ12.50، و12.52 مكتوب عليها UNTESTED-on-hardware. لم تُختبر على جهاز حقيقي. |
| 13.00، 13.02، 13.04 | متصفح فقط | afterglow | well0nez/afterglow-web (WebKit + ثغرة نواة APM UaF، ليست Lapse)؛ سلسلة المستودع g2all/slopkit (jb.js / patches/1300.bin و1302.bin و1304.bin). ملف الإزاحات يدّعي 663-JB-PROVEN-on-hw لـ13.00 و663-JB+KPATCH-PROVEN-on-hw-pass=51 لـ13.02، و13.04 تشارك نواة 13.02. لم يختبرها MOHANDSCO على جهاز حقيقي. |
| 13.50، 13.52 | متصفح فقط | afterglow | well0nez/afterglow-web (WebKit + ثغرة نواة APM UaF، ليست Lapse)؛ سلسلة المستودع g2all/slopkit (jb.js / patches/1350.bin و1352.bin). تصحيح 1350.bin مبني و10/10 ضوابط سلبية ناجحة لكنه UNTESTED-on-hw، وتصحيح 1352.bin موثق 24 موقعًا لكن OFFLINE-ONLY. لم تُختبر على جهاز حقيقي. |
| 14.00، 14.02 | متصفح فقط | afterglow | well0nez/afterglow-web (WebKit + ثغرة نواة APM UaF، ليست Lapse)؛ سلسلة المستودع g2all/slopkit (jb.js / patches/1400.bin و1402.bin). WebKit في 14.00 مطابق لـ13.52، وفي 14.02 موروث من 14.00 وغير مقيس (unmeasured, checked at runtime). لم تُختبر على جهاز حقيقي. |

## طرق بديلة غير معروضة كمتصفح فقط

- PPPwn (TheOfficialFloW/PPPwn): يدعم حتى 11.00 (7.00-11.00) ويتطلب حاسوبًا وكابل Ethernet وPPPoE — ليس المتصفح، لذلك لا يُعرض كطريقة متصفح.
- pOOBs4 لـ 9.00: يتطلب USB (انظر أعلاه) — لم يعد يُعرض.
- PlayStation Vue: ثغرة vue-after-free تدخل عبر تطبيق Vue وليس المتصفح، وتتطلب تثبيت التطبيق وإعادة توقيع حفظ وUSB وحساب PSN — ليست طريقة متصفح.

## ما نفذته الواجهة (28 تشرين الثاني/نوفمبر 2026)

- `mohandsco/device.js`: جدول `methods` لكل من الإصدارات الـ37؛ `classify()` تعيد `method` وحالة `ready` فقط للمتصفح فقط، و`unsupported` لغيرها، ولا تعيد هدف إطلاق لغير المتصفح فقط. 9.00 أُزيل من `special` فأصبح هدفه `/g2all/index.html`.
- بعد التحقق من السلسلة (28 تشرين الثاني/نوفمبر 2026): صُنّفت 12.00–14.02 في `device.js` كمتصفح فقط بطريقة `afterglow` وهدف `/g2all/index.html`، لأن `g2all/index.html` يوجّه 11.50–14.02 إلى `cacheslopkit` و12.00–14.02 إلى `slopkit/jb.js`، و`slopkit/patches/` يحوي ملفات `.bin` لكل من الإصدارات الأحد عشر، و`ps4_offsets.js` يحوي إزاحاتها. وحلّت afterglow محل Lapse لـ12.00 و12.02؛ أما 11.50 و11.52 فبقيتا Lapse عبر `chain_lapse.js`.
- `mohandsco/landing.js`: تسمية `#compat-label` تعرض طريقة الإصدار المكتشف؛ زر «بدء التعديل» معطّل تمامًا عند `unsupported`، وعنوانها «لا توجد طريقة موثقة للمتصفح فقط».
- `mohandsco/landing.css`: تنسيق `.compat` بألوان الواجهة نفسها دون تغيير الهوية.
- لم تُعدَّل محركات التشغيل الأصلية، ولم تُنشأ حمولات جديدة، ولم تُتجاوز أي ضوابط أمان في الجهاز. حقوق GamerHack وGoldHEN وجميع المطورين محفوظة.

## تحفظات afterglow (12.00–14.02)

- afterglow سلسلة مختلفة عن Lapse: WebKit + ثغرة نواة APM UaF، موثقة في well0nez/afterglow-web (https://well0nez.github.io/afterglow-web/ — «PS4 firmware 12.00 – 14.02») وفي PSDevWiki، صفحة Vulnerabilities (§4.1 و§7.1): «Working on PS4 FW 14.00-14.02» و«afterglow… Working on PS4 FWs 13.52-14.02».
- لم يختبر MOHANDSCO أي إصدار من 12.00–14.02 على جهاز حقيقي؛ والواجهة نفسها تعرض «غير مختبر على جهاز حقيقي.» لكل إصدار afterglow. ادعاءات ملف الإزاحات (`g2all/slopkit/ps4_offsets.js`) عن اختبار على الجهاز (مثل 663-JB-PROVEN-on-hw) هي ادعاءات المصدر نفسه، لا تأكيد من MOHANDSCO.
- تحفظات كل إصدار كما في ملف الإزاحات نفسه: 12.00 UNTESTED-on-hardware (WebKit دون اتصال من sprx؛ إزاحات النواة موثقة مقابل kernel_1202.elf)؛ 12.02 UNTESTED-on-hardware (WebKit مطابق لـ12.00)؛ 12.50 إزاحات النواة STILL-UNVERIFIED (bug=poops)؛ 12.52 UNTESTED-on-hardware وتشارك 12.50 (WebKit مفترض مطابق لـ12.50، لا تفريغ وحدات 12.52)؛ 13.02 نواة مقيسة من kernel_1302.elf (16/16) وهي النواة نفسها لـ13.04؛ 13.50 تصحيح 1350.bin مبني و10/10 ضوابط سلبية ناجحة لكنه UNTESTED-on-hw؛ 13.52 تصحيح 1352.bin موثق 24 موقعًا لكن OFFLINE-ONLY؛ 14.02 WebKit غير مقيس (unmeasured, checked at runtime).
- GoldHEN: أحدث إصدار رسمي هو v2.4b18 (28 تشرين الأول/أكتوبر 2024) ويدعم حتى 11.00 فقط؛ و`v2.4b18.14` بناء مجتمعي غير رسمي، وليست إصدارًا رسميًا في قائمة إصدارات GoldHEN. دعم GoldHEN لإصدارٍ ما ليس بحد ذاته نقطة دخول بالمتصفح.
- Poopsploit (12.50–13.00) ما زال يعمل عبر تطبيق PlayStation Vue فقط وليس المتصفح (Vuemony/vue-after-free)، وفوق 13.00 لا جيلبريك بملفات ذلك المستودع؛ و13.50 فأعلى مصحَّحة في ذلك المستودع.

## حدود معروفة

- 10.01 و10.70 و10.71 ليست في قائمة `device.js`، فلا تُفعّل في الواجهة بمجرد وجودها داخل نطاق رقمي.
- وجود ملف باسم GoldHEN لا يثبت دعم جميع الإصدارات أو تصريح توزيعه.
- المرجع الأصلي المثبت سابقًا: 52edf4c347a407c58880304b9c17d0c4cc6aace0.
