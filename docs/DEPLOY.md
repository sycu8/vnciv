# Deploy VNciv

Production is the `vnciv` Cloudflare Worker on `https://vnciv.orangecloud.vn`. Static files from `web/` serve the map and discovery documents. `worker.mjs` handles the public atlas API, MCP requests and discovery aliases using only the `ASSETS` binding. The static site uses `web/404.html` for missing pages.

`wrangler.jsonc` sets `routes[].custom_domain: true` for `vnciv.orangecloud.vn`. Cloudflare creates the DNS record and the certificate when the hostname does not already have a CNAME. Do not deploy this Worker onto any other name. Do not change the Worker `ganh-muu-sinh`.

This repository does not deploy. After the owner says so:

```bash
npx wrangler deploy
```

Read the API token from a file. Do not print it and do not commit it.

```bash
npx wrangler deploy
# token: $(cat /workspace/secrets/...)  — never echo the token
```

Before that deploy, run:

```bash
uv run python -m unittest discover -s tests
node --test tests/*.test.mjs
uv run python -m pipeline check
uv run python scripts/linkcheck.py
```

`pipeline check` fails the build when a translation is missing, when blocked court language appears under `web/`, or when `web/` exceeds 20,000 files or a single file exceeds 25 MiB.

Limits (Workers Static Assets, checked 29 November 2026): 20,000 files on the Free plan, 100,000 on Paid, 25 MiB per file.

No cron in this edition. Data is rebuilt and committed, then deployed as static files.

## VNciv data release

Wrangler runs `node scripts/build-atlas.mjs` before bundling. The builder projects approved metrics and bilingual landmarks into `dist/atlas.json` and checks the 34 current and 63 former province codes. Run it manually before bundling outside Wrangler. A failed build must stop the release. The generated file is part of the Worker bundle, outside the public static assets. The two public data interfaces return a common revision. The interactive map retains its public assets and credits.

## Agent discovery

The API documentation lives at `/docs/api/`. Start Wrangler for a local preview of APIs and discovery headers.

```bash
npx --yes wrangler@4.169.1 dev
```

`scripts/publish_dns_aid.py` uses Cloudflare credentials with Zone Read and DNS Edit to publish two ServiceMode SVCB pointers under `vnciv.orangecloud.vn`. It preserves existing conflicting records and checks whether the public resolver authenticated the records with DNSSEC. DNSSEC must be active on the authoritative zone and its DS must be published at the parent before validation will succeed.
