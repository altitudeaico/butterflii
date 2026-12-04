import {validateBrief} from './enquiry-contract.mjs';
import {galleryWorks} from './gallery-data.mjs';
const origins=new Set(['https://butterfliiartstudio.com','https://www.butterfliiartstudio.com']);
const bucket='butterflii-enquiry-preview-private';
const maxBody=13*1024*1024;
const digest=async(value:Uint8Array|string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof value==='string'?new TextEncoder().encode(value):value))).map(x=>x.toString(16).padStart(2,'0')).join('');
function imageType(b:Uint8Array){if(b[0]===255&&b[1]===216&&b[2]===255)return'image/jpeg';if(b.slice(0,8).join(',')==='137,80,78,71,13,10,26,10')return'image/png';if(new TextDecoder().decode(b.slice(0,4))==='RIFF'&&new TextDecoder().decode(b.slice(8,12))==='WEBP')return'image/webp';return''}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin')||'';
 const headers={'Access-Control-Allow-Origin':origins.has(origin)?origin:'null','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store'};
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
 if(!origins.has(origin))return reply({error:'Please use the studio enquiry page.'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'Method not allowed.'},405);
 try{
  if(!req.headers.get('content-type')?.startsWith('multipart/form-data'))return reply({error:'Please send the enquiry form.'},415);
  if(Number(req.headers.get('content-length')||0)>maxBody)return reply({error:'Your reference files are too large.'},413);
  const reader=req.body?.getReader();if(!reader)return reply({error:'Empty enquiry.'},400);const chunks:Uint8Array[]=[];let size=0;
  while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>maxBody){await reader.cancel();return reply({error:'Your reference files are too large.'},413)}chunks.push(part.value)}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
  const form=await new Request(req.url,{method:'POST',headers:{'Content-Type':req.headers.get('content-type')!},body:bytes}).formData();
  if(form.get('website'))return reply({error:'Your enquiry could not be submitted.'},400);
  const id=String(form.get('id')||'');if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return reply({error:'Please refresh the enquiry page.'},400);
  let brief;try{brief=validateBrief(JSON.parse(String(form.get('brief')||'')),galleryWorks.map((w:any)=>w.slug))}catch(e){return reply({error:e instanceof Error?e.message:'Please check your enquiry.'},400)}
  brief.intakeMode='live';
  const uploads=form.getAll('files');if(uploads.length>4)return reply({error:'Choose up to four reference images.'},400);
  const files=[];for(const entry of uploads){if(!(entry instanceof File)||entry.size<1||entry.size>3145728)return reply({error:'Each reference image must be under 3 MB.'},400);const content=new Uint8Array(await entry.arrayBuffer()),type=imageType(content);if(!type||type!==entry.type)return reply({error:'Choose valid JPG, PNG or WebP reference images.'},400);const hash=await digest(content),ext=type==='image/jpeg'?'jpg':type==='image/png'?'png':'webp';files.push({path:id+'/'+hash+'.'+ext,name:entry.name.slice(0,160),type,size:entry.size,hash,content})}
  const manifest=files.map(({content,...file})=>file);
  const fingerprint=await digest(JSON.stringify({brief,files:manifest}));
  const url=Deno.env.get('SUPABASE_URL')!;const keys=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}');const key=keys.default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!url||!key)return reply({error:'Enquiries are temporarily unavailable. Your answers are kept.'},503);
  const ip=req.headers.get('x-forwarded-for')||req.headers.get('x-real-ip')||'unknown';const ipHash=await digest(key+'|'+ip);
  const auth={apikey:key,Authorization:'Bearer '+key};
  async function rpc(action:string){const res=await fetch(url+'/rest/v1/rpc/butterflii_commission_intake_preview',{method:'POST',redirect:'manual',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({p_id:id,p_fingerprint:fingerprint,p_ip_hash:ipHash,p_brief:brief,p_files:manifest,p_action:action}),signal:AbortSignal.timeout(15000)});const data=await res.json();if(!res.ok){if(data.message?.includes('rate_limit'))throw Error('rate');if(data.message?.includes('idempotency_conflict'))throw Error('conflict');throw Error('storage')}return data}
  const dispatch=()=>{const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(serviceKey)EdgeRuntime.waitUntil(fetch(url+'/functions/v1/butterflii-commission-sync-preview',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},body:JSON.stringify({id}),signal:AbortSignal.timeout(45000)}).then(r=>r.body?.cancel()).catch(()=>{}))};
  const begin=await rpc('begin');if(begin.state==='saved'){dispatch();return reply({reference:begin.reference,mode:'live'})}
  for(const file of files){const res=await fetch(url+'/storage/v1/object/'+bucket+'/'+file.path,{method:'POST',redirect:'manual',headers:{...auth,'Content-Type':file.type,'x-upsert':'true'},body:file.content,signal:AbortSignal.timeout(20000)});if(!res.ok)throw Error('upload')}
  const saved=await rpc('complete');dispatch();return reply({reference:saved.reference,mode:'live'},201);
 }catch(e){const code=e instanceof Error?e.message:'';if(code==='rate')return reply({error:'Too many enquiries have been sent recently. Please try again later.'},429);if(code==='conflict')return reply({error:'This enquiry changed during submission. Please change a field and try again.'},409);return reply({error:'We could not confirm your enquiry. Your answers are kept; please try again.'},503)}
});
