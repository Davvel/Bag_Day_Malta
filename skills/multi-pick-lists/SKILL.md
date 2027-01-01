---
name: multi-pick-lists
description: Build or review framed multi-select and matching single-select pickers in Bag Day Malta, including animated disclosure, outside-click dismissal and per-field clearing.
metadata:
  version: v1.0.0
---

# Multi-pick lists

- Reuse [pick-list.mjs](../../js/pick-list.mjs) and [pick-list.css](../../css/pick-list.css). [Custom Filters](../../reuse/preferences.mjs) is the working example.
- Use a native button with `aria-expanded` and `aria-controls`. Show the field label or current single selection while closed. Add an underlined **Close List** when open. Keep the options framed and animate disclosure in both directions. Respect reduced motion.
- Use checkboxes for multiple selections and leave the list open while users choose. Use radios for a single choice and close after selection. Tapping outside the picker closes it. Escape closes the list and returns focus to its heading.
- Use the shared circled clear button inside the row only while that field is active. Clear just that field, and keep draft edits separate from saved filters when a dialog has **Save and apply**.
- Verify touch and keyboard use, focus after closing or clearing, narrow widths in both themes, and rapid open/close.
