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
 const url='https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test'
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
 const env={ASSETS:{async fetch(){throw Error('unexpected asset')}},STRIPE_TEST_SECRET_KEY:'rk_test_fixture',STRIPE_TEST_ENABLED:'true',STRIPE_TEST_RUN_ID:runId,STRIPE_TEST_START_MS:String(now-1000),STRIPE_TEST_EXPIRY_MS:String(now+60000),HQ_URL:'https://ypyxshljancxlvtjlpyo.supabase.co',HQ_PUBLISHABLE_KEY:'sb_publishable_fixture1234567890'}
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
 const req=()=>new Request('https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test?runId='+env.STRIPE_TEST_RUN_ID,{method:'POST',headers:{Origin:'https://butterfliiartstudio.com',Authorization:'Bearer fixture'}})
 const r=await worker.fetch(req(),env);assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),'https://butterfliiartstudio.com');assert.deepEqual(await r.json(),{mode:'test',session_id:'cs_test_fixture',expected_currency:'gbp',expected_total_pence:1350,actual_currency:'gbp',actual_total_pence:1350})
 role='artist';assert.equal((await worker.fetch(req(),env)).status,403);assert.equal(stripeCalls,1)
 assert.equal((await worker.fetch(new Request('https://worker.example/api/checkout',{method:'POST'}),env)).status,503)
})

test('runtime configuration fails closed before any network for malformed or inactive settings',async t=>{
 const now=1795888800000
 t.mock.method(Date,'now',()=>now)
 const mock=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network')})
 const env={ASSETS:{async fetch(){throw Error('unexpected asset')}},STRIPE_TEST_SECRET_KEY:'rk_test_fixture',STRIPE_TEST_ENABLED:'true',STRIPE_TEST_RUN_ID:'12345678-1234-4234-8234-123456789abc',STRIPE_TEST_START_MS:String(now-1000),STRIPE_TEST_EXPIRY_MS:String(now+60000),HQ_URL:'https://ypyxshljancxlvtjlpyo.supabase.co',HQ_PUBLISHABLE_KEY:'sb_publishable_fixture1234567890'}
 const req=()=>new Request('https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test?runId='+env.STRIPE_TEST_RUN_ID,{method:'POST',headers:{Origin:'https://butterfliiartstudio.com',Authorization:'Bearer fixture'}})
 for(const override of [
 {STRIPE_TEST_ENABLED:undefined},{STRIPE_TEST_ENABLED:'TRUE'},{STRIPE_TEST_ENABLED:' true'},{STRIPE_TEST_ENABLED:'1'},
 {STRIPE_TEST_START_MS:'0x1'},{STRIPE_TEST_START_MS:'1.7958888e12'},{STRIPE_TEST_START_MS:' '+env.STRIPE_TEST_START_MS},{STRIPE_TEST_START_MS:String(now+1)},{STRIPE_TEST_START_MS:String(now-3600000)},
 {STRIPE_TEST_EXPIRY_MS:String(now)},{STRIPE_TEST_EXPIRY_MS:String(now+1800000)},{STRIPE_TEST_EXPIRY_MS:String(now+3600000)},{STRIPE_TEST_EXPIRY_MS:'Infinity'},{STRIPE_TEST_EXPIRY_MS:undefined},
 {STRIPE_TEST_RUN_ID:'bad'},{STRIPE_TEST_RUN_ID:env.STRIPE_TEST_RUN_ID.toUpperCase()},
 {STRIPE_TEST_SECRET_KEY:'rk_live_fixture'},{STRIPE_TEST_SECRET_KEY:'sk_test_fixture'},{STRIPE_TEST_SECRET_KEY:undefined},
 {HQ_URL:'https://other.supabase.co'},{HQ_URL:env.HQ_URL+'/'},{HQ_PUBLISHABLE_KEY:' '},{HQ_PUBLISHABLE_KEY:'sb_secret_fixture1234567890'},{HQ_PUBLISHABLE_KEY:'eyJhbGciOiJIUzI1NiJ9.fixture.signature'},{HQ_PUBLISHABLE_KEY:undefined}
 ]){
 const r=await worker.fetch(req(),{...env,...override});assert.equal(r.status,503,JSON.stringify(override));assert.deepEqual(await r.json(),{error:'Test unavailable'})
 }
 assert.equal(mock.mock.callCount(),0)
})

test('preview and alternate Worker hosts cannot activate sandbox route',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network')})
 const env={ASSETS:{async fetch(){throw Error('unexpected asset')}},STRIPE_TEST_ENABLED:'true'}
 for(const host of ['https://preview.butterflii.olatoyefirm.workers.dev','https://example.com','http://butterflii.olatoyefirm.workers.dev']){
 const r=await worker.fetch(new Request(host+'/api/internal/stripe-test',{method:'POST',headers:{Origin:'https://butterfliiartstudio.com',Authorization:'Bearer fixture'}}),env)
 assert.equal(r.status,404)
 }
 assert.equal(mock.mock.callCount(),0)
})

test('status is read-only, parent authenticated and fail closed',async t=>{
 const now=1795888800000,id='11111111-1111-4111-8111-111111111111'
 let clock=now,role='super_admin',fail=false,expire=false
 t.mock.method(Date,'now',()=>clock)
 const env={ASSETS:{async fetch(){throw Error('unexpected asset')}},STRIPE_TEST_SECRET_KEY:'rk_test_fixture',STRIPE_TEST_ENABLED:'true',STRIPE_TEST_RUN_ID:'12345678-1234-4234-8234-123456789abc',STRIPE_TEST_START_MS:String(now-1000),STRIPE_TEST_EXPIRY_MS:String(now+60000),HQ_URL:'https://ypyxshljancxlvtjlpyo.supabase.co',HQ_PUBLISHABLE_KEY:'sb_publishable_fixture1234567890'}
 const mock=t.mock.method(globalThis,'fetch',async(input:string|URL)=>{
 const u=new URL(input);assert.equal(u.origin,env.HQ_URL)
 if(fail)throw Error('fixture secret')
 if(u.pathname==='/auth/v1/user')return Response.json({id})
 assert.equal(u.pathname,'/rest/v1/profiles')
 if(expire)clock=now+60000
 return Response.json([{id,role}])
 })
 const url='https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test/status'
 const headers={Origin:'https://butterfliiartstudio.com',Authorization:'Bearer fixture'}
 const get=(override={},init:RequestInit={},suffix='')=>worker.fetch(new Request(url+suffix,{headers,...init}),{...env,...override})
 for(role of ['super_admin','ops_admin']){
 const r=await get();assert.equal(r.status,200);assert.deepEqual(await r.json(),{available:true,runId:env.STRIPE_TEST_RUN_ID,expiresAt:now+60000});assert.equal(r.headers.get('cache-control'),'no-store')
 }
 role='artist';assert.equal((await get()).status,403);role='super_admin'
 assert.equal((await get({}, {headers:{Origin:headers.Origin}})).status,401)
 assert.equal((await get({}, {headers:{...headers,Origin:'https://evil.example'}})).status,403)
 assert.equal((await get({}, {method:'POST'})).status,405)
 assert.equal((await get({}, {},'?x=1')).status,400)
 assert.equal((await get({HQ_PUBLISHABLE_KEY:undefined})).status,503)
 for(const override of [{STRIPE_TEST_ENABLED:undefined},{STRIPE_TEST_EXPIRY_MS:String(now)},{STRIPE_TEST_EXPIRY_MS:String(now+1800000)},{STRIPE_TEST_SECRET_KEY:'rk_live_fixture'}]){
 const r=await get(override);assert.equal(r.status,200);assert.deepEqual(await r.json(),{available:false})
 }
 fail=true;assert.equal((await get()).status,403);fail=false
 expire=true;assert.deepEqual(await (await get()).json(),{available:false})
 const before=mock.mock.callCount()
 const pre=await get({}, {method:'OPTIONS',headers:{Origin:headers.Origin,'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization'}})
 assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-methods'),'GET, OPTIONS')
 assert.equal(mock.mock.callCount(),before)
 assert.equal((await worker.fetch(new Request(url.replace('butterflii.','preview.butterflii.'),{headers}),env)).status,404)
 assert.equal((await worker.fetch(new Request(url.replace('/internal/stripe-test/status','/checkout'),{method:'POST'}),env)).status,503)
 assert.equal(mock.mock.callCount(),before)
})
