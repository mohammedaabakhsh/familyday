# Comparison and venue refinements — v152

The owner requested clearer discovery of the couples comparison, removal of geography from its heading, lower location overlays on all three venue photos, and a chalet introduction that describes its audience.

- The couples shortcut now has a distinct panel listing Dome 1, Dome 2 and Pyramid, with a primary button explicitly offering their three-way comparison. The manual picker follows with an “or choose yourselves” explanation. Selection and removal behavior remain unchanged.
- The shared heading helper accepts an optional `showLocation` flag; only the resort comparison opts out. Other page headings retain their existing behavior.
- Venue geography text sits 12 CSS pixels above the photo edge on all three home pages. Explicitly reset its old short-screen margin so the position is consistent across the separately loaded venue styles.
- Chalet introduction: `شاليه من دورين بمجلس مستقل ومدخل خاص` / `لجمعات العائلة والأصدقاء بخصوصية وراحة`. Its text-only sharing description matches. Resort and rest-house introductions remain unchanged.

Validation: exercised 320×568, 390×844 and 1440×900; comparison starts unselected, shortcut selects IDs 1/12/2 and displays three columns, manual removal works; no horizontal overflow or browser errors. All nine measured location gaps are 12px. Inspected mobile screenshots. Static sharing check still passes 202 documents with photos only on the 12 cabin pages. Protected ordering-file hashes and original catalogue, pricing, galleries and responsive media data match v151.
