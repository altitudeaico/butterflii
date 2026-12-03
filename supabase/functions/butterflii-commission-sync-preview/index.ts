import {syncEnquiry} from './ghl-sync.mjs';
Deno.serve(async(req:Request)=>{
 const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),url=Deno.env.get('SUPABASE_URL');
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 // Reject all customer JWTs. This dispatcher is callable by the intake service only.
 if(!key||req.headers.get('authorization')!=='Bearer '+key)return reply({error:'Forbidden'},403);
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 const token=Deno.env.get('BUTTERFLII_GHL_COMMISSION_TOKEN');
 if(!token||Deno.env.get('BUTTERFLII_GHL_COMMISSION_ENABLED')!=='true')return reply({state:'awaiting_configuration'},503);
 let id='';let claimed=false;
 async function rpc(action:string,update:Record<string,unknown>={}){const r=await fetch(url+'/rest/v1/rpc/butterflii_commission_crm_preview',{method:'POST',redirect:'manual',headers:{apikey:key!,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_id:id,p_action:action,p_update:update}),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('crm_checkpoint_unconfirmed');return r.json()}
 try{
  if(Number(req.headers.get('content-length')||0)>200)return reply({error:'Invalid request'},400);
  const data=await req.json();id=String(data.id||'');if(!/^[a-f0-9-]{36}$/i.test(id))return reply({error:'Invalid reference'},400);
  const row=await rpc('claim');if(row.state!=='claimed')return reply({state:row.state});claimed=true;
  await syncEnquiry(row,{token,checkpoint:(update:Record<string,unknown>)=>rpc('checkpoint',update)});await rpc('sent');return reply({state:'sent'});
 }catch(e){const raw=e instanceof Error?e.message:'';const code=/^crm_[a-z_]+(?:\d{3})?$/.test(raw)?raw:'crm_review_required';if(claimed)try{await rpc('failed',{error:code})}catch{}return reply({state:'needs_review',error:code},503)}
});
