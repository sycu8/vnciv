# VNciv

**Fork of [vnm-civ](https://github.com/jarektkaczyk/vnm-civ) (MIT), itself derived from [usaciv](https://karpathy.ai/usaciv/) by Andrej Karpathy (MIT).**

The code stays MIT. See [LICENSE](LICENSE). What this map changes, in Vietnamese and English, is [web/CHANGES-FROM-UPSTREAM.md](web/CHANGES-FROM-UPSTREAM.md).

**Explore modern Vietnam through the interface of a hex-grid strategy game.**

Read the terrain, turn on a data lens, and pick a province to see how it compares with the country as a whole. VNciv is a bilingual interactive atlas of Vietnam's 34 provinces and centrally run cities, built around public data and the familiar tools of a strategy map.

[Explore the map in Vietnamese](https://vnciv.orangecloud.vn) · [Explore in English](https://vnciv.orangecloud.vn/en/)

![VNciv strategy atlas showing the hex map of Vietnam](web/brand/social-en.jpg)

[Changelog and screenshots](CHANGELOG.md)

## Explore the map

- **Read the terrain.** Zoom into Terrain to see forests, plains, fields and modelled neighbourhoods. Turn on roads, railways, ports and airports to see how settlements connect.
- **Visit notable places.** Browse 128 illustrated landmarks across all 34 provinces and cities. Select a 3D preview in a province panel to zoom to the place and open its details.
- **Explore transport.** Open the transport panel to see 3D airport and railway station models, airline layers and the Đà Nẵng timetable demo. [Transport guide and data sources](docs/TRANSPORT.md)
- **Change the lens.** Compare population density, income, or forest cover across provinces. Explore PCI 2025 sub-indices, or switch to hex-level elevation, land cover, population, and typhoon layers.
- **Consult the advisors.** Open one of twelve advisor views to compare regions and explore economic, demographic, infrastructure, or environmental indicators. The national defence briefing covers spending and personnel at the national level.
- **Follow the evidence.** Open the encyclopedia to find each dataset's publisher, source table, URL, and file checksum.

## First map session

1. **Find a place.** Search for Hà Nội or click its name on the map to open its panel and zoom to the city.
2. **Compare a figure.** Look for the year next to the national value in the province panel. Both figures use that year.
3. **Change the view.** Open the lens picker or switch on a map layer. Try **Animations → Typhoons** to explore a timeline.
4. **Keep the view.** Use **Share** for a link or image, or open **Map guide** for the full walkthrough.

## Run it

You need [uv](https://docs.astral.sh/uv/) (Python 3.11+). Nothing else.

```bash
uv run python -m pipeline serve --port 5975
```

Open http://127.0.0.1:5975/ (Vietnamese) and http://127.0.0.1:5975/en/ (English). The built data in `web/data/` is included.

```bash
uv run python -m unittest discover -s tests
uv run python -m pipeline check
uv run python scripts/linkcheck.py
```

`pipeline check` fails if a string is missing in either language, if court language from the blocked list appears under `web/`, or if a file exceeds the Workers Static Assets limits.

Production runs on Cloudflare Workers at [vnciv.orangecloud.vn](https://vnciv.orangecloud.vn). See the [deployment notes](docs/DEPLOY.md) for the release workflow.

## Brand assets

The [brand guide](docs/brand/README.md) includes the mark, lockups, social cards and palette.

## Credits

- [vnm-civ](https://github.com/jarektkaczyk/vnm-civ) by Jarek Tkaczyk (MIT), via pol-civ.
- [usaciv](https://karpathy.ai/usaciv/) by Andrej Karpathy (MIT).

The licence covers the code. The data belong to their publishers. OpenStreetMap data is © OpenStreetMap contributors, ODbL.
