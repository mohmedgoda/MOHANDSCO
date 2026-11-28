/* Own presentation/routing facts only. Upstream execution code is not modified. */
(function(root){'use strict';var versions=["5.05","5.07","6.72","7.00","7.01","7.02","7.50","7.51","7.55","8.00","8.01","8.03","8.50","8.52","9.00","9.03","9.04","9.50","9.51","9.60","10.00","10.50","11.00","11.02","11.50","11.52","12.00","12.02","12.50","12.52","13.00","13.02","13.04","13.50","13.52","14.00","14.02"],special={'5.05':'/MOHANDSCO/505/index.html','6.72':'/MOHANDSCO/672goldhen/index.html','9.00':'/MOHANDSCO/900goldhen/index.html'};
function normalize(value){var m=/^(\d{1,2})\.(\d{2})$/.exec(String(value||'').replace(/^\s+|\s+$/g,''));return m&&+m[1]>0?String(+m[1])+'.'+m[2]:'';}
function isPS4(ua){ua=String(ua||'');return /\bPlayStation\s+4\b/i.test(ua)&&!/Android|iPhone|iPad|iPod|\bPlayStation\s+5\b/i.test(ua);}
function detect(ua){ua=String(ua||'');if(!isPS4(ua))return '';var re=/\bPlayStation\s+4[\s\/]+(\d{1,2}\.\d{2})(?=[\s;)\/]|$)/ig,m=re.exec(ua);return !m||re.exec(ua)?'':normalize(m[1]);}
function target(value){var v=normalize(value);if(Object.prototype.hasOwnProperty.call(special,v))return special[v];for(var i=0;i<versions.length;i++)if(versions[i]===v)return '/MOHANDSCO/g2all/index.html';return '';}
function classify(ua){var yes=isPS4(ua),version=detect(ua),url=target(version);return {device:yes?'PS4':'other',version:version,target:url,state:!yes?'not-ps4':!version?'unknown-firmware':!url?'unsupported':'ready'};}
var api={normalize:normalize,isPS4:isPS4,detect:detect,target:target,classify:classify,versions:versions.slice(0),activation:'unverified'};if(typeof module==='object'&&module.exports)module.exports=api;else root.MohandscoDevice=api;
})(this);
