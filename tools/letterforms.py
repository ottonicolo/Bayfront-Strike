from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
import json,re,string
root=Path(__file__).resolve().parents[1]
source=root/'sources/type'
font=TTFont(source/'NotoSansCJKhk-Medium.otf')
cmap=font.getBestCmap()
glyphs=font.getGlyphSet()
symbols=set(string.ascii_letters+string.digits+' ’·./-&–éÉ香港理工大學')
for code in sorted((root/'src').glob('*.js')):
    if code.name=='app.js':continue
    for part in re.findall(r'[\u3400-\u9fff]',code.read_text()):symbols.add(part)
data={}
for char in sorted(symbols):
    if ord(char) not in cmap:continue
    name=cmap[ord(char)]
    pen=DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    strokes=[]
    for command,pts in pen.value:
        if command in ('closePath','endPath'):continue
        if command not in ('moveTo','lineTo','curveTo'):raise ValueError(command)
        strokes.append([{'moveTo':0,'lineTo':1,'curveTo':2}[command],*[round(k) for p in pts for k in p]])
    data[char]=[font['hmtx'].metrics[name][0],strokes]
(root/'src/letterforms.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
(root/'site/FONT.txt').write_text('Noto Sans CJK HK Medium\n'+font['name'].getDebugName(0)+'\nhttps://github.com/notofonts/noto-cjk\n\n'+(source/'OFL.txt').read_text())
print(len(data),'glyphs')
