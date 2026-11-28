"""Package a verified fork update; explicitly refuse to label it a complete host."""
from pathlib import Path
import datetime,hashlib,json,subprocess,tempfile,zipfile

ROOT=Path(__file__).resolve().parents[1]
BASE='52edf4c347a407c58880304b9c17d0c4cc6aace0'
PREVIOUS='391f33bbe88142b17000ef072f8e141ef34ca8b4'
OUT=ROOT/'release/mohandsco/final-release'

def git(*args):return subprocess.check_output(['git','-C',str(ROOT),*args])
def sha(data):return hashlib.sha256(data).hexdigest()
def readj(name):return json.loads((ROOT/name).read_text(encoding='utf-8'))
def tree(ref):
    result={}
    for entry in git('ls-tree','-r','-z',ref).split(b'\0'):
        if entry:
            meta,name=entry.split(b'\t',1);result[name.decode()]=meta.decode().split()[2]
    return result
def archive(paths,extras):
    content={p.relative_to(ROOT).as_posix():p.read_bytes() for p in paths}
    if set(content)&set(extras):raise RuntimeError('Duplicate archive name')
    content.update(extras)
    for name in content:
        if name.startswith('/') or '..' in Path(name).parts or Path(name).suffix.lower() in {'.bin','.elf','.exe','.dll','.key','.pem','.pkg'}:raise RuntimeError('Out of scope archive member: '+name)
    return content
def write_and_verify(target,content):
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
        for name,data in sorted(content.items()):z.writestr(name,data)
    with zipfile.ZipFile(target) as z:
        if z.testzip() is not None or len(z.namelist())!=len(set(z.namelist())):raise RuntimeError('ZIP CRC/duplicate failure')
        if set(z.namelist())!=set(content):raise RuntimeError('ZIP member mismatch')
        for name,data in content.items():
            if z.read(name)!=data:raise RuntimeError('ZIP byte mismatch: '+name)
    return {'path':str(target),'entries':len(content),'bytes':target.stat().st_size,'sha256':sha(target.read_bytes()),'crc_and_every_member_byte_verified':True}

def main():
    if git('branch','--show-current').decode().strip()!='work/mohandsco-v9-design-lock':raise RuntimeError('Wrong branch')
    if git('status','--porcelain','--untracked-files=normal').strip():raise RuntimeError('Commit the reviewed source before packaging')
    head=git('rev-parse','HEAD').decode().strip();record=readj('reports/mohandsco/implementation.json')
    qa=readj('reports/mohandsco/final-release/SHIPPING_PATH_TESTS.json');hosting=readj('reports/mohandsco/final-release/GITHUB_HOSTING_SMOKE.json')
    if not qa.get('completed') or qa['summary']['failed'] or qa['ui_version']!=record['ui_version']:raise RuntimeError('Focused shipping QA is incomplete or stale')
    if not hosting.get('completed') or hosting['summary']['failed']:raise RuntimeError('Hosting smoke incomplete')
    inputs=[p for p in (ROOT/'mohandsco').rglob('*') if p.is_file()]+[ROOT/p for p in record['modified_ui_pages']]+[ROOT/'index.html',ROOT/'source-menu.html']
    actual=sha(json.dumps({p.relative_to(ROOT).as_posix():sha(p.read_bytes()) for p in sorted(inputs)},sort_keys=True).encode())[:16]
    if actual!=record['ui_version']:raise RuntimeError('Shipping UI changed after focused QA')
    before,after=tree(BASE),tree('HEAD');engine={n:oid for n,oid in before.items() if Path(n).suffix.lower() in {'.js','.bin','.elf'}}
    if len(engine)!=274 or any(after.get(n)!=oid for n,oid in engine.items()):raise RuntimeError('Inherited execution objects changed')
    for name,expected in record['own_asset_hashes'].items():
        if sha((ROOT/'mohandsco/assets'/name).read_bytes())!=expected:raise RuntimeError('Protected asset changed: '+name)
    for name in ['mohandsco/style.css','style.css','mohandsco/landing.js','index.html']:
        if (ROOT/name).read_bytes()!=git('show',PREVIOUS+':'+name):raise RuntimeError('Preserved file changed: '+name)
    required=['licenses/CSSFontFace-MIT.txt','licenses/CSSFontFace-PROVENANCE.md','reports/mohandsco/final-release/FINAL_RELEASE_LICENSING.md','docs/mohandsco/FINAL_RELEASE_STATUS_AR.md']
    if any(not (ROOT/p).is_file() for p in required):raise RuntimeError('Missing licensing/status evidence')
    if sha((ROOT/'licenses/CSSFontFace-MIT.txt').read_bytes())!='27733007935689bfd85e2a13aae08144377e385b9d2aec9b72de295b9a6218f0':raise RuntimeError('MIT notice mismatch')
    shipping=['.nojekyll','index.html','source-menu.html']+record['modified_ui_pages']+record['cache_manifests_extended']
    shipping+=sorted(p.relative_to(ROOT).as_posix() for p in (ROOT/'mohandsco').rglob('*') if p.is_file())
    scope=shipping+['licenses','reports/mohandsco/implementation.json']
    patch=git('diff','--binary',BASE,'HEAD','--',*scope)
    rollback=git('diff','--binary','HEAD',PREVIOUS,'--',*shipping,'tools/prepare-mohandsco.py','reports/mohandsco/implementation.json')
    OUT.mkdir(parents=True,exist_ok=True)
    # Verify the NEW patch in an independent baseline fixture; never alter this checkout.
    with tempfile.TemporaryDirectory(prefix='mohandsco-fork-patch-') as temp:
        tmp=Path(temp);subprocess.run(['git','init','--quiet',str(tmp)],check=True,capture_output=True)
        subprocess.run(['git','-C',str(tmp),'config','core.autocrlf','false'],check=True,capture_output=True)
        for name in shipping:
            if name in before:
                p=tmp/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(git('show',BASE+':'+name))
        apply=subprocess.run(['git','-C',str(tmp),'apply','--binary','--whitespace=nowarn','-'],input=patch,capture_output=True)
        if apply.returncode:raise RuntimeError('New patch readback failed: '+apply.stderr.decode(errors='replace'))
        for name in shipping:
            if (tmp/name).read_bytes()!=(ROOT/name).read_bytes():raise RuntimeError('Applied byte mismatch: '+name)
    receipt={'generated_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source_commit':head,'previous_checkpoint':PREVIOUS,'base_commit':BASE,'branch':'work/mohandsco-v9-design-lock','ui_version':record['ui_version'],'public_base_path':'/MOHANDSCO/','artifact_kind':'Update for an existing complete fork; NOT standalone hosting','core_operation_verified':False,'full_host_ready_to_deploy':False,'physical_ps4_verified':False,'original_execution_oids_unchanged':len(engine),'inherited_execution_files_exported':0,'shipping_path_tests':qa['summary'],'hosting_diagnostic_tests':hosting['summary'],'hosting_diagnostic_url':hosting['url'],'diagnostic_url_is_final_product':False,'new_patch_applied_and_byte_verified':True,'shipping_file_hashes':{n:sha((ROOT/n).read_bytes()) for n in shipping},'blockers':['Complete authorized runtime dependency closure is not packaged','GoldHEN .14 redistribution permission and official artifact provenance not established','Modified upstream additions need licensing resolution','Full native workflow under project prefix and physical PS4 acceptance unverified']}
    receipt_bytes=(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n').encode()
    readme=('MOHANDSCO — fork source update, not a final operational host\n\n'
            'Read docs/mohandsco/FINAL_RELEASE_STATUS_AR.md first.\n'
            'Do NOT upload this ZIP alone to GitHub Pages. Apply only to the existing complete fork after backup.\n'
            'The patch retains original scripts/handlers; engine dependencies are not exported.\n'
            'The currently public Pages URL is a diagnostic UI artifact, not this shipping source.\n'
            'No physical PS4 activation or full-host release is certified.\n').encode()
    docs=list((ROOT/'docs/mohandsco').glob('*.md'))
    notices=list((ROOT/'licenses').glob('*'))
    files=[ROOT/n for n in shipping]+[ROOT/'PROJECT_STATE.md',ROOT/'README_MOHANDSCO_AR.md',ROOT/'reports/mohandsco/implementation.json']+docs+[p for p in notices if p.is_file()]
    content=archive(files,{'RELEASE_SCOPE.json':receipt_bytes,'READ_FIRST.txt':readme,'MOHANDSCO_FORK_UPDATE.patch':patch,'SOURCE_PATH_ROLLBACK_TO_391f33b.patch':rollback})
    outputs=[write_and_verify(OUT/'MOHANDSCO_GITHUB_PAGES_FORK_UPDATE.zip',content)]
    evidence=[p for p in (ROOT/'reports/mohandsco').rglob('*') if p.is_file() and p.suffix.lower() in {'.json','.md','.txt'}]
    evidence+=[ROOT/'reports/mohandsco/final-release/shipping-path-source-evidence.png']
    evidence+=docs+[p for p in notices if p.is_file()]
    evidence+=[ROOT/p for p in ['tests/github-pages-hosting-smoke.cjs','tests/mohandsco/shipping-path-qa.cjs','tools/prepare-github-pages-source.py','tools/package-github-pages-fork-update.py','tools/prepare-mohandsco.py']]
    evidence=list(set(evidence))
    outputs.append(write_and_verify(OUT/'MOHANDSCO_RELEASE_EVIDENCE.zip',archive(evidence,{'RELEASE_SCOPE.json':receipt_bytes,'READ_FIRST.txt':readme})))
    (OUT/'RELEASE_SCOPE.json').write_bytes(receipt_bytes)
    (OUT/'MOHANDSCO_FORK_UPDATE.patch').write_bytes(patch);(OUT/'SOURCE_PATH_ROLLBACK_TO_391f33b.patch').write_bytes(rollback)
    (OUT/'FINAL_REPORT_AR.md').write_bytes((ROOT/'docs/mohandsco/FINAL_RELEASE_STATUS_AR.md').read_bytes())
    (OUT/'ARCHIVE_AUDIT.json').write_text(json.dumps({'completed':True,'source_commit':head,'scope':'New fork-update/evidence ZIP CRC and every member; new patch application only','archives':outputs,'new_patch_applied_and_byte_verified':True,'full_host_ready_to_deploy':False},indent=2)+'\n',encoding='utf-8')
    names=['MOHANDSCO_GITHUB_PAGES_FORK_UPDATE.zip','MOHANDSCO_RELEASE_EVIDENCE.zip','RELEASE_SCOPE.json','MOHANDSCO_FORK_UPDATE.patch','SOURCE_PATH_ROLLBACK_TO_391f33b.patch','FINAL_REPORT_AR.md','ARCHIVE_AUDIT.json']
    (OUT/'SHA256SUMS').write_text(''.join(sha((OUT/n).read_bytes())+'  '+n+'\n' for n in names),encoding='ascii')
    print(json.dumps({'completed':True,'source_commit':head,'ui_version':record['ui_version'],'archives':outputs,'full_host_ready_to_deploy':False,'physical_ps4_verified':False}))

if __name__=='__main__':main()
