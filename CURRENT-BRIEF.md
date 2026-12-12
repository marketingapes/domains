# Current brief

The [CURRENT-BRIEF in the Evolution Engine 2.0 shared drive](https://docs.google.com/document/d/1YychFoH-QpY8qHgZSKJqZ7MI7-g_hkj5KP-WDIKBBa4/edit) is the authoritative operating brief. Read it before making domain, campaign, or infrastructure changes. Record new decisions there so the repository does not carry a second operating brief. The October 23 snapshot remains in Git history.

## DIHAC launch handoff

- The live Glassman SSDI entry is [doihaveaclaim.ai/ssdi/](https://doihaveaclaim.ai/ssdi/), released through [PR #551](https://github.com/marketingapes/domains/pull/551). The thank-you page, shared quiz script, existing intake, and live campaigns are outside the cleanup.
- [PR #549](https://github.com/marketingapes/domains/pull/549) was closed without merging. The proposed `/check/` disability entry would have duplicated the live SSDI path.
- [PR #550](https://github.com/marketingapes/domains/pull/550) remains under review for production. See the Drive brief for the Make guard proposal and release decisions.

## Release checks

The DIHAC Render site uses checks-pass auto-deploys. AI-seat merges may not trigger GitHub Actions. After an approved merge that affects DIHAC, manually dispatch **Domain release checks** on `main`, verify the check passed for the merge commit, then verify the corresponding Render deploy. Do not dispatch against an unrelated commit as release evidence.
