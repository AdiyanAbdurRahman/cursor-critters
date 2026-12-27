import base64,io
from PIL import Image
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"]); pg=b.new_page(); pg.set_content("<body>"); pg.add_script_tag(path="dist/sheet.js")
    im=Image.open(io.BytesIO(base64.b64decode(pg.evaluate("icon()").split(",")[1]))).convert("RGBA"); b.close()
im=im.crop(im.getbbox()); s=max(im.size); q=Image.new("RGBA",(s,s)); q.paste(im,((s-im.width)//2,(s-im.height)//2)); q=q.resize((256,256),Image.LANCZOS)
q.save("assets/icon.png"); q.save("assets/icon.ico",sizes=[(n,n) for n in(16,24,32,48,64,128,256)])
