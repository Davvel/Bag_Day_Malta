# Mass timetable curation release

Frontend v1.1.356 · API v1.1.62

## Review a locality

Open its Church Noticeboard editor and choose **Mass times**. In **Review locality Mass times**, select a MassReview .xlsx workbook. Keep App church ID and Schedule key intact. Put edits in Modified and mark the row Fixed. Use No Mass explicitly to clear a timetable. Blank Modified cells leave that season or date alone.

1. Choose **Compare Excel with saved times**. Review the saved and proposed values, additions and removals, and resolve conflicts. For ambiguous moves, use the individual Mass editor to preserve the right entry ID.
2. Choose **Apply Private corrections**. A repeat upload with the same corrections shows Already applied. Edits from another session require a fresh comparison.
3. Choose **Preview public timetable**. Review every proposed schedule, including those omitted from Excel, and confirm the church and time counts. Use **Set Visibility of [locality] to Public** only after that review. The next publication writes the updated schedules and manifest.

## Deployment

Back up the live Worker, database and published Mass snapshot. Review and apply the companion API migration schema/mass_visibility_v1.sql. Legacy or unmarked times are Private. The App church ID and schedule entry IDs are retained. The API publisher filters Private slots, their language records and their entry IDs out of the public JSON. The public catalogue still includes church details.

Coordinate deployment with the scheduled publication window. The existing Worker publication schedule can publish the new projection after deployment, including an empty public timetable until localities are approved. Validate the preview and publication using a test database and branch before enabling this in production. Devices with a cached snapshot may show earlier times until they check the manifest online.
