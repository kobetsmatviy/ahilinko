# Ahilinko — Every domain has a beat

Free browser drum game: enter a domain to generate its reproducible original four-bar groove, listen or challenge yourself for 60 seconds.

## Run locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Audio requires a user gesture.

- Space = kick, A = snare, W = hi-hat, D = crash; physical key positions are independent of keyboard language. Pointer and touch work too.
- Listen in the domain picker starts/pauses/resumes the loop. Play starts or stops the 60-second challenge. Manual hits stop autoplay; they do not stop a running challenge. Master volume is 100%.
- Each domain gets a full four-bar groove, style, tempo, swing where applicable, accents and closing fill, based **only on its normalized name**. There are no live SEO or RDAP requests. Legacy profile functions are retained for regression tests, not used by the website. Older challenge scores and sound parameters are not reused in the new game.
- 60s Challenge: hit every highlighted instrument (in any order for simultaneous notes). The pattern waits for the correct input and repeats after four bars. A correct input is +1, wrong input −1, final score floored at zero. The timer doesn't wait. Accuracy measures correct input, not musical timing. Only completed rounds save a personal best. Backgrounding the tab stops the round.
- Local personal records and recent domains stay in the current browser. Incoming legacy shared scores are marked unverified.
- Seven local Pearl Master Studio samples, with subtle variations and synth fallback. See [sample credits](assets/sounds/README.md).
- Favicon images are provided by Google's public favicon service. Selected and curated domain names are sent there; typed drafts and unselected recent domains are not.

## Global statistics (optional Worker + D1)

Without a configured API, global statistics display unavailable, not fabricated data. Local personal best and play count work. Discovery shows recent and most played domains in this browser.

With the API the left panel is global and never depends on the currently selected domain:
- Domains: distinct normalized public domain names with a recorded play.
- Players: distinct anonymous browser IDs across all domains, not verified people. Clearing storage or switching browsers can create a new ID.
- Total Plays: starting Listen or Challenge counts once; pause/resume and individual manual drum hits do not count.
- Top Players ranks up to 10 distinct anonymous browser IDs by total plays. The panel refreshes after a play and every minute while the tab is open. Country count and recent player aggregates remain available in the API but are not shown.
- Country comes from Cloudflare's request metadata, approximated from the network. New plays also record approximate city/region/timezone/network and coarse device type, OS, browser and language (not raw IP, raw UA or street address). Top Players lists anonymous browser IDs by play count without exposing the IDs: public fields are approximate country/city, gameplay totals and coarse metadata from the latest play (region, time zone, network provider, device type, OS, browser, language). Small groups may make an individual recognizable. No raw IP, raw UA, exact address or browser ID is exposed. Challenge completion is counted separately without uploading an individual score. Existing plays have no retroactive details. Unknown locations are excluded from country counts. No Google Analytics or Search Console integration.
- New and Popular show the newest distinct domains by their first recorded play (relative time) and the most played domains (total launch count, all time). Replaying a domain does not change its first-seen date. With no global API, they use explicitly marked browser-local data; old local records may lack a first-seen date.
- Personal best and sharing remain local. The earlier score-publishing UI is removed; legacy score API/tables remain for backwards compatibility. Rate limits are basic; automated input or multiple IDs can still distort counts.

### Setup and maintenance

The site remains static on GitHub Pages. Deploy the optional Worker in your own Cloudflare account with a D1 database. Keep the free plan/quotas in mind. Do not put account tokens in the frontend.

```sh
cd worker
npx wrangler d1 create ahilinko-stats
# Set the returned database ID in wrangler.toml.
npx wrangler d1 execute ahilinko-stats --remote --file=schema.sql
npx wrangler deploy
```

For a database already initialized using the previous schema, apply `worker/migrate-v2.sql` exactly once before reapplying `schema.sql`. Old plays keep unknown country; global aggregates backfill from recorded data. A fresh database only needs `schema.sql`. For an existing v2 database, execute `worker/migrate-v3.sql` (safe to repeat) before deploying the updated `worker/dashboard.mjs`.

The production Worker and D1 were provisioned manually via the Cloudflare dashboard. The production endpoint is configured in `js/stats-config.js`; the database ID is in `worker/wrangler.toml`. The owner confirmed that `/stats` returned the expected initial JSON. The default origin allowlist covers ahilinko.com, www.ahilinko.com and kobetsmatviy.github.io. If local HTTP testing is needed, use a separate development Worker/config. Never expose credentials. The deployed site and live write path still need an end-to-end test.

## Domain pages and SEO

On the homepage, `GET /random` selects one unique domain uniformly from the complete recorded D1 domain history. Selection does not count as a play or start audio. Explicit domain links remain unchanged; an empty or unavailable API falls back to ahilinko.com.

Every domain can be shared instantly through `?domain=...`. To avoid indexing thousands of unplayed, near-identical pages, static indexable pages are generated only after at least five unique browser IDs and ten recorded plays. This is an initial editorial threshold, not a guarantee of search rankings.

```sh
node scripts/build-domain-pages.mjs https://YOUR-WORKER.workers.dev
```

The script produces `domain/<domain>/index.html`, `domains/index.html` and `sitemap.xml` using real catalog data and domain-specific genre, tempo and recorded activity. Review changes before committing. The generator doesn't publish, delete stale pages or schedule itself; periodic generation/cleanup can be added once the service is connected. No pages are created if the catalog is empty.

## Tests

```sh
for f in tests/*.test.js tests/*.test.mjs; do node "$f" || exit 1; done
python3 tests/schema.test.py
```
