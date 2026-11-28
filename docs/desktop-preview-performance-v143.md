# Desktop review and loading improvements — v143

The owner now requests a desktop design review and a fix for slow loading, while preserving the content, services and reviewed phone experience. Baseline: `4941f4bc27f42583f9df518087cccf47e561c920`.

## Review design

Open `/desktop-preview/` to see actual captures of the proposed design on any device. From a wide desktop window, its interactive-preview button activates a tab-scoped preview and opens the real native guide, rather than a second application or an iframe. The original order lifecycle deliberately supports top-level guide documents, so the review uses that same surface. The top review bar switches destinations and its exit button removes the tab flag and reloads the current production route.

Only an opted-in tab at widths of at least 1000px loads the preview module/style. Normal visits and phone visits do not request these assets. The native application calls an optional review decoration hook after rendering; no navigation/order/controller logic is replaced. Shared source views, catalogue text, prices, telephone numbers, form fields, original routes and WhatsApp messages are unchanged.

The proposal replaces the floating phone navigation with a desktop header, gives the three home pages a photo/text layout, puts destination cards side by side, enlarges desktop typography and controls, and opens the accommodation/service/contact layouts to the available width. It is a review, not an automatic replacement of the production desktop design. Sources: `desktop-preview/`.

## Loading changes published to normal visits

The builder adds a high-priority preload for the actual original first image on the destination page, each venue home and accommodation detail documents. A tiny inline activation exposes its URL only in the visitor browser, preserving text-only static sharing hints. This starts the same request before application/data execution; DOM image sources, loading attributes, photo resolution, all galleries and loading/retention policies remain intact. No deferred-image scheme is introduced.

Fourteen illustrated maps/tours now transfer lossless WebP derivatives. `scripts/build-lossless-maps.py` checks all four RGBA channels byte-for-byte after decoding, including transparency. The image dimensions, pixels, illustration/marker coordinates and every original PNG remain unchanged. Total illustrated-image transfer falls from 28,764,655 to 21,141,090 bytes, a 26.5% reduction. The only changes in their source modules are the image suffix; the build refreshes the affected visual-script cache keys. The original PNGs stay downloadable.

A single controlled cold-load comparison (120ms latency,512KiB/s download,2×CPU slowdown, cache disabled) measured LCP changes of 2092→1828ms for the resort home,2872→2724ms for the chalet home, and2832→1808ms for Dome 1. These are scoped laboratory observations, not guarantees for every connection or every page. The shared production layout styles and request controllers are byte-identical to baseline.

## Validation

- 33 desktop review views across 1024, 1280 and 1440px: no horizontal overflow, headings clear the header, real SPA navigation and exit work
- Phone/normal production visits do not load the review module or CSS; original production styles and canonical data are unchanged
- Preview restaurant deletion/re-addition and native coordination close/reopen retain their expected state; no message sent
- Existing order recovery: 26 checks pass; existing Back checks pass at phone/desktop/reduced-motion profiles
- Live-cutover local check: 82 canonical routes, 82 aliases, 44 legacy hashes and 153 gallery photos pass
- 24 cabin-tour views and 168 controls retain the original hotspot/arrow geometry; resort/chalet map controls pass at 390 and 1440px
- All 14 lossless images decode to their original RGBA bytes; original files and all visual-source content apart from the extension match baseline

Evidence: `site/audits/desktop-performance-v143.json`, `lossless-map-media-v143.json`, `visual-media-v143.json`, `back-navigation-v143.json` and `live-cutover-v143.json`.

To rebuild derivatives, install Pillow and run `python scripts/build-lossless-maps.py`; normal guide generation remains `python site/build-site.py`. No external booking platform or original ordering portal is edited.

## Preview entry correction — v144

The owner reports that the entry appeared to open the original site. The first entry unconditionally redirected to the main route, where activation depended on a1000px viewport and session storage. Replace that redirect with a dedicated responsive gallery at the same URL. It immediately shows real, pixel-preserving captures of the new design and switches between six pages without leaving the preview. It works in narrow windows, on phones and when storage is unavailable. Desktop viewers can explicitly enter the existing interactive mode; a cache-busting `v` value avoids a stale main document and is already excluded from public share links. The current-design link clears the review flag. No production layout, order code, sources or performance assets change.
