// Preview-only GHL client. No automatic retries on writes.
export type GhlConfig={enabled:boolean;token:string;locationId:string;pipelineIds:readonly string[]};
type RecordData=Record<string,unknown>;
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
function record(v:unknown):RecordData{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid GHL response');return v as RecordData;}
export function createGhlClient(config:GhlConfig, transport:typeof fetch=fetch){
 async function call(method:string,path:string,body?:RecordData){
  if(!config.enabled||!config.token||!id(config.locationId))throw Error('GHL disabled');
  let response:Response;
  try{response=await transport('https://services.leadconnectorhq.com'+path,{method,redirect:'manual',headers:{Authorization:'Bearer '+config.token,Version:'2021-07-28','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});}
  catch{throw Error('GHL transport failed; reconcile ambiguous writes');}
  if(!response.ok)throw Error('GHL HTTP '+response.status);
  try{return record(await response.json());}catch{throw Error('Invalid GHL response');}
 }
 function scoped(value:unknown){const o=record(value);if(!id(o.id)||o.locationId!==config.locationId||typeof o.pipelineId!=='string'||!config.pipelineIds.includes(o.pipelineId))throw Error('GHL scope mismatch');return o;}
 return {
 async getOpportunity(opportunityId:string){if(!id(opportunityId))throw Error('Invalid ID');const r=await call('GET','/opportunities/'+opportunityId);const o=scoped(r.opportunity);if(o.id!==opportunityId)throw Error('GHL ID mismatch');return o;},
 async searchModified(pipelineId:string,since:string,page:number){if(!config.pipelineIds.includes(pipelineId)||!Number.isFinite(Date.parse(since))||!Number.isSafeInteger(page)||page<1)throw Error('Invalid search');const r=await call('POST','/opportunities/search',{locationId:config.locationId,limit:100,page,filters:[{field:'pipeline_id',operator:'eq',value:pipelineId},{field:'date_updated',operator:'range',value:{gte:since}}],sort:[{field:'date_updated',direction:'asc'}]});if(!Array.isArray(r.opportunities))throw Error('Invalid GHL list');return r.opportunities.map(scoped);}
 };
}
