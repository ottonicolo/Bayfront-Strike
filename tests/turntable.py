import argparse
import base64
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright
from player import local_site, root, check

names = 'kai idris raj ellis rin nia tara ada panda red-panda dog cat fox rabbit wolf ox sheep lion tiger koala'.split()


def script():
    return subprocess.check_output(['node', '-e', """const result=require('esbuild').buildSync({
        entryPoints:['tests/studio.js'],write:false,format:'iife',bundle:true,logLevel:'error'})
        process.stdout.write(result.outputFiles[0].contents)"""], cwd=root).decode()


def shoot(page, args, face, head, kind, errors):
    name = f'{face:02}-{names[face]}-{head}-{kind}'
    movie = args.frames > 1
    signatures = set()
    file = None
    if movie:
        import imageio_ffmpeg
        command = [imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-loglevel', 'error', '-threads', '2',
                   '-f', 'image2pipe', '-framerate', str(args.fps), '-vcodec', 'mjpeg', '-i', '-',
                   '-an', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
                   '-c:v', 'libx264', '-crf', '13', '-preset', 'fast', '-threads', '2',
                   '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
                   '-movflags', '+faststart', '-y', str(args.out / (name + '.mp4'))]
        file = subprocess.Popen(command, stdin=subprocess.PIPE)
    try:
        for i in range(args.frames):
            t = i / args.frames
            data = {'start': i == 0, 'face': face, 'head': head, 'kind': kind,
                    'delta': t * 6.283185307179586 + args.angle, 'time': 1000 / args.fps if i else 0,
                    'key': not movie, 'look': {'body': head, 'dye': head * 3 % 16} if args.match else {}}
            payload = base64.b64decode(page.evaluate('data => snap(data)', data))
            check(not errors, errors[:2])
            check(len(payload) > 5000, f'{name} has a blank frame {i}')
            signatures.add(hash(payload))
            if movie:
                file.stdin.write(payload)
            else:
                (args.out / (name + '.png')).write_bytes(payload)
    finally:
        if file:
            file.stdin.close()
            check(file.wait(timeout=120) == 0, 'Failed to export '+name)
    check(len(signatures) == args.frames, 'Repeated views in '+name)
    print(name, len(signatures), 'frames', flush=True)


def blink(page, args, errors):
    elapsed = 0.
    for face in (19, 18, 15, 14, 13, 12, 11, 10, 9, 8):
        t = ((.53 - face * .067) % 1.) / .233
        while t < elapsed + .133:
            t += 1 / .233
        for index, offset in enumerate((-.127, -.064, 0., .069, .118)):
            data = {'start': index == 0, 'face': face, 'head': 0, 'kind': 'face', 'delta': 0,
                    'time': (t + offset - elapsed) * 1000, 'key': True, 'look': {}}
            encoded = page.evaluate('data => snap(data)', data)
            check(not errors, errors[:3])
            (args.out / f'{face:02}-{names[face]}-{index}.png').write_bytes(base64.b64decode(encoded))
            elapsed = t + offset
        print(names[face], 'blink', flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--site', type=Path, default=root / 'site')
    parser.add_argument('--out', type=Path, default=root / 'target' / 'studio')
    parser.add_argument('--faces', type=int, nargs='+', default=range(8, 20))
    parser.add_argument('--heads', type=int, nargs='+', default=[0])
    parser.add_argument('--kinds', nargs='+', default=['sets'])
    parser.add_argument('--frames', type=int, default=1)
    parser.add_argument('--fps', type=int, default=24)
    parser.add_argument('--width', type=int, default=640)
    parser.add_argument('--height', type=int, default=784)
    parser.add_argument('--angle', type=float, default=0.)
    parser.add_argument('--match', action='store_true')
    parser.add_argument('--blink', action='store_true')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    flags = ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    errors = []
    with local_site(None, args.site.resolve()) as url, sync_playwright() as driver:
        browser = driver.chromium.launch(headless=True, args=flags)
        try:
            page = browser.new_page(viewport={'width': args.width, 'height': args.height}, service_workers='block')
            page.on('pageerror', lambda e: errors.append(str(e)[:520]))
            page.on('console', lambda m: errors.append(m.text[:900]) if m.type == 'error' else None)
            page.set_default_timeout(180000)
            page.goto(url + 'NOTICE.txt')
            page.set_content('<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>')
            page.add_script_tag(content=script())
            page.evaluate('bootStudio()')
            if args.blink:
                return blink(page, args, errors)
            for face in args.faces:
                for head in args.heads:
                    for kind in args.kinds:
                        shoot(page, args, face, head, kind, errors)
            check(not errors, errors[:3])
        finally:
            browser.close()


if __name__ == '__main__':
    main()
