# Implementation Plan: boost-x-daily-20261221-2000

## Objective

Deliver a clean, offline, zero-dependency Node.js 22 repository for the `boost-x-daily-20261221-2000` competition (`program/v1`), providing deterministic `POSTS.json` export alongside offline rule validation and ready-to-adapt X post drafts.

## Milestones

1. **Core Offline Modules & Entrypoint v1**
   - Define competition parameters in `src/config.ts`.
   - Implement `POSTS.json` URL/shape auditing in `src/posts.ts`, post-text deduplication and compliance checks in `src/text_rules.ts`, and FxTwitter count scoring in `src/scoring.ts`.
   - Write deterministic `main.ts` v1 exporting `POSTS.json` to `${MAKEFUN_OUTPUT_DIR}/POSTS.json` and verify byte-identical execution across two runs.
2. **Offline Verification CLI, Tests & Drafts (Entrypoint Revision 2)**
   - Add `src/self_test.ts` covering URL parsing, single-account rules, brand/mention matching, normalized word uniqueness, floor post ID checks, and scoring.
   - Add four original drafts in `DRAFTS.json` carrying `@makefunai`, `make.fun`, and play code `makefun-lotus-cricket-rudder`.
   - Extend `main.ts` with `--verify` and `--self-test` modes.
3. **Hardening, Licensing & Documentation (Entrypoint Revision 3)**
   - Add post-write byte verification, same-path guard, safe error handling, and `--score` offline projection to `main.ts`.
   - Update `LICENSE` (MIT, 2026, jepehhh) and write concise documentation in `README.md`.
4. **Final Verification & Gate Audit**
   - Execute `main.ts` twice in default mode and confirm identical SHA-256 hashes and exit code `0`.
   - Confirm self-tests, verification report, line-authorship ratio (>= 45%), and kit pre-submit checks.
