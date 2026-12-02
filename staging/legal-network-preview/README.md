# DIHAC story-first | Synthetic staging build

DIHAC is the consumer entry point. A person starts with a statement. DIHAC can suggest the BTL network for mass tort or abuse or the separate NIL network for auto accidents or personal injury. LFMA sells paid marketing and operating services independently. SSDI remains a standalone regression on /dihac/ssdi/, not a DIHAC network route or default launch lane.

## Run and review

Run `node --test preview.test.mjs`. Start with `DEMO_MODE=synthetic node preview.mjs` and open http://localhost:8787/. Try the abuse, accident, and unclear examples. Choose not to share on a clear example; there should be no receipt. Choose to share, and follow /btl/ or /nil/handoff/ for that network's simulated receipt and outcome. Try a separate LFMA sample brief at /lfma/. Static stage resources remain noindex.

This is a fictional demo using browser-local routing rules, not a legal model or real case triage. Narrative text is not sent, stored in session storage, added to URLs, or passed to analytics. The server receives a fixed route fixture and sends no outbound traffic. Simulated receipt and outcome IDs are retained in memory for 30 minutes or until a process restart. Ambiguous or conflicting facts ask one clarifying question; if still unresolved, offer a public resource. Do not promise human review before a staffed queue exists.

Render's standalone Blueprint is staging/legal-network-preview/render.yaml. Do not apply the root production Blueprint. Keep preview deployments manual, noindex and synthetic. Do not submit tests through the older BTL staging homepage that points to a live Make webhook.

## Production release gates

- Approve legal reference sources, answer boundaries, actual pilot geography, referral and membership terms, data-handling and consent with the appropriate owner or counsel. Test disagreements, conflicting facts and lack of coverage; the demo heuristics are never a production classifier.
- Keep BTL and NIL routing and destinations separate. Activate only the first partner that confirms criteria, accepting capacity, test destination and status owner. LFMA agency requests go only to the agency CRM.
- Before accepting real data, bind staging-only storage and approved test connectors. Verify one same-ID test receipt and returned disposition and verify duplicate protection across retries and restarts. Capture consent evidence and TrustedForm where applicable. Do not replay legacy leads merely because a receipt is missing.
- Production releases, calls, emails, paid placement and ad spend require their separate activation. No traffic purchase before the chosen route can be verified. No SSDI auto-route until its lane is explicitly decided.
