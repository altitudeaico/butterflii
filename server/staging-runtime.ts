import {stagingCheckout, stagingOrigin} from './staging-checkout.ts'
import {createInventoryAuthenticator} from './inventory-auth.ts'
import {isHqPublishableKey} from './hq-publishable-key.ts'
import {hyperdriveExecutor, type HyperdriveBinding} from './hyperdrive-executor.ts'
import {startPersistentTestCheckout} from './first-sale-checkout.ts'
import type {SqlExecutor} from './first-sale-store.ts'
import {reconcileStripeWebhook} from './stripe-webhook-draft.ts'
import {boundedJson} from './bounded-json.ts'
export interface StagingEnv {
 BUTTERFLII_ENVIRONMENT?:string
 STAGING_CHECKOUT_ENABLED?:string
 STAGING_PARENT_IDS?:string
 STAGING_DATABASE?:HyperdriveBinding
 STRIPE_TEST_SECRET_KEY?:string
 STRIPE_TEST_WEBHOOK_SECRET?:string
 HQ_URL?:string
 HQ_PUBLISHABLE_KEY?:string
}
export type StagingDependencies={query?:SqlExecutor;authenticate?:(token:string)=>Promise<{id:string;role:string}|null>}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function stagingSettings(env:StagingEnv){
const ids=env.STAGING_PARENT_IDS?.split(',').map(x=>x.trim()).filter(Boolean)??[]
// Guest test checkout: staging host + explicit flag + Stripe TEST key + database. No HQ sign-in.
const ready=env.BUTTERFLII_ENVIRONMENT==='staging'&&env.STAGING_CHECKOUT_ENABLED==='true'&&
/^(sk|rk)_test_[A-Za-z0-9]+$/.test(env.STRIPE_TEST_SECRET_KEY??'')&&!!env.STAGING_DATABASE?.connectionString
// Parent order view stays protected by HQ sign-in and an explicit parent allow-list.
const adminReady=ready&&env.HQ_URL==='https://ypyxshljancxlvtjlpyo.supabase.co'&&isHqPublishableKey(env.HQ_PUBLISHABLE_KEY)&&
ids.length>0&&ids.every(id=>uuid.test(id))
return {ready,adminReady,ids}
}
export const stagingJson=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Origin','Referrer-Policy':'no-referrer'}})
export async function runtimeQuery(env:StagingEnv):Promise<SqlExecutor>{
 const {Client}=await import('pg')
 return hyperdriveExecutor(env.STAGING_DATABASE!,connectionString=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:8000,statement_timeout:8000}))
}
function storeFor(query:SqlExecutor){return {
 start:async(id:string,items:{slug:string;quantity:number}[],shipping:number)=>await query('SELECT butterflii.staging_start($1::uuid,$2::jsonb,$3::integer) AS result',[id,JSON.stringify(items),shipping]) as Awaited<ReturnType<import('./first-sale-checkout.ts').CheckoutStore['start']>>,
 attach:async(id:string,event:string,evidence:object)=>{const action=await query('SELECT butterflii.staging_reconcile($1::uuid,$2::text,$3::jsonb) AS result',[id,event,JSON.stringify(evidence)]);if(typeof action!=='string')throw Error('Invalid reconciliation');return action}
}}
// No browser-supplied payment status, prices, SQL, recipients or roles cross this boundary.
export async function handleStaging(request:Request,env:StagingEnv,deps:StagingDependencies={}):Promise<Response>{
 const url=new URL(request.url),path=url.pathname,settings=stagingSettings(env)
 if(url.origin!==stagingOrigin||env.BUTTERFLII_ENVIRONMENT!=='staging')return stagingJson({error:'Not found'},404)
 if(path==='/api/staging/config'){
  if(request.method!=='GET')return stagingJson({error:'Method not allowed'},405)
  return stagingJson({mode:'test',ready:settings.ready,guest:settings.ready,delivery:['collection'],notifications:'dry-run',...(settings.adminReady?{hqUrl:env.HQ_URL,hqPublishableKey:env.HQ_PUBLISHABLE_KEY}:{})})
 }
 if(!settings.ready)return stagingJson({error:'Test checkout setup incomplete'},503)
 try{
  // Lazy creation means disabled/foreign-host requests cannot touch a database or provider.
  let executor:SqlExecutor|undefined=deps.query
  const query:SqlExecutor=async(sql,parameters)=>{executor??=await runtimeQuery(env);return executor(sql,parameters)}
  const store=storeFor(query)
  if(path==='/api/staging/stripe-webhook'){
   if(!env.STRIPE_TEST_WEBHOOK_SECRET)return stagingJson({error:'Webhook unavailable'},503)
   return reconcileStripeWebhook(request,env.STRIPE_TEST_WEBHOOK_SECRET,store)
  }
  const origin=request.headers.get('Origin')
  if(origin!==stagingOrigin&&!(request.method==='GET'&&!origin))return stagingJson({error:'Forbidden'},403)
  // Guest test purchase: no HQ sign-in. Prices, stock and payment state stay server-side.
if(path==='/api/checkout')return stagingCheckout(query,env,async()=>true,(id,items,shipping)=>startPersistentTestCheckout(store,{secret:env.STRIPE_TEST_SECRET_KEY!,origin:stagingOrigin},id,items,shipping))(request)
if(path==='/api/staging/orders'){
// All-orders view remains parent-only.
if(!settings.adminReady)return stagingJson({error:'Parent view unavailable'},503)
const token=request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
if(!token||token.length>16384)return stagingJson({error:'Sign in required'},401)
const authenticate=deps.authenticate??createInventoryAuthenticator({hqUrl:env.HQ_URL!,hqPublishableKey:env.HQ_PUBLISHABLE_KEY!})
const actor=await authenticate(token)
if(!actor||!settings.ids.includes(actor.id)||!['super_admin','ops_admin'].includes(actor.role))return stagingJson({error:'Parent access required'},403)
}
if(path==='/api/staging/catalogue'||path==='/api/staging/orders'){
   if(request.method!=='GET')return stagingJson({error:'Method not allowed'},405)
   const result=await query(path.endsWith('catalogue')?'SELECT butterflii.staging_catalogue() AS result':'SELECT butterflii.staging_orders() AS result',[])
   if(!Array.isArray(result))throw Error('Invalid database result')
   return stagingJson(path.endsWith('catalogue')?{products:result}:{mode:'test',orders:result,notifications:'dry-run'})
  }
  if(path!=='/api/staging/order'&&path!=='/api/staging/reconcile')return stagingJson({error:'Not found'},404)
  const expected=path.endsWith('/order')?'GET':'POST'
  if(request.method!==expected)return stagingJson({error:'Method not allowed'},405)
  const id=url.searchParams.get('id'),cancel=url.searchParams.get('cancel')==='1'
  if(!id||!uuid.test(id)||[...url.searchParams.keys()].some(k=>!['id','cancel'].includes(k)))return stagingJson({error:'Invalid order'},400)
  type Snapshot={id:string;session:string|null;status:string;total:number;notifications:unknown[]}
  const snapshot=()=>query('SELECT butterflii.staging_order($1::uuid) AS result',[id]) as Promise<Snapshot|null>
  let order=await snapshot()
  if(!order)return stagingJson({error:'Order not found'},404)
  if(expected==='POST'&&order.session){
   if(!/^cs_test_[A-Za-z0-9_]+$/.test(order.session))throw Error('Invalid session')
   const endpoint='https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(order.session)
   const options={headers:{Authorization:'Bearer '+env.STRIPE_TEST_SECRET_KEY,'Stripe-Version':'2026-09-30.preview'},redirect:'manual' as const}
   let s=await boundedJson(endpoint,options,8000)
   if(cancel&&s.status==='open'){
    // A racing payment/expiry may make expire fail: always retrieve authoritative state again.
    try{await boundedJson(endpoint+'/expire',{...options,method:'POST'},8000)}catch{/* never release on an ambiguous provider error */}
    s=await boundedJson(endpoint,options,8000)
   }
   const state=s.status==='complete'&&s.payment_status==='paid'?'paid':s.status==='expired'&&s.payment_status==='unpaid'?'expired-unpaid':s.status==='open'&&s.payment_status==='unpaid'?'open':null
   if(!state||s.id!==order.session||s.livemode!==false||s.mode!=='payment'||s.currency!=='gbp'||s.amount_total!==order.total||s.client_reference_id!==id||s.metadata?.order_id!==id||s.metadata?.checkout_key!=='butterflii-test-'+id||s.metadata?.environment!=='butterflii-prelaunch')throw Error('Provider evidence mismatch')
   const action=await store.attach(id,'retrieve-'+s.id+'-'+state,{kind:'session',orderId:id,key:'butterflii-test-'+id,session:s.id,amount:s.amount_total,currency:'gbp',livemode:false,state})
   if(!['attach','confirm','expire','noop','duplicate'].includes(action))throw Error('Reconciliation requires review')
   order=await snapshot()
  }
  if(!order)throw Error('Order unavailable')
  return stagingJson({mode:'test',order:{id:order.id,status:order.status,total:order.total,notifications:order.notifications??[]},notifications:'dry-run'})
 }catch{return stagingJson({error:'Test service unavailable. Existing reservations are retained for reconciliation.'},503)}
}
