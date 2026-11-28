"""Publish generated UI output with an isolated Git index; never change source HEAD/main."""
from pathlib import Path
import datetime, hashlib, json, os, subprocess, tomllib, urllib.error, urllib.request

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'release/mohandsco/github-pages-preview'
OUT=ROOT/'reports/mohandsco/github-pages'
BRANCH='gh-pages-mohandsco-preview'
REPO='mohmedgoda/MOHANDSCO'
BASE_PRODUCTION='bf2cd1ff-b962-4176-a4fd-277f73992468'

def git(args, *, env=None, input=None):
    return subprocess.check_output(['git','-C',str(ROOT),*args],env=env,input=input,stderr=subprocess.STDOUT)

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    source_head=git(['rev-parse','HEAD']).decode().strip()
    source_branch=git(['branch','--show-current']).decode().strip()
    if source_branch!='work/mohandsco-v9-design-lock':raise RuntimeError('Unexpected source branch')
    env=os.environ.copy();env['GIT_TERMINAL_PROMPT']='0';env['GCM_INTERACTIVE']='Never'
    credential=subprocess.run(['git','-C',str(ROOT),'-c','credential.interactive=never','credential','fill'],input='protocol=https\nhost=github.com\nusername=mohmedgoda\npath='+REPO+'.git\n\n',capture_output=True,text=True,env=env,timeout=25)
    if credential.returncode:raise RuntimeError('Official GitHub authentication needed')
    values=dict(line.split('=',1) for line in credential.stdout.splitlines() if '=' in line)
    def api(path,method='GET',body=None):
        request=urllib.request.Request('https://api.github.com'+path,data=None if body is None else json.dumps(body).encode(),method=method,headers={'Authorization':'Bearer '+values['password'],'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'MOHANDSCO-Pages-preview'})
        try:
            with urllib.request.urlopen(request,timeout=40) as response:return response.status,json.load(response)
        except urllib.error.HTTPError as error:
            return error.code,json.load(error)
    status,user=api('/user');assert status==200 and user['login']=='mohmedgoda'
    status,repo=api('/repos/'+REPO);assert status==200 and repo['permissions']['push'] and repo['permissions']['admin']
    status,site_before=api('/repos/'+REPO+'/pages')
    if status==200 and site_before.get('source',{}).get('branch')!=BRANCH:raise RuntimeError('Existing Pages site uses another branch; do not replace its configuration')
    if status not in {200,404}:raise RuntimeError('Cannot inspect Pages configuration: '+str(status))
    source_main=git(['ls-remote','--heads','origin','main'],env=env).decode().strip()
    if not source_main.startswith('52edf4c347a407c58880304b9c17d0c4cc6aace0\t'):raise RuntimeError('Remote main changed; inspect before publication')
    cf_config=Path.home()/'AppData/Roaming/xdg.config/.wrangler/config/default.toml'
    cf_token=tomllib.loads(cf_config.read_text(encoding='utf-8'))['oauth_token']
    request=urllib.request.Request('https://api.cloudflare.com/client/v4/accounts/b46b83d76929372773d8d36fa5e4a5f0/pages/projects/mohandsco',headers={'Authorization':'Bearer '+cf_token})
    with urllib.request.urlopen(request,timeout=35) as response:cf=json.load(response)['result']
    if cf['canonical_deployment']['id']!=BASE_PRODUCTION or cf['production_branch']!='main':raise RuntimeError('Existing production changed externally')
    if BRANCH not in cf['source']['config']['preview_branch_excludes']:raise RuntimeError('Publishing branch is not excluded from Cloudflare Git previews')
    if not (DIST/'.nojekyll').is_file() or (DIST/'CNAME').exists():raise RuntimeError('Expected static project-site artifact without custom domain')
    files=sorted(p for p in DIST.rglob('*') if p.is_file())
    if not files or not (DIST/'index.html').is_file():raise RuntimeError('Build GitHub Pages preview first')
    scripts={'mohandsco/device.js','mohandsco/identity.js','mohandsco/landing.js'}
    probes={'diagnostics/host-probe.manifest','diagnostics/host-probe.appcache'}
    for p in files:
        relative=p.relative_to(DIST).as_posix()
        if p.suffix.lower() in {'.bin','.elf','.wasm','.exe','.dll','.key','.pem','.pkg'} or '.git' in p.parts:raise RuntimeError('Forbidden publication resource: '+relative)
        if p.suffix.lower()=='.js' and relative not in scripts:raise RuntimeError('Unreviewed JavaScript file: '+relative)
        if p.suffix.lower() in {'.manifest','.appcache'} and relative not in probes:raise RuntimeError('Original AppCache manifest must not be published')
    assert not (DIST/'_headers').exists(),'Cloudflare headers do not configure GitHub Pages'
    # An alternate index cannot stage or remove a single file in the source worktree.
    index=ROOT/'release/mohandsco/github-pages.publish.index'
    if index.exists():index.unlink()
    alt=env.copy();alt['GIT_INDEX_FILE']=str(index)
    gitdir=git(['rev-parse','--absolute-git-dir']).decode().strip()
    common=['git','--git-dir='+gitdir,'--work-tree='+str(DIST),'-c','core.sparseCheckout=false','-c','core.autocrlf=false']
    subprocess.run(common+['read-tree','--empty'],cwd=DIST,env=alt,check=True,capture_output=True)
    subprocess.run(common+['add','--all','--force','--','.'],cwd=DIST,env=alt,check=True,capture_output=True)
    tree=subprocess.check_output(common+['write-tree'],cwd=DIST,env=alt).decode().strip()
    actual=set(git(['ls-tree','-r','--name-only',tree]).decode().splitlines())
    if actual!={p.relative_to(DIST).as_posix() for p in files}:raise RuntimeError('Publication tree differs from exact reviewed artifact')
    remote=git(['ls-remote','--heads','origin',BRANCH],env=env).decode().strip()
    local=subprocess.run(['git','-C',str(ROOT),'rev-parse','--verify','refs/heads/'+BRANCH],capture_output=True,text=True)
    previous=local.stdout.strip() if local.returncode==0 else None
    if remote and (previous is None or not remote.startswith(previous+'\t')):raise RuntimeError('Publication branch changed externally; no force push permitted')
    if previous and git(['rev-parse',previous+'^{tree}']).decode().strip()==tree:
        publish_commit=previous
    else:
        args=['commit-tree',tree]+(['-p',previous] if previous else [])+['-m','Publish isolated MOHANDSCO V9 UI for GitHub Pages; source '+source_head]
        publish_commit=git(args,env=env).decode().strip()
        git(['update-ref','refs/heads/'+BRANCH,publish_commit,previous or '0'*40])
    pending={'recorded_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source_commit':source_head,'source_branch':source_branch,'publication_branch':BRANCH,'publication_commit':publish_commit,'publication_tree':tree,'files':{p.relative_to(DIST).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in files},'scope':'Isolated V9 UI with project-path URL adapter; no original execution engine','production_cloudflare_id':BASE_PRODUCTION,'github_main_before':source_main,'source_worktree_unchanged':True,'push_confirmed':False}
    (OUT/'PUBLISH_RECEIPT.json').write_text(json.dumps(pending,indent=2)+'\n',encoding='utf-8')
    push=subprocess.run(['git','-C',str(ROOT),'push','origin',publish_commit+':refs/heads/'+BRANCH],capture_output=True,text=True,env=env,timeout=120)
    print(push.stdout+push.stderr)
    ref=git(['ls-remote','--heads','origin',BRANCH],env=env).decode().strip()
    if not ref.startswith(publish_commit+'\t'):raise RuntimeError('Push result unconfirmed; inspect ref before retry')
    pending['push_confirmed']=True;pending['remote_ref']=ref
    (OUT/'PUBLISH_RECEIPT.json').write_text(json.dumps(pending,indent=2)+'\n',encoding='utf-8')
    if status==404:
        create_status,site=api('/repos/'+REPO+'/pages','POST',{'source':{'branch':BRANCH,'path':'/'},'build_type':'legacy'})
        if create_status not in {201,202}:raise RuntimeError('Pages creation returned '+str(create_status)+'; '+str(site.get('message','inspect site state before retry')))
    else:site=site_before
    read_status,site=api('/repos/'+REPO+'/pages')
    if read_status!=200:raise RuntimeError('Read Pages state before another configuration write')
    if site.get('source',{}).get('branch')!=BRANCH:raise RuntimeError('Unexpected Pages source branch')
    assert git(['rev-parse','HEAD']).decode().strip()==source_head and git(['branch','--show-current']).decode().strip()==source_branch
    build_status,build=api('/repos/'+REPO+'/pages/builds/latest')
    site_receipt={'checked_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'api_html_url':site.get('html_url'),'api_status':site.get('status'),'source':site.get('source'),'build_type':site.get('build_type'),'cname':site.get('cname'),'https_enforced':site.get('https_enforced'),'publication_commit':publish_commit,'source_commit':source_head,'build_http_status':build_status,'latest_build':{k:build.get(k) for k in ['status','commit','error','created_at','updated_at','duration']},'ui_only':True,'physical_ps4_verified':False,'cloudflare_production_changed':False}
    (OUT/'PAGES_SITE.json').write_text(json.dumps(site_receipt,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(site_receipt))

if __name__=='__main__':main()
