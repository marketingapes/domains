/* Wednesday live demo page settings. Change values here, not in index.html.
   endpoint: LFMA contact scenario hook (emails Kyle "LFMA CONTACT"), tagged source=demo_signup,
   so demo sign-ups never land on the Buyer Board as campaign orders. Set to null for a no-send preview.
   demoTime: the start time as Kyle writes it, e.g. "11:00 AM PT". null shows "time sent with your invite link".
   sofiaCall: the "Sofia calls you" screen. false hides it. Even when shown, it places no call (not wired). */
window.DEMO_CONFIG = Object.freeze({
  "pageId": "lfma-live-demo-wed-v1",
  "tenant": "lfma",
  "domain": "lawfirmmarketingapes.com",
  "campaignId": "LFMA-DEMO-20261216",
  "endpoint": "https://hook.us2.make.com/2mvwbgxa755d9vvbkfhdcin9nrstepk4",
  "demoDate": "Wednesday, December 16",
  "demoTime": "11:00 AM PT (2:00 PM ET)",
  "sofiaCall": false,
  "checkoutUrl": "https://connect.intuit.com/portal/app/CommerceNetwork/view/scs-v1-31918ccbc3f44fc79a77c6a0b752b54ca6b741d28bcc4e24b6ba19917492ae0058656e33d520492c9e304ff5e6e30e0a-0?locale=EN_US",
  "checkoutEnabled": false,
  "closes": "2026-12-18"
});
