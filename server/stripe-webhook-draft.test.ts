import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {reconcileStripeWebhook} from './stripe-webhook-draft.ts'
const secret='whsec_fictional_test',now=1795906779000,id='b077e2f1-2026-4a11-9000-000000000001'
const event={id:'evt_test1',livemode:false,type:'checkout.session.completed',data:{object:{id:'cs_test_example',client_reference_id:id,metadata:{environment:'butterflii-prelaunch',order_id:id,checkout_key:'butterflii-test-'+id},livemode:false,mode:'payment',currency:'gbp',amount_total:1000,status:'complete',payment_status:'paid'}}}
function req(body=JSON.stringify(event),timestamp=now/1000,signature?:string){return new Request('https://example.invalid/webhook',{method:'POST',body,headers:{'Stripe-Signature':'t='+timestamp+',v1='+(signature??createHmac('sha256',secret).update(timestamp+'.'+body).digest('hex'))}})}
test('signed paid event and replay',async()=>{let calls=0;const store={start:async()=>{throw Error('unused')},attach:async()=>++calls===1?'confirm':'duplicate'};assert.equal((await reconcileStripeWebhook(req(),secret,store,now)).status,204);assert.equal((await reconcileStripeWebhook(req(),secret,store,now)).status,204);assert.equal(calls,2)})
test('invalid signature, stale timestamp, live event and wrong amount type rejected',async()=>{const store={start:async()=>{throw Error('unused')},attach:async()=>{throw Error('must not call')}};for(const request of [req(undefined,now/1000,'0'.repeat(64)),req(undefined,now/1000-301),req(JSON.stringify({...event,livemode:true})),req(JSON.stringify({...event,data:{object:{...event.data.object,amount_total:'1000'}}}))])assert.equal((await reconcileStripeWebhook(request,secret,store,now)).status,400)})
test('database failure requests retry',async()=>{const store={start:async()=>{throw Error('unused')},attach:async()=>{throw Error('offline')}};assert.equal((await reconcileStripeWebhook(req(),secret,store,now)).status,503)})
test('signed expired session releases through reconciliation',async()=>{const store={start:async()=>{throw Error('unused')},attach:async(_id:string,_event:string,evidence:object)=>{assert.equal((evidence as {state:string}).state,'expired-unpaid');return 'expire'}};const expired={...event,type:'checkout.session.expired',data:{object:{...event.data.object,status:'expired',payment_status:'unpaid'}}};assert.equal((await reconcileStripeWebhook(req(JSON.stringify(expired)),secret,store,now)).status,204)})

test('signed malformed and mismatched evidence never reaches database',async()=>{
 const store={start:async()=>{throw Error('unused')},attach:async()=>{throw Error('must not call')}}
 for(const body of [null,{...event,data:{object:{...event.data.object,metadata:{...event.data.object.metadata,order_id:'wrong'}}}},{...event,data:{object:{...event.data.object,currency:'usd'}}},{...event,data:{object:{...event.data.object,id:'cs_live_example'}}} }]){
 assert.equal((await reconcileStripeWebhook(req(JSON.stringify(body)),secret,store,now)).status,400)
 }
})
