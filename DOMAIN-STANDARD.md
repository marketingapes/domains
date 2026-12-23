# Domain standard: easy for search and AI to read

Kyle's rule, Dec 17 2026: "Lets make this a rule for every domain." Index and follow every page, submit the
sitemap in Google Search Console, and give every site an `llms.txt` and a `readme.md`.

Every domain in `ai-readable/standard.json` gets all of this, and every new domain or page gets it too.

## What every domain has

| File | What it is |
|---|---|
| `<folder>/robots.txt` | All crawlers welcome. GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot and Google-Extended sit in the `*` group, so they get exactly its rules. Points to the sitemap. Existing rules and groups (AdSense `Mediapartners-Google`, `Disallow` lines) are kept. |
| `<folder>/sitemap.xml` | Every indexable page, `lastmod` = the page's last commit date. Submit it in Search Console once per domain. |
| `<folder>/llms.txt` | Short plain summary for AI: who it is for, key facts, every public page with its description. |
| `<folder>/readme.md` | The fuller plain-text story of the site, plus the page list. |
| `<folder>/<key>.txt` | IndexNow key file (public by design). |

The words in `llms.txt` and `readme.md` come from `ai-readable/about/<folder>.md`, written only from what the
site's own pages say. The page lists are built from the pages themselves, so they stay true.

## Every public page

Kyle, Dec 22 2026: "optimize all pages seo Open graph the whole thing."

Each page in a sitemap has: a title, a meta description (its own words), a canonical address, Open Graph
title, description, address, type, site name and image, an X card, and the homepage has Organization and
WebSite structured data. The link preview image is a real 1200x630 JPEG (`<folder>/assets/share/card.jpg`,
made by `tools/share-cards.py` from `ai-readable/share-cards.json`), because SVG images do not show in
Facebook, LinkedIn, X or iMessage previews.

```sh
python3 tools/seo-audit.py      # per-site counts of what each page is missing
python3 tools/seo-fill.py       # add what is missing (never rewrites an existing title or description)
python3 tools/share-cards.py    # remake the preview cards after a name or line changes
```

Titles stay at 65 characters or less and descriptions at 50-170: `python3 tools/seo-lengths.py` shortens them from the page's own words (site name first, then the part after a colon; descriptions at a sentence end) and never touches page text. Choices a person made live in `ai-readable/seo-overrides.json`. Run it after any site builder, like the ad-unit injector. Tags carry no Kyle, Claude or AI-built credit.

Every public page's footer carries one plain link, "About this site (for AI and search)", to the site's readme (`python3 tools/readme-link.py`; DDM's builder adds it itself). It is visible text pointing to true facts, with no hidden words and no instructions to AI or search engines.

Share pictures are 1200x630. A portrait or square photo goes through `python3 tools/share-fit.py SRC OUT`, which keeps the whole photo so no head or face is cut off.

## Index, follow

Every page is `index,follow` unless one of these applies. Each has a reason:

1. **End of a form** (thank-you, not-a-fit, confirm, 404): nobody should land there from search, and a visit
   would count as a conversion. Gets `noindex,follow`.
2. **Private or one-client pages** (Perspective, portals, proposals, results, account screens). Gets `noindex,follow`.
3. **Copies** (preview, review, test, B versions, ad boards, demos, drafts, templates, archive). Gets `noindex,follow`.
4. **Generated campaign pages** under `/campaigns/`: the same pages sit on every domain and would compete with each other.
5. **Season over** (Black Friday, Cyber Monday, Thanksgiving): an existing noindex is kept.
6. **Held for Kyle** (`held` in `standard.json`): firm-branded pages (the firm owns them), survivor pages, pages a
   test pins as noindex, and pages a site's `robots.txt` already blocks. Left exactly as they are until Kyle says.

On sites that use the click-capture script (`/assets/ee-click.js`), a page joins the sitemap once it loads the
script, so every page search sends people to is measured. It stays indexable meanwhile.

## How to keep it true

```sh
python3 tools/ai-readable.py           # after adding or changing pages, then commit the result
python3 tools/ai-readable.py --report  # per-domain counts
python3 tools/ai-readable.py --check   # CI runs this and warns when something is out of date
```

- **New page:** run the tool. It flips a stray `noindex`, adds the page to the sitemap, `llms.txt` and `readme.md`.
- **New domain:** add it to `domains` in `ai-readable/standard.json`, write `ai-readable/about/<folder>.md`
  (Summary, Who it is for, What it offers, How it works, Key facts; only what the pages say, and people are
  people, never "leads"), run the tool, then verify the domain in Search Console and submit its sitemap.
- **IndexNow:** `.github/workflows/indexnow.yml` pings Bing and the other IndexNow engines with the changed pages
  about seven minutes after each push to `main`, once Render has deployed. Run it by hand with "all" to ping every page.
- **Google:** there is no ping. Google reads the sitemap submitted in Search Console, and the `lastmod` dates.

Operator notes that used to sit in `<folder>/README.md` (and were served publicly) moved to `docs/domains/`.
