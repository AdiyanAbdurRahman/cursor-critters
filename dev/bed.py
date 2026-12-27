# films the bedtime sequence at real size (shown 2x)
import os;os.makedirs("out/dev",exist_ok=True)
import sys,io,re
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
src=open('dev/film.py').read(); ns={}
exec(src[src.index('INIT='):src.index('with sync')],ns)
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    for sp in sys.argv[1:]:
        pg=b.new_page(viewport=dict(width=460,height=300),device_scale_factor=2); pg.on("pageerror",lambda e:print("ERR",e)); pg.on("console",lambda m:print("LOG",m.text[:600]) if "ReadPix" not in m.text else 0)
        pg.add_init_script(ns['looks']().replace("displays:[]","displays:[{id:1,x:0,y:0,width:460,height:300,area:{x:0,y:0,width:460,height:276}}]").replace("move(){}","move(){},pointerArt(){}")%("{species:'%s',looks:{%s:%s},size:29,speed:1,gap:.2,restAfter:3,border:true,opacity:1,home:true,pointer:'dot'}"%(sp,sp,ns['LOOK'][sp])))
        pg.goto("file://"+os.path.abspath("src")+"/overlay.html"); pg.wait_for_timeout(1500); out=[]
        def cap(t):
            im=Image.open(io.BytesIO(pg.screenshot())).convert("RGB"); d=ImageDraw.Draw(im); d.rectangle([0,552,920,600],outline=(150,150,150)); d.rectangle([0,0,919,599],outline=(0,0,0)); d.text((830,10),"%.1fs"%t,fill=(0,0,0)); out.append(im.resize((460,300),Image.LANCZOS))
        T=0
        def st(s): 
            global T; pg.evaluate("n=>__step(n)",int(s*60)); T+=s
        pg.evaluate("__s.cur={x:380,y:90}"); st(3)
        import json
        marks=[8,11.2,11.7,12.6,13.1,13.6,14.2,14.7,15.2,15.8,16.4,17,17.6,18.4,19.2,22]
        for m in marks: st(m-T); cap(T)
        pg.evaluate("__s.cur={x:330,y:150}")
        for s in (.15,.2,.3,.5): st(s); cap(T)
        W=Image.new("RGB",(4*460,5*300)); [W.paste(im,(i%4*460,i//4*300)) for i,im in enumerate(out)]; W.save(f"out/dev/bed_{sp}.jpg",quality=85); pg.close()
    b.close()
