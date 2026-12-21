# Ahilinko — Every domain has a beat

Free browser drum game: enter a domain to generate its reproducible original four-bar groove, listen, challenge yourself for 60 seconds, and share the result.

## Run locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Audio requires a user gesture.

- Space = kick, A = snare, W = hi-hat, D = crash; physical key positions are independent of keyboard language. Pointer and touch work too.
- Play and Listen start/pause/resume the loop. Manual hits stop autoplay; they do not stop a running challenge. Master volume is 100%.
- Each domain gets a full four-bar groove, style, tempo, swing where applicable, accents and closing fill, based **only on its normalized name**. There are no live SEO or RDAP requests. Legacy profile functions are retained for regression tests, not used by the website. Older challenge scores and sound parameters are not reused in the new game.
- 60s Challenge: hit every highlighted instrument (in any order for simultaneous notes). The pattern waits for the correct input and repeats after four bars. A correct input is +1, wrong input −1, final score floored at zero. The timer doesn't wait. Accuracy measures correct input, not musical timing. Only completed rounds save a personal best. Backgrounding the tab stops the round.
- Local personal records and recent domains stay in the current browser. Shared scores are marked unverified.
- Seven local Pearl Master Studio samples, with subtle variations and synth fallback. See [sample credits](assets/sounds/README.md).
- Favicon images are provided by Google's public favicon service. Selected and curated domain names are sent there; typed drafts and unselected recent domains are not.

## Global statistics (optional Worker + D1)

Without a configured API, global statistics display unavailable, not fabricated data. Local personal best and play count work. Discovery is curated plus browser-local recent domains.

With the API:
- Rank: position by number of unique browser IDs per domain (ties share rank); no position delta.
- Unique Players: distinct anonymous IDs in this browser storage, not verified people; clearing storage or switching browsers may create a new ID.
- Total Plays: count of started Listen or Challenge sessions; pause/resume does not increase the count. Device ID and normalized domain are sent on play.
- World Record: highest voluntarily published completed 60-second score for that domain.
- Top 5 Players: each browser ID's highest submitted score, optional self-reported country and city; no user names, no public device IDs, no IP-based location collection by the app. Location is explicitly optional and public.
- Recent local domains are not shared unless played. Global Trending uses unique players first over seven days; New uses first recorded play.
- Server recomputes score from input events, checks session duration and applies basic throttling. This isn't cheat-proof; automated input or multiple IDs can manipulate scores.

### Setup (not deployed by this repository)

The site remains static on GitHub Pages. Deploy the optional Worker in your own Cloudflare account with a D1 database. Keep the free plan/quotas in mind. Do not put account tokens in the frontend.

```sh
cd worker
npx wrangler d1 create ahilinko-stats
# Set the returned database ID in wrangler.toml.
npx wrangler d1 execute ahilinko-stats --remote --file=schema.sql
npx wrangler deploy
```

Copy the deployed HTTPS Worker URL into `js/stats-config.js` / `apiBase`. Adjust `ALLOWED_ORIGINS` in the Worker if hosting elsewhere. If local HTTP testing is needed, use a separate development Worker/config. Never expose credentials. Production DB and endpoints have not been provisioned or verified against Cloudflare here.

## Domain pages and SEO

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
