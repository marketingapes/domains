import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
// Runs the page's own script against a stand-in page. No network, synthetic data only.
const sites=JSON.parse(await readFile(new URL('../tools/tex/sites.json',import.meta.url),'utf8')).sites;
const pageOf=s=>new URL(`../${s.dir}/${s.home?'':'talk-to-tex/'}index.html`,import.meta.url);
async function run(html,values,reply){
  const els={},calls=[];
  const el=()=>({dataset:{},style:{},textContent:'',handlers:{},addEventListener(n,f){this.handlers[n]=f;},reset(){this.wasReset=true;}});
  const document={getElementById:id=>els[id]??=el(),querySelectorAll:()=>[],documentElement:{style:{setProperty(){}}}};
  const window={};
  const context=vm.createContext({window,document,location:{origin:'https://preview.invalid',pathname:'/',search:''},URLSearchParams,AbortSignal,setTimeout,
    FormData:class{get(k){return values[k]??'';}},fetch:async(url,o)=>{calls.push([url,Object.fromEntries(o.body)]);return reply();}});
  const scripts=[...html.matchAll(/<script>(window\.TEX_CONFIG=[\s\S]*?|\s*\(function\(\)\{\s*var C=[\s\S]*?)<\/script>/g)].map(m=>m[1]);
  assert.equal(scripts.length,2);
  for(const s of scripts) vm.runInContext(s,context);
  await els.noteForm.handlers.submit({preventDefault(){}});
  return {status:els.noteStatus.textContent,calls,reset:!!els.noteForm.wasReset};
}
const good={contact_name:'QA Test',email:'qa@example.invalid',notes:'Synthetic'};
const ok=()=>({status:200,json:async()=>({ok:true})});
test('every Tex page has the note form and no sticky element',async()=>{
  for(const s of sites){const html=await readFile(pageOf(s),'utf8');assert.match(html,/id="noteForm"/,s.dir);assert.doesNotMatch(html,/position:\s*(fixed|sticky)/,s.dir);assert.doesNotMatch(html,/being prepared|\{\{/,s.dir);}
});
test('a note is sent once with the site named, and only a saved reply counts as sent',async()=>{
  const s=sites.find(x=>x.home),html=await readFile(pageOf(s),'utf8');
  const sent=await run(html,good,ok);
  assert.equal(sent.status,'Sent. Kyle will email you back.');assert.equal(sent.calls.length,1);assert.equal(sent.reset,true);
  assert.equal(sent.calls[0][1].tenant_id,s.domain);assert.equal(sent.calls[0][1].email,good.email);
  for(const bad of [()=>({status:500}),()=>({status:200,json:async()=>({accepted:true})}),()=>{throw new Error('offline');}]){
    const r=await run(html,good,bad);assert.match(r.status,/did not send/);assert.equal(r.reset,false);
  }
});
test('missing details and bots send nothing',async()=>{
  const html=await readFile(pageOf(sites[0]),'utf8');
  for(const v of [{},{...good,email:'broken'},{...good,notes:' '},{...good,company_website:'bot'}]) assert.equal((await run(html,v,ok)).calls.length,0);
});
