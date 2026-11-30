# VNciv landmark models

These six original Blender scenes use an orthographic camera, simplified materials and a transparent background. Each file includes the camera and lighting for its web illustration. The approximate map coordinates and image anchors live in [landmarks.json](../../web/data/landmarks.json).

Render a model and convert it to WebP with Blender and ImageMagick.

```sh
blender -b assets/landmarks/thap-rua.blend -o /tmp/vnciv-thap-rua- -f 1
magick /tmp/vnciv-thap-rua-0001.png -quality 88 web/landmarks/thap-rua.webp
```

Keep the image at 512 × 512 with transparency. If the camera or model origin moves, update the anchor in the catalog so that the same point on the base stays over the map coordinates.
