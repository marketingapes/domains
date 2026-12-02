# Marketing Apes legal network | synthetic preview

**LFMA sells paid marketing and operating services. DIHAC is the separate consumer network.** A firm can buy services without joining the network. NIL is the first local injury intake door. BTL handles consumer intake and the simulated firm receipt and status trail.

| Brand | Preview route | Current production Render service |
|---|---|---|
| DIHAC | /dihac/ and /dihac/ssdi/ | dihac-site (domains/main, publish dihac) |
| NIL | /nil/ | nil-site (nil-site/main; verify domain attachment before a release) |
| BTL | /btl/ | btl-site (domains/main, publish btl) |
| LFMA | /lfma/ and /lfma/brief/ | lfma-site (domains/main, publish lfma) |

Run `node --test preview.test.mjs`. Then `DEMO_MODE=synthetic node preview.mjs` and open http://localhost:8787/. Use the landing pages with the same tab to trace their events. Test identifiers expire after 30 minutes or a process restart. The server accepts fixed fixtures only. It has no provider credentials or outbound connectors, no live form, no cross-site analytics, no real buyer delivery, no phone or email, and no real customer records.

## Render setup

Use the isolated source branch `stage/legal-network-preview-20261202`. The standalone Blueprint is `staging/legal-network-preview/render.yaml`, not the repo-root production Blueprint. The standalone free preview has automatic deploys and PR previews disabled. Its only config value is DEMO_MODE=synthetic. Do not repoint production services or use the older lfma/feat/btl-quiz-only BTL staging site to submit tests: that site's source points at a live Make webhook.

## Production release gates

1. Do not sync this Blueprint with production. The DIHAC network and LFMA commercial pipeline stay separate at data and routing level. DIHAC/NIL consumer submissions enter the BTL capture and routing pipeline; LFMA briefs go to the agency CRM, never to a firm.
2. Enable one real consumer route first: existing BTL-SSDI-001, with source domain distinct from the campaign identifier. Reconcile existing Meta, Sheets, BigQuery and delivery receipts privately; keep original firm assignment and do not replay missing receipts. Confirm participating firm's criteria, current capacity, test destination, and outcome owner. No artificial acceptance or signed statuses.
3. Before allowing real data, approve page disclosures and consent by channel; validate required TrustedForm capture/retention; separate staging and production BigQuery/Make/Sofia configuration. Production capture must retain claim/lead/session IDs, campaign/page/source attribution, consent evidence, and TrustedForm where required. Keep personal data out of browser analytics.
4. Bind staging-only storage, router and authorized test destination. Verify duplicate capture and handoff protection across retries and restarts using durable keys; the preview's in-memory behavior isn't a production persistence test. Verify affirmative firm receipt and returned outcome against the same delivery ID.
5. LFMA paid scopes: confirm pricing, owner, CRM destination and approved reply before accepting real briefs. Proof before launch: one LFMA staging brief in the agency CRM; one SSDI test end to end; one NIL test only after its route and consent are approved.
6. Production release, outbound activation and ad spend remain separate gates.
