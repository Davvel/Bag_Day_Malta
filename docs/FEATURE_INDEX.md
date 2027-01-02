# Bag Day Malta Feature Index

Version v1.1.543

For wording or appearance changes, pick the location where the user sees the element. Start with the file and search term in that row. Open the behavior file only when the change involves what the element does.

| Feature or visible wording | Location | Wording or markup | Appearance | Behavior |
| --- | --- | --- | --- | --- |
| Give or Sell, reuse | Home shortcut | [index.html](../index.html), `reuseModeButton` | [css/home-redesign.css](../css/home-redesign.css), `reuse-shortcut` | |
| Give or Sell, reuse, listings | Feature page | [reuse/index.html](../reuse/index.html), `Give or Sell` | [reuse/style.css](../reuse/style.css) | [reuse/app.mjs](../reuse/app.mjs) |
| Find a Mass, Mass finder | Home shortcut | [index.html](../index.html), `massFinderShortcut` | [css/home-redesign.css](../css/home-redesign.css), `mass-shortcut` | |
| Find a Mass, Mass finder | Feature page | [mass/index.html](../mass/index.html), `Find a Mass` | Inline styles in [mass/index.html](../mass/index.html) | |
| Filter ribbon, filter fold, filter handle | Give or Sell and Find a Mass | [reuse/index.html](../reuse/index.html) and [mass/index.html](../mass/index.html) | [css/filter-ribbon.css](../css/filter-ribbon.css), shared | |
| Sponsors, sponsor carousel | Home | [index.html](../index.html), `sponsorPanel` container | [css/sponsor-carousel.css](../css/sponsor-carousel.css) | [js/sponsors.js](../js/sponsors.js) and [js/sponsor-carousel.js](../js/sponsor-carousel.js) |

Add an entry when work reveals a useful file or selector. Update existing entries when the relevant file or selector moves. Keep paths relative and describe shared styling where a change affects more than one screen.
