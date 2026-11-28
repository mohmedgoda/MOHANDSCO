/* Own identity only: original messages, globals, callbacks and execution remain unchanged. */
(function(){'use strict';var watchdog=null;
function note(value){var n=document.getElementById('mohandsco-source-note');if(n)n.textContent=value;}
function badge(){var fw=window.MohandscoDevice,v=fw?fw.detect(navigator.userAgent||''):'';var n=document.getElementById('mohandsco-fw-badge');if(n)n.textContent=v?'إصدار الجهاز: '+v:'إصدار الجهاز غير معلن';}
function show(returned){var head=document.getElementById('mohandsco-identity');if(!head){head=document.createElement('header');head.id='mohandsco-identity';head.className='mohandsco-identity';head.setAttribute('dir','rtl');head.innerHTML='<a class="mohandsco-home" href="/MOHANDSCO/"><img src="/MOHANDSCO/mohandsco/assets/brand.png" alt="مهندسكو لخدمات البلايستيشن"></a><div class="mohandsco-source"><div class="mohandsco-radar" aria-hidden="true"></div><strong id="mohandsco-fw-badge">إصدار الجهاز غير معلن</strong><p id="mohandsco-source-note">رسائل المصدر الأصلية ظاهرة أدناه. شاشة التحميل لا تثبت تفعيل GoldHEN.</p><a href="/MOHANDSCO/">الرئيسية</a></div>';document.body.insertBefore(head,document.body.firstChild);document.documentElement.className+=' mohandsco-engine-ui';}
 badge();document.body.setAttribute('data-mohandsco-identity','ready');clearTimeout(watchdog);
 if(returned){note('أُعيد فحص إصدار الجهاز. رسائل المصدر قد تكون من جلسة سابقة؛ تحقق من حالة الجهاز فعليًا.');return;}
 var fw=window.MohandscoDevice,info=fw?fw.classify(navigator.userAgent||''):null;
 if(info&&info.device==='PS4'&&typeof window.applicationCache==='undefined'){note('هذا المتصفح لا يعلن واجهة تخزين المصدر المطلوبة لبعض المسارات. قد يتوقف المصدر عند التحميل؛ النتيجة غير مؤكدة.');}
 watchdog=setTimeout(function(){note('استمرار الانتظار ليس دليل نجاح أو فشل. تابع رسالة المصدر أو ارجع للرئيسية؛ نتيجة العملية غير مؤكدة.');},20000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){show(false);});else show(false);
window.addEventListener('pageshow',function(e){if(e.persisted)show(true);});window.addEventListener('pagehide',function(){clearTimeout(watchdog);});
window.addEventListener('error',function(){note('ظهر خطأ في صفحة المصدر. رسالتها الأصلية ظاهرة؛ لم يتم تأكيد نتيجة العملية.');});
})();
