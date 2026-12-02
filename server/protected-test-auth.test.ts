import test from 'node:test'
import assert from 'node:assert/strict'
import {createAuthenticatedTestRunner} from './protected-test-auth.ts'
const id='11111111-1111-4111-8111-111111111111'
const hq={hqUrl:'https://ypyxshljancxlvtjlpyo.supabase.co',hqPublishableKey:'sb_publishable_fixture1234567890'}
const config={enabled:true,secret:'rk_test_fixture',runId:'12345678-1234-4234-8234-123456789abc',startsAt:0,expiresAt:2000}
test('real authenticator composition verifies user and profile before mocked Stripe call',async t=>{
 let role='super_admin',status=200,profileStatus=200,calls=0,authCalls=0
 t.mock.method(globalThis,'fetch',async(url:URL,options:RequestInit)=>{
 authCalls++
 assert.equal(url.origin,hq.hqUrl)
 assert.equal(new Headers(options.headers).get('authorization'),'Bearer fixture')
 assert.equal(options.redirect,'manual')
 if(url.pathname==='/auth/v1/user')return Response.json({id},{status})
 assert.equal(url.pathname,'/rest/v1/profiles')
 assert.equal(url.searchParams.get('id'),'eq.'+id)
 assert.equal(new Headers(options.headers).get('accept-profile'),'hq')
 return Response.json([{id,role}],{status:profileStatus})
 })
 const handler=createAuthenticatedTestRunner(config,hq,{now:()=>1000,createSession:async()=>{calls++;return {id:'cs_test_fixture',currency:'gbp',amount_total:1350,url:'https://checkout.stripe.com/c/pay/test'}}})
 const req=()=>new Request('https://worker.example/api/test?runId='+config.runId,{method:'POST',headers:{Origin:'https://butterfliiartstudio.com',Authorization:'Bearer fixture'}})
 for(const parent of ['super_admin','ops_admin']){role=parent;assert.equal((await handler(req())).status,200)}
 role='artist';assert.equal((await handler(req())).status,403)
 role='super_admin';status=401;assert.equal((await handler(req())).status,403)
 status=200;profileStatus=403;assert.equal((await handler(req())).status,403)
 assert.equal(calls,2);assert.equal(authCalls,9)
})
test('reject unrelated HQ project and missing configuration',()=>{
 const deps={now:()=>1000,createSession:async()=>{throw Error('unexpected')}}
 for(const bad of [{...hq,hqUrl:'https://other.supabase.co'},{...hq,hqPublishableKey:''},{...hq,hqUrl:hq.hqUrl+'/path'}])assert.throws(()=>createAuthenticatedTestRunner(config,bad,deps))
})
