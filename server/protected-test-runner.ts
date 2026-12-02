import {quoteBasket} from './checkout-quote.ts'
type Parent={id:string;role:string}
type Quote=ReturnType<typeof quoteBasket>
type Dependencies={
 authenticate:(token:string)=>Promise<Parent|null>
 createSession:(config:{secret:string;origin:string},orderId:string,quote:Quote)=>Promise<{id:string;url:string;currency:string;amount_total:number}>
 now:()=>number
}
type Config={enabled:boolean;secret?:string;runId:string;startsAt:number;expiresAt:number}
const origin='https://butterfliiartstudio.com'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
function reply(status:number,body:object){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
export function createProtectedTestRunner(config:Config,deps:Dependencies){
 return async(request:Request):Promise<Response>=>{
  if(request.method!=='POST')return reply(405,{error:'Method not allowed'})
  const active=()=>{const now=deps.now();return config.enabled===true&&Number.isSafeInteger(now)&&Number.isSafeInteger(config.startsAt)&&Number.isSafeInteger(config.expiresAt)&&config.startsAt<=now&&now<config.expiresAt&&config.expiresAt-config.startsAt<=1800000&&uuid.test(config.runId)}
  if(!active())return reply(503,{error:'Test unavailable'})
  if(request.headers.get('Origin')!==origin)return reply(403,{error:'Forbidden'})
  const token=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]{1,16384})$/)?.[1]
  if(!token)return reply(401,{error:'Authentication required'})
  const params=new URL(request.url).searchParams
  if(request.body!==null||[...params.keys()].length!==1||params.get('runId')!==config.runId)return reply(409,{error:'Activation mismatch'})
  try{
   const parent=await deps.authenticate(token)
   if(!parent||typeof parent.id!=='string'||!parent.id||!['super_admin','ops_admin'].includes(parent.role))return reply(403,{error:'Forbidden'})
   if(!active())return reply(503,{error:'Test unavailable'})
   if(!config.secret||!/^rk_test_[A-Za-z0-9]+$/.test(config.secret))return reply(503,{error:'Test unavailable'})
   const quote=quoteBasket([{slug:'connectivity-test',quantity:1}],[{slug:'connectivity-test',name:'Butterflii Test Product',kind:'merchandise',price_pence:1000,stock:1,available:true}],350)
   const session=await deps.createSession({secret:config.secret,origin},config.runId,quote)
   const url=new URL(session.url)
   if(typeof session.id!=='string'||!/^cs_test_[A-Za-z0-9_]+$/.test(session.id)||url.origin!=='https://checkout.stripe.com'||url.username||url.password||session.currency!==quote.currency||!Number.isSafeInteger(session.amount_total)||session.amount_total!==quote.total_pence)return reply(502,{error:'Test failed'})
   return reply(200,{mode:'test',session_id:session.id,expected_currency:'gbp',expected_total_pence:1350,actual_currency:session.currency,actual_total_pence:session.amount_total})
  }catch{return reply(502,{error:'Test failed'})}
 }
}
