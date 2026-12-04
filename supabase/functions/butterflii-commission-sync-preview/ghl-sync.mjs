// Server-only adapter. No message, payment, tag or workflow endpoints.
export const locationId='p33WPgqPZ7vXXtcjmE7C';
export const pipelineId='pK7WPHzNzzTLfTaecSzn';
export const briefReadyFieldId='vNARBWxQY7xKvmnD2Rc0';
export const stageId='8ca4ac2f-8747-47ff-956e-ea32e9cfd486';
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function syncEnquiry(row,{token,checkpoint,transport=fetch}){
 if(!token)throw Error('crm_not_configured');
 async function call(path,body,method='POST'){let r;try{r=await transport('https://services.leadconnectorhq.com'+path,{method,redirect:'manual',headers:{Authorization:'Bearer '+token,Version:'v3','Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)})}catch{throw Error('crm_write_unconfirmed')}
 if(!r.ok)throw Error(r.status===400?'crm_rejected_review':'crm_http_'+r.status);try{return await r.json()}catch{throw Error('crm_response_unconfirmed')}}
 const live=row.brief.intakeMode==='live';
 const readyValue=live?'live-ready':'ready';
 let contactId=row.ghl_contact_id,opportunityId=row.ghl_opportunity_id,noteId=row.ghl_note_id;
 if(!contactId){const data=await call('/contacts/upsert',{locationId,name:row.brief.name,email:row.brief.email});const c=data.contact;if(!validId(c?.id)||c.locationId!==locationId)throw Error('crm_contact_scope');contactId=c.id;await checkpoint({ghl_contact_id:contactId})}
 if(!validId(contactId))throw Error('crm_contact_id');
 if(!opportunityId){const data=await call('/opportunities/',{locationId,pipelineId,pipelineStageId:stageId,contactId,name:(live?'':'PREVIEW ')+row.reference+' · '+row.brief.name,status:'open',monetaryValue:0,source:live?'Butterflii Art Studio website':'Butterflii commission preview'});const o=data.opportunity;if(!validId(o?.id)||o.locationId!==locationId||o.pipelineId!==pipelineId||o.contactId!==contactId)throw Error('crm_opportunity_scope');opportunityId=o.id;await checkpoint({ghl_opportunity_id:opportunityId})}
 if(!validId(opportunityId))throw Error('crm_opportunity_id');
 if(!noteId){const lines=[(live?'COMMISSION ENQUIRY ':'PREVIEW COMMISSION ENQUIRY ')+row.reference,'Opportunity: '+opportunityId,'No payment taken. No customer confirmation sent.',JSON.stringify(row.brief,null,2),'Private reference files: '+row.files.length+' (available in the private preview intake; no public URLs).'];const data=await call('/contacts/'+contactId+'/notes',{title:'Commission brief '+row.reference,body:'<pre>'+escape(lines.join('\n\n'))+'</pre>'});if(!validId(data.note?.id))throw Error('crm_note_unconfirmed');noteId=data.note.id;await checkpoint({ghl_note_id:noteId})}
 if(!row.ghl_brief_ready){const data=await call('/opportunities/'+opportunityId,{customFields:[{id:briefReadyFieldId,fieldValue:readyValue}]},'PUT');const o=data.opportunity;if(o?.id!==opportunityId||o.locationId!==locationId||o.pipelineId!==pipelineId||o.contactId!==contactId||!o.customFields?.some(f=>f.id===briefReadyFieldId&&f.fieldValue===readyValue))throw Error('crm_ready_unconfirmed');await checkpoint({ghl_brief_ready:true})}
 return {ghl_contact_id:contactId,ghl_opportunity_id:opportunityId,ghl_note_id:noteId};
}
