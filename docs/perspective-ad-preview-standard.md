# Perspective: screenshot-first ad and film room standard

**Client view:** Marketing shows a dated, actual platform-rendered screenshot first, with the placement and capture date. A verified shareable preview and a permitted Drive download are optional. Never send a client to an ad-account-only URL. A capture shows what ran; delivery status comes from separately dated platform evidence.

**Back end:** Render reads the campaign-scoped, approved asset manifest; BigQuery retains the canonical client, campaign, platform, creative/ad mappings, version, immutable asset reference and capture date. Match ad IDs to their creative and deduplicate when several ads share the same creative and placement. Do not move spend, attribution, or lead records into Drive.

**Film room:** Drive is a client-facing part of Perspective: keep dated, versioned, client-safe exports for ads, reports, briefs, strategy and change logs. Link the exact file or campaign folder only after checking intended access (including inherited access). Preserve prior versions and link the current verified capture from Marketing. Never publish or repurpose an internal folder to fix a permission gap.

## Rendering contract

Inside the authenticated, campaign-scoped Marketing response, `ad_creatives` is an optional array with `campaign_id`, `label`, `placement`, `captured_on` (YYYY-MM-DD), `image_path`, and `alt`. The renderer only uses the session's own client/campaign and a same-origin raster under `/portal/<client>/ad-previews/`. Include optional `preview_url` + `preview_verified: true` only for a supported public share link verified without ad-account access. Include optional `drive_url` + `drive_verified: true` only after verifying folder/file access for the actual recipients. No short-lived iframe tokens, Ads Manager deep links, creative tokens, or session details. Do not put private material on public static paths; the checked-in pilot image contains only public-facing ad artwork.

## Handoff

- **Capture owner:** render from the actual platform preview, crop away account and browser chrome, check for sensitive content, version the capture, and confirm the creative match.
- **Build/release owner:** check in an approved capture or wire the campaign asset manifest; test the preview and record the rollback commit before changing Render.
- **QA:** use an authorized client session on mobile and desktop. Marketing should show the correct dated capture; optional links must work without an ad-account role. Sign-out and unrelated campaign/viewer must not render the capture. Confirm leads, statuses, spend and outreach were not changed.
- **Non-goals:** no change to ad copy, budgets, tracking, intake, or permissions. The VanderHahn pilot has one capture and does not require a backend restart; adopting the manifest for the rest of the network needs the Render feed integration and per-portal review.
