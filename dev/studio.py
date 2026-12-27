import os;os.makedirs("out/dev",exist_ok=True)
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); pg=b.new_page(viewport=dict(width=1124,height=720))
    pg.on("console",lambda m:print("LOG",m.text[:600]) if "ReadPixels" not in m.text else 0); pg.on("pageerror",lambda e:print("ERR",e))
    pg.goto("file://"+os.path.abspath("src")+"/studio.html"); pg.wait_for_timeout(5000); pg.screenshot(path="out/dev/s1.png")
    pg.mouse.move(360,340); pg.mouse.down(); pg.mouse.move(470,300,steps=4); pg.mouse.up(); pg.click("text=Rest >> nth=0"); pg.evaluate("document.querySelector('#look').scrollTop=9999"); pg.click("text=Beanie"); pg.wait_for_timeout(2500); pg.screenshot(path="out/dev/s2.png")
    pg.click("#who button:nth-child(2)"); pg.click("text=On your desktop"); pg.click("text=Run >> nth=0"); pg.wait_for_timeout(3000); pg.screenshot(path="out/dev/s3.png"); b.close()
