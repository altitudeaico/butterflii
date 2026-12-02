import test from 'node:test'
import assert from 'node:assert/strict'
import {boundedJson} from './bounded-json.ts'
import {isHqPublishableKey} from './hq-publishable-key.ts'
test('publishable key format rejects privileged, legacy and malformed keys',()=>{
 assert.equal(isHqPublishableKey('sb_publishable_fixture1234567890'),true)
 for(const v of [null,undefined,'sb_secret_fixture1234567890','eyJhbGciOiJIUzI1NiJ9.fixture.signature','fixture-public','sb_publishable_short',' sb_publishable_fixture1234567890'])assert.equal(isHqPublishableKey(v),false)
})
test('bounded upstream fetch aborts hanging network without retry',async t=>{
 let signal:AbortSignal|undefined
 const mock=t.mock.method(globalThis,'fetch',async(_input:unknown,init:RequestInit)=>{signal=init.signal??undefined;return new Promise(()=>{})})
 await assert.rejects(boundedJson('https://example.test',{},5),/Upstream timeout/)
 assert.equal(signal?.aborted,true);assert.equal(mock.mock.callCount(),1)
})
test('bounded upstream fetch also bounds hanging response body',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>({ok:true,json:()=>new Promise(()=>{})}))
 await assert.rejects(boundedJson('https://example.test',{},5),/Upstream timeout/)
 assert.equal(mock.mock.callCount(),1)
})
