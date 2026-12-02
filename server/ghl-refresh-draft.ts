// Unmounted preview-only webhook boundary. The injected queue must durably persist
// a refresh request before resolving. Never persist the original contact payload.
export type RefreshJob = {kind: 'opportunity'|'contact'; id: string; locationId: string};
export type SyncConfig = {locationId: string; pipelineIds: readonly string[]; secret: string; enabled: boolean};
async function equalSecret(a: string,b: string): Promise<boolean> {
 const enc=new TextEncoder();
 const x=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(a)));
 const y=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(b)));
 let diff=0; for(let i=0;i<x.length;i++) diff|=x[i]^y[i]; return diff===0;
}
const validId=(x:unknown): x is string=>typeof x==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(x);
export async function receiveGhlRefresh(request:Request,config:SyncConfig,enqueue:(job:RefreshJob)=>Promise<void>):Promise<Response>{
 if(!config.enabled || config.secret.length<32) return new Response(null,{status:503});
 if(request.method!=='POST') return new Response(null,{status:405});
 if(new URL(request.url).protocol!=='https:') return new Response(null,{status:400});
 const supplied=request.headers.get('X-BFL-Webhook-Secret')||'';
 if(supplied.length>512 || !await equalSecret(supplied,config.secret)) return new Response(null,{status:401});
 if(!request.body) return new Response(null,{status:400});
 const reader=request.body.getReader(); const decoder=new TextDecoder(); let size=0,raw='';
 try{while(true){const part=await reader.read(); if(part.done)break; size+=part.value.byteLength;
 if(size>65536){await reader.cancel();return new Response(null,{status:413});} raw+=decoder.decode(part.value,{stream:true});} raw+=decoder.decode();}
 catch{return new Response(null,{status:400});} finally{reader.releaseLock();}
 let p:Record<string,unknown>;try{p=JSON.parse(raw);if(!p||typeof p!=='object'||Array.isArray(p))throw Error();}catch{return new Response(null,{status:400});}
 // Normalised explicit fields must be configured in GHL; do not guess nested payloads.
 if(p.locationId!==config.locationId)return new Response(null,{status:403});
 let job:RefreshJob;
 if(p.kind==='opportunity' && validId(p.opportunityId) && typeof p.pipelineId==='string' && config.pipelineIds.includes(p.pipelineId)){
 job={kind:'opportunity',id:p.opportunityId,locationId:config.locationId};
 }else if(p.kind==='contact' && validId(p.contactId) && Array.isArray(p.tags) && p.tags.some(t=>typeof t==='string' && ['bfl-customer','bfl-enquiry','bfl-newsletter','bfl-test'].includes(t))){
 job={kind:'contact',id:p.contactId,locationId:config.locationId};
 }else{return new Response(null,{status:204});}
 try{await enqueue(job);return new Response(null,{status:202});}catch{return new Response(null,{status:503});}
}
