"""Turns rendered frames into the films the page plays: python render/pack.py <frames folder>"""
import io, json, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter
src, here = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src")
os.makedirs(f"{here}/film", exist_ok=True); films = {}
def webp(im, q): b = io.BytesIO(); im.save(b, "WEBP", quality=q, alpha_quality=80, method=6); return b.getvalue()
for name, q, loop in (("open", 74, 0), ("turn", 70, 1), ("stack", 74, 0), ("tray", 74, 0), ("pick", 80, 0), ("crowd", 82, 0)):
    files = sorted(f for f in os.listdir(f"{src}/{name}") if f.endswith(".png") and ".part" not in f)
    if not files: continue
    blob, frames = b"", []
    for f in files:
        im = Image.open(f"{src}/{name}/{f}").convert("RGBA"); W, H = im.size
        if name in ("tray", "crowd"): im.putalpha(im.getchannel("A").point(lambda v: max(0, (v - 16) * 255 // 239)))  # drop the faintest shadow haze
        if name == "crowd":  # let the shadow fade out before the edge of the picture
            e = Image.new("L", (W, H), 0); k = W // 14; ImageDraw.Draw(e).rounded_rectangle((k, k, W - k, H - k), W // 5, fill=255); im.putalpha(ImageChops.multiply(im.getchannel("A"), e.filter(ImageFilter.GaussianBlur(k * 0.6))))
        x0, y0, x1, y1 = im.getchannel("A").point(lambda v: 255 if v > 5 else 0).getbbox(); d = webp(im.crop((x0, y0, x1, y1)), q)
        m = f"{src}/{name}/{f}.json"; fr = {"o": len(blob), "l": len(d), "x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0, "at": json.load(open(m)) if os.path.exists(m) and name in ("open", "stack", "tray") else None}
        if name == "pick": fr["name"] = f[:-4]
        frames.append({k: v for k, v in fr.items() if v is not None}); blob += d
    films[name] = {"w": W, "h": H, "loop": loop, "frames": frames}; open(f"{here}/film/{name}.bin", "wb").write(blob); print(name, len(files), "frames", len(blob) // 1024, "KB")
json.dump(films, open(f"{here}/film/films.json", "w"), separators=(",", ":"))
for n, w, q in (("ribs", 1400, 80), ("cloth", 2400, 74)):
    p = f"{src}/{n}/{n}.png"
    if os.path.exists(p):
        im = Image.open(p); im = im.convert("RGB") if n == "cloth" else im.crop(im.getbbox()); im.thumbnail((w, w), Image.LANCZOS); d = webp(im, q); open(f"{here}/img/{n}.webp", "wb").write(d); print(n, im.size, len(d) // 1024, "KB")
p = f"{src}/pick/famous-pork.png"; im = Image.open(p); im = im.crop(im.getbbox()); im.thumbnail((1000, 1000)); open(f"{here}/img/potato.webp", "wb").write(webp(im, 78)); print("poster", im.size)
