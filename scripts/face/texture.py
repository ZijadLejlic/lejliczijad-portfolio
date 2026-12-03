"""Writes the luminance of a GLB's base color texture as a binary PGM (P1.FACE.03, tech.md §7.4).

Run by scripts/face/sample.ts through Blender, because Node cannot decode the embedded JPEG
without a new dependency and Blender is already part of the face pipeline:

    blender --background --factory-startup --python scripts/face/texture.py -- <in.glb> <out.pgm>

Rows are written top to bottom, so pixel (x, y) matches glTF UV (x / width, y / height).
Luminance is Rec. 709 luma on the stored (sRGB) values, 0-255.
"""

import sys

import bpy
import numpy as np


def main(argv: list[str]) -> None:
    if len(argv) != 2:
        raise SystemExit("usage: texture.py -- <in.glb> <out.pgm>")
    source, target = argv

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=source)

    images = [
        image
        for image in bpy.data.images
        if image.type == "IMAGE" and image.size[0] > 0 and image.size[1] > 0
    ]
    if len(images) != 1:
        raise SystemExit(f"texture.py: expected one texture, found {len(images)}")
    image = images[0]
    width, height = image.size

    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    # Blender stores rows bottom-up; flip so the first row is the top of the image.
    rgba = pixels.reshape(height, width, 4)[::-1]
    luma = 0.2126 * rgba[..., 0] + 0.7152 * rgba[..., 1] + 0.0722 * rgba[..., 2]
    data = np.clip(np.rint(luma * 255), 0, 255).astype(np.uint8)

    with open(target, "wb") as out:
        out.write(f"P5\n{width} {height}\n255\n".encode("ascii"))
        out.write(data.tobytes())
    print(f"texture.py: {width}x{height} luminance written")


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
