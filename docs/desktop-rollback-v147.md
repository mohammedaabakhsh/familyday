# Original shared layout restored — v147

The owner withdrew the desktop redesign and requested the design from before desktop work. The active layout now matches v142 (`4941f4bc27f42583f9df518087cccf47e561c920`) on desktop and phone, including service galleries, original header and floating bottom navigation. The v145 desktop design and v146 refinements are withdrawn.

The application and template are restored from that baseline. Native documents no longer load desktop CSS or JS. Compatibility files are inert so cached documents cannot re-enable the withdrawn design; the old preview entrance returns to the real resort page.

The independent v143 loading improvements remain: earlier browser discovery of original hero images and fourteen pixel-identical lossless WebP map transfers. All original photographs and PNG maps are retained. Service data, prices, telephone recipients, copy and order controllers are unchanged.

Validation: nine original layout sources match v142 after release-key normalization; ten rendered phone/desktop page comparisons cover the resort, coordination gallery, chalet games, rest-house sections and chalet details. Evidence is in `site/audits/desktop-rollback-v147.json`. The existing cutover check covers 82 routes, 82 aliases, 44 legacy hashes and 153 gallery photographs. All 26 existing delete/re-add order checks pass, with outgoing drafts intercepted.
