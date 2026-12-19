"""
Headless Blender 5.x Procedural 3D Hero Asset Pipeline for Paper Drift.
Run via:
  /opt/homebrew/bin/blender --background --python blender/generate_hero_assets.py

Generates 10 high-craft, subdivided, beveled PBR .glb assets into public/models/
with unified root hierarchy and Y-up GLTF export tuned directly for Three.js.
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def make_material(
    name,
    color=(0.8, 0.8, 0.8, 1.0),
    roughness=0.5,
    metallic=0.0,
    coat=0.0,
    emission=None,
    emission_strength=0.0,
):
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        # Convert intuitive sRGB authoring values to accurate Linear RGB for Blender PBR
        lin_col = (
            srgb_to_linear(color[0]),
            srgb_to_linear(color[1]),
            srgb_to_linear(color[2]),
            color[3] if len(color) > 3 else 1.0,
        )
        bsdf.inputs["Base Color"].default_value = lin_col
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
        if emission is not None and "Emission Color" in bsdf.inputs:
            lin_em = (
                srgb_to_linear(emission[0]),
                srgb_to_linear(emission[1]),
                srgb_to_linear(emission[2]),
                emission[3] if len(emission) > 3 else 1.0,
            )
            bsdf.inputs["Emission Color"].default_value = lin_em
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def set_smooth(obj, smooth=True):
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = smooth


def apply_scale(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)


def add_bevel(obj, width=0.04, segments=3):
    apply_scale(obj)
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30)
    return mod


def add_subsurf(obj, levels=2):
    mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    return mod


def add_solidify(obj, thickness=0.03, offset=0.0):
    mod = obj.modifiers.new(name="Solidify", type="SOLIDIFY")
    mod.thickness = thickness
    mod.offset = offset
    return mod


def create_mesh_obj(name, verts, faces, mat=None, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    return obj


def export_all_as_glb(filename, root_name="AssetRoot"):
    # Parent every top-level object under a single unified Empty at origin
    existing = [o for o in bpy.context.scene.objects if o.parent is None]
    root = bpy.data.objects.new(root_name, None)
    bpy.context.collection.objects.link(root)
    for o in existing:
        o.parent = root

    bpy.ops.object.select_all(action="SELECT")
    filepath = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    print(f"[Blender Pipeline] Exported {filepath}")


# ---------------------------------------------------------------------------
# 1. PAPER PLANE (Origami Dart — Nose points +Y in Blender => -Z in Three.js)
# ---------------------------------------------------------------------------
def build_paper_plane():
    clear_scene()
    paper_mat = make_material("CreamPaper", (0.98, 0.95, 0.88, 1.0), roughness=0.58, coat=0.10)
    crease_mat = make_material("InnerPaper", (0.85, 0.79, 0.69, 1.0), roughness=0.76)
    coral_mat = make_material("CoralStripe", (0.88, 0.25, 0.16, 1.0), roughness=0.36, coat=0.28)
    gold_mat = make_material("GoldTip", (0.94, 0.66, 0.18, 1.0), roughness=0.26, metallic=0.65)

    verts = [
        (0.0, 1.28, 0.03),      # 0: dart nose (+Y)
        (0.0, -0.72, -0.27),    # 1: keel bottom
        (-0.055, -0.84, 0.02),  # 2: inner top left
        (0.055, -0.84, 0.02),   # 3: inner top right
        (-0.34, -0.10, 0.05),   # 4: mid crease left
        (0.34, -0.10, 0.05),    # 5: mid crease right
        (-0.82, -0.72, 0.11),   # 6: trailing wingtip left
        (0.82, -0.72, 0.11),    # 7: trailing wingtip right
        (-0.92, -0.78, 0.24),   # 8: winglet left
        (0.92, -0.78, 0.24),    # 9: winglet right
        (-0.56, 0.04, 0.075),   # 10: leading winglet corner left
        (0.56, 0.04, 0.075),    # 11: leading winglet corner right
    ]
    faces = [
        (0, 2, 1), (0, 1, 3),
        (0, 4, 2), (0, 3, 5),
        (4, 6, 2), (3, 7, 5),
        (0, 10, 4), (0, 5, 11),
        (10, 6, 4), (5, 7, 11),
        (10, 8, 6), (11, 7, 9),
    ]
    plane = create_mesh_obj("OrigamiPlaneBody", verts, faces, paper_mat, smooth=False)
    add_solidify(plane, thickness=0.024, offset=0.0)
    add_bevel(plane, width=0.006, segments=2)

    pocket_verts = [
        (0.0, 1.20, 0.01),
        (-0.22, -0.76, -0.02),
        (-0.05, -0.80, -0.06),
        (0.22, -0.76, -0.02),
        (0.05, -0.80, -0.06),
    ]
    pocket_faces = [(0, 1, 2), (0, 4, 3)]
    pocket = create_mesh_obj("OrigamiInnerFold", pocket_verts, pocket_faces, crease_mat, smooth=False)
    add_solidify(pocket, thickness=0.018)

    for side, name in [(-1, "StripeL"), (1, "StripeR")]:
        sv = [
            (side * 0.48, 0.08, 0.09),
            (side * 0.56, 0.03, 0.095),
            (side * 0.80, -0.71, 0.132),
            (side * 0.68, -0.73, 0.122),
        ]
        sf = [(0, 1, 2, 3)] if side == 1 else [(0, 3, 2, 1)]
        stripe = create_mesh_obj(name, sv, sf, coral_mat, smooth=False)
        add_solidify(stripe, thickness=0.012)

    cap_v = [
        (0.0, 1.30, 0.035),
        (-0.12, 0.84, 0.048),
        (0.12, 0.84, 0.048),
        (0.0, 0.86, -0.04),
    ]
    cap_f = [(0, 1, 2), (0, 3, 1), (0, 2, 3)]
    create_mesh_obj("GoldNoseFoil", cap_v, cap_f, gold_mat, smooth=False)

    export_all_as_glb("paper_plane.glb", "PaperPlaneRoot")


# ---------------------------------------------------------------------------
# 2. COZY SCULPTED BED (Subdivided puffy pillows, draped duvet, oak frame)
# ---------------------------------------------------------------------------
def build_cozy_bed():
    clear_scene()
    oak_mat = make_material("WarmOak", (0.48, 0.27, 0.13, 1.0), roughness=0.46, coat=0.16)
    mattress_mat = make_material("LinenCream", (0.94, 0.89, 0.80, 1.0), roughness=0.88)
    duvet_mat = make_material("TerracottaQuilt", (0.74, 0.26, 0.18, 1.0), roughness=0.88)
    throw_mat = make_material("TealKnit", (0.12, 0.38, 0.42, 1.0), roughness=0.90)
    pillow_mat = make_material("SoftPillow", (0.95, 0.91, 0.84, 1.0), roughness=0.85)
    ochre_mat = make_material("OchreCushion", (0.86, 0.56, 0.14, 1.0), roughness=0.84)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 2.5))
    frame = bpy.context.active_object
    frame.scale = (25.6, 33.4, 3.2)
    frame.data.materials.append(oak_mat)
    add_bevel(frame, width=0.25, segments=3)
    set_smooth(frame)

    for lx in (-12.0, 12.0):
        for ly in (-15.8, 15.8):
            bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.85, depth=3.0, location=(lx, ly, 1.5))
            leg = bpy.context.active_object
            leg.data.materials.append(oak_mat)
            set_smooth(leg)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -16.4, 13.6))
    hb_top = bpy.context.active_object
    hb_top.scale = (26.4, 1.6, 1.6)
    hb_top.data.materials.append(oak_mat)
    add_bevel(hb_top, width=0.2, segments=3)
    set_smooth(hb_top)

    for px in (-12.4, 12.4):
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=1.0, depth=14.6, location=(px, -16.4, 7.3))
        post = bpy.context.active_object
        post.data.materials.append(oak_mat)
        set_smooth(post)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=1.25, location=(px, -16.4, 14.9))
        finial = bpy.context.active_object
        finial.data.materials.append(oak_mat)
        set_smooth(finial)

    for sx in range(-10, 11, 2):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sx, -16.4, 8.2))
        slat = bpy.context.active_object
        slat.scale = (1.1, 0.7, 10.5)
        slat.data.materials.append(oak_mat)
        add_bevel(slat, width=0.1, segments=2)
        set_smooth(slat)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.2, 5.5))
    matt = bpy.context.active_object
    matt.scale = (24.4, 31.4, 3.4)
    matt.data.materials.append(mattress_mat)
    add_bevel(matt, width=0.65, segments=4)
    set_smooth(matt)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 4.6, 6.2))
    duvet = bpy.context.active_object
    duvet.scale = (25.4, 22.8, 3.2)
    apply_scale(duvet)
    bm = bmesh.new()
    bm.from_mesh(duvet.data)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=6, use_grid_fill=True)
    for v in bm.verts:
        if v.co.z > 0.2:
            v.co.z += 0.42 * math.sin(v.co.x * 0.42) * math.cos(v.co.y * 0.35)
        if abs(v.co.x) > 11.8 and v.co.z < 0:
            v.co.z -= 0.75 * (0.5 + 0.5 * math.sin(v.co.y * 0.6))
    bm.to_mesh(duvet.data)
    bm.free()
    duvet.data.materials.append(duvet_mat)
    add_subsurf(duvet, levels=1)
    set_smooth(duvet)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 11.8, 6.5))
    throw = bpy.context.active_object
    throw.scale = (25.8, 6.2, 3.35)
    throw.data.materials.append(throw_mat)
    add_bevel(throw, width=0.55, segments=3)
    set_smooth(throw)

    def make_pillow(loc, scale, rot_x, mat):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        p = bpy.context.active_object
        p.scale = scale
        apply_scale(p)
        bm = bmesh.new()
        bm.from_mesh(p.data)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=4, use_grid_fill=True)
        for v in bm.verts:
            nx = v.co.x / (scale[0] * 0.5 + 1e-4)
            ny = v.co.y / (scale[1] * 0.5 + 1e-4)
            puff = max(0.0, 1.0 - 0.38 * (nx * nx + ny * ny))
            v.co.z *= 0.45 + 0.85 * puff
            if v.co.z > 0:
                v.co.z -= 0.25 * math.exp(-(nx * nx + ny * ny) * 3.0)
        bm.to_mesh(p.data)
        bm.free()
        p.rotation_euler = Euler((rot_x, 0, 0), "XYZ")
        p.data.materials.append(mat)
        add_subsurf(p, levels=2)
        set_smooth(p)

    make_pillow((-6.0, -11.4, 8.3), (10.2, 6.0, 2.8), -0.22, pillow_mat)
    make_pillow((6.0, -11.4, 8.3), (10.2, 6.0, 2.8), -0.22, pillow_mat)
    make_pillow((0.0, -7.2, 8.1), (6.8, 4.4, 2.4), -0.35, ochre_mat)

    export_all_as_glb("cozy_bed.glb", "CozyBedRoot")


# ---------------------------------------------------------------------------
# 3. ARTICULATED BRASS BANKER / ARCHITECT DESK LAMP
# ---------------------------------------------------------------------------
def build_brass_desk_lamp():
    clear_scene()
    brass = make_material("PolishedBrass", (0.85, 0.65, 0.28, 1.0), roughness=0.22, metallic=0.88, coat=0.25)
    enamel = make_material("EmeraldEnamel", (0.08, 0.38, 0.26, 1.0), roughness=0.16, metallic=0.12, coat=0.70)
    bulb_mat = make_material(
        "WarmFilamentBulb",
        (1.0, 0.95, 0.78, 1.0),
        roughness=0.1,
        emission=(1.0, 0.82, 0.46, 1.0),
        emission_strength=4.5,
    )

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=2.3, depth=0.55, location=(0, 0, 0.275))
    b1 = bpy.context.active_object
    b1.data.materials.append(brass)
    add_bevel(b1, width=0.10, segments=3)
    set_smooth(b1)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1.70, depth=0.45, location=(0, 0, 0.72))
    b2 = bpy.context.active_object
    b2.data.materials.append(brass)
    add_bevel(b2, width=0.08, segments=3)
    set_smooth(b2)

    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.22, depth=5.2, location=(-0.6, 0, 3.2))
    arm1 = bpy.context.active_object
    arm1.rotation_euler = Euler((0, -0.24, 0), "XYZ")
    arm1.data.materials.append(brass)
    set_smooth(arm1)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.48, location=(-1.22, 0, 5.6))
    joint = bpy.context.active_object
    joint.data.materials.append(brass)
    set_smooth(joint)

    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.19, depth=4.2, location=(-2.3, 0, 7.1))
    arm2 = bpy.context.active_object
    arm2.rotation_euler = Euler((0, -0.58, 0), "XYZ")
    arm2.data.materials.append(brass)
    set_smooth(arm2)

    bpy.ops.mesh.primitive_cone_add(
        vertices=36, radius1=2.45, radius2=0.65, depth=2.5, location=(-3.65, 0, 7.65)
    )
    shade = bpy.context.active_object
    shade.rotation_euler = Euler((0, -0.45, 0), "XYZ")
    bm = bmesh.new()
    bm.from_mesh(shade.data)
    bm.faces.ensure_lookup_table()
    bottom_faces = [f for f in bm.faces if f.calc_center_median().z < -1.0]
    bmesh.ops.delete(bm, geom=bottom_faces, context="FACES_ONLY")
    bm.to_mesh(shade.data)
    bm.free()
    shade.data.materials.append(enamel)
    add_solidify(shade, thickness=0.14)
    set_smooth(shade)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=14, radius=0.80, location=(-3.9, 0, 7.05))
    bulb = bpy.context.active_object
    bulb.data.materials.append(bulb_mat)
    set_smooth(bulb)

    export_all_as_glb("brass_desk_lamp.glb", "BrassLampRoot")


# ---------------------------------------------------------------------------
# 4. RETRO TWIN-BELL ALARM CLOCK
# ---------------------------------------------------------------------------
def build_alarm_clock():
    clear_scene()
    body_mat = make_material("TealEnamel", (0.16, 0.42, 0.46, 1.0), roughness=0.22, metallic=0.22, coat=0.55)
    chrome_mat = make_material("Chrome", (0.86, 0.88, 0.90, 1.0), roughness=0.14, metallic=0.95)
    face_mat = make_material(
        "GlowDial",
        (0.95, 0.98, 0.93, 1.0),
        roughness=0.2,
        emission=(0.45, 0.95, 0.78, 1.0),
        emission_strength=1.4,
    )
    hand_mat = make_material("ClockHand", (0.12, 0.14, 0.18, 1.0), roughness=0.4)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1.55, depth=1.35, location=(0, 0, 1.85))
    body = bpy.context.active_object
    body.rotation_euler = Euler((math.pi * 0.5, 0, 0), "XYZ")
    body.data.materials.append(body_mat)
    add_bevel(body, width=0.14, segments=3)
    set_smooth(body)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=1.38, minor_radius=0.14, major_segments=32, minor_segments=14, location=(0, 0.66, 1.85)
    )
    bezel = bpy.context.active_object
    bezel.rotation_euler = Euler((math.pi * 0.5, 0, 0), "XYZ")
    bezel.data.materials.append(chrome_mat)
    set_smooth(bezel)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1.32, depth=0.08, location=(0, 0.66, 1.85))
    dial = bpy.context.active_object
    dial.rotation_euler = Euler((math.pi * 0.5, 0, 0), "XYZ")
    dial.data.materials.append(face_mat)
    set_smooth(dial)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.25, 0.74, 2.05))
    h1 = bpy.context.active_object
    h1.scale = (0.12, 0.05, 0.85)
    h1.rotation_euler = Euler((0, 0.45, 0), "XYZ")
    h1.data.materials.append(hand_mat)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.32, 0.75, 1.95))
    h2 = bpy.context.active_object
    h2.scale = (0.10, 0.05, 1.05)
    h2.rotation_euler = Euler((0, -1.1, 0), "XYZ")
    h2.data.materials.append(hand_mat)

    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=24, ring_count=14, radius=0.68, location=(side * 1.15, 0, 3.35)
        )
        bell = bpy.context.active_object
        bell.scale = (1.0, 0.85, 0.68)
        bell.rotation_euler = Euler((0, side * 0.52, 0), "XYZ")
        bell.data.materials.append(chrome_mat)
        set_smooth(bell)

        bpy.ops.mesh.primitive_cylinder_add(
            vertices=14, radius=0.22, depth=0.75, location=(side * 0.95, 0, 0.35)
        )
        foot = bpy.context.active_object
        foot.rotation_euler = Euler((0, side * 0.4, 0), "XYZ")
        foot.data.materials.append(chrome_mat)
        set_smooth(foot)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.1, depth=0.8, location=(0, 0, 3.4))
    striker = bpy.context.active_object
    striker.data.materials.append(chrome_mat)
    set_smooth(striker)

    export_all_as_glb("alarm_clock.glb", "AlarmClockRoot")


# ---------------------------------------------------------------------------
# 5. GLAZED CERAMIC COFFEE MUG ON CORK COASTER (Crisp flat base + attached C-handle)
# ---------------------------------------------------------------------------
def build_coffee_mug():
    clear_scene()
    ceramic = make_material("TerracottaGlaze", (0.78, 0.30, 0.16, 1.0), roughness=0.18, coat=0.82)
    coffee_mat = make_material("EspressoCrema", (0.14, 0.07, 0.03, 1.0), roughness=0.10, coat=0.85)
    crema_ring = make_material("LatteFoam", (0.85, 0.72, 0.54, 1.0), roughness=0.42)
    cork_mat = make_material("CorkCoaster", (0.56, 0.38, 0.21, 1.0), roughness=0.92)

    # Cork coaster resting flat at Z = 0
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=2.65, depth=0.30, location=(0, 0, 0.15))
    coaster = bpy.context.active_object
    coaster.data.materials.append(cork_mat)
    add_bevel(coaster, width=0.06, segments=2)
    set_smooth(coaster)

    # Ceramic mug resting cleanly on coaster (Z = 0.30 .. 4.70)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=2.02, depth=4.4, location=(0, 0, 2.50))
    mug = bpy.context.active_object
    bm = bmesh.new()
    bm.from_mesh(mug.data)
    bm.faces.ensure_lookup_table()
    # Slight graceful taper toward top rim, keeping bottom flat!
    for v in bm.verts:
        if v.co.z > 0:
            v.co.x *= 1.04
            v.co.y *= 1.04
        else:
            v.co.x *= 0.94
            v.co.y *= 0.94
    top_faces = [f for f in bm.faces if f.calc_center_median().z > 2.0]
    bmesh.ops.delete(bm, geom=top_faces, context="FACES_ONLY")
    bm.to_mesh(mug.data)
    bm.free()
    mug.data.materials.append(ceramic)
    add_solidify(mug, thickness=0.24, offset=-1.0)
    add_bevel(mug, width=0.08, segments=3)
    set_smooth(mug)

    # Smooth rounded ceramic lip torus on rim
    bpy.ops.mesh.primitive_torus_add(
        major_radius=1.98, minor_radius=0.14, major_segments=48, minor_segments=14, location=(0, 0, 4.68)
    )
    lip = bpy.context.active_object
    lip.data.materials.append(ceramic)
    set_smooth(lip)

    # Ergonomic C-handle cleanly joined into the side wall of the mug (X=1.85..3.25, Z=1.35..3.75)
    curve_data = bpy.data.curves.new("HandleCurve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.26
    curve_data.bevel_resolution = 8
    spline = curve_data.splines.new("BEZIER")
    spline.bezier_points.add(2)
    pts = [
        ((1.88, 0, 3.72), (1.4, 0, 3.78), (2.85, 0, 3.78)),
        ((3.15, 0, 2.55), (3.22, 0, 3.22), (3.12, 0, 1.88)),
        ((1.80, 0, 1.38), (2.75, 0, 1.32), (1.35, 0, 1.42)),
    ]
    for i, (co, hl, hr) in enumerate(pts):
        bp = spline.bezier_points[i]
        bp.co = Vector(co)
        bp.handle_left = Vector(hl)
        bp.handle_right = Vector(hr)
    handle_obj = bpy.data.objects.new("MugHandle", curve_data)
    bpy.context.collection.objects.link(handle_obj)
    handle_obj.data.materials.append(ceramic)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = handle_obj
    handle_obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    set_smooth(handle_obj)

    # Rich espresso & latte art heart/ring
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=1.86, depth=0.16, location=(0, 0, 4.18))
    liquid = bpy.context.active_object
    liquid.data.materials.append(coffee_mat)
    set_smooth(liquid)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.85, minor_radius=0.15, major_segments=28, minor_segments=10, location=(0, 0, 4.26)
    )
    art = bpy.context.active_object
    art.scale = (1.0, 1.0, 0.25)
    art.data.materials.append(crema_ring)
    set_smooth(art)

    export_all_as_glb("coffee_mug.glb", "CoffeeMugRoot")


# ---------------------------------------------------------------------------
# 6. VINTAGE-MODERN STUDIO DESK FAN (Wire cage + named spinning FanRotor!)
# ---------------------------------------------------------------------------
def build_studio_fan():
    clear_scene()
    teal_metal = make_material("RetroTeal", (0.11, 0.47, 0.46, 1.0), roughness=0.24, metallic=0.45, coat=0.50)
    chrome = make_material("CageChrome", (0.82, 0.86, 0.89, 1.0), roughness=0.16, metallic=0.94)
    blade_mat = make_material("MintBlade", (0.28, 0.74, 0.70, 1.0), roughness=0.22, metallic=0.35, coat=0.35)
    dark_steel = make_material("DarkSteel", (0.14, 0.17, 0.21, 1.0), roughness=0.40, metallic=0.75)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=3.5, depth=1.1, location=(0, 0, 0.55))
    base = bpy.context.active_object
    base.data.materials.append(teal_metal)
    add_bevel(base, width=0.28, segments=3)
    set_smooth(base)

    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.62, depth=7.8, location=(0, -0.5, 4.7))
    stem = bpy.context.active_object
    stem.rotation_euler = Euler((0.12, 0, 0), "XYZ")
    stem.data.materials.append(dark_steel)
    set_smooth(stem)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=1.75, depth=3.4, location=(0, -1.65, 10.2))
    motor = bpy.context.active_object
    motor.rotation_euler = Euler((math.pi * 0.5, 0, 0), "XYZ")
    motor.data.materials.append(teal_metal)
    add_bevel(motor, width=0.38, segments=4)
    set_smooth(motor)

    for r, y_off in [(4.9, 0.4), (4.9, -0.4), (3.4, 0.85), (1.8, 1.05)]:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=r, minor_radius=0.14, major_segments=36, minor_segments=10, location=(0, y_off, 10.2)
        )
        ring = bpy.context.active_object
        ring.rotation_euler = Euler((math.pi * 0.5, 0, 0), "XYZ")
        ring.data.materials.append(chrome)
        set_smooth(ring)

    for k in range(8):
        ang = (k / 8.0) * math.pi * 2
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=8, radius=0.09, depth=9.6, location=(0, 0.65, 10.2)
        )
        rib = bpy.context.active_object
        rib.rotation_euler = Euler((0, ang, 0), "XYZ")
        rib.data.materials.append(chrome)

    # Named FanRotor (origin at 0, 0.2, 10.2)
    rotor_parts = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.05, location=(0, 0.25, 10.2))
    hub = bpy.context.active_object
    hub.scale = (1.0, 0.72, 1.0)
    apply_scale(hub)
    hub.data.materials.append(dark_steel)
    set_smooth(hub)
    rotor_parts.append(hub)

    for b in range(4):
        ang = (b / 4.0) * math.pi * 2
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
        blade = bpy.context.active_object
        blade.scale = (1.8, 0.14, 3.4)
        add_bevel(blade, width=0.04, segments=2)
        blade.location = (math.cos(ang) * 2.25, 0.15, 10.2 + math.sin(ang) * 2.25)
        blade.rotation_euler = Euler((0.26 * math.cos(ang), ang + math.pi * 0.5, 0.26 * math.sin(ang)), "XYZ")
        blade.data.materials.append(blade_mat)
        set_smooth(blade)
        rotor_parts.append(blade)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in rotor_parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = hub
    bpy.ops.object.join()
    hub.name = "FanRotor"
    bpy.context.scene.cursor.location = (0, 0.2, 10.2)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")

    export_all_as_glb("studio_fan.glb", "StudioFanRoot")


# ---------------------------------------------------------------------------
# 7. BOTANICAL MONSTERA PLANT IN FLUTED TERRACOTTA POT
# ---------------------------------------------------------------------------
def build_monstera_plant():
    clear_scene()
    pot_mat = make_material("FlutedTerracotta", (0.72, 0.31, 0.18, 1.0), roughness=0.72)
    soil_mat = make_material("DarkSoil", (0.15, 0.10, 0.07, 1.0), roughness=0.95)
    leaf_mat = make_material("BotanicalLeaf", (0.11, 0.44, 0.19, 1.0), roughness=0.28, coat=0.52)
    stem_mat = make_material("PlantStem", (0.13, 0.38, 0.16, 1.0), roughness=0.48)

    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=2.4, radius2=3.35, depth=5.2, location=(0, 0, 2.6))
    pot = bpy.context.active_object
    pot.data.materials.append(pot_mat)
    add_bevel(pot, width=0.14, segments=3)
    set_smooth(pot)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=3.35, minor_radius=0.38, major_segments=28, minor_segments=12, location=(0, 0, 5.1)
    )
    rim = bpy.context.active_object
    rim.data.materials.append(pot_mat)
    set_smooth(rim)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=3.0, location=(0, 0, 4.9))
    soil = bpy.context.active_object
    soil.scale = (1.0, 1.0, 0.22)
    soil.data.materials.append(soil_mat)
    set_smooth(soil)

    for i in range(9):
        ang = (i / 9.0) * math.pi * 2 + (0.25 if i % 2 else 0.0)
        tier = i % 3
        h = 8.2 + tier * 2.1
        reach = 2.6 + (2 - tier) * 1.15

        curve = bpy.data.curves.new(f"Stem_{i}", type="CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = 0.15
        curve.bevel_resolution = 4
        sp = curve.splines.new("BEZIER")
        sp.bezier_points.add(1)
        p0 = sp.bezier_points[0]
        p0.co = Vector((math.cos(ang) * 0.4, math.sin(ang) * 0.4, 4.9))
        p0.handle_right = Vector((math.cos(ang) * 0.9, math.sin(ang) * 0.9, h * 0.8))
        p1 = sp.bezier_points[1]
        p1.co = Vector((math.cos(ang) * reach, math.sin(ang) * reach, h))
        p1.handle_left = Vector((math.cos(ang) * reach * 0.55, math.sin(ang) * reach * 0.55, h + 1.0))
        stem_obj = bpy.data.objects.new(f"StemObj_{i}", curve)
        bpy.context.collection.objects.link(stem_obj)
        stem_obj.data.materials.append(stem_mat)
        bpy.ops.object.select_all(action="DESELECT")
        bpy.context.view_layer.objects.active = stem_obj
        stem_obj.select_set(True)
        bpy.ops.object.convert(target="MESH")

        bpy.ops.mesh.primitive_grid_add(x_subdivisions=5, y_subdivisions=6, size=3.4, location=(0, 0, 0))
        leaf = bpy.context.active_object
        bm = bmesh.new()
        bm.from_mesh(leaf.data)
        for v in bm.verts:
            u = v.co.x / 1.7
            w = v.co.y / 1.7
            width_scale = max(0.08, math.cos(w * math.pi * 0.48) * (1.0 - 0.25 * w))
            v.co.x *= width_scale
            v.co.z = -0.45 * (w * w) + 0.22 * abs(u)
        bm.to_mesh(leaf.data)
        bm.free()
        leaf.location = (math.cos(ang) * (reach + 1.1), math.sin(ang) * (reach + 1.1), h + 0.1)
        leaf.rotation_euler = Euler((0.42, 0.0, ang - math.pi * 0.5), "XYZ")
        leaf.data.materials.append(leaf_mat)
        add_solidify(leaf, thickness=0.07)
        add_subsurf(leaf, levels=1)
        set_smooth(leaf)

    export_all_as_glb("monstera_plant.glb", "MonsteraPlantRoot")


# ---------------------------------------------------------------------------
# 8. STEPPED ART DECO MINIATURE SKYSCRAPER
# ---------------------------------------------------------------------------
def build_art_deco_tower():
    clear_scene()
    limestone = make_material("Limestone", (0.89, 0.84, 0.76, 1.0), roughness=0.62)
    brass_trim = make_material("DecoBrass", (0.85, 0.68, 0.32, 1.0), roughness=0.28, metallic=0.82)
    glass_dark = make_material("DecoGlass", (0.16, 0.26, 0.34, 1.0), roughness=0.14, metallic=0.2, coat=0.8)
    window_glow = make_material(
        "WarmWindowGlow",
        (1.0, 0.86, 0.56, 1.0),
        roughness=0.2,
        emission=(1.0, 0.78, 0.40, 1.0),
        emission_strength=1.4,
    )
    beacon_mat = make_material(
        "SpireBeacon",
        (1.0, 0.35, 0.25, 1.0),
        roughness=0.1,
        emission=(1.0, 0.32, 0.20, 1.0),
        emission_strength=4.5,
    )

    tiers = [
        (19.0, 19.0, 26.0, 13.0),
        (14.5, 14.5, 18.0, 35.0),
        (9.8, 9.8, 12.0, 50.0),
    ]
    for idx, (w, d, h, cz) in enumerate(tiers):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, cz))
        t = bpy.context.active_object
        t.scale = (w, d, h)
        t.data.materials.append(limestone)
        add_bevel(t, width=0.30, segments=2)

        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, cz + h * 0.5 + 0.35))
        cornice = bpy.context.active_object
        cornice.scale = (w + 0.6, d + 0.6, 0.7)
        cornice.data.materials.append(brass_trim)

        n_cols = max(3, int(w // 3.4))
        for side_ang in (0, math.pi * 0.5, math.pi, math.pi * 1.5):
            for c in range(n_cols):
                offset = ((c + 0.5) / n_cols - 0.5) * (w - 3.0)
                is_lit = (c + idx) % 2 == 0
                mat = window_glow if is_lit else glass_dark
                wx = offset * math.cos(side_ang) - (d * 0.5 + 0.08) * math.sin(side_ang)
                wy = offset * math.sin(side_ang) + (d * 0.5 + 0.08) * math.cos(side_ang)
                bpy.ops.mesh.primitive_cube_add(size=1, location=(wx, wy, cz))
                win = bpy.context.active_object
                win.scale = (1.35, 0.25, h - 3.0)
                win.rotation_euler = Euler((0, 0, side_ang), "XYZ")
                win.data.materials.append(mat)

    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=4.8, radius2=0.6, depth=8.0, location=(0, 0, 60.0))
    crown = bpy.context.active_object
    crown.data.materials.append(brass_trim)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.32, depth=11.0, location=(0, 0, 68.5))
    spire = bpy.context.active_object
    spire.data.materials.append(brass_trim)
    set_smooth(spire)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.75, location=(0, 0, 74.3))
    beacon = bpy.context.active_object
    beacon.data.materials.append(beacon_mat)
    set_smooth(beacon)

    export_all_as_glb("art_deco_tower.glb", "ArtDecoTowerRoot")


# ---------------------------------------------------------------------------
# 9. ARCHITECTURAL CITY HALL CLOCK TOWER
# ---------------------------------------------------------------------------
def build_clock_tower():
    clear_scene()
    stone = make_material("WarmSandstone", (0.86, 0.77, 0.65, 1.0), roughness=0.72)
    copper = make_material("PatinaCopper", (0.28, 0.58, 0.52, 1.0), roughness=0.36, metallic=0.62)
    gold = make_material("ClockGold", (0.90, 0.72, 0.30, 1.0), roughness=0.25, metallic=0.88)
    dial_glow = make_material(
        "ClockDialGlow",
        (1.0, 0.94, 0.78, 1.0),
        roughness=0.2,
        emission=(1.0, 0.88, 0.55, 1.0),
        emission_strength=2.2,
    )

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 4.5))
    base = bpy.context.active_object
    base.scale = (14.0, 14.0, 9.0)
    base.data.materials.append(stone)
    add_bevel(base, width=0.30, segments=2)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 21.0))
    shaft = bpy.context.active_object
    shaft.scale = (10.5, 10.5, 25.0)
    shaft.data.materials.append(stone)
    add_bevel(shaft, width=0.25, segments=2)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 34.2))
    ledge = bpy.context.active_object
    ledge.scale = (12.4, 12.4, 1.6)
    ledge.data.materials.append(stone)
    add_bevel(ledge, width=0.22, segments=2)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 39.2))
    chamber = bpy.context.active_object
    chamber.scale = (9.6, 9.6, 8.8)
    chamber.data.materials.append(stone)

    for ang in (0, math.pi * 0.5, math.pi, math.pi * 1.5):
        cx = math.sin(ang) * 4.95
        cy = math.cos(ang) * 4.95
        bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=3.0, depth=0.3, location=(cx, cy, 39.4))
        dial = bpy.context.active_object
        dial.rotation_euler = Euler((math.pi * 0.5, 0, -ang), "XYZ")
        dial.data.materials.append(dial_glow)
        set_smooth(dial)

        bpy.ops.mesh.primitive_torus_add(
            major_radius=3.1, minor_radius=0.28, major_segments=28, minor_segments=10, location=(cx, cy, 39.4)
        )
        rim = bpy.context.active_object
        rim.rotation_euler = Euler((math.pi * 0.5, 0, -ang), "XYZ")
        rim.data.materials.append(gold)
        set_smooth(rim)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=4.8, location=(0, 0, 44.2))
    dome = bpy.context.active_object
    dome.scale = (1.0, 1.0, 1.35)
    dome.data.materials.append(copper)
    set_smooth(dome)

    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.6, radius2=0.1, depth=6.5, location=(0, 0, 53.0))
    finial = bpy.context.active_object
    finial.data.materials.append(gold)
    set_smooth(finial)

    export_all_as_glb("clock_tower.glb", "ClockTowerRoot")


# ---------------------------------------------------------------------------
# 10. SLEEK AERODYNAMIC BULLET MONORAIL CAR
# ---------------------------------------------------------------------------
def build_monorail_car():
    clear_scene()
    hull_mat = make_material("PearlHull", (0.95, 0.93, 0.89, 1.0), roughness=0.24, coat=0.65)
    livery = make_material("CoralLivery", (0.89, 0.36, 0.24, 1.0), roughness=0.3, coat=0.5)
    window = make_material(
        "CabinWindowGlow",
        (1.0, 0.88, 0.56, 1.0),
        roughness=0.12,
        emission=(1.0, 0.82, 0.45, 1.0),
        emission_strength=1.9,
    )
    bogie_mat = make_material("DarkBogie", (0.20, 0.22, 0.26, 1.0), roughness=0.55, metallic=0.6)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.35))
    hull = bpy.context.active_object
    hull.scale = (2.6, 6.6, 2.35)
    hull.data.materials.append(hull_mat)
    add_bevel(hull, width=0.45, segments=4)
    set_smooth(hull)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.82))
    stripe = bpy.context.active_object
    stripe.scale = (2.68, 6.2, 0.42)
    stripe.data.materials.append(livery)
    add_bevel(stripe, width=0.08, segments=2)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.62))
    wins = bpy.context.active_object
    wins.scale = (2.66, 5.1, 0.78)
    wins.data.materials.append(window)
    add_bevel(wins, width=0.10, segments=2)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.3, 2.55))
    roof = bpy.context.active_object
    roof.scale = (1.45, 3.2, 0.42)
    roof.data.materials.append(bogie_mat)
    add_bevel(roof, width=0.10, segments=2)
    set_smooth(roof)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.22))
    skirt = bpy.context.active_object
    skirt.scale = (1.6, 5.0, 0.44)
    skirt.data.materials.append(bogie_mat)

    export_all_as_glb("monorail_car.glb", "MonorailCarRoot")


# ---------------------------------------------------------------------------
# 11. EMERALD SWALLOWTAIL GLIDER (Wide swept gull-wings + twin forked tail)
# ---------------------------------------------------------------------------
def build_plane_swallowtail():
    clear_scene()
    emerald = make_material("EmeraldPaper", (0.14, 0.56, 0.44, 1.0), roughness=0.52, coat=0.18)
    cream = make_material("CreamUnder", (0.95, 0.91, 0.82, 1.0), roughness=0.72)
    gold = make_material("SwallowGold", (0.94, 0.72, 0.24, 1.0), roughness=0.25, metallic=0.75)

    # Broad soaring gull-wings + dramatic swallowtail back notch
    verts = [
        (0.0, 1.18, 0.04),      # 0: sleek nose (+Y)
        (0.0, -0.45, -0.22),    # 1: keel belly
        (-0.08, -0.42, 0.03),   # 2: inner back notch left
        (0.08, -0.42, 0.03),    # 3: inner back notch right
        (-0.46, 0.16, 0.12),    # 4: mid-wing gull rise left
        (0.46, 0.16, 0.12),     # 5: mid-wing gull rise right
        (-1.18, -0.34, 0.06),   # 6: wide soaring wingtip left
        (1.18, -0.34, 0.06),    # 7: wide soaring wingtip right
        (-0.38, -0.96, 0.14),   # 8: swallowtail fin tip left
        (0.38, -0.96, 0.14),    # 9: swallowtail fin tip right
        (-0.76, -0.58, 0.05),   # 10: outer trailing edge left
        (0.76, -0.58, 0.05),    # 11: outer trailing edge right
    ]
    faces = [
        (0, 2, 1), (0, 1, 3),
        (0, 4, 2), (0, 3, 5),
        (4, 10, 2), (3, 11, 5),
        (0, 6, 4), (0, 5, 7),
        (4, 6, 10), (5, 11, 7),
        (2, 10, 8), (3, 9, 11),
    ]
    body = create_mesh_obj("SwallowtailBody", verts, faces, emerald, smooth=False)
    add_solidify(body, thickness=0.026)
    add_bevel(body, width=0.006, segments=2)

    # Cream belly fold
    belly_v = [(0.0, 1.12, 0.01), (-0.28, -0.45, -0.02), (0.0, -0.46, -0.18), (0.28, -0.45, -0.02)]
    belly_f = [(0, 1, 2), (0, 2, 3)]
    belly = create_mesh_obj("SwallowBelly", belly_v, belly_f, cream, smooth=False)
    add_solidify(belly, thickness=0.016)

    # Gold trim ribbons along leading gull-wing edges
    for side, nm in [(-1, "GoldTrimL"), (1, "GoldTrimR")]:
        tv = [
            (0.0, 1.20, 0.06),
            (side * 0.46, 0.18, 0.15),
            (side * 1.16, -0.33, 0.09),
            (side * 0.96, -0.38, 0.085),
            (side * 0.42, 0.08, 0.135),
        ]
        tf = [(0, 1, 4), (1, 2, 3, 4)] if side == 1 else [(0, 4, 1), (1, 4, 3, 2)]
        trim = create_mesh_obj(nm, tv, tf, gold, smooth=False)
        add_solidify(trim, thickness=0.012)

    export_all_as_glb("plane_swallowtail.glb", "SwallowtailRoot")


# ---------------------------------------------------------------------------
# 12. CRIMSON DELTA JET (Supersonic dart + twin canted tail stabilizers)
# ---------------------------------------------------------------------------
def build_plane_jet():
    clear_scene()
    crimson = make_material("CrimsonPaper", (0.82, 0.18, 0.18, 1.0), roughness=0.38, coat=0.35)
    titanium = make_material("BrushedTitanium", (0.84, 0.87, 0.91, 1.0), roughness=0.22, metallic=0.82)
    charcoal = make_material("JetCharcoal", (0.16, 0.19, 0.24, 1.0), roughness=0.45, metallic=0.35)

    # Needle-sharp swept delta body
    verts = [
        (0.0, 1.48, 0.03),      # 0: supersonic needle nose
        (0.0, -0.82, -0.20),    # 1: sleek belly keel
        (-0.08, -0.88, 0.05),   # 2: dorsal spine back left
        (0.08, -0.88, 0.05),    # 3: dorsal spine back right
        (-0.24, 0.25, 0.06),    # 4: canard shoulder left
        (0.24, 0.25, 0.06),     # 5: canard shoulder right
        (-0.78, -0.84, 0.03),   # 6: sharp delta wingtip left
        (0.78, -0.84, 0.03),    # 7: sharp delta wingtip right
        (-0.44, -0.86, 0.04),   # 8: inner trailing edge left
        (0.44, -0.86, 0.04),    # 9: inner trailing edge right
    ]
    faces = [
        (0, 2, 1), (0, 1, 3),
        (0, 4, 2), (0, 3, 5),
        (4, 8, 2), (3, 9, 5),
        (0, 6, 4), (0, 5, 7),
        (4, 6, 8), (5, 9, 7),
    ]
    jet = create_mesh_obj("DeltaJetHull", verts, faces, crimson, smooth=False)
    add_solidify(jet, thickness=0.025)
    add_bevel(jet, width=0.006, segments=2)

    # Twin canted vertical tail stabilizers (folded origami fighter fins!)
    for side, nm in [(-1, "TailFinL"), (1, "TailFinR")]:
        fv = [
            (side * 0.24, -0.22, 0.06),
            (side * 0.28, -0.86, 0.06),
            (side * 0.44, -0.92, 0.38),
            (side * 0.36, -0.58, 0.34),
        ]
        ff = [(0, 1, 2, 3)] if side == 1 else [(0, 3, 2, 1)]
        fin = create_mesh_obj(nm, fv, ff, charcoal, smooth=False)
        add_solidify(fin, thickness=0.018)

    # Metallic titanium dorsal canopy & speed stripes
    canopy_v = [
        (0.0, 1.38, 0.06),
        (-0.11, 0.45, 0.14),
        (0.11, 0.45, 0.14),
        (0.0, -0.35, 0.08),
    ]
    canopy_f = [(0, 1, 2), (1, 3, 2)]
    canopy = create_mesh_obj("JetCanopy", canopy_v, canopy_f, titanium, smooth=False)
    add_solidify(canopy, thickness=0.014)

    export_all_as_glb("plane_jet.glb", "DeltaJetRoot")


# ---------------------------------------------------------------------------
# 13. GILDED PHOENIX (Royal obsidian-navy + 24k metallic gold inlaid wings)
# ---------------------------------------------------------------------------
def build_plane_phoenix():
    clear_scene()
    obsidian = make_material("RoyalNavyPaper", (0.11, 0.15, 0.28, 1.0), roughness=0.40, coat=0.45)
    gold = make_material("GoldFoil24k", (0.97, 0.75, 0.22, 1.0), roughness=0.18, metallic=0.92, coat=0.35)
    amber_glow = make_material(
        "PhoenixEmber",
        (1.0, 0.78, 0.32, 1.0),
        roughness=0.15,
        emission=(1.0, 0.68, 0.20, 1.0),
        emission_strength=2.2,
    )

    # Ornate feathered-fold origami silhouette
    verts = [
        (0.0, 1.36, 0.05),      # 0: royal crest nose
        (0.0, -0.68, -0.24),    # 1: deep keel
        (-0.06, -0.76, 0.04),   # 2: center tail left
        (0.06, -0.76, 0.04),    # 3: center tail right
        (-0.42, 0.22, 0.11),    # 4: inner sweep left
        (0.42, 0.22, 0.11),     # 5: inner sweep right
        (-1.05, -0.18, 0.16),   # 6: primary outer wingtip left
        (1.05, -0.18, 0.16),    # 7: primary outer wingtip right
        (-0.84, -0.66, 0.12),   # 8: secondary feather tip left
        (0.84, -0.66, 0.12),    # 9: secondary feather tip right
        (-0.36, -0.96, 0.18),   # 10: royal tail plume left
        (0.36, -0.96, 0.18),    # 11: royal tail plume right
    ]
    faces = [
        (0, 2, 1), (0, 1, 3),
        (0, 4, 2), (0, 3, 5),
        (0, 6, 4), (0, 5, 7),
        (4, 6, 8), (5, 9, 7),
        (4, 8, 2), (3, 9, 5),
        (2, 8, 10), (3, 11, 9),
    ]
    body = create_mesh_obj("PhoenixBody", verts, faces, obsidian, smooth=False)
    add_solidify(body, thickness=0.026)
    add_bevel(body, width=0.007, segments=2)

    # Gleaming 24k metallic gold wingtip inlays & crown spine
    for side, nm in [(-1, "PhoenixGoldL"), (1, "PhoenixGoldR")]:
        gv = [
            (side * 0.44, 0.22, 0.135),
            (side * 1.07, -0.18, 0.185),
            (side * 0.85, -0.66, 0.145),
            (side * 0.60, -0.30, 0.145),
        ]
        gf = [(0, 1, 2, 3)] if side == 1 else [(0, 3, 2, 1)]
        g = create_mesh_obj(nm, gv, gf, gold, smooth=False)
        add_solidify(g, thickness=0.015)

    # Luminous amber spine crest
    crest_v = [
        (0.0, 1.38, 0.08),
        (-0.07, 0.25, 0.13),
        (0.07, 0.25, 0.13),
        (0.0, -0.72, 0.09),
    ]
    crest_f = [(0, 1, 2), (1, 3, 2)]
    crest = create_mesh_obj("PhoenixCrest", crest_v, crest_f, amber_glow, smooth=False)
    add_solidify(crest, thickness=0.014)

    export_all_as_glb("plane_phoenix.glb", "PhoenixRoot")


if __name__ == "__main__":
    build_paper_plane()
    build_plane_swallowtail()
    build_plane_jet()
    build_plane_phoenix()
    build_cozy_bed()
    build_brass_desk_lamp()
    build_alarm_clock()
    build_coffee_mug()
    build_studio_fan()
    build_monstera_plant()
    build_art_deco_tower()
    build_clock_tower()
    build_monorail_car()
    print("[Blender Pipeline] All 13 hero GLB assets built successfully!")
