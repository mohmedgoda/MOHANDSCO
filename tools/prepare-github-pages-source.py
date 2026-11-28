"""Rebase only MOHANDSCO-owned URLs in the real fork source; never quarantine it."""
from pathlib import Path
import datetime,hashlib,json,subprocess,zipfile

ROOT=Path(__file__).resolve().parents[1]
BASE='/MOHANDSCO'
CHECKPOINT='391f33bbe88142b17000ef072f8e141ef34ca8b4'
OUT=ROOT/'reports/mohandsco/final-release'

def digest(data):return hashlib.sha256(data).hexdigest()

def main():
    if subprocess.check_output(['git','-C',str(ROOT),'branch','--show-current'],text=True).strip()!='work/mohandsco-v9-design-lock':raise RuntimeError('Use the preserved development branch')
    record=json.loads((ROOT/'reports/mohandsco/implementation.json').read_text(encoding='utf-8'))
    paths=['index.html','source-menu.html']+record['modified_ui_pages']+['mohandsco/theme.css','mohandsco/identity.js','mohandsco/device.js']
    changes={};checks=[]
    for name in paths:
        old=(ROOT/name).read_bytes()
        baseline=subprocess.check_output(['git','-C',str(ROOT),'show',CHECKPOINT+':'+name])
        new=baseline.replace(b'/mohandsco/',(BASE+'/mohandsco/').encode())
        if name=='mohandsco/device.js':
            for route in ['/505/index.html','/672goldhen/index.html','/900goldhen/index.html','/g2all/index.html']:
                if baseline.count(route.encode())!=1:raise RuntimeError('Unexpected owned route: '+route)
                new=new.replace(route.encode(),(BASE+route).encode())
        if name=='mohandsco/identity.js':
            if baseline.count(b'href="/"')!=2:raise RuntimeError('Unexpected own home links')
            new=new.replace(b'href="/"',('href="'+BASE+'/"').encode())
        if old not in (baseline,new):raise RuntimeError('Unreviewed source edit: '+name)
        if new!=baseline:changes[name]=(old,new,baseline)
    # Change the existing manifest generator's owned resource list only.
    name='tools/prepare-mohandsco.py';old=(ROOT/name).read_bytes();baseline=subprocess.check_output(['git','-C',str(ROOT),'show',CHECKPOINT+':'+name])
    new=baseline.replace(b"'/mohandsco/",("'"+BASE+'/mohandsco/').encode())
    if old not in (baseline,new):raise RuntimeError('Manifest generator changed unexpectedly')
    changes[name]=(old,new,baseline)
    OUT.mkdir(parents=True,exist_ok=True)
    backup=ROOT/'release/mohandsco/source-before-github-pages.zip';backup.parent.mkdir(parents=True,exist_ok=True)
    if not backup.exists():
        with zipfile.ZipFile(backup,'w',zipfile.ZIP_DEFLATED) as z:
            for name,(old,new,baseline) in changes.items():z.writestr(name,old)
            for name in record['cache_manifests_extended']+['reports/mohandsco/implementation.json']:z.write(ROOT/name,name)
    for name,(old,new,baseline) in changes.items():(ROOT/name).write_bytes(new)
    run=subprocess.run(['python',str(ROOT/'tools/prepare-mohandsco.py')],cwd=ROOT,capture_output=True,text=True,check=True)
    current=json.loads((ROOT/'reports/mohandsco/implementation.json').read_text(encoding='utf-8'))
    current['hosting_target']='GitHub Pages';current['public_base_path']=BASE+'/';current['previous_ui_version']=record.get('previous_ui_version',record.get('ui_version'));current['latest_change_scope']='Owned URL rebasing only; original execution files and handlers retained'
    (ROOT/'reports/mohandsco/implementation.json').write_text(json.dumps(current,indent=2)+'\n',encoding='utf-8')
    for name,(old,new,baseline) in changes.items():
        reverse=new.replace((BASE+'/').encode(),b'/')
        ok=reverse==baseline;checks.append({'file':name,'reverse_matches_checkpoint':ok,'before_sha256':digest(baseline),'after_sha256':digest(new)})
        if not ok:raise RuntimeError('Changes exceeded URL rebasing: '+name)
    for name in current['cache_manifests_extended']:
        original=subprocess.check_output(['git','-C',str(ROOT),'show',current['base']+':'+name]);now=(ROOT/name).read_bytes()
        if not now.startswith(original):raise RuntimeError('Original manifest prefix changed: '+name)
        checks.append({'file':name,'original_prefix_unchanged':True,'sha256':digest(now)})
    for asset,expected in record['own_asset_hashes'].items():
        if digest((ROOT/'mohandsco/assets'/asset).read_bytes())!=expected:raise RuntimeError('Protected asset changed: '+asset)
    for name in ['mohandsco/style.css','style.css','mohandsco/landing.js']:
        if (ROOT/name).read_bytes()!=subprocess.check_output(['git','-C',str(ROOT),'show',CHECKPOINT+':'+name]):raise RuntimeError('Out-of-scope change: '+name)
    receipt={'recorded_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'checkpoint':CHECKPOINT,'public_base_path':BASE+'/','ui_version':current['ui_version'],'source_not_quarantined':True,'original_scripts_handlers_and_controls_preserved':True,'published':False,'physical_ps4_verified':False,'full_release_ready':False,'changes':checks,'protected_assets_verified':record['own_asset_hashes'],'untouched':['mohandsco/style.css','style.css','mohandsco/landing.js'],'backup':str(backup),'prepare_output':run.stdout.strip()}
    (OUT/'SHIPPING_PATH_CHANGE.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'shipping_url_changes':len(checks),'ui_version':current['ui_version'],'published':False,'full_release_ready':False}))

if __name__=='__main__':main()
