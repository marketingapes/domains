# domain-engine · EE 2.0

One small API and one clock per domain. Same code for every domain; each domain gets its own
config file, Render project and env group. DIHAC is the first copy.

```
page (dihac-site)  ──POST /v1/intake──▶  dihac-api  ──▶  Make Campaign Kit intake (6777650)
                                            │               └─ BigQuery raw_lead_events · routing (LawRuler / email)
                                            │  receipt_id
                                            └─▶ Meta CAPI  QuizLead  (event_id = receipt)
                                            └─▶ GA4 MP     generate_lead (transaction_id = receipt)
browser pixel fires the same QuizLead with the same event_id → Meta dedupes.
dihac-worker (cron) ─▶ dihac-api private lanes ─▶ Make (Sofia call, text, email, social, nightly)
```

## What the API does
- `POST /v1/intake`: takes the `btl.intake.web/v1` payload the claim-check pages already send. It:
  - checks domain, campaign, phone and consent, and rejects bad leads before Make sees them;
  - stamps the IP, user agent and receive time;
  - relays the lead to Make;
  - fires the server-side conversions, only for a real lead with outcome QUALIFIED.
- Test leads (`?test=1`, `test.synthetic`, or the `x-engine-test: 1` header) are relayed but never fire conversions.
- `GET /v1/sofia/context/:campaign`, `GET /v1/campaigns`: need the token; no PII.
- `POST /v1/comms/{call,text,email}`, `/v1/social/post`, `/v1/campaign/request`: private lanes for AI seats and the worker, token only.
- Safety switches: `RELAY_DISABLED=1` (nothing leaves the service), `CAPI_ENABLED`, `GA4_MP_ENABLED`, and the worker's `JOB_*` flags. Everything starts off.

## Add a domain
1. Copy `domains/dihac.json` to `domains/<key>.json` and set its domain, origins, pixel and campaigns.
2. Copy `render.dihac.yaml` and rename `dihac` to `<key>`.
3. Create the Render project `<KEY>`, then put the hook URLs and tokens in `<key>-env`.
4. Gate ladder: health check → marked staging test lead → relay on → real test lead → CAPI test event → CAPI on → spend.

## Test
`node --test services/domain-engine/test/engine.test.mjs`
