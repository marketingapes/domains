/* LFMA demo page switch. requestUrl null = preview: the demo runs, nothing is sent.
   To switch on, set a Make webhook URL (https://hook.us2.make.com/...). Needs Kyle's approval. */
window.LFMA_DEMO = Object.freeze({
  campaign: 'LFMA-DEMO',
  version: 'lfma-demo-v1',
  requestUrl: null
});
