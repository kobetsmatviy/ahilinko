# Ahilinko — Every domain has a beat

Static browser MVP. Enter a domain to generate a reproducible original drum groove, listen, play a two-bar rhythm challenge, and share the same groove via its URL.

## Run locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Audio requires a user gesture.

- Space = kick, A = snare, D = hi-hat, W = crash (physical key positions, independent of keyboard language). The drums also respond to pointer/touch input.
- Generate starts playback; Listen toggles the loop.
- Play challenge gives four count-in beats and two bars. The timing score is for browser input, not a measure of actual drumming ability.
- Personal bests are stored locally in your browser.
- Shared links encode the domain and, after a completed challenge, the unverified self-reported score and accuracy. No account or verified leaderboard.
- No live SEO metrics, remote requests, accounts or APIs. All patterns and audio are generated in the browser.
- No third-party samples or dependencies.

## Deploy

Enable GitHub Pages from the main branch, root folder, when your repository visibility/plan supports it. Set the custom domain in Pages and configure DNS separately. No secrets or backend are needed.

## Tests

```sh
node tests/core.test.js
```
