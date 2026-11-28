/* Own presentation/routing facts only. Upstream execution code is not modified. */
/* Browser-only compatibility, 28 Nov 2026. 9.00 no longer routes to /900goldhen (pOOBs4, USB required); it routes to /g2all (PSFree/Lapse, browser-only). 12.50-14.02 have no documented browser-only method and get no launch target. */
(function(root){'use strict';
var versions=["5.05","5.07","6.72","7.00","7.01","7.02","7.50","7.51","7.55","8.00","8.01","8.03","8.50","8.52","9.00","9.03","9.04","9.50","9.51","9.60","10.00","10.50","11.00","11.02","11.50","11.52","12.00","12.02","12.50","12.52","13.00","13.02","13.04","13.50","13.52","14.00","14.02"],special={'5.05':'/MOHANDSCO/505/index.html','6.72':'/MOHANDSCO/672goldhen/index.html'};
function m(kind,method,label,source,note){return {kind:kind,method:method,label:label,source:source,note:note||''};}
function B(method,source,note){return m('browser-only',method,'متصفح فقط — '+method,source,note);}
function N(note){return m('no-browser-method','','لا توجد طريقة موثقة للمتصفح فقط','Lapse حتى 12.02 فقط؛ PPPwn حتى 11.00 عبر Ethernet وليس المتصفح',note);}
var methods={
'5.05':B('WebKit','GamerHack 505 / Sleirsgoevy ps4jb',''),
'5.07':B('WebKit','GamerHack 505',''),
'6.72':B('WebKit','GamerHack 672goldhen / Sleirsgoevy ps4jb',''),
'7.00':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'7.01':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'7.02':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'7.50':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'7.51':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'7.55':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'8.00':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'8.01':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'8.03':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'8.50':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'8.52':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/700',''),
'9.00':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/900','المسار السابق 900goldhen كان pOOBs4 ويتطلب USB ولم يعد يعرض.'),
'9.03':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/900',''),
'9.04':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/900',''),
'9.50':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/900',''),
'9.51':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/900',''),
'9.60':B('PSFree/Lapse','Al-Azif/psfree-lapse (يدعم 7.00-9.60) + g2all/900',''),
'10.00':B('Lapse','g2all/css/main.js (WebKit userland + lapse.js) — سلسلة GamerHack في المستودع','لم يؤكدها Al-Azif/psfree-lapse الذي يدعم حتى 9.60 فقط، ولم تختبر على جهاز حقيقي.'),
'10.50':B('Lapse','g2all/css/main.js (WebKit userland + lapse.js) — سلسلة GamerHack في المستودع','لم يؤكدها Al-Azif/psfree-lapse الذي يدعم حتى 9.60 فقط، ولم تختبر على جهاز حقيقي.'),
'11.00':B('Lapse','g2all/css/main.js (WebKit userland + lapse.js) — سلسلة GamerHack في المستودع','لم يؤكدها Al-Azif/psfree-lapse الذي يدعم حتى 9.60 فقط، ولم تختبر على جهاز حقيقي.'),
'11.02':B('Lapse','g2all/css/main.js (WebKit userland + lapse.js) — سلسلة GamerHack في المستودع','لم يؤكدها Al-Azif/psfree-lapse الذي يدعم حتى 9.60 فقط، ولم تختبر على جهاز حقيقي.'),
'11.50':B('Lapse','g2all/slopkit (chain_lapse.js / jb.js) — سلسلة GamerHack في المستودع','لم تختبر على جهاز حقيقي.'),
'11.52':B('Lapse','g2all/slopkit (chain_lapse.js / jb.js) — سلسلة GamerHack في المستودع','لم تختبر على جهاز حقيقي.'),
'12.00':B('Lapse','g2all/slopkit (chain_lapse.js / jb.js) — سلسلة GamerHack في المستودع','إزاحات 12.00 في المستودع مكتوب عليها UNTESTED-on-hardware.'),
'12.02':B('Lapse','g2all/slopkit (chain_lapse.js / jb.js) — سلسلة GamerHack في المستودع','لم تختبر على جهاز حقيقي.'),
'12.50':N('Lapse حتى 12.02 فقط.'),
'12.52':N('Lapse حتى 12.02 فقط.'),
'13.00':N('Lapse حتى 12.02 فقط.'),
'13.02':N('Lapse حتى 12.02 فقط.'),
'13.04':N('Lapse حتى 12.02 فقط.'),
'13.50':N('Lapse حتى 12.02 فقط.'),
'13.52':N('Lapse حتى 12.02 فقط.'),
'14.00':N('Lapse حتى 12.02 فقط.'),
'14.02':N('Lapse حتى 12.02 فقط.')
};
function methodFor(value){var v=normalize(value);return Object.prototype.hasOwnProperty.call(methods,v)?methods[v]:null;}
function normalize(value){var m=/^(\d{1,2})\.(\d{2})$/.exec(String(value||'').replace(/^\s+|\s+$/g,''));return m&&+m[1]>0?String(+m[1])+'.'+m[2]:'';}
function isPS4(ua){ua=String(ua||'');return /\bPlayStation\s+4\b/i.test(ua)&&!/Android|iPhone|iPad|iPod|\bPlayStation\s+5\b/i.test(ua);}
function detect(ua){ua=String(ua||'');if(!isPS4(ua))return '';var re=/\bPlayStation\s+4[\s\/]+(\d{1,2}\.\d{2})(?=[\s;)\/$]|$)/ig,m=re.exec(ua);return !m||re.exec(ua)?'':normalize(m[1]);}
function target(value){var v=normalize(value);if(Object.prototype.hasOwnProperty.call(special,v))return special[v];for(var i=0;i<versions.length;i++)if(versions[i]===v)return '/MOHANDSCO/g2all/index.html';return '';}
function classify(ua){var yes=isPS4(ua),version=detect(ua),method=methodFor(version),url=method&&method.kind==='browser-only'?target(version):'';return {device:yes?'PS4':'other',version:version,target:url,method:method,state:!yes?'not-ps4':!version?'unknown-firmware':!method||method.kind!=='browser-only'?'unsupported':'ready'};}
var api={normalize:normalize,isPS4:isPS4,detect:detect,target:target,classify:classify,methodFor:methodFor,versions:versions.slice(0),activation:'unverified'};if(typeof module==='object'&&module.exports)module.exports=api;else root.MohandscoDevice=api;
})(this);
