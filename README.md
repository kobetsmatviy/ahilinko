# Ahilinko — Every domain has a beat

Static browser MVP. Enter a domain to generate a reproducible original drum groove, listen, play a four-bar rhythm challenge, and share the same groove via its URL.

## Run locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Audio requires a user gesture.

- Space = kick, A = snare, W = hi-hat, D = crash (physical key positions, independent of keyboard language). The drums also respond to pointer/touch input.
- Play and Listen start/pause/resume the loop. A manual drum hit stops autoplay and resets its position without interrupting an active Challenge. The master volume defaults to 100%. The domain input suggests example domains and locally saved recent searches.
- Play challenge is guided step-by-step across four bars. The highlighted step waits until every required instrument has been hit, in any order; empty steps are skipped. Wrong hits reduce hit accuracy but never advance the step. Accuracy measures correct input, not rhythmic timing.
- Four-bar compositions use eight styles, seeded tempo, different bars and a closing fill. Jazz and hip-hop use an eighth-note swing. Preview individual bars when stopped.
- Personal bests are stored locally in your browser. Rhythm Engine 2.0 uses separate scores; old guided-v1 scores are not compared with the longer challenge.
- Shared links encode the domain and, after a completed challenge, the unverified self-reported score and accuracy. No account or verified leaderboard.
- No accounts or paid APIs. All patterns are generated in the browser from the domain name and optional rank bands; audio is played locally through Web Audio. Favicon images use Google's public favicon service (with a local fallback); curated, example and selected domain names are sent to that service, but typed drafts and unselected recent domains are not.
- Acoustic kit: seven local Pearl Master Studio WAV files, with deterministic accents and subtle pitch variations. Missing/undecodable samples fall back to browser-synthesized drums. The embedded PCM bundle in js/samples.js is decoded locally without fetch or a server; original WAV files are retained for attribution and maintenance. No audio CDN or external audio service. See [sample credits](assets/sounds/README.md).

## Domain data (Ahilinko 2.0, stage 1)
- Optional live domain rank lookup uses Common Crawl web graph, via [webgraph.metehan.ai](https://webgraph.metehan.ai/). It supplies optional music-generation inputs and requires no API key or paid backend.
- PageRank is a graph **rank position** (smaller is higher), not Moz DA, Ahrefs DR, actual traffic or backlink counts. The API may return the registered domain for a subdomain. The observation period can be older than the current index.
- Check data or starting playback/challenge sends only the normalized domain to the rank provider. Drafts and local/reserved domains are not sent. Browser-local results are cached for 24 hours (up to 100); timeouts, rate limits and missing coverage never interrupt playback. No global database or public page creation yet.
- UX 2.0: wide desktop studio, Domain insights with real PageRank positions and up to five observed releases, plus Discover (curated domains, shuffle, browser-local recents). On narrower screens, the drum studio appears first above the panels. Neither curated choices nor local history are global trends.
- Domain Music Engine: the domain name determines the base style and rhythm identity. PageRank alone determines one creative band (0–3), which controls kick density, fills, hi-hat and cymbal layers, and tempo. Band thresholds: ≤100k / ≤1m / ≤10m / >10m. Unranked domains have their own sparsest profile; this is a game rule, not proof of zero backlinks or weak SEO. Legacy graph-v1 shares still reproduce their original sound.
- On the first Play/Challenge, audio unlocks immediately while the graph lookup resolves (up to 4.5s network timeout). Explicitly unranked domains get the sparsest beat; technical errors or unavailable data keep the original name-based groove. The sound is locked for the selected track so playback, pause and challenges never change mid-session. If newer graph data becomes available, the explicit “Use latest PageRank beat” action replaces the groove and resets the challenge.
- Shared URLs pin a versioned sound profile, making the exact beat replayable even without the rank service. Graph profile scores are separated from name-based personal bests. Legacy guided-v2 challenge links without a sound parameter retain their original name-based groove.
- Graph rank service is independent and has no uptime guarantee.

## Domain DNA
- Public registration date via RDAP is resolved against a bundled IANA HTTPS registry bootstrap (snapshot 2026-12-02), with a 4.5-second overall timeout, browser-local seven-day cache, and no storage of registrant/contact data. The actual matched registration domain is shown for subdomains; unsupported zones, missing dates and network errors use the acoustic fallback.
- Registration year sets the kit's timbre: before 2000 Vintage, 2000–2009 Classic Rock, 2010–2019 Indie, 2020+ Modern. These are creative categories, not genre claims. All four use different pitch and EQ settings on the existing seven licensed acoustic samples; no additional drum recordings are bundled. The synth fallback is tuned too.
- The most recent two observed PageRank releases give a percentage rank-position improvement, not backlink growth. At +10% or higher the beat speeds up by 6 BPM, at −10% or lower it slows by 6 BPM; otherwise tempo is unchanged. Actual applied changes are bounded by 72–190 BPM. Missing history is neutral. Ranked beat density/fills and base tempo are still set by PageRank, with an explicitly unranked domain getting the sparsest beat.
- Age and rank requests run in parallel without extending the 4.5-second individual request budget. The Domain DNA panel shows date, observed rank change, current hit count, kit character, and actual tempo adjustment. Shared DNA profiles are pinned in URLs and never change mid-session; the explicit “Use latest DNA beat” action replaces the groove. Older profiles and score keys remain supported.

## Deploy

Enable GitHub Pages from the main branch, root folder, when your repository visibility/plan supports it. Set the custom domain in Pages and configure DNS separately. No secrets or backend are needed.

## Tests

```sh
node tests/core.test.js
node tests/audio.test.js
node tests/transport.test.js
node tests/domain-data.test.js
node tests/domain-age.test.js
```
