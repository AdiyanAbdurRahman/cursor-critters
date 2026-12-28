"""Bakes the studio's fonts into src/ui/font_data.blood. Needs Pillow and npm; run it only to change
the text styles: python3 tools/bake_fonts.py"""
import base64, pathlib, struct, subprocess, tarfile, tempfile, zlib
from PIL import Image, ImageDraw, ImageFont

FONTS = {"grandstander": "6.0.1", "figtree": "6.0.0"}
# (font, weight, size), in the order of `Style` in src/ui/font.blood
STYLES = [("grandstander", 800, 24), ("grandstander", 800, 18), ("grandstander", 800, 17), ("grandstander", 800, 16), ("grandstander", 700, 15), ("grandstander", 700, 14),
          ("figtree", 500, 13), ("figtree", 600, 13), ("figtree", 500, 14), ("figtree", 600, 14), ("figtree", 650, 14)]
WIDTH = 1024
OUT = pathlib.Path(__file__).parent.parent / "src/ui/font_data.blood"

def fetch(folder):
    paths = {}
    for name, version in FONTS.items():
        subprocess.run(["npm", "pack", "--silent", f"@fontsource-variable/{name}@{version}"], cwd=folder, check=True, stdout=subprocess.DEVNULL)
        with tarfile.open(next(pathlib.Path(folder).glob(f"*{name}*.tgz"))) as tar:
            member = f"package/files/{name}-latin-wght-normal.woff2"
            paths[name] = pathlib.Path(folder) / f"{name}.woff2"
            paths[name].write_bytes(tar.extractfile(member).read())
    return paths

def bake(paths):
    glyphs, metrics, x, y, row = [], [], 0, 0, 0
    atlas = Image.new("L", (WIDTH, 4096))
    for density in (1, 2):
        for name, weight, size in STYLES:
            font = ImageFont.truetype(str(paths[name]), size * density)
            font.set_variation_by_axes([weight])
            metrics.append(font.getmetrics()[0])
            for code in range(32, 127):
                left, top, right, bottom = font.getbbox(chr(code), anchor="ls")
                w, h = right - left, bottom - top
                if x + w + 1 > WIDTH:
                    x, y, row = 0, y + row + 1, 0
                ImageDraw.Draw(atlas).text((x - left, y - top), chr(code), fill=255, font=font, anchor="ls")
                glyphs.append(struct.pack("<HHBBbbH", x, y, w, h, left, top, round(font.getlength(chr(code)) * 64)))
                x, row = x + w + 1, max(row, h)
    height = y + row
    pixels = atlas.crop((0, 0, WIDTH, height)).tobytes()
    return struct.pack("<HH", WIDTH, height) + bytes(metrics) + b"".join(glyphs) + pixels

with tempfile.TemporaryDirectory() as folder:
    data = bake(fetch(folder))
packed = base64.b64encode(zlib.compress(data, 9)).decode()
OUT.write_text("/// Made by tools/bake_fonts.py from Grandstander and Figtree (SIL Open Font License 1.1).\n"
               f"namespace critters.ui\n\npriv const FONT_DATA: str = \"{packed}\"\n")
print(f"{len(data)} bytes baked, {len(packed)} in the source")
