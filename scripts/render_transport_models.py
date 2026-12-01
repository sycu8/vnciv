"""Render the VNciv transport illustrations with Blender and ImageMagick."""

import random
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render_landmark_atlas import ROOT, Model, frame_model, setup_scene


def airport(model, kind):
    model.box(0, 0, -.20, 9.3, 6.2, .24, "moss")
    for y in (1.74, 2.55) if kind == "tansonnhat" else (2.05,):
        model.box(0, y, .04, 9.0, .58, .05, "ash", "Runway")
        for x in (-3.9, -2.9, -1.9, -.9, .1, 1.1, 2.1, 3.1, 4.0):
            model.box(x, y, .09, .36, .038, .013, "white")
    model.box(0, .15, .035, 7.6, 2.25, .06, "stone", "Apron")
    width = {"regional": 3.4, "island": 4.0}.get(kind, 5.9)
    model.box(0, -1.24, .10, width, 1.47, .86, "cream", "Terminal")
    model.box(0, -.48, .31, width - .30, .07, .48, "glass", "Apron facade")
    if kind == "danang":
        for x in (-1.94, 0, 1.94):
            model.roof(x, -1.24, .97, 2.27, 1.65, .59, "glass", gable=True)
    elif kind == "noibai":
        model.rings("Terminal roof", [(0,-1.24,.94,4.25,1.32),(0,-1.24,1.32,3.76,.94)], "white", 8)
    elif kind == "longthanh":
        model.rings("Central terminal roof", [(0,-1.24,1,3.33,1.12),(0,-1.24,1.66,1.62,.65),
                                              (0,-1.24,1.96,.38,.26)], "white", 12)
        for x in (-2.25, 2.25):
            model.roof(x, -1.08, .96, 1.9, 1.83, .30, "white")
    else:
        roof = "tile" if kind == "island" else "glass" if kind == "regional" else "ash"
        model.roof(0, -1.24, .98, width + .35, 1.72, .46, roof)
    for x in (-1.52, 1.52):
        model.box(x, -.14, .34, .22, 1.08, .20, "white", "Boarding bridge")
    model.box(3.25, -1.45, .08, .30, .32, 1.69, "stone", "Control tower")
    model.box(3.25, -1.45, 1.71, .56, .56, .37, "glass")
    if kind == "island":
        model.tree(-3.05, -1.62, .06, 1.13, "palm")


def station(model, kind):
    model.box(0, 0, -.17, 7.8, 4.7, .23, "soil")
    for y in (1.01, 1.61):
        for x in range(-7, 8):
            model.box(.48 * x, y, .06, .11, .54, .07, "wood", "Sleeper")
        for offset in (-.14, .14):
            model.box(0, y + offset, .13, 7.4, .035, .045, "ash", "Rail")
    model.box(0, .52, .06, 7.4, .35, .24, "stone", "Platform")
    wall = "brick" if kind == "hue" else "cream"
    roof = "glass" if kind == "danang" else "tile"
    model.facade(0, -.71, .08, 5.5 if kind != "local" else 4.55, 1.55, 1.36, wall, roof, doors=5)
    if kind != "local":
        model.box(0, -.70, .12, 1.42, 1.70, 1.99, wall, "Central entrance")
        model.pole((0,-1.56,1.70), (0,-1.66,1.70), .22, "white", 14)
        model.roof(0, -.71, 2.11, 1.75, 1.85, .48, roof)
    for x in (-2.05, 2.05):
        model.box(x, .49, .28, .07, .07, .72, "ash", "Canopy post")
    model.box(0, .48, .94, 5.39, .67, .10, "glass", "Platform canopy")


def render():
    scene, camera = setup_scene()
    names = {
        "airport": ("regional", "island", "danang", "noibai", "tansonnhat", "longthanh"),
        "station": ("local", "danang", "hanoi", "hue"),
    }
    with tempfile.TemporaryDirectory(prefix="vnciv-transport-") as tmp:
        png = Path(tmp) / "model.png"
        for category, variants in names.items():
            for variant in variants:
                for obj in list(scene.objects):
                    if obj != camera:
                        bpy.data.objects.remove(obj, do_unlink=True)
                name = f"{category}-{variant}"
                model = Model(variant, random.Random(name))
                (airport if category == "airport" else station)(model, variant)
                frame_model(model, camera)
                scene.render.filepath = str(png)
                bpy.ops.render.render(write_still=True)
                subprocess.run(["magick", str(png), "-quality", "88", str(ROOT / "web/transport" / f"{name}.webp")], check=True)


if __name__ == "__main__":
    render()
