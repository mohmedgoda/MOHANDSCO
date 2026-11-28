# مراجعة GitHub Pages لمعاينة مهندسكو المعزولة

المراجعة: **28 نوفمبر 2026**. مصدر المقارنة: `391f33bbe88142b17000ef072f8e141ef34ca8b4`. لم يُعد بحث توافق 100/27/13. هذه مراجعة استضافة لخرج UI معزول، وليست اختبارًا للمحرك أو تصريحًا بتوزيع الثنائيات.

**النتيجة:** GitHub Pages مناسب تقنيًا لاختبار الواجهة الثابتة المعزولة **بعد تكييف مسارات project-site وسياسات الحماية في الخرج المولد**. خرج Cloudflare الحالي لا يُعد جاهزًا تلقائيًا لذلك. النشر ورابطه وPS4 الفعلي ما زالوا غير متحققين بواسطة هذه المراجعة. لا يلزم تغيير `main` أو الفرع الافتراضي أو custom domain، ولا مس إنتاج Cloudflare.

## 1. Project site والمسارات

تفرق وثائق GitHub بين موقع المستخدم وموقع المشروع؛ المشروع يعيش افتراضيًا تحت اسم المستودع في عنوان الموقع. لذلك المسار المتوقع لهذا المستودع هو `/MOHANDSCO/`، وليس `/`. العنوان الافتراضي المتوقع هو `https://mohmedgoda.github.io/MOHANDSCO/`، **وهو توقع بنيوي وليس رابط نشر تم التحقق منه**. استخدم `html_url` الفعلي وإعادة التوجيه المرصودة من API بعد النشر؛ إعداد نطاق سابق للحساب قد يؤثر في العنوان. [أنواع مواقع Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).

في source المحدد، `mohandsco/device.js` ينتج مسارات تبدأ بـ`/g2all/`، و`mohandsco/identity.js` يحتوي روابط للرئيسية `/` وأصول `/mohandsco/`. هذه تذهب إلى جذر نطاق المستخدم عند project site وتفقد `/MOHANDSCO/`. روابط CSS النسبية تُفسر نسبة إلى ملف CSS، وليست كلها بحاجة إلى نفس الاستبدال.

يلزم adapter للخرج فقط يعالج HTML وCSS وJavaScript المملوك للطبقة، وروابط الرئيسية، والصفحات الفرعية، والصور والخطوط و404. لا يكفي إضافة `<base>` لإصلاح المسارات التي تبدأ بـ`/`. احتفظ بحالة الأحرف الفعلية؛ لا تعدل صور الهوية أو الخطوط أو مصدر الشحن لعلاج مسار استضافة. سجل hashes الخرج المتحول منفصلة عن source بدل ادعاء تطابق ملفات عُدلت مساراتها.

## 2. إنشاء Pages من فرع خرج قائم

توثق REST الرسمية `POST /repos/{owner}/{repo}/pages` مع `source.branch` و`source.path`؛ المساران المدعومان هما `/` و`/docs`. للخرج المطلوب، `source.path` هو **`/`** ولا يحتوي اسم المشروع. يجب أن يكون فرع الخرج موجودًا ويحتوي `index.html` في جذر شجرته، ولا يستلزم جعله الفرع الافتراضي. طلب توثيقي فقط:

```json
{
  "build_type": "legacy",
  "source": {
    "branch": "<existing-output-branch>",
    "path": "/"
  }
}
```

لا يُرسل `cname` ولا يُغير نطاق قائم. افحص `GET /repos/{owner}/{repo}/pages` أولًا؛ وجود إعداد قائم يحتاج مراجعة قبل تغييره، وليس إنشاءً أعمى. أظهرت صفحة REST الحالية متطلبات fine-grained: **Pages write وAdministration write** لإنشاء الموقع؛ صلاحية Git push وحدها لا تثبت امتلاك إدارة Pages. لم تُختبر صلاحيات الحساب هنا ولم يُرسل أي طلب كتابة. [REST Pages](https://docs.github.com/en/rest/pages/pages)، [مصدر النشر](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

استخدم فرعًا مخصصًا **بشجرة خرج allowlist فقط**. رفع الشجرة الكاملة للـfork سيضع المكونات الموروثة في نطاق النشر أيضًا؛ تسمية الفرع preview لا تعزل محتواه تلقائيًا. أضف `.nojekyll` للخرج الثابت المبني خارجيًا، وأبقِ `index.html` بحالة الأحرف الصحيحة. [إنشاء موقع ثابت](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).

## 3. MIME وCache وResponse headers

وثائق GitHub تصرح بأن Pages يختار MIME من الامتداد ولا يتيح تعيينه لكل ملف/مستودع. لا يمكن إذن افتراض إمكانية إصلاح نوع استجابة خاطئ بملف إعداد مشروع؛ افحص HTML/CSS/JS وWOFF والصور فعليًا بعد النشر. [وثيقة الإنشاء وMIME](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).

فحص HEAD خامل للموقع الأصلي على GitHub Pages في تاريخ المراجعة رصد:

| مورد GamerHack الأصلي | الحالة | Content-Type | Cache-Control |
|---|---|---|---|
| `/g2all/css.manifest` | 200 | `text/cache-manifest` | `max-age=600` |
| `/style.css` | 200 | `text/css; charset=utf-8` | `max-age=600` |
| `/g2all/index.html` | 200 | `text/html; charset=utf-8` | `max-age=600` |

هذه استجابات موقع **GamerHack الأصلي فقط**؛ لا تثبت نوع ملفات مرشح مهندسكو أو مدة تخزينه. لم تُجلب أجسام هذه الموارد أو أي binary في فحص HEAD. تفاصيل الوقت والرؤوس في `sources.json`.

لم أجد واجهة مدعومة لتعيين response headers مخصصة في إعدادات Pages/REST الرسمية المفحوصة. ملف `_headers` في خرج `build-ui-preview.py` مخصص حاليًا لسياسات Cloudflare؛ **لا يجوز الاعتماد على تطبيقه في GitHub Pages**، ولا الادعاء باستمرار `no-store` أو X-Frame-Options أو CSP-header منه. مدة 600 ثانية المرصودة ليست إعدادًا يملكه مشروعنا هنا. حافظ على versioned assets/checksums واختبر التحديث، ولا تعطِ وعدًا أن reload يتجاوز كل cache.

## 4. حماية المعاينة دون اعتماد على Cloudflare headers

المُنشئ الحالي يعزل المحرك فعليًا: يحذف سكربتاته ومعالجاته وmanifest والـembeds من النسخ المولدة، يعطل أدوات المصدر، ولا ينسخ الثنائيات/العمال/Service Worker. **هذا الحذف وallowlist هما الأساس**؛ لا تعوضهما سياسة رأس قد لا تُطبق.

يمكن إضافة CSP مبكرة عبر `meta http-equiv` إلى HTML المعاينة المولد مع اختبار متصفح فعلي. لكنها ليست بديلًا مكافئًا لكل response header: `frame-ancestors` و`sandbox` و`report-uri` لا تدعمها meta حسب CSP3، وReport-Only ليس مدعومًا بهذه الطريقة. لا تدّع تطبيق X-Frame-Options أو منع framing من meta. دعم PS4 القديم لهذه التوجيهات ليس مؤكدًا باختبار Chromium. [CSP3 الرسمية، تسليم meta](https://www.w3.org/TR/CSP3/#meta-element).

لا يتغير محرك الشحن ولا تُضاف إليه CSP أو تحويلات من المعاينة. اختبر أن أي URL غير موجود يعيد 404 حقيقيًا؛ لا تستخدم fallback يخفي غياب ملفات المحرك. احتفظ بإشعار UI-only واضح، وبالرسائل الأصلية والحقوق في العرض المعزول.

## 5. AppCache والـoffline

إمكان تقديم `.manifest` بنوع صحيح لا يثبت وجود Application Cache في المتصفح ولا نجاح التثبيت أو التشغيل. أزال Chromium دعم AppCache؛ توثق جهة Chrome انتهاء التجربة الخاصة في أكتوبر 2021. ذلك لا يثبت حالة API داخل WebKit جهاز PS4، ولا ينبغي محاكاة وجودها أو استنتاجه من user agent. [إرشاد جهة Chrome](https://web.dev/articles/appcache-removal).

خرج UI المعزول المقصود **يحذف manifest attributes ولا يشمل manifests أو payloads أصلًا**. لذلك يمكن أن يختبر تحميل الواجهة والتنقل فقط، ولا يختبر cache المصدر أو offline GoldHEN. لا تُعد manifest يشير إلى ثنائيات مستبعدة لمجرد إظهار اكتمال ظاهري. AppCache للمصدر، إن اختُبر لاحقًا ضمن نطاق آخر، يحتاج تحقق موارد وأحداث ومكوث/إعادة فتح على PS4؛ نتيجة تحميل HTML لا تحل محله.

## 6. حقوق التوزيع وسياسة المنصة

تظل النتيجة المحددة في `reports/mohandsco/deployment/LICENSING_REFRESH.md` قائمة: استضافة fork/kود على GitHub لا تُعتبر تلقائيًا clearance لنشر كل الملفات عبر موقع Pages. نشر HTML/JS/صور كصفحة عامة فعل توزيع/عرض مختلف عن مجرد حفظ patch، حتى وإن كانت الخدمة من GitHub. ولا يستنتج من ذلك منع شامل لنشر طبقتنا المستقلة. احصر branch-output في UI المأذون، إشعارات Cairo/OFL والحقوق، ولا تضع ثنائيات المحرك فيه. الصفحات الثابتة المشتقة من المصدر يجب نسبتها بوضوح؛ ليست كلها عملًا جديدًا من الصفر. [شروط المحتوى](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#d-user-generated-content)، [دليل التراخيص](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).

Pages خدمة من GitHub؛ لا تصفها ببساطة بأنها خارج منصة GitHub مثل Cloudflare، ولا تنقل استنتاج Cloudflare إليها حرفيًا. النتيجة المحددة هنا أن صلاحية fork وحدها لا تكفي في هذه المراجعة لتزكية حقوق كل مؤلف/مكون وثنائي؛ ليست النتيجة حظرًا مثبتًا لاستعمال Pages أو نشر UI المأذون.

توجد **سياسة فعلية مخصوصة لـPages**: الخدمة ليست استضافة مجانية لتشغيل online business/ecommerce أو موقع هدفه الأساسي المعاملات التجارية أو commercial SaaS. معاينة فنية معزولة للمشروع ليست تلقائيًا نفس الحالة؛ لكن وجود لوحة الخدمات وأرقام التواصل لا يجعل Pages بديل إنتاج تجاري مصرحًا به دون مراجعة الغرض. هذا حد منصة محدد، وليس حكمًا بأن كل branding تجاري ممنوع. وتوجد حدود مثل موقع منشور حتى 1GB وحد بناء 10 دقائق وحد bandwidth إرشادي؛ هذه المعاينة الصغيرة ليست مبررًا لتجاوزها. [حدود وسياسة Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## 7. بوابة تحقق الاستضافة

قبل وصف المعاينة بأنها منشورة ومختبرة:

1. راجع شجرة فرع الخرج: UI-only، بلا محرك أو BIN/ELF أو AppCache/Service Worker أو secrets أو CNAME، مع `.nojekyll` وإشعار عدم التشغيل.
2. أصلح basepath في الخرج؛ اختبر الرئيسية والصفحات الفرعية والعودة و404 تحت `/MOHANDSCO/`، وليس على جذر localhost فقط.
3. أثبت حفظ hashes الصور والخطوط وإشعار OFL، وأعد فحص quarantine ومنع طلب أي محرك/طرف خارجي تشغيلي.
4. بعد الإذن والإنشاء، احتفظ بـ`html_url` وحالة build الفعلية وcommit فرع الخرج؛ لا تختلق رابطًا أو تعتبر استجابة إنشاء 201 دليل اكتمال build.
5. اختبر MIME والرؤوس وCSP-meta المتاحة والـcache والروابط على **العنوان الفعلي**. سجل ما لا تتيحه Pages بدل ادعاء تكافؤ `_headers`.
6. افصل اختبار Chrome/WebKit المكتبي عن PS4؛ القبول المادي للعرض واليد وإعادة الفتح ما زال مطلوبًا. تشغيل GoldHEN غير متاح في هذه المعاينة، فلا تضع له PASS.

لم تنفذ هذه المراجعة API writes أو Git push أو deploy، ولم تغير الفرع الافتراضي أو custom domain أو `main` أو إنتاج Cloudflare. كُتب هذا التقرير و`sources.json` فقط.
