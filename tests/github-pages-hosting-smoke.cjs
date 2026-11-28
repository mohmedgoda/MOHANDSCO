/* One new hosting smoke against the already published diagnostic UI; never engine QA. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {chromium}=require('C:/Users/10/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'release/mohandsco/github-pages-preview');
const out=path.join(root,'reports/mohandsco/final-release');
const base='https://mohmedgoda.github.io/MOHANDSCO/';
const manifest=JSON.parse(fs.readFileSync(path.join(dist,'github-pages-manifest.json'),'utf8'));
const allowed=new Set(manifest.files.map(x=>new URL(x.path,base).href));allowed.add(base);allowed.add(new URL('g2all/',base).href);
const result={date:new Date().toISOString(),url:base,scope:'New GitHub Pages HTTPS/path smoke only; published diagnostic artifact has NO original engine',checks:[],blocked:[],errors:[],physical_ps4_verified:false,core_operation_available:false};
function check(name,pass,detail){result.checks.push({name,pass:!!pass,detail});if(!pass)throw new Error(name+': '+JSON.stringify(detail));}
(async()=>{let browser;try{
 browser=await chromium.launch({channel:'msedge',headless:true});result.browser=browser.version();
 for(const spec of [{name:'ps4-ua-interface-only',viewport:{width:1920,height:1080},ua:'Mozilla/5.0 (PlayStation 4 11.00) AppleWebKit/605.1.15 (KHTML, like Gecko)'},{name:'mobile-interface-only',viewport:{width:390,height:844},ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1'}]){
  const context=await browser.newContext({viewport:spec.viewport,userAgent:spec.ua,serviceWorkers:'block'});
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());url.hash='';if(request.method()==='GET'&&allowed.has(url.href))return route.continue();result.blocked.push({case:spec.name,url:url.href});return route.abort('blockedbyclient');});
  const page=await context.newPage();page.on('pageerror',e=>result.errors.push({case:spec.name,message:e.message}));
  const response=await page.goto(base,{waitUntil:'networkidle'});check(spec.name+':https',response.status()===200,response.status());
  check(spec.name+':published-bytes',crypto.createHash('sha256').update(await response.body()).digest('hex')===manifest.files.find(x=>x.path==='index.html').sha256);
  await page.waitForFunction(()=>!['detecting',null].includes(document.body.getAttribute('data-mohandsco-state')));
  check(spec.name+':explicit-diagnostic-label',await page.locator('[data-mohandsco-preview="ui-only"]').count()===1);
  for(const value of ['01202306712','01202752735','035250179'])check(spec.name+':contact:'+value,(await page.locator('.contacts').innerText()).includes(value));
  check(spec.name+':fonts',await page.evaluate(()=>document.fonts.ready.then(()=>document.fonts.status==='loaded')));
  if(spec.name.startsWith('ps4')){
   check('ps4:firmware11',await page.locator('#version').innerText()==='11.00');
   await page.locator('#launch').click();await page.waitForURL(base+'g2all/index.html',{waitUntil:'networkidle'});
   check('ps4:prefix-route',page.url()===base+'g2all/index.html',page.url());
   check('ps4:identity-home-prefix',(await page.locator('.mohandsco-home').getAttribute('href'))==='/MOHANDSCO/');
   check('ps4:core-remains-unavailable',await page.locator('[data-mohandsco-preview="ui-only"]').count()===1);
   await page.locator('.mohandsco-home').click();await page.waitForURL(base,{waitUntil:'networkidle'});
   await page.reload({waitUntil:'networkidle'});await page.waitForTimeout(950);
   check('ps4:reopen-redetect',await page.locator('#version').innerText()==='11.00');
  }else check('mobile:no-launch',await page.locator('#launch').isDisabled());
  await context.close();
 }
 check('no-runtime-errors',result.errors.length===0,result.errors);
 check('no-disallowed-network',result.blocked.length===0,result.blocked);
 result.completed=true;
}catch(e){result.failure=String(e.stack||e);process.exitCode=1;}finally{
 if(browser)await browser.close();result.summary={passed:result.checks.filter(x=>x.pass).length,failed:result.checks.filter(x=>!x.pass).length};
 fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'GITHUB_HOSTING_SMOKE.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({completed:result.completed,...result.summary,failure:result.failure,url:base,scope:result.scope}));
}})();
