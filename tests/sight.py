from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,sys,subprocess,tempfile,json,math
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('project',nargs='?',type=Path,default=root)
parser.add_argument('output',nargs='?',type=Path)
parser.add_argument('--width',type=int,default=640)
parser.add_argument('--height',type=int,default=360)
parser.add_argument('--mobile',action='store_true')
parser.add_argument('--sweep',action='store_true')
args=parser.parse_args()
project=args.project.resolve()
angles=8
targets=[(-13,13.26,95),(-24,13,37),(0,14,23),(-58,13,87),(-96,13,161),(-21,13,111),(7,13,146),(7,12,77),(-63,13,-4),(-56,13,-81),(54,14,-135),(-9,10,-25),(39,14,-38),(6,57,73),(6,40,-86),(-145,27,143),(140,12,104),(110,22,-249),(45,14,-212),(-154,13,-78),(-92,20,27)]
entries={
    'H Cafe':[
        (-75,13.04,84.35,-70.08,13.2,80.42),(-71.17,13.04,81.76,-69.08,13.2,79.19),
        (-72,13.04,81.4,-82,13.2,87),(-74,13.04,83,-65,15.52,80)],
    'Library':[
        (15,12.97,56,33,13.63,56),(20.3,12.97,56,30.65,13.25,56),
        (22.8,12.97,55,16,13.26,55),(24.47,12.97,56.8,33,14.16,54.66),
        (27.3,12.97,56.6,16,12.9,60.2),(29.3,12.97,53.5,35,13.5,59.4),
        (31.4,12.97,58.7,19,13,56),(33.2,12.97,53.2,17.5,12.91,56),
        (34.2,12.97,56,34.7,13.4,55.6),(31.1,12.97,55.9,30,15,51)],
    'BCD':[
        (-82.14,12.93,173.47,-79.26,13.42,176.179),(-80,6.89,197,-80,6.94,192),
        (-62.1,9.22,193,-64,13,182),(-8,13,177,-13,13.7,171),(-27,12.9,158,-26,13.8,161.5),
        (8.51,12.9,156.25,10.5,13.2,159),(-23.5,12.93,143,-28.6,13.66,141.8),(6,12.93,145,11.8,13.54,142.8)],
    'Tower hall':[
        (1.4,13.91,22.8,1.4,14.3,15.4),(1.4,13.92,16.8,1.4,14.45,10),
        (1.4,13.92,15.52,1.4,14.8,9.35),(1.4,13.92,12.1,1.4,14.8,9.35),
        (-7.4,13.92,13.55,-7.4,13.5,10.2),(8.1,13.92,12.44,1.53,14.54,9.81),
        (2.6,13.92,11.82,1.4,14.25,20.75),(10.52,13.9,17.26,10.52,14.6,12.82)],
    'X21':[
        (-19,16.13,-143,-11,17,-127),(-19,16.13,-143,-27,17,-155),(-27.48,16.14,-152.8,-22.7,20,-163),
        (-22,20.71,-164.5,-27.48,14,-152),(11,15.3,-166.25,-4,17,-151)],
    'FGHJ':[
        (-54,6.47,85,-54,8.5,92),(-54,6.47,85,-64,8.5,85),(-54,6.47,85,-54,8.5,77),
        (-54,6.47,85,-45,8.5,85),(-50.2,6.47,86,-60,10,85),(-59,6.47,84,-56,25,85),
        (-57.45,12.93,113.5,-57.75,13,131.75),(-58,13,87,-57.5,13,129),(-57,13,109.25,-57,13,143)],
    'N Lawn':[
        (51.2,10.42,14.127,39.9,5.46,12.85),(30.23,6.572,12.846,30.23,7.5,16.23),
        (41.65,6.57,13.45,53.06,10.02,15),(30.1,6.57,15.4,49,9.5,9),
        (54,10.42,17,45,8.8,10),(43.13,6.57,13.36,36,9,1)],
    'Innovation':[
        (-73,14.26,-73.5,-39,26,-103),(-38.5,14.42,-76,-39,17.2,-84),
        (-38,16,-80.1,-53,26.2,-112),(-68,15.1,-115,-53,20,-118),
        (-37,20,-156,-40,25,-140),(-48,91,-115,-42,20,-111)],
    'Sport':[
        (-101,6.4,-126,-39,27,-112),(-83,6.5,-103,-94,9.2,-128),(-110,28,-127,-75,4,-108),
        (-92,18.12,6,-113,17,19),(-112,18.12,29,-103,17,8),(-100,10.72,-52,-110,4.8,-27)],
    'Arcade':[
        (-59,13,113.5,-21,13,113.5),(-46,13,113.3,-67,13,113.5),(-28,13,113.5,10,13,114),
        (-8,13,113.5,-11,13,90),(7,13,113,-8,13,111),(-1.84,6.47,137.63,-7,13,150)],
    'Distant':[
        (124,48,-98,-53,35,-115),(121,48,-98,-53,35,-115),(118,48,-98,-53,35,-115),
        (21,170,109,-36,64,-98),(-65,210,-110,-30,11,64),(-69,96,151,23,40,-133)]
}

def frames():
    for i,(u,h,v) in enumerate(targets):
        for k in range(angles):
            a=k*math.tau/angles+i*.097
            yield "Survey",[u,h,v,u+40*math.cos(a),h+(-17 if h>18 else 2+11*math.sin(k)),v+40*math.sin(a)]
    for v in range(-115,159,9):
        yield "Flight",[-27,95,v,-10,35,v+32]
    for label,poses in entries.items():
        for pose in poses:
            yield label,pose
    if args.sweep:
        for i in range(25):
            yield 'F crossing',[-57.5,12.92,106+.65*i,-57.5,13.21,136]
            yield 'Library in',[19.36+i*.17,12.97,56,33.25,13.45,54.97]
            yield 'Library out',[23.83-i*.21,12.97,56,12.34,12.94,57.48]
            yield 'Tower hall door',[1.4,13.92,17.1-.147*i,1.4,14.5,9.32]
            yield 'Tower distance',[128-i*.67,43,-110,-40,28,-117]
        for poses in entries.values():
            for i,(u,h,v,*_) in enumerate(poses):
                for k in range(8):
                    a=k*math.tau/8+i*.147
                    yield 'Sweep',[u,h,v,u+20*math.cos(a),h+9*math.sin(a*3.1),v+20*math.sin(a)]

with tempfile.TemporaryDirectory(prefix='openpolyu-sight-') as directory:
    bundle=Path(directory)/'sight.js'
    s=(project/'src'/'app.js').read_text()
    marker='  requestAnimationFrame(render)\n}'
    before,found,after=s.rpartition(marker)
    if not found or '  visibility(scene,camera)' not in before:
        raise RuntimeError('Main render entry changed')
    s="""import {observe} from '../tests/sight.js'
"""+before.replace('  visibility(scene,camera)','  const startCull=performance.now(),reset=visibility(scene,camera)\n  window.buildMs=performance.now()-startCull')+'  observe(scene,camera,renderer,reset)\n}'+after
    subprocess.run([str(project/'node_modules/.bin/esbuild'),'--bundle','--format=esm','--outfile='+str(bundle),'--log-level=error'],cwd=project/'src',text=True,input=s,check=True)
    server=subprocess.Popen([sys.executable,'tools/serve.py','0'],cwd=project,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
    try:
        url=server.stdout.readline().strip()
        errors=[]
        with sync_playwright() as pw:
            br=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
            page=br.new_page(viewport={'width':args.width,'height':args.height},has_touch=args.mobile)
            page.route('**/app.js*',lambda r:r.fulfill(path=bundle,content_type='application/javascript'))
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
            page.goto(url,wait_until='domcontentloaded')
            page.wait_for_function('typeof window.compare==="function"',timeout=120000)
            build=page.evaluate('window.buildMs')
            rows=[]
            for label,target in frames():
                row=page.evaluate('target=>compare(target)',target)
                if row['error'] or row['diff']:
                    print('DIFF',len(rows),row['diff'],row['peak'],label,row['first'],target,flush=True)
                rows.append({**row,'target':target,'zone':label})
            br.close()
        report=dict(frames=len(rows),different=sum(r['diff'] for r in rows),errorFrames=sum(bool(r['error']) for r in rows),errors=errors,
            baseline=sum(r['base']['triangles'] for r in rows),optimized=sum(r['fast']['triangles'] for r in rows))
        samples=sorted(r['cullMs'] for r in rows)
        report.update(buildMs=round(build,2),meanCullMs=round(sum(samples)/len(rows),3),p95CullMs=round(samples[int(.95*len(rows))],3),width=args.width,height=args.height,mobile=args.mobile,
            baseCalls=sum(r['base']['calls'] for r in rows),optimizedCalls=sum(r['fast']['calls'] for r in rows),
            comparedPixels=len(rows)*args.width*args.height,peak=max(r['peak'] for r in rows))
        print(json.dumps(report))
        if args.output:
            args.output.parent.mkdir(exist_ok=True,parents=True)
            args.output.write_text(json.dumps({'report':report,'data':rows}))
        if report['different'] or report['errorFrames'] or errors:raise RuntimeError('Unexpected visibility difference')
    finally:
        server.terminate()
        server.wait(timeout=10)
