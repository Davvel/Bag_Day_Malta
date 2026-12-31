# Give or Sell sponsor matching from the carousel cache

Frontend **v1.1.505** · Bag Day API **v1.1.88** · Sponsor exporter **v1.1.1**

The existing daily sponsor export publishes optional match IDs in `current.json` alongside the two CSV files. The CSV headers and browser refresh schedule stay compatible with existing clients. The exporter derives the IDs from sponsor contact Gmail addresses. The seller lookup derives the same ID from the resolved listing owner’s verified Gmail, including when a customer searches by mobile. Both use the same private HMAC-SHA-256 key. The public data contains the IDs and standard sponsor information. Gmail addresses and the key stay server-side.

Give or Sell uses the existing carousel cache to choose the banner. A unique match can pin only when its artwork belongs to a sponsor already eligible to rotate in the current carousel. This uses the carousel’s existing locality, placement and scheduling rules. If the cache is missing or stale, the ID is shared by two sponsor records, or the artwork fails to load, the carousel rotates normally. Clearing or changing the seller releases the pin. The next normal publication and browser refresh pick up changes to the sponsor contact address.

The API no longer accepts manual sponsor-account links. Previously stored mapping rows stay as migration history. Existing seller aliases and QR addresses still resolve. The previous print endpoint uses the same verified Gmail to identify an eligible paid sponsor if called by an older client.

## Release

Run the four existing PowerShell steps in [0_START_HERE.txt](../bagday-api/0_START_HERE.txt), then publish the frontend through the normal GitHub Pages workflow. The exporter step automatically sets up `SPONSOR_MATCH_KEY` on both Workers if needed, using the existing generated configs. If it cannot find the exporter config, it prompts for its path. No new database migration is required. Expect the feature to take effect after the next regular sponsor publication and the browser’s normal sponsor cache refresh.

## Verification

- Backend tests confirmed that username and supported mobile searches yield the same ID for the same verified owner, the seller lookup reads no sponsor tables, and the admin endpoint rejects manual sponsor mappings.
- Exporter tests verified the keyed match, unchanged CSV headers, private key setup, and contact changes taking effect on the next regular publication.
- Edge tests covered unique, missing, duplicate and stale matches, reuse of the saved cache on reload, and the refresh picking up a new match without another seller lookup. Existing filter and sharing tests also passed.
- 217 backend and exporter tests passed outside the baseline suites. Six concern failures recorded in the previous release and one exporter recovery test failure are known baseline failures. The locally generated exporter config uses the supported `publisher-v1` tag. Live matching remains to be verified after the first publication and cache refresh.

## Changed files

- Frontend: `js/sponsors.js`, `reuse/app.mjs`, `reuse/index.html`, `app-config.js`, `index.html`, `service-worker.js`, `verification/seller-sharing.test.mjs`.
- API: `src/reuse-sellers.mjs`, `src/sponsor-match.mjs`, `tests/reuse-sellers.test.mjs`, `scripts/api-update.mjs`, package versions, and the PowerShell handover scripts.
- Exporter: `sponsor-exporter/src/export.mjs`, `sponsor-exporter/scripts/update-existing.mjs`, `sponsor-exporter/tests/publishing.test.mjs`, `sponsor-exporter/tests/update-config.test.mjs`, and its package version.
