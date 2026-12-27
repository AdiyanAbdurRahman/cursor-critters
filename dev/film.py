# steps the real overlay code frame by frame with a scripted pointer
import os;os.makedirs("out/dev",exist_ok=True)
import sys,io,json,base64
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
sp=sys.argv[1]
INIT="""window.__q=[];let T=0;performance.now=()=>T;window.requestAnimationFrame=f=>{__q.push(f)};window.__s={cur:{x:300,y:300},down:false,clicked:false,win:{x:0,y:0,width:900,height:520},displays:[]};let cb;
window.__step=(n)=>{for(let i=0;i<n;i++){T+=1000/60;const q=__q.splice(0);cb&&cb({...__s,cur:{...__s.cur}});__s.clicked=false;q.forEach(f=>f(T));}};"""
def looks(): return INIT+"window.critter={get:async()=>(%s),onState:f=>cb=f,onSettings(){},tick(){},move(){}};"
LOOK=dict(cat='{pat:1,a:"#ffa94a",b:"#e06a22",c:"#fff1dc",eye:"#8ccf5a",neck:"bell",neckC:"#2f7fe0",hat:"none",hatC:"#ef4056",face:"none",faceC:"#2b1a2e",d:"#ffb52e",e:"#ee3e46"}',duck='{pat:0,a:"#ffd93b",b:"#f2b21e",c:"#fff0a8",d:"#ff8a2a",e:"#ee3e46",eye:"#5b3a2a",neck:"none",neckC:"#ef4056",hat:"none",hatC:"#ef4056",face:"none",faceC:"#2b1a2e"}',chicken='{pat:2,a:"#c9682f",b:"#f3a64b",c:"#e8975a",d:"#ffc543",e:"#e5343f",eye:"#4a2a1a",neck:"none",neckC:"#3fae8f",hat:"none",hatC:"#ef4056",face:"none",faceC:"#2b1a2e"}')
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"]); pg=b.new_page(viewport=dict(width=900,height=520)); pg.on("pageerror",lambda e:print("ERR",e))
    pg.add_init_script(looks()%("{species:'%s',looks:{%s:%s},size:58,speed:1,gap:.2,restAfter:8,border:true,opacity:1}"%(sp,sp,LOOK[sp])))
    pg.goto("file://"+os.path.abspath("src")+"/overlay.html"); pg.wait_for_timeout(1500)
    out=[]
    def st(n,**k): pg.evaluate("([n,k])=>{Object.assign(__s,k);__step(n)}",[n,k])
    def cap(x,y):
        im=Image.open(io.BytesIO(pg.screenshot())).convert("RGB"); im=Image.composite(im,im,im.convert("L")); d=ImageDraw.Draw(im); d.polygon([(x,y),(x,y+17),(x+4,y+13),(x+12,y+12)],fill=(20,20,20)); out.append(im.crop((x-150,y-130,x+150,y+130)))
    def click(x,y,fr):
        st(1,clicked=True,down=True); st(3); last=4
        pg.evaluate("__s.down=false")
        for f in fr: st(f-last); last=f; cap(x,y)
        st(40)
    st(150,cur=dict(x=560,y=300)); click(560,300,[7,11,15,20])
    st(150,cur=dict(x=560,y=160)); click(560,160,[7,12,16])
    st(150,cur=dict(x=250,y=330)); click(250,330,[7,12,16])
    st(1,clicked=True,down=True)
    x,y=250,330
    for i in range(50): x+=7;y-=2; st(1,cur=dict(x=x,y=y)); (i in(20,49)) and cap(x,y)
    for i in range(30): x-=8; st(1,cur=dict(x=x,y=y))
    cap(x,y); st(20); cap(x,y); st(25,down=False); cap(x,y)
    W=Image.new("RGB",(5*300,3*260)); [W.paste(im,(i%5*300,i//5*260)) for i,im in enumerate(out)]; W.save(f"out/dev/film_{sp}.jpg",quality=88); b.close()
