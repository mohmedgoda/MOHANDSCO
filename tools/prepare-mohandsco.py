"""Prepare MOHANDSCO UI patch for the existing fork; never package inherited binaries."""
from pathlib import Path
import hashlib,json,subprocess,zipfile,argparse,datetime
ROOT=Path(__file__).resolve().parents[1]
BASE='52edf4c347a407c58880304b9c17d0c4cc6aace0'
OUT=ROOT/'release/mohandsco'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def prepare():
 record=json.loads((ROOT/'reports/mohandsco/implementation.json').read_text(encoding='utf-8'))
 own=[p for p in (ROOT/'mohandsco').rglob('*') if p.is_file()]
 inputs=own+[ROOT/p for p in record['modified_ui_pages']]+[ROOT/'index.html',ROOT/'source-menu.html']
 version=hashlib.sha256(json.dumps({p.relative_to(ROOT).as_posix():sha(p) for p in sorted(inputs)},sort_keys=True).encode()).hexdigest()[:16]
 files=['/MOHANDSCO/mohandsco/theme.css','/MOHANDSCO/mohandsco/device.js','/MOHANDSCO/mohandsco/identity.js']+['/MOHANDSCO/mohandsco/assets/'+x for x in ['atmosphere.jpg','brand.png','console.png','gamer.png','Cairo-400.woff','Cairo-700.woff']]
 for name in record['cache_manifests_extended']:
  original=subprocess.check_output(['git','-C',str(ROOT),'show',BASE+':'+name]).decode('utf-8')
  nl='\r\n' if '\r\n' in original else '\n'
  extra=nl+'# MOHANDSCO presentation '+version+'; original entries unchanged'+nl+'CACHE:'+nl+nl.join(files)+nl
  (ROOT/name).write_bytes((original+extra).encode('utf-8'))
 record['ui_version']=version;record['cache_resources']=files
 (ROOT/'reports/mohandsco/implementation.json').write_text(json.dumps(record,indent=2)+'\n',encoding='utf-8')
 print(json.dumps({'ui_version':version,'public_skin_pages':len(record['modified_ui_pages']),'cache_manifests':len(record['cache_manifests_extended']),'engine_binaries_in_patch':0}))
 return record
def write_zip(target,paths,extras=None):
 with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
  names=set()
  for p in sorted(set(paths)):
   name=p.relative_to(ROOT).as_posix()
   if p.suffix.lower() in {'.bin','.elf','.exe','.dll','.key','.pem'} or '.git' in p.relative_to(ROOT).parts:raise RuntimeError('Excluded export path: '+name)
   if name in names:raise RuntimeError('Duplicate archive entry: '+name)
   names.add(name);z.write(p,name)
  for name,data in (extras or {}).items():
   if name in names:raise RuntimeError('Duplicate generated entry: '+name)
   z.writestr(name,data)
def package():
 record=prepare()
 if record['ui_version']!='166bf20653424ed4':raise RuntimeError('UI changed since frozen candidate; retest first')
 if subprocess.check_output(['git','-C',str(ROOT),'status','--porcelain','--untracked-files=normal']).strip():raise RuntimeError('Commit reviewed source and receipts before packaging')
 docs=list((ROOT/'docs/mohandsco').glob('*.md'))
 for name in ['PROJECT_STATE.md','RECOVERY_REPORT_AR.md','DESIGN_LOCK.md','BUG_REGISTER.md','TEST_RESULTS.md','CHANGELOG.md','FINAL_REPORT_AR.md','HANDOFF.md']:
  if not (ROOT/'docs/mohandsco'/name).is_file():raise RuntimeError('Missing report: '+name)
 qa=ROOT/'reports/mohandsco/qa/MOHANDSCO_QA_FINAL.json';finalqa=json.loads(qa.read_text(encoding='utf-8'))
 if not finalqa.get('summary',{}).get('completed') or finalqa['summary']['unique_assertions_failed'] or not all(g['pass'] for g in finalqa['completion_gates']):raise RuntimeError('Final interface QA incomplete or failing')
 OUT.mkdir(parents=True,exist_ok=True)
 scope=['index.html','source-menu.html','mohandsco']+record['modified_ui_pages']+record['cache_manifests_extended']
 patch=subprocess.check_output(['git','-C',str(ROOT),'diff','--binary',BASE,'HEAD','--']+scope)
 (OUT/'MOHANDSCO_FORK_UI.patch').write_bytes(patch)
 files=[ROOT/'index.html',ROOT/'source-menu.html',ROOT/'README_MOHANDSCO_AR.md',ROOT/'PROJECT_STATE.md']+[ROOT/p for p in record['modified_ui_pages']+record['cache_manifests_extended']]+[p for p in (ROOT/'mohandsco').rglob('*') if p.is_file()]+docs
 receipt={'generated_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'base_commit':BASE,'source_commit':subprocess.check_output(['git','-C',str(ROOT),'rev-parse','HEAD']).decode().strip(),'branch':record['branch'],'ui_version':record['ui_version'],'package_type':'UI update/review source for existing fork; not standalone hosting','production_deployed':False,'public_staging_verified':False,'physical_ps4_verified':False,'inherited_binary_exports':0,'requested_full_cloudflare_zip':'NOT_CREATED: distribution review incomplete; checkout intentionally UI-only','ui_update_files':{p.relative_to(ROOT).as_posix():sha(p) for p in sorted(set(files))},'qa_summary_sha256':sha(qa)}
 preview=ROOT/'reports/mohandsco/deployment/PREVIEW_DEPLOYMENT.json'
 preview_tests=ROOT/'reports/mohandsco/deployment/PREVIEW_TEST_RESULTS.json'
 if preview.exists():
  receipt['isolated_ui_preview']=json.loads(preview.read_text(encoding='utf-8'))
  receipt['full_engine_staging_verified']=False
 if preview_tests.exists():
  preview_result=json.loads(preview_tests.read_text(encoding='utf-8'))
  receipt['isolated_ui_preview_test_summary']=preview_result.get('summary')
  receipt['public_staging_verified']=bool(preview_result.get('completed') and preview_result.get('summary',{}).get('failed')==0)
  receipt['public_staging_scope']='Isolated UI-only review; no inherited engine, payload or physical PS4 certification'
 receipt_bytes=(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n').encode('utf-8')
 (OUT/'RELEASE_RECEIPT.json').write_bytes(receipt_bytes)
 extras={'RELEASE_RECEIPT.json':receipt_bytes}
 write_zip(OUT/'MOHANDSCO_FORK_UI_UPDATE.zip',files,extras)
 review=files+[ROOT/'.gitignore']
 for folder in ['tools','tests','reports/mohandsco']:
  review += [p for p in (ROOT/folder).rglob('*') if p.is_file() and p.suffix.lower() in {'.py','.cjs','.js','.json','.md','.txt'} and '__pycache__' not in p.parts]
 write_zip(OUT/'MOHANDSCO_FINAL_SOURCE.zip',review,{**extras,'MOHANDSCO_FORK_UI.patch':patch})
 shots=sorted((ROOT/'reports/mohandsco/qa').rglob('*.png'))
 if not shots:raise RuntimeError('No browser screenshots')
 with zipfile.ZipFile(OUT/'SCREENSHOTS.zip','w',zipfile.ZIP_DEFLATED) as z:
  for p in shots:z.write(p,p.relative_to(ROOT/'reports/mohandsco/qa').as_posix())
 for p in docs:(OUT/p.name).write_bytes(p.read_bytes())
 sums=[sha(p)+'  '+p.name for p in sorted(OUT.iterdir()) if p.is_file() and p.name not in {'SHA256SUMS','FINAL_ARCHIVE_AUDIT.json','DESIGN_ZIP_AUDIT.json'}]
 (OUT/'SHA256SUMS').write_text('\n'.join(sums)+'\n',encoding='ascii')
 print(json.dumps({'output':str(OUT),'source_commit':receipt['source_commit'],'ui_update_entries':len(set(files))+1,'review_source_entries':len(set(review))+2,'screenshots':len(shots),'standalone_cloudflare_host_ready':False},ensure_ascii=False))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--package',action='store_true');args=p.parse_args();package() if args.package else prepare()
