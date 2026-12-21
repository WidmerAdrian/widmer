# The insulation surfaces in Blender (wool fibres, Aluzink with lap joints, elastomer grain, bandage turns,
# galvanised sheet), baked into textures for the live 3D explanation on the sector pages (src/scripts/scene.js).
#
# Each layer is baked on a tube of its real size: u runs once round the profile, v along the length, so the map
# wraps without a seam. Out: public/assets/tex/<sector>-<layer>-{c,n}.webp (colour, tangent normal).
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/bake-textures.py -- [sector ...]
import bpy, math, os, sys, subprocess

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = ARGS
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
TMP = os.path.join(ROOT, "renders", "tex"); OUT = os.path.join(ROOT, "public", "assets", "tex")
os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
HDRI = "/Applications/Blender.app/Contents/Resources/5.3/datafiles/studiolights/world/studio.exr"
PREVIEW = False
# keep in step with LEN in src/scripts/scene.js
LEN = {"pipe": 6.4, "insul": 5.0, "mantle": 3.8}
PX = 256  # texels per unit

def lin(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c) + (1,)

# ── surfaces ──
def material(name, kind, color):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links.new
    b = N["Principled BSDF"]
    coord = N.new("ShaderNodeTexCoord").outputs["Object"]
    def noise(scale, detail=6, dist=0., stretch=(1, 1, 1)):
        mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch; L(coord, mp.inputs["Vector"])
        n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail
        n.inputs["Distortion"].default_value = dist; L(mp.outputs["Vector"], n.inputs["Vector"]); return n.outputs["Fac"]
    def ramp(fac, a, c):
        r = N.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].color = lin(a); r.color_ramp.elements[1].color = lin(c)
        L(fac, r.inputs["Fac"]); return r.outputs["Color"]
    def bump(h, strength, dist=.02):
        bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = strength; bp.inputs["Distance"].default_value = dist
        L(h, bp.inputs["Height"]); L(bp.outputs["Normal"], b.inputs["Normal"])
    def bands(scale, sharp=.04):  # thin lines across the pipe axis (lap joints, bandage turns)
        w = N.new("ShaderNodeTexWave"); w.bands_direction = "X"; w.inputs["Scale"].default_value = scale
        L(coord, w.inputs["Vector"])
        r = N.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = 0; r.color_ramp.elements[1].position = sharp
        r.color_ramp.elements[0].color = (0, 0, 0, 1); r.color_ramp.elements[1].color = (1, 1, 1, 1)
        L(w.outputs["Fac"], r.inputs["Fac"]); return r.outputs["Color"]
    set_ = lambda k, v: setattr(b.inputs[k], "default_value", v)
    if kind == "medium":  # the medium glows in the sector colour, with a slow liquid swirl
        set_("Base Color", lin(color)); set_("Emission Color", lin(color)); set_("Roughness", .25); set_("Coat Weight", 1.)
        mul = N.new("ShaderNodeMath"); mul.operation = "MULTIPLY_ADD"; mul.inputs[1].default_value = .6; mul.inputs[2].default_value = .75
        L(noise(3, 3, 2.), mul.inputs[0]); L(mul.outputs[0], b.inputs["Emission Strength"])
    elif kind == "air":
        set_("Base Color", lin(color)); set_("Emission Color", lin(color)); set_("Emission Strength", .8)
        set_("Roughness", 1.); set_("Specular IOR Level", 0.)
    elif kind == "wool":  # mineral wool: warm ochre, fibrous, very matt
        L(ramp(noise(40, 8, 3.), "#b99a5f", "#d8c08c"), b.inputs["Base Color"]); set_("Roughness", .95)
        bump(noise(260, 10, 4.), .55)
    elif kind == "aluman":  # Aluman glatt: smooth satin aluminium sheet, faint rolling lines, a lapped round seam with bead about every metre
        L(ramp(noise(90, 3, 0., (60, 1, 1)), "#c6cacf", "#d1d5d8"), b.inputs["Base Color"]); set_("Metallic", 1.)  # rolling lines run round the jacket
        rough = N.new("ShaderNodeMapRange"); rough.inputs["To Min"].default_value = .26; rough.inputs["To Max"].default_value = .34
        L(noise(140, 2, 0., (60, 1, 1)), rough.inputs["Value"]); L(rough.outputs["Result"], b.inputs["Roughness"])
        bead = N.new("ShaderNodeMath"); bead.operation = "ADD"
        L(bands(.16, .012), bead.inputs[0]); L(bands(.16, .05), bead.inputs[1]); bump(bead.outputs[0], .3, .012)
    elif kind == "elastomer":  # synthetic rubber: near black, fine grain, soft sheen
        L(ramp(noise(30, 3), "#16191c", "#24282c"), b.inputs["Base Color"]); set_("Roughness", .62)
        vo = N.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 520; L(coord, vo.inputs["Vector"])
        bump(vo.outputs["Distance"], .18, .004)
    elif kind == "pvc":  # PVC-Hart-Folie: light grey, smooth, a soft plastic sheen
        L(ramp(noise(8, 2), "#d3d6d6", "#dfe1e0"), b.inputs["Base Color"]); set_("Roughness", .38); set_("Coat Weight", .25)
        bump(noise(30, 2), .04)  # sheets run about a metre: no seam within the 120 mm shown
    elif kind == "pp":  # plastic waste water pipe, mid grey, even
        L(ramp(noise(16, 2), "#8d9397", "#9aa0a4"), b.inputs["Base Color"]); set_("Roughness", .45)
    elif kind == "heavy":  # heavy foil for sound, dark and smooth
        L(ramp(noise(20, 2), "#22262a", "#2e3338"), b.inputs["Base Color"]); set_("Roughness", .38); set_("Coat Weight", .3)
        bump(noise(60, 3), .06)
    elif kind == "steel":
        L(ramp(noise(25, 3), "#5d646a", "#7b8388"), b.inputs["Base Color"]); set_("Metallic", .95); set_("Roughness", .36)
    elif kind == "copper":
        L(ramp(noise(18, 3), "#a9582e", "#cf8456"), b.inputs["Base Color"]); set_("Metallic", 1.); set_("Roughness", .27)
    elif kind == "galv":  # galvanised duct sheet with spangle
        vo = N.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 9; L(coord, vo.inputs["Vector"])
        L(ramp(vo.outputs["Distance"], "#97a0a6", "#bcc3c8"), b.inputs["Base Color"]); set_("Metallic", 1.); set_("Roughness", .33)
    return m

# Layers from the inside out: (key, outer radius or half size, surface, colour). Insulation and jacket are shells.
# Real proportions, scaled so the jacket ends at 1.05 (jacket a touch thicker than in life so it reads):
#   Wärme: steel DN 100 (114,3 × 3,6), Steinwollschale 100 mm, Aluman glatt
#   Kälte: copper 28 × 1,2, synthetic rubber 19 mm, PVC-Hart-Folie
#   Schall: plastic waste water pipe 110 × 4,3, synthetic rubber 9 mm, heavy foil 2 mm
SECTORS = {
    "waerme": dict(shape="round", layers=[("medium", .351, "medium", "#ff4a3a"), ("pipe", .375, "steel", ""), ("insul", 1.03, "wool", ""), ("mantle", 1.05, "aluman", "")]),
    "kaelte": dict(shape="round", layers=[("medium", .40, "medium", "#2f8cff"), ("pipe", .437, "copper", ""), ("insul", 1.03, "elastomer", ""), ("mantle", 1.05, "pvc", "")]),
    "schall": dict(shape="round", layers=[("medium", .807, "medium", "#14c4c6"), ("pipe", .875, "pp", ""), ("insul", 1.018, "elastomer", ""), ("mantle", 1.05, "heavy", "")]),
    "lueftung": dict(shape="box", layers=[("medium", (1.04, .61), "air", "#7d72ff"), ("pipe", (1.10, .67), "galv", ""), ("insul", (1.45, 1.02), "wool", ""), ("mantle", (1.48, 1.05), "aluman", "")]),
}

def setup(w, h, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.device = "GPU"; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
    s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"
    world = bpy.data.worlds.new("w"); s.world = world; world.use_nodes = True
    env = world.node_tree.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(HDRI)
    bg = world.node_tree.nodes["Background"]; bg.inputs["Strength"].default_value = .75
    world.node_tree.links.new(env.outputs["Color"], bg.inputs["Color"])
    return s


def profile(size, n=256):
    """Closed outline in the YZ plane: a circle, or a rectangle sampled by angle (same as scene.js)."""
    pts = []
    for i in range(n):
        a = i / n * math.pi * 2; c, s_ = math.cos(a), math.sin(a)
        if isinstance(size, float): pts.append((c * size, s_ * size))
        else:
            w, h = size; k = min(w / abs(c) if abs(c) > 1e-9 else 1e9, h / abs(s_) if abs(s_) > 1e-9 else 1e9)
            pts.append((c * k, s_ * k))
    return pts

def tube(size, length):
    pts = profile(size); n = len(pts)
    per = [0.]
    for i in range(n): per.append(per[-1] + math.dist(pts[i], pts[(i + 1) % n]))
    verts, faces, uvs = [], [], []
    rings = 2
    for j in range(rings):
        x = j / (rings - 1) * length
        for i in range(n + 1): y, z = pts[i % n]; verts.append((x, y, z))
    for j in range(rings - 1):
        for i in range(n):
            a = j * (n + 1) + i; b = a + n + 1
            faces.append((a, a + 1, b + 1, b))
    me = bpy.data.meshes.new("tube"); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index; j, i = divmod(vi, n + 1)
            uv.data[li].uv = (per[i] / per[-1], j / (rings - 1))
    for poly in me.polygons: poly.use_smooth = True
    o = bpy.data.objects.new("tube", me); bpy.context.collection.objects.link(o)
    return o, per[-1]

def bake_layer(name, key, size, kind):
    length = LEN[key]
    o, perim = tube(size, length)
    W = min(2048, max(256, round(perim * PX / 64) * 64)); H = min(2048, max(256, round(length * PX / 64) * 64))
    m = material(key, kind, ""); o.data.materials.append(m)
    nt = m.node_tree; N = nt.nodes; L = nt.links.new
    b = N["Principled BSDF"]; out = N["Material Output"]
    tex = N.new("ShaderNodeTexImage"); nt.nodes.active = tex
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for suffix, typ in (("c", "EMIT"), ("n", "NORMAL")):
        img = bpy.data.images.new(f"{name}-{key}-{suffix}", W, H, float_buffer=False)
        img.colorspace_settings.name = "sRGB" if suffix == "c" else "Non-Color"
        tex.image = img
        if typ == "EMIT":  # base colour as emission, so metals bake their colour too
            em = N.new("ShaderNodeEmission")
            bc = b.inputs["Base Color"]
            if bc.is_linked: L(bc.links[0].from_socket, em.inputs["Color"])
            else: em.inputs["Color"].default_value = bc.default_value
            L(em.outputs[0], out.inputs["Surface"])
        else:
            L(b.outputs[0], out.inputs["Surface"])
        bpy.ops.object.bake(type=typ, normal_space="TANGENT", margin=4)
        png = os.path.join(TMP, f"{name}-{key}-{suffix}.png")
        img.filepath_raw = png; img.file_format = "PNG"; img.save()
        # normals at half size: the finest grain is below what the page can show anyway
        subprocess.run(["cwebp", "-quiet", "-q", "80" if suffix == "c" else "70"] + ([] if suffix == "c" else ["-resize", str(W // 2), "0"]) + [png, "-o", os.path.join(OUT, f"{name}-{key}-{suffix}.webp")], check=True)
    print("baked", name, key, W, H)
    bpy.data.objects.remove(o)

for name, cfg in SECTORS.items():
    if ONLY and name not in ONLY: continue
    s = setup(64, 64, 8); s.cycles.use_denoising = False
    s.render.bake.margin = 4
    for key, size, kind, color in cfg["layers"]:
        if key != "medium": bake_layer(name, key, size, kind)
