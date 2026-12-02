import {CheckoutFailure} from './checkout-diagnostics.ts'
import {createFirstSaleTestService,type SqlExecutor} from './first-sale-store.ts'
export const stagingOrigin='https://bus-02-integration-candidate-butterflii.olatoyefirm.workers.dev'
export function stagingCheckout(query:SqlExecutor,env:{BUTTERFLII_ENVIRONMENT?:string;STAGING_CHECKOUT_ENABLED?:string;STRIPE_TEST_SECRET_KEY?:string},authorize:(request:Request)=>Promise<boolean>,start?:(id:string,items:{slug:string;quantity:number}[],shipping:number)=>Promise<unknown>){
 const reply=(body:object,status:number)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 return async(request:Request)=>{
 const url=new URL(request.url)
 if(url.origin!==stagingOrigin||url.pathname!=='/api/checkout'||env.BUTTERFLII_ENVIRONMENT!=='staging'||env.STAGING_CHECKOUT_ENABLED!=='true')return reply({error:'Checkout unavailable'},404)
 if(request.method!=='POST')return reply({error:'Method not allowed'},405)
 if(request.headers.get('Origin')!==stagingOrigin)return reply({error:'Forbidden'},403)
 if(!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(env.STRIPE_TEST_SECRET_KEY||''))return reply({error:'Checkout unavailable'},503)
 try{
 if(!await authorize(request))return reply({error:'Forbidden'},403)
 if(request.headers.get('Content-Type')!=='application/json')return reply({error:'Invalid content type'},415)
 const reader=request.body?.getReader()
 if(!reader)return reply({error:'Missing body'},400)
 let size=0,body='';const decoder=new TextDecoder()
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply({error:'Body too large'},413)}body+=decoder.decode(value,{stream:true})}body+=decoder.decode()}finally{reader.releaseLock()}
 let input;try{input=JSON.parse(body)}catch{return reply({error:'Invalid JSON'},400)}
 if(!input||typeof input!=='object'||Object.keys(input).some(k=>!['orderId','items','delivery'].includes(k))||input.delivery!=='collection')return reply({error:'Only collection is available in this rehearsal'},400)
 if(typeof input.orderId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.orderId)||!Array.isArray(input.items)||input.items.length<1||input.items.length>9||input.items.some((x:unknown)=>!x||typeof x!=='object'||Object.keys(x).some(k=>!['slug','quantity'].includes(k))||typeof (x as {slug?:unknown}).slug!=='string'||(x as {quantity?:unknown}).quantity!==1))return reply({error:'Invalid basket'},400)
 return reply(await (start??createFirstSaleTestService(query,{secret:env.STRIPE_TEST_SECRET_KEY!,origin:stagingOrigin}))(input.orderId,input.items,0),200)
 }catch(error){const message=error instanceof Error?error.message:'',conflict=/Stock unavailable|Invalid basket|Invalid request|Duplicate|Unapproved artwork|Basket conflict/.test(message),diagnostic=error instanceof CheckoutFailure?error.detail:undefined;return reply({error:conflict?'Item unavailable or basket changed. Refresh availability before trying again.':'Test checkout unavailable. Retain this order reference for reconciliation.',...(diagnostic?{diagnostic}:{})},conflict?409:503)}
 }
}
