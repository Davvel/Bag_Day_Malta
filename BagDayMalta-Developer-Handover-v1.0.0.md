# Bag Day Malta developer handover

**Document v1.0.0 · 12 December 2026**

This guide describes the local checkouts. The frontend declares v1.1.351 and the API package declares v1.1.61. Verify the served frontend, deployed Worker and published Mass data revision separately. The 10 December next-release handover is historical scope. Several decisions changed during implementation.

## Repositories and first run

| Repository | Start here | Responsibility |
|---|---|---|
| Bag_Day_Malta | [Home](index.html), [README](README.md), [app version](app-config.js) | Static installable PWA on GitHub Pages. Plain HTML, CSS and JavaScript with no frontend build step. |
| bagday-api | Sibling checkout. Read 0_START_HERE.txt, package.json, wrangler.json and src/index.mjs | Cloudflare Worker routes, persistence and publishing. See schema/, tests/ and API_Reference_v1.md. |
| Mass data | [Finder](mass/finder.mjs), [schedule rules](mass/schedule.mjs), [snapshot loader](mass/cache.mjs) | Published timetable snapshots are versioned separately from the frontend shell. The API owns authoring, reporting and publication. |

Serve the frontend repository root over localhost, for example with **python -m http.server 8000**. Open Home and /mass/ from that origin. Root-relative assets and ES modules need HTTP serving. Verify which backend the [public API config](reuse/config.mjs) points to. Google sign-in and other integrations may require an approved origin and test data. Keep credentials in the approved environment or Worker secret store.

In the frontend, start at [verification/README.md](verification/README.md). Run the relevant Node helper tests from verification/. Browser tests require Playwright and Chromium. In the API checkout, use **npm ci** and **npm test**. Review the Worker configuration and local data requirements before connecting the frontend to a local Worker.

## Feature map

| Feature | Code to start with | Important behavior |
|---|---|---|
| Home, locality and collections | [Home logic](js/app.js), [collection data](js/data.js), [Sunday layout](js/sunday-hub.js) | Saved home, temporary travel locality and follow-GPS mode are distinct. Verify Malta collection dates and windows, Sunday entry points, Today visibility and offline access. |
| Find a Mass | [Markup and styles](mass/index.html), [finder](mass/finder.mjs), [ranking](mass/arrival.mjs) | Keep applied radius, date, time, language and locality consistent with the search summary. Separate a genuine empty search from GPS and data failures. |
| Notices and local services | [Public notices](noticeboard/public.mjs), [editor](noticeboard/editor.mjs), [bulky refuse](js/bulky-refuse.js) | Check locality, editor permissions, publication status and scheduled visibility. API counterparts include src/noticeboard.mjs and src/community.mjs. |
| Voice a Concern | [Public experience](concerns/public.mjs), [council workflow](concerns/council.mjs) | Check submission, photo handling, ownership and deletion. API counterparts include src/concerns.mjs and src/concern-photos.mjs. |
| Give Away / REUSE | [Entry point](reuse/entry.mjs), [application](reuse/app.mjs), [client](reuse/client.mjs) | Test guest browsing and signed-in actions, ownership, expiry and feed updates. API counterparts include src/reuse.mjs and src/reuse-feed.mjs. |
| Account, sharing and challenge | [Account](js/public-account.mjs), [sharing](js/home-sharing.js), [usage](js/usage-streak.js), [challenge UI](js/week-streak.js) | Sharing is separate from the challenge. Seven credited days earn a week point. Gaps preserve progress. The celebration is remembered in the browser so refreshes do not replay it. |
| Test Mode | [Test clock](js/test-clock.js) | The authorized tester can override Malta date/time and advance the challenge on Home refresh. Check the visible test-mode indicator, Settings dismissal and exit to real time. Simulated GPS and role switching were future testing ideas. |
| Other surfaces | [Sorting game](game/README.md), [sponsors](SPONSORS_README.md), [analytics](js/analytics.js) | Sponsor publishing has a separate workflow. Preserve analytics preferences and privacy boundaries. |

## Mass search, cards and reporting

- Automatic radius starts at 2 km, with 1 km selectable. Empty searches can offer 5 km and then 10 km. Manual maximum is 40 km. For a qualifying empty search today after 19:00, tomorrow morning is an explicit choice and starts at 2 km. Keep the controls synchronized with the actual search. Morning is 02:00 up to 14:00, exclusive. Read the other presets and midnight rules in the finder before changing them.
- Starting Soon highlights one filtered Mass that starts within 45 minutes and allows enough estimated travel time. The ordinary list still respects its chosen sort. Distance sorts nearest first and breaks ties by time. Time sorts earliest first and breaks ties by distance. Church + time groups by church. An elapsed result can show Started for up to five minutes before disappearing.
- Cards show the church first, then the indented schedule and the locality and distance. Keep the full name accessible if the title truncates. The locality and distance links open directions to the church. Omit a date already shown above the results and preserve date context for differently dated times.
- Reporting requires a valid Mass entry ID and locality enablement, which the API enforces. The reviewed public snapshot includes a Saturday 18:00 Tas-Silg entry with reporting disabled for Marsaxlokk. Use the admin/editor workflow to set up reporting and the responsible office contact. A reportable row can show both Started and the flag.
- Reporting uses explicit Google sign-in and a confirmation step. Its sign-in dialog has a shared circular close button, centered Google control and the same dark panel and white border in either theme. Verify the selected clock format, focus return and failure handling.
- Before timetable work, read the [Mass review skill](skills/bagday-mass-review/SKILL.md), its [review log](skills/bagday-mass-review/references/review-log.md), and the backend MASS_DATA_FORMAT_v4.0.md and MASS_BULK_UPDATE.md. Exact-date overrides replace the day. An explicit cancellation differs from a missing override. Preserve stable church and entry IDs, source provenance and existing confirmations. Publish through the backend so the manifest and snapshot stay in sync.

## Releases and troubleshooting

1. Read each repo's AGENTS.md. Give a numbered preview and wait for GO before building or editing. If splitting work, state which numbered items are complete and which are pending. Use the [Bag Day UI skill](skills/bagday-ui/SKILL.md) for shared popup controls and visual conventions.
2. Identify whether the release affects frontend code, Worker/schema, published Mass data or sponsor exports. When a frontend change depends on an API change, use the backend check-and-backup, deploy and verify scripts in order before publishing the frontend. Confirm environment and authorization first. Sponsor exporter changes use their own instructions.
3. For a frontend release, bump [app-config.js](app-config.js) and its versioned references in HTML and the [service worker](service-worker.js). For changed modules/styles update entry-point references and service-worker asset entries as applicable. Preserve literal **?v=** delimiters. A malformed config or module URL can leave Home partly blank.
4. Publish using the existing GitHub Pages workflow and retain [CNAME](CNAME). Compare the served version and asset URLs in a fresh browser session and on a warm installation. Mass data is excluded from ordinary service-worker caching. For unexpected Mass times, inspect the manifest, snapshot revision and fallback cache before changing the finder.
5. Roll back frontend assets from a known-good revision as a coherent set. If republishing that code over a broken release, give it a fresh version so browsers load consistent assets. Assess the Worker, schema and Mass data revisions separately. Check backups and schema compatibility before restoring persistent data.

## Open items and evidence boundaries

- Browser checks remain for the report dialog and Google sign-in in both themes. Test the centered Google control, close and Escape, selected time, and an eligible flag on a started row and a later row. Use a permitted test account and avoid submitting a live report or sending mail during verification.
- Reconcile **Save my progress** and **Load my progress** from items 10 and 11 of the December scope handover with the owner before scheduling them. Delivery was not verified here. The original supporter-heart feature and missed-day penalty were superseded.
- The historical empty Anytime report was not reproduced in its limited fixture. If it returns, capture the app version, GPS or Home Base, applied filters, Malta date and time, and Mass snapshot revision. Reproduce the full results flow before classifying it.
- Treat old README sections, handovers and release notes as dated records. This guide is based on local code and documentation inspection. It does not certify the currently deployed behavior.
