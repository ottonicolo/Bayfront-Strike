from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root=Path(__file__).resolve().parents[1]
src=root/'sources/type/NotoSansCJKhk-Medium.otf'
inputs=[root/'site/index.html',*sorted((root/'src').glob('*.js'))]
chars={ord(ch) for path in inputs for ch in path.read_text(encoding='utf-8') if ord(ch)>255 and (0x3000<=ord(ch)<=0x9fff or 0xff00<=ord(ch)<=0xffff)}
with TTFont(src,recalcTimestamp=False) as font:
    opts=subset.Options()
    opts.name_IDs=[0,1,2,3,4,5,6,8,9,11,13,14]
    opts.hinting=False
    selected=subset.Subsetter(options=opts)
    selected.populate(unicodes=chars)
    selected.subset(font)
    family='Battleground UI CJK'
    records={1:family,2:'Medium',3:'BattlegroundUICJK-Medium',4:family+' Medium',6:'BattlegroundUICJK-Medium'}
    for rec in font['name'].names:
        if rec.nameID in records:
            rec.string=records[rec.nameID].encode(rec.getEncoding())
    font.flavor='woff2'
    dest=root/'site/cjk.woff2'
    font.save(dest)
with TTFont(dest) as out:
    missing=chars-set(out.getBestCmap())
    if missing:raise ValueError('Missing '+''.join(chr(c) for c in sorted(missing)))
    print(len(chars),'Chinese interface characters,',dest.stat().st_size,'bytes')
