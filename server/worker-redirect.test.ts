import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {boundedJson} from './bounded-json.ts'
import {UpstreamError} from './checkout-diagnostics.ts'
test('Worker outbound calls never use unsupported redirect mode',()=>{
 for(const file of ['stripe-checkout.ts','staging-runtime.ts','inventory-auth.ts','bounded-json.ts','artwork-auth.ts','artwork-service.ts','ghl-client-draft.ts']){
  assert.doesNotMatch(readFileSync(new URL(file,import.meta.url),'utf8'),/redirect\s*:\s*['"]error['"]/)
 }
})
test('bounded fetch forces manual mode and rejects redirects without following them',async t=>{
 let calls=0
 t.mock.method(globalThis,'fetch',async (_url,init)=>{
  calls++
  assert.equal(init.redirect,'manual')
  return new Response(null,{status:302,headers:{Location:'https://untrusted.example'}})
 })
 await assert.rejects(boundedJson('https://api.stripe.com/test',{redirect:'follow'}),e=>e instanceof UpstreamError&&e.status===302&&e.code==='unexpected_redirect')
 assert.equal(calls,1)
})
test('manual mode still accepts a successful JSON response',async t=>{
 t.mock.method(globalThis,'fetch',async (_url,init)=>{
  assert.equal(init.redirect,'manual')
  return Response.json({ok:true})
 })
 assert.deepEqual(await boundedJson('https://api.stripe.com/test',{}),{ok:true})
})
