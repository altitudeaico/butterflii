import test from 'node:test'
import assert from 'node:assert/strict'
import {createProtectedTestRunner} from './protected-test-runner.ts'
const config={enabled:true,secret:'rk_test_fixture',runId:'12345678-1234-4234-8234-123456789abc',startsAt:0,expiresAt:2000}
const headers={Origin:'https://butterfliiartstudio.com',Authorization:'Bearer fixture'}
function fixture(overrides={},role='super_admin',fail=false){
 const calls:any[]=[]
 const handler=createProtectedTestRunner({...config,...overrides},{now:()=>1000,authenticate:async()=>({id:'parent',role}),createSession:async(c,id,q)=>{calls.push({c,id,q});if(fail)throw Error('rk_test_sensitive');return {id:'cs_test_fixture',currency:'gbp',amount_total:1350,url:'https://checkout.stripe.com/c/pay/test'}}})
 return {handler,calls}
}
function req(init:RequestInit={},suffix='?runId='+config.runId){return new Request('https://worker.example/api/test'+suffix,{method:'POST',headers,...init})}
test('parents use fixed test quote and run id, no secret or URL returned',async()=>{
 for(const role of ['super_admin','ops_admin']){
 const {handler,calls}=fixture({},role)
 const a=await handler(req()),b=await handler(req())
 assert.equal(a.status,200);assert.equal(b.status,200)
 assert.deepEqual(await a.json(),{mode:'test',session_id:'cs_test_fixture',expected_currency:'gbp',expected_total_pence:1350,actual_currency:'gbp',actual_total_pence:1350})
 assert.equal(calls.length,2);assert.equal(calls[0].id,calls[1].id);assert.equal(calls[0].q.total_pence,1350);assert.equal(a.headers.get('cache-control'),'no-store')
 }
})
test('disabled, expired, excessive window, invalid run id and live or missing keys fail closed',async()=>{
 for(const override of [{enabled:false},{enabled:'true'},{startsAt:1001},{startsAt:-3600000},{expiresAt:1000},{expiresAt:3601001},{runId:'bad'},{secret:'rk_live_fixture'},{secret:'sk_test_fixture'},{secret:undefined}]){
 const {handler,calls}=fixture(override);assert.equal((await handler(req())).status,503);assert.equal(calls.length,0)
 }
})
test('wrong method, origin, token, role and client parameters never reach Stripe',async()=>{
 const {handler,calls}=fixture()
 for(const [request,status] of [[req({method:'GET'}),405],[req({headers:{...headers,Origin:'https://evil.example'}}),403],[req({headers:{Origin:headers.Origin}}),401],[req({body:'{}'}),409],[req({},'?price=1'),409]] as const)assert.equal((await handler(request)).status,status)
 assert.equal(calls.length,0)
 const artist=fixture({},'artist');assert.equal((await artist.handler(req())).status,403);assert.equal(artist.calls.length,0)
})
test('upstream errors are redacted',async()=>{const {handler}=fixture({},'super_admin',true);const r=await handler(req());assert.equal(r.status,502);assert.deepEqual(await r.json(),{error:'Test failed'})})

test('authentication failure, missing identity and expiry during authentication block Stripe',async()=>{
 for(const scenario of ['null','throw','empty-id','expired']){
 let now=1000,calls=0
 const handler=createProtectedTestRunner(config,{now:()=>now,authenticate:async()=>{
 if(scenario==='throw')throw Error('sensitive token')
 if(scenario==='null')return null
 if(scenario==='expired')now=2000
 return {id:scenario==='empty-id'?'':'parent',role:'super_admin'}
 },createSession:async()=>{calls++;throw Error('unexpected')}})
 const r=await handler(req())
 assert.equal(r.status,scenario==='throw'?502:scenario==='expired'?503:403)
 assert.equal(calls,0)
 }
})
test('malformed or non-test Stripe response is rejected',async()=>{
 for(const session of [{id:'cs_live_fixture',url:'https://checkout.stripe.com/c/pay/test'},{id:'cs_test_fixture',currency:'gbp',amount_total:1350,url:'https://evil.example'},{id:'cs_test_fixture',currency:'gbp',amount_total:1350,url:'https://user:password@checkout.stripe.com/c/pay/test'},{id:'cs_test_fixture',currency:'gbp',amount_total:1350,url:'invalid'}]){
 const handler=createProtectedTestRunner(config,{now:()=>1000,authenticate:async()=>({id:'parent',role:'super_admin'}),createSession:async()=>session})
 const r=await handler(req());assert.equal(r.status,502);assert.deepEqual(await r.json(),{error:'Test failed'})
 }
})

test('runner rejects amount or currency mismatches even from injected checkout dependency',async()=>{
 for(const override of [{currency:'usd'},{amount_total:1349},{amount_total:1351},{amount_total:undefined},{currency:undefined}]){
 const handler=createProtectedTestRunner(config,{now:()=>1000,authenticate:async()=>({id:'parent',role:'super_admin'}),createSession:async()=>({id:'cs_test_fixture',url:'https://checkout.stripe.com/c/pay/test',currency:'gbp',amount_total:1350,...override})})
 const r=await handler(req());assert.equal(r.status,502);assert.deepEqual(await r.json(),{error:'Test failed'})
 }
})

test('missing, changed and duplicate run IDs never reach Stripe',async()=>{const f=fixture();for(const suffix of ['', '?runId=other','?runId='+config.runId+'&runId='+config.runId,'?runId='+config.runId+'&extra=1'])assert.equal((await f.handler(req({},suffix))).status,409);assert.equal(f.calls.length,0)})
