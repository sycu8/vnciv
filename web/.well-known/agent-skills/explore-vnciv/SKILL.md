---
name: explore-vnciv
description: Look up Vietnam's provinces, cities and national statistics in the VNciv public atlas and cite their sources.
---

# Explore VNciv

Use this skill when a question involves an administrative unit or a figure published in the VNciv atlas.

1. Search the public list at `GET /api/v1/provinces?q=Ha+Noi` on `https://vnciv.orangecloud.vn`. Omit the query for all current provinces and centrally governed cities. Use the returned two-digit code instead of guessing one.
2. Use `GET /api/v1/provinces/{code}` for the profile and `GET /api/v1/national` for Vietnam's national figures. If you are connected by MCP, the corresponding tools are `find_provinces`, `get_province`, and `get_national_profile`.
3. Include the source and year in the answer. Use the national indicator year and province-specific years when provided. Compare figures only when their unit, scope, and year agree. Preserve missing values.
4. Link the returned `mapUrl` and consult `sourcesUrl` for the bibliography. Follow the site's published content usage preferences.

The API reference is at `/docs/api/`. The published datasets are snapshots from their named sources.
