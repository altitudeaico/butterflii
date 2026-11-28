import test from 'node:test'
import assert from 'node:assert/strict'
import {createPermissionGuard,readAvailability,boundedAvailability} from './diagnostics-availability.ts'
test('revocation and newer checks invalidate stale responses',()=>{
 const g=createPermissionGuard(),a=g.begin()
 assert.equal(g.valid(a),true);g.invalidate();assert.equal(g.valid(a),false)
 const b=g.begin(),c=g.begin();assert.equal(g.valid(b),false);assert.equal(g.valid(c),true)
})
test('availability fails closed for malformed, expired or excessive windows',()=>{
 const now=100000,runId='12345678-1234-4234-8234-123456789abc'
 for(const v of [null,{}, {available:false,expiresAt:now+1},{available:true,runId,expiresAt:now},{available:true,runId,expiresAt:now+1800001},{available:true,runId,expiresAt:'100001'}])assert.equal(readAvailability(v,now),null)
 assert.deepEqual(readAvailability({available:true,runId,expiresAt:now+1},now),{runId,expiresAt:now+1});assert.equal(readAvailability({available:true,expiresAt:now+1},now),null);assert.equal(readAvailability({available:true,runId:'bad',expiresAt:now+1},now),null)
})
test('timeout resolves even when authentication hangs and aborts late work',async()=>{
 let signal:AbortSignal|undefined
 const result=await boundedAvailability(s=>{signal=s;return new Promise(()=>{})},5)
 assert.equal(result,null);assert.equal(signal?.aborted,true)
})
test('errors fail closed',async()=>{assert.equal(await boundedAvailability(async()=>{throw Error('secret')}),null)})
