# Turns the food photos into the pieces the page moves: a clean cut-out and a small depth map for each one.
#   python3 tools/cutouts.py <folder with the original photos> [preview.png]
# Needs: opencv-python-headless, numpy, pillow. The sandwich layers (stack-*.webp) come from tools/sandwich.py.
import cv2, json, sys, os, glob
import numpy as np
from PIL import Image
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/photos/food/')
E = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*r+1, 2*r+1))
read = lambda n: cv2.imread(f'{SRC}/{n}.png', cv2.IMREAD_UNCHANGED)
pics = {}

def clean(im, r=2):
    """Pull the edge in a little and paint it with the colour just inside, so no grey rim is left."""
    a = im[..., 3].astype(np.float32); a = np.clip((cv2.erode(cv2.GaussianBlur(a, (0, 0), .8), E(1)) - 40) * 255 / 190, 0, 255)
    core = cv2.erode((a > 235).astype(np.uint8), E(r)).astype(np.float32); f = im[..., :3].astype(np.float32); acc, w = f * core[..., None], core
    near = np.zeros_like(f); got = np.zeros_like(core)
    for s in (2, 5, 12, 30):
        b = cv2.GaussianBlur(w, (0, 0), s); c = cv2.GaussianBlur(acc, (0, 0), s) / np.maximum(b, 1e-4)[..., None]; use = (got == 0) & (b > .02); near[use] = c[use]; got[use] = 1
    edge = cv2.GaussianBlur(1 - core, (0, 0), 1.2)[..., None]; f = np.where(core[..., None] > 0, f, near * edge + f * (1 - edge))
    return np.dstack([f, a]).clip(0, 255).astype(np.uint8)

def depth(a, img, flat=0., bulge=1.):
    """How far each point sticks out: round like a cushion, with the light and dark of the photo for the small bumps."""
    h, w = a.shape; k = 192 / max(h, w); sz = (max(24, round(w*k)), max(24, round(h*k))); m = (cv2.resize(a, sz, interpolation=cv2.INTER_AREA) > 90).astype(np.uint8); m = cv2.morphologyEx(cv2.copyMakeBorder(m, 9, 9, 9, 9, cv2.BORDER_CONSTANT), cv2.MORPH_CLOSE, E(6))
    t = cv2.distanceTransform(m, cv2.DIST_L2, 5)[9:-9, 9:-9]; t = np.clip(t / max(1, np.percentile(t[t > 0], 97)), 0, 1); d = np.sqrt(1 - (1 - t)**2) * bulge
    g = cv2.resize(cv2.cvtColor(img[..., :3], cv2.COLOR_BGR2GRAY), sz, interpolation=cv2.INTER_AREA).astype(np.float32) / 255; g = cv2.GaussianBlur(g, (0, 0), 1.4) - cv2.GaussianBlur(g, (0, 0), 9)
    d = d * (1 - flat) + flat * (np.arange(sz[1]) / sz[1])[:, None] + g * .3 * bulge; on = m[9:-9, 9:-9].astype(np.float32); d = d * on
    b = cv2.GaussianBlur(on, (0, 0), 6); far = cv2.GaussianBlur(d, (0, 0), 6) / np.maximum(b, 1e-3); d = np.where(on > 0, d, far); return (cv2.GaussianBlur(d.astype(np.float32), (0, 0), 1.6) * 215 + 20).clip(0, 255).astype(np.uint8)

def save(name, im, long, thick, q=84, flat=0., bulge=1., origin=None, tidy=True):
    if tidy: im = clean(im)
    ys, xs = np.where(im[..., 3] > 10); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; c = im[y0:y1, x0:x1]
    k = min(1, long / max(c.shape[:2])); r = cv2.resize(c.astype(np.float32) * np.dstack([c[..., 3:] / 255.] * 3 + [np.ones(c.shape[:2])]), None, fx=k, fy=k, interpolation=cv2.INTER_AREA); al = np.maximum(r[..., 3:] / 255., 1e-3); r[..., :3] /= al; r = r.clip(0, 255).astype(np.uint8)
    Image.fromarray(cv2.cvtColor(r, cv2.COLOR_BGRA2RGBA)).save(f'{OUT}{name}.webp', quality=q, method=6); Image.fromarray(depth(c[..., 3], c, flat, bulge)).save(f'{OUT}{name}-depth.webp', quality=80)
    pics[name] = dict(w=int(x1-x0), h=int(y1-y0), thick=thick, **({} if origin is None else dict(x=int(x0-origin[0]), y=int(y0-origin[1])))); return c

def split(im, seeds):
    """Give every pixel to the nearest seed, following the edges in the photo."""
    a = im[..., 3] > 40; m = np.zeros(a.shape, np.int32); m[~cv2.dilate(a.astype(np.uint8), E(2)).astype(bool)] = 99
    for i, s in enumerate(seeds): m[s & a] = i + 1
    cv2.watershed(cv2.GaussianBlur(im[..., :3], (0, 0), 1.5), m); out = []
    for i in range(len(seeds)):
        k = cv2.dilate((m == i + 1).astype(np.uint8), E(2)); o = im.copy(); o[..., 3] = (o[..., 3] * cv2.GaussianBlur(k.astype(np.float32), (0, 0), .9)).astype(np.uint8); out.append(o)
    return out

def potato(n):
    save({'whole': 'famous'}.get(n, n), read(n + '-c'), 1500, .34); return pics

def opened():
    # ---- the potato, layer by layer
    im = read('apart-c'); H, W = im.shape[:2]; Y, X = np.mgrid[:H, :W] / 2; hsv = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV); s = hsv[..., 1].astype(int); v = hsv[..., 2].astype(int)
    box = lambda x0, y0, x1, y1: (X > x0) & (X < x1) & (Y > y0) & (Y < y1)
    er = lambda m, r: cv2.erode(m.astype(np.uint8), E(r)).astype(bool)
    seeds = [box(370, 0, 900, 190), er(box(390, 222, 880, 330) & (s > 75), 2), er(box(440, 290, 810, 356) & (s < 42) & (v > 170), 3), box(320, 378, 940, 472) | (box(330, 338, 440, 380)) | (box(800, 345, 940, 380)),
             box(500, 500, 600, 534) | box(650, 500, 750, 534) | box(534, 534, 546, 560) | box(719, 534, 732, 550), er(box(370, 545, 890, 716), 4) & ~box(522, 480, 560, 575) & ~box(705, 480, 745, 566)]
    names = ['meat', 'bacon', 'cream', 'cheese', 'butter', 'potato']; parts = dict(zip(names, split(im, seeds)))
    drip = box(505, 545, 580, 580) | box(690, 545, 760, 575); parts['potato'][..., 3] = np.where(drip & (cv2.dilate(parts['potato'][..., 3], E(20)) > 0), im[..., 3], parts['potato'][..., 3])
    for n in names: save('open-' + n, parts[n], 1100, dict(meat=.4, bacon=.25, cream=.35, cheese=.3, butter=.2, potato=.4)[n], origin=(0, 0))
    return pics

def tray():
    # ---- the tray: the whole photo, and each dish on its own to lift out of it
    im = read('tray-c'); full = cv2.imread(f'{SRC}/tray2.png'); H, W = im.shape[:2]; Y, X = np.mgrid[:H, :W] / 2
    box = lambda x0, y0, x1, y1: (X > x0) & (X < x1) & (Y > y0) & (Y < y1); cup = lambda x, y, a, b: ((X - x) / a)**2 + ((Y - y) / b)**2 < 1
    dishes = split(im, [box(230, 110, 640, 322), box(665, 105, 1010, 345) & ~cup(825, 410, 122, 100), box(170, 375, 480, 600), cup(596, 418, 106, 80) | box(535, 420, 660, 540), cup(825, 408, 106, 80) | box(760, 410, 895, 530), box(955, 335, 1130, 520)])
    A = np.array([[172, 104], [1000, 54], [1030, 58], [1050, 78], [1187, 515], [1187, 540], [1162, 560], [160, 629], [120, 622], [104, 595], [153, 122]]) * 2
    m = cv2.fillPoly(np.zeros((H, W), np.uint8), [A.astype(np.int32)], 1); g = np.where(cv2.erode(m, E(16)) > 0, 1, np.where(cv2.dilate(m, E(14)) > 0, np.where(m > 0, 3, 2), 0)).astype(np.uint8)
    z = lambda i, n: cv2.resize(i, None, fx=n, fy=n, interpolation=cv2.INTER_NEAREST); g = z(g, .5); cv2.grabCut(cv2.resize(full, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
    t = cv2.morphologyEx(cv2.morphologyEx(((g == 1) | (g == 3)).astype(np.uint8), cv2.MORPH_CLOSE, E(6)), cv2.MORPH_OPEN, E(7)); hull = cv2.convexHull(cv2.findContours(t, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0][0]); t = cv2.fillPoly(np.zeros((H, W), np.uint8), [hull * 2], 1)
    lum = cv2.GaussianBlur(cv2.cvtColor(full, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 3); ref = np.percentile(lum[t == 0], 80); sh = np.clip(1 - lum / ref - .03, 0, .55) * 1.05; soft = cv2.GaussianBlur(t.astype(np.float32), (0, 0), 1.1); fade = np.clip(np.minimum.reduce([X / 60, (1280 - X) / 60, Y / 40, (720 - Y) / 50]), 0, 1)
    al = np.maximum(soft, sh * fade * (1 - soft)); base = np.where(soft[..., None] > .02, full.astype(np.float32), np.array([22, 26, 30.])); save('tray', np.dstack([base, al * 255]).clip(0, 255).astype(np.uint8), 2000, .0, origin=(0, 0), tidy=False)
    for n, d in zip(['ribs', 'brisket', 'pork', 'mac', 'beans', 'corn'], dishes): save('tray-' + n, d, 900, .3, origin=(0, 0))
    return pics

def rest():
    # ---- the rack for the menu, and depth for the sandwich
    r = clean(read('ribs')); ys, xs = np.where(r[..., 3] > 10); r = r[ys.min():ys.max(), xs.min():xs.max()]; r = cv2.resize(r, None, fx=1500 / r.shape[1], fy=1500 / r.shape[1], interpolation=cv2.INTER_AREA); Image.fromarray(cv2.cvtColor(r, cv2.COLOR_BGRA2RGBA)).save(OUT + '../../img/ribs.webp', quality=84, method=6); print('ribs', r.shape)
    S = json.load(open(OUT + 'stack.json'))
    for l in S['layers']:
        c = cv2.cvtColor(np.array(Image.open(f"{OUT}stack-{l['n']}.webp").convert('RGBA')), cv2.COLOR_RGBA2BGRA); Image.fromarray(depth(c[..., 3], c)).save(f"{OUT}stack-{l['n']}-depth.webp", quality=80); pics['stack-' + l['n']] = dict(w=l['w'], h=l['h'], x=l['x'], y=l['y'], thick=.28)
    # ---- a soft round shadow
    y, x = np.mgrid[-1:1:64j, -1:1:128j]; k = np.clip(1 - np.sqrt(x*x + y*y), 0, 1)**1.5; Image.fromarray(np.dstack([np.full_like(k, 34), np.full_like(k, 6), np.full_like(k, 2), k * 190]).astype(np.uint8)).save(OUT + 'shadow.webp', quality=80); Image.fromarray(np.full((8, 8), 128, np.uint8)).save(OUT + 'shadow-depth.webp'); pics['shadow'] = dict(w=128, h=64, thick=0)
    return pics

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor() as run:
        for f in [run.submit(potato, n) for n in ('whole', 'golden', 'monster')] + [run.submit(f) for f in (opened, tray, rest)]: pics.update(f.result())
    json.dump(dict(sorted(pics.items())), open(OUT + 'food.json', 'w'), indent=1)
    if len(sys.argv) > 2:
        o = Image.new('RGB', (1500, 1140), '#6b8f9c')
        for i, n in enumerate(['famous', 'golden', 'monster'] + ['open-' + n for n in ['meat', 'bacon', 'cream', 'cheese', 'butter', 'potato']] + ['tray'] + ['tray-' + n for n in ['ribs', 'brisket', 'pork', 'mac', 'beans', 'corn']]):
            p = Image.open(f'{OUT}{n}.webp').convert('RGBA'); p.thumbnail((360, 270)); o.paste(p, (i % 4 * 375, i // 4 * 285), p)
        o.save(sys.argv[2])
