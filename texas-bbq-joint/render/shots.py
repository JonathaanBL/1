"""Writes the list of render jobs. python render/shots.py <data folder> <frames folder> <jobs folder>"""
import json, os, sys
data, out, jobs = [os.path.abspath(p) for p in sys.argv[1:4]]; n = 0
smooth = lambda t: t * t * (3 - 2 * t)
def job(seq, dish, size, frames, camera, chunk=9, **extra):
    global n
    os.makedirs(f"{out}/{seq}", exist_ok=True)
    fr = [{"out": f"{out}/{seq}/{name}.png", **f} for name, f in frames]
    for i in range(0, len(fr), chunk):
        os.makedirs(jobs, exist_ok=True)
        json.dump({"data": f"{data}/{dish}.json", "size": size, "samples": 9, "threads": 1, "meta": 1 and f"{out}/none", "camera": camera, "frames": fr[i:i + chunk], **extra}, open(f"{jobs}/{n:03}.json", "w")); n += 1

P = {"width": 5.5, "aim": 2.0, "pitch": 12, "dist": 14}; PS = [1100, 1560]
for s in ("famous", "golden", "monster"):
    for m in ("pork", "brisket", "chicken"):
        job("pick", f"{s}-{m}", PS, [(f"{s}-{m}", {"turn": -20})], P, crop=[0, 0.02, 1, 0.72], samples=20)
job("ribs", "ribs", [1500, 1000], [("ribs", {"turn": -24, "width": 4.2, "aim": 0.1, "pitch": 40})], {}, samples=24)
job("cloth", "plain", [2600, 1430], [("cloth", {"pitch": 28, "dist": 26, "width": 24, "aim": 0})], {}, cloth=0.36, samples=24)
job("crowd", "famous-pork", [620, 550], [(f"{i:02}", {"turn": i * 45 - 20, "width": 5.6, "aim": 0.25, "pitch": 28, "dist": 26}) for i in range(8)], {}, floor=-0.93, samples=20, chunk=8)
N = 36; job("open", "famous-pork", PS, [(f"{i:02}", {"open": smooth(i / (N - 1)), "turn": -20 + 50 * i / (N - 1)}) for i in range(N)], P, chunk=6)
job("stack", "stack", [1000, 1500], [(f"{i:02}", {"open": 1 - smooth(i / (N - 1)), "turn": 42 - 37 * i / (N - 1)}) for i in range(N)], {"width": 4.0, "aim": 0.2, "pitch": 9, "dist": 12}, chunk=6)
T = 28; job("tray", "tray", [1500, 1160], [(f"{i:02}", {"pitch": 84 - 42 * smooth(i / (T - 1)), "turn": -12 + 20 * i / (T - 1)}) for i in range(T)], {"width": 7.0, "aim": 0.0, "dist": 16}, floor=-0.12, chunk=7)
job("turn", "famous-pork", PS, [(f"{i:02}", {"turn": -20 + i * 10}) for i in range(36)], P, crop=[0, 0.02, 1, 0.56], chunk=6)
print(n, "jobs")
