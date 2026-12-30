from pathlib import Path
import tempfile,subprocess,plistlib,json,shutil

mac=Path(__file__).resolve().parent
root=mac.parents[1]
version=json.loads((root/'package.json').read_text())['version']
def run(*args):
    subprocess.run(args,cwd=root,check=True)

with tempfile.TemporaryDirectory() as temp:
    app=Path(temp)/'OpenPolyU 3D.app'
    files=app/'Contents'
    exe=files/'MacOS'/'OpenPolyU'
    exe.parent.mkdir(parents=True)
    (files/'Resources').mkdir()
    icons=Path(temp)/'Campus.iconset'
    icons.mkdir()
    run('node','-e',"""
const sharp=require('sharp')
const dest=process.argv[1]
for(const n of [16,32,128,256,512]){
    for(const scale of [1,2]){
        const file=dest+'/icon_'+n+'x'+n+(scale===2?'@2x':'')+'.png'
        sharp('site/icon.svg',{density:1800}).resize(n*scale).png().toFile(file).catch(err=>{console.error(err);process.exitCode=1})
    }
}
""",str(icons))
    run('iconutil','-c','icns',icons,'-o',files/'Resources'/'Campus.icns')
    data=dict(CFBundleName='OpenPolyU 3D',CFBundleIdentifier='org.openpolyu.campus',CFBundleExecutable='OpenPolyU',
        CFBundleInfoDictionaryVersion='6.0',CFBundleIconFile='Campus.icns',CFBundlePackageType='APPL',
        CFBundleVersion=version,CFBundleShortVersionString=version,LSMinimumSystemVersion='14.0',
        NSHighResolutionCapable=True,NSPrincipalClass='NSApplication',CFBundleDevelopmentRegion='zh-Hans',
        NSAppTransportSecurity={'NSAllowsLocalNetworking':True})
    (files/'Info.plist').write_bytes(plistlib.dumps(data))
    run('xcrun','swiftc','-swift-version','6','-O','-target','arm64-apple-macos14.0',mac/'main.swift',mac/'CampusWindow.swift','-o',exe)
    run('strip','-S','-x',exe)
    run('codesign','--force','--sign','-','--timestamp=none',app)
    run('codesign','--verify','--strict',app)
    target=root/app.name
    if target.exists():
        previous=plistlib.loads((target/'Contents/Info.plist').read_bytes())
        if previous['CFBundleIdentifier']!=data['CFBundleIdentifier']:raise FileExistsError(target)
        shutil.move(target,Path(temp)/'old.app')
    try:
        shutil.copytree(app,target)
        run('codesign','--verify','--strict',target)
        run(target/'Contents'/'MacOS'/'OpenPolyU','--check-server')
    except BaseException:
        if target.exists():shutil.rmtree(target)
        if (Path(temp)/'old.app').exists():shutil.move(Path(temp)/'old.app',target)
        raise
