---
name: bagday-mass-review
description: Review Bag Day Malta Mass schedules and holiday overrides by church code, flag questionable sources and missing times, and respect manually confirmed schedules.
---

# Review Bag Day Malta Mass schedules

Version v1.0.9

Resolve each four-character review code using the workbook's **Churches** tab and its **App church ID**. Use that ID to locate the record in `mass/churches.json` in the frontend checkout. Check the name and locality before matching external sources, especially when churches share a dedication. Preserve existing code-to-ID mappings when refreshing the workbook.

## Check manual confirmations first

Read [the review log](references/review-log.md) before researching. A manual confirmation from the user or a direct parish confirmation closes the exact church, date or schedule scope it covers. Use the confirmed entry in later reviews and skip rechecking it. Reopen that scope only at the user's request or when the user reports a correction. For a new date outside that scope, including the same feast in a later year, review the new date on its own evidence.

Record each confirmation when received. Keep the app church ID, review code, exact date or season and weekdays, confirmed times or explicit cancellation, confirmation date, and who or what confirmed it. Record languages if confirmed. A report that a particular time is correct confirms that time only. Record an entire schedule as confirmed when the confirmation covers the full set of times.

## Check whether the published schedule makes sense

- Compare the JSON entry with the applicable winter or summer weekday and any exact-date override. An override replaces the entire day. Check shifted times, omitted or added Masses, language differences, and midnight entries under the next calendar date. A missing override and an explicit cancellation have different effects.
- If an override looks odd, compare it with the older values in `bagday-api/data/Mass_Schedule_Ledger_v1.1.json` when available. An exact match to a retired timetable is a reason to check for stale carryover. A different holiday timetable can also be intentional.
- Search for a dated parish bulletin or announcement, then relevant Archdiocese material and secondary listings. Use the locality and church name, including Maltese terms where helpful. Check the event year, the stated update date, and whether the source describes Mass or a preceding vigil or procession. A crawl date says when the page was seen. Repetitions of the same upstream listing provide one line of evidence.
- Report the recorded times, the best evidence found, and the specific discrepancy or uncertainty. If public sources do not settle it, record a pending review with what would settle it. Keep plausible differences provisional pending evidence. A usual weekday time alone does not establish a holiday correction. Record manual confirmations separately. Apply changes to the app data or workbook when the user requests them.

When a clear official public source confirms a Mass time, set it to **Direct** and **Public** in the approved batch, using the existing workflow to apply the visibility change in bulk. Record the exact source URL in the batch, including the specific public Facebook post, bulletin, calendar, or official timetable. Hold conflicting or unconfirmed times for review. Respect any explicit instruction to keep a slot private.

## Default to PowerShell handover

Use **PH** by default. A **GO** approving the proposed changes authorizes preparing the handover. Use **EE** only when the user explicitly asks for end-to-end execution or selects **EE**. If the requested workflow is ambiguous, ask before executing any deployment step. Use Bag Day Admin or the app only when the user explicitly asks for app access or for an action that requires it.

- **PH (PowerShell handover)** — Check the proposed changes and risks against the approved scope before handing over the script. Put the versioned Mass `.ps1` launcher in `bagday-api/CRUD_Scripts` and its batch files in `bagday-api/data`. In chat, give the commands directly in one copy-and-paste PowerShell block, ready to run from the root of `bagday-api`. The script previews and checks the scope, stops if the preview differs, and otherwise applies without an interactive `APPLY` prompt. It verifies the database writes by reading back the affected records. The user runs the command, publishes the website, and does the live-site testing.
- **EE (End-to-end deployment)** — Run the explicitly requested PowerShell, publication, and live verification steps within the approved scope.

Accept PH and EE as explicit choices, regardless of capitalisation.

## Extend the existing bulk batch

### Review DOT imports by church

- Check the current database's Public records before staging DOT changes. Skip a church when its regular timetable and applicable special Mass schedules are already complete and Public. Published schedules and manual confirmations can establish completeness without a separate user review. The presence of some Public entries alone does not establish completeness.
- For a church with substantial Public coverage but an incomplete timetable, proceed when the DOT export provides a coherent schedule supported by publicly accessible pages from the church, parish, or diocese. Use curated directories as corroboration. Record the official source URLs, confirm the church identity, and check season, language, recurrence, and exact-date scope. Hold unresolved conflicts, undated listings whose applicability cannot be established, and dated notices that do not establish the full replacement timetable.
- Review the whole qualifying church. Stage updates to matching Mass records and inserts for missing Masses supported by the official sources. Preserve prior manual confirmations within their confirmed scope and respect explicit instructions to keep a slot private.
- Put the exact official URLs for each approved batch on the main church record as Mass evidence, preserving existing links. Use the parish review batch's top-level source and per-change sources, including document page numbers where known. Show the sources in the preview and verify them with the saved schedule.
- Use `CRUD_Scripts/Update-DotMassTimes-v1.0.0.ps1` for one reviewed church per batch. Use the existing parish review format with `coverage: "partial"` and a `deleteEntryIds` array. Use `add` for weekday inserts or updates and `replace` for a supported complete timetable. Every omitted existing slot must match an explicit ID in `deleteEntryIds`. Use an empty array when there are no deletions. An empty dated replacement means No Mass.
- Review remaining marked records for the qualifying church after matching the updates and inserts. The field and value that identify records eligible for deletion are pending the user's definition. Until defined, leave those records in place. Once defined, list each proposed deletion by record ID and schedule slot in the preview for that church and include only approved deletions in the PowerShell handover.

When generating a parish workbook, use Good for recorded times with reasonable support and no specific unresolved issue. Use Missing where an applicable timetable is absent. Reserve Dubious for a specific discrepancy worth the editor's attention, such as a credible conflicting time, a published Mass absent from the app, or a date where the ordinary timetable is likely to mislead. A general season review flag or the absence of a date override alone does not make every row Dubious. Keep the specific evidence in the review log and leave parish confirmation to the editor.

When asked to prepare new findings for the database, add or revise the relevant entries in `bagday-api/data/mass-bulk-zejtun.json` or the active batch file. Reuse `CRUD_Scripts/Update_Mass_Bulk.ps1` and the existing [batch format](../../../bagday-api/MASS_BULK_UPDATE.md). Validate the changed entries and report them briefly. Run the bulk update or publish only when requested.

Use the existing provisional field for a date that needs review. The Church Portal includes the church in its Needs review filter while any date is provisional. Under Special dates, clear the affected date's Needs review checkbox when its times are confirmed, then save.

For returned parish workbooks with language entry enabled, parse each confirmed Modified time as Maltese (`mt`) when it has no suffix. Read a suffix such as `(en)` or `(es)` as the language code for that time, using the existing Mass language list. Validate the returned text before generating database changes. If a time is repeated with different languages, retain one start time with all its confirmed language codes.

For parish workbooks with a Status dropdown, include a row in the bulk update when its Confirmed checkbox is ticked or its Status is Fixed. Use the Modified values once per church and schedule key even when both apply. Good alone does not submit a row. In workbook v1.0.10 and later, read explicit `No Mass` as an empty times array. An applicable blank is unanswered. Flag submitted rows with applicable blanks before building a replacement batch, so they cannot silently clear existing times.

For the Gozo v1.4.1 checkbox-free trial, use the Status column alone. Confirmed and Fixed submit the row. Read columns by header so this layout and the checkbox layout use the same church and schedule keys.

The Gozo v1.4.2 initial-review workbook replaces that trial workflow. Use Original status for filtering and Editor status for the priest's response. Include only rows with a time change and Editor status set to Fixed. Report unmarked time changes. Use the existing protected Current fields for comparison. Add new churches and make later timetable changes in the Church Portal.
