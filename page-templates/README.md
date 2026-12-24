# Page templates: Kyle picks the look, AI fills the slots

Built 2026-12-13. Stack: GitHub (this folder) + BigQuery (the fill sheet and the numbers) + Render (serves the pages) + Make (moves rows). The Drive tells the story (Templates folder + film-room cards). Nothing here is live.

## The loop

1. **Kyle drops a page he likes** in the Drive folder `02 TEMPLATES` (screenshot, link or HTML). Kyle knows marketing; that is the "human perspective".
2. **A template is made once** from it: `page-templates/<template>/template.html` + `slots.json`. Today there is one: `swipe-base` (swipe screens, screen 1 converts, button on every screen goes back to screen 1, full-screen button, no sticky bottom bar).
3. **One row per page** in BigQuery `marketing-apes-master-database.evolution_engine.page_fills`. AI only writes the slot values (about 1-2 KB of text). It never writes HTML.
4. **Fill**: the row is exported to `page-templates/rows/<page_id>.json`, then `node page-templates/fill.mjs` renders `page-templates/out/<page_id>/index.html`. Render serves `out/`.
5. **Numbers come back** in the view `evolution_engine.v_page_results` (people sent, qualified, tests, campaign spend), matched on the `page_id` every page sends with its form.
6. **Film room**: one card per page in the Drive (`01 FILM ROOM`): what changed, what worked, what didn't, with the numbers.
7. **Next page learns from the last**: the new row sets `parent_page_id` and a one-line `hypothesis`, and changes as few slots as possible (see `AI-FILL.md`).

## Why it costs so little

The template, the layout, the tracking and the rules are written once by people and code. Per page, AI gets one prompt: the parent row, its results row, its film-room card, and the slot limits. It returns only the slots it changes. No design work, no HTML, no long context.

## Commands

    node page-templates/fill.mjs                           # all rows/*.json -> out/
    node page-templates/fill.mjs --rows rows/x.json        # one row
    node --test page-templates/test/fill.test.mjs

Rows with `status: "live"` are refused unless `--allow-live` is given. That flag is only used after Kyle says yes to a page going live.

## Preview vs live

A preview has `noindex,nofollow`, no tag manager, `connect-src 'none'`, and its form posts nothing. Going live means: Kyle's yes, `status: live` in the row with an approved `webhook_url` and consent wording, the page copied to the domain's own folder (for example `nil/c/car-accident-az/`), and one real phone test before any spend. DNS is never part of this.

## Slots (swipe-base-v1)

See `swipe-base/slots.json` for limits. Main ones: brand_name, colors, kicker, headline, subhead, focus_object (`form` or `phone_chat`), cta_label, chat_lines, firm_name (named first in consent, Marketing Apes second), consent_text, screens (1-4, each title + body + up to 4 points), legal_text.

## Pulling rows from BigQuery

    SELECT TO_JSON_STRING(t) FROM (
      SELECT * EXCEPT(created_at, updated_at, preview_url, live_url, results_view, film_room_card_url, created_by)
      FROM `marketing-apes-master-database.evolution_engine.page_fills` WHERE page_id = 'PAGE_ID') t

Save the output as `rows/<page_id>.json` and commit. (Today a person or an AI seat runs this; a Make scenario can do it later once the path is proven by hand.)
