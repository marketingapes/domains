// PREVIEW ONLY: stand-in video (the Nov holiday sprint clip), checkout off, Sofia screen shown but unwired. Add ?state=before for the pre-Wednesday view.
// Edit values here only with Kyle's yes. Always-on replay page: watch, then pay.
// videoUrl stays null until Wednesday's recording exists; the page then points people to /live-demo/.
// checkoutEnabled stays false until Kyle's yes; payment is checked server-side before onboarding (lfma repo PR 17).
window.REPLAY_CONFIG = Object.freeze({
  "pageId": "lfma-replay-v1",
  "tenant": "lfma",
  "domain": "lawfirmmarketingapes.com",
  "campaignId": "LFMA-REPLAY-2026",
  "liveWhen": "Wednesday, December 16, 11:00 AM PT (2:00 PM ET)",
  "videoUrl": (/[?&]state=before/.test(location.search) ? null : "stand-in.mp4"),
  "posterUrl": null,
  "lengthMin": 20,
  "chapters": [0, 20, 40],
  "offerAt": 20,
  "cap": 100,
  "sofiaCall": true,
  "checkoutUrl": "https://connect.intuit.com/portal/app/CommerceNetwork/view/scs-v1-31918ccbc3f44fc79a77c6a0b752b54ca6b741d28bcc4e24b6ba19917492ae0058656e33d520492c9e304ff5e6e30e0a-0?locale=EN_US",
  "checkoutEnabled": false
});
