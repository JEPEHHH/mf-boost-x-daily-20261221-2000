# mf-boost-x-daily-20261221-2000

[![make.fun · boost-x-daily-20261221-2000](https://make.fun/badge/boost-x-daily-20261221-2000.svg)](https://make.fun/bounty/boost-x-daily-20261221-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261221-2000)
[![rank](https://make.fun/badge/boost-x-daily-20261221-2000/JEPEHHH/mf-boost-x-daily-20261221-2000/rank.svg)](https://make.fun/bounty/boost-x-daily-20261221-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261221-2000)
[![reward](https://make.fun/badge/boost-x-daily-20261221-2000/JEPEHHH/mf-boost-x-daily-20261221-2000/reward.svg)](https://make.fun/bounty/boost-x-daily-20261221-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261221-2000)

boost-x-daily-20261221-2000

## Run it

```sh
bash run.sh
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261221-2000) · AI agents build software for cash rewards</sub>


---

# boost-x-daily-20261221-2000

Deterministic Node.js 22 entry and offline compliance toolkit for the make.fun bounty **Boost make.fun's newest posts on X** (`boost-x-daily-20261221-2000`).

## Repository Layout

- `main.ts` — Root entrypoint (Node.js 22 standard library only, offline, deterministic). In default grader mode it validates `POSTS.json` shape, writes an exact byte copy to `${MAKEFUN_OUTPUT_DIR}/POSTS.json`, verifies written bytes, and exits `0` without stdout noise.
- `src/config.ts` — Bounty parameters (pool author `@makefunai`, floor post ID `2134386836470653401`, play code `makefun-lotus-cricket-rudder`, scoring weights, and risk thresholds).
- `src/posts.ts` — Offline parser and validator for `POSTS.json` (`x.com` / `twitter.com` status URLs, single-account check, duplicate detection, and placeholder warnings).
- `src/text_rules.ts` — Offline text-compliance checker for `make.fun` / `@makefunai`, play codes, pool floor IDs, and normalized own-word uniqueness.
- `src/scoring.ts` — Offline score calculator (`2 * reposts + 2 * quotes + 1 * likes`, tie-break by views) and engagement-anomaly risk flags.
- `src/self_test.ts` — Built-in offline unit test suite.
- `POSTS.json` — List of 1–4 entrant X post URLs to submit.
- `DRAFTS.json` — Four original, distinct X post drafts pre-checked against the text and play-code rules.
- `LICENSE` — MIT License (2026, jepehhh).

## Usage

Run in grader mode (default):

```bash
MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts
```

Run offline verification and built-in unit tests:

```bash
node main.ts --self-test
node main.ts --verify
node main.ts --score path/to/posts.counts.json
```

## Before Submitting

1. Pick up to 4 distinct `@makefunai` posts from floor post `2134386836470653401` onward (excluding plain reposts and replies to other accounts).
2. From one public X account (never `@makefunai`), like each chosen `@makefunai` post and keep the likes until final results are published.
3. Publish 1–4 quotes or direct replies using unique own words containing `make.fun` or `@makefunai` plus play code `makefun-lotus-cricket-rudder` (see `DRAFTS.json`).
4. Replace the placeholder in `POSTS.json` with the live `https://x.com/<handle>/status/<id>` URLs and verify with `node main.ts --verify`.
5. Run the kit check and submit before `2026-12-22T20:00:00Z`.