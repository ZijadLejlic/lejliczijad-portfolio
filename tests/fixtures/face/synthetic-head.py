"""Synthetic "head on shoulders" GLB for the face pipeline test (tests/unit/face-prepare.test.ts).

A surface of revolution with known geometry, so the test can check prepare.py without the real
scan (biometric, never in the repo). Blender space, Z up, the face looks toward -Y (glTF +Z):

  z 0.00-0.12  shoulders, radius 0.25
  z 0.12-0.22  taper to the neck
  z 0.22-0.29  neck, radius 0.05 (narrowest part above the shoulders)
  z 0.29-0.48  head, a sphere of radius 0.10 centered at z 0.38 (crown at 0.48)
  nose         a bump on the front of the head at z 0.38
  floater      a tiny separate tetrahedron (scan noise), which prepare.py must drop

Run: blender --background --factory-startup --python synthetic-head.py -- <out.glb>
"""

import math
import sys

import bpy

RINGS = 160
SEGMENTS = 96
CROWN = 0.48
HEAD_CENTER = 0.38
HEAD_RADIUS = 0.10
NECK_RADIUS = 0.05
SHOULDER_RADIUS = 0.25
NOSE_LENGTH = 0.03
NOSE_SIGMA = 0.025


def radius(z: float) -> float:
    if z < 0.12:
        return SHOULDER_RADIUS
    if z < 0.22:
        t = (z - 0.12) / 0.10
        return SHOULDER_RADIUS + (NECK_RADIUS - SHOULDER_RADIUS) * t
    sphere = math.sqrt(max(HEAD_RADIUS**2 - (z - HEAD_CENTER) ** 2, 0.0))
    if z < HEAD_CENTER:
        return max(NECK_RADIUS, sphere)
    return sphere


def build(out: str) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    verts, faces, uvs = [], [], []
    for i in range(RINGS + 1):
        z = CROWN * i / RINGS
        r = radius(z)
        for j in range(SEGMENTS):
            a = 2 * math.pi * j / SEGMENTS
            x, y = r * math.sin(a), -r * math.cos(a)
            # Nose: push the front (a = 0, -Y) forward around the head center height.
            arc = r * min(a, 2 * math.pi - a)
            distance2 = (z - HEAD_CENTER) ** 2 + arc**2
            bump = NOSE_LENGTH * math.exp(-distance2 / (2 * NOSE_SIGMA**2))
            verts.append((x, y - bump, z))
    for i in range(RINGS):
        for j in range(SEGMENTS):
            a = i * SEGMENTS + j
            b = i * SEGMENTS + (j + 1) % SEGMENTS
            faces.append((a, b, b + SEGMENTS, a + SEGMENTS))
            uvs.append([(j / SEGMENTS, i / RINGS), ((j + 1) / SEGMENTS, i / RINGS),
                        ((j + 1) / SEGMENTS, (i + 1) / RINGS), (j / SEGMENTS, (i + 1) / RINGS)])

    # Floater far from the body: 4 faces, well under 2 % of the body's faces.
    base = len(verts)
    verts += [(0.6, 0, 0.3), (0.62, 0, 0.3), (0.61, 0.02, 0.3), (0.61, 0.01, 0.32)]
    for tri in ((0, 1, 2), (0, 1, 3), (1, 2, 3), (0, 2, 3)):
        faces.append(tuple(base + k for k in tri))
        uvs.append([(0, 0), (0, 0), (0, 0)])

    mesh = bpy.data.meshes.new("scan")
    mesh.from_pydata(verts, [], faces)
    layer = mesh.uv_layers.new(name="UVMap")
    loop = 0
    for face_uvs in uvs:
        for uv in face_uvs:
            layer.data[loop].uv = uv
            loop += 1

    image = bpy.data.images.new("albedo", 16, 16)
    image.pixels = [0.5] * (16 * 16 * 4)
    image.pack()
    material = bpy.data.materials.new("scan")
    if material.node_tree is None:
        material.use_nodes = True
    tree = material.node_tree
    bsdf = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")
    texture = tree.nodes.new("ShaderNodeTexImage")
    texture.image = image
    tree.links.new(texture.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.append(material)

    obj = bpy.data.objects.new("scan", mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True)


build(sys.argv[sys.argv.index("--") + 1])
