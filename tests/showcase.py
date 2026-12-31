import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from player import check, local_site, root

NAMES = 'panda red-panda dog cat fox rabbit wolf ox sheep lion tiger koala'.split()
LABELS = '大熊猫 小熊猫 狗 猫 狐狸 兔子 狼 牛 绵羊 狮子 老虎 考拉'.split()


def paper(page, url, output):
    page.goto(url + 'NOTICE.txt')
    page.set_viewport_size({'width': 2208, 'height': 1674})
    page.set_content("""<!doctype html><html lang="zh-Hans"><meta charset="utf-8">
    <link rel="stylesheet" href="style.css">
    <style>
    body{padding:12px;display:grid;grid-template-columns:repeat(3,720px);grid-auto-rows:405px;gap:12px;background:#09141f}
    a{position:relative;display:block;border-radius:10px;overflow:hidden}
    img{width:100%;height:100%;object-fit:cover}
    span{position:absolute;inset:0;display:flex;align-items:end;padding:30px;color:white;gap:20px;
        background:radial-gradient(ellipse 64% 62% at 0 100%,#020714ec,transparent);text-shadow:0px 2px 8px #032339}
    b{font:italic 800 45px/46px Display;text-transform:uppercase}
    i{font:500 23px/36px Harbor;color:#ffe5bc}
    </style><body></body></html>""")
    page.evaluate("""async lists=>{
      const [names,labels]=lists,links=[]
      for(const [i,name] of names.entries()){
        const link=document.createElement('a'),label=document.createElement('span'),img=new Image()
        link.href='./?lang=zh-Hans&animal='+name
        const title=document.createElement('b'),caption=document.createElement('i')
        title.textContent=name.replace('-',' ')
        caption.textContent=labels[i]
        img.src='covers/'+name+'.webp'
        label.append(title,caption)
        link.append(img,label)
        document.body.append(link)
        links.push(img.decode())
      }
      await Promise.all(links)
      await document.fonts.ready
    }""", [NAMES,LABELS])
    check(page.evaluate('document.images.length===12&&[...document.images].every(i=>i.complete&&i.naturalWidth>1200&&i.getBoundingClientRect().bottom<innerHeight)'), 'Missing or clipped animal artwork')
    page.screenshot(path=output/'cast.png')


def wardrobe(page, url, output):
    page.set_viewport_size({'width':1440,'height':810})
    page.goto(url+'?lang=en&animal=red-panda&outfit=014', wait_until='domcontentloaded')
    page.locator('#mirror[data-ready=true][data-face="9"]').wait_for()
    page.locator('[data-kind=sets][data-choice="13"][aria-pressed=true]').wait_for()
    check(page.locator('#inventory').is_hidden(), 'Wardrobe link did not open animal sets')
    for index, name in enumerate(NAMES):
        page.locator('[data-category=face]').click()
        page.locator(f'[data-kind=face][data-choice="{8+index}"]').click()
        page.locator('[data-category=sets]').click()
        choice=[1,13,43,34,58,45,24,76,94,55,122,79][index]
        page.locator(f'[data-kind=sets][data-choice="{choice}"]').click()
        page.locator(f'#mirror[data-ready=true][data-face="{8+index}"]').wait_for()
        check(not page.locator('#merch .price').count(), 'Price on '+name)
        page.mouse.move(14,100)
        page.screenshot(path=output/f'{index:02}-{name}.png')
        print(name,choice+1,flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--site',type=Path,default=root/'target/web')
    parser.add_argument('--out',type=Path,default=root/'test-output/showcase')
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    errors=[]
    with local_site(None,args.site.resolve()) as url, sync_playwright() as driver:
        browser=driver.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        try:
            page=browser.new_page(service_workers='block')
            page.on('pageerror',lambda e:errors.append(str(e)[:250]))
            page.set_default_timeout(180000)
            paper(page,url,args.out)
            wardrobe(page,url,args.out)
            check(not errors, errors[:4])
        finally:
            browser.close()


if __name__=='__main__':
    main()
