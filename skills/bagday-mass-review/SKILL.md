---
name: bagday-mass-review
description: Review Bag Day Malta Mass schedules and holiday overrides by church code, flag questionable sources and missing times, and respect manually confirmed schedules.
---

# Review Bag Day Malta Mass schedules

Version v1.0.13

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

- When one Bag Day record is the strongest match based on the official church name or dedication, locality, and venue evidence, use it to check live coverage and carry supported times into the preview. Document why it is the strongest match and flag any plausible duplicate by ID. For example, the Archdiocese identifies the Marsaxlokk parish church as the Santwarju tal-Madonna ta’ Pompej, which matches `church-179`; flag `church-178` as a possible duplicate. Leave duplicate cleanup outside the timetable change unless explicitly approved.
- Proceed with the supported scope when some times, seasons or dates are uncertain. Hold the specific entries that remain unresolved. Ask the user about church identity only when the evidence cannot distinguish plausible venues well enough to preview changes safely. Show the sources and proposed changes in the normal manual handover for the user to apply and publish.

- Review regular and special schedules separately. Skip a schedule with substantial Public coverage from Direct or Parroci sources and treat that schedule as complete for DOT imports. Apply prior manual confirmations within their confirmed scope.
- A schedule with zero Public Direct or Parroci slots qualifies for Public inserts supported by publicly accessible official church, parish, or diocesan pages. If the supported slot already exists privately, preview its reclassification and visibility change by entry ID instead of inserting a duplicate, and respect explicit instructions to keep a slot private. For intermediate coverage, assess and preview supported gaps for approval. Record the official URLs and verify identity, season, language, recurrence, and exact-date scope. Hold unresolved conflicts, uncertain applicability and incomplete dated replacements.
- Save the exact official URLs for each approved batch in the church's Mass evidence table, preserving existing links. The church editor displays these links on the associated record. Use the parish review batch's top-level source and per-change sources, including document page numbers where known. Show the sources in the preview and verify them with the saved schedule.
- Use `CRUD_Scripts/Update-DotMassTimes-v1.0.0.ps1` for one reviewed church per batch. Use the existing parish review format with `coverage: "partial"` and a `deleteEntryIds` array. Use `add` for weekday inserts or updates and `replace` for a supported complete timetable. Every omitted existing slot must match an explicit ID in `deleteEntryIds`. Use an empty array when there are no deletions. An empty dated replacement means No Mass.
- For the qualifying church and schedule, preview deletion of remaining slots only when the live database verifies both Private visibility and Other provenance. Exclude slots matched to supported updates. List each deletion by entry ID and schedule slot and include only approved deletions in the PowerShell handover. If live access is unavailable, show Public insert candidates and flag live eligibility and deletions as unverified.

### DOT PowerShell handover and verification

1. Give the user one self-contained PowerShell block. Define the full path to `bagday-api/CRUD_Scripts/Update-DotMassTimes-v1.0.0.ps1`, the absolute batch paths, a fresh preview root, and the expected slot count per church. Invoke the launcher in a child process with `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$launcher" -Step $step -BatchFile "$batch" -PreviewDirectory "$preview"`. Check `$LASTEXITCODE` immediately after each launcher call and stop on failure.
2. Run Preview for every church before prompting to apply any church. Review each `plan.json` and its saved `before.json`. Check the live schedule still qualifies, the slot count matches the agreed scope, and the listed evidence URLs match the reviewed sources. In a no-delete batch, accept Public Direct inserts and approved matching Private Other → Public Direct updates; stop on deletes or other transitions. Check any held or protected slots against the planned document. For Tas-Silġ, the tested handover preserved Saturday 06:00 and 18:00 in both seasons, including their private visibility.
3. Show the preview location, insert and update counts, and evidence links. Prompt once for the user to type `APPLY` after reviewing all previews. For each church, call Apply and then Verify against that church's exact preview directory. Apply takes a fresh backup and checks the target, revision, document, and evidence against the approved preview. Verification compares the database readback for both the schedule document and the church evidence table. Stop at the first failure. Recreate previews after a planner or batch change.
4. If a write fails, compare the saved before and after documents and revisions and inspect the captured Wrangler result before retrying. The live Mass document rejects external URLs. The parish review planner writes links to `mass_church_evidence` and verifies them separately. For legacy records with missing entry IDs, the planner resolves IDs before setting visibility and preserves the times and visibility of untouched slots.
5. Database readback completes the handover. The user publishes the verified schedules to production through the existing publish button.

When generating a parish workbook, use Good for recorded times with reasonable support and no specific unresolved issue. Use Missing where an applicable timetable is absent. Reserve Dubious for a specific discrepancy worth the editor's attention, such as a credible conflicting time, a published Mass absent from the app, or a date where the ordinary timetable is likely to mislead. A general season review flag or the absence of a date override alone does not make every row Dubious. Keep the specific evidence in the review log and leave parish confirmation to the editor.

When asked to prepare new findings for the database, add or revise the relevant entries in `bagday-api/data/mass-bulk-zejtun.json` or the active batch file. Reuse `CRUD_Scripts/Update_Mass_Bulk.ps1` and the existing [batch format](../../../bagday-api/MASS_BULK_UPDATE.md). Validate the changed entries and report them briefly. Run the bulk update or publish only when requested.

Use the existing provisional field for a date that needs review. The Church Portal includes the church in its Needs review filter while any date is provisional. Under Special dates, clear the affected date's Needs review checkbox when its times are confirmed, then save.

For returned parish workbooks with language entry enabled, parse each confirmed Modified time as Maltese (`mt`) when it has no suffix. Read a suffix such as `(en)` or `(es)` as the language code for that time, using the existing Mass language list. Validate the returned text before generating database changes. If a time is repeated with different languages, retain one start time with all its confirmed language codes.

For parish workbooks with a Status dropdown, include a row in the bulk update when its Confirmed checkbox is ticked or its Status is Fixed. Use the Modified values once per church and schedule key even when both apply. Good alone does not submit a row. In workbook v1.0.10 and later, read explicit `No Mass` as an empty times array. An applicable blank is unanswered. Flag submitted rows with applicable blanks before building a replacement batch, so they cannot silently clear existing times.

For the Gozo v1.4.1 checkbox-free trial, use the Status column alone. Confirmed and Fixed submit the row. Read columns by header so this layout and the checkbox layout use the same church and schedule keys.

The Gozo v1.4.2 initial-review workbook replaces that trial workflow. Use Original status for filtering and Editor status for the priest's response. Include only rows with a time change and Editor status set to Fixed. Report unmarked time changes. Use the existing protected Current fields for comparison. Add new churches and make later timetable changes in the Church Portal.
