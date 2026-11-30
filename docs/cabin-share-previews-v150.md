# Cabin-only photo sharing trial

The owner requested photo previews for the twelve cabin detail links only, using
existing cabin gallery photos without people. This is a separate, immediate trial
from the pending November 30 PDF review changes. Destination, catalogue, shared
garden, tour and service links retain their existing text-only previews.

The `image` objects in `site/share-metadata.json` record the selected original,
preview URL, dimensions and alt text. Every selected source was visually reviewed
and belongs to the corresponding cabin's existing gallery. The two dome units
share the same approved exterior photo, as do the two Greek units, consistent
with their existing shared gallery photos. The twelve JPEG previews are mechanical
1200×630 crops of the originals; no people were removed or generated. The original
files, gallery URLs, photo loading, layout and visible copy are unchanged.

`site/build-site.py` emits crawler-readable Open Graph and Twitter image tags only
for cabin detail routes with reviewed entries, and never for redirect documents.
`updateShareMetadata` applies and removes the same metadata during in-site navigation.
The existing original titles and descriptions remain intact until the separate
content review is implemented. All other routes keep `max-image-preview:none`.

Checks: `python scripts/check-cabin-share-previews.py` validates the image scope
across all generated HTML documents, source-gallery membership, JPEG dimensions,
original titles/descriptions and alt text. Browser checks additionally cover
direct entry and in-site transitions between cabins and text-only destinations.
No WhatsApp message is sent. WhatsApp's final preview rendering and cached copies
are controlled by WhatsApp; the delivered test links expose the verified metadata.
