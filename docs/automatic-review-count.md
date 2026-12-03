# Automatic resort review-count updates

The resort badge reads `resortReviews.reviewCount` from `site/guide-copy.json`.
The update changes that count when Google confirms an increase; the badge design,
4.7 rating, stars, review link and other site content stay as approved.

## Source and validation

`scripts/update-resort-review-count.py` reads the public Google Maps place document
linked by the badge, then follows its own public place-data preload URL. It needs
no API key or paid service. It verifies the exact place ID and phone against
`docs/review-rating-source-v151.json` before accepting a positive integer count.
That historical document remains an immutable record of the initial 1,733 reviews.

The public Maps response can change. Missing data, an unexpected place, invalid
numbers, redirects or source errors fail the update before writing anything;
the last saved count remains visible. A lower observed count does not reduce the
counter, as requested. No individual reviews or visitor information are stored.

## Schedule and publication

`.github/workflows/refresh-resort-reviews.yml` starts daily at 03:17 UTC
(06:17 Saudi Arabia). The script fetches only when two UTC calendar dates have
passed since `checkedAt`; it skips the intervening day. Date comparison avoids
adding an unintended third day when a runner starts a few minutes earlier than
the previous run. GitHub's scheduled jobs may start later than their scheduled time.

Each successful check saves its timestamp, even if the count did not increase.
The workflow commits only `site/guide-copy.json` using the repository's
`GITHUB_TOKEN`, then explicitly requests a build of the existing branch-based
GitHub Pages site. Bot commits alone do not trigger those Pages builds.
No hosting configuration or additional secrets are required.

The workflow also supports a manual run with `force=true`, and checks immediately
when the workflow or updater is changed on `main`. Its own data commits do not
retrigger that push rule. Concurrent refresh runs are serialized.

## Checks

```sh
python -m unittest discover -s tests -p test_review_count_update.py -v
python scripts/check-review-count.py
python scripts/update-resort-review-count.py --force
```

The first command tests identity validation, cadence, valid increases and keeping
saved data on failure. The second tests the actual badge at three viewport widths
with both current and future counts. The last command performs a real check and
can update the count and verification timestamp.
