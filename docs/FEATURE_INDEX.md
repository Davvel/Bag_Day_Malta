# Bag Day Malta Feature Index

Version v1.1.547

Match the screen and the specific action or control. Each row is an independent lookup. Start with the file for the part you are changing and search for the literal text in parentheses. Read the matching function, markup, or selector and its immediate dependencies. Open the API column only when the change involves server behavior. API paths are relative to the sibling `bagday-api` checkout.

For example, for **Add a problem**, start at `startConcern` for the form or `/concerns/submit` for the submit call. Use **List all problems** for tabs and list loading.

## Frontend release version

For every change, bump the shared frontend version in [app-config.js](../app-config.js) and update the app-config.js query version in [index.html](../index.html) to match. Keep the homepage service worker's config URL in sync. The shared version appears in Settings and on the startup splash.

## Home and settings

| Screen, action, or control | Frontend starting points | API starting points |
| --- | --- | --- |
| Collection card and holiday advisory | [`index.html`](../index.html) (`collectionStage`), [`index.html`](../index.html) (`holidayAdvisory`), [`js/app.js`](../js/app.js) |  |
| Day navigation and date picker | [`index.html`](../index.html) (`dayNavigation`), [`index.html`](../index.html) (`openDateCalendar`) |  |
| Home locality and GPS settings | [`index.html`](../index.html) (`homeLocalitySelect`), [`index.html`](../index.html) (`followLocationMode`) |  |
| Appearance and default section | [`index.html`](../index.html) (`appearanceSelect`), [`index.html`](../index.html) (`defaultSection`), [`noticeboard/appearance.js`](../noticeboard/appearance.js) |  |
| Feature discovery | [`index.html`](../index.html) (`featureDiscoveryButton`), [`js/feature-discovery.js`](../js/feature-discovery.js) |  |
| Family sharing | [`index.html`](../index.html) (`shareWithFamily`), [`js/home-sharing.js`](../js/home-sharing.js) |  |
| Weekly streak and reward dialog | [`index.html`](../index.html) (`weekStreakDialog`), [`js/week-streak.js`](../js/week-streak.js) |  |
| Waste Guide | [`js/waste-guide.js`](../js/waste-guide.js), [`js/info-panel.js`](../js/info-panel.js) |  |
| Bulky refuse | [`js/bulky-refuse.js`](../js/bulky-refuse.js) |  |
| Sunday hub | [`js/sunday-hub.js`](../js/sunday-hub.js) |  |
| Give or Sell shortcut | [`index.html`](../index.html) (`reuseModeButton`), [`css/home-redesign.css`](../css/home-redesign.css) (`reuse-shortcut`) |  |
| Find a Mass shortcut | [`index.html`](../index.html) (`massFinderShortcut`), [`css/home-redesign.css`](../css/home-redesign.css) (`mass-shortcut`) |  |
| Sorting game shortcut | [`index.html`](../index.html) (`gameModeButton`), [`js/game-launcher.js`](../js/game-launcher.js) |  |
| Roadshow shortcut | [`index.html`](../index.html) (`roadshowModeButton`), [`js/home-shortcuts.js`](../js/home-shortcuts.js) |  |
| Sponsor carousel | [`index.html`](../index.html) (`sponsorPanel`), [`css/sponsor-carousel.css`](../css/sponsor-carousel.css), [`js/sponsors.js`](../js/sponsors.js), [`js/sponsor-carousel.js`](../js/sponsor-carousel.js) |  |
| Community adverts | [`js/community-adverts.js`](../js/community-adverts.js), [`js/advert-policy.js`](../js/advert-policy.js) | [`community.mjs`](../../bagday-api/src/community.mjs), [`community-banners.mjs`](../../bagday-api/src/community-banners.mjs) |
| Public account | [`js/public-account.mjs`](../js/public-account.mjs) |  |

## Report a Problem

| Screen, action, or control | Frontend starting points | API starting points |
| --- | --- | --- |
| Home shortcuts and availability | [`js/concerns-home.js`](../js/concerns-home.js) (`refresh`) |  |
| Add a problem / Report a Problem form | [`concerns/public.mjs`](../concerns/public.mjs) (`async function startConcern`), [`concerns/public.mjs`](../concerns/public.mjs) (`/concerns/submit`) | [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`async function submit`), [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`/submit`) |
| Add a problem photo | [`concerns/public.mjs`](../concerns/public.mjs) (`async function uploadPhoto`), [`concerns/photo.mjs`](../concerns/photo.mjs) | [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`async function finishPhoto`), [`concern-photos.mjs`](../../bagday-api/src/concern-photos.mjs) |
| List all problems / Open and Past tabs | [`concerns/index.html`](../concerns/index.html) (`data-concern-tab`), [`concerns/public.mjs`](../concerns/public.mjs) (`async function load(votedId`) | [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`async function board`), [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`/board`) |
| Problem list card | [`concerns/public.mjs`](../concerns/public.mjs) (`function card(`) |  |
| Problem details and photo display | [`concerns/public.mjs`](../concerns/public.mjs) (`async function openDetail`), [`concerns/public.mjs`](../concerns/public.mjs) (`async function loadReportPhoto`) | [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`async function publicConcern`) |
| Vote or undo a vote | [`concerns/public.mjs`](../concerns/public.mjs) (`function voteControls`) | [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`async function vote(`), [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`async function undoVote`) |
| Delete my problem | [`concerns/public.mjs`](../concerns/public.mjs) (`function confirmDelete`) | [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`async function deleteOwnConcern`) |
| Problem screen styling | [`concerns/style.css`](../concerns/style.css) |  |
| Council problem queue | [`concerns/council.mjs`](../concerns/council.mjs) (`async function refresh`) | [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`async function council`) |
| Council problem review and action controls | [`concerns/council.mjs`](../concerns/council.mjs) (`async function open(id)`) | [`concerns.mjs`](../../bagday-api/src/concerns.mjs) (`async function council`) |

## Find a Mass

| Screen, action, or control | Frontend starting points | API starting points |
| --- | --- | --- |
| Page title and static controls | [`mass/index.html`](../mass/index.html) (`Find a Mass`) |  |
| Time modes and search filters | [`mass/finder.mjs`](../mass/finder.mjs) (`function filterValues`), [`mass/finder.mjs`](../mass/finder.mjs) (`function updateTimeToggle`) |  |
| Church result card and directions | [`mass/finder.mjs`](../mass/finder.mjs) (`function churchRow`), [`mass/finder.mjs`](../mass/finder.mjs) (`function directionsLink`) |  |
| Expand search or find tomorrow's Mass | [`mass/finder.mjs`](../mass/finder.mjs) (`function offerSearchExpansion`), [`mass/finder.mjs`](../mass/finder.mjs) (`async function revealTomorrow`) |  |
| Mass schedule and cache | [`mass/schedule.mjs`](../mass/schedule.mjs), [`mass/cache.mjs`](../mass/cache.mjs) | [`mass-schedule.mjs`](../../bagday-api/src/mass-schedule.mjs), [`mass-publication.mjs`](../../bagday-api/src/mass-publication.mjs) |
| Arrival estimates | [`mass/arrival.mjs`](../mass/arrival.mjs) |  |
| Report a Mass issue | [`mass/reporting.mjs`](../mass/reporting.mjs) | [`mass-reporting.mjs`](../../bagday-api/src/mass-reporting.mjs) |
| Sacristan links | [`mass/sacristan-links.mjs`](../mass/sacristan-links.mjs) |  |

## Give or Sell

| Screen, action, or control | Frontend starting points | API starting points |
| --- | --- | --- |
| Page title and static controls | [`reuse/index.html`](../reuse/index.html) (`Give or Sell`), [`reuse/style.css`](../reuse/style.css) |  |
| Browse preferences and filters | [`reuse/preferences.mjs`](../reuse/preferences.mjs), [`reuse/app.mjs`](../reuse/app.mjs) (`function resetBrowseFilters`) |  |
| Results feed and listing cards | [`reuse/app.mjs`](../reuse/app.mjs) (`async function feed`), [`reuse/app.mjs`](../reuse/app.mjs) (`function itemRow`) | [`reuse-feed.mjs`](../../bagday-api/src/reuse-feed.mjs) |
| Listing details and contact | [`reuse/app.mjs`](../reuse/app.mjs) (`function openDetails`), [`reuse/app.mjs`](../reuse/app.mjs) (`function contactButtons`) |  |
| Add or edit a listing | [`reuse/app.mjs`](../reuse/app.mjs) (`function itemForm`) | [`reuse.mjs`](../../bagday-api/src/reuse.mjs) |
| Listing photo | [`reuse/listing-photo.mjs`](../reuse/listing-photo.mjs) | [`reuse-listing-photo.mjs`](../../bagday-api/src/reuse-listing-photo.mjs) |
| Listing emoji picker and custom emoji | [`reuse/listing-emoji-picker.mjs`](../reuse/listing-emoji-picker.mjs), [`reuse/custom-emoji.mjs`](../reuse/custom-emoji.mjs) | [`custom-emoji.mjs`](../../bagday-api/src/custom-emoji.mjs) |
| Listing category and condition suggestions | [`reuse/listing-suggestion.mjs`](../reuse/listing-suggestion.mjs) | [`reuse-references.mjs`](../../bagday-api/src/reuse-references.mjs) |
| Listing display expiry | [`reuse/show-until.mjs`](../reuse/show-until.mjs) | [`show-until.mjs`](../../bagday-api/src/show-until.mjs) |
| Mark taken or withdraw a listing | [`reuse/app.mjs`](../reuse/app.mjs) (`function confirmEndItem`) |  |
| Seller profile | [`reuse/seller-profile.mjs`](../reuse/seller-profile.mjs) | [`reuse-sellers.mjs`](../../bagday-api/src/reuse-sellers.mjs) |
| Seller sharing and posters | [`reuse/seller-sharing.mjs`](../reuse/seller-sharing.mjs) | [`seller-qr.mjs`](../../bagday-api/src/seller-qr.mjs) |
| Purchase information | [`reuse/purchase-info.mjs`](../reuse/purchase-info.mjs) | [`purchase-info.mjs`](../../bagday-api/src/purchase-info.mjs) |

## Public noticeboards

| Screen, action, or control | Frontend starting points | API starting points |
| --- | --- | --- |
| Public board entry and display | [`noticeboard/index.html`](../noticeboard/index.html), [`noticeboard/public.mjs`](../noticeboard/public.mjs) | [`noticeboard.mjs`](../../bagday-api/src/noticeboard.mjs) |
| Calendar and navigation | [`noticeboard/calendar-model.mjs`](../noticeboard/calendar-model.mjs), [`noticeboard/calendar-motion.mjs`](../noticeboard/calendar-motion.mjs) |  |
| Notice presentation | [`noticeboard/presentation.mjs`](../noticeboard/presentation.mjs), [`noticeboard/style.css`](../noticeboard/style.css) |  |
| Discover local boards | [`noticeboard/discovery.mjs`](../noticeboard/discovery.mjs) | [`noticeboard.mjs`](../../bagday-api/src/noticeboard.mjs) |
| Noticeboard locations and maps | [`noticeboard/locations.mjs`](../noticeboard/locations.mjs), [`noticeboard/map-picker.mjs`](../noticeboard/map-picker.mjs) | [`locality-centres.mjs`](../../bagday-api/src/locality-centres.mjs) |

## Church, police and council editor desks

| Screen, action, or control | Frontend starting points | API starting points |
| --- | --- | --- |
| Church editor entry and heading | [`EditChurchNoticeBoard/index.html`](../EditChurchNoticeBoard/index.html) (`noticeboardTitle`), [`noticeboard/editor.mjs`](../noticeboard/editor.mjs) (`function churchHeader`) |  |
| Police editor entry and heading | [`EditPoliceNoticeBoard/index.html`](../EditPoliceNoticeBoard/index.html) (`noticeboardTitle`), [`noticeboard/editor.mjs`](../noticeboard/editor.mjs) (`function updateEditorTitle`) |  |
| Council editor entry and Problems tab | [`EditCouncilNoticeBoard/index.html`](../EditCouncilNoticeBoard/index.html) (`noticeboardTitle`), [`noticeboard/editor.mjs`](../noticeboard/editor.mjs) (`function showArea`) |  |
| Shared staff login and desk routing | [`noticeboard/editor.mjs`](../noticeboard/editor.mjs) (`function login`), [`noticeboard/routes.mjs`](../noticeboard/routes.mjs) | [`noticeboard.mjs`](../../bagday-api/src/noticeboard.mjs) |
| Shared notice list | [`noticeboard/editor.mjs`](../noticeboard/editor.mjs) (`function render()`) |  |
| Add or edit a notice | [`noticeboard/editor.mjs`](../noticeboard/editor.mjs) (`function edit(`), [`noticeboard/wizard.mjs`](../noticeboard/wizard.mjs), [`noticeboard/wizard-save.mjs`](../noticeboard/wizard-save.mjs) | [`noticeboard.mjs`](../../bagday-api/src/noticeboard.mjs) |
| Notice preview and publication | [`noticeboard/preview.mjs`](../noticeboard/preview.mjs), [`noticeboard/publication.mjs`](../noticeboard/publication.mjs) | [`noticeboard-storage.mjs`](../../bagday-api/src/noticeboard-storage.mjs) |
| Notice date fields | [`noticeboard/notice-dates.mjs`](../noticeboard/notice-dates.mjs) | [`notice-dates.mjs`](../../bagday-api/src/notice-dates.mjs) |
| Church Mass desk entry | [`noticeboard/editor.mjs`](../noticeboard/editor.mjs) (`function openMassPage`), [`noticeboard/mass-editor.mjs`](../noticeboard/mass-editor.mjs) |  |
| Edit Mass slots and special dates | [`noticeboard/mass-slots.mjs`](../noticeboard/mass-slots.mjs), [`noticeboard/mass-dates.mjs`](../noticeboard/mass-dates.mjs) | [`mass.mjs`](../../bagday-api/src/mass.mjs) |
| Weekly and monthly Mass timetable | [`noticeboard/mass-week.mjs`](../noticeboard/mass-week.mjs), [`noticeboard/mass-monthly.mjs`](../noticeboard/mass-monthly.mjs) |  |
| Mass workbook | [`noticeboard/mass-workbook.mjs`](../noticeboard/mass-workbook.mjs) | [`mass-import.mjs`](../../bagday-api/src/mass-import.mjs), [`mass-export.mjs`](../../bagday-api/src/mass-export.mjs) |
| Mass curation and verification | [`noticeboard/mass-curation.mjs`](../noticeboard/mass-curation.mjs) | [`mass-verification.mjs`](../../bagday-api/src/mass-verification.mjs), [`mass-sources.mjs`](../../bagday-api/src/mass-sources.mjs) |
| Staff Mass report review | [`noticeboard/mass-report-review.mjs`](../noticeboard/mass-report-review.mjs) | [`mass-reporting.mjs`](../../bagday-api/src/mass-reporting.mjs) |

## Sorting game

| Screen, action, or control | Frontend starting points | API starting points |
| --- | --- | --- |
| Menu and level selector | [`game/index.html`](../game/index.html) (`gameMenu`), [`game/index.html`](../game/index.html) (`levelChoice`), [`game/game.css`](../game/game.css) |  |
| Round gameplay, lanes and timer | [`game/index.html`](../game/index.html) (`gamePlay`), [`game/index.html`](../game/index.html) (`timeLeft`), [`game/game.js`](../game/game.js) |  |
| Pause and orientation prompts | [`game/index.html`](../game/index.html) (`pausePanel`), [`game/index.html`](../game/index.html) (`orientationPanel`) |  |
| Round results and review | [`game/index.html`](../game/index.html) (`gameResults`), [`game/index.html`](../game/index.html) (`reviewList`), [`game/game.js`](../game/game.js) |  |
| Beyond the Bags lessons | [`game/index.html`](../game/index.html) (`lessonPanel`), [`game/content.js`](../game/content.js), [`game/waste-guide.js`](../game/waste-guide.js) |  |
| Sortable items | [`game/items.js`](../game/items.js) |  |
| Records and streaks | [`game/stats.js`](../game/stats.js), [`game/index.html`](../game/index.html) (`highestLevel`) |  |
| Share game records dialog | [`game/index.html`](../game/index.html) (`shareRecordsDialog`), [`game/share-records.js`](../game/share-records.js) |  |

## Bag Day Admin

| Screen, action, or control | Frontend starting points | API starting points |
| --- | --- | --- |
| Admin shell | [`admin/index.html`](../admin/index.html) (`Record editor`), [`admin/assets/app.mjs`](../admin/assets/app.mjs), [`admin/assets/style.css`](../admin/assets/style.css) |  |
| Locality locations | [`admin/assets/locality-location.mjs`](../admin/assets/locality-location.mjs) | [`locality-centres.mjs`](../../bagday-api/src/locality-centres.mjs) |
| Sponsor months and allocations | [`admin/assets/sponsor-months.mjs`](../admin/assets/sponsor-months.mjs), [`admin/assets/slot-publication.mjs`](../admin/assets/slot-publication.mjs) | [`sponsor-months.mjs`](../../bagday-api/src/sponsor-months.mjs) |
| Sponsor publication and export | [`admin/assets/sponsor-publication.mjs`](../admin/assets/sponsor-publication.mjs), [`admin/assets/exporter.mjs`](../admin/assets/exporter.mjs) |  |
| Sponsor finance and purchase orders | [`admin/assets/sponsor-finance.mjs`](../admin/assets/sponsor-finance.mjs) | [`sponsor-finance.mjs`](../../bagday-api/src/sponsor-finance.mjs) |
| Community adverts management | [`admin/assets/community.mjs`](../admin/assets/community.mjs) | [`community.mjs`](../../bagday-api/src/community.mjs) |
| Noticeboard management | [`admin/assets/noticeboard.mjs`](../admin/assets/noticeboard.mjs) | [`noticeboard.mjs`](../../bagday-api/src/noticeboard.mjs) |
| Notice options | [`admin/assets/notice-options.mjs`](../admin/assets/notice-options.mjs) | [`noticeboard-options.mjs`](../../bagday-api/src/noticeboard-options.mjs) |
| Mass issue reports | [`admin/assets/mass-reports.mjs`](../admin/assets/mass-reports.mjs) | [`mass-reporting.mjs`](../../bagday-api/src/mass-reporting.mjs) |
| Give or Sell administration | [`admin/assets/reuse.mjs`](../admin/assets/reuse.mjs) | [`reuse.mjs`](../../bagday-api/src/reuse.mjs) |
| Listing attributes | [`admin/assets/item-attributes.mjs`](../admin/assets/item-attributes.mjs) | [`item-attributes.mjs`](../../bagday-api/src/item-attributes.mjs) |
| Purchase information administration | [`admin/assets/purchase-info.mjs`](../admin/assets/purchase-info.mjs) | [`purchase-info.mjs`](../../bagday-api/src/purchase-info.mjs) |

## Shared UI

| Screen, action, or control | Frontend starting points | API starting points |
| --- | --- | --- |
| Filter ribbon on Give or Sell and Find a Mass | [`css/filter-ribbon.css`](../css/filter-ribbon.css), [`reuse/index.html`](../reuse/index.html), [`mass/index.html`](../mass/index.html) |  |
| Close buttons | [`css/close-button.css`](../css/close-button.css), [`skills/bagday-ui/SKILL.md`](../skills/bagday-ui/SKILL.md) |  |
| Single-pick and multi-pick controls | [`js/pick-list.mjs`](../js/pick-list.mjs), [`skills/multi-pick-lists/SKILL.md`](../skills/multi-pick-lists/SKILL.md) |  |
| Section navigation and headers | [`js/section-navigation.js`](../js/section-navigation.js), [`css/section-header.css`](../css/section-header.css) |  |

Add or update the specific row when a screen, action, file, or anchor moves. Give independently editable actions their own rows. Identify shared files in the row where they are used.
