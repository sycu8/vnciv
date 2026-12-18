---
name: explore-vnciv
description: Look up Vietnam's provinces, cities and national statistics in the VNciv public atlas and cite their sources.
---

# Explore VNciv

Use this skill when a question involves an administrative unit or a figure published in the VNciv atlas.

1. Search the public list at `GET /api/v1/provinces?q=Ha+Noi` on `https://vnciv.orangecloud.vn`. Omit the query for all current provinces and centrally governed cities. Use the returned two-digit code instead of guessing one.
2. Use `GET /api/v1/provinces/{code}` for the profile and `GET /api/v1/national` for Vietnam's national figures. If you are connected by MCP, the corresponding tools are `find_provinces`, `get_province`, and `get_national_profile`.
3. Include the source and year in the answer. Use the national indicator year and province-specific years when provided. Compare figures only when their unit, scope, and year agree. Preserve missing values.
4. Link the returned `mapUrl` and consult `sourcesUrl` for the VNciv data release and attribution. Follow the site's published content usage preferences.

For a game or comparison, use `get_province_snapshot` with no arguments or `GET /api/v1/provinces/snapshot`. Only current codes are valid for lookups. For selected bilingual places, use `get_province_landmarks` with a code or `GET /api/v1/provinces/{code}/landmarks`. Check that records share a VNciv revision before combining them.

For strategy games, use `get_game_map` or `GET /api/v1/game-map` for all 34 regions. For one region use `get_province_game` with its code or `GET /api/v1/provinces/{code}/game`. Treat shared hex edges as approximate game adjacency only. Power and transport coverage is partial. Historical flight links through June 2014 cannot answer current schedule questions.

For annual comparisons from 2006 to 2026, use `get_annual_series` or `GET /api/v1/annual?code=VN`. Use current codes for regions. Keep nulls as gaps. For the separate 2006 and 2007 territories, consult `annual.preTransfer` from `get_history`. Treat 2025 as preliminary and 2026 as partial.

The VNciv Data Platform guides are at `/docs/api/` (English) and `/docs/api/vi/` (Tiếng Việt). The published datasets are snapshots from their named sources.
