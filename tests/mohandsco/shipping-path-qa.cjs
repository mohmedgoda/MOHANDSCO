/* Focused /MOHANDSCO/ shipping-path QA. No shipping writes or upstream execution. */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const cp = require('child_process');
const {chromium} = require('C:/Users/10/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'reports/mohandsco/final-release');
const PREFIX = '/MOHANDSCO/';
const CHECKPOINT = '391f33bbe88142b17000ef072f8e141ef34ca8b4';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const read = file => fs.readFileSync(path.join(ROOT, file));
const json = file => JSON.parse(read(file).toString('utf8'));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const git = args => cp.execFileSync('git', ['-C', ROOT, ...args], {windowsHide: true, maxBuffer: 16000000});
const ps4UA = version => `Mozilla/5.0 (PlayStation 4 ${version}) AppleWebKit/605.1.15 (KHTML, like Gecko)`;
const implementation = json('reports/mohandsco/implementation.json');
const change = json('reports/mohandsco/final-release/SHIPPING_PATH_CHANGE.json');
const prior = json('reports/mohandsco/qa/mohandsco-local-supplement-qa.json');
const pages = ['index.html', 'source-menu.html', ...implementation.modified_ui_pages];
const ownedScriptFiles = ['mohandsco/device.js', 'mohandsco/landing.js', 'mohandsco/identity.js'];
const ownedScripts = new Set(ownedScriptFiles.map(x => PREFIX + x));
const scripts = html => html.match(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi) || [];
const handlers = html => html.match(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi) || [];
const attrs = html => [...html.matchAll(/\b(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)].map(x => x[1] ?? x[2] ?? x[3]);
const sourceURL = file => new URL(PREFIX + (file === 'index.html' ? '' : file), 'http://fixture.invalid');
const checks = [];
const check = (name, pass, detail) => checks.push({name, pass: !!pass, ...(detail === undefined ? {} : {detail})});
const R = {
  recorded_utc: new Date().toISOString(), scope: 'Fresh focused shipping URL rebasing checks only',
  checkpoint: CHECKPOINT, ui_version: implementation.ui_version, public_base_path: PREFIX,
  source_root: ROOT, completed: false, published: false, production_mutated: false,
  physical_ps4_tests: 0, upstream_scripts_executed: 0, payloads_executed: 0,
  appcache_manifests_executed: 0, checks, html: [], routes: [], manifests: [],
  fixtures: [], browser_cases: [], requests: [], denied_requests: [],
  prior_evidence: ['docs/mohandsco/PROJECT_STATE.md', 'reports/mohandsco/final-release/SHIPPING_PATH_CHANGE.json',
    'reports/mohandsco/qa/MOHANDSCO_QA_FINAL.json', 'reports/mohandsco/qa/mohandsco-local-navigation-qa.json',
    'reports/mohandsco/qa/mohandsco-local-engines-qa.json', 'reports/mohandsco/qa/mohandsco-local-supplement-qa.json',
    'reports/mohandsco/deployment/PREVIEW_TEST_REVIEW_AR.md'].map(file => ({file, sha256: sha(read(file))})),
  limits: [
    'This is local installed Microsoft Edge with PS4 user-agent simulation; it is not physical PS4, cloud-browser, GoldHEN activation, or full-engine certification.',
    'The localhost fixture removes original source scripts, inline handlers and AppCache attributes only in memory; it never writes its sanitizer into shipping HTML.',
    'Shipping owned scripts, CSS, images and fonts are served from current source bytes. Original source controls and messages are retained visually, but original actions do not run in this fixture.',
    'Upstream executable resources, binaries, original manifests, workers and network APIs are denied. Manifest bytes are inspected statically only.',
    'Only new /MOHANDSCO/ path changes and their narrow preservation guards are tested. Prior 447/254/200 suites are not rerun or newly certified.',
    'No public URL is tested or deployed, and no hosting setting is changed. A generated public UI preview remains a separate quarantined artifact, not a final engine release.'
  ]
};
let server, browser, origin;
const assetFiles = new Set(['style.css', 'img.jpg', 'btc.jpg', 'eth.jpg']);
function allFiles(dir) {
  return fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true}).flatMap(e => e.isDirectory() ? allFiles(dir + '/' + e.name) : [dir + '/' + e.name]);
}
for (const file of allFiles('mohandsco')) assetFiles.add(file);
const shippingFiles = [...new Set([...pages, ...assetFiles, ...implementation.cache_manifests_extended, 'tools/prepare-mohandsco.py'])].filter(file => fs.existsSync(path.join(ROOT, file)));
const beforeHashes = Object.fromEntries(shippingFiles.map(file => [file, sha(read(file))]));

function staticAudit() {
  R.git_head = git(['rev-parse', 'HEAD']).toString().trim();
  R.git_branch = git(['branch', '--show-current']).toString().trim();
  check('Expected active source branch and checkpoint', R.git_branch === 'work/mohandsco-v9-design-lock' && R.git_head === CHECKPOINT);
  check('Change receipt and implementation identify the same UI', change.checkpoint === CHECKPOINT && change.ui_version === implementation.ui_version && implementation.ui_version === 'a3f1d1c33cd49d5e');
  check('Exactly 17 reviewed HTML documents', pages.length === 17 && new Set(pages).size === 17);
  for (const item of change.changes.filter(c => c.reverse_matches_checkpoint !== undefined)) {
    const now = read(item.file), baseline = git(['show', CHECKPOINT + ':' + item.file]);
    const reversed = Buffer.from(now.toString('utf8').replaceAll('/MOHANDSCO/', '/'));
    check('Only authorized URL rebasing: ' + item.file, reversed.equals(baseline) && sha(now) === item.after_sha256, {sha256: sha(now)});
  }
  const device = require(path.join(ROOT, 'mohandsco/device.js'));
  check('Exact route inventory retains the prior 37 reviewed versions', prior.exact_local_routes.length === 37 && JSON.stringify(device.versions) === JSON.stringify(prior.exact_local_routes.map(r => r.version)));
  for (const route of prior.exact_local_routes) {
    const expected = PREFIX.slice(0, -1) + route.target;
    const info = device.classify(ps4UA(route.version));
    const url = new URL(info.target, 'http://fixture.invalid' + PREFIX);
    const result = {version: route.version, prior_target: route.target, expected, actual: info.target, state: info.state};
    R.routes.push(result);
    check('Exact firmware stays in shipping prefix: ' + route.version,
      info.state === 'ready' && info.target === expected && url.origin === 'http://fixture.invalid' && url.pathname.startsWith(PREFIX) && fs.existsSync(path.join(ROOT, url.pathname.slice(PREFIX.length))), result);
  }
  for (const file of pages) {
    const html = read(file).toString('utf8');
    const ownRefs = attrs(html).filter(ref => /(?:^|\/)mohandsco\//i.test(ref)).map(ref => {
      const resolved = new URL(ref, sourceURL(file));
      const local = resolved.pathname.slice(PREFIX.length);
      return {literal: ref, resolved: resolved.pathname, exists: resolved.origin === 'http://fixture.invalid' && resolved.pathname.startsWith(PREFIX) && fs.existsSync(path.join(ROOT, local))};
    });
    const sourceFile = file === 'source-menu.html' ? 'index.html' : file;
    let originalScriptCount = 0, originalHandlerCount = 0;
    if (file !== 'index.html') {
      const original = git(['show', implementation.base + ':' + sourceFile]).toString('utf8');
      const oldScripts = scripts(original), oldHandlers = handlers(original);
      originalScriptCount = oldScripts.length; originalHandlerCount = oldHandlers.length;
      const currentScripts = scripts(html);
      let cursor = 0;
      const retained = oldScripts.every(tag => { const at = currentScripts.indexOf(tag, cursor); cursor = at + 1; return at >= 0; });
      check('Original source scripts and handlers remain in shipping: ' + file, retained && oldHandlers.every(h => html.includes(h)), {scripts: oldScripts.length, handlers: oldHandlers.length});
    }
    R.html.push({file, sha256: sha(read(file)), owned_references: ownRefs, original_script_count: originalScriptCount, original_handler_count: originalHandlerCount});
    check('Owned HTML references resolve within prefix: ' + file, ownRefs.length >= 3 && ownRefs.every(r => r.exists), ownRefs);
  }
  for (const file of ['mohandsco/theme.css', 'mohandsco/style.css']) {
    const urls = [...read(file).toString('utf8').matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)].map(x => new URL(x[1], sourceURL(file)));
    check('Owned CSS assets resolve within prefix: ' + file, urls.length > 0 && urls.every(u => u.pathname.startsWith(PREFIX) && fs.existsSync(path.join(ROOT, u.pathname.slice(PREFIX.length)))), urls.map(u => u.pathname));
  }
  const expectedResources = ['theme.css', 'device.js', 'identity.js'].map(f => PREFIX + 'mohandsco/' + f)
    .concat(['atmosphere.jpg', 'brand.png', 'console.png', 'gamer.png', 'Cairo-400.woff', 'Cairo-700.woff'].map(f => PREFIX + 'mohandsco/assets/' + f));
  check('Exactly nine reviewed owned cache resources', JSON.stringify(implementation.cache_resources) === JSON.stringify(expectedResources));
  for (const file of implementation.cache_manifests_extended) {
    const original = git(['show', implementation.base + ':' + file]);
    const current = read(file), tail = current.subarray(original.length).toString('utf8');
    const nl = original.includes(Buffer.from('\r\n')) ? '\r\n' : '\n';
    const expectedTail = nl + '# MOHANDSCO presentation ' + implementation.ui_version + '; original entries unchanged' + nl + 'CACHE:' + nl + expectedResources.join(nl) + nl;
    const resources = expectedResources.map(ref => {
      const u = new URL(ref, sourceURL(file));
      return {literal: ref, resolved: u.pathname, exists: u.pathname.startsWith(PREFIX) && fs.existsSync(path.join(ROOT, u.pathname.slice(PREFIX.length)))};
    });
    const originalPrefixExact = current.subarray(0, original.length).equals(original);
    R.manifests.push({file, original_bytes: original.length, original_sha256: sha(original), current_sha256: sha(current), original_prefix_exact: originalPrefixExact, appended_resources: resources});
    check('Original manifest prefix is byte-exact: ' + file, originalPrefixExact);
    check('Manifest appends only current version and nine prefixed resources: ' + file, tail === expectedTail && resources.every(r => r.exists));
  }
  for (const [file, expected] of Object.entries(implementation.own_asset_hashes)) {
    const actual = sha(read('mohandsco/assets/' + file));
    check('Protected V8 asset hash unchanged: ' + file, actual === expected, {expected, actual});
  }
  for (const file of ['mohandsco/style.css', 'mohandsco/landing.css', 'mohandsco/landing.js', 'style.css']) {
    check('Protected style or behavior is checkpoint-exact: ' + file, read(file).equals(git(['show', CHECKPOINT + ':' + file])), {sha256: sha(read(file))});
  }
}

/* Test-only transformation. Retain owned script tags exactly in place. */
function inertHTML(file) {
  const source = read(file).toString('utf8');
  let removedScripts = 0;
  const html = source.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, tag => {
    const match = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const url = match && new URL(match[1] ?? match[2] ?? match[3], sourceURL(file));
    if (url && url.origin === 'http://fixture.invalid' && ownedScripts.has(url.pathname)) return tag;
    removedScripts++; return '';
  }).replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+manifest\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  if (handlers(html).length || /\smanifest\s*=/i.test(html) || /<(?:iframe|object|embed|base)\b|javascript:|http-equiv\s*=\s*["']?refresh/i.test(html)) throw Error('Unexpected active construct in fixture: ' + file);
  const fixture = {file, removed_source_scripts: removedScripts, removed_source_handlers: handlers(source).length, removed_manifest_attributes: (source.match(/\smanifest\s*=/gi) || []).length, shipping_sha256: sha(source), fixture_sha256: sha(html)};
  if (!R.fixtures.some(f => f.file === file)) R.fixtures.push(fixture);
  return html;
}
const csp = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'";
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.woff':'font/woff','.txt':'text/plain; charset=utf-8'};
function fileFor(url) {
  if (!url.pathname.startsWith(PREFIX)) return null;
  const name = decodeURIComponent(url.pathname.slice(PREFIX.length)) || 'index.html';
  if (name.includes('..') || name.includes('\\') || (!pages.includes(name) && !assetFiles.has(name))) return null;
  if (path.extname(name) === '.js' && !ownedScriptFiles.includes(name)) return null;
  return name;
}
function permitted(url, type) {
  const file = fileFor(url);
  if (!file) return false;
  if (type === 'document') return pages.includes(file);
  if (type === 'script') return ownedScripts.has(url.pathname);
  if (type === 'stylesheet') return path.extname(file) === '.css';
  if (type === 'image') return /\.(?:png|jpg)$/.test(file);
  if (type === 'font') return path.extname(file) === '.woff';
  return false;
}
async function serve() {
  for (const file of pages) inertHTML(file);
  check('All 17 in-memory fixtures exclude upstream scripts, handlers and manifests', R.fixtures.length === 17);
  server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://fixture.invalid'), file = fileFor(u);
    if (!file || !fs.existsSync(path.join(ROOT, file))) { res.writeHead(403, {'content-type':'text/plain'}); return res.end('Focused QA fixture denies unapproved resource'); }
    const body = pages.includes(file) ? Buffer.from(inertHTML(file)) : read(file);
    res.writeHead(200, {'content-type':mime[path.extname(file)] || 'application/octet-stream', 'cache-control':'no-store', 'content-security-policy':csp, 'x-content-type-options':'nosniff', 'x-qa-inert-source':'true'});
    res.end(body);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
  R.fixture_origin = origin;
  for (const pathname of ['/mohandsco/device.js', PREFIX + 'g2all/css/main.js', PREFIX + 'g2all/goldhen.bin', PREFIX + 'g2all/css.manifest']) {
    const status = await new Promise((resolve, reject) => http.get(origin + pathname, r => { r.resume(); r.on('end', () => resolve(r.statusCode)); }).on('error', reject));
    check('Fixture refuses unapproved or executable URL: ' + pathname, status === 403, {status});
  }
}
async function newCase(name, options) {
  const context = await browser.newContext({serviceWorkers:'block', viewport:{width:1280,height:720}, ...options});
  const trace = {name, requests:[], errors:[], failures:[]};
  await context.route('**/*', async route => {
    const req = route.request(), u = new URL(req.url());
    const item = {case:name, pathname:u.pathname, resource:req.resourceType(), method:req.method()};
    R.requests.push(item); trace.requests.push(item);
    if (u.origin !== origin || !permitted(u, req.resourceType())) { R.denied_requests.push(item); return route.abort('blockedbyclient'); }
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => trace.errors.push(String(e)));
  page.on('requestfailed', req => trace.failures.push({url:req.url(),failure:req.failure()}));
  return {context,page,trace};
}
async function visualAssets(page, family) {
  return page.evaluate(async family => {
    await document.fonts.load('400 18px ' + family, 'مهندسكو');
    await document.fonts.load('700 18px ' + family, 'مهندسكو');
    await document.fonts.ready;
    const image = document.querySelector('.brand img, .mohandsco-home img');
    return {brand: image ? {src:new URL(image.src).pathname, complete:image.complete, width:image.naturalWidth, alt:image.alt} : null,
      family:getComputedStyle(document.body).fontFamily, fonts:[...document.fonts].map(f => ({family:f.family,weight:f.weight,status:f.status})),
      width:innerWidth, scrollWidth:document.documentElement.scrollWidth};
  }, family);
}
async function browserAudit() {
  browser = await chromium.launch({executablePath:EDGE, headless:true});
  R.browser = {name:'Microsoft Edge',version:browser.version(),executable:EDGE,playwright:'C:/Users/10/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'};
  const main = await newCase('ps4-11-primary-handoff', {userAgent:ps4UA('11.00')});
  await main.page.goto(origin + PREFIX);
  await main.page.waitForFunction(() => document.body.dataset.state === 'ready');
  const initial = await main.page.evaluate(() => ({path:location.pathname, state:document.body.dataset.state,version:document.getElementById('version').textContent,disabled:document.getElementById('launch').disabled,storage:{local:Object.keys(localStorage),session:Object.keys(sessionStorage)}}));
  check('PS4 11.00 begins ready at prefixed home', initial.path === PREFIX && initial.state === 'ready' && initial.version === '11.00' && !initial.disabled, initial);
  check('No source navigation occurs before primary action', main.trace.requests.filter(r => r.resource === 'document').length === 1);
  const routes = await main.page.evaluate(versions => versions.map(v => ({version:v, ...window.MohandscoDevice.classify('Mozilla/5.0 (PlayStation 4 ' + v + ') AppleWebKit/605.1.15 (KHTML, like Gecko)')})), prior.exact_local_routes.map(r => r.version));
  check('Installed Edge confirms all 37 exact prefixed route mappings', routes.length === 37 && routes.every(r => r.state === 'ready' && r.target === R.routes.find(x => x.version === r.version).expected), routes);
  const homeAssets = await visualAssets(main.page, 'Cairo');
  check('Prefixed home branding and both Cairo weights load', homeAssets.brand?.complete && homeAssets.brand.width > 0 && homeAssets.brand.src === PREFIX + 'mohandsco/assets/brand.png' && homeAssets.fonts.length === 2 && homeAssets.fonts.every(f => f.status === 'loaded'), homeAssets);
  await Promise.all([main.page.waitForURL(origin + PREFIX + 'g2all/index.html'), main.page.locator('#launch').click()]);
  await main.page.waitForSelector('body[data-mohandsco-identity="ready"]');
  const handoff = await main.page.evaluate(() => ({path:location.pathname,badge:document.getElementById('mohandsco-fw-badge').textContent,home:[...document.querySelectorAll('#mohandsco-identity a')].map(a => a.pathname),message:document.getElementById('msgs')?.textContent,handlers:[...document.querySelectorAll('*')].flatMap(e => e.getAttributeNames().filter(a => /^on/i.test(a))),scripts:[...document.scripts].map(s => new URL(s.src).pathname),manifest:document.documentElement.getAttribute('manifest')}));
  check('Primary action reaches exact prefixed g2all source fixture', handoff.path === PREFIX + 'g2all/index.html' && handoff.badge.includes('11.00'), handoff);
  check('Both identity home links return to shipping prefix', handoff.home.length === 2 && handoff.home.every(u => u === PREFIX));
  check('Source fixture retains original message and executes owned scripts only', handoff.message.includes('Loading GoldHEN') && handoff.handlers.length === 0 && handoff.manifest === null && handoff.scripts.length === 2 && handoff.scripts.every(s => ownedScripts.has(s)));
  const sourceAssets = await visualAssets(main.page, 'MohandscoCairo');
  check('Prefixed source branding and both Cairo weights load', sourceAssets.brand?.complete && sourceAssets.brand.width > 0 && sourceAssets.fonts.length === 2 && sourceAssets.fonts.every(f => f.status === 'loaded'), sourceAssets);
  await main.page.screenshot({path:path.join(OUT, 'shipping-path-source-evidence.png'),fullPage:false});
  await Promise.all([main.page.waitForURL(origin + PREFIX), main.page.locator('#mohandsco-identity a').last().click()]);
  await main.page.waitForFunction(() => ['ready','returned'].includes(document.body.dataset.state));
  const returned = await main.page.evaluate(() => ({path:location.pathname,state:document.body.dataset.state,note:document.getElementById('note').textContent}));
  check('Actual home link returns to prefixed landing with uncertainty note', returned.path === PREFIX && ['ready','returned'].includes(returned.state) && /غير مؤكدة|تحتاج تحققًا/.test(returned.note), returned);
  await main.page.reload();
  await main.page.waitForFunction(() => document.body.dataset.state === 'ready');
  const reopened = await main.page.evaluate(() => ({path:location.pathname,state:document.body.dataset.state,note:document.getElementById('note').textContent,activation:window.MohandscoDevice.activation,local:Object.keys(localStorage),session:Object.keys(sessionStorage)}));
  check('Reopening retains prefix without saved success', reopened.path === PREFIX && reopened.state === 'ready' && reopened.activation === 'unverified' && reopened.local.length === 0 && reopened.session.length === 0 && /تحتاج تحققًا/.test(reopened.note), reopened);
  R.browser_cases.push({name:main.trace.name,initial,home_assets:homeAssets,handoff,source_assets:sourceAssets,returned,reopened,...main.trace});
  await main.context.close();

  const inventory = await newCase('17-html-own-reference-loads', {userAgent:ps4UA('11.00')});
  for (const file of pages) {
    const start = inventory.trace.requests.length;
    const response = await inventory.page.goto(origin + PREFIX + (file === 'index.html' ? '' : file));
    if (file === 'index.html') await inventory.page.waitForFunction(() => document.body.dataset.state === 'ready');
    else await inventory.page.waitForSelector('body[data-mohandsco-identity="ready"]');
    const data = await inventory.page.evaluate(prefix => ({path:location.pathname,scripts:[...document.scripts].map(s => new URL(s.src).pathname),refs:[...document.querySelectorAll('[href],[src]')].flatMap(e => ['href','src'].filter(a => e.hasAttribute(a)).map(a => e.getAttribute(a))).filter(s => /(?:^|\/)mohandsco\//.test(s)).map(s => new URL(s,location.href).pathname),home:[...document.querySelectorAll('#mohandsco-identity a')].map(a => a.pathname),sourceControls:document.querySelectorAll('.btn').length}), PREFIX);
    const expected = R.html.find(h => h.file === file).owned_references.map(r => r.resolved);
    const loaded = inventory.trace.requests.slice(start).map(r => r.pathname);
    check('Browser loads owned refs for shipping HTML: ' + file, response.status() === 200 && data.path.startsWith(PREFIX) && expected.every(ref => loaded.includes(ref)) && data.refs.every(ref => ref.startsWith(PREFIX)) && data.scripts.every(ref => ownedScripts.has(ref)) && (file === 'index.html' || (data.home.length === 2 && data.home.every(ref => ref === PREFIX))), {path:data.path,expected_refs:expected,observed_owned_refs:data.refs,source_controls:data.sourceControls});
  }
  R.browser_cases.push({...inventory.trace});
  await inventory.context.close();

  const mobile = await newCase('android-mobile-no-launch', {viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/125.0.0.0 Mobile Safari/537.36'});
  await mobile.page.goto(origin + PREFIX);
  await mobile.page.waitForFunction(() => document.body.dataset.state === 'not-ps4');
  const mobileState = await mobile.page.evaluate(() => ({path:location.pathname,state:document.body.dataset.state,disabled:document.getElementById('launch').disabled,note:document.getElementById('note').textContent}));
  await mobile.page.locator('#launch').dispatchEvent('click');
  await mobile.page.waitForTimeout(1000);
  check('Mobile stays at prefixed home with launch unavailable', mobileState.path === PREFIX && mobileState.state === 'not-ps4' && mobileState.disabled && mobile.page.url() === origin + PREFIX && mobile.trace.requests.filter(r => r.resource === 'document').length === 1, mobileState);
  R.browser_cases.push({...mobile.trace,state:mobileState});
  await mobile.context.close();
  check('No browser case delivered or attempted upstream executable requests', R.denied_requests.length === 0, R.denied_requests);
  check('No JavaScript error in focused browser cases', R.browser_cases.every(c => c.errors.length === 0), R.browser_cases.map(c => ({name:c.name,errors:c.errors})));
}
function finish() {
  R.source_guards = shippingFiles.map(file => ({file,before_sha256:beforeHashes[file],after_sha256:sha(read(file)),unchanged:sha(read(file)) === beforeHashes[file]}));
  check('QA left all observed shipping files byte-unchanged', R.source_guards.every(f => f.unchanged));
  check('Historical reports remain byte-unchanged', R.prior_evidence.every(f => sha(read(f.file)) === f.sha256));
  R.summary = {completed:R.completed,passed:checks.filter(c => c.pass).length,total:checks.length,failed:checks.filter(c => !c.pass).length,route_count:R.routes.length,html_documents:R.html.length,owned_html_references:R.html.reduce((n,h) => n + h.owned_references.length,0),manifests:R.manifests.length,owned_manifest_resource_resolutions:R.manifests.reduce((n,m) => n + m.appended_resources.length,0),browser_cases:R.browser_cases.length};
  R.summary.completed = R.completed && R.summary.failed === 0;
  const md = '# Focused shipping path tests\n\n' +
    `Recorded ${R.recorded_utc}. UI \`${R.ui_version}\`; source checkpoint \`${CHECKPOINT}\`.\n\n` +
    `Result: ${R.summary.passed}/${R.summary.total} focused assertions passed, ${R.summary.failed} failed. Completed: ${R.summary.completed}.\n\n` +
    `The current shipping sources were checked independently of the generated public preview. Exactly ${R.summary.route_count} firmware mappings resolve beneath \`${PREFIX}\`; ${R.summary.html_documents} HTML documents contain ${R.summary.owned_html_references} owned references that resolve in that prefix. Ten manifests retain their original byte prefixes and resolve all ${R.summary.owned_manifest_resource_resolutions} appended owned resource references. Protected V8 assets, primary styles and landing behavior remain checkpoint-identical.\n\n` +
    `Installed Microsoft Edge ${R.browser?.version || 'unavailable'} ran a localhost fixture from shipping bytes. The PS4 11.00 primary action reached \`${PREFIX}g2all/index.html\`, the identity home link returned to \`${PREFIX}\`, branding and both Cairo weights loaded, mobile launch stayed unavailable, and reopening retained no saved success. The in-memory fixture stripped only original script blocks, inline event handlers and AppCache attributes; no sanitizer was written into shipping files. All 17 source documents loaded their owned references in this fixture.\n\n` +
    'Evidence image: `shipping-path-source-evidence.png` (inert local source fixture only).\n\n' +
    '## Scope limits\n\n' + R.limits.map(x => '- ' + x).join('\n') + '\n\n' +
    (R.fatal ? 'Harness error: `' + R.fatal.replaceAll('`', "'") + '`\n\n' : '') +
    'Run: `node tests/mohandsco/shipping-path-qa.cjs`. Detailed assertions, routes, hashes, fixture transforms and request records are in `SHIPPING_PATH_TESTS.json`.\n';
  fs.writeFileSync(path.join(OUT,'SHIPPING_PATH_TESTS.json'), JSON.stringify(R,null,2) + '\n');
  fs.writeFileSync(path.join(OUT,'SHIPPING_PATH_TESTS.md'), md);
  console.log(JSON.stringify({report:'reports/mohandsco/final-release/SHIPPING_PATH_TESTS.json',summary:R.summary,browser:R.browser,fatal:R.fatal,failures:checks.filter(c => !c.pass)}));
  if (!R.summary.completed) process.exitCode = 1;
}
(async () => {
  fs.mkdirSync(OUT,{recursive:true});
  try {
    staticAudit();
    if (checks.some(c => !c.pass)) throw Error('Static shipping guard failed; browser not started.');
    await serve(); await browserAudit(); R.completed = true;
  } catch(e) { R.fatal = e.stack || String(e); }
  finally {
    if (browser) await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
    finish();
  }
})();
