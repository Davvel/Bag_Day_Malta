# Give or Sell seller sharing

Frontend **v1.1.503** · Bag Day API **v1.1.86**

The verified production marketplace route is `https://bagdaymalta.eu/reuse/`. The permanent link format is `https://bagdaymalta.eu/reuse/?seller=<public-seller-key>`. Each seller key belongs to one contributor account. The same key appears in the modal, download, email attachment and posters. The seller link shows the current inventory, including the empty state between listings.

## Account and email setup

1. Complete the API PowerShell handover in [0_START_HERE.txt](../bagday-api/0_START_HERE.txt), then publish the frontend working tree through the normal GitHub Pages workflow. The migration gives existing contributors a permanent seller key and creates one for new contributors. An ordinary seller can open **Share my items** with an active public listing and use the generated link immediately.
2. Verify the shop's existing contributor account ID and sponsor record ID before mapping them. Use the existing administrator bearer session with `PATCH https://api.bagdaymalta.eu/api/v1/admin/reuse/seller-profiles/<contributor-user-id>`. Send `Origin: https://bagdaymalta.eu`, `Content-Type: application/json` and `Authorization: Bearer <admin-session-token>`. For example, the body for the handover scenario is `{"username":"davvel","sponsor_id":"<verified-sponsor-id>","logo_url":"https://<business-host>/<logo>.png"}`. The response gives the current username and the permanent link. A rename takes `{"username":"<new-username>"}` and keeps the previous alias reserved. To unlink a verified account, send `{"sponsor_id":"<verified-sponsor-id>","unlink_sponsor":true}` to that account's profile first. A logo is optional and appears on the sharing screen and posters when configured.
3. Keep `REUSE_EMAIL_ENABLED=true` and the existing verified `REUSE_EMAIL_FROM` sender. The deployment configures `REUSE_SHARE_EMAIL` with that sender. The recipient comes from the signed-in seller's verified Google identity. Repeat attempts are limited to one per account per minute. Cloudflare Workers Free also requires a verified destination address. [Cloudflare send binding requirements](https://developers.cloudflare.com/email-service/configuration/send-bindings/)

Phone lookup requires sign-in, consistent with listing contact access. It searches active listing contact numbers, including older Maltese number formats, and shows the same empty state for unmatched and ambiguous numbers. Public username and QR visits can open without signing in. The generated key is the default username until an administrator assigns a public name.

A banner requires an approved placement with a positive, fully paid allocation on a current purchase order and eligible artwork in an available item's locality. When more than one locality qualifies, position takes priority, followed by locality and slot ID. Paid bookings covering multiple localities use their existing allocations. The test shop can show ten eligible items with the existing **Trusted** quota. A **Standard** contributor still has a limit of three active listings.

## Verification

| Acceptance cases | Result |
|---|---|
| 1–3 | Backend fixture passed exact username, ten items across pages, ignoring unrelated filters, legacy phone normalisation, ambiguity and exclusion of contact data from results. Edge passed the filter interaction, retained checkbox values and absence of typed phone numbers in request URLs. |
| 4–5 | Edge passed a fresh direct visit, clearing and refreshing without a seller parameter. The backend fixture passed replacement of inventory at the same link. |
| 6–7 | Backend fixture passed verified sponsorship, placement priority across pages, missing artwork and loss of eligibility. Edge passed pinning, release on edit, and ignoring a lookup cleared while in flight. |
| 8–9 | Edge passed opening the signed-in seller's modal while viewing another seller, copying the link, PNG download, share payload and WhatsApp and email draft fallbacks. Backend mail capture verified the registered recipient, PNG and link. |
| 10 | OpenCV decoded the generated PNG at 1080, 216 and 162 pixels. Both poster sizes passed server output checks. Physical print and Android and iPhone camera scans remain pending. |
| 11–12, 15–18 | Edge passed no inventory checks on load or sign-in, debouncing rapid taps, a fresh check after zero items, retry after failure, discarding a previous account's response, and signed-out touch and keyboard access. The backend verified the zero-item response after withdrawal. |
| 13–14 | Backend fixture passed withdrawal and relisting at the same address, ordinary sharing after sponsorship ended, and server rejection of branded poster generation after eligibility ended. |

All 201 API tests outside the concern suite passed. The six failures in `tests/concerns.test.mjs` also reproduced on the unchanged API checkout. The local D1 simulator applied the seller migration and verified immutable keys for existing and newly added contributors. Nine frontend seller and preference tests passed. Another 16 older helper tests passed with `reuse/` staged under their expected `COPY_TO_GITHUB` path. The older analytics browser suite was outside this verification run. Live account mapping, email delivery, native share sheets and physical print checks require the published release and real devices.

## Changed files

- Marketplace and UI: `reuse/app.mjs`, `reuse/client.mjs`, `reuse/index.html`, `reuse/style.css`, `reuse/seller-sharing.mjs`, `js/sponsors.js`, `js/sponsor-carousel.js`.
- Frontend release and tests: `app-config.js`, `index.html`, `service-worker.js`, `verification/seller-sharing.test.mjs`.
- API and database: `src/index.mjs`, `src/reuse.mjs`, `src/reuse-feed.mjs`, `src/reuse-sellers.mjs`, `src/seller-qr.mjs`, `src/qr-encoder.mjs`, `schema/reuse_sellers_v1.sql`.
- API deployment and tests: `scripts/api-update.mjs`, `1_Check_and_Backup_API.ps1`, `2_Deploy_API.ps1`, `3_Verify_API.ps1`, `0_START_HERE.txt`, `package.json`, `package-lock.json`, `tests/ai-configuration.test.mjs`, `tests/d1-runtime.mjs`, `tests/reuse-sellers.test.mjs`.

Both repositories also include a release resume note.
