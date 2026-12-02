import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stagingCheckout,stagingOrigin} from './staging-checkout.ts'
const env={BUTTERFLII_ENVIRONMENT:'staging',STAGING_CHECKOUT_ENABLED:'true',STRIPE_TEST_SECRET_KEY:'rk_test_fixture'}
const query=async()=>{throw Error('Unexpected database call')}
const request=(origin=stagingOrigin,body='{}',method='POST')=>new Request(origin+'/api/checkout',{method,headers:{Origin:origin,'Content-Type':'application/json'},...(method==='POST'?{body}:{})})
test('production never accepts staging checkout',async()=>{assert.equal((await stagingCheckout(query,env,async()=>true)(request('https://butterfliiartstudio.com'))).status,404)})
test('disabled flag fails closed',async()=>{assert.equal((await stagingCheckout(query,{...env,STAGING_CHECKOUT_ENABLED:'false'},async()=>true)(request())).status,404)})
test('live credentials rejected',async()=>{assert.equal((await stagingCheckout(query,{...env,STRIPE_TEST_SECRET_KEY:'sk_live_fixture'},async()=>true)(request())).status,503)})
test('unauthenticated requests rejected',async()=>{assert.equal((await stagingCheckout(query,env,async()=>false)(request())).status,403)})
test('malformed JSON rejected',async()=>{assert.equal((await stagingCheckout(query,env,async()=>true)(request(stagingOrigin,'{'))).status,400)})
test('delivery not yet enabled',async()=>{assert.equal((await stagingCheckout(query,env,async()=>true)(request(stagingOrigin,JSON.stringify({delivery:'delivery'})))).status,400)})
test('oversized body rejected',async()=>{assert.equal((await stagingCheckout(query,env,async()=>true)(request(stagingOrigin,'x'.repeat(4097)))).status,413)})
test('GET rejected',async()=>{assert.equal((await stagingCheckout(query,env,async()=>true)(request(stagingOrigin,'','GET'))).status,405)})
