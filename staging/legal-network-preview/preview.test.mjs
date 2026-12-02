import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {buildServer} from './preview.mjs';
import {examples,suggestPath} from './public/story-routing.mjs';
let server,base;
before(async()=>{server=buildServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;});
after(()=>new Promise(r=>server.close(r)));
const post=async(route,payload,headers={})=>{const r=await fetch(base+'/api/simulate/'+route,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(payload)});return [r.status,await r.json()];};
test('all brand pages render and are excluded from indexing with no offsite imports',async()=>{
 for(const [route,title] of [['/dihac/','DoIHaveAClaim'],['/dihac/ssdi/','Disability intake'],['/btl/','Intake handoff'],['/nil/handoff/','Intake handoff'],['/nil/','Nearest Injury'],['/lfma/','Law Firm Marketing Apes'],['/lfma/brief/','Test brief']]){
  const r=await fetch(base+route);assert.equal(r.status,200);assert.match(r.headers.get('x-robots-tag'),/noindex/);assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);
  const body=await r.text();assert.ok(body.includes(title));assert.doesNotMatch(body,/(?:src|action)="https?:/);
 }
});
test('DIHAC SSDI retries do not duplicate capture or outcomes; one trace to signed',async()=>{
 const test_id=randomUUID(), payload={fixture:'standard',test_id};
 const [status,lead]=await post('capture',payload);assert.equal(status,201);assert.equal(lead.campaign_id,'BTL-SSDI-001');assert.equal(lead.is_test,true);
 const [retry,existing]=await post('capture',payload);assert.equal(retry,200);assert.equal(lead.lead_id,existing.lead_id);
 const first={test_id,status:'firm_received',request_id:randomUUID()};
 assert.equal((await post('outcome',{...first,status:'signed'}))[0],409);
 assert.equal((await post('outcome',first))[0],200);
 assert.equal((await post('outcome',first))[1].events.length,2);
 assert.equal((await post('outcome',{...first,request_id:randomUUID()}))[0],409);
 await post('outcome',{test_id,status:'accepted',request_id:randomUUID()});
 const [code,last]=await post('outcome',{test_id,status:'signed',request_id:randomUUID()});
 assert.equal(code,200);assert.deepEqual(last.events.map(x=>x.event_type),['lead_captured','firm_received','accepted','signed']);assert.ok(last.events.every(x=>x.delivery_id===lead.delivery_id));
});
test('incomplete inquiry stays in intake',async()=>{
 const test_id=randomUUID();
 const [,lead]=await post('capture',{fixture:'incomplete',test_id});
 assert.equal(lead.consent_timestamp,null);
 assert.equal((await post('outcome',{test_id,status:'firm_received',request_id:randomUUID()}))[0],409);
});
test('NIL keeps source and distinct campaign; decline is terminal',async()=>{
 const test_id=randomUUID();
 const [,lead]=await post('capture',{fixture:'injury',test_id});
 assert.equal(lead.domain_id,'nil');assert.equal(lead.campaign_id,'NIL-MVA-PREVIEW');
 await post('outcome',{test_id,status:'firm_received',request_id:randomUUID()});
 assert.equal((await post('outcome',{test_id,status:'declined',request_id:randomUUID()}))[0],200);
 assert.equal((await post('outcome',{test_id,status:'signed',request_id:randomUUID()}))[0],409);
});
test('all three LFMA scopes generate an agency brief without entering firm delivery',async()=>{
 for(const fixture of ['single_channel','intake_automation','full_system']){
  const test_id=randomUUID();const [code,brief]=await post('capture',{fixture,test_id});
  assert.equal(code,201);assert.equal(brief.domain_id,'lfma');assert.equal(brief.partner,'mock_agency');assert.equal(brief.events[0].event_type,'brief_captured');assert.ok(brief.agency_brief);
  assert.equal((await post('outcome',{test_id,status:'firm_received',request_id:randomUUID()}))[0],409);
 }
});
test('preview rejects personal information fields, oversized input, and browser cross-origin writes',async()=>{
 const sample={test_id:randomUUID(),fixture:'standard'};
 assert.equal((await post('capture',{...sample,email:'sample@example.invalid'}))[0],400);
 assert.equal((await post('capture',{...sample,fixture:'x'.repeat(600)}))[0],413);
 assert.equal((await post('capture',sample,{'Sec-Fetch-Site':'cross-site'}))[0],403);
 const health=await fetch(base+'/health');assert.deepEqual(await health.json(),{status:'ok',environment:'staging',data:'synthetic',live_integrations:false});
});

test('fictional stories choose distinct BTL and NIL paths; ambiguous stories get one question, then a resource',()=>{
 assert.equal(suggestPath(examples.abuse),'btl');
 assert.equal(suggestPath(examples.injury),'nil');
 assert.equal(suggestPath(examples.unclear),'clarify');
 assert.equal(suggestPath(examples.unclear,'unsure'),'resource');
 assert.equal(suggestPath(examples.unclear,'accident'),'nil');
 assert.equal(suggestPath('car accident and abuse','accident'),'resource');
});
test('story share creates independent destination receipts; abstaining or declining creates no handoff',async()=>{
 const chosen=[];
 for(const lane of ['btl','nil']){
  const test_id=randomUUID(), payload={fixture:'story_'+lane,test_id};
  assert.equal((await post('capture',payload))[0],403);
  assert.equal((await post('capture',{...payload,share_consent:false}))[0],403);
  assert.equal((await post('outcome',{test_id,status:'firm_received',request_id:randomUUID()}))[0],404);
  const valid={...payload,share_consent:true};
  assert.equal((await post('capture',{...valid,story:'not permitted'}))[0],403);
  const [code,record]=await post('capture',valid);
  assert.equal(code,201);assert.equal(record.domain_id,'dihac');assert.equal(record.partner,'mock_'+lane+'_destination');
  assert.equal((await post('capture',valid))[1].delivery_id,record.delivery_id);
  const [receiptStatus,receipt]=await post('outcome',{test_id,status:'firm_received',request_id:randomUUID()});
  assert.equal(receiptStatus,200);assert.equal(receipt.events.at(-1).delivery_id,record.delivery_id);
  chosen.push(record.delivery_id);
 }
 assert.notEqual(...chosen);
 assert.equal((await post('capture',{test_id:randomUUID(),fixture:'story_resource',share_consent:true}))[0],400);
});
