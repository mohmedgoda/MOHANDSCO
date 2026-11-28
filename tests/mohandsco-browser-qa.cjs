/* Independent interface QA. Original engine scripts are never served or executed. */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const cp = require('child_process');
const {chromium, webkit} = require('C:/Users/10/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'reports', 'mohandsco', 'qa');
const BASELINE = '52edf4c347a407c58880304b9c17d0c4cc6aace0';
const FIXTURE_ONLY = process.argv.includes('--audit-fixtures-only');
const SUPPLEMENT_ONLY = process.argv.includes('--supplement-only');
const NAVIGATION_ONLY = process.argv.includes('--navigation-only');
const ENGINE_ONLY = process.argv.includes('--engine-only');
const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; };
const REMOTE = arg('--url');
const LABEL = arg('--label') || (REMOTE ? 'staging' : 'local');
if (!/^(local|staging)$/.test(LABEL)) throw Error('Only local/staging QA labels are permitted.');
const UA = version => `Mozilla/5.0 (PlayStation 4 ${version}) AppleWebKit/605.1.15 (KHTML, like Gecko)`;
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const ownScripts = new Set(['/mohandsco/device.js', '/mohandsco/identity.js', '/mohandsco/landing.js']);
const R = {
  executed_at: new Date().toISOString(), mode: FIXTURE_ONLY ? 'quarantine-fixture-audit' : 'quarantined-interface',
  source_root: ROOT, baseline_commit: BASELINE, label: LABEL, completed: false,
  physical_console_tests: 0, original_engine_scripts_executed: 0,
  checks: [], fixtures: [], cases: [], requests_blocked: [], source_sha256: {}, excluded_baseline_paths: [],
  limits: ['Engine HTML is a quarantined test fixture, not a functional engine test.',
    'Original inline scripts, event handlers, dynamic modules, workers, payloads and AppCache manifests are excluded from browser responses.',
    'PS4 user-agent and viewport simulation on desktop Edge cannot certify native PS4 behavior or GoldHEN activation.',
    'No binary or engine request is permitted to reach the network. No production mutation, push or deployment is performed.']
};
const BOX_SELECTORS = ['.content', '.brand', '.panel', '.services', '.contacts', '.gamer', '.console'];
let server, browser, BASE;
const check = (name, pass, detail) => R.checks.push({name, pass: !!pass, ...(detail === undefined ? {} : {detail})});
const git = args => cp.execFileSync('git', ['-C', ROOT, ...args], {encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024});
const baselineHTML = file => git(['show', BASELINE + ':' + file]);
const scripts = html => html.match(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi) || [];
const nativeHandlers = html => html.match(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi) || [];

/* This transform is deliberately test-only and never writes a shipping HTML file. */
function quarantine(html, pathname) {
  const originalScripts = scripts(html);
  const safe = [];
  for (const tag of originalScripts) {
    const m = tag.match(/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
    if (!m) continue;
    const u = new URL(m[1] || m[2] || m[3], 'http://quarantine.invalid' + pathname);
    if (u.origin === 'http://quarantine.invalid' && ownScripts.has(u.pathname)) safe.push(u.pathname);
  }
  let body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+manifest\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b[^>]*>/gi, '')
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/<(?:iframe|object|embed)\b[^>]*>[\s\S]*?<\/(?:iframe|object|embed)\s*>/gi, '')
    .replace(/<(?:iframe|object|embed)\b[^>]*>/gi, '')
    .replace(/\b(?:href|src|action)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*'|javascript:[^\s>]+)/gi, 'data-qa-disabled="javascript-link"');
  body = body.replace(/<body\b/i, '<body data-qa-quarantine="true"');
  const additions = [...new Set(safe)].map(src => `<script src="${src}"></script>`).join('');
  body = /<\/body\s*>/i.test(body) ? body.replace(/<\/body\s*>/i, additions + '</body>') : body + additions;
  return {body, original_script_count: originalScripts.length, retained_owned_scripts: safe,
    original_event_handler_count: nativeHandlers(html).length,
    fixture_sha256: sha(body), shipped_sha256: sha(html)};
}

function permittedResource(pathname, resource) {
  if (resource === 'document') return /(?:\/|\.html)$/.test(pathname) || pathname === '/';
  if (resource === 'script') return ownScripts.has(pathname);
  if (resource === 'stylesheet') return /\.css$/i.test(pathname);
  if (resource === 'image') return /\.(?:png|jpe?g|webp|gif|svg|ico)$/i.test(pathname);
  if (resource === 'font') return /\.(?:woff2?|ttf|otf)$/i.test(pathname);
  return false;
}
const types = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2'};
const fixtureCSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'";
function resolveFile(pathname) {
  let file = path.resolve(ROOT, '.' + decodeURIComponent(pathname));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return null;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}
async function startServer() {
  server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      const file = resolveFile(u.pathname);
      if (!file || (!/\.(?:html|css|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|otf)$/i.test(file) && !ownScripts.has(u.pathname))) {
        res.writeHead(403, {'content-type': 'text/plain'}); res.end('QA quarantine: engine/binary resource blocked'); return;
      }
      let bytes = fs.readFileSync(file);
      const headers = {'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store', 'content-security-policy': fixtureCSP, 'x-qa-quarantined': 'true', 'x-content-type-options': 'nosniff'};
      if (path.extname(file) === '.html') bytes = Buffer.from(quarantine(bytes.toString('utf8'), u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname).body);
      res.writeHead(200, headers); res.end(bytes);
    } catch (error) { res.writeHead(500); res.end('QA fixture error'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return new URL(`http://127.0.0.1:${server.address().port}/`);
}

function auditFixtures() {
  R.git_head = git(['rev-parse', 'HEAD']).trim();
  R.git_branch = git(['branch', '--show-current']).trim();
  const htmlFiles = git(['ls-tree', '-r', '--name-only', BASELINE]).trim().split(/\r?\n/).filter(f => f.endsWith('.html') && f !== 'index.html');
  for (const file of htmlFiles) {
    if (!fs.existsSync(path.join(ROOT, file))) {
      R.excluded_baseline_paths.push({file, reason: 'Not materialized in the authorized working checkout; not reconstructed or browser-tested.'});
      continue;
    }
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    R.source_sha256[file] = sha(html);
    const q = quarantine(html, '/' + file), after = scripts(q.body);
    R.fixtures.push({file, ...q, body: undefined});
    check('Fixture has no upstream script: ' + file, after.every(s => /\bsrc="\/mohandsco\/(?:device|identity|landing)\.js"/.test(s)));
    check('Fixture has no inline event or manifest: ' + file, nativeHandlers(q.body).length === 0 && !/\smanifest\s*=/i.test(q.body));
    check('Fixture preserves upstream message element: ' + file, !/\bid\s*=\s*["']?msgs\b/i.test(html) || /\bid\s*=\s*["']?msgs\b/i.test(q.body));
    const before = scripts(baselineHTML(file)), current = scripts(html);
    let cursor = 0;
    const preserved = before.every(tag => { const found = current.indexOf(tag, cursor); cursor = found + 1; return found >= 0; });
    check('Original script blocks stay byte-identical: ' + file, preserved, {baseline: before.length, current: current.length});
    const beforeHandlers = nativeHandlers(baselineHTML(file));
    check('Original inline handlers remain in shipping file: ' + file, beforeHandlers.every(s => html.includes(s)), {baseline: beforeHandlers.length});
  }
  for (const [resource, pathname] of [['script','/g2all/css/main.js'],['script','/505/exploit.js'],['fetch','/g2all/goldhen.bin'],['worker','/worker.js'],['other','/g2all/cachecss.manifest']]) {
    check('Quarantine denies ' + resource + ' ' + pathname, !permittedResource(pathname, resource));
  }
  check('Quarantine permits only owned identity script', permittedResource('/mohandsco/identity.js', 'script'));
}

async function newCase(options = {}, inject) {
  const context = await browser.newContext({serviceWorkers: 'block', ...options});
  const trace = {requests: [], blocked: [], errors: [], engine_documents: []};
  await context.route('**/*', async route => {
    const request = route.request(), u = new URL(request.url());
    const entry = {url: u.href, resource: request.resourceType(), method: request.method(), navigation: request.isNavigationRequest()};
    trace.requests.push(entry);
    if (u.origin !== BASE.origin || !permittedResource(u.pathname, request.resourceType())) {
      trace.blocked.push(entry); R.requests_blocked.push(entry); return route.abort('blockedbyclient');
    }
    if (request.resourceType() === 'document') {
      const file = resolveFile(u.pathname);
      if (!file || path.extname(file) !== '.html') return route.abort('blockedbyclient');
      const relative = path.relative(ROOT, file).replace(/\\/g, '/');
      let html = fs.readFileSync(file, 'utf8');
      if (REMOTE && relative === 'index.html') {
        const response = await route.fetch({maxRedirects: 0});
        if (response.status() !== 200) throw Error('Remote landing response must be HTTP 200 before quarantine.');
        html = await response.text();
        check('HTTPS landing matches candidate before quarantine', sha(html) === sha(fs.readFileSync(file)));
      }
      const q = quarantine(html, '/' + relative);
      if (relative !== 'index.html') trace.engine_documents.push({path: relative, fixture_sha256: q.fixture_sha256, original_script_count: q.original_script_count});
      return route.fulfill({status: 200, body: q.body, headers: {'content-type': 'text/html; charset=utf-8', 'content-security-policy': fixtureCSP, 'x-qa-quarantined': 'true'}});
    }
    return route.continue();
  });
  if (inject) await context.addInitScript(inject);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(15000);
  page.on('pageerror', e => trace.errors.push(e.message));
  return {context, page, trace};
}
async function screenshot(page, name) {
  const file = `mohandsco-${LABEL}-${name}.png`;
  await page.screenshot({path: path.join(OUT, file), fullPage: true});
  return file;
}
async function snapshot(page) {
  return page.evaluate(() => ({state: document.body.getAttribute('data-state'), version: document.querySelector('#version')?.textContent,
    badge: document.querySelector('#mohandsco-fw-badge')?.textContent, text: document.body.innerText,
    launchDisabled: document.querySelector('#launch')?.disabled, iframes: document.querySelectorAll('iframe').length,
    manualSelect: document.querySelectorAll('#firmware-select,#manual-firmware,select[name*=firmware],input[name*=firmware]').length,
    width: document.documentElement.scrollWidth, viewport: innerWidth,
    scripts: [...document.scripts].map(s => s.src || '[inline]'), quarantine: document.body.dataset.qaQuarantine === 'true'}));
}
async function stable(page) {
  await page.waitForFunction(() => document.body.getAttribute('data-state') && document.body.getAttribute('data-state') !== 'detecting', null, {timeout: 15000});
  await page.evaluate(() => document.fonts.ready);
}
async function openHome(page, suffix = '') {
  await page.goto(new URL('/' + suffix, BASE).href, {waitUntil: 'load'});
  await stable(page);
}
async function freeze(page) {
  await page.evaluate(() => { if (document.getAnimations) document.getAnimations().forEach(a => { a.pause(); a.currentTime = 0; }); });
}
async function boxes(page) {
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
    const el = document.querySelector(selector), r = el?.getBoundingClientRect();
    return [selector, r ? {x:r.x,y:r.y,width:r.width,height:r.height} : null];
  })), BOX_SELECTORS);
}
function ownImplementationChecks() {
  const device = require(path.join(ROOT, 'mohandsco', 'device.js'));
  const exact = '5.05 5.07 6.72 7.00 7.01 7.02 7.50 7.51 7.55 8.00 8.01 8.03 8.50 8.52 9.00 9.03 9.04 9.50 9.51 9.60 10.00 10.50 11.00 11.02 11.50 11.52 12.00 12.02 12.50 12.52 13.00 13.02 13.04 13.50 13.52 14.00 14.02'.split(' ');
  check('Own route inventory matches 37 exact reviewed records', JSON.stringify(device.versions) === JSON.stringify(exact));
  R.exact_local_routes = [];
  for (const v of exact) {
    const expected = {'5.05':'/505/index.html','6.72':'/672goldhen/index.html','9.00':'/900goldhen/index.html'}[v] || '/g2all/index.html';
    const got = device.classify(UA(v));
    R.exact_local_routes.push({version:v,target:got.target});
    check('Exact firmware chooses own-origin route ' + v, got.version === v && got.target === expected && got.state === 'ready' && fs.existsSync(path.join(ROOT, expected)));
  }
  for (const v of ['7.99','8.88','9.99','10.99','11.99','12.99','13.99','14.03','99.99','','11.0','11.00.1']) check('Unverified or malformed firmware blocked ' + v, !device.target(v));
  for (const ua of ['Mozilla/5.0 (PlayStation 4)',UA('11.000'),UA('11.00.1'),'Mozilla/5.0 (PlayStation 5 11.00)','Mozilla/5.0 (Android 14; PlayStation 4 11.00)',UA('11.00')+' PlayStation 4 9.00']) check('No invented detection for ' + ua, !device.detect(ua));
  const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  check('Owned main has no iframe', !/<iframe\b/i.test(html));
  check('Owned main has no firmware selection UI', !/<select\b|id=["']manual|Select Your Firmware/i.test(html));
  check('Owned main has no external GamerHack redirect', !/gamerhack\.github\.io/.test(html));
  for (const number of ['01202306712','01202752735','035250179']) check('V8 contact retained ' + number, html.includes(number));
  const requirements = JSON.parse(fs.readFileSync(path.join(ROOT,'reports','mohandsco','design','v8-identity-requirements.json'),'utf8'));
  R.protected_assets = [];
  for (const item of requirements.protected_assets) {
    const bytes = fs.readFileSync(path.join(ROOT,item.candidate_target)), actual = sha(bytes);
    R.protected_assets.push({file:item.candidate_target,expected:item.sha256,actual,bytes:bytes.length});
    check('Protected V8 asset identity ' + item.candidate_target, actual === item.sha256 && bytes.length === item.bytes);
  }
  check('V8 primary stylesheet byte identity', sha(fs.readFileSync(path.join(ROOT,'mohandsco/style.css'))) === requirements.v8_style_sha256);
  check('Upstream root stylesheet byte identity', sha(fs.readFileSync(path.join(ROOT,'style.css'))) === requirements.upstream_root_style_sha256);
  for (const file of ['mohandsco/device.js','mohandsco/landing.js','mohandsco/identity.js']) {
    const source = fs.readFileSync(path.join(ROOT,file),'utf8');
    check('Owned UI has no source engine import/network/payload logic: ' + file, !/\b(?:fetch|XMLHttpRequest|Worker|doJb|load_payload)\s*\(|\.bin\b|\.elf\b|gamerhack\.github\.io|createElement\(['"]iframe/.test(source));
    check('Owned UI does not persist activation: ' + file, !/(?:localStorage|sessionStorage)\s*\./.test(source));
  }
}
async function landingTests() {
  const old = JSON.parse(fs.readFileSync(path.join(ROOT,'..','mohandsco','reports','v9','qa','v8-baseline.json'),'utf8'));
  const cases = [
    {name:'ps4-720',w:1280,h:720,ua:UA('11.00'),expected:'ready'},
    {name:'ps4-1080',w:1920,h:1080,ua:UA('11.00'),expected:'ready'},
    {name:'desktop',w:1440,h:810,expected:'not-ps4'},
    {name:'android',w:390,h:844,ua:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36',expected:'not-ps4'},
    {name:'iphone',w:390,h:844,ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1',expected:'not-ps4'},
    {name:'unknown',w:1280,h:720,ua:'Mozilla/5.0 (PlayStation 4) AppleWebKit/605.1.15',expected:'unknown-firmware'},
    {name:'unsupported',w:1280,h:720,ua:UA('11.99'),expected:'unsupported'}
  ];
  for (const cs of cases) {
    const {context,page,trace} = await newCase({viewport:{width:cs.w,height:cs.h},...(cs.ua?{userAgent:cs.ua}:{})});
    try {
      await openHome(page); await freeze(page);
      const s = await snapshot(page), record = {name:cs.name,...s,boxes:await boxes(page),errors:trace.errors,screenshots:[await screenshot(page,cs.name+'-home')]};
      R.cases.push(record);
      check(cs.name+' landing correct terminal state',s.state===cs.expected,s.state);
      check(cs.name+' launch is fail closed when not ready',s.launchDisabled===(cs.expected!=='ready'));
      check(cs.name+' root document quarantined',s.quarantine);
      check(cs.name+' no frame or manual firmware input',s.iframes===0&&s.manualSelect===0);
      check(cs.name+' no horizontal overflow',s.width<=s.viewport+1,{width:s.width,viewport:s.viewport});
      check(cs.name+' no uncaught UI exception',trace.errors.length===0,trace.errors);
      check(cs.name+' no automatic original workflow',trace.engine_documents.length===0);
      check(cs.name+' no network request blocked during normal UI rendering',trace.blocked.length===0,trace.blocked);
      const baseline = old.cases.find(c=>c.name===cs.name);
      if (baseline) for (const sel of BOX_SELECTORS) {
        const before=baseline.metrics.boxes[sel],after=record.boxes[sel];
        check(cs.name+' V8 geometry '+sel, before&&after&&['x','y','width','height'].every(k=>Math.abs(before[k]-after[k])<=0.2),{before,after});
      }
      if (cs.expected==='ready') {
        check(cs.name+' exact visible firmware',s.version==='11.00',s.version);
        await page.locator('#launch').focus();
        check(cs.name+' primary action receives keyboard focus',await page.evaluate(()=>document.activeElement.id==='launch'));
        await page.keyboard.press('Enter');
        await page.waitForFunction(()=>document.body.getAttribute('data-mohandsco-identity')==='ready');
        const engine=await snapshot(page);
        check(cs.name+' primary action uses native same-origin document',new URL(page.url()).origin===BASE.origin&&new URL(page.url()).pathname==='/g2all/index.html',page.url());
        check(cs.name+' destination engine stays quarantined',engine.quarantine&&engine.scripts.every(src=>/^.*\/mohandsco\/(?:device|identity)\.js$/.test(src)),engine.scripts);
        check(cs.name+' original message remains visible',await page.locator('#msgs').isVisible());
        check(cs.name+' identity does not infer activation',/غير مؤكدة|لا تثبت تفعيل|لا تُعد شاشة التحميل دليلًا/.test(engine.text));
        record.screenshots.push(await screenshot(page,cs.name+'-quarantined-engine'));
      }
    } finally { await context.close(); }
  }
  await recoveryTests();
  await brandedEngineTests();
}

async function recoveryTests() {
  {
    const {context,page,trace}=await newCase({viewport:{width:1280,height:720},userAgent:UA('11.00')},()=>{window.__qaOnline=false;Object.defineProperty(navigator,'onLine',{get:()=>window.__qaOnline,configurable:true});});
    try {await openHome(page);let s=await snapshot(page);check('Offline landing blocks source start',s.state==='offline'&&s.launchDisabled,s.state);await screenshot(page,'offline');await page.evaluate(()=>{window.__qaOnline=true;window.dispatchEvent(new Event('online'));});await stable(page);s=await snapshot(page);check('Online event performs fresh detection',s.state==='ready'&&!s.launchDisabled);check('Offline recovery has no source execution',trace.engine_documents.length===0);}finally{await context.close();}
  }
  {
    const {context,page,trace}=await newCase({userAgent:UA('11.00')},()=>{Object.defineProperty(window,'localStorage',{get:()=>{throw Error('QA denied storage');}});Object.defineProperty(window,'sessionStorage',{get:()=>{throw Error('QA denied storage');}});});
    try{await openHome(page);check('Denied storage does not block fresh detection',(await snapshot(page)).state==='ready');check('Denied storage causes no uncaught exception',trace.errors.length===0);await screenshot(page,'storage-denied');}finally{await context.close();}
  }
  {
    const {context,page,trace}=await newCase({userAgent:UA('11.00')});
    try{await openHome(page,'?fw=5.05');await page.locator('#launch').click();await page.waitForFunction(()=>document.body.getAttribute('data-mohandsco-identity')==='ready');check('URL firmware query cannot override detected 11.00',new URL(page.url()).pathname==='/g2all/index.html',page.url());check('No external handoff from root query',trace.requests.every(r=>new URL(r.url).origin===BASE.origin));}finally{await context.close();}
  }
  {
    const {context,page,trace}=await newCase({userAgent:UA('11.00')});
    try{await openHome(page);await page.evaluate(()=>Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (PlayStation 4 11.99)',configurable:true}));await page.locator('#launch').click();await stable(page);let s=await snapshot(page);check('Primary action revalidates changed firmware',s.state==='unsupported'&&s.launchDisabled,s.state);check('Changed firmware cannot start source',trace.engine_documents.length===0);}finally{await context.close();}
  }
  {
    const {context,page}=await newCase({userAgent:UA('11.00')});
    try{await context.route('**/mohandsco/device.js',route=>route.abort('failed'));await openHome(page);const s=await snapshot(page);check('Missing detection script fails closed',s.state==='error'&&s.launchDisabled,s.state);await screenshot(page,'missing-device');}finally{await context.close();}
  }
  {
    const {context,page}=await newCase({userAgent:UA('11.00')});
    try{await openHome(page);await page.evaluate(()=>window.dispatchEvent(new ErrorEvent('error',{message:'QA synthetic UI failure'})));const s=await snapshot(page);check('Runtime script failure stops launch',s.state==='error'&&s.launchDisabled,s.state);check('Runtime error never announces activation',!s.text.includes('تم تفعيل'));await screenshot(page,'runtime-error');}finally{await context.close();}
  }
  {
    const {context,page,trace}=await newCase({userAgent:UA('11.00')});
    try{await openHome(page);await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await stable(page);let s=await snapshot(page);check('bfcache reopen performs fresh unconfirmed detection',s.state==='returned'&&s.text.includes('غير مؤكدة'),s.state);await screenshot(page,'returned');await page.reload({waitUntil:'load'});await stable(page);s=await snapshot(page);check('Fresh reopen has no saved activation',s.state==='ready'&&!s.text.includes('تم تفعيل'));check('Reopen does not start source automatically',trace.engine_documents.length===0);}finally{await context.close();}
  }
  await navigationTest();
}
async function navigationTest() {
  {
    const {context,page,trace}=await newCase({viewport:{width:1280,height:720},userAgent:UA('11.00')});
    let navigationAttempted=false;
    await context.route('**/g2all/index.html',async route=>{navigationAttempted=true;await route.fulfill({status:204,body:''});});
    try {
      await openHome(page);
      const cdp=await context.newCDPSession(page);
      const evaluate=async expression=>{
        const response=await cdp.send('Runtime.evaluate',{expression,returnByValue:true});
        if(response.exceptionDetails)throw Error('CDP QA expression failed: '+JSON.stringify(response.exceptionDetails));
        return response.result.value;
      };
      const capture=async name=>{const result=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});const file='mohandsco-'+LABEL+'-'+name+'.png';fs.writeFileSync(path.join(OUT,file),Buffer.from(result.data,'base64'));return file;};
      const before=await evaluate("document.querySelector('#launch').click();({state:document.body.getAttribute('data-state'),disabled:document.querySelector('#launch').disabled})");
      R.navigation_diagnostic={before,inspection:'Test-only HTTP 204 response prevents a new document from replacing the UI. Native own-origin navigation is attempted and no original workflow response is delivered.'};
      check('Native action enters navigating synchronously',before.state==='navigating',before);
      const afterShow=await evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:false}));document.body.getAttribute('data-state')");
      check('Nonpersisted pageshow does not reset pending navigation',afterShow==='navigating',afterShow);
      await capture('navigating');
      let stateValue='',started=Date.now();
      while(Date.now()-started<13000){stateValue=await evaluate("document.body.getAttribute('data-state')");if(stateValue==='navigation-timeout')break;await new Promise(resolve=>setTimeout(resolve,100));}
      const finalText=await evaluate('document.body.innerText');
      R.navigation_diagnostic.elapsed_ms=Date.now()-started;R.navigation_diagnostic.final_state=stateValue;R.navigation_diagnostic.navigation_attempted=navigationAttempted;
      check('Watchdog case made a real 204 navigation attempt',navigationAttempted);
      check('Real 10-second navigation watchdog leaves loading',stateValue==='navigation-timeout'&&finalText.includes('لم يتم تأكيد'),{state:stateValue,elapsed_ms:R.navigation_diagnostic.elapsed_ms});
      check('Source workflow was never delivered or executed in 204 fault case',trace.engine_documents.length===0&&trace.blocked.length===0,trace);
      await capture('navigation-timeout');
    } finally {await context.close();}
  }
}

async function brandedEngineTests() {
  for (const fixture of R.fixtures) {
    const {context,page,trace}=await newCase({viewport:{width:1280,height:720},userAgent:UA('11.00')});
    try{
      await page.goto(new URL('/'+fixture.file,BASE).href,{waitUntil:'load'});
      await page.waitForFunction(()=>document.body.getAttribute('data-mohandsco-identity')==='ready');
      await page.evaluate(()=>document.fonts.ready);await freeze(page);
      const s=await snapshot(page);
      check('Branded fixture renders identity: '+fixture.file,await page.locator('.mohandsco-identity').isVisible());
      check('Branded fixture shows actual detected badge: '+fixture.file,s.badge==='إصدار الجهاز: 11.00',s.badge);
      check('Branded fixture is isolated: '+fixture.file,s.quarantine&&s.scripts.every(src=>/^.*\/mohandsco\/(?:device|identity)\.js$/.test(src)),s.scripts);
      check('Branded fixture has no original script/binary network: '+fixture.file,trace.blocked.length===0,trace.blocked);
      check('Branded fixture no uncaught UI error: '+fixture.file,trace.errors.length===0,trace.errors);
      const msg=page.locator('#msgs').first();
      if(await msg.count())check('Original message remains visible: '+fixture.file,await msg.isVisible());
      const credit=page.locator('h1').filter({hasText:/Special Thanks|Designed by/}).last();
      if(await credit.count()){await credit.scrollIntoViewIfNeeded();check('Original developer credits remain visible: '+fixture.file,await credit.isVisible());await page.evaluate(()=>scrollTo(0,0));}
      check('Engine visual fixture no horizontal overflow: '+fixture.file,s.width<=s.viewport+1,{width:s.width,viewport:s.viewport});
      R.cases.push({name:'engine-'+fixture.file,...s,screenshot:await screenshot(page,'engine-'+fixture.file.replace(/\//g,'-').replace('.html','')),fixture_only:true});
    }finally{await context.close();}
  }
}

async function supplementaryTests() {
  const menu = fs.readFileSync(path.join(ROOT,'source-menu.html'),'utf8');
  const original = baselineHTML('index.html');
  check('Source menu preserves all original script blocks',scripts(original).every(tag=>scripts(menu).includes(tag)));
  check('Source menu preserves all original inline handlers',nativeHandlers(original).every(tag=>menu.includes(tag)));
  for(const v of ['5.05','6.72','9.00']) {
    const {context,page,trace}=await newCase({viewport:{width:1280,height:720},userAgent:UA(v)});
    try {
      await openHome(page);const bounds=await page.locator('#launch').boundingBox();
      check('Primary button fits initial 720p viewport '+v,!!bounds&&bounds.y>=0&&bounds.y+bounds.height<=720,bounds);
      await page.locator('#launch').focus();await page.keyboard.press('Enter');
      await page.waitForFunction(()=>document.body.getAttribute('data-mohandsco-identity')==='ready');
      const expected={'5.05':'/505/index.html','6.72':'/672goldhen/index.html','9.00':'/900goldhen/index.html'}[v];
      check('Native quarantined route '+v,new URL(page.url()).pathname===expected,page.url());
      check('Destination badge reflects current firmware '+v,(await snapshot(page)).badge==='إصدار الجهاز: '+v);
      check('Route has zero original engine or binary requests '+v,trace.blocked.length===0,trace.blocked);
      await screenshot(page,'supplement-route-'+v);
    } finally {await context.close();}
  }
  {
    const {context,page,trace}=await newCase({viewport:{width:1280,height:720},userAgent:UA('11.00')});
    try {
      await page.goto(new URL('/g2all/index.html',BASE).href,{waitUntil:'load'});
      await page.waitForFunction(()=>document.body.getAttribute('data-mohandsco-identity')==='ready');
      const originalMessage=await page.locator('#msgs').textContent();
      const firstNote=await page.locator('#mohandsco-source-note').textContent();
      check('Modern desktop browser limitation is truthful',firstNote.includes('لا يعلن واجهة تخزين المصدر')&&firstNote.includes('غير مؤكدة'),firstNote);
      await page.waitForFunction(()=>document.querySelector('#mohandsco-source-note').textContent.includes('استمرار الانتظار'),null,{timeout:23000});
      const laterNote=await page.locator('#mohandsco-source-note').textContent();
      check('Real 20-second notice keeps operation unconfirmed',laterNote.includes('ليس دليل نجاح أو فشل')&&laterNote.includes('غير مؤكدة'),laterNote);
      check('Own watchdog never rewrites original source message',(await page.locator('#msgs').textContent())===originalMessage,originalMessage);
      check('Long-wait source message stays visible',await page.locator('#msgs').isVisible());
      await screenshot(page,'supplement-real-20-second-notice');
      await page.evaluate(()=>{Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (PlayStation 4 11.02)',configurable:true});window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
      check('Engine bfcache badge detects current firmware',(await snapshot(page)).badge==='إصدار الجهاز: 11.02');
      check('Engine bfcache does not present prior message as current proof',(await page.locator('#mohandsco-source-note').textContent()).includes('جلسة سابقة'));
      check('Engine bfcache retains original message verbatim',(await page.locator('#msgs').textContent())===originalMessage);
      await page.evaluate(()=>window.dispatchEvent(new ErrorEvent('error',{message:'QA notice error'})));
      check('Own source error notice remains unconfirmed',(await page.locator('#mohandsco-source-note').textContent()).includes('لم يتم تأكيد'));
      check('Own source error notice preserves original message',(await page.locator('#msgs').textContent())===originalMessage);
      check('Supplementary source test has zero original engine or binary requests',trace.blocked.length===0,trace.blocked);
      await screenshot(page,'supplement-source-return-and-error');
    } finally {await context.close();}
  }
  for(const cs of [{name:'source-menu-phone',ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'},{name:'source-menu-unknown',ua:'Mozilla/5.0 (PlayStation 4)'}]) {
    const {context,page,trace}=await newCase({viewport:{width:390,height:844},userAgent:cs.ua});
    try {
      await page.goto(new URL('/source-menu.html',BASE).href,{waitUntil:'load'});
      await page.waitForFunction(()=>document.body.getAttribute('data-mohandsco-identity')==='ready');
      const s=await snapshot(page);
      check(cs.name+' never invents firmware',s.badge==='إصدار الجهاز غير معلن',s.badge);
      check(cs.name+' has one visible identity header',await page.locator('.mohandsco-identity').count()===1&&await page.locator('.mohandsco-identity').isVisible());
      check(cs.name+' original menu credits remain in content',s.text.includes('GamerHack'));
      check(cs.name+' only owned scripts execute',s.scripts.every(src=>/\/mohandsco\/(?:device|identity)\.js$/.test(src)),s.scripts);
      check(cs.name+' no original network or uncaught UI errors',trace.blocked.length===0&&trace.errors.length===0,{blocked:trace.blocked,errors:trace.errors});
      await screenshot(page,cs.name);
    } finally {await context.close();}
  }
}

async function main() {
  fs.mkdirSync(OUT, {recursive: true});
  auditFixtures();
  if (FIXTURE_ONLY) { R.completed = true; return; }
  for (const file of ['index.html', 'mohandsco/theme.css', 'mohandsco/device.js', 'mohandsco/identity.js', 'mohandsco/landing.js']) {
    if (!fs.existsSync(path.join(ROOT, file))) throw Error('Required root-owned implementation is not yet available: ' + file);
    R.source_sha256[file] = sha(fs.readFileSync(path.join(ROOT, file)));
  }
  ownImplementationChecks();
  BASE = REMOTE ? new URL(REMOTE) : await startServer();
  if (REMOTE && BASE.protocol !== 'https:') throw Error('Staging requires HTTPS.');
  R.url = BASE.href;
  R.browser_availability = {chromium: fs.existsSync(chromium.executablePath()), webkit: fs.existsSync(webkit.executablePath()), edge: 'Installed channel requested'};
  browser = await chromium.launch({channel: 'msedge', headless: true});
  R.browser_version = browser.version();
  if(ENGINE_ONLY)await brandedEngineTests();else if(NAVIGATION_ONLY)await navigationTest();else if(SUPPLEMENT_ONLY)await supplementaryTests();else await landingTests();
  for (const [file, expected] of Object.entries(R.source_sha256)) check('Source unchanged through QA: ' + file, sha(fs.readFileSync(path.join(ROOT, file))) === expected);
  R.completed = true;
}
main().catch(error => { R.fatal = error.stack; process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  R.summary = {completed: R.completed && !R.fatal, passed: R.checks.filter(c => c.pass).length, total: R.checks.length, failed: R.checks.filter(c => !c.pass).length};
  if (R.summary.failed) process.exitCode = 1;
  fs.mkdirSync(OUT, {recursive: true});
  const target = path.join(OUT, `mohandsco-${FIXTURE_ONLY ? 'fixtures' : LABEL+(ENGINE_ONLY?'-engines':NAVIGATION_ONLY?'-navigation':SUPPLEMENT_ONLY?'-supplement':'')}-qa.json`);
  fs.writeFileSync(target, JSON.stringify(R, null, 2) + '\n');
  console.log(JSON.stringify({report: target, summary: R.summary, fatal: R.fatal || null}));
});
