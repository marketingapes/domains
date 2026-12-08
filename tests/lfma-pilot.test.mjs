import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../lfma/'+p,import.meta.url),'utf8');
const offer=read('pilot/index.html'),start=read('pilot/start/index.html'),js=read('pilot/pilot.js'),disclosures=read('disclosures.html');

test('pilot checkout switches point only at QuickBooks and Make',()=>{
  const window={};runInNewContext(read('pilot/config.js'),{window});
  const c=window.LFMA_PILOT;
  assert.match(c.checkoutUrl,/^https:\/\/connect\.intuit\.com\/portal\/app\/CommerceNetwork\/view\/scs-v1-31918ccb/);
  for(const u of [c.orderUrl,c.onboardingUrl])assert.match(u,/^https:\/\/hook\.us2\.make\.com\/[a-z0-9]{16,64}$/);
  assert.equal(c.priceUsd,'2500.00');
  for(const html of [offer,start])assert.doesNotMatch(html,/hook\.us2\.make\.com|connect\.intuit\.com|zapier/i);
});
test('pay button only accepts an Intuit-hosted link and order posts only to Make',()=>{
  assert.match(js,/intuit\\\.com\|quickbooks\\\.com/);
  assert.match(js,/hook\\\.us2\\\.make\\\.com/);
  assert.match(offer,/id="payBtn"[^>]*aria-disabled="true"/);
  assert.doesNotMatch(offer,/id="payBtn"[^>]*href=/);
});
test('offer states the approved terms and makes no volume or outcome promise',()=>{
  const text=offer.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  for(const must of ['$2,500','one time','Your ad budget is separate','No one has signed yet','$322','About $54','not a law firm','not for referrals or signed cases'])assert.ok(text.includes(must),must);
  assert.doesNotMatch(text,/guarantee[ds]? (leads|cases|results)|10 confirmed|\$18\b|MultiPlan|VanderHahn|Devin|money back|refund/i);
});
test('every pilot page carries the network line and a disclosures link; no sticky footer call to action',()=>{
  for(const html of [offer,start]){assert.match(html,/Part of the Marketing Apes Network/);assert.match(html,/href="\/disclosures\.html"/);}
  assert.match(disclosures,/Part of the Marketing Apes Network/);
  assert.doesNotMatch(read('pilot/pilot.css'),/position:\s*(fixed|sticky)/);
});
test('no personal data in URLs: forms never GET, the setup link carries a reference only and is scrubbed',()=>{
  for(const html of [offer,start]){assert.doesNotMatch(html,/<form[^>]*(method|action)=/i);assert.match(html,/noindex,nofollow/);}
  assert.match(start,/name="referrer" content="no-referrer"/);
  assert.match(js,/history\.replaceState\(null, '', location\.pathname\)/);
  assert.doesNotMatch(start,/googletagmanager/);
});
