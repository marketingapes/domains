// LFMA-PILOT-2500 switchboard. Everything is OFF until Kyle approves.
// While any value below is null the pages run in preview mode: the forms validate and show the
// next step, but nothing is sent anywhere and no payment can be taken.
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
  checkoutUrl: null,
  orderUrl: null,
  onboardingUrl: null
});
