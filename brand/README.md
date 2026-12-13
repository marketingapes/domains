# Brand swap

One logo in, every place that logo lives updated.

```
python3 tools/brand_swap.py --brand <id> --logo <file> [--bg "#hex"]
```

`brand/brands.json` has one row per brand: its site folder, the old logo paths its pages use, and every channel with how that channel gets the new logo.

**What the run does**
1. Writes the site's standard slot `<site>/brand/` (header logo, favicons, phone icon, 512 mark).
2. Points every page of that site at the slot. After this first run, later swaps only replace the files in the slot. Running it twice changes nothing.
3. Cuts a circle-safe square for each social channel into `brand/kits/<id>/` and writes `swap-plan.json`.

**Channel by channel**

| Channel | How the new logo gets there |
|---|---|
| Website logo, favicon, phone icon | This repo: branch, preview, merge deploys on Render |
| Facebook Page picture | Meta Graph `POST /{page-id}/picture` with the Page's token. Through Ryze today, through the Marketing Apes Meta app on Render once it is approved. Runs only on Kyle's yes. |
| Google Ads business logo | Google Ads image asset through Ryze, on Kyle's yes |
| Instagram, YouTube, TikTok, LinkedIn, X, Pinterest | No API sets these profile photos. The kit file is ready; the upload is a one-minute human step per account. |

Generated pages (for example `ma/campaign-sprint/demo`) are listed under `skip_paths` so their generator stays the owner.
