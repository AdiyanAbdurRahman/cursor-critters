import sys,json,base64
from playwright.sync_api import sync_playwright
cells,cols,px,out=json.load(open(sys.argv[1])),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); pg=b.new_page()
    pg.on("console",lambda m:print("LOG",m.text[:1500])); pg.on("pageerror",lambda e:print("ERR",e))
    pg.set_content("<body></body>"); pg.add_script_tag(path="dist/sheet.js")
    d=pg.evaluate("([a,b,c])=>{const t=performance.now();const r=shot(a,b,c);console.log('ms',performance.now()-t);return r}",[cells,cols,px]); open(out,"wb").write(base64.b64decode(d.split(",")[1])); b.close()
