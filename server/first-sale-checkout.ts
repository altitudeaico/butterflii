import {logCheckoutStep,CheckoutFailure,UpstreamError,reasonFor,type CheckoutTrace,type CheckoutStage} from './checkout-diagnostics.ts'
import {createTestCheckout} from './stripe-checkout.ts'
import type {quoteBasket} from './checkout-quote.ts'
type Quote=ReturnType<typeof quoteBasket>
type Reservation={orderId:string;key:string;total_pence:number;delivery_pence:number;lines:{name:string;quantity:number;unit_price_pence:number}[]}
export interface CheckoutStore {
 start(id:string,items:{slug:string;quantity:number}[],shipping:number):Promise<Reservation>
 attach(id:string,event:string,evidence:object):Promise<string>
}
// Server-only adapter boundary. No public route, credentials or live configuration.
export async function startPersistentTestCheckout(store:CheckoutStore,config:{secret:string;origin:string},id:string,items:{slug:string;quantity:number}[],shipping:number,provider=createTestCheckout,trace:CheckoutTrace=logCheckoutStep){
 let stage:CheckoutStage='configuration'
 try{
 if(!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(config.secret)||!['https://butterfliiartstudio.com','https://bus-02-integration-candidate-butterflii.olatoyefirm.workers.dev'].includes(config.origin.replace(/\/$/,'')))throw Error('Test configuration required')
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||!Number.isSafeInteger(shipping)||shipping<0)throw Error('Invalid request')
 const allowed=['abstract','bubbles','giraffe','lemons','purple-abstract','red-sky','starfish','sunset','turtle-in-the-sea']
 if(!Array.isArray(items)||items.length<1||items.length>9||items.some(x=>!x||!allowed.includes(x.slug)||x.quantity!==1)||new Set(items.map(x=>x.slug)).size!==items.length)throw Error('Invalid basket')
 stage='reservation'
 const r=await store.start(id,items,shipping)
 trace(id,'reservation-returned')
 stage='validation'
 if(r.orderId!==id||r.key!=='butterflii-test-'+id||r.delivery_pence!==shipping||!Array.isArray(r.lines)||r.lines.length!==items.length||r.lines.some(l=>l.quantity!==1||!l.name||!Number.isSafeInteger(l.unit_price_pence)||l.unit_price_pence<=0))throw Error('Invalid reservation')
 const lines=r.lines.map(l=>({...l,slug:'',line_total_pence:l.unit_price_pence}))
 const subtotal=lines.reduce((n,l)=>n+l.line_total_pence,0)
 if(!Number.isSafeInteger(r.total_pence)||r.total_pence!==subtotal+shipping)throw Error('Invalid reserved total')
 const quote:Quote={currency:'gbp',lines,subtotal_pence:subtotal,delivery_pence:shipping,total_pence:r.total_pence}
 trace(id,'reservation-valid')
 // Any ambiguous provider or database failure leaves the durable intent reserved.
 stage='stripe'
 trace(id,'stripe-request-started')
 const session=await provider(config,id,quote)
 trace(id,'stripe-response',{status:200})
 if(!/^cs_test_[A-Za-z0-9_]+$/.test(session.id)||session.currency!=='gbp'||session.amount_total!==r.total_pence)throw Error('Invalid provider response')
 const url=new URL(session.url)
 if(url.origin!=='https://checkout.stripe.com'||url.username||url.password)throw Error('Invalid provider URL')
 stage='save'
 const action=await store.attach(id,'created-'+session.id,{kind:'session',orderId:id,key:r.key,session:session.id,amount:r.total_pence,currency:'gbp',livemode:false,state:'open'})
 if(!['attach','duplicate'].includes(action))throw Error('Checkout attachment not confirmed')
 trace(id,'session-saved')
 return {orderId:id,url:session.url}
 }catch(error){
  const up=error instanceof UpstreamError?error:undefined
  const detail={stage,reason:reasonFor(error),...(up?{status:up.status,code:up.code,type:up.type,requestId:up.requestId}:{})}
  trace(id,'failed',detail)
  // Same message as before so existing 409/503 mapping is unchanged.
  throw new CheckoutFailure(error instanceof Error?error.message:'Unexpected',detail)
 }
}
