"""Read back release bytes and apply only the UI patch to a bounded baseline fixture."""
from pathlib import Path, PurePosixPath
import datetime, hashlib, json, os, subprocess, tempfile, zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'release/mohandsco'
BASE = '52edf4c347a407c58880304b9c17d0c4cc6aace0'
checks = []

def check(name, ok, detail=None):
    checks.append({'name':name,'pass':bool(ok),**({'detail':detail} if detail is not None else {})})

def digest(b):
    return hashlib.sha256(b).hexdigest()

def run(*args, cwd=ROOT):
    env = os.environ.copy()
    env['GIT_TERMINAL_PROMPT'] = '0'
    env['GIT_ALLOW_PROTOCOL'] = ''
    return subprocess.check_output(['git','-C',str(cwd),*args],env=env,stderr=subprocess.STDOUT)

def main():
    receipt = json.loads((OUT/'RELEASE_RECEIPT.json').read_text(encoding='utf-8'))
    impl = json.loads((ROOT/'reports/mohandsco/implementation.json').read_text(encoding='utf-8'))
    check('Frozen UI version retained',receipt['ui_version']==impl['ui_version']=='166bf20653424ed4')
    check('Archive source commit is current HEAD',receipt['source_commit']==run('rev-parse','HEAD').decode().strip())
    check('Production and physical execution are not claimed',not any(receipt[x] for x in ['production_deployed','physical_ps4_verified']))
    if receipt.get('public_staging_verified'):
        check('Public preview is accurately limited to isolated UI',receipt.get('full_engine_staging_verified') is False and receipt.get('isolated_ui_preview',{}).get('environment')=='preview' and receipt.get('isolated_ui_preview_test_summary',{}).get('failed')==0)
    check('Complete Cloudflare host ZIP is not misrepresented',(OUT/'MOHANDSCO_CLOUDFLARE_READY.zip').exists() is False)
    required = {'index.html','source-menu.html','README_MOHANDSCO_AR.md','PROJECT_STATE.md','docs/mohandsco/PROJECT_STATE.md','docs/mohandsco/RECOVERY_REPORT_AR.md','docs/mohandsco/DESIGN_LOCK.md','docs/mohandsco/BUG_REGISTER.md','docs/mohandsco/TEST_RESULTS.md','docs/mohandsco/CHANGELOG.md','RELEASE_RECEIPT.json'}
    for name in ['MOHANDSCO_FORK_UI_UPDATE.zip','MOHANDSCO_FINAL_SOURCE.zip','SCREENSHOTS.zip']:
        with zipfile.ZipFile(OUT/name) as z:
            entries = z.namelist()
            check(name+' CRC integrity',z.testzip() is None)
            check(name+' unique paths',len(entries)==len(set(entries)))
            safe = all(not PurePosixPath(n).is_absolute() and '..' not in PurePosixPath(n).parts and '\\' not in n and ':' not in n for n in entries)
            check(name+' bounded relative paths',safe)
            check(name+' no inherited executable exports',not any(PurePosixPath(n).suffix.lower() in {'.bin','.elf','.exe','.dll','.key','.pem'} or '.git' in PurePosixPath(n).parts for n in entries))
            if name=='SCREENSHOTS.zip':
                check('41 PNG screenshots included',len(entries)==41 and all(n.endswith('.png') for n in entries),len(entries))
                for n in entries:
                    p=ROOT/'reports/mohandsco/qa'/n
                    check('Screenshot bytes match '+n,p.is_file() and z.read(n)==p.read_bytes())
                continue
            check(name+' required reports and disclaimer',required.issubset(set(entries)))
            for n,expected in receipt['ui_update_files'].items():
                check(name+' reviewed file '+n,n in entries and digest(z.read(n))==expected and digest((ROOT/n).read_bytes())==expected)
            for n in entries:
                if n in {'RELEASE_RECEIPT.json','MOHANDSCO_FORK_UI.patch'}:continue
                p=ROOT/n
                check(name+' source readback '+n,p.is_file() and z.read(n)==p.read_bytes())
            for asset,expected in impl['own_asset_hashes'].items():
                n='mohandsco/assets/'+asset
                check(name+' locked asset '+asset,digest(z.read(n))==expected)
            check(name+' exact V8 primary CSS',z.read('mohandsco/style.css')==(ROOT.parent/'mohandsco/baseline/v8-original/style.css').read_bytes())
            check(name+' explicit incomplete-host disclaimer','ليست نسخة host كاملة' in z.read('README_MOHANDSCO_AR.md').decode('utf-8'))
    original=[BASE+':'+p for p in ['index.html']+impl['modified_ui_pages']+impl['cache_manifests_extended']]
    with tempfile.TemporaryDirectory(prefix='.ui-patch-check-',dir=OUT) as td:
        target=Path(td).resolve()
        if not target.is_relative_to(OUT.resolve()):raise RuntimeError('Temporary patch directory escaped release root')
        run('init','-q',cwd=target)
        run('config','core.autocrlf','false',cwd=target)
        check('Patch fixture matches repository LF policy without changing global Git config',run('config','--get','core.autocrlf',cwd=target).decode().strip()=='false')
        for spec in original:
            p=target/spec.split(':',1)[1];p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(run('show',spec))
        patch=str((OUT/'MOHANDSCO_FORK_UI.patch').resolve())
        run('apply','--check','--binary',patch,cwd=target)
        check('UI patch applies cleanly to original materialized UI baseline',True)
        run('apply','--binary',patch,cwd=target)
        for n in ['index.html','source-menu.html']+impl['modified_ui_pages']+impl['cache_manifests_extended']+[p.relative_to(ROOT).as_posix() for p in (ROOT/'mohandsco').rglob('*') if p.is_file()]:
            check('Patched bytes match source '+n,(target/n).is_file() and (target/n).read_bytes()==(ROOT/n).read_bytes())
    for line in (OUT/'SHA256SUMS').read_text(encoding='ascii').splitlines():
        expected,name=line.split('  ',1)
        check('Release checksum '+name,(OUT/name).is_file() and digest((OUT/name).read_bytes())==expected)
    qa=json.loads((ROOT/'reports/mohandsco/qa/MOHANDSCO_QA_FINAL.json').read_text(encoding='utf-8'))
    check('447 unique assertions and17 gates remain accepted',qa['summary']=={'completed':True,'unique_assertions_passed':447,'unique_assertions_total':447,'unique_assertions_failed':0,'completion_gates_passed':17,'completion_gates_total':17})
    result={'checked_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source_commit':receipt['source_commit'],'ui_version':receipt['ui_version'],'scope':'Archive/readback/UI patch fixture verification only; no source engine execution','summary':{'completed':True,'passed':sum(c['pass'] for c in checks),'total':len(checks),'failed':sum(not c['pass'] for c in checks)},'checks':checks}
    (OUT/'FINAL_ARCHIVE_AUDIT.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({k:v for k,v in result.items() if k!='checks'},ensure_ascii=False))
    if result['summary']['failed']:raise SystemExit(1)

if __name__=='__main__':
    main()
