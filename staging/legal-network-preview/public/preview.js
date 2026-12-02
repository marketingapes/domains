const feedback=document.querySelector('#feedback');
const submit=document.querySelector('#submit-fixture');
const actions=document.querySelector('#actions');
const key='btl-ssdi-preview-v1';
const say=s=>{feedback.textContent=s;};
async function request(route,data){
  const response=await fetch('/api/simulate/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();if(!response.ok)throw Error(result.error);
  return result;
}
if(submit){
  let pending;
  submit.addEventListener('click',async()=>{
    submit.disabled=true;document.querySelector('#ops-link').hidden=true;say('Running test…');
    try{
      const fixture=document.querySelector('input[name=fixture]:checked').value;
      if(pending?.fixture!==fixture)pending={fixture,test_id:crypto.randomUUID()};
      await request('capture',pending);
      sessionStorage.setItem(key,JSON.stringify(pending));pending=null;
      say(document.body.dataset.kind==='agency'?'Test brief captured. No one was contacted.':'Test intake captured. No real callback was requested.');
      document.querySelector('#ops-link').hidden=false;
    }catch(error){say(error.message);}finally{submit.disabled=false;}
  });
}
if(actions){
  const labels={brief_captured:'Agency brief captured',lead_captured:'Inquiry captured',firm_received:'Firm receipt simulated',accepted:'Acceptance simulated',declined:'Decline simulated',signed:'Signing simulated'};
  const allowed={lead_captured:['firm_received'],firm_received:['accepted','declined'],accepted:['signed'],declined:[],signed:[]};
  const buttons=[...actions.querySelectorAll('button')];const list=document.querySelector('#events');
  let fixture,pending;
  function show(record){
    if(Boolean(record.agency_brief)!==(document.body.dataset.kind==='agency'))return say('Open a test from the matching intake page.');
    if(!record.agency_brief && (record.partner==='mock_nil_destination')!==(document.body.dataset.kind==='nil'))return say('Open the test from its own network.');
    list.replaceChildren(...record.events.map(event=>{const li=document.createElement('li');li.textContent=labels[event.event_type]+' · '+new Date(event.happened_at).toLocaleTimeString();return li;}));
    const possible=record.handoff_allowed?allowed[record.events.at(-1).event_type]:[];
    actions.hidden=!possible.length;
    buttons.forEach(button=>{button.hidden=!possible.includes(button.dataset.status);});
    say(record.agency_brief??(record.handoff_allowed?'Test lead '+record.lead_id:'Incomplete sample: held in intake. No firm handoff.'));
  }
  (async()=>{
    try{
      fixture=JSON.parse(sessionStorage.getItem(key));
      if(!fixture)return say('Run a DIHAC sample first.');
      show(await request('capture',fixture));
    }catch(error){say(error.message);}
  })();
  buttons.forEach(button=>button.addEventListener('click',async()=>{
    buttons.forEach(b=>b.disabled=true);
    try{
      const status=button.dataset.status;
      if(pending?.status!==status)pending={test_id:fixture.test_id,status,request_id:crypto.randomUUID()};
      show(await request('outcome',pending));pending=null;
    }catch(error){say(error.message);}finally{buttons.forEach(b=>b.disabled=false);}
  }));
}
