# Approved service review — v162

The owner authorized these six changes after the PDF review: request greetings, restaurant draft retention during the current visit, singular service portal instructions, opening the restaurant tab on a fresh services visit, naming the 7 SAR ice item `كيس ثلج`, and making the existing FAQ phone numbers callable.

Restaurant submission still only opens a WhatsApp draft. Its basket and customer fields now remain in memory after opening WhatsApp and returning, including editing the selection and reopening the invoice. Restaurant details remain separate from other service identities. Background return preserves only restaurant details; other services retain their clearing behavior. A real document exit, reload or BFCache return clears personal details. No permanent browser storage or sent-order confirmation was added.

Visible portal instructions and the shared native request copy now address one guest. Campaign descriptions, unrelated marketing/FAQs, existing preview metadata, prices, recipient numbers and photos remain as approved. The initial restaurant selection yields to restored category state on internal navigation/Back. The 5 SAR `كوبان من الثلج` is unchanged.

Validation:

```sh
python site/build-site.py
python scripts/check-approved-service-batch.py
python scripts/check-order-analytics.py --compare-ref 8a947c83
python scripts/check-live-cutover.py http://127.0.0.1:8112
```

The service regression checks mobile/desktop, restaurant WhatsApp return, customer isolation, edit/reopen, real exit/reload clearing, category restoration, all three FAQ phone links, singular portals and both ice prices. The 24-flow analytics check intercepts WhatsApp and Google; comparison against the preceding release permits only the explicitly approved greeting change. `--live` on the service regression reads the published site through verified HTTPS and still intercepts all outgoing WhatsApp drafts and analytics.

The older `check-guide-source.py` targets the removed `.seating-extra-offer` markup and fails at that legacy selector; it is not evidence of a price/content change in this release. The historical privacy scripts also predate retained visit drafts; use the current service regression for restaurant lifecycle checks.
