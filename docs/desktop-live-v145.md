# Approved desktop design — v145

The owner approves the desktop proposal and explicitly requests making it the normal computer version. Baseline: `f54fc93fd39f16759376d5755502a2e7dbec7d4f`.

## Implementation

`site/desktop.css` promotes the approved design at widths of at least 1000px. The native template loads it with the matching media condition. `site/desktop.js`, preloaded with the existing startup modules, decorates the desktop header during the normal render cycle. The design requires neither session storage nor a review entry. No review bar appears on production pages.

The CSS matches the approved preview, removing only its 46px review-toolbar offset. Navigation sits in the desktop header, venue homes use the approved photo/text layout, accommodation/service cards and typography use the available width, and detail/gallery layouts use the approved desktop spacing. The same shared rules apply across the resort, chalet and rest-house native guide. Focused maps/tours retain their full viewport and working controls.

The original mobile CSS files and all canonical data/price/phone/message sources are unchanged. Below the breakpoint the new stylesheet has no effect and the header decorator does not modify the DOM. Crossing the breakpoint restores the exact original header content and `aria-hidden` state. The original request controllers, lifecycle, portal layouts, illustrated-map assets and v143 loading improvements remain unchanged.

`desktop-preview/` retains the approved captures as a review reference and links to the now-live site. Its link no longer activates legacy preview state. The former preview module/style remain available for older cached documents, but the current application no longer imports or executes them.

## Verification

- 60 desktop page checks across 1024, 1280, 1440 and 1920px: correct header placement, no overflow/overlap, no preview toolbar, and normal SPA navigation
- All 15 representative native page types/venues tested, including accommodation lists/details, restaurant/services, coordination/dining/cinema, contact and comparison
- Six 390px mobile screenshots match the previous version pixel for pixel; chalet details use a controlled same-origin HEAD-document/application baseline to avoid cross-origin opacity compositing differences in thumbnail corners
- Resizing desktop↔phone restores the exact mobile header without reloading or replacing order forms
- Desktop restaurant deletion/re-addition and native coordination close/reopen pass; no outgoing message sent
- Existing request recovery suite: 26 checks pass
- Canonical cutover review: 82 routes, 82 aliases, 44 legacy hashes and 153 gallery photos pass
- Resort/chalet map controls and iframe bounds pass at 390 and 1440px
- Catalogue, service data, guide copy, structured data, existing production styles and order-controller files remain byte-identical to baseline

Evidence: `site/audits/desktop-live-v145.json` and `site/audits/live-cutover-v145.json`. Reference screenshots and full geometry records are under `/workspace/familyday-desktop-review/live-v145/` during this task.
