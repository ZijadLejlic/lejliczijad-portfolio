"""Face scan cleanup (P1.FACE.01, tech.md §7.4).

Turns the raw head scan (Polycam GLB) into `face.clean.glb`, the input of the point sampler
(scripts/face/sample.ts, P1.FACE.03). Runs inside Blender in background mode; do not call it
directly, use `pnpm face:prepare` (scripts/face/prepare.ts finds Blender and passes defaults).

Steps, in order:
  1. Import the GLB, join every mesh into one object and bake all transforms into the vertices.
  2. Optional manual yaw/pitch correction, so the face looks straight down glTF +Z.
  3. Clean: merge coincident vertices, dissolve degenerate faces, drop loose vertices and edges,
     and drop small disconnected islands (scan noise, floaters, thin jewelry that came off as its
     own shell).
  4. Find the neck: the narrowest horizontal slice below the widest part of the head.
  5. Cut: delete everything below `neck - cut_below * head_height`.
  6. Center: x and height on the nose tip, depth on the middle of the head.
  7. Normalize: head height (crown to neck) becomes 1.0. The scan's units are never assumed.
  8. Decimate to at most `--max-triangles` (skipped when the mesh is already below it).
  9. Export a binary glTF with texture and normals, +Y up, plus a JSON report next to it.

Coordinates: Blender is Z-up and the glTF importer maps glTF +Z (where the face looks) to
Blender -Y. All analysis below works in Blender space; the report converts to glTF space.

Biometric data (docs/face-scan-guide.md §10): input and output stay in content/intake/, which is
a private repo whose .gitignore also keeps _raw/ off every remote. This script writes nothing else.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from dataclasses import asdict, dataclass

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

# Profile slices used to find the neck. 200 slices over ~0.5 m is ~2.5 mm per slice on scan 2.
PROFILE_BINS = 200
# Percentiles for slice width, so a few stray vertices do not widen a slice.
WIDTH_PERCENTILES = (2.0, 98.0)
# A slice needs this many vertices to count; emptier slices (holes, the crown tip) are skipped.
MIN_VERTICES_PER_BIN = 12
# Moving-average window (slices) applied to the width profile before searching for minima.
PROFILE_SMOOTHING = 5
# The widest head slice is searched in the top part of the scan (fraction of the full height).
HEAD_SEARCH_FRACTION = 0.5
# Nose tip is searched between these fractions of head height above the neck: below the
# forehead (hair can stick out at the top) and above the chin and beard.
NOSE_BAND = (0.3, 0.75)
# The nose tip is the mean of this many most-forward vertices, to ignore a single spike.
NOSE_SAMPLE = 8
# Merge distance for coincident vertices, as a fraction of the bounding box diagonal.
MERGE_DISTANCE_RATIO = 1e-6


@dataclass
class Report:
    input: str
    output: str
    input_vertices: int
    input_triangles: int
    merged_vertices: int
    islands_total: int
    islands_removed: int
    island_faces_removed: int
    neck_height: float
    head_height: float
    cut_height: float
    scale: float
    nose_tip: list[float]
    origin: list[float]
    decimate_ratio: float
    texture: str
    output_vertices: int
    output_triangles: int
    bounds_min: list[float]
    bounds_max: list[float]
    yaw_deg: float
    pitch_deg: float


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="prepare.py", description=__doc__.split("\n")[0])
    parser.add_argument("--input", required=True, help="raw scan GLB")
    parser.add_argument("--output", required=True, help="cleaned GLB to write")
    parser.add_argument("--report", help="JSON report path (default: <output>.report.json)")
    parser.add_argument(
        "--cut-below",
        type=float,
        default=0.35,
        help="cut plane below the neck, in head heights (0 = cut at the neck)",
    )
    parser.add_argument(
        "--min-island",
        type=float,
        default=0.02,
        help="drop islands with fewer faces than this fraction of the largest island",
    )
    parser.add_argument("--max-triangles", type=int, default=200_000)
    parser.add_argument("--yaw-deg", type=float, default=0.0, help="turn the head (left/right)")
    parser.add_argument("--pitch-deg", type=float, default=0.0, help="tilt the head (nod)")
    parser.add_argument(
        "--neck-height",
        type=float,
        help="override neck detection: neck height in input units (glTF +Y)",
    )
    args = parser.parse_args(argv)
    if args.cut_below < 0:
        parser.error("--cut-below must be >= 0")
    if not 0 <= args.min_island < 1:
        parser.error("--min-island must be in [0, 1)")
    if args.max_triangles < 1000:
        parser.error("--max-triangles must be >= 1000")
    return args


def script_argv() -> list[str]:
    """Arguments after Blender's `--` separator."""
    return sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


# --- Scene -------------------------------------------------------------------------------------


def import_joined(path: str) -> bpy.types.Object:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        raise SystemExit(f"prepare.py: no mesh in {path}")

    # Bake world transforms (glTF node hierarchy, axis conversion) into the vertex data, so the
    # rest of the script sees one object with an identity transform.
    for obj in meshes:
        obj.data.transform(obj.matrix_world)
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH":
            bpy.data.objects.remove(obj, do_unlink=True)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = "face"
    joined.data.name = "face"
    return joined


def vertices(obj: bpy.types.Object) -> np.ndarray:
    mesh = obj.data
    out = np.empty(len(mesh.vertices) * 3, dtype=np.float64)
    mesh.vertices.foreach_get("co", out)
    return out.reshape(-1, 3)


def triangle_count(obj: bpy.types.Object) -> int:
    mesh = obj.data
    mesh.calc_loop_triangles()
    return len(mesh.loop_triangles)


def rotate(obj: bpy.types.Object, yaw_deg: float, pitch_deg: float) -> None:
    if yaw_deg == 0 and pitch_deg == 0:
        return
    # Yaw turns around the up axis (Blender Z), pitch around the ear-to-ear axis (Blender X).
    rotation = Matrix.Rotation(math.radians(yaw_deg), 4, "Z") @ Matrix.Rotation(
        math.radians(pitch_deg), 4, "X"
    )
    obj.data.transform(rotation)


# --- Cleaning ----------------------------------------------------------------------------------


def clean(obj: bpy.types.Object, min_island: float) -> tuple[int, int, int, int]:
    """Returns (merged vertices, islands, islands removed, faces removed)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)

    co = np.array([v.co[:] for v in bm.verts])
    diagonal = float(np.linalg.norm(co.max(axis=0) - co.min(axis=0)))
    distance = max(diagonal * MERGE_DISTANCE_RATIO, 1e-9)

    before = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=distance)
    merged = before - len(bm.verts)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=distance)

    islands = face_islands(bm)
    largest = max((len(island) for island in islands), default=0)
    small = [island for island in islands if len(island) < largest * min_island]
    removed_faces = [face for island in small for face in island]
    if removed_faces:
        bmesh.ops.delete(bm, geom=removed_faces, context="FACES")

    loose_edges = [e for e in bm.edges if not e.link_faces]
    if loose_edges:
        bmesh.ops.delete(bm, geom=loose_edges, context="EDGES")
    loose_verts = [v for v in bm.verts if not v.link_faces]
    if loose_verts:
        bmesh.ops.delete(bm, geom=loose_verts, context="VERTS")

    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return merged, len(islands), len(small), len(removed_faces)


def face_islands(bm: bmesh.types.BMesh) -> list[list[bmesh.types.BMFace]]:
    """Faces grouped by connectivity through shared edges."""
    bm.faces.ensure_lookup_table()
    seen = np.zeros(len(bm.faces), dtype=bool)
    islands: list[list[bmesh.types.BMFace]] = []
    for start in bm.faces:
        if seen[start.index]:
            continue
        seen[start.index] = True
        island = [start]
        stack = [start]
        while stack:
            face = stack.pop()
            for edge in face.edges:
                for other in edge.link_faces:
                    if not seen[other.index]:
                        seen[other.index] = True
                        island.append(other)
                        stack.append(other)
        islands.append(island)
    return islands


# --- Analysis ----------------------------------------------------------------------------------


def width_profile(co: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Slice heights (bin centers) and smoothed ear-to-ear width per slice; NaN = no data."""
    z = co[:, 2]
    edges = np.linspace(z.min(), z.max(), PROFILE_BINS + 1)
    index = np.clip(np.digitize(z, edges) - 1, 0, PROFILE_BINS - 1)
    widths = np.full(PROFILE_BINS, np.nan)
    for b in range(PROFILE_BINS):
        xs = co[index == b, 0]
        if len(xs) >= MIN_VERTICES_PER_BIN:
            low, high = np.percentile(xs, WIDTH_PERCENTILES)
            widths[b] = high - low
    centers = (edges[:-1] + edges[1:]) / 2
    return centers, smooth(widths, PROFILE_SMOOTHING)


def smooth(values: np.ndarray, window: int) -> np.ndarray:
    out = np.full_like(values, np.nan)
    half = window // 2
    for i in range(len(values)):
        chunk = values[max(0, i - half) : i + half + 1]
        chunk = chunk[~np.isnan(chunk)]
        if len(chunk):
            out[i] = chunk.mean()
    return out


def find_neck(co: np.ndarray) -> float:
    """Height of the narrowest slice between the widest part of the head and the shoulders.

    Walks down from the widest head slice and stops where the body gets wider than the head
    (the shoulders). Without that stop, the open bottom edge of the scan, which tapers to a point,
    would look like the narrowest "neck".
    """
    centers, widths = width_profile(co)
    z_min, z_max = centers[0], centers[-1]
    head_floor = z_max - (z_max - z_min) * HEAD_SEARCH_FRACTION

    head = np.where((centers >= head_floor) & ~np.isnan(widths))[0]
    if not len(head):
        raise SystemExit("prepare.py: no head found in the top half of the scan")
    widest = int(head[np.nanargmax(widths[head])])
    head_width = widths[widest]

    neck: int | None = None
    for b in range(widest - 1, -1, -1):
        width = widths[b]
        if np.isnan(width):
            continue
        if width > head_width:
            break
        if neck is None or width < widths[neck]:
            neck = b
    else:
        raise SystemExit(
            "prepare.py: no shoulders below the head; pass --neck-height for a head-only scan"
        )
    if neck is None:
        raise SystemExit("prepare.py: nothing between the head and the shoulders")
    return float(centers[neck])


def find_nose(co: np.ndarray, neck: float, head_height: float) -> np.ndarray:
    """Mean of the most forward vertices (Blender -Y) in the nose band."""
    low = neck + NOSE_BAND[0] * head_height
    high = neck + NOSE_BAND[1] * head_height
    band = co[(co[:, 2] >= low) & (co[:, 2] <= high)]
    if len(band) < NOSE_SAMPLE:
        raise SystemExit("prepare.py: too few vertices around the nose")
    forward = band[np.argsort(band[:, 1])[:NOSE_SAMPLE]]
    return forward.mean(axis=0)


# --- Geometry edits ----------------------------------------------------------------------------


def cut_below(obj: bpy.types.Object, height: float) -> None:
    """Bisect at `height` and delete everything below; the cut edge stays open."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(
        bm,
        geom=geom,
        plane_co=(0.0, 0.0, height),
        plane_no=(0.0, 0.0, 1.0),
        clear_inner=True,
    )
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def decimate(obj: bpy.types.Object, max_triangles: int) -> float:
    triangles = triangle_count(obj)
    if triangles <= max_triangles:
        return 1.0
    ratio = max_triangles / triangles
    modifier = obj.modifiers.new("decimate", "DECIMATE")
    modifier.decimate_type = "COLLAPSE"
    modifier.ratio = ratio
    # Keeps the UV seams intact, so the texture still lines up for luminance sampling.
    modifier.delimit = {"UV"}
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    return ratio


def base_color_only(obj: bpy.types.Object) -> str:
    """Replace the scan's PBR material with one that only has the base color texture.

    The sampler (P1.FACE.03) only reads base color luminance and computes curvature from the
    geometry. The normal, occlusion and metallic-roughness maps would be re-encoded on export
    (the exporter packs occlusion with metallic-roughness into one ~40 MB PNG) for nothing.
    Returns the name of the kept image.
    """
    image = None
    for slot in obj.material_slots:
        tree = slot.material.node_tree if slot.material else None
        if tree is None:
            continue
        for node in tree.nodes:
            if node.type != "BSDF_PRINCIPLED":
                continue
            for link in node.inputs["Base Color"].links:
                if link.from_node.type == "TEX_IMAGE" and link.from_node.image:
                    image = link.from_node.image
    if image is None:
        raise SystemExit("prepare.py: the scan material has no base color texture")

    material = bpy.data.materials.new("face")
    if material.node_tree is None:
        # Blender < 5 creates materials without a node tree until use_nodes is set.
        material.use_nodes = True
    tree = material.node_tree
    bsdf = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")
    texture = tree.nodes.new("ShaderNodeTexImage")
    texture.image = image
    tree.links.new(texture.outputs["Color"], bsdf.inputs["Base Color"])
    obj.data.materials.clear()
    obj.data.materials.append(material)
    return image.name


def export(obj: bpy.types.Object, path: str) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )


def to_gltf(v: np.ndarray | Vector) -> list[float]:
    """Blender Z-up to glTF Y-up: (x, y, z) -> (x, z, -y)."""
    x, y, z = (float(c) for c in v)
    return [round(x, 6), round(z, 6), round(-y + 0.0, 6)]


# --- Main --------------------------------------------------------------------------------------


def main() -> None:
    args = parse_args(script_argv())
    obj = import_joined(args.input)
    input_vertices = len(obj.data.vertices)
    input_triangles = triangle_count(obj)

    rotate(obj, args.yaw_deg, args.pitch_deg)
    merged, islands, islands_removed, faces_removed = clean(obj, args.min_island)

    co = vertices(obj)
    top = float(co[:, 2].max())
    neck = args.neck_height if args.neck_height is not None else find_neck(co)
    head_height = top - neck
    if head_height <= 0:
        raise SystemExit(f"prepare.py: neck ({neck:.4f}) is not below the crown ({top:.4f})")

    cut = neck - args.cut_below * head_height
    if cut > float(co[:, 2].min()):
        cut_below(obj, cut)

    co = vertices(obj)
    nose = find_nose(co, neck, head_height)
    head = co[co[:, 2] >= neck]
    depth_center = (float(head[:, 1].min()) + float(head[:, 1].max())) / 2
    origin = Vector((float(nose[0]), depth_center, float(nose[2])))
    scale = 1.0 / head_height
    obj.data.transform(Matrix.Scale(scale, 4) @ Matrix.Translation(-origin))
    obj.data.update()

    ratio = decimate(obj, args.max_triangles)
    texture = base_color_only(obj)
    export(obj, args.output)

    co = vertices(obj)
    low, high = co.min(axis=0), co.max(axis=0)
    # glTF space flips the depth axis, so min/max swap on that axis.
    bounds = np.array([to_gltf(low), to_gltf(high)])
    report = Report(
        input=args.input,
        output=args.output,
        input_vertices=input_vertices,
        input_triangles=input_triangles,
        merged_vertices=merged,
        islands_total=islands,
        islands_removed=islands_removed,
        island_faces_removed=faces_removed,
        # Heights are in input units along glTF +Y (= Blender Z), before centering and scaling.
        neck_height=round(neck, 6),
        head_height=round(head_height, 6),
        cut_height=round(cut, 6),
        scale=round(scale, 6),
        nose_tip=to_gltf(nose),
        origin=to_gltf(origin),
        decimate_ratio=round(ratio, 6),
        texture=texture,
        output_vertices=len(obj.data.vertices),
        output_triangles=triangle_count(obj),
        bounds_min=bounds.min(axis=0).tolist(),
        bounds_max=bounds.max(axis=0).tolist(),
        yaw_deg=args.yaw_deg,
        pitch_deg=args.pitch_deg,
    )
    report_path = args.report or f"{args.output}.report.json"
    with open(report_path, "w", encoding="utf-8") as handle:
        json.dump(asdict(report), handle, indent=2)
        handle.write("\n")
    print(json.dumps(asdict(report), indent=2))


if __name__ == "__main__":
    main()
