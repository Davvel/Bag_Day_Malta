---
name: bagday-ui
description: Maintain shared Bag Day Malta UI controls when adding or editing a screen, dialog, panel, or close button.
---

# Shared close button

Use the native close button from [close-button.css](../../css/close-button.css) for every dialog or panel close control, in static markup and generated HTML.

```html
<button type="button" class="bag-close" aria-label="Close settings"></button>
```

Attach the screen's existing close handler and use an accessible name that identifies the panel. Keep appearance in the shared stylesheet. It draws the small blue circle with a thin muted border and white X inside a 44 px tap target. The blue ring appears only on visible focus. Load the shared stylesheet on any new document that uses the button, including embedded previews. Keep action labels such as Cancel, Delete, and Save on their existing controls.
