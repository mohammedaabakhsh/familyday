# Desktop service refinements — v146

The owner reports that the chalet games photo dominates the desktop page, the Back arrow should point the other way, and the accommodation navigation lost the phone design's gold identity. Baseline: `67b47ae959fbb03d4e601c20f8ec873325525e82`.

## Result

- Place the existing primary service photo beside its existing price, contents, notes and request action on desktop. Render photos at their natural aspect ratio with a 360px height limit and `object-fit:contain`; retain the complete photo and original file/quality. Apply the same limit to expanded package/session photos.
- Keep dining options/contents beside its photo, with the full pricing table beneath. Keep assistance sections below the paired layout at full width.
- Reverse the left-side desktop Back glyph and its icon/text flow; expand the label space. Preserve the link destination and history behavior.
- Restore the gold accommodation icon/label for cabins, chalet details and rest-house sections. Give it slightly more navigation room; retain teal for ordinary active sections. Add restrained gold emphasis to service prices.

`site/desktop.js` moves the existing nodes into a desktop layout wrapper, preserving event listeners, content, selections and controls. A WeakMap records the complete original child-node sequence; below the breakpoint those same nodes are restored in their exact order and the temporary wrappers are removed. No service/order view source is rewritten. The CSS changes remain scoped to desktop layouts at 1000px and above.

## Verification

- 55 service views across 1024, 1440, 1600, 1920 and 2400px: no overflow; visible photos are at most 360px high and remain uncropped; package/session photos are bounded when expanded
- The chalet games request button is visible in the initial desktop viewport instead of below the oversized photo
- Four controlled mobile before/after screenshots and service HTML are identical; desktop↔phone resizing restores the exact original service DOM
- Desktop restaurant/coordination recovery and requests from chalet games, cinema and dining open correctly; rest-house request state is retained on close/reopen
- 26 existing order deletion/re-addition checks pass; no outgoing message sent
- 82 routes, 82 aliases, 44 legacy hashes and 153 gallery photos pass
- Canonical data, prices, phones, existing phone styles and order-controller files remain byte-identical

The cutover test continues to require five equal phone navigation targets. Its desktop check now verifies five usable, non-overlapping targets with labels inside their bounds, accommodating the differentiated gold action rather than imposing the phone width rule on desktop.

Evidence: `site/audits/desktop-service-refinement-v146.json` and `site/audits/live-cutover-v146.json`. Screenshots and full geometry records are under `/workspace/familyday-desktop-review/v146/` during this task.
