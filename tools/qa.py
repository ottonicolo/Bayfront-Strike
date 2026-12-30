import sys,subprocess,shutil,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def run(*args,cwd=root):
    subprocess.run(args,cwd=cwd,check=True)
with tempfile.TemporaryDirectory(prefix='openpolyu-') as temp:
    sandbox=Path(temp)
    for f in ['package.json','package-lock.json']:
        shutil.copy2(root/f,sandbox/f)
    for d in ['tests','src','tools']:
        shutil.copytree(root/d,sandbox/d,ignore=shutil.ignore_patterns('__pycache__'))
    run('npm','ci','--prefer-offline','--no-audit','--no-fund',cwd=sandbox)
    (sandbox/'site').mkdir(exist_ok=True)
    for src in (root/'site').iterdir():
        if src.is_dir() or src.suffix=='.bin':
            (sandbox/'site'/src.name).symlink_to(src,target_is_directory=src.is_dir())
    run('npm','test',cwd=sandbox)
    run(sys.executable,'tests/stairs-qa.py',str(sandbox))
    run(sys.executable,'tests/routes-qa.py',str(sandbox))
    run('node',str(sandbox/'tools/verify.cjs'),'site/models')
    run('npm','run','build',cwd=sandbox)
    for f in ['app.js','app.js.LEGAL.txt']:
        if (sandbox/'site'/f).read_bytes()!=(root/'site'/f).read_bytes():
            raise RuntimeError(f+' is out of date. Run npm run build.')
    run(sys.executable,'tools/audit.py')
    run(sys.executable,'tests/acceptance.py',*sys.argv[1:])
