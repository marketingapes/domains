import {examples,suggestPath} from '/story-routing.mjs';
const el=id=>document.getElementById(id);
const say=text=>{el('result').textContent=text;};
const options=el('share-options'), receipt=el('receipt'), resource=el('resource'), question=el('question');
let path=null,test_id=null;
function reset(){
 path=null;test_id=null;question.hidden=true;options.hidden=true;receipt.hidden=true;resource.hidden=true;
 document.querySelectorAll('input[name=question]').forEach(input=>{input.checked=false;});
 say('');
}
function display(result){
 path=result;
 question.hidden=result!=='clarify';options.hidden=!['btl','nil'].includes(result);resource.hidden=result!=='resource';
 say({btl:'Best Tort Lawyers is the demo path for mass tort or abuse. A lawyer would need to review the facts.',nil:'Nearest Injury Lawyers is the demo path for accidents and personal injury. A lawyer would need to review the facts.',clarify:'One answer may help us suggest where to start.',resource:'This preview cannot suggest a network match. Nothing was sent. You can explore a legal aid resource.'}[result]);
 if(result==='clarify')question.querySelector('input').focus();
}
document.querySelectorAll('[data-example]').forEach(button=>button.addEventListener('click',()=>{reset();el('story').value=examples[button.dataset.example];el('story').focus();}));
el('story').addEventListener('input',reset);
el('review').addEventListener('click',()=>{reset();const s=el('story').value.trim();if(s.length<10){say('Add a short fictional statement or load a sample.');return;}display(suggestPath(s));});
el('answer').addEventListener('click',()=>{const a=document.querySelector('input[name=question]:checked');if(!a){say('Choose an answer, including not sure.');return;}display(suggestPath(el('story').value,a.value));});
el('decline').addEventListener('click',()=>{options.hidden=true;path=null;test_id=null;say('Nothing was shared. No firm receipt was created.');});
el('share').addEventListener('click',async()=>{
 const lane=path;if(!['btl','nil'].includes(lane))return;
 const id=test_id??=crypto.randomUUID();
 const controls=[el('share'),el('decline'),el('story'),el('review'),...document.querySelectorAll('[data-example]')]; controls.forEach(c=>{c.disabled=true;});
 say('Creating a test receipt…');
 try{
  const payload={fixture:'story_'+lane,test_id:id,share_consent:true};
  const response=await fetch('/api/simulate/capture',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const data=await response.json();if(!response.ok)throw Error(data.error);
  sessionStorage.setItem('btl-ssdi-preview-v1',JSON.stringify(payload));
  options.hidden=true;receipt.href=lane==='btl'?'/btl/':'/nil/handoff/';receipt.hidden=false;
  say('Test inquiry captured. No real information was shared.');
 }catch(e){say(e.message+' Retry with the same test ID.');}
 finally{controls.forEach(c=>{c.disabled=false;});}
});