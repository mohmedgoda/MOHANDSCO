"""Publish the reviewed UI-only artifact to a non-production Pages branch."""
from pathlib import Path
import argparse, datetime, hashlib, json, os, re, shutil, subprocess, tomllib, urllib.request

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'reports/mohandsco/deployment'
DIST=ROOT/'release/mohandsco/ui-preview'
ACCOUNT='b46b83d76929372773d8d36fa5e4a5f0'
PROJECT='mohandsco'
BRANCH='work/mohandsco-v9-design-lock'
BASE_PRODUCTION='bf2cd1ff-b962-4176-a4fd-277f73992468'
SOURCE='d3642b4a10c5c02613338e13adcb4189154109ea'
API='https://api.cloudflare.com/client/v4/accounts/'+ACCOUNT+'/pages/projects/'+PROJECT

def api(suffix=''):
    config=Path.home()/'AppData/Roaming/xdg.config/.wrangler/config/default.toml'
    token=tomllib.loads(config.read_text(encoding='utf-8'))['oauth_token']
    req=urllib.request.Request(API+suffix,headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=40) as response:
        value=json.load(response)
    if not value.get('success'):raise RuntimeError('Cloudflare API rejected request')
    return value['result']

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--wrangler-cli',required=True)
    parser.add_argument('--verify-only',action='store_true')
    args=parser.parse_args()
    project=api();config=project['source']['config']
    if project['production_branch']==BRANCH or project['production_branch']!='main':raise RuntimeError('Production branch guard failed')
    if project['canonical_deployment']['id']!=BASE_PRODUCTION:raise RuntimeError('Production changed externally; review before publishing')
    if config['preview_deployment_setting']!='custom' or BRANCH not in config['preview_branch_excludes']:raise RuntimeError('Git automatic-preview guard missing')
    if not (DIST/'index.html').is_file():raise RuntimeError('Build isolated preview first')
    own={'mohandsco/device.js','mohandsco/identity.js','mohandsco/landing.js'}
    paths=[p for p in DIST.rglob('*') if p.is_file()]
    for p in paths:
        n=p.relative_to(DIST).as_posix()
        if p.suffix.lower() in {'.bin','.elf','.exe','.dll','.pem','.key'} or '.git' in p.parts:raise RuntimeError('Forbidden artifact resource: '+n)
        if p.suffix.lower()=='.js' and n not in own:raise RuntimeError('Unreviewed script: '+n)
    covered=set()
    for line in (DIST/'SHA256SUMS').read_text(encoding='ascii').splitlines():
        digest,name=line.split('  ',1)
        p=(DIST/name).resolve()
        if not p.is_relative_to(DIST.resolve()) or not p.is_file():raise RuntimeError('Invalid preview checksum path')
        if hashlib.sha256(p.read_bytes()).hexdigest()!=digest:raise RuntimeError('Preview artifact changed: '+name)
        covered.add(name)
    if covered!={p.relative_to(DIST).as_posix() for p in paths if p.name!='SHA256SUMS'}:raise RuntimeError('Unhashed preview file present')
    for name in own:
        expected=subprocess.check_output(['git','-C',str(ROOT),'show',SOURCE+':'+name])
        if (DIST/name).read_bytes()!=expected:raise RuntimeError('Owned script differs from approved source: '+name)
    impl=json.loads((ROOT/'reports/mohandsco/implementation.json').read_text(encoding='utf-8'))
    for name,digest in impl['own_asset_hashes'].items():
        if hashlib.sha256((DIST/'mohandsco/assets'/name).read_bytes()).hexdigest()!=digest:raise RuntimeError('Design lock mismatch: '+name)
    frozen={p.relative_to(DIST).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/'PREVIEW_UPLOAD_PREFLIGHT.json').write_text(json.dumps({'checked_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source_commit':SOURCE,'ui_version':impl['ui_version'],'branch':BRANCH,'canonical_production_id':BASE_PRODUCTION,'scope':'Isolated UI review; engine/payload absent','files':frozen},indent=2)+'\n',encoding='utf-8')
    if args.verify_only:
        print(json.dumps({'verified_only':True,'files':len(frozen),'branch':BRANCH,'production_unchanged':True,'upload_performed':False,'ui_version':impl['ui_version']}))
        return
    node=shutil.which('node')
    env=os.environ.copy();env['CLOUDFLARE_ACCOUNT_ID']=ACCOUNT
    command=[node,args.wrangler_cli,'pages','deploy',str(DIST),'--project-name',PROJECT,'--branch',BRANCH,'--commit-hash',SOURCE,'--commit-message','MOHANDSCO isolated UI review; engine excluded','--commit-dirty=true']
    result=subprocess.run(command,cwd=ROOT,capture_output=True,text=True,encoding='utf-8',errors='replace',env=env,timeout=240)
    output=result.stdout+'\n'+result.stderr
    (OUT/'PREVIEW_UPLOAD_LOG.txt').write_text(output,encoding='utf-8')
    print(output)
    if result.returncode:raise RuntimeError('Preview upload failed; reconcile deployment status before retry')
    urls=re.findall(r'https://[a-z0-9-]+\.mohandsco\.pages\.dev',output)
    if not urls:raise RuntimeError('No returned preview URL; inspect deployment list rather than redeploying')
    deployments=api('/deployments?per_page=15');matched=[d for d in deployments if d.get('url') in urls]
    if len(matched)!=1:raise RuntimeError('Cannot uniquely reconcile deployment; do not repeat upload')
    deployed=matched[0];after=api()
    if deployed['environment']!='preview' or deployed['deployment_trigger']['metadata']['branch']!=BRANCH:raise RuntimeError('Unexpected deployment environment')
    if after['canonical_deployment']['id']!=BASE_PRODUCTION:raise RuntimeError('Production invariant failed after preview upload')
    receipt={'verified_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'id':deployed['id'],'url':deployed['url'],'aliases':deployed.get('aliases'),'environment':deployed['environment'],'latest_stage':deployed.get('latest_stage'),'branch':BRANCH,'source_commit':SOURCE,'generated_artifact':True,'ui_version':impl['ui_version'],'scope':'UI-only preview; inherited execution removed only from generated artifact','engine_or_payload_included':False,'physical_ps4_verified':False,'canonical_production_before':BASE_PRODUCTION,'canonical_production_after':after['canonical_deployment']['id'],'production_unchanged':True}
    (OUT/'PREVIEW_DEPLOYMENT.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(receipt))

if __name__=='__main__':main()
