# Approved website review — v151

The owner finished the PDF review and authorized implementing the accepted changes on November 30, 2026. Package audience descriptions remain deferred. The existing desktop/mobile design, carousel, room filters, package summaries, borders and original photo galleries remain in place.

- Venue headings use the brand names, with two explicit description lines. The resort introduction uses the owner's exact approved copy. The shared slogan stays on the destination picker; venue photo overlays now place the existing geography line at the bottom.
- The 12 approved cabin descriptions replace the old introductions. Classic/Royal shared-booking details remain in their dedicated boxes. Capacities, facilities, source pricing and policies are unchanged.
- The review link says `شاهد تقييماتنا (1,733)` alongside the existing 4.7/5 display. `review-rating-source-v151.json` records the checked official Maps source, place ID and matching phone. The number is a checked snapshot, not a live counter.
- The destination picker says `اختاروا وجهتكم`, with plural visitor-facing guide copy. Its small footer places جدة on the right and existing Instagram/Snapchat/WhatsApp links on the left. Short-screen rules reduce gaps so the footer fits without scrolling; card/photo/font/logo sizes are preserved.
- `قارنوا أكواخ الأزواج` selects the two dome houses and pyramid on request. Manual selection/removal still works. Services initially shows the four category buttons without selecting/opening the restaurant; history can restore an earlier choice.
- The 12 cabin pages include their same visible name, description and first original photo in initial HTML. Application rendering replaces this content, leaving one heading and the existing gallery/detail design.
- `build-responsive-media.py` creates mechanically resized WebP display variants at quality 95, retains color profiles, and keeps originals intact. Browser `srcset` selects files for cards/heroes/thumbnails. Main galleries and zoom retain original sources. Preload hints match responsive hero/card selection.
- Existing v150 photo-sharing previews remain restricted to the 12 cabins, using the previously inspected photos without people. Other routes are still text-only.

## Validation

- `scripts/check-approved-review-v151.py`: four entry sizes (320×568 through desktop), all 12 cabin descriptions and original galleries/zoom, comparison shortcut plus manual removal, services category interactions, package descriptions deferred; zero browser errors.
- `scripts/check-live-cutover.py`: 82 routes, 82 preview aliases, 44 legacy hashes, 153 gallery photos, protected ordering documents and source data, link checks and sharing checks; zero errors. Outgoing messages are intercepted, never sent.
- `scripts/check-cabin-share-previews.py`: 202 HTML documents, 12 image previews only.
- Source hashes for all 136 resized originals verified unchanged. All stored display variants are smaller than the original.
- Measured at 390×844: destination-card image bytes reduced 83.5% at DPR 1 and 43.4% at DPR 2; dome thumbnail image bytes reduced 79.7%. Resort hero uses the original at DPR 2 to preserve resolution. These are image-transfer comparisons, not a claim about overall page load time.
- Audit JSON and visual evidence are under `site/audits/*v151*`.
