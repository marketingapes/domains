# LFMA $2,500 pilot checkout (LFMA-PILOT-2500)

Status: ON since 2026-12-08 (Kyle's ask). Live: the QuickBooks link, the order + setup webhook (Make scenario
7361368, hook 3160754), BigQuery table `pilot_order_events`, and an email to Kyle for each form. NOT built yet:
payment detection (scenario 2), the automatic welcome email (3) and results page creation (5). Until then Kyle
sees the payment in QuickBooks and the welcome email is sent by hand.

## What a firm does

1. `/pilot/` : reads the offer, fills in the order form (firm, contact, case type, states, ad budget range, terms box).
2. Pays $2,500 on the QuickBooks hosted page (card or ACH). Card and bank details never touch this site.
3. Gets a welcome email with a link to `/pilot/start/?t=<order reference>`. The link carries the reference only.
4. Answers the campaign setup questions (criteria, turn-downs, intake phone and backup, hours, delivery,
   results page logins, responsible attorney, kickoff times).
5. Kyle confirms kickoff, sends ads and screening for approval, and a separate prepaid ad budget invoice.

## Pages in this change

| Path | What it is |
|---|---|
| `lfma/pilot/index.html` | Offer + order form + pay step |
| `lfma/pilot/start/index.html` | Setup questions after payment |
| `lfma/pilot/config.js` | The three switches (all `null`) |
| `lfma/pilot/pilot.js`, `pilot.css` | Shared logic and styles |
| `lfma/disclosures.html` | Disclosures page the footer links to (draft wording, noindex) |
| `tests/lfma-pilot.test.mjs` | Fails the build if the page ships switched on by accident, promises results, or drops the footer |

## Automation to build after approval (Make + Render only, no Zapier)

Every step writes one row to BigQuery `marketing-apes-master-database.evolution_engine.pilot_order_events`
(`event_id`, `reference_id`, `event`, `occurred_at`, `payload` JSON, `source`). BigQuery is the record.

| # | Trigger | Scenario does | Event written |
|---|---|---|---|
| 1 | Order form webhook | Validate, store, email Kyle | `pilot.order_submitted` |
| 2 | QuickBooks "Watch Payments" (existing Make connection "Marketing Apes LLC") | For each new $2,500 payment, match to an open order by payer email, then firm name | `pilot.paid` or `pilot.payment_unmatched` |
| 3 | After `pilot.paid` | Send the welcome email with the setup link | `pilot.welcome_sent` |
| 4 | Setup form webhook | Store answers, email Kyle the kickoff brief | `pilot.onboarding_submitted` |
| 5 | Kyle marks kickoff done | Create the firm's Perspective results page, send logins | `pilot.portal_ready` |

### Payment detection: what is known and what is not

- Known: the QuickBooks tools can read how many payments a payment link has taken (`payments_count`), and Make has a
  QuickBooks connection to the Marketing Apes LLC company with a "Watch Payments" trigger and a "New Event" webhook listener.
- Not proven yet: which QuickBooks record a payment-link payment creates (Payment or Sales Receipt) and whether it
  carries the payer's email. That needs one real payment through the new link. Until it is proven, step 2 runs with a
  fallback: any $2,500 payment that cannot be matched emails Kyle, and the firm still gets its welcome email within
  one business day by hand.
- One shared link cannot carry the order reference. If matching by email turns out to be unreliable, the fix is a
  single-use link or invoice per firm created by Make at order time.
- Step 5 is not automatic today. A results page is created per firm by hand (see `lfma/portal/`).

### Welcome email (draft, from Kyle, plain text)

Subject: Welcome to the pilot. One link to get started.

Hi {first name},

Thank you. Your $2,500 payment for the pilot came through, and QuickBooks has sent your receipt.

One thing to do now, about ten minutes: {setup link}

It asks for your criteria, who you turn down, your intake phone and hours, and who should see your results page.
I build your campaign from those answers.

After that I will confirm a 20 minute kickoff call, send you the ads and screening questions to approve, and
send a separate invoice for your ad budget. Your 30 days start when your approved ads are running.

Kyle Gosselin
Marketing Apes · Law Firm Marketing Apes
760-521-1485

Marketing Apes is a marketing company, not a law firm. No number of inquiries or signed cases is promised.

## Go-live order (each step proven before the next)

1. Kyle approves the page copy and the offer terms.
2. Create the QuickBooks link for this exact offer, read it back, set `checkoutUrl`.
3. Create the BigQuery table and scenarios 1 and 4, test with a synthetic order, set `orderUrl` and `onboardingUrl`.
4. One real $2,500 test payment (refundable) to prove scenario 2 and the welcome email.
5. Remove `noindex` from `/pilot/`, add it to the sitemap, put the page link in the blast.
