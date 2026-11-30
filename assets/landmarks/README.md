# VNciv landmark models

The six original Blender scenes use an orthographic camera, simplified materials and a transparent background. Each file includes the camera and lighting for its web illustration. Their catalog entries are in [handmade.json](handmade.json).

The nationwide atlas is curated in [atlas.psv](atlas.psv). Descriptions are bilingual and coordinates are approximate, especially for territories that span a large area. Where supplied, the UNESCO code points to the record for the broader heritage site. [build_landmark_atlas.py](../../scripts/build_landmark_atlas.py) projects the coordinates and writes the browser catalog and translation entries. The tests compare assignments with the same geoBoundaries outlines that VNciv uses.

The atlas illustrations are also original 3D scenes. [render_landmark_atlas.py](../../scripts/render_landmark_atlas.py) builds them in Blender from the model recipe assigned to each place. From the repository root:

```sh
python scripts/build_landmark_atlas.py
blender -b --factory-startup --python-exit-code 1 --python scripts/render_landmark_atlas.py
blender -b --factory-startup --python-exit-code 1 --python scripts/render_landmark_atlas.py -- vinh-ha-long --blend
```

The last command renders one place and saves its editable Blender scene. The web images use the same orthographic angle and 512 × 512 transparent frame. Unmodified places share the atlas anchor at (0.50, 0.65).

To re-render one of the initial six `.blend` files, convert the resulting PNG to WebP.

```sh
blender -b assets/landmarks/thap-rua.blend -o /tmp/vnciv-thap-rua- -f 1
magick /tmp/vnciv-thap-rua-0001.png -quality 88 web/landmarks/thap-rua.webp
```

Keep the image at 512 × 512 with transparency. If the camera or model origin moves, update the anchor in the catalog so that the same point on the base stays over the map coordinates.
