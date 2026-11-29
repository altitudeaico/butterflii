import type {CheckoutStore} from './first-sale-checkout.ts'
const encoder=new TextEncoder()
export async function reconcileStripeWebhook(request:Request,secret:string,store:CheckoutStore,now=Date.now()){
 const reply=(status:number)=>new Response(null,{status})
 if(request.method!=='POST'||!secret.startsWith('whsec_'))return reply(400)
 const signature=request.headers.get('Stripe-Signature')||''
 if(signature.length>8192)return reply(400)
 const fields=signature.split(',')
 const ts=fields.filter(x=>x.startsWith('t='))
 const signatures=fields.filter(x=>x.startsWith('v1=')).map(x=>x.slice(3))
 if(ts.length!==1||!/^t=\d+$/.test(ts[0])||Math.abs(now/1000-Number(ts[0].slice(2)))>300)return reply(400)
 const reader=request.body?.getReader();if(!reader)return reply(400)
 const chunks:Uint8Array[]=[];let size=0
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return reply(413)}chunks.push(value)}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 const prefix=encoder.encode(ts[0].slice(2)+'.');const signed=new Uint8Array(prefix.length+size);signed.set(prefix);signed.set(bytes,prefix.length)
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 let valid=false
 for(const sig of signatures){if(!/^[a-f0-9]{64}$/i.test(sig))continue;const b=Uint8Array.from(sig.match(/../g)!,x=>parseInt(x,16));if(await crypto.subtle.verify('HMAC',key,b,signed))valid=true}
 if(!valid)return reply(400)
 let event;try{event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return reply(400)}
 if(!event||typeof event!=='object'||event.livemode!==false)return reply(400)
 if(!['checkout.session.completed','checkout.session.expired'].includes(event.type))return reply(204)
 const s=event.data?.object;const id=s?.client_reference_id
 if(s?.metadata?.environment!=='butterflii-prelaunch')return reply(204)
 if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||s.metadata.order_id!==id||s.metadata.checkout_key!=='butterflii-test-'+id||s.livemode!==false||s.mode!=='payment'||s.currency!=='gbp'||!Number.isSafeInteger(s.amount_total)||s.amount_total<=0||!/^cs_test_[A-Za-z0-9_]+$/.test(s.id)||!/^evt_[A-Za-z0-9_]+$/.test(event.id))return reply(400)
 const state=event.type==='checkout.session.completed'&&s.status==='complete'&&s.payment_status==='paid'?'paid':event.type==='checkout.session.expired'&&s.status==='expired'&&s.payment_status==='unpaid'?'expired-unpaid':null
 if(!state)return reply(409)
 try{const action=await store.attach(id,event.id,{kind:'session',orderId:id,key:s.metadata.checkout_key,session:s.id,amount:s.amount_total,currency:'gbp',livemode:false,state});return reply(['confirm','expire','duplicate','noop'].includes(action)?204:503)}catch{return reply(503)}
}
