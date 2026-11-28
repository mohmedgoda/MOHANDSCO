"""Read-only source-preservation audit. Never evaluates upstream source or fetches blobs."""
from pathlib import Path
from html.parser import HTMLParser
import subprocess, json, hashlib, re, zipfile, datetime, sys, argparse
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]

def digest(data):return hashlib.sha256(data).hexdigest()
def git(*args):
    # If a required baseline object were missing, network access is disallowed rather than lazily fetching it.
    return subprocess.run(['git','-c','protocol.allow=never','--no-optional-locks',*args],cwd=ROOT,capture_output=True,check=True).stdout
class HTML(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=True);self.handlers=[];self.links=[];self.srcs=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        for key,value in attrs:
            if key.lower().startswith('on'):self.handlers.append([tag,key,value])
        if a.get('href') and not a['href'].startswith('/mohandsco/'):self.links.append([tag,a['href']])
        if a.get('src') and not a['src'].startswith('/mohandsco/'):self.srcs.append([tag,a['src']])
def html_signature(data):
    h=HTML();h.feed(data.decode('utf-8-sig','replace'));scripts=[]
    for m in re.finditer(rb'<script\b([^>]*)>(.*?)</script\s*>',data,re.I|re.S):
        src=re.search(rb'\bsrc\s*=\s*[\'"]([^\'"]+)[\'"]',m.group(1),re.I)
        if src and src.group(1).startswith(b'/mohandsco/'):continue
        scripts.append([digest(m.group(1)),digest(m.group(2))])
    body=re.search(rb'<body\b[^>]*>(.*?)</body\s*>',data,re.I|re.S)
    return {'scripts':scripts,'handlers':h.handlers,'links':h.links,'sources':h.srcs,'body_sha256':digest(body.group(1)) if body else None}
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--build',default='166bf20653424ed4');ap.add_argument('--write-report',action='store_true');args=ap.parse_args()
    inv=json.loads((HERE/'upstream-tree-baseline.json').read_text(encoding='utf-8')); req=json.loads((HERE/'v8-identity-requirements.json').read_text(encoding='utf-8'));base=inv['baseline_commit']
    def original(name):return git('show',base+':'+name)
    assets=[]
    for a in req['protected_assets']:
        f=ROOT/a['candidate_target']; actual=digest(f.read_bytes()) if f.is_file() else None
        assets.append({'path':a['candidate_target'],'before_sha256':a['sha256'],'after_sha256':actual,'identical':actual==a['sha256']})
    with zipfile.ZipFile(ROOT.parent/'MOHANDSCO_V8_LOADING_REOPEN.zip') as z:
        ofl=digest(z.read('assets/OFL.txt')); v8main=re.search(r'<main class="stage" id="stage">[\s\S]*?</main>',z.read('index.html').decode('utf-8-sig')).group(0)
    landing=(ROOT/'index.html').read_text(encoding='utf-8-sig'); currentmain=re.search(r'<main class="stage" id="stage">[\s\S]*?</main>',landing).group(0)
    index={}
    for line in git('ls-files','--stage').decode('utf-8').splitlines():
        meta,name=line.split('\t',1);mode,oid,stage=meta.split();index[name]=oid
    engine=[]
    for a in json.loads((HERE/'engine-blob-preservation-baseline.json').read_text(encoding='utf-8'))['engine_blobs']:
        f=ROOT/a['path']; working_oid=None
        if f.is_file():
            data=f.read_bytes();working_oid=hashlib.sha1(('blob '+str(len(data))+'\0').encode()+data).hexdigest()
        engine.append({'path':a['path'],'baseline_git_oid':a['git_object_id'],'index_git_oid':index.get(a['path']),'index_identical':index.get(a['path'])==a['git_object_id'],'materialized':f.is_file(),'materialized_identical':working_oid==a['git_object_id'] if f.is_file() else None})
    html=[];manifests=[]
    for a in inv['entries']:
        name=a['path'];f=ROOT/name
        if not f.is_file():continue
        if name.endswith('.html') and name!='index.html':
            left=html_signature(original(name));right=html_signature(f.read_bytes())
            html.append({'path':name,'scripts_identical':left['scripts']==right['scripts'],'handlers_identical':left['handlers']==right['handlers'],'links_identical':left['links']==right['links'],'sources_identical':left['sources']==right['sources'],'body_byte_identical':left['body_sha256']==right['body_sha256'],'script_count':len(left['scripts']),'handler_count':len(left['handlers'])})
        if name.endswith('.manifest'):
            before=original(name);after=f.read_bytes();prefix=after.startswith(before);tail=after[len(before):].decode('utf-8','replace') if prefix else '';refs=[line.strip() for line in tail.splitlines() if line.strip().startswith('/mohandsco/')]
            manifests.append({'path':name,'original_byte_prefix_identical':prefix,'own_references':refs,'nine_own_references':len(refs)==9,'all_own_refs_resolve':all((ROOT/ref.lstrip('/')).is_file() for ref in refs)})
    before=html_signature(original('index.html'));after=html_signature((ROOT/'source-menu.html').read_bytes());menu={k:before[k]==after[k] for k in before}
    materialized=sum(x['materialized'] for x in engine)
    checks={'six_assets_identical':all(x['identical'] for x in assets),'ofl_identical':digest((ROOT/'mohandsco/assets/OFL.txt').read_bytes())==ofl,'own_style_v8_byte_identical':digest((ROOT/'mohandsco/style.css').read_bytes())==req['v8_style_sha256'],'root_upstream_style_identical':digest((ROOT/'style.css').read_bytes())==req['upstream_root_style_sha256'],'main_exact_after_only_brand_src_relocation':currentmain.replace('mohandsco/assets/brand.png','assets/brand.png')==v8main,'engine_274_index_ids_identical':len(engine)==274 and all(x['index_identical'] for x in engine),'materialized_engine_mismatch_absent':all(x['materialized_identical'] for x in engine if x['materialized']),'original_15_html_scripts_handlers_refs_preserved':len(html)==15 and all(all(x[k] for k in ['scripts_identical','handlers_identical','links_identical','sources_identical','body_byte_identical']) for x in html),'original_10_manifest_prefixes_and_9_refs_preserved':len(manifests)==10 and all(x['original_byte_prefix_identical'] and x['nine_own_references'] and x['all_own_refs_resolve'] for x in manifests),'source_menu_original_scripts_handlers_refs_preserved':all(menu.values())}
    result={'observed_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'candidate_build_reported_by_root':args.build,'baseline_commit':base,'current_head':git('rev-parse','HEAD').decode().strip(),'checks':checks,'all_source_preservation_checks_verified':all(checks.values()),'assets':assets,'engine_blobs':engine,'engine_materialized_count':materialized,'engine_disk_byte_verification':'Not applicable: zero materialized engine files; Git object/index preservation only' if materialized==0 else 'Materialized engine files hashed directly without execution','html':html,'manifests':manifests,'source_menu_checks':menu,'physical_execution_verified':False,'binary_blobs_downloaded_by_audit':False,'upstream_scripts_executed':False,'zip_audited':False,'git_push_performed':False}
    if args.write_report:(HERE/'post-branding-preservation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'baseline_commit':base,'build':args.build,'checks':checks,'asset_count':len(assets),'engine_index_count':len(engine),'engine_materialized_count':materialized,'html_count':len(html),'original_script_blocks':sum(x['script_count'] for x in html),'original_inline_handlers':sum(x['handler_count'] for x in html),'manifest_count':len(manifests),'all_verified':all(checks.values())},indent=2))
    return 0 if all(checks.values()) else 1
if __name__=='__main__':sys.exit(main())
