import test from 'node:test'
import assert from 'node:assert/strict'
import {startPersistentTestCheckout,type CheckoutStore} from './first-sale-checkout.ts'
import {createTestCheckout} from './stripe-checkout.ts'
import {CheckoutFailure,logCheckoutStep,safeDetail} from './checkout-diagnostics.ts'
import {stagingCheckout,stagingOrigin} from './staging-checkout.ts'
const id='c086fb57-abaa-46a7-a6a1-ff37478ddaf9',secret='rk_test_SECRETfixtureValue123'
const config={secret,origin:stagingOrigin}
const items=[{slug:'sunset',quantity:1}]
const store=():CheckoutStore=>({async start(orderId){return {orderId,key:'butterflii-test-'+orderId,total_pence:1500,delivery_pence:0,lines:[{name:'Sunset',quantity:1,unit_price_pence:1500}]}},async attach(){return 'attach'}})
const capture=()=>{const steps:{step:string,detail?:object}[]=[];return {steps,trace:(_id:string,step:string,detail?:object)=>steps.push({step,detail})}}
test('successful checkout records every safe step in order',async()=>{
 const c=capture()
 const provider=async()=>({id:'cs_test_ok',url:'https://checkout.stripe.com/c/pay/cs_test_ok',currency:'gbp',amount_total:1500})
 await startPersistentTestCheckout(store(),config,id,items,0,provider,c.trace)
 assert.deepEqual(c.steps.map(s=>s.step),['reservation-returned','reservation-valid','stripe-request-started','stripe-response','session-saved'])
})
test('Stripe rejection reports status, code and request id without secrets or bodies',async t=>{
 const c=capture(),logs:string[]=[]
 t.mock.method(console,'log',(line:string)=>logs.push(line))
 t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({error:{code:'api_key_expired',type:'invalid_request_error',message:'Expired API Key provided: '+secret+' customer@example.com'}}),{status:401,headers:{'request-id':'req_ABC123'}}))
 const error=await startPersistentTestCheckout(store(),config,id,items,0,createTestCheckout).catch(e=>e)
 assert.ok(error instanceof CheckoutFailure)
 assert.deepEqual(error.detail,{stage:'stripe',status:401,code:'api_key_expired',type:'invalid_request_error',requestId:'req_ABC123',reason:'upstream_error'})
 assert.equal(error.message,'Upstream unavailable')
 const all=logs.join('\n')
 assert.match(all,/"step":"stripe-request-started"/);assert.match(all,/"step":"failed"/);assert.match(all,/"status":401/)
 for(const leak of [secret,'Bearer','customer@example.com','Expired API Key','authorization'])assert.equal(all.toLowerCase().includes(leak.toLowerCase()),false,leak)
 void c
})
test('reservation failure is attributed before Stripe is contacted',async t=>{
 const c=capture(),s=store();s.start=async()=>{throw Error('Stock unavailable')}
 const fetchMock=t.mock.method(globalThis,'fetch',async()=>{throw Error('must not run')})
 const error=await startPersistentTestCheckout(s,config,id,items,0,createTestCheckout,c.trace).catch(e=>e)
 assert.equal(error.detail.stage,'reservation');assert.equal(error.detail.reason,'stock_or_basket');assert.equal(fetchMock.mock.callCount(),0)
 assert.deepEqual(c.steps.map(s=>s.step),['failed'])
})
test('safe detail drops anything outside the allow-list',()=>{
 assert.deepEqual(safeDetail({stage:'stripe',status:401,code:'Bearer rk_test_x',type:'a b',requestId:'secret',reason:'x@y'} as never),{stage:'stripe',status:401})
 const logs:string[]=[];const original=console.log;console.log=(l:string)=>logs.push(l)
 try{logCheckoutStep('not-a-uuid','failed',{code:'sk_test_abc'} as never)}finally{console.log=original}
 assert.equal(logs[0].includes('not-a-uuid'),false)
})
test('checkout endpoint returns the safe diagnostic with the generic 503',async()=>{
 const env={BUTTERFLII_ENVIRONMENT:'staging',STAGING_CHECKOUT_ENABLED:'true',STRIPE_TEST_SECRET_KEY:secret}
 const handler=stagingCheckout(async()=>null,env,async()=>true,async()=>{throw new CheckoutFailure('Upstream unavailable',{stage:'stripe',status:401,code:'api_key_expired',reason:'upstream_error'})})
 const r=await handler(new Request(stagingOrigin+'/api/checkout',{method:'POST',headers:{Origin:stagingOrigin,'Content-Type':'application/json'},body:JSON.stringify({orderId:id,items,delivery:'collection'})}))
 assert.equal(r.status,503)
 const body=await r.json()
 assert.deepEqual(body.diagnostic,{stage:'stripe',status:401,code:'api_key_expired',reason:'upstream_error'})
 assert.equal(JSON.stringify(body).includes(secret),false)
})
