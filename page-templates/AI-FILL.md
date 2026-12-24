# The one prompt AI gets to make the next page

Give the cheapest model that follows instructions this, and nothing else:

```
You fill slots for a page template. Do not write HTML.
Template: swipe-base-v1. Slot limits: <paste swipe-base/slots.json "slots">
Last page (parent): <paste the parent's page_fills row as JSON>
Its numbers: <paste its v_page_results row>
Its film-room card: <paste "What worked" and "What didn't">
Goal: more people sent per visit for <claim_type>, same buyer rules.
Return JSON only: {"page_id": "...", "parent_page_id": "<parent>", "hypothesis": "<one sentence tied to the numbers>", <only the slots you change>}
Change one or two slots. Say people, never leads. Keep consent and legal text exactly as given.
```

Then: merge the returned slots over the parent row, insert it into `page_fills`, export, run `fill.mjs`. If `fill.mjs` refuses the row, send back only its error lines and ask again.

One or two changed slots per page keeps each test readable: when the numbers move, you know what moved them.
