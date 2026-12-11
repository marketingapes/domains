// LFMA-PILOT-2500 switchboard. Switched ON 2026-12-08 on Kyle's ask ("create the page and email that gets us paid today").
// Set any value below to null and that page drops back to preview mode: the forms validate and show the
// next step, but nothing is sent anywhere and no payment can be taken.
// QuickBooks link id ...:1050474643950956253 (created 2026-12-08). Make scenario 7361368, hook 3160754.
//
// checkoutUrl   : the QuickBooks hosted payment link for THIS offer ($2,500 one time, build + first 30 days,
//                 ad budget separate). Must be created for this offer and read back from QuickBooks.
//                 Do not reuse the Sept "Campaign Sprint" $2,500 link, the $5,000 links or the $295 audit link.
// orderUrl      : Make webhook that records the order form in BigQuery (pilot.order_submitted).
// onboardingUrl : Make webhook that records the campaign setup answers (pilot.onboarding_submitted).
window.LFMA_PILOT = Object.freeze({
  campaign: 'LFMA-PILOT-2500',
  version: 'lfma-pilot-v1',
  priceUsd: '2500.00',
  checkoutUrl: 'https://connect.intuit.com/portal/app/CommerceNetwork/view/scs-v1-31918ccbc3f44fc79a77c6a0b752b54ca6b741d28bcc4e24b6ba19917492ae0058656e33d520492c9e304ff5e6e30e0a-0?locale=EN_US',
  orderUrl: 'https://hook.us2.make.com/r1m4ng26h34fsrn6y9gxqxubdrp70oc8',
  onboardingUrl: 'https://hook.us2.make.com/r1m4ng26h34fsrn6y9gxqxubdrp70oc8'
});
