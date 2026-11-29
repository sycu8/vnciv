# VNciv

**Fork of [vnm-civ](https://github.com/jarektkaczyk/vnm-civ) (MIT), itself derived from [usaciv](https://karpathy.ai/usaciv/) by Andrej Karpathy (MIT).**

The code stays MIT. See [LICENSE](LICENSE). What this map changes, in Vietnamese and English, is [web/CHANGES-FROM-UPSTREAM.md](web/CHANGES-FROM-UPSTREAM.md).

**Explore modern Vietnam through the interface of a hex-grid strategy game.**

Read the terrain, turn on a data lens, and pick a province to see how it compares with the country as a whole. VNciv is a bilingual interactive atlas of Vietnam's 34 provinces and centrally run cities, built around public data and the familiar tools of a strategy map.

[Explore the map in Vietnamese](https://vnciv.orangecloud.vn) · [Explore in English](https://vnciv.orangecloud.vn/en/)

![VNciv strategy map with a terrain view, data layers, and national indicators](https://raw.githubusercontent.com/sycu8/vnciv/82d61e921ff0f66ed1b01ccb10f028fa100a8648/docs/screenshots/vnciv-polish/vnciv-1440-en.png)

## Explore the map

- **Read the terrain.** Zoom from the national map into a province, then switch on roads, railways, ports, and airports to see how settlements connect.
- **Change the lens.** Compare population density, income, or forest cover across provinces. Explore PCI 2025 sub-indices, or switch to hex-level elevation, land cover, population, and typhoon layers.
- **Consult the advisors.** Open one of twelve advisor views to compare regions and explore economic, demographic, infrastructure, or environmental indicators. The national defence briefing covers spending and personnel at the national level.
- **Follow the evidence.** Open the encyclopedia to find each dataset's publisher, source table, URL, and file checksum.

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

Deploy notes are in [docs/DEPLOY.md](docs/DEPLOY.md). This repository does not deploy by itself.

## Credits

- [vnm-civ](https://github.com/jarektkaczyk/vnm-civ) by Jarek Tkaczyk (MIT), via pol-civ.
- [usaciv](https://karpathy.ai/usaciv/) by Andrej Karpathy (MIT).

The licence covers the code. The data belong to their publishers. OpenStreetMap data is © OpenStreetMap contributors, ODbL.
