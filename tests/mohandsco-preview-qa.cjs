/* Focused HTTPS preview QA. No production request or original-engine execution. */
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {chromium}=require('C:/Users/10/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'reports/mohandsco/deployment');
const ARTIFACT=path.join(ROOT,'release/mohandsco/ui-preview');
const deployment=JSON.parse(fs.readFileSync(path.join(OUT,'PREVIEW_DEPLOYMENT.json'),'utf8'));
const BASE=new URL(deployment.url+'/');
if(BASE.origin!=='https://6b63ab8f.mohandsco.pages.dev'||deployment.environment!=='preview'||deployment.latest_stage?.status!=='success')throw Error('This test is restricted to the verified immutable UI-only preview.');
const MANIFEST=JSON.parse(fs.readFileSync(path.join(ARTIFACT,'preview-manifest.json'),'utf8'));
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
const UA=version=>`Mozilla/5.0 (PlayStation 4 ${version}) AppleWebKit/605.1.15 (KHTML, like Gecko)`;
const OWN=new Set(MANIFEST.owned_js);
const ALLOWED=new Set(MANIFEST.files.map(f=>'/'+f.path));
ALLOWED.add('/preview-manifest.json');ALLOWED.add('/SHA256SUMS');
const PROBES=new Set(['/__mohandsco_preview_probe_absent__.bin','/__mohandsco_preview_probe_worker__.js']);
const EXPECTED=new Map(MANIFEST.files.map(f=>[f.path,f.sha256]));
EXPECTED.set('preview-manifest.json',sha(fs.readFileSync(path.join(ARTIFACT,'preview-manifest.json'))));
const R={executed_at:new Date().toISOString(),url:BASE.href,deployment_id:deployment.id,environment:'preview',ui_version:MANIFEST.ui_version,kind:'Focused actual HTTPS Edge UI-only-preview tests',completed:false,checks:[],cases:[],preflight:[],response_hashes:[],blocked_requests:[],screenshots:[],physical_ps4_tests:0,original_engine_executed:false,production_requested:false,limits:['Executed locally in installed desktop Edge against the immutable HTTPS preview. Not a cloud-browser or native PS4 test.','All 17 remote HTML files are first fetched by an actual JavaScript-disabled browser and hash-matched before any owned UI script executes.','Browser routing permits only physically included preview assets and same-origin canonical document paths; all other requests fail closed before network.','Source controls are intentionally disabled by the preview artifact; their disabled state is a preview safety requirement, not a shipping functionality failure.','No real payload, binary, worker or original-engine URL is requested. Only two deliberately nonexistent probe filenames are used.','Previous 447 source-interface assertions are separate and are not rerun here.']};
const check=(name,pass,detail)=>R.checks.push({name,pass:!!pass,...(detail===undefined?{}:{detail})});
let browser;
const verifiedDocuments=new Set();
const pendingBodies=new Set();
function canonical(pathname){if(pathname==='/')return'index.html';if(pathname.endsWith('/'))return pathname.slice(1)+'index.html';return pathname.slice(1);}
function included(pathname){return ALLOWED.has('/'+canonical(pathname));}
function responsePolicy(response,label){const h=response.headers();check(label+' preview CSP blocks connect/worker/frame/object',!!h['content-security-policy']&&["connect-src 'none'","worker-src 'none'","frame-src 'none'","object-src 'none'","script-src-attr 'none'"].every(s=>h['content-security-policy'].includes(s)),h['content-security-policy']);check(label+' no-store and no-sniff headers',/no-store/.test(h['cache-control']||'')&&h['x-content-type-options']==='nosniff',{cache_control:h['cache-control'],nosniff:h['x-content-type-options']});check(label+' explicit preview server marker',h['x-mohandsco-preview']==='ui-only; engine-disabled',h['x-mohandsco-preview']);return h;}
async function context(options={},js=true,probe=false){
  const ctx=await browser.newContext({serviceWorkers:'block',javaScriptEnabled:js,...options});
  const trace={requests:[],blocked:[],errors:[],console_errors:[],native_documents:[]};
  await ctx.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),type=req.resourceType();
    const entry={url:u.href,type,method:req.method(),navigation:req.isNavigationRequest()};trace.requests.push(entry);
    let permitted=u.origin===BASE.origin&&(included(u.pathname)||(probe&&PROBES.has(u.pathname)));
    if(type==='script')permitted=permitted&&OWN.has(u.pathname);
    if(['xhr','fetch','websocket','eventsource','worker','serviceworker','other','media'].includes(type))permitted=false;
    if(type==='document'&&js&&!verifiedDocuments.has(canonical(u.pathname)))permitted=false;
    if(!permitted){trace.blocked.push(entry);R.blocked_requests.push(entry);return route.abort('blockedbyclient');}
    if(type==='document')trace.native_documents.push(entry);
    return route.continue();
  });
  const page=await ctx.newPage();page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(45000);
  page.on('pageerror',err=>trace.errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')trace.console_errors.push(msg.text());});
  page.on('response',response=>{
    const u=new URL(response.url()),file=canonical(u.pathname);
    if(u.origin!==BASE.origin||response.status()!==200||!EXPECTED.has(file)||file.endsWith('.html'))return;
    const promise=(async()=>{try{const bytes=await response.body();R.response_hashes.push({file,url:u.href,status:response.status(),expected:EXPECTED.get(file),actual:sha(bytes),bytes:bytes.length,headers:response.headers()});}catch(error){R.response_hashes.push({file,url:u.href,body_unavailable:error.message});}})();
    pendingBodies.add(promise);promise.finally(()=>pendingBodies.delete(promise));
  });
  return{ctx,page,trace};
}
async function shot(page,name){const file='preview-'+name+'.png';await page.screenshot({path:path.join(OUT,file),fullPage:true});R.screenshots.push(file);return file;}
async function stable(page){await page.waitForFunction(()=>document.body.getAttribute('data-state')&&document.body.getAttribute('data-state')!=='detecting',null,{timeout:15000});await page.evaluate(()=>document.fonts.ready);}
async function freeze(page){await page.evaluate(()=>{if(document.getAnimations)document.getAnimations().forEach(a=>{a.pause();a.currentTime=0;});});}
async function previewState(page){return page.evaluate(()=>({state:document.body.getAttribute('data-state'),preview:document.body.getAttribute('data-mohandsco-preview'),firmware:document.querySelector('#version')?.textContent,badge:document.querySelector('#mohandsco-fw-badge')?.textContent,buttonText:document.querySelector('#launch')?.textContent,disabled:document.querySelector('#launch')?.disabled,notice:document.querySelector('.mohandsco-preview-banner')?.textContent,noticePosition:document.querySelector('.mohandsco-preview-banner')?getComputedStyle(document.querySelector('.mohandsco-preview-banner')).position:null,iframes:document.querySelectorAll('iframe').length,scripts:[...document.scripts].map(s=>s.src||'[inline]'),width:document.documentElement.scrollWidth,viewport:innerWidth,bodyText:document.body.innerText}));}

async function preflight(){
  const {ctx,page,trace}=await context({},false);
  try{
    const response=await page.goto(new URL('/preview-manifest.json',BASE).href,{waitUntil:'domcontentloaded'});
    const bytes=await response.body();check('Actual HTTPS preview manifest matches built artifact',response.status()===200&&sha(bytes)===EXPECTED.get('preview-manifest.json'),{status:response.status(),expected:EXPECTED.get('preview-manifest.json'),actual:sha(bytes)});
    if(response.status()!==200||sha(bytes)!==EXPECTED.get('preview-manifest.json'))throw Error('Fail closed: actual preview manifest does not match local isolated artifact.');
    responsePolicy(response,'HTTPS manifest');
    for(const file of MANIFEST.source_html_views){
      const res=await page.goto(new URL('/'+file,BASE).href,{waitUntil:'domcontentloaded'});
      const raw=await res.body(),actual=sha(raw),expected=EXPECTED.get(file);
      R.preflight.push({file,url:page.url(),status:res.status(),sha256:actual,expected,javaScriptEnabled:false});
      check('Preflight remote quarantine hash '+file,res.status()===200&&actual===expected,{status:res.status(),actual,expected});
      check('Preflight canonical redirect remains on immutable preview '+file,new URL(page.url()).origin===BASE.origin,page.url());
      if(res.status()!==200||actual!==expected)throw Error('Fail closed: unverified remote HTML '+file);
      verifiedDocuments.add(file);
    }
    check('Preflight had no unallowlisted network requests',trace.blocked.length===0,trace.blocked);
  }finally{await ctx.close();}
}

async function landingCases(){
  const cases=[{name:'ps4-720',w:1280,h:720,ua:UA('11.00'),state:'ready'},{name:'ps4-1080',w:1920,h:1080,ua:UA('11.00'),state:'ready'},{name:'mobile',w:390,h:844,ua:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36',state:'not-ps4'},{name:'unknown',w:1280,h:720,ua:'Mozilla/5.0 (PlayStation 4)',state:'unknown-firmware'},{name:'unsupported',w:1280,h:720,ua:UA('11.99'),state:'unsupported'}];
  for(const cs of cases){
    const {ctx,page,trace}=await context({viewport:{width:cs.w,height:cs.h},userAgent:cs.ua});
    try{
      const res=await page.goto(BASE.href,{waitUntil:'load'});await stable(page);await freeze(page);
      const s=await previewState(page);R.cases.push({name:cs.name,...s,url:page.url(),screenshots:[await shot(page,cs.name)]});
      check(cs.name+' correct preview detection state',s.state===cs.state,s.state);
      check(cs.name+' visible UI-only notice in normal flow',s.preview==='ui-only'&&s.notice===MANIFEST.visible_notice&&s.noticePosition!=='fixed'&&s.noticePosition!=='absolute',s.noticePosition);
      check(cs.name+' main button accurately labels preview',s.buttonText.includes('معاينة الواجهة')&&!s.buttonText.includes('بدء التعديل'));
      check(cs.name+' non-PS4/unknown/unverified route stays closed',s.disabled===(cs.state!=='ready'));
      check(cs.name+' has no iframe or original script',s.iframes===0&&s.scripts.every(src=>OWN.has(new URL(src).pathname)),s.scripts);
      check(cs.name+' no unwanted workflow starts automatically',trace.native_documents.length===1,trace.native_documents);
      check(cs.name+' no horizontal overflow or script exception',s.width<=s.viewport+1&&trace.errors.length===0,{width:s.width,viewport:s.viewport,errors:trace.errors});
      check(cs.name+' no original-engine network request attempted',trace.blocked.length===0,trace.blocked);
      if(cs.name==='ps4-720'){
        responsePolicy(res,'HTTPS landing');
        const box=await page.locator('#launch').boundingBox();check('Preview primary action fits the initial 720p viewport',box&&box.y>=0&&box.y+box.height<=720,box);
        await page.locator('#launch').focus();await page.keyboard.press('Enter');
        await page.waitForFunction(()=>document.body.getAttribute('data-mohandsco-identity')==='ready');await page.evaluate(()=>document.fonts.ready);
        let dest=await previewState(page);
        check('Preview primary action performs native own-origin g2all handoff',new URL(page.url()).origin===BASE.origin&&['/g2all/','/g2all/index.html'].includes(new URL(page.url()).pathname),page.url());
        check('Native handoff remains in a non-operational quarantined view',dest.preview==='ui-only'&&dest.notice===MANIFEST.visible_notice&&dest.scripts.every(src=>OWN.has(new URL(src).pathname)));
        check('Native handoff shows detected 11.00 without claiming activation',dest.badge==='إصدار الجهاز: 11.00'&&!dest.bodyText.includes('تم تفعيل'));
        await shot(page,'native-handoff-g2all');
        await page.locator('.mohandsco-source a[href="/"]').click();await stable(page);
        check('Own home return redetects 11.00 without saved operation success',(await previewState(page)).state==='ready'&&(await previewState(page)).firmware==='11.00');
        await page.reload({waitUntil:'load'});await stable(page);
        check('Actual reload stays on preview home with no automatic source start',new URL(page.url()).pathname==='/'&&(await previewState(page)).state==='ready');
        check('Native handoff/return/reload retain a clean engine-request guard',trace.blocked.length===0&&trace.errors.length===0,{blocked:trace.blocked,errors:trace.errors});
      }
    }finally{await Promise.allSettled([...pendingBodies]);await ctx.close();}
  }
}

async function sourceViews(){
  for(const file of MANIFEST.source_html_views.filter(f=>f!=='index.html')){
    const {ctx,page,trace}=await context({viewport:{width:1280,height:720},userAgent:UA('11.00')});
    try{
      const res=await page.goto(new URL('/'+file,BASE).href,{waitUntil:'load'});
      await page.waitForFunction(()=>document.body.getAttribute('data-mohandsco-identity')==='ready');await page.evaluate(()=>document.fonts.ready);await freeze(page);
      const s=await previewState(page),controls=await page.locator('button,input,select,textarea').evaluateAll(items=>items.map(el=>({tag:el.tagName,disabled:el.disabled,aria:el.getAttribute('aria-disabled')})));
      check('Quarantined preview view loaded on HTTPS '+file,res.status()===200&&new URL(page.url()).origin===BASE.origin,page.url());
      check('Quarantined preview identity and warning visible '+file,s.preview==='ui-only'&&s.notice===MANIFEST.visible_notice&&await page.locator('.mohandsco-identity').isVisible());
      check('Quarantined preview actual firmware badge '+file,s.badge==='إصدار الجهاز: 11.00',s.badge);
      check('Preview source controls intentionally disabled '+file,controls.every(c=>c.disabled&&c.aria==='true'),{count:controls.length,controls});
      check('Quarantined preview executes only owned UI modules '+file,s.iframes===0&&s.scripts.every(src=>OWN.has(new URL(src).pathname)),s.scripts);
      check('Preview source/developer attribution remains visible '+file,s.bodyText.includes('GamerHack')&&(s.bodyText.includes('Special Thanks')||s.bodyText.includes('Designed by')),s.bodyText.slice(-350));
      const msgs=page.locator('#msgs').first();if(await msgs.count())check('Original static preview status remains visible '+file,await msgs.isVisible());
      check('Quarantined preview has no original-engine requests or UI exception '+file,trace.blocked.length===0&&trace.errors.length===0,{blocked:trace.blocked,errors:trace.errors});
      check('Quarantined preview fits horizontal viewport '+file,s.width<=s.viewport+1,{width:s.width,viewport:s.viewport});
      R.cases.push({name:file,url:page.url(),badge:s.badge,preview:s.preview,disabled_source_controls:controls.length,screenshot:await shot(page,'view-'+file.replace(/\//g,'-').replace('.html',''))});
    }finally{await Promise.allSettled([...pendingBodies]);await ctx.close();}
  }
}

async function missingResourceProbes(){
  const {ctx,page,trace}=await context({},false,true);
  try{
    for(const pathname of PROBES){
      const res=await page.goto(new URL(pathname,BASE).href,{waitUntil:'domcontentloaded'});
      const bytes=await res.body();
      check('Nonexistent preview probe receives a real server 404 '+pathname,res.status()===404,{status:res.status(),url:page.url()});
      check('Missing preview resource never falls back to active engine '+pathname,bytes.toString('utf8').includes(MANIFEST.visible_notice)&&!/<script\b/i.test(bytes.toString('utf8')));
      responsePolicy(res,'404 '+pathname);
    }
    await shot(page,'explicit-404');
    check('Only harmless invented probe names were requested',trace.native_documents.every(r=>PROBES.has(new URL(r.url).pathname))&&trace.blocked.length===0,trace.native_documents);
  }finally{await ctx.close();}
}

async function main(){
  fs.mkdirSync(OUT,{recursive:true});
  browser=await chromium.launch({channel:'msedge',headless:true});R.browser_version=browser.version();
  await preflight();await landingCases();await sourceViews();await missingResourceProbes();await Promise.allSettled([...pendingBodies]);
  for(const file of MANIFEST.protected_assets){
    const receipts=R.response_hashes.filter(r=>r.file===file&&!r.body_unavailable);
    check('Actual HTTPS protected image/font hash '+file,receipts.length>0&&receipts.every(r=>r.actual===EXPECTED.get(file)),receipts.map(r=>({url:r.url,actual:r.actual,expected:r.expected,bytes:r.bytes})));
    if(file.endsWith('.woff'))check('Actual HTTPS Cairo font MIME is font/woff '+file,receipts.some(r=>/^font\/woff/.test(r.headers['content-type']||'')),receipts.map(r=>r.headers['content-type']));
  }
  check('All observed included-resource hashes match the built preview',R.response_hashes.filter(r=>!r.body_unavailable).every(r=>r.actual===r.expected));
  check('All network requests stayed inside allowlisted preview scope',R.blocked_requests.length===0,R.blocked_requests);
  R.completed=true;
}
main().catch(error=>{R.fatal=error.stack;process.exitCode=1;}).finally(async()=>{
  if(browser)await browser.close();
  R.summary={completed:R.completed&&!R.fatal,passed:R.checks.filter(c=>c.pass).length,total:R.checks.length,failed:R.checks.filter(c=>!c.pass).length};
  if(R.summary.failed)process.exitCode=1;
  fs.writeFileSync(path.join(OUT,'PREVIEW_TEST_RESULTS.json'),JSON.stringify(R,null,2)+'\n');
  const text=`# اختبار رابط معاينة الواجهة الفعلي\n\nالرابط: ${BASE.href}\n\nتم التنفيذ محليًا على Edge ${R.browser_version||'غير مؤكد'} بتاريخ ${R.executed_at}. النتيجة: ${R.summary.passed}/${R.summary.total} تحققًا ناجحًا، ${R.summary.failed} فشل، واكتمال المراحل: ${R.summary.completed?'مكتمل':'غير مكتمل'}.\n\nهذه اختبارات جديدة لمعاينة UI-only المنشورة؛ لم نعد اختبارات المصدر الـ447. تمت قراءة ملفات HTML السبعة عشر من HTTPS بمتصفح عطّل JavaScript أولًا، ثم مطابقة hashes قبل السماح بتنفيذ وحدات الواجهة المملوكة فقط. شملت الاختبارات العرض والتعرف على الجهاز والتنقل المحلي والعودة وإعادة التحميل، رسائل المعاينة وتعطيل أزرار المصدر عمدًا، الصور والخطوط عبر الشبكة، سياسة CSP وno-store، و404 باستخدام اسمين مخترعين غير موجودين.\n\nعدد اللقطات: ${R.screenshots.length}. كل لقطة تبدأ بـ preview-. تعطيل الأزرار هنا شرط أمان مقصود للمعاينة، وليس حكمًا على وظائف shipping. نصوص Loading الأصلية ظاهرة كعرض ثابت؛ لا تعني تشغيل المحرك.\n\nلم يُطلب رابط production ولم يُشغّل كود المحرك أو أي payload، ولم يتم اختبار PS4 مادي أو إثبات GoldHEN. المتصفح محلي على الكمبيوتر، والرابط المستهدف HTTPS preview فعلي؛ هذا لا يُسمى تنفيذ متصفح سحابي.\n\n${R.fatal?'توقفت الأداة دون إعلان نجاح كامل. الخطأ محفوظ في PREVIEW_TEST_RESULTS.json.':''}\n`;
  fs.writeFileSync(path.join(OUT,'PREVIEW_TEST_REVIEW_AR.md'),text);
  console.log(JSON.stringify({report:path.join(OUT,'PREVIEW_TEST_RESULTS.json'),summary:R.summary,screenshots:R.screenshots.length,fatal:R.fatal||null}));
});
