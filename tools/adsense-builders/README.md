# AdSense site generators

One folder per brand. Each `build.py` regenerates that brand's static content site
(home, articles, about/contact/privacy/terms, SVG illustrations, robots, sitemap)
into `<slug>/` at the repo root, per `docs/ADSENSE-SITE-SPEC.md`.

Run from the repo root, e.g. `python3 tools/adsense-builders/cgg/build.py`, then
`ADSENSE_BRANDS=cgg node --test tests/adsense-sites.test.mjs`.

Some scripts were written with an absolute output path (`/home/user/domains/<slug>`);
adjust `OUT`/`ROOT` at the top of the script if your checkout lives elsewhere.
Hand edits made after generation (e.g. copy fixes) must be mirrored in the script.

## Ad units (added Nov 28 2026)

The builders write the pages without display units. After running any `build.py`, run
`python3 tools/adsense-units/inject.py <brand>` to put the labeled units back on the article
pages (it is idempotent; `--check` shows whether anything would change).
`tests/adsense-units.test.mjs` enforces the rules: article pages only, at most 2 units,
between sections, labeled "Advertisement", responsive, collapse when unfilled, only the
real publisher and slot IDs already live on tonedntasty.com, never on legal, held, agency or tool pages.
