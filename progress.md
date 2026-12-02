# Session Progress Log

## Current State

**Last Updated:** 2026-12-02 (Asia/Taipei)
**Active Feature:** none — existing data refresh and both new statistics modules complete

## Status

### What's Done

- [x] Created the Taipei 1999 Vite React app with Leaflet map, dashboard, filters, bilingual UI, PWA files, and data conversion scripts.
- [x] Downloaded and converted Open1999 data into privacy-preserving public JSON.
- [x] Created a minimal agent harness: `AGENTS.md`, `feature_list.json`, `progress.md`, `init.sh`, and `session-handoff.md`.
- [x] Added regression tests for malformed dates, invalid times, address masking, aggregation, and duplicate case IDs.
- [x] Added GitHub Pages workflow and Vite Pages base-path handling.
- [x] Refreshed Taipei Open Data resources and regenerated public JSON.
- [x] Added Taipei streetlight repair ingestion, summary generation, and a district-level Leaflet dashboard module.
- [x] Downloaded official streetlight repair CSV resources and deduplicated them against the user-provided sample CSVs.
- [x] Fixed missing Leaflet base map tiles on GitHub Pages by replacing the failing OSM tile endpoint with CARTO light tiles in both map components.
- [x] Added Taipei City Government construction audit ingestion, summary generation, and a no-map public-works oversight dashboard module.
- [x] Downloaded 17 official quarterly construction audit CSV resources and converted 718 records.
- [x] Added Taipei construction stop/resume work ingestion, summary generation, and a no-map labor-safety oversight dashboard module.
- [x] Downloaded the official stop/resume work CSV and deduplicated it against the uploaded `11005-11504.csv` sample.
- [x] Added dependency bootstrap and a Windows PowerShell startup path via `init.ps1`; retained the Bash path in `init.sh`.
- [x] Kept `npm test` and `npm run build` as separate fail-fast startup checks so their existing proven behavior is unchanged.
- [x] Validated the harness structure at 100/100 and verified 27 tests plus the production build after `npm ci`.
- [x] Replaced unauthenticated CARTO raster tiles with official OpenStreetMap tiles to remove the API-key-required watermark while keeping visible OSM attribution.
- [x] Audited Chinese-mode display across the base 1999, streetlight, construction audit, and stop/resume modules.
- [x] Localized visible UI fallbacks, popup headings, construction `PCM` labels, `k NTD` amount output, ISO dates/months/quarters/hours, and streetlight district-status tokens.
- [x] Added `tests/i18n.test.ts`; the full suite now passes 30 tests and the production build passes.
- [x] Split project documentation into English `README.md` and Traditional Chinese `README-zh.md`, keeping setup, data, privacy, module, map, deployment, and limitation guidance aligned.
- [x] Versioned the service-worker cache and added network-first refresh behavior so deployed JavaScript and map-source changes are not hidden behind stale PWA content.
- [x] Made service-worker activation claim and reload controlled windows once, so the first deployment update replaces the old map bundle without requiring a manual hard refresh.
- [x] Audited all four module filter predicates and fixed the three newer modules so summary cards, charts, top values, maps, tables, and keyword counts all use filtered records.
- [x] Moved filtering predicates to browser-safe `src/lib/filtering.ts` and added combined-filter plus filtered-summary regression tests; the full suite now passes 34 tests and the production build passes.

### What's In Progress

- [x] API-key-free map tile verification.
  - Details: both Leaflet map components use `https://tile.openstreetmap.org/{z}/{x}/{y}.png`; tests and production build passed.
  - Blockers: none.

### What's Next

1. Pick the next unfinished feature, or add a narrowly scoped feature entry if all current features remain done.
2. Run `./init.sh` from Bash or `./init.ps1` from Windows PowerShell before editing.

## Blockers / Risks

- [ ] GitHub Pages must be enabled in the repository settings for Actions-based Pages deployment.
- [ ] Public JSON is capped to the latest 150,000 sanitized records for browser performance; raw CSVs remain local under `data/raw/open1999/`.
- [ ] Local `npm run dev` currently fails under Node 20.2.0 because Vite expects `crypto.hash`; build/static verification passed. Use Node 22 or a supported Node 20 patch release for the dev server.
- [ ] Streetlight public JSON is large (`public/data/streetlight-repairs.json` is about 56 MB) because it includes historical table rows; the summary JSON is much smaller for dashboard views.
- [ ] Construction audit records are formal audit records, not 1999 complaints, live project status, safety certification, contractor ranking, legal-liability findings, or public-safety warnings.
- [ ] Stop/resume work records are labor-inspection public records, not live construction status, current stop-work/resume status, exact site location, building safety judgment, contractor ranking, legal-liability findings, or public danger warnings.
- [ ] `npm ci` currently reports 3 dependency audit findings (1 low, 2 high); remediation was not included in this harness-only change.
- [ ] The restricted Codex sandbox returns `spawn EPERM` when `init.ps1` invokes Vitest through a nested PowerShell layer; top-level `npm.cmd test` and `npm.cmd run build` pass, and the wrapper now propagates failures correctly.
- [ ] The Codex browser runtime rejected localhost access due its usage/security limit; runtime tab-by-tab visual verification remains for a normal browser session.
- [ ] Existing deployed tabs may briefly reload once when the new service worker activates; subsequent app/data updates use network-first refresh with offline fallback.
- [ ] Browser visual verification remains environment-limited; automated predicate and aggregate coverage is complete.
- [ ] OpenStreetMap tile service is best-effort and subject to its tile usage policy; keep requests limited to interactive map viewing.

## Decisions Made

- **Use a dedicated Pages build script for project-relative assets**:
  - Context: GitHub Pages project sites serve assets under `/<repo>/`, while local dev and ordinary hosting should use `/`.
  - Alternatives considered: rely only on `GITHUB_PAGES=true`; rejected because `npm run build:pages` is easier to verify locally and mirrors the workflow command.
- **Render streetlight repairs as district-level service records**:
  - Context: the public dataset has no reliable coordinates and should not imply exact outage locations or real-time status.
  - Alternatives considered: exact markers/geocoding; rejected because it would create misleading precision and extra operational claims.
- **Use CARTO light tiles for Leaflet base maps**:
  - Context: GitHub Pages rendered markers but OSM tile images loaded with zero natural size, leaving a gray map background.
  - Alternatives considered: keep `*.tile.openstreetmap.org`; rejected because the tile endpoint failed while CARTO tiles loaded successfully.
- **Keep construction audits standalone and no-map**:
  - Context: the dataset has no official coordinates, addresses, roads, or reliable shared key with 1999 cases.
  - Alternatives considered: map markers and automatic 1999 joins; rejected because they would imply unsupported location precision or causation.
- **Keep stop/resume work standalone and no-map**:
  - Context: the dataset has no official coordinates, addresses, roads, or reliable shared key with 1999 cases.
  - Alternatives considered: map markers and automatic 1999 joins; rejected because they would imply unsupported current-site status, location precision, or causation.
- **Keep the existing verification checks explicit across platforms**:
  - Context: the existing Bash startup script was not runnable in the Windows workspace, while the separate test/build commands already passed independently.
  - Alternatives considered: wrap both checks in a new npm script; rejected because nested/combined npm execution was unreliable in this sandbox.
- **Use official OpenStreetMap raster tiles without a provider watermark**:
  - Context: unauthenticated CARTO tiles began displaying an API-key-required watermark.
  - Alternatives considered: remove the CARTO watermark with CSS; rejected because CARTO requires the mark for unauthenticated requests and prohibits obscuring it.

## Files Modified This Session

- `.github/workflows/deploy-pages.yml` - GitHub Pages deployment workflow.
- `package.json`, `vite.config.ts` - GitHub Pages base path.
- `src/lib/open1999.ts` - invalid time rejection and record deduplication.
- `scripts/convertOpen1999.ts` - duplicate case ID removal before public JSON output.
- `src/App.tsx` - empty dashboard top-group guard.
- `tests/open1999.test.ts` - regression coverage for invalid times and duplicates.
- `AGENTS.md`, `feature_list.json`, `progress.md`, `session-handoff.md`, `init.sh`, `init.ps1`, `package.json` - cross-platform agent harness startup and state.
- `src/hooks/useOpen1999Data.ts`, `src/main.tsx`, `public/sw.js` - GitHub Pages-safe data and service worker paths.
- `scripts/fetchStreetlightRepairs.ts`, `scripts/convertStreetlightRepairs.ts` - streetlight resource download and JSON conversion.
- `src/lib/streetlight.ts`, `src/types/streetlight.ts`, `src/hooks/useStreetlightData.ts`, `src/components/StreetlightRepairs.tsx` - streetlight parsing, types, data loading, and UI.
- `src/App.tsx`, `src/components/StreetlightRepairs.tsx` - Leaflet tile layer URL and attribution switched to CARTO light tiles.
- `tests/streetlight.test.ts` - streetlight parsing, classification, masking, and deduplication coverage.
- `public/data/streetlight-repairs.json`, `public/data/streetlight-repair-summary.json`, `public/data/service-records-summary.json` - generated streetlight outputs.
- `data/raw/streetlight-repairs/` - user-provided and fetched source CSVs.
- `scripts/fetchPublicWorksConstructionAuditRecords.ts`, `scripts/convertPublicWorksConstructionAuditRecords.ts` - construction audit fetch and conversion.
- `src/lib/constructionAudit.ts`, `src/types/constructionAudit.ts`, `src/hooks/useConstructionAuditData.ts`, `src/components/ConstructionAudits.tsx` - construction audit parsing, types, loading, and UI.
- `tests/constructionAudit.test.ts` - construction audit parser and dedupe coverage.
- `public/data/public-works-construction-audit-records.json`, `public/data/public-works-construction-audit-summary.json`, `public/data/public-works-construction-audit-latest.json`, `public/data/taipei-1999-dashboard-summary.json` - generated construction audit outputs.
- `data/raw/public-works-construction-audit-records/` - fetched construction audit CSV resources.
- `scripts/fetchConstructionStopResumeWorkRecords.ts`, `scripts/convertConstructionStopResumeWorkRecords.ts`, `scripts/buildConstructionStopResumeWorkSummary.ts` - stop/resume work fetch and conversion.
- `src/lib/stopResumeWork.ts`, `src/types/stopResumeWork.ts`, `src/hooks/useStopResumeWorkData.ts`, `src/components/StopResumeWork.tsx` - stop/resume parsing, types, loading, and UI.
- `tests/stopResumeWork.test.ts` - stop/resume parser, duration, classification, and dedupe coverage.
- `public/data/construction-stop-resume-work-records.json`, `public/data/construction-stop-resume-work-summary.json`, `public/data/construction-stop-resume-work-latest.json` - generated stop/resume outputs.
- `data/raw/construction-stop-resume-work-records/` - uploaded and fetched stop/resume CSV resources.

## Evidence of Completion

- [x] Tests pass: `./init.sh` ran `npm test` and passed 12 tests.
- [x] Type check/build clean: `./init.sh` ran `npm run build` and passed.
- [x] GitHub Pages build mode: `npm run build:pages` passed; `dist/index.html` uses `/taipei-1999-map/` paths.
- [x] Data refresh: `npm run fetch:data` completed; generated `150,000` public records from `123` CSV files / `122` upstream resources.
- [x] Pages data path: `dist` contains `dist/data/*.json`; bundled JS fetches `/taipei-1999-map/data/open1999-records.json`.
- [x] Streetlight fetch: `npm run data:fetch:streetlight` downloaded two official CSV resources from Taipei Open Data.
- [x] Streetlight conversion: `npm run data:convert:streetlight` generated `65,022` deduplicated records from four raw CSV files.
- [x] Streetlight tests: `npm test` passed `17` tests across `2` files.
- [x] Production builds: `npm run build` and `npm run build:pages` passed.
- [x] Browser smoke test: static `dist` served locally; streetlight tab rendered 12 district circles, 100 table rows, summary cards, disclaimers, and no console errors or horizontal overflow.
- [x] Map tile fix: static `dist` served locally; 1999 district, 1999 hotspot, and streetlight maps loaded CARTO tile images (`12/12` good tiles) with no console warnings.
- [x] Construction audit fetch: `npm run data:fetch:construction-audits -- --force` downloaded 17 official quarterly resources.
- [x] Construction audit conversion: `npm run data:convert:construction-audits` generated 718 records spanning 2022-01-12 to 2026-03-27.
- [x] Construction audit tests: `npm test` passed 22 tests across 3 files.
- [x] Stop/resume fetch: `npm run data:fetch:stop-resume-work` downloaded the official 1,043-row resource.
- [x] Stop/resume conversion: `npm run data:convert:stop-resume-work` generated 1,043 deduplicated records from 2 raw CSV files.
- [x] Stop/resume tests: `npm test` passed 27 tests across 4 files.
- [x] Harness validation: `node C:\Users\150592\.agents\skills\harness-creator\scripts\validate-harness.mjs --target D:\Practice\taipei-1999-map` scored 100/100.
- [x] Native verification: `npm.cmd ci`, `npm.cmd test`, and `npm.cmd run build` passed on Windows PowerShell.
- [x] Map tile source: both Leaflet components reference the official OSM tile URL and retain visible OSM contributor attribution.

## Notes for Next Session

Use `./init.sh` from Bash or `./init.ps1` from Windows PowerShell as the standard startup verification. Both bootstrap dependencies from `package-lock.json` when needed and run `npm test` followed by `npm run build`. Keep public UI display paths on `displayLocation`; do not expose `originalAddress` in React components.
For streetlight records, keep maps at district-bubble level unless a future source provides validated coordinates and product language is updated to avoid real-time outage or repair-performance claims.
For construction audit records, keep the module table/chart based unless a future official source provides validated location fields and a reliable key for linking to 1999 cases.
For stop/resume work records, missing resume/review dates are missing source fields only; do not label them as current stop-work status.
For map tiles, keep the visible OpenStreetMap attribution and use only interactive requests to `tile.openstreetmap.org`.
For Chinese mode, keep user-facing units and temporal values localized: construction amounts use `千元`, quarters use `年第N季`, months use `年N月`, and dates use `年N月N日`.
Keep `README.md` in English and update `README-zh.md` in parallel for user-facing project documentation changes.
When changing deployed app assets or generated data, preserve app-asset network-first refresh, content-versioned cache-first data, cache invalidation, and upgrade client refresh. Include generator/schema changes in the data fingerprint; never cache unversioned data as immutable.
When adding a module filter, derive every displayed aggregate from its filtered records and add a combined-filter regression test.


## 2026-10-02 — Faster static data loading (feat-016)

Implemented summary-first 1999/streetlight dashboards with unchanged initial table slices (300/100 records), compact build-time yearly partitions, and on-demand filtering. Default summaries describe all 150,000 / 65,022 records. Parsed datasets, downloads, and assembled selections are reused across tab switches. Extracted 1999 into `src/components/Open1999.tsx` while keeping its filter/map selections in `src/App.tsx`; other tabs no longer trigger 1999 computations.

Changed loading code in `src/hooks/`, cache/partition helpers in `src/lib/`, all four module components, the loading/error component, and dashboard loading styles. `scripts/buildRecordPartitions.ts` and `vite.config.ts` generate production/dev previews and partitions without tracking duplicate datasets. `public/sw.js` caches deployment-versioned data first, retains network-first app assets, removes bulk dataset precaching, and reloads existing clients only on upgrades. Updated both READMEs and the feature tracker. No new dependencies or backend migration.

Verification: 58 tests pass across 11 files, including request deduplication, parse-error cache bypass, worker upgrade/first-install behavior, partition completeness/order, selected-year fetching, early one-bound date filtering, and summary-first rendering. `npm run build:pages` passes TypeScript and Vite. Build manifests preserve every row; preview payloads are 144,320 bytes (1999) and 89,705 bytes (streetlight), uncompressed. Browser verified 1999/streetlight/audit default totals (150,000; 65,022; 718), stop/resume initial UI, streetlight 2024 count 20,666 and 2024/北投區 count 2,196, and construction 2026 count 30. A final reload after the retry/date-bound edge-case fixes was initially blocked by automatic approval review's usage limit. After the limit reset, reload succeeded; subsequent inspection and a fresh-tab smoke check timed out in the browser API. Final fixes are covered by regression tests, but final browser smoke testing remains incomplete. Standard final ./init.ps1 passed all 58 tests and npm run build; npm run build:pages also passed.

Remaining limits: first-time all-years filtering still downloads large history partitions and performs aggregation in the browser. This is expected; narrower year/date selections reduce transfer. Network performance on the public deployment and upgrade/offline behavior have not been measured live. Implementation is local; deployment requires publishing the commit through the existing GitHub Pages workflow.

## 2026-10-16 — Civic investigation decision support (feat-017)

Implemented the authorized Civic Service Decision Support v1.0 on codex/civic-decision-v1. Official catalogue/source acquisition verifies April–September 2026; older retained sources remain unauthenticated/unknown. Snapshot version 4f5529897a52311ae3b4984c93d624958a7c9180d86fe63e5de8bc1c4dbdf61f audits 129 files, 1,731,307 rows, 373,232 duplicates and 2,905 invalid rows. Original sources remain private in ignored civic-staged; published data contains only fixed district/month/item cells. Small, complementary and sparse-only-month suppression protects derived values and exports.

Delivered lazy bilingual module, exact category mapping, deterministic priority/capacity/sensitivity functions, JSON/CSV briefing, source-quality panel, privacy/runtime validation, and nested-data PWA fingerprinting. Preserved explorer previews/year partitions and all existing modules. No new dependencies or cross-repository modifications.

Verification: npm ci passed; ./init.ps1 passes 96 tests in 16 files plus TypeScript/Vite production build; build:pages passes; diff check passes. Browser inspected desktop/390px mobile Chinese and English, real default 12 eligible/5 selected/1334 represented records, capacity10=2608 and district filtering; JSON and CSV downloads verified. See docs/civic-decision-delivery.md for complete scenario and verification evidence.

Remaining limits: no validated rodent-specific evidence; no hazards/operational claims. Legacy retained hashes differ from index and do not support comparison. New source coverage means complete published files, not all underlying petitions. Cross-release/source linkage remains a privacy limitation. Existing source-map-js transitive audit advisory remains (no lockfile change). No configured lint script; TypeScript and tests are configured checks. PR publication follows final reviewable commit; do not merge automatically.

Delivery: draft PR https://github.com/LEO0331/taipei-1999-map/pull/8 created from implementation commit a37506c; no merge. Final production-base browser check and CSV download/parse pass; downloaded rows match the final snapshot version and documented five candidates. No raw civic-staged files exist in the commit tree. Working tree verified clean after implementation commit.

## 2026-11-12 — Security audit (feat-018)

Audited `codex/civic-decision-v1` at `5232010`. The GitHub repository is public. Remediation remains open.

- High, public streetlight data. Pages returned 65,014 occurrences of the original `reportedLocation` field. In the branch's published data, 60 distinct rows contain a contact keyword followed by a phone-number pattern in the masked location or issue-description field. Publish an explicit allowlist of coarse locations and derived issue categories, regenerate all full/preview/partition files, and check the build artifact and raw CSVs for contact data. See `src/lib/streetlight.ts:97`, `scripts/convertStreetlightRepairs.ts:45` and `src/components/StreetlightRepairs.tsx:244`.
- High, Open1999 data linkage. Git tracks 123 raw CSVs with address columns on the reviewed branch and on the locally recorded `origin/main`. All 150,000 public detail rows matched raw rows by original case ID and source file. Legacy detail rows also overlap 15 suppressed Civic cells in complete months. Reduce public detail granularity, remove upstream identifiers and raw CSVs from future commits, and assess historical copies separately. See `README.md:20`, `src/lib/open1999.ts:195`, `scripts/convertOpen1999.ts:54` and `scripts/buildRecordPartitions.ts:53`.
- Medium, the documented private/offline setting `OPEN1999_PUBLIC_RECORD_LIMIT=0` still writes uncapped output to `public/data`. Require a positive bounded limit for public conversion and provide a separate offline output path. See `README.md:97` and `scripts/convertOpen1999.ts:18`.
- npm audit reported two high package entries, Vite 7.3.6 and PostCSS's transitive `source-map-js` 1.2.1, plus two moderate entries for Vitest and its mocker at 4.1.11. Reviewed reachability centers on development, testing, and builds. Upgrade to fixed versions and rerun the audit. Advisories include GHSA-587h-7wmj-h5pm, GHSA-68fv-2mgg-jv7q, GHSA-qxg6-89mg-rqv8 and GHSA-xp26-3454-mjgp.
- Medium, Pages build privileges. Workflow-level `pages: write` and `id-token: write` cover the job running `npm ci`. Grant deployment permissions only to the deploy job and pin action references to verified full commit SHAs. See `.github/workflows/deploy-pages.yml:8`.
- Medium, Civic refresh trusts upstream download URLs and identifiers. Validate the HTTPS host and redirects, enforce UUID-shaped resource IDs and constrain reads/writes to staging. This is a local refresh command. See `scripts/auditOpen1999Coverage.ts:20`.
- Low, the Pages home response had HSTS but lacked CSP and framing protection. Add a compatible CSP for static assets, PWA and map tiles. Framing restrictions require an HTTP response header. See `index.html:3`.

Verification passed after pointing `TEMP` and `TMP` at the ignored workspace `.tmp` directory to avoid the sandbox's temp-file rename error. `./init.ps1` passed 96 tests in 16 files and the production build. `npm run build:pages` passed. Common credential signatures had no matches in tracked files or locally available history. Private GitHub settings and full incident exposure were outside the verified scope. The audit modified only the local trackers and left commits and pushes to the branch owner.

## 2026-11-12 — Targeted security remediation (feat-019)

- Updated Vite to 7.3.8, Vitest and its mocker to 4.1.12, and the transitive `source-map-js` to 1.2.2. The official npm registry audit reports zero vulnerabilities for the resulting lockfile.
- Limited the Pages build job to repository and Pages read permissions. The deploy job alone can write to Pages and request an OIDC token. Checkout credentials are ephemeral and the five direct action references are pinned to the verified official SHAs for their existing major versions. The push and manual triggers remain the same.
- Restricted Civic refresh downloads and each redirect to credential-free HTTPS URLs on `data.taipei`. A refresh validates catalogue resource IDs before downloading files. The offline audit checks staged index paths before reading CSVs. A blocked refresh leaves the previous staging index and public snapshot available.

Verification passed for 102 tests across 16 files, the production build, the Pages build, actionlint 1.7.12, and `git diff --check`. The production HTML, JS, CSS and built Civic snapshot matched the baseline hashes. Rebuilding from the retained data reproduced the current snapshot. An isolated official refresh downloaded and validated six complete months from May through October 2026. GitHub deployment remains to be verified on the branch owner's next run.

The user treats streetlight contact numbers as public contact information. Open1999 address policy and CSP are outside this remediation scope. The changes are grouped in one commit on the existing feature branch.

## 2026-12-02 — Existing official-source refresh (feat-020)

Refreshed existing modules before adding new scope. Explorer now publishes the latest 150,000 rows through October 31, 2026; Civic verifies May–October originals; streetlights contain 85,402 records through 2025; construction audits contain 816 records through Q3 2026; stop/resume uses the current 1,011-row official replacement through October 2026, excluding stale uploads. Original files are ignored in refresh-staged directories; published source manifests retain hashes and distinct publication/retrieval dates.

Added catalogue-based validated refresh orchestration, superseded-month precedence, authoritative replacement selection, fullwidth-quarter handling and composite-summary preservation. Baseline 102 tests/build passed. Refresh verification passed 106 tests plus production build; final reviewer fixes for contiguous months and report preservation passed 12 focused tests. Final combined Pages verification will follow the new modules. No unrelated dashboard repository changed.

## 2026-12-02 — Selected public-works statistics (feat-021)

Added a lazy bilingual public-works module with annual road maintenance, quarterly excavation applications and monthly streetlight inventory. Curated 4,540 observations from 166,602 validated original rows; omitted overlapping portfolio topics such as sidewalk amenities, water and safety. Measures/units and stocks remain separate; null is unavailable, never zero. Year/series filters update cards, latest 24 chart and paged table together. Official Chinese measure labels are retained in English mode. Source publication/retrieval/processing dates are shown separately. Refresh and offline reconstruction commands documented in both READMEs.

Verification: nine focused pipeline/presentation tests pass, production build passes, browser confirms 177,216 lights for October 2026 and 5,367 excavation records for 2026 Q3 with 2026-year filter and language switch. Final combined startup/Pages checks follow feat-022.

## 2026-12-02 — Petition categories and final delivery (feat-022)

Added the separate lazy bilingual petition tab from six contiguous official publication cohorts (May–October 2026). Published 11,083 aggregate cells representing 265,350 recorded rows, including 22,225 missing recorded closure dates and 148 receiving agencies. The 3,696 rows with receipt dates outside the file month are retained in their publication cohorts and audited. IDs are private duplicate-validation inputs only; public cells contain exactly month, main category, subcategory, agency, count and missingClosureDates. New originals remain ignored. Receipt/publication periods and missing/current case status are explicitly distinguished; no joins or combined totals with 1999 are created.

Month/category/subcategory/agency filters drive every card, chart and paged table. Changing main category resets its subcategory; verified publication months with no selected records appear as zero in the trend when other months match. Mobile navigation scrolls horizontally without wrapping labels vertically. Source labels remain Chinese in English mode. Both README files document online refresh and offline rebuild commands.

Final verification: offline petition reconstruction succeeds; init.ps1 passes all 125 tests across 20 files plus TypeScript and production build; npm run build:pages and git diff --check pass. Browser verified the final production Pages base path, both lazy tabs, refreshed explorer/streetlight/audit/stop-resume modules, bilingual controls, mobile width and scrolling navigation. A four-filter petition selection (October / roads category / pothole subcategory / New Construction Office) gives 159 rows, 142 recorded closure dates and 17 missing dates consistently in cards/table. Production browser logs show no errors. Independent review found no blocking regressions. Public-works stock/units and petition cohort semantics remain the documented limits; official monthly coverage currently ends in October. No new raw originals are committed, no other dashboard repository changed, and no push/deployment was requested.
