# What VNciv changes

VNciv is a fork of [vnm-civ](https://github.com/jarektkaczyk/vnm-civ) (MIT © Jarek Tkaczyk), itself derived from [usaciv](https://karpathy.ai/usaciv/) (MIT © Andrej Karpathy). The MIT licence is unchanged. This page is the concrete list of what was modified, replaced, added or removed. The same text is in the encyclopedia under "What changed".

# VNciv đổi những gì

VNciv là bản fork của [vnm-civ](https://github.com/jarektkaczyk/vnm-civ) (MIT, Jarek Tkaczyk), bản thân vnm-civ được dựng từ [usaciv](https://karpathy.ai/usaciv/) (MIT, Andrej Karpathy). Giấy phép MIT giữ nguyên. Trang này liệt kê cụ thể phần nào được sửa, thay, thêm hoặc bỏ.

## Kept / Giữ lại

- The static site: ES modules, Canvas 2D, no npm build.
- The Python 3.11 pipeline (`uv run python -m pipeline`), standard library only.
- The hex map of Vietnam, including Hoàng Sa with Đà Nẵng and Trường Sa with Khánh Hòa.
- Public data already built into the hexes: elevation (ETOPO 2022), land cover (ESA WorldCover 2021), population per hex (WorldPop R2025A), typhoon tracks (IBTrACS), roads, rail, ports and airports.
- MIT `LICENSE`, plus the HydroSHEDS terms in `THIRD_PARTY_NOTICES`.

## Replaced / Thay

- **Name and address.** The product is VNciv. Canonical, Open Graph, share images and the sitemap use `https://vnciv.orangecloud.vn`. Upstream host names are not used except as attribution links.
- **Language.** `/` is Vietnamese. `/en/` is English. The choice is stored in `localStorage`. `web/i18n/en.json` sits beside `vi.json`. `pipeline check` fails if a string used on the page is missing from either file. Numbers use `vi-VN` or `en-US`.
- **Advisors.** Twelve present-day roles: Economy & Investment, Population & Labour, Energy & Resources, Infrastructure & Transport, Education & Science, Health, Culture & Tourism, Environment & Climate, Trade & Exports, Business climate (PCI), Defence & Maritime Security, Data Analyst. Marks are flat rounded squares, not medallions.
- **Look.** A separate shell, not a recolour of the upstream bar. A dark left rail holds search, equal 72px lens tiles and a 2×2 tool grid. The header is only the vnciv wordmark and the language switch. National figures are four equal KPI cards along the bottom. The province card is a full-height slide-over, and on a phone it is a bottom sheet that sits above the bar (safe-area insets included). The legend is its own card. Type is self-hosted Be Vietnam Pro, and only the sizes 12, 14, 16, 22 and 32. National views use flat hex colours. Province borders are white and the 34 current names are the primary labels. Towns that still use a pre-merger province name are not labelled until the map is close.
- **Province names.** The map uses the current NSO names. Đồng Nai, Quảng Ninh and Bắc Ninh are centrally run cities (Resolutions 30, 36 and 39 of 2026). The province panel cites the resolution.
- **Lenses.** Province lenses show the published yearbook figure (density, urban share, growth, fertility, life expectancy, net migration, GRDP per person, income, poverty, HDI, unemployment, trained labour, productivity, FDI capital, firms per 1,000 people, rice, fishery, forest cover, pupils per teacher, public doctors per 10,000, health insurance, hygienic water, national heritages, travel-agency revenue, internet). PCI is the nine sub-indices plus the ranking group. There is no overall PCI score because the workbook has no such column.
- **Boundaries.** The 34 outlines are the geoBoundaries ADM1 polygons dissolved with `tests/fixtures/province_map_63_34.csv`. The HDX COD-AB link returned 403 and is not a dependency.

## Added / Thêm

- Four urban-art profiles give Hà Nội clay roofs and compact towers, TP.HCM a taller glass skyline, Hải Phòng low industrial roofs, and Đà Nẵng pale façades and slender towers. Beyond the city centre, towers are confined to nearby, connected built-up land.
- The Roads layer highlights Vành đai 3 segments in Hà Nội and TP.HCM mapped as open in the November 27, 2026 OpenStreetMap extract. Those sections follow the base map’s hex grid. The layer can show construction as a dashed line once dated evidence and geometry are available.

- National defence panel (`web/data/defense.json`): World Bank `MS.MIL.XPND.GD.ZS`, `MS.MIL.XPND.CD` and `MS.MIL.TOTL.P1` (personnel year 2020, the latest year in that series), and the Viet Nam row of SIPRI Milex 1949–2025 v1.2 (1995–2002 left blank, as in the workbook). The 2019 defence white paper is linked, not quoted.
- Parser `pipeline/sources/yearbook_text.py` for the yearbook appendix text, with tests that every table has 34 provinces, that additive totals match the national row within rounding, and that the Hà Nội / Hồ Chí Minh / Lai Châu samples match `tests/fixtures/lens_sources.csv`. Table PL 110 leaves natural forest blank when it is zero; the coverage rate is still the rightmost figure (Hưng Yên 1.5%, Đồng Tháp 1.2%).
- `scripts/linkcheck.py`, run in CI. A URL fails only when every request method fails.
- `wrangler.jsonc` for Cloudflare Workers Static Assets and `docs/DEPLOY.md`. Nothing here is deployed automatically.
- `web/404.html`, `web/sitemap.xml`, `web/robots.txt`.

## Removed from the interface / Bỏ khỏi giao diện

- Any view, toggle, tooltip or table of the 63 provinces from before 1 July 2025. Those codes remain only inside the dissolve.
- Census-2019 migration and the tree-cover-loss lens that existed only for those 63 provinces.
- Court-style advisor titles and medallions.
- Elections, government rankings other than PCI, and a religion lens.
- Provincial energy lenses. The electricity workbook did not answer, so no energy total is shown or invented. Plants already on the resource layer stay.
- A military-region layer, bases, weapons imagery and power rankings.
- A peacekeeping headcount. The monthly country file sits behind a browser check and was not read, so the panel shows no number and links the UN pages.
- The upstream Pages deploy is not the production target. Production is the Workers static site named in `wrangler.jsonc`.

## Lens count / Số lớp

39 map lenses: 25 yearbook, 9 PCI sub-indices, 1 PCI ranking group, 4 hex layers (population, land cover, elevation, typhoons). Plus the national defence panel, which is not a lens.

## Responsive polish / Tinh chỉnh giao diện

- **Typography / Kiểu chữ.** SVN-Product Sans replaces Be Vietnam Pro. The four supplied faces are self-hosted as WOFF2, and the regular face is preloaded. The map waits for the fonts before measuring or drawing text. Province labels use the shared size scale and show full names as space permits.
- **Navigation / Điều hướng.** The search field moves into the header on phones and tablets and retains its translated hint and magnifier. The bottom toolbar uses equal touch targets and snaps as it scrolls. On desktop, the active thematic lens has its own visual treatment and the layer menu reports the toggle count through its accessible label. The capital marker is a simple diamond.
- **Cards / Thẻ.** KPI cards, legend controls and province rows use consistent spacing. In the mobile province sheet, a metric label takes the full row, with the province value below it and the national comparison aligned to the right. The header and toolbar account for device safe areas.
- **Cross-border rivers / Sông xuyên biên giới.** An optional map layer highlights the Red River (including the Đà tributary) and the Lancang–Mekong system. Its overview sketches the upstream paths and explains their relationship to Vietnam's deltas. The traces are generalized from the existing Natural Earth source.

## Brand and map guidance / Nhận diện và hướng dẫn

- **Identity.** A route-in-a-hex mark, a navy and lime shell and matching Vietnamese and English social cards. Myriad Pro is preferred when installed, with the existing Vietnamese-capable font available on every device.
- **Map guide and controls.** A six-step guide is available from the toolbar. The animation menu and timeline now occupy separate viewport panels on desktop and mobile.
- **City selection and comparisons.** Whole-city banners open the full city statistics and frame its boundaries. Province comparisons label the year of the national benchmark and show both endpoints of population growth.
- **Reports, advisors and sharing / Báo cáo, cố vấn và chia sẻ.** National reports use higher-contrast text, charts and controls. The economy report names the sum of provincial GRDPs, and each province comparison shows its benchmark year. Advisor tabs pair role icons with short labels. The share menu previews the same localized brand banner as the link metadata.
- **Crop production / Sản lượng nông sản.** A national report shows preliminary 2025 harvest figures for ten selected crop groups in thousand tonnes, citing yearbook tables 190 and 221. It ranks provinces by rice harvest and links to the rice map.
- **Provincial crop production / Sản lượng nông sản cấp tỉnh.** Each province panel lists the same ten crops and shows available 2025 figures from appendix tables 79, 91, 95, 97 and 100. The table labels unavailable values.
- **Terrain illustrations / Hình ảnh địa hình.** The Terrain view adds forests, plains, fields and modelled urban blocks at regional zoom. The Ports & airports switch controls the mapped hub outlines and port illustrations. Port illustrations use the existing OpenStreetMap areas.
- **Terrain detail / Chi tiết địa hình.** Forest colours and silhouettes follow the published cover classes. Lowland tints and five field patterns distinguish lowlands of the Red River and Mekong deltas, the central coast, hillside farming and other cropland. The map guide explains the illustrative patterns.
- **Notable places / Địa điểm nổi bật.** Six illustrated landmarks in Hà Nội, Hồ Chí Minh City and Thanh Hóa appear as pins at regional zoom and as original fixed-angle 3D renders at closer Terrain zoom. Search and province or city cards open the bilingual information panels, which have sources and direct share links. The editable Blender models are in `assets/landmarks/`.
- **Landmark atlas / Bộ địa điểm toàn quốc.** The atlas expands to 128 places across all 34 provinces and cities, with three to six per province. Province and town cards show a gallery of original low-poly 3D illustrations. Each picture opens the location on the map and its bilingual detail panel. The map positions are approximate.
- **Hang Pagoda / Chùa Hang Châu Đốc.** A dedicated model shows the tiled halls, stone terraces and stairs on Núi Sam. When you open a landmark at close zoom, its model now appears with the active data layer.
- **Transport / Giao thông.** Optional layers add 3D illustrations for the 22 mapped passenger airports and 19 stations along the North–South railway. Domestic connections use separate controls for Vietnam Airlines, Vietjet and Vietravel Airlines. Train markers follow a simplified rail path and use timetable interpolation. The Đà Nẵng demo labels its illustrative routes and times.
- **Transport catalog / Danh mục giao thông.** The map now lists 26 civil airports and 200 stations, with 138 station positions supported by anchors or chainage. An archive view replays 52 train timetables compiled in September 2026. The importer validates dated schedules and accepts domestic flights from additional carriers. The airport province codes for Nội Bài and Cần Thơ were corrected in the infrastructure data.
- **Air route view / Giao diện đường bay.** The selected route connects two airports directly and shows its direction, carrier and endpoint codes. Separate airline layers keep overlapping services distinguishable. On phones, selecting a route collapses the sidebar, and either endpoint card reopens the route details.
- **Airport connections / Tuyến đến và đi.** Tapping an airport immediately frames connections for the three featured carriers. Arrows show the available directions. The compact airport card opens the arrivals, departures and filters. A labeled OpenFlights archive contains 118 nonstop directional connections across 19 Vietnamese airports through June 2014.
- **Area profiles / Hồ sơ thống kê.** The country overview and the 34 province profiles surface the 35 province-level indicators. The country profile includes 24 national yearbook indicators and published GDP by economic sector. Provincial ranges have their own labels, and the crop table distinguishes national-only figures from gaps in provincial tables.
