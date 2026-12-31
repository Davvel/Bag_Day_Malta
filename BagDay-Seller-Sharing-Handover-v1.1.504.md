# Give or Sell seller filter and sticker

Frontend **v1.1.504** · Bag Day API **v1.1.87**

The **OR** divider and **Seller** field are now below **Condition** in **Filter Preference**. Enter a seller or use **Clear seller**, then press **Save and apply**. **Cancel** discards the draft. Offer, Category and Condition retain their values while the seller filter is active. The marketplace can still open Filter Preference to change or clear Seller.

The public seller name is the exact part before `@gmail.com` on the seller’s verified Google account. For example, `davvel@gmail.com` displays and matches `davvel`. Periods remain significant and the full email address is excluded from lookup results. Existing administrator aliases and printed QR addresses still resolve. The seller’s Google sign-in and sponsor account mapping use the existing setup.

Phone lookup still requires sign-in. Eight digits are interpreted as Maltese by adding `+356`. For longer numbers, type the complete number with its country code, with or without `+` or `00`. A number must match the complete listing contact number. A number shared by two sellers returns the same empty result as an unknown number.

**Share my items** now shows a 1240 × 1580 PNG sticker with a single **Download QR code** action. There is no visible URL field. The preview and file contain the same artwork and still use the seller’s existing address. Sticker, receipt and invoice layouts can all use the same file. The previous sharing endpoints remain available to the previous frontend during rollout.

## Verification

- Passed 201 API tests outside the concerns suite, including Gmail matching, phone matching, alias compatibility and unchanged QR destinations. The previous handover records six baseline failures in the concerns suite. This revision requires no new database migration.
- Passed nine Edge and frontend tests, including the preference dialog at 320 px and 390 px, restoring filters, signed-in sharing, and byte-for-byte equality of the sticker preview and download.
- The sticker decoded in colour and simulated black and white at 1240, 576, 384 and 288 px. A physical POS print and phone-camera scan remain pending.

## Changed files

- Frontend: `reuse/app.mjs`, `reuse/preferences.mjs`, `reuse/index.html`, `reuse/seller-sharing.mjs`, `reuse/style.css`, `app-config.js`, `index.html`, `service-worker.js`, `verification/seller-sharing.test.mjs`.
- API: `src/reuse.mjs`, `src/reuse-sellers.mjs`, `tests/reuse-sellers.test.mjs`, `package.json`, `package-lock.json`, `scripts/api-update.mjs`, the three PowerShell scripts and `0_START_HERE.txt`.

Use the [API PowerShell handover](../bagday-api/0_START_HERE.txt) before publishing the frontend through the normal GitHub Pages workflow. The [previous handover](BagDay-Seller-Sharing-Handover-v1.1.503.md) records the sponsor mapping and initial seller setup.
