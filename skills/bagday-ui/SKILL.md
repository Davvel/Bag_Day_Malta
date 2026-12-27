---
name: bagday-ui
description: Find and reuse approved Bag Day Malta UI patterns when adding or editing screens, dialogs, panels, and controls.
metadata:
  version: v1.3.0
---

# Find the existing pattern first

Follow the user's requested wording and behavior. If a mismatch with the current implementation calls for a substitution, explain it to the user and get their approval before making the substitution.

1. Before building a control or panel, check the project's shared components, styles, and similar screens. Use the closest approved example as the reference.
2. Reuse the whole pattern through its shared component or styles. For a dialog, check the close button, corner radius, backdrop and blur, spacing, and keyboard focus. If a suitable pattern exists only inline and another screen now needs it, share the existing implementation so future fixes reach both.
3. Before handing back visible changes, compare the new screen with its reference at mobile width in both supported themes. Keep the approved pattern unless the task calls for a change.

## Shared close button

Use the native close button from [close-button.css](../../css/close-button.css) for every dialog or panel close control, in static markup and generated HTML.

```html
<button type="button" class="bag-close" aria-label="Close settings"></button>
```

Attach the screen's existing close handler and use an accessible name that identifies the panel. Keep appearance in the shared stylesheet. It draws the small blue circle with a thin muted border and white X inside a 44 px tap target. The blue ring appears only on visible focus. Load the shared stylesheet on any new document that uses the button, including embedded previews. Keep action labels such as Cancel, Delete, and Save on their existing controls.

## Frontend handoff

Leave frontend changes in the local working tree for the user to review. The user handles commits and pushes to `origin` when ready to publish through GitHub Pages.
