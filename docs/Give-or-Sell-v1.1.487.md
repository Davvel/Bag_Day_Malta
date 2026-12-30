# Give or Sell v1.1.487

Frontend v1.1.487 and API v1.1.81 are ready for local review. Buyer preferences use browser storage. Sellers choose both category and condition before saving. Existing listings remain visible and are left as stored. Edits require any missing fields. Mark as taken and Withdraw remain available for those listings.

## Files

- Frontend listing and browsing flows are in `reuse/app.mjs`, `reuse/index.html`, and `reuse/style.css`. The preference panel, English/Maltese/Italian copy, category suggestion handling, shared options and catalogue filtering are in `reuse/preferences.mjs`, `reuse/preferences-copy.mjs`, `reuse/category-suggestion.mjs`, `reuse/listing-preference-options.mjs`, and `reuse/preferred-items.mjs`. Public catalogue loading and validation changed in `reuse/client.mjs`, `reuse/public-feed.mjs`, and `reuse/feed-data.mjs`. Release and cache references are in `app-config.js`, `index.html`, and `service-worker.js`.
- API listing validation and the catalogue are in `src/reuse.mjs`, `src/reuse-feed.mjs`, `src/reuse-feed-data.mjs`, `src/reuse-preferred-items.mjs`, and `src/listing-preference-options.mjs`. The title lookup shares the existing OpenAI client in `src/title-emoji.mjs` through `src/reuse-title-preferences.mjs`. `src/index.mjs` excludes category suggestions from catalogue publication.
- Deployment uses `schema/reuse_preferences_v1.sql`, `scripts/api-update.mjs`, the three existing PowerShell entry points, `0_START_HERE.txt`, and the API package version files. Regression checks are in `verification/give-or-sell-preferences.test.mjs`, `tests/reuse.test.mjs`, and `tests/reuse-sales.test.mjs`.

## Release order

1. Run the existing **Check and Backup**, **Deploy**, and **Verify** commands in that order. The API deployment adds nullable category and condition fields and a translated-title field in D1. It marks the public R2 catalogue for refresh. The next publication fills in the new catalogue fields. [API release commands](../../bagday-api/0_START_HERE.txt)
2. Publish the frontend after the API and preferences feed respond. Check the first-visit panel in a fresh browser and save a listing with each required field. Confirm a title suggestion and translated-title search against the live OpenAI configuration.

## Verification

- Passed 63 focused API checks covering listing writes, legacy edits, listing withdrawal/taken behavior, the R2 feed, model reply validation and translated search. OpenAI responses were mocked.
- Passed 24 frontend checks. A local resolver supplied the release directory expected by several older tests. The standalone analytics test requires Playwright in the verification directory.
- Passed 320 px mobile Chrome checks against a local mock catalogue in light and dark themes. Checks included Skip and Back, saving and reloading, counts and pagination, Show all and Restore, reset and cancel, zero matches, network retry, a storage write failure, unavailable location, required seller condition and labels in all three languages.
- Six Report a Problem tests fail on the unchanged backend baseline as well. Deployment and live OpenAI behavior remain unverified.

**Nearest first** uses approximate distances between locality centres. It uses a known locality when available and falls back to **Newest first** with a message. Give or Sell can open without requesting GPS.
