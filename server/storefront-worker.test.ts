import test from 'node:test'
import assert from 'node:assert/strict'
import worker from './storefront-worker.ts'
test('runtime routes never expose credentials or enable checkout',async()=>{
 let calls=0
 const env={STRIPE_TEST_SECRET_KEY:'rk_test_fixture',ASSETS:{async fetch(){calls++;return new Response('public asset')}}}
 const req=(path:string,method='GET')=>worker.fetch(new Request('https://example.com'+path,{method}),env)
 const health=await req('/api/health')
 assert.equal(health.status,200)
 assert.equal(health.headers.get('Cache-Control'),'no-store')
 assert.deepEqual(await health.json(),{service:'butterflii',mode:'test',checkout:'disabled'})
 assert.equal((await req('/api/health','POST')).status,405)
 assert.equal((await req('/api/checkout','POST')).status,503)
 assert.equal((await req('/api/unknown')).status,404)
 assert.equal((await req('/api')).status,404)
 assert.equal(calls,0)
 assert.equal(await (await req('/shop.html')).text(),'public asset')
 assert.equal(calls,1)
})

test('protected route is disabled by default and preflight never calls upstream',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network')})
 const env={ASSETS:{async fetch(){throw Error('unexpected asset')}},STRIPE_TEST_SECRET_KEY:'rk_test_fixture'}
 const url='https://worker.example/api/internal/stripe-test'
 const headers={Origin:'https://butterfliiartstudio.com',Authorization:'Bearer fixture'}
 const post=()=>new Request(url,{method:'POST',headers})
 assert.equal((await worker.fetch(post(),env)).status,503)
 assert.equal((await worker.fetch(post(),{...env,STRIPE_TEST_ENABLED:'true'})).status,503)
 assert.equal((await worker.fetch(new Request(url,{method:'OPTIONS',headers:{Origin:headers.Origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization'}}),env)).status,204)
 assert.equal((await worker.fetch(new Request(url,{method:'POST',headers:{Origin:'https://evil.example'}}),env)).status,403)
 assert.equal(mock.mock.callCount(),0)
})
test('worker composes HQ authentication and Stripe response validation end to end with mocked network',async t=>{
 const id='11111111-1111-4111-8111-111111111111',runId='12345678-1234-4234-8234-123456789abc'
 const now=Date.now()
 const env={ASSETS:{async fetch(){throw Error('unexpected asset')}},STRIPE_TEST_SECRET_KEY:'rk_test_fixture',STRIPE_TEST_ENABLED:'true',STRIPE_TEST_RUN_ID:runId,STRIPE_TEST_START_MS:String(now-1000),STRIPE_TEST_EXPIRY_MS:String(now+60000),HQ_URL:'https://ypyxshljancxlvtjlpyo.supabase.co',HQ_PUBLISHABLE_KEY:'fixture-public'}
 let role='super_admin',stripeCalls=0
 t.mock.method(globalThis,'fetch',async(input:string|URL,init:RequestInit)=>{
 const u=new URL(input)
 if(u.origin===env.HQ_URL){
 assert.equal(new Headers(init.headers).get('authorization'),'Bearer fixture')
 if(u.pathname==='/auth/v1/user')return Response.json({id})
 assert.equal(u.pathname,'/rest/v1/profiles');return Response.json([{id,role}])
 }
 assert.equal(u.href,'https://api.stripe.com/v1/checkout/sessions')
 stripeCalls++
 assert.equal(new Headers(init.headers).get('authorization'),'Bearer rk_test_fixture')
 assert.equal(new Headers(init.headers).get('idempotency-key'),'butterflii-test-'+runId)
 return Response.json({id:'cs_test_fixture',url:'https://checkout.stripe.com/c/pay/test',livemode:false,currency:'gbp',amount_total:1350,client_reference_id:runId,mode:'payment',payment_status:'unpaid',status:'open'})
 })
 const req=()=>new Request('https://worker.example/api/internal/stripe-test',{method:'POST',headers:{Origin:'https://butterfliiartstudio.com',Authorization:'Bearer fixture'}})
 const r=await worker.fetch(req(),env);assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),'https://butterfliiartstudio.com');assert.deepEqual(await r.json(),{mode:'test',session_id:'cs_test_fixture',expected_currency:'gbp',expected_total_pence:1350,actual_currency:'gbp',actual_total_pence:1350})
 role='artist';assert.equal((await worker.fetch(req(),env)).status,403);assert.equal(stripeCalls,1)
 assert.equal((await worker.fetch(new Request('https://worker.example/api/checkout',{method:'POST'}),env)).status,503)
})
