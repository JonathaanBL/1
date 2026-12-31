"""Renders the dishes with Blender's Cycles.

python render/kitchen.py jobs.json
jobs.json: {"data": "famous-pork.json", "size": [w, h], "samples": 48, "frames": [{"out": "a.png", "open": 0, "turn": -20, ...}]}
"""
import base64, json, math, os, sys, time
import warnings; warnings.filterwarnings("ignore")
import bpy, numpy as np
from mathutils import Matrix, Quaternion, Vector

job = json.load(open(sys.argv[1]))
data = json.load(open(job["data"]))
stack = "top" in data["layers"]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
cy = sc.cycles
cy.device = "CPU"; cy.samples = job.get("samples", 48); cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.03
cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"
cy.max_bounces = 7; cy.diffuse_bounces = 3; cy.glossy_bounces = 3; cy.transmission_bounces = 3; cy.caustics_reflective = cy.caustics_refractive = False
sc.render.film_transparent = True
sc.render.threads_mode = "FIXED"; sc.render.threads = job.get("threads", 4)
sc.render.use_persistent_data = True
sc.render.resolution_x, sc.render.resolution_y = job["size"]
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"; sc.render.image_settings.compression = 30
sc.view_settings.view_transform = "AgX"
for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
    try: sc.view_settings.look = look; break
    except TypeError: pass
sc.view_settings.exposure = job.get("exposure", 0.28)

# ---------- materials ----------
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]

class Mat:
    """A Principled material plus a few helpers for wiring noise into it."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True
        self.t = self.m.node_tree; self.b = next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")
        self.coord = self.t.nodes.new("ShaderNodeTexCoord")
    def set(self, **k):
        for a, v in k.items(): self.b.inputs[a.replace("_", " ")].default_value = v
        return self
    def node(self, kind, **k):
        n = self.t.nodes.new(kind)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def link(self, a, b): self.t.links.new(a, b); return self
    def noise(self, scale, stretch=(1, 1, 1), detail=6, rough=0.6):
        mp = self.node("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch
        self.link(self.coord.outputs["Object"], mp.inputs["Vector"])
        n = self.node("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough
        self.link(mp.outputs["Vector"], n.inputs["Vector"]); return n.outputs[0]
    def ramp(self, src, stops):
        r = self.node("ShaderNodeValToRGB"); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(0.5)
        for x, (p, c) in zip(e, stops): x.position = p; x.color = srgb(c)
        self.link(src, r.inputs["Fac"]); return r.outputs["Color"]
    def mix(self, a, b, f, kind="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=kind)
        for s, v in ((n.inputs[0], f), (n.inputs[6], a), (n.inputs[7], b)):
            if hasattr(v, "is_output"): self.link(v, s)
            elif isinstance(v, str): s.default_value = srgb(v)
            else: s.default_value = v
        return n.outputs[2]
    def colour(self, src): self.link(src, self.b.inputs["Base Color"]); return self
    def bump(self, *srcs):
        prev = None
        for src, strength, dist in srcs:
            n = self.node("ShaderNodeBump"); n.inputs["Strength"].default_value = strength; n.inputs["Distance"].default_value = dist
            self.link(src, n.inputs["Height"])
            if prev: self.link(prev, n.inputs["Normal"])
            prev = n.outputs["Normal"]
        self.link(prev, self.b.inputs["Normal"]); return self
    def sss(self, w, radius, scale): return self.set(Subsurface_Weight=w, Subsurface_Radius=radius, Subsurface_Scale=scale)
    def vcol(self): n = self.node("ShaderNodeVertexColor", layer_name="Col"); return n.outputs["Color"]
    def ocol(self): return self.node("ShaderNodeObjectInfo").outputs["Color"]

def make(name):
    m = Mat(name)
    if name == "skin":
        c = m.mix(m.vcol(), m.ramp(m.noise(6, (1, 1.6, 1.3), 13, 0.74), [(0.36, "#34180b"), (0.5, "#8a552c"), (0.62, "#c08a55")]), 0.7)
        c = m.mix(c, "#2a130a", m.ramp(m.noise(26, (1, 2.2, 1)), [(0.6, "#000000"), (0.74, "#8a8a8a")]))
        m.colour(c).bump((m.noise(3.2, detail=12, rough=0.72), 0.7, 0.12), (m.noise(13, (1, 2.6, 1.6), 12, 0.72), 0.9, 0.045), (m.noise(60, (1, 2.4, 1), 6), 0.6, 0.01)).set(Roughness=0.46, Coat_Weight=0.4, Coat_Roughness=0.26)
    elif name == "flesh":
        m.colour(m.mix("#f7e3ab", "#fff6da", m.noise(6))).bump((m.noise(9, detail=12, rough=0.75), 1.0, 0.07), (m.noise(44, detail=8), 0.6, 0.012)).sss(0.35, (1, 0.8, 0.45), 0.09).set(Roughness=0.7)
    elif name == "melt":
        m.colour(m.mix("#f39a06", "#ffb81f", m.noise(2.6))).bump((m.noise(3.4, detail=3), 0.35, 0.05), (m.noise(30), 0.12, 0.006)).sss(0.45, (1, 0.5, 0.08), 0.1).set(Roughness=0.3, Coat_Weight=0.45, Coat_Roughness=0.14)
    elif name in ("shred", "mac"):
        m.colour(m.ocol()).bump((m.noise(34), 0.18, 0.006)).sss(0.4, (1, 0.55, 0.12), 0.05).set(Roughness=0.34 if name == "shred" else 0.24, Coat_Weight=0.25 if name == "shred" else 0.55, Coat_Roughness=0.15)
    elif name == "cream":
        m.set(Base_Color=srgb("#fffaf0")).bump((m.noise(5, detail=2), 0.12, 0.03)).sss(0.5, (1, 0.85, 0.7), 0.1).set(Roughness=0.26, Coat_Weight=0.35, Coat_Roughness=0.12)
    elif name == "butter":
        m.set(Base_Color=srgb("#ffd545")).bump((m.noise(5, detail=2), 0.15, 0.03)).sss(0.5, (1, 0.7, 0.2), 0.1).set(Roughness=0.2, Coat_Weight=0.8, Coat_Roughness=0.06)
    elif name == "bacon":
        fat = m.ramp(m.noise(9, (1, 1, 3.6), 3), [(0.5, "#000000"), (0.58, "#ffffff")])
        m.colour(m.mix(m.ocol(), "#d38a5c", fat)).bump((m.noise(28), 0.5, 0.015)).sss(0.15, (1, 0.3, 0.15), 0.04).set(Roughness=0.3, Coat_Weight=0.6, Coat_Roughness=0.14)
    elif name in ("meat", "chunk"):
        n = m.noise(22, (0.25, 2.4, 2.4), 6)
        c = m.mix(m.ocol(), m.mix(m.ocol(), "#3b1308", 0.62), m.ramp(n, [(0.44, "#000000"), (0.68, "#d0d0d0")]))
        m.colour(c).bump((n, 0.55, 0.014)).sss(0.16, (1, 0.35, 0.18), 0.05).set(Roughness=0.36 if name == "meat" else 0.46, Coat_Weight=0.5 if name == "meat" else 0.3, Coat_Roughness=0.2)
    elif name in ("core", "coreLight"):
        n = m.noise(8, (0.5, 3, 1.4), 8)
        m.colour(m.ramp(n, [(0.3, "#2d0f07"), (0.6, "#6d3019")] if name == "core" else [(0.3, "#7b4a22"), (0.6, "#c28c54")])).bump((n, 1, 0.06)).set(Roughness=0.4, Coat_Weight=0.4)
    elif name == "leaf":
        m.colour(m.ocol()).sss(0.3, (0.3, 1, 0.2), 0.02).set(Roughness=0.42)
    elif name == "bark":
        m.colour(m.ramp(m.noise(16, detail=9), [(0.3, "#170704"), (0.52, "#4a1c0e"), (0.7, "#8a4424")])).bump((m.noise(11, detail=13, rough=0.78), 1, 0.07)).set(Roughness=0.5, Coat_Weight=0.45, Coat_Roughness=0.28)
    elif name == "slice":
        # Cut brisket: bark edge, smoke ring, grain across the slice, a seam of fat.
        uv = m.node("ShaderNodeSeparateXYZ"); m.link(m.coord.outputs["UV"], uv.inputs[0])
        w = m.node("ShaderNodeMath", operation="MULTIPLY_ADD"); m.link(m.noise(2.6, detail=7, rough=0.6), w.inputs[0]); w.inputs[1].default_value = 0.3; w.inputs[2].default_value = -0.15
        y = m.node("ShaderNodeMath", operation="ADD"); m.link(uv.outputs[1], y.inputs[0]); m.link(w.outputs[0], y.inputs[1])
        base = m.ramp(y.outputs[0], [(0.04, "#1b0905"), (0.09, "#b98a5e"), (0.15, "#d8b98f"), (0.2, "#8a5238"), (0.42, "#7a4530"), (0.72, "#80462f"), (0.84, "#994034"), (0.93, "#8d2f27"), (0.965, "#1b0905")])
        g = m.noise(15, (0.55, 3.4, 3), 9, 0.68); seam = m.noise(3.4, (0.8, 2.6, 1), 5)
        c = m.mix(base, m.mix(base, "#2e0f08", 0.75), m.ramp(g, [(0.3, "#e0e0e0"), (0.52, "#000000")]))
        c = m.mix(c, m.mix(base, "#d9b08a", 0.6), m.ramp(g, [(0.58, "#000000"), (0.74, "#a8a8a8")]))
        c = m.mix(c, "#caa27a", m.ramp(seam, [(0.66, "#000000"), (0.71, "#9a9a9a"), (0.76, "#000000")]))
        m.colour(c).bump((g, 0.9, 0.03), (m.noise(50, detail=6), 0.4, 0.006)).sss(0.14, (1, 0.35, 0.2), 0.04).set(Roughness=0.4, Coat_Weight=0.5, Coat_Roughness=0.2)
    elif name == "bun":
        n = m.noise(4, detail=6)
        m.colour(m.mix(m.vcol(), "#8a430f", m.ramp(n, [(0.5, "#000000"), (0.8, "#5a5a5a")]))).bump((m.noise(5, detail=7), 0.25, 0.04), (m.noise(70), 0.18, 0.004)).sss(0.15, (1, 0.6, 0.3), 0.06).set(Roughness=0.42, Coat_Weight=0.28, Coat_Roughness=0.25)
    elif name == "rib":
        n = m.noise(3.4, (1, 1, 0.7), 13, 0.74); rub = m.noise(30, detail=9, rough=0.7)
        c = m.ramp(n, [(0.32, "#120403"), (0.46, "#3d1108"), (0.6, "#6d230e"), (0.74, "#96401a")])
        c = m.mix(c, "#180604", m.ramp(rub, [(0.52, "#000000"), (0.66, "#d8d8d8")]))
        m.colour(c).bump((m.noise(7, (1, 1, 0.5), 12, 0.72), 0.9, 0.05), (rub, 0.9, 0.018)).sss(0.06, (1, 0.3, 0.15), 0.04).set(Roughness=0.42, Coat_Weight=0.6, Coat_Roughness=0.2)
    elif name == "bone":
        m.colour(m.ramp(m.noise(9), [(0.35, "#a5764b"), (0.6, "#ecdcc0")])).bump((m.noise(30), 0.4, 0.01)).set(Roughness=0.5)
    elif name == "cup": m.set(Base_Color=srgb("#17120f"), Roughness=0.34)
    elif name == "corn":
        z = m.node("ShaderNodeSeparateXYZ"); m.link(m.coord.outputs["Object"], z.inputs[0])
        paper = m.ramp(z.outputs[1], [(0.27, "#efe3cb"), (0.29, "#efe3cb"), (0.3, "#e6a12d"), (0.52, "#a8591a")])
        m.colour(paper).bump((m.noise(16, detail=12, rough=0.75), 0.8, 0.03)).sss(0.2, (1, 0.6, 0.2), 0.05).set(Roughness=0.7)
    elif name == "steel": m.set(Base_Color=srgb("#8f8c88"), Metallic=1.0).bump((m.noise(3, (1, 1, 14), 8), 0.08, 0.01)).set(Roughness=0.36)
    elif name == "paper":
        grease = m.ramp(m.noise(1.1, detail=5), [(0.5, "#e2cfae"), (0.66, "#b98f5e")])
        m.colour(grease).bump((m.noise(3, detail=12, rough=0.65), 0.45, 0.03)).set(Roughness=0.72)
    elif name == "gravy": m.set(Base_Color=srgb("#4a1606"), Roughness=0.12, Coat_Weight=0.9, Coat_Roughness=0.05)
    elif name == "bean": m.colour(m.ocol()).sss(0.15, (1, 0.35, 0.12), 0.04).set(Roughness=0.16, Coat_Weight=0.9, Coat_Roughness=0.05)
    elif name == "slaw":
        m.colour(m.ocol()).bump((m.noise(30), 0.2, 0.006)).sss(0.35, (0.9, 1, 0.6), 0.05).set(Roughness=0.22, Coat_Weight=0.6, Coat_Roughness=0.1)
    return m.m

mats = {}
mat = lambda n: mats.setdefault(n, None) or mats.__setitem__(n, make(n)) or mats[n]

# ---------- geometry ----------
arr = lambda s, t: np.frombuffer(base64.b64decode(s), dtype=t)
def mesh(k):
    d = data["meshes"][k]; p = arr(d["p"], "<f4").reshape(-1, 3); i = arr(d["i"], "<u4").reshape(-1, 3)
    # three.js splits vertices at seams; weld them so the surface is one skin
    key, first, inv = np.unique(np.round(p, 5), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    f = inv[i]; ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])
    me = bpy.data.meshes.new(k); me.from_pydata(p[first].tolist(), [], f[ok].tolist())
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    if d["c"]:
        a = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); c = arr(d["c"], "<f4").reshape(-1, 3)[first]
        a.data.foreach_set("color", np.c_[c, np.ones(len(c))].astype("f4").ravel())
    if d["uv"]:
        u = me.uv_layers.new(name="UV"); u.data.foreach_set("uv", arr(d["uv"], "<f4").reshape(-1, 2)[i[ok].ravel()].astype("f4").ravel())
    if len(d["groups"]) > 1:
        g = np.zeros(len(i), int)
        for s, n, m in d["groups"]: g[s // 3:(s + n) // 3] = m
        me.polygons.foreach_set("material_index", g[ok])
    me.validate(); me.update()
    return me

root = bpy.data.objects.new("root", None); sc.collection.objects.link(root)
base = Matrix.Rotation(math.pi / 2, 4, "X")  # y-up to z-up
cache, holders, parts, bits = {}, {}, [], []
for n in data["layers"]:
    h = holders[n] = bpy.data.objects.new(n, None); h.parent = root; sc.collection.objects.link(h)
    if data["layers"][n].get("m"): h.matrix_local = Matrix(np.array(data["layers"][n]["m"]).reshape(4, 4).T.tolist())
def add(k, names, layer, tag=""):
    key = (k, tuple(names))
    if key not in cache:
        me = cache[key] = mesh(k)
        for x in names: me.materials.append(mat(x))
    o = bpy.data.objects.new(k + tag, cache[key]); o.parent = holders[layer]; sc.collection.objects.link(o); return o
for d in data["objects"]:
    o = add(d["mesh"], d["mat"], d["layer"]); m = Matrix(np.array(d["m"]).reshape(4, 4).T.tolist()); o.matrix_local = m
    if d["mat"][0] in ("slice", "bark"):
        b = o.modifiers.new("soft", "BEVEL"); b.width = 0.01; b.segments = 2; b.limit_method = "ANGLE"
    if d["mat"][0] == "melt" and len(cache[(d["mesh"], ("melt",))].vertices) > 20000:
        # Melted cheese has no edges: rebuild it as one soft skin.
        b = o.modifiers.new("body", "SOLIDIFY"); b.thickness = 0.055; b.offset = 0
        b = o.modifiers.new("skin", "REMESH"); b.mode = "VOXEL"; b.voxel_size = 0.016; b.use_smooth_shade = True
        b = o.modifiers.new("soft", "SMOOTH"); b.factor = 0.5; b.iterations = 9
    parts.append((o, m, Vector(d["fly"]) if d["fly"] else None))
for s in data["swarms"]:
    for k, (p, q, sca, fly, spin, delay, col) in enumerate(s["items"]):
        o = add(s["mesh"], s["mat"], s["layer"], str(k)); o.color = (*col, 1); o.rotation_mode = "QUATERNION"; o.scale = sca
        bits.append((o, Vector(p), Quaternion((q[3], q[0], q[1], q[2])), Vector(fly), spin))

def pose(open_, turn, tilt=0):
    root.matrix_world = Matrix.Rotation(math.radians(turn), 4, "Z") @ base @ Matrix.Rotation(math.radians(tilt), 4, "Z")
    for n, l in data["layers"].items():
        if not l.get("m"): holders[n].location = (0, l["base"] + l["lift"] * open_, 0)
    for o, m, fly in parts:
        if fly: o.matrix_local = Matrix.Translation(fly * open_) @ m
    k = open_ * (0.55 if stack else 1)
    for o, p, q, fly, spin in bits:
        o.location = p + fly * k
        o.rotation_quaternion = Quaternion(Vector((fly.z + 0.01, 0.3, -fly.x)).normalized(), k * spin * 0.55) @ q

# ---------- a food photographer's light ----------
def area(name, loc, size, power, colour, at=(0, 0, 0.4)):
    l = bpy.data.lights.new(name, "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = size; l.energy = power; l.color = colour
    o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
area("window", (-5.2, -2.6, 6.2), (3.4, 3.4), 880, (1, 0.94, 0.85))
area("back", (3.6, 5.4, 4.6), (3.6, 2.2), 900, (1, 0.87, 0.72))
area("fill", (5.5, -5.5, 1.6), (5, 5), 170, (1, 0.93, 0.88))
area("bounce", (0, -3.5, -5), (7, 5), 90, (1, 0.72, 0.6))
w = sc.world = bpy.data.worlds.new("w"); w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[0].default_value = (1, 0.93, 0.87, 1); bg.inputs[1].default_value = 0.22

if job.get("floor") is not None:
    me = bpy.data.meshes.new("floor"); k = 14; me.from_pydata([(-k, -k, 0), (k, -k, 0), (k, k, 0), (-k, k, 0)], [], [(0, 1, 2, 3)])
    fl = bpy.data.objects.new("floor", me); fl.location.z = job["floor"]; fl.is_shadow_catcher = True; sc.collection.objects.link(fl)
if job.get("cloth"):
    # A gingham tablecloth, creased from being folded.
    k, n = 36, 640; g = np.linspace(-k, k, n); X, Y = np.meshgrid(g, g); from mathutils import noise as mn
    Z = np.array([mn.fractal(Vector((x * 0.16, y * 0.16, 3)), 0.9, 2.1, 3) * 0.14 for x, y in zip(X.ravel(), Y.ravel())])
    for c, a in ((0, X), (0, Y)):
        d = (a.ravel() + 3.25) % 6.5 - 3.25; Z += 0.10 * np.exp(-(d / 0.2) ** 2) + 0.05 * np.exp(-(d / 0.7) ** 2)
    i = np.arange(n * n).reshape(n, n); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new("cloth"); me.from_pydata(np.c_[X.ravel(), Y.ravel(), Z].tolist(), [], f.tolist()); me.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    m = Mat("cloth"); sep = m.node("ShaderNodeSeparateXYZ"); m.link(m.coord.outputs["Object"], sep.inputs[0]); band = []
    for a in (0, 1):
        q = m.node("ShaderNodeMath", operation="PINGPONG"); q.inputs[1].default_value = job["cloth"]; m.link(sep.outputs[a], q.inputs[0])
        t = m.node("ShaderNodeMath", operation="GREATER_THAN"); t.inputs[1].default_value = job["cloth"] / 2; m.link(q.outputs[0], t.inputs[0]); band.append(t.outputs[0])
    add_ = m.node("ShaderNodeMath", operation="ADD"); m.link(band[0], add_.inputs[0]); m.link(band[1], add_.inputs[1])
    half = m.node("ShaderNodeMath", operation="MULTIPLY"); half.inputs[1].default_value = 0.5; m.link(add_.outputs[0], half.inputs[0])
    m.colour(m.ramp(half.outputs[0], [(0.0, "#f4efe4"), (0.5, "#d2584a"), (1.0, "#a5160f")])).bump((m.noise(90, detail=3), 0.25, 0.006)).set(Roughness=0.85, Sheen_Weight=0.25)
    me.materials.append(m.m); o = bpy.data.objects.new("cloth", me); o.location.z = job.get("floor", 0) or 0; sc.collection.objects.link(o)
    for h in holders.values(): h.hide_render = True
    for o in list(sc.objects):
        if o.parent in holders.values(): o.hide_render = True
    for l in bpy.data.lights: l.energy *= 7; l.size *= 3; l.size_y *= 3
    for o in sc.objects:
        if o.type == "LIGHT": o.location *= 2.6

cam = bpy.data.cameras.new("cam"); co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
cam.sensor_fit = "HORIZONTAL"

from bpy_extras.object_utils import world_to_camera_view as project
meta_path, meta = job.get("meta"), {}
if meta_path and os.path.exists(meta_path): meta = json.load(open(meta_path))
if job.get("crop"):
    r_ = sc.render; r_.use_border = True; r_.border_min_x, r_.border_min_y, r_.border_max_x, r_.border_max_y = job["crop"]  # fractions, from the bottom left
print("built", len(bits), flush=True)
for f in job["frames"]:
    if job.get("claim"):  # several workers can share one list
        try: os.close(os.open(f["out"] + ".lock", os.O_CREAT | os.O_EXCL))
        except FileExistsError: continue
    if os.path.exists(f["out"]) and not job.get("force"): continue
    t = time.time(); f = {**job.get("camera", {}), **f}
    pose(f.get("open", 0), f.get("turn", -20), f.get("tilt", 0))
    d, e, z = f.get("dist", 12), math.radians(f.get("pitch", 15)), f.get("aim", 0.4)
    co.location = (0, -d * math.cos(e), z + d * math.sin(e)); co.rotation_euler = (math.pi / 2 - e, 0, 0)
    cam.angle = 2 * math.atan(f.get("width", 4.6) / 2 / d)  # frame is this many units wide at the dish
    if f.get("fstop"): cam.dof.use_dof = True; cam.dof.focus_distance = d - f.get("focus", 0.8); cam.dof.aperture_fstop = f["fstop"]
    if meta_path:
        bpy.context.view_layer.update(); spots = {}
        for n, l in data["layers"].items():
            q = project(sc, co, holders[n].matrix_world @ Vector(l.get("at", (0, 0.3, 0)))); spots[n] = [round(q.x, 4), round(1 - q.y, 4)]
        json.dump(spots, open(f["out"] + ".json", "w"))
        if job.get("only_meta"): continue
    tmp = f["out"] + ".part.png"; sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True); os.replace(tmp, f["out"])
    print(os.path.basename(f["out"]), round(time.time() - t, 1), "s", flush=True)
