# Bag Day Malta

For frontend UI work, follow the [Bag Day UI skill](skills/bagday-ui/SKILL.md) for shared close buttons.

For multi-pick lists and matching single-pick lists, follow the [Multi-pick lists skill](skills/multi-pick-lists/SKILL.md).

For Mass timetable, holiday override, or church-code review work, read [the Mass schedule review skill](skills/bagday-mass-review/SKILL.md) before investigating. Its companion review log records pending issues and manual confirmations.

Place all new or revised resume files in the `Resume/` folder. Keep versioned resume filenames intact.

## Minimal Scope Mode

Apply this policy to all future tasks in this repository.

For feature work, start with the narrowest matching row in the [Feature Index](docs/FEATURE_INDEX.md). Use the requested screen and action, such as **Add a problem** or **List all problems**. Open the relevant file at the listed search anchor and read only the section needed. Follow shared code or API references when the change depends on them. If an entry is missing or stale, search for the exact wording, selector, or handler in the feature folder before widening the search.

### Classify each request before starting

- **Trivial:** A small, low-risk, clearly defined modification.
- **Non-trivial:** A modification involving functionality, architecture, security, data integrity, or significant dependencies.

Classify requests automatically. Ask the user to classify a request only when genuinely necessary.

### Handling trivial requests

Minimise token consumption, context gathering, and execution time. Examples include changing a title, label, wording, colour, font size, or icon, adjusting margins, padding, or spacing, matching a banner height to another page, moving an existing UI element, and making an isolated CSS adjustment.

1. Use targeted searches and read only the relevant portions of files where practical. Avoid repository-wide exploration and investigation of unrelated functionality or past implementation decisions.
2. Reuse existing implementations and established patterns. Make the smallest change that satisfies the request and leave unrelated code alone.
3. Verify only what is needed to confirm the change. Run full builds, comprehensive regression tests, or extensive browser testing only when the change justifies them or existing project safeguards require them.
4. Keep plans, explanations, and completion reports brief. Stop once the change is complete and appropriately verified.

### Context efficiency

Reuse reliable knowledge from previous work. Retrieve additional context only as needed for the task, and reread unchanged files only for a specific reason. Avoid unnecessary tool calls, repeated searches, excessive reasoning, and redundant verification. Do not delegate trivial tasks to subagents.

### Escalation

If a trivial change reveals unexpected dependencies, shared components, or potential side effects, expand the investigation only as much as necessary. Thorough investigation remains appropriate for authentication and authorisation, security and privacy, database modifications, API changes, shared business logic, payments, data integrity, deployment and infrastructure, and other complex or high-risk functionality. Never sacrifice correctness or security to reduce token consumption.

### Completion reporting

For trivial changes, normally report only what changed, which files were modified, and what verification was performed, if applicable. Avoid repeating the request or adding unnecessary technical explanations.

### Guiding principle

Match the effort to the complexity and risk of the change. A single title change calls for inspecting and verifying that title. Maximise productive development while minimising unnecessary AI usage and cost.
