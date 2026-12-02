import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHmac} from 'node:crypto';
import {createStorefrontWorker} from '../../server/storefront-worker.ts';
import {stagingOrigin} from '../../server/staging-checkout.ts';
export const parentId='11111111-1111-4111-8111-111111111111';
export const env={BUTTERFLII_ENVIRONMENT:'staging',STAGING_CHECKOUT_ENABLED:'true',STAGING_PARENT_IDS:parentId,STAGING_DATABASE:{connectionString:'fixture-only'},STRIPE_TEST_SECRET_KEY:'rk_test_fixture',STRIPE_TEST_WEBHOOK_SECRET:'whsec_fixture',HQ_URL:'https://ypyxshljancxlvtjlpyo.supabase.co',HQ_PUBLISHABLE_KEY:'sb_publishable_fixture1234567890',ASSETS:{fetch:async()=>new Response('fixture asset')}};
export async function fixture(){
 const db=new PGlite();await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
 for(const file of ['dedicated-first-sale-bootstrap','dedicated-checkout-runtime','storefront-role-draft','staging-purchase-runtime','staging-connection-role'])await db.exec(await readFile(new URL('../../database/'+file+'.sql',import.meta.url),'utf8'));
 const query=async(sql,params)=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE butterflii_storefront');const result=await tx.query(sql,params);return result.rows[0].result;});
 const sessions=new Map();let createCalls=0,failAfterCreate=false,unavailable=false;
 const provider=async(input,init={})=>{
  const url=new URL(input),headers=new Headers(init.headers);
  if(url.origin!== 'https://api.stripe.com')throw Error('External network forbidden: '+url.origin);
  if(headers.get('Authorization')!=='Bearer rk_test_fixture')throw Error('Unexpected Stripe credential');
  if(unavailable)throw Error('Provider unavailable');
  if(url.pathname==='/v1/checkout/sessions'&&init.method==='POST'){
   createCalls++;const p=new URLSearchParams(init.body),id=p.get('client_reference_id'),key=p.get('metadata[checkout_key]');
   if(key!=='butterflii-test-'+id||headers.get('Idempotency-Key')!==key)throw Error('Missing idempotency');
   let s=[...sessions.values()].find(s=>s.client_reference_id===id);
   if(!s){let total=0;for(let i=0;p.has('line_items['+i+'][quantity]');i++)total+=Number(p.get('line_items['+i+'][quantity]'))*Number(p.get('line_items['+i+'][price_data][unit_amount]'));
    const sid='cs_test_'+id.replaceAll('-','');s={id:sid,url:'https://checkout.stripe.com/c/pay/'+sid,livemode:false,mode:'payment',currency:'gbp',amount_total:total,client_reference_id:id,metadata:{environment:'butterflii-prelaunch',order_id:id,checkout_key:key},status:'open',payment_status:'unpaid',success_url:p.get('success_url'),cancel_url:p.get('cancel_url')};sessions.set(sid,s);
   }
   if(failAfterCreate){failAfterCreate=false;throw Error('Response lost after creation');}
   return Response.json(s);
  }
  const sid=url.pathname.split('/')[4],s=sessions.get(sid);if(!s)throw Error('Unknown fixture session '+sid);
  if(url.pathname.endsWith('/expire')){if(s.status!=='open')throw Error('Cannot expire');s.status='expired';}
  return Response.json(s);
 };
 const authenticate=async token=>token==='parent'?{id:parentId,role:'super_admin'}:token==='artist'?{id:parentId,role:'artist'}:token==='unlisted'?{id:'22222222-2222-4222-8222-222222222222',role:'super_admin'}:null;
 const worker=createStorefrontWorker({query,authenticate});
 const request=(path,method='GET',body,token='parent',overrides={})=>worker.fetch(new Request(stagingOrigin+path,{method,headers:{Origin:stagingOrigin,...(token===null?{}:{Authorization:'Bearer '+token}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),{...env,...overrides});
 const webhook=(s,type='checkout.session.completed',eventId='evt_fixture')=>{
  const body=JSON.stringify({id:eventId,livemode:false,type,data:{object:s}}),ts=Math.floor(Date.now()/1000),sig=createHmac('sha256',env.STRIPE_TEST_WEBHOOK_SECRET).update(ts+'.'+body).digest('hex');
  return worker.fetch(new Request(stagingOrigin+'/api/staging/stripe-webhook',{method:'POST',body,headers:{'Stripe-Signature':'t='+ts+',v1='+sig}}),env);
 };
 return {db,query,worker,request,provider,sessions,webhook,get createCalls(){return createCalls;},loseResponse(){failAfterCreate=true;},setUnavailable(value){unavailable=value;}};
}
