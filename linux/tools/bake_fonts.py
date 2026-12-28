"""Bakes the studio's fonts into src/ui/font_data.blood. Needs npm and Pillow from PyPI, which knows
kerning; run it only to change the text styles: python3 tools/bake_fonts.py"""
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
    glyphs, kerns, x, y, row = [], [], 0, 0, 0
    atlas = Image.new("L", (WIDTH, 4096))
    for name, weight, size in STYLES:
        # Twice the size: high-density screens show it as it is, and others can put letters between pixels.
        font = ImageFont.truetype(str(paths[name]), size * 2)
        font.set_variation_by_axes([weight])
        letters = [chr(code) for code in range(32, 127)]
        for letter in letters:
            left, top, right, bottom = font.getbbox(letter, anchor="ls")
            # With an empty edge, so that smoothing never reaches a neighbor.
            w, h = right - left + 2, bottom - top + 2
            if x + w > WIDTH:
                x, y, row = 0, y + row, 0
            ImageDraw.Draw(atlas).text((x + 1 - left, y + 1 - top), letter, fill=255, font=font, anchor="ls")
            glyphs.append(struct.pack("<HHBBbbH", x, y, w, h, left - 1, top - 1, round(font.getlength(letter) * 64)))
            x, row = x + w, max(row, h)
        pairs = [(a, b, round((font.getlength(a + b) - font.getlength(a) - font.getlength(b)) * 16)) for a in letters for b in letters]
        pairs = [struct.pack("<BBb", ord(a), ord(b), gap) for a, b, gap in pairs if gap]
        kerns.append(struct.pack("<H", len(pairs)) + b"".join(pairs))
    height = y + row
    pixels = atlas.crop((0, 0, WIDTH, height)).tobytes()
    return struct.pack("<HH", WIDTH, height) + b"".join(glyphs) + b"".join(kerns) + pixels

with tempfile.TemporaryDirectory() as folder:
    data = bake(fetch(folder))
packed = base64.b64encode(zlib.compress(data, 9)).decode()
OUT.write_text("/// Made by tools/bake_fonts.py from Grandstander and Figtree (SIL Open Font License 1.1).\n"
               f"namespace critters.ui\n\npriv const FONT_DATA: str = \"{packed}\"\n")
print(f"{len(data)} bytes baked, {len(packed)} in the source")
