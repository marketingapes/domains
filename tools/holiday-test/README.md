# Holiday test: 10 firms, campaign built in 30 minutes, starts Monday Dec 21 2026

Kyle (Dec 15): "I am looking for 10 or more firms who want to test out a Marketing and AI campaign over the holidays. Campaign built in 30 minutes." "AI signs them up, gets a campaign going starting Monday until the end of the holidays." "Then send invoices. Do live builds."

## The path, sign-up to live campaign
| # | Step | Who | How |
|---|------|-----|-----|
| 1 | Firm signs up at lawfirmmarketingapes.com/own/holiday-test/ | firm | form posts to Make hook "LFMA holiday test · firm sign-up" |
| 2 | Sign-up saved | AI (auto) | Make scenario 7462906 -> BigQuery ma_network.holiday_test_firms, status signed_up |
| 3 | Onboarding pack to Kyle | AI (auto) | same scenario emails kyleg@ "HOLIDAY TEST SIGN-UP: firm · plan · state" with the record, the welcome email text and his steps |
| 4 | Invoice ($499 or $1,500) | **Kyle** | QuickBooks |
| 5 | Agreement signed | **firm / Kyle** | |
| 6 | Welcome email to the firm | **Kyle** sends | text is in the pack |
| 7 | 30-minute live build | AI + Kyle | `python3 tools/holiday-test/build_firm.py firm.json --out <packs>` makes the firm page (lfma/holiday/<slug>/), the Sofia body and the paused campaign draft; POST the Sofia body through the Make Vapi write shell |
| 8 | Firm's counsel approves page + ads | **firm** | |
| 9 | Page live | AI | PR merge -> Render lfma-site |
| 10 | Ad spend on (only $1,500 plan) | **Kyle's yes + daily cap** | build the paused campaign from campaign-draft.json, read back the optimization event (must be Lead), then turn on for Mon Dec 21 |

## Gates before any firm's ads spend (not built yet)
- People intake hook for firm pages: the firm page form posts to `intake_endpoint`. None exists yet, so the page is preview (sends nothing). Needs: Make hook -> BigQuery -> Sofia outbound call (Vapi) + confirm text + firm notification, same pattern as the BTL Car Accident lane.
- A phone number for the firm's Sofia (buying a number costs money: Kyle's yes), or a callback-only setup.
- Lead event on the pixel from a TEST send on the firm page.
Rules: campaign-rules/ALL-CHANNEL-CAMPAIGN-RULES.md (conversion-only, last click 1-day/0-day, one CBO campaign per claim type, exclude converters).

## Firm record (build input)
`{"firm", "contact_name", "email", "phone", "website", "state", "city", "cities", "case_type", "plan", "intake_line", "color" (#rrggbb), "intake_endpoint", "is_test", "slug"}`
