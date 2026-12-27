import os;os.makedirs("out/dev",exist_ok=True)
import base64
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"]); pg=b.new_page(); pg.on("console",lambda m:print("LOG",m.text[:900]) if "ReadPix" not in m.text else 0); pg.on("pageerror",lambda e:print("ERR",e)); pg.set_content("<body>"); pg.add_script_tag(path="dist/sheet.js")
    open("out/dev/h.jpg","wb").write(base64.b64decode(pg.evaluate("homes(420)").split(",")[1])); b.close()
