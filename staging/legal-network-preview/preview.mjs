import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';

const pages=new Map(await Promise.all(Object.entries({
  '/':['hub.html','text/html'], '/dihac/':['hub.html','text/html'], '/dihac/ssdi/':['dihac.html','text/html'],
  '/nil/':['nil.html','text/html'], '/lfma/':['lfma.html','text/html'],
  '/btl/':['btl.html','text/html'], '/btl/ssdi/':['btl.html','text/html'], '/lfma/brief/':['brief.html','text/html'], '/preview.css':['preview.css','text/css'],
  '/preview.js':['preview.js','text/javascript'], '/story.js':['story.js','text/javascript'], '/story-routing.mjs':['story-routing.mjs','text/javascript'], '/nil/handoff/':['nil-handoff.html','text/html']
}).map(async ([route,[file,type]])=>[route,[await readFile(new URL('public/'+file,import.meta.url)),type+'; charset=utf-8']])));
const fixtures={
  standard:{work_stopped:'yes',duration:'unknown',prior_application:'no',callback_consent:true},
  incomplete:{work_stopped:'unknown',duration:'unknown',prior_application:'unknown',callback_consent:false},
  story_btl:{topic:'mass_tort_or_abuse'}, story_nil:{topic:'mva_or_pi'},
  injury:{incident:'auto_collision',state:'AZ',callback_consent:true},
  ...Object.fromEntries(['single_channel','intake_automation','full_system'].map(k=>[k,{service:k}]))
};
const sources={
  standard:['dihac','BTL-SSDI-001','dihac-ssdi-preview-v1','mock_firm'],
  incomplete:['dihac','BTL-SSDI-001','dihac-ssdi-preview-v1','mock_firm'],
  injury:['nil','NIL-MVA-PREVIEW','nil-mva-preview-v1','mock_nil_destination'],
  story_btl:['dihac','DIHAC-STORY-PREVIEW','dihac-story-preview-v2','mock_btl_destination'],
  story_nil:['dihac','DIHAC-STORY-PREVIEW','dihac-story-preview-v2','mock_nil_destination'],
  single_channel:['lfma','LFMA-SERVICES-PREVIEW','lfma-services-preview-v1','mock_agency'],
  intake_automation:['lfma','LFMA-SERVICES-PREVIEW','lfma-services-preview-v1','mock_agency'],
  full_system:['lfma','LFMA-SERVICES-PREVIEW','lfma-services-preview-v1','mock_agency']
};
const agency={
  single_channel:'One channel: audit tracking, build the campaign and landing page, and report downstream outcomes.',
  intake_automation:'Intake automation: capture, consent-aware follow-up, routing, and delivery receipts.',
  full_system:'Full operating system: connect acquisition, intake, firm outcomes, and reporting across channels.'
};
const transitions={lead_captured:['firm_received'],firm_received:['accepted','declined'],accepted:['signed'],declined:[],signed:[]};
const token=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function buildServer(){
  const records=new Map();
  function append(record,status,key){
    record.events.push({event_id:randomUUID(),event_type:status,happened_at:new Date().toISOString(),
      delivery_id:record.delivery_id,lead_id:record.lead_id,claim_id:record.claim_id});
    record.requests.set(key,status);
  }
  const visible=({requests,...record})=>record;
  return http.createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'");
    const json=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
    const route=(req.url??'').split('?')[0];
    if(req.method==='GET'&&pages.has(route)){
      const [body,type]=pages.get(route);res.writeHead(200,{'Content-Type':type});return res.end(body);
    }
    if(req.method==='GET'&&route==='/health')return json(200,{status:'ok',environment:'staging',data:'synthetic',live_integrations:false});
    if(req.method!=='POST'||!['/api/simulate/capture','/api/simulate/outcome'].includes(route))return json(404,{error:'Not found'});
    if(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return json(403,{error:'Same-origin preview only'});
    if(req.headers['content-type']!=='application/json')return json(415,{error:'Expected application/json'});
    if(Number(req.headers['content-length'])>512)return json(413,{error:'Fixture limit exceeded'});
    let data;
    try{
      let size=0;const chunks=[];
      for await(const chunk of req){size+=chunk.length;if(size>512)return json(413,{error:'Fixture limit exceeded'});chunks.push(chunk);}
      data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }catch{return json(400,{error:'Invalid JSON'});}
    if(!data||typeof data!=='object'||Array.isArray(data)||typeof data.test_id!=='string'||!token.test(data.test_id))return json(400,{error:'A fixture UUID is required'});
    const exact=(fields)=>Object.keys(data).length===fields.length&&fields.every(k=>Object.hasOwn(data,k));
    const expires=Date.now()-1800000;
    for(const [k,v] of records)if(v.created_ms<expires)records.delete(k);
    if(route.endsWith('/capture')){
      if(typeof data.fixture!=='string'||!Object.hasOwn(fixtures,data.fixture))return json(400,{error:'Use a fixed synthetic fixture only'});
      const isStory = ['story_btl','story_nil'].includes(data.fixture);
      if(isStory&&(!exact(['test_id','fixture','share_consent'])||data.share_consent!==true))return json(403,{error:'Affirmative sharing is required for a story test'});
      if(!isStory&&!exact(['test_id','fixture']))return json(400,{error:'Use a fixed synthetic fixture only'});
      let record=records.get(data.test_id);
      if(record)return record.fixture===data.fixture?json(200,visible(record)):json(409,{error:'Fixture already set'});
      if(records.size>=200)return json(429,{error:'Preview is busy; retry later'});
      const lead_id=randomUUID(), claim_id=randomUUID(), now=new Date();
      const [domain_id,campaign_id,page_id,partner]=sources[data.fixture];
      const handoff_allowed=isStory||fixtures[data.fixture].callback_consent===true;
      record={test_id:data.test_id,is_test:true,environment:'staging',fixture:data.fixture,lead_id,claim_id,
        domain_id,campaign_id,session_id:data.test_id,page_id,
        consent_text_version:'synthetic-preview-v1',consent_timestamp:handoff_allowed?now.toISOString():null,share_consent:isStory?true:null,handoff_allowed,
        answers:fixtures[data.fixture],trustedform_cert_url:null,delivery_id:randomUUID(),partner,agency_brief:agency[data.fixture]??null,
        created_ms:+now,events:[],requests:new Map()};
      append(record,partner==='mock_agency'?'brief_captured':'lead_captured','capture');records.set(data.test_id,record);
      return json(201,visible(record));
    }
    if(!exact(['test_id','status','request_id'])||typeof data.request_id!=='string'||!token.test(data.request_id)||typeof data.status!=='string'||!Object.hasOwn(transitions,data.status))return json(400,{error:'Invalid simulated outcome'});
    const record=records.get(data.test_id);
    if(!record)return json(404,{error:'Test expired or does not exist'});
    if(record.requests.has(data.request_id))return record.requests.get(data.request_id)===data.status?json(200,visible(record)):json(409,{error:'Conflicting retry'});
    if(!record.handoff_allowed)return json(409,{error:'This demo holds the incomplete fixture; no handoff simulated'});
    if(!transitions[record.events.at(-1).event_type].includes(data.status))return json(409,{error:'Out of order or duplicate outcome'});
    append(record,data.status,data.request_id);return json(200,visible(record));
  });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.env.DEMO_MODE!=='synthetic')throw new Error('DEMO_MODE must be synthetic');
  buildServer().listen(Number(process.env.PORT||8787),'0.0.0.0');
}
