# Give or Sell listing seller handle

Frontend **v1.1.506** · Bag Day API **v1.1.89**

Item details show **Seller: davvel** below the existing name and locality. Selecting the handle opens that owner’s current Give or Sell listings using the permanent seller key. Clearing the seller filter restores the previous browse controls.

The handle comes from the seller’s verified Gmail username or existing public alias and appears only if it resolves to the same seller account. The listing detail fetches the label when opened. Public details require a visible listing. Owners can also see their own label in private listing details. The response exposes the public handle and seller key.

## Verification

- 201 API tests outside the existing concerns suite passed. The seller tests covered public and owned listings, withdrawn and unknown listings, and a Gmail name that would identify more than one contributor.
- Twelve frontend checks passed, including Edge at 320 px and 390 px. They covered the label placement, an unavailable handle, and opening current listings by mouse and keyboard.
- Live checks can follow the existing [PowerShell handover](../bagday-api/0_START_HERE.txt) and frontend publication. The existing database schema supports this revision.

## Changed files

- Frontend: `reuse/app.mjs`, `reuse/style.css`, `reuse/index.html`, `app-config.js`, `index.html`, `service-worker.js`, and `verification/seller-sharing.test.mjs`.
- API: `src/reuse.mjs`, `src/reuse-sellers.mjs`, `tests/reuse-sellers.test.mjs`, `scripts/api-update.mjs`, package version files, and the PowerShell handover files.
