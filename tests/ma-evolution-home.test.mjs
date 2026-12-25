import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildInquiry,emailLink,sendInquiry} from '../ma/inquiry-form.mjs';
const html=await readFile(new URL('../ma/index.html',import.meta.url),'utf8');
const id='ma-inquiry-11111111-1111-4111-8111-111111111111';
const values={contact_name:'Review Test',email:'qa@example.invalid',company:'Synthetic Company',engagement:'white-label',notes:'Synthetic QA only. Please do not send.'};
test('two primary business destinations, official social links and no webhook in the page markup',()=>{
 for(const url of ['https://lawfirmmarketingapes.com/','https://leadapes.com/','https://www.facebook.com/137455619624058','https://www.instagram.com/marketingapes/','https://www.linkedin.com/company/marketing-apes']) assert.equal(html.split(`href="${url}"`).length-1,url === 'https://lawfirmmarketingapes.com/' ? 3 : 1);
 for(const url of ['https://besttortlawyers.com/','https://nearestinjurylawyers.com/','https://doihaveaclaim.ai/']) assert.equal(html.split(`href="${url}"`).length-1,1);
 assert.match(html,/href="\/disclosures\/"/);
 assert.doesNotMatch(html,/hook\.\w+\.make\.com|\$\d|fully autonomous|guaranteed/i);
});
test('inquiry is validated and says where the details go',()=>{
 assert.throws(()=>buildInquiry({...values,email:'broken'},id));
 assert.throws(()=>buildInquiry({...values,notes:'short'},id));
 assert.throws(()=>buildInquiry({...values,company_website:'bot'},id));
 const payload=buildInquiry(values,id);assert.equal(payload.tenant_id,'MA');assert.equal(payload.submission_id,id);assert.equal(payload.automatic_contact_authorized,false);
 assert.match(decodeURIComponent(emailLink(payload)),/Synthetic QA only/);assert.match(html,/Your details go to Marketing Apes/);assert.doesNotMatch(html,/Nothing is sent automatically/);
});
test('an inquiry counts as sent only on the exact saved reply, and carries its reference',async()=>{
 const p=buildInquiry(values,id);const calls=[];
 const reply=body=>async(url,options)=>{calls.push([url,Object.fromEntries(options.body)]);return {status:200,json:async()=>body};};
 assert.equal(await sendInquiry(p,{endpoint:'https://intake.invalid/x',fetchImpl:reply({ok:true})}),true);
 assert.equal(calls.length,1);assert.equal(calls[0][1].email,values.email);assert.equal(calls[0][1].buyer_name,values.company);assert.match(calls[0][1].notes,new RegExp(id));
 for(const body of [{},{ok:false},{ok:true,extra:1},'Accepted',null]) await assert.rejects(sendInquiry(p,{endpoint:'https://intake.invalid/x',fetchImpl:reply(body)}));
 await assert.rejects(sendInquiry(p,{endpoint:'https://intake.invalid/x',fetchImpl:async()=>({status:500})}));
 await assert.rejects(sendInquiry(p,{endpoint:'https://intake.invalid/x',fetchImpl:async()=>{throw new Error('network')}}));
});
