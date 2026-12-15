# Mass time verification

Admin v1.1.366 · API v1.1.65

Open Bag Day Admin, then Mass time reports → Verify Mass times. Choose a locality and search. The tool checks each church's Private times using live web search and proposes only exact matches. Open each source to confirm the church, locality, schedule period and time. Select the records to approve. Date overrides replace the full day's schedule, so an incomplete match stays Private and a fully matched date is selected together.

Approval saves the reviewed source URL, evidence and verification timestamp per time, and sets that time Public. Publish Mass data when you want the updated timetable to reach Find a Mass. A preview expires after one hour. If someone edits a timetable in the meantime, run the review again.

## Worker setup

Set OPENAI_API_KEY and MASS_VERIFICATION_SIGNING_KEY as Worker secrets. Use a separate random signing key of at least 32 characters. Optionally set MASS_VERIFICATION_MODEL to a Responses API model that supports live web search and structured JSON. The default is gpt-5-mini. Research runs only on request, one church at a time, and uses the configured OpenAI account. The model receives church and timetable details for comparison. The API handles database writes after an administrator approves the signed results.

Deploy the API and frontend through the existing release process. The workflow adds no database migration. Perform a signed-in test with a small locality and inspect the sources before making anything Public.
