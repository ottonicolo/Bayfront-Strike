import argparse,subprocess,sys,os,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--jobs',type=int,default=min(5,os.cpu_count() or 1))
parser.add_argument('--export',action='store_true')
parser.add_argument('--work',type=Path)
args=parser.parse_args()
if args.jobs<1:parser.error('Please specify at least one worker')
def run(directory):
    def stage(script,*options):
        subprocess.run([sys.executable,'-B',root/'tools'/(script+'.py'),directory,*options],cwd=root,check=True)
    stage('capture')
    for name in ('lightfield','contact','relief','foyer','tower','counter'):
        stage('foyer' if name=='tower' else name,str(args.jobs),*(['--tower'] if name=='tower' else []))
    subprocess.run([sys.executable,'-B',root/'tools'/'bay_light.py',str(args.jobs)],cwd=root,check=True)
    if args.export:
        target=directory/'models'
        subprocess.run(['node','tools/assemble.cjs','--source',directory,'--out',target],cwd=root,check=True)
        subprocess.run([sys.executable,'tests/models.py','--assets',target],cwd=root,check=True)
        if (target/'PolyU-Battleground-City.glb').stat().st_size>=100*1024**2:raise ValueError('Preview exceeds 100 MiB')
        (root/'assets').mkdir(exist_ok=True)
        import shutil
        for f in ['PolyU-Battleground-Canopy.glb','PolyU-Battleground-City.glb','PolyU-Battleground-City-HD.glb']:
            pending=root/'assets'/(f+'.part')
            shutil.copyfile(target/f,pending)
            pending.replace(root/'assets'/f)
if args.work:
    run(args.work.resolve())
else:
    with tempfile.TemporaryDirectory(prefix='polyu-battleground-') as temp:run(Path(temp))
