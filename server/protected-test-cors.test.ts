import test from 'node:test'
import assert from 'node:assert/strict'
import {withProtectedTestCors} from './protected-test-cors.ts'
const origin='https://butterfliiartstudio.com'
const url='https://worker.example/api/test'
test('only exact origin and authorized POST preflight are allowed without executing handler',async()=>{
 let calls=0
 const run=withProtectedTestCors(async()=>{calls++;return new Response('ok')})
 const preflight=(o:string,method='POST',headers='authorization')=>new Request(url,{method:'OPTIONS',headers:{Origin:o,'Access-Control-Request-Method':method,'Access-Control-Request-Headers':headers}})
 const r=await run(preflight(origin))
 assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),origin);assert.equal(r.headers.get('access-control-allow-headers'),'Authorization');assert.equal(r.headers.get('access-control-allow-credentials'),null)
 for(const o of ['null','https://evil.example','https://butterfliiartstudio.com.evil.example','http://butterfliiartstudio.com','https://www.butterfliiartstudio.com']){
 const denied=await run(preflight(o));assert.equal(denied.status,403);assert.equal(denied.headers.get('access-control-allow-origin'),null)
 }
 for(const req of [preflight(origin,'GET'),preflight(origin,'POST','authorization, content-type'),preflight(origin,'POST',''),new Request(url,{method:'POST'}),new Request(url,{method:'GET',headers:{Origin:origin}})])assert.ok([403,405].includes((await run(req)).status))
 assert.equal(calls,0)
})
test('POST preserves status and body but overrides unsafe CORS and cache headers',async()=>{
 let calls=0
 const run=withProtectedTestCors(async()=>{calls++;return new Response('denied',{status:401,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Credentials':'true','Set-Cookie':'unsafe=1','Cache-Control':'public'}})})
 const req=new Request(url,{method:'POST',headers:{Origin:origin,Authorization:'Bearer fixture'}})
 const r=await run(req);assert.equal(r.status,401);assert.equal(await r.text(),'denied');assert.equal(r.headers.get('access-control-allow-origin'),origin);assert.equal(r.headers.get('access-control-allow-credentials'),null);assert.equal(r.headers.get('set-cookie'),null);assert.equal(r.headers.get('cache-control'),'no-store');assert.match(r.headers.get('vary')!,/Origin/)
 assert.equal((await run(new Request(url,{method:'POST',headers:{Origin:'https://evil.example'}}))).status,403);assert.equal(calls,1)
 const fail=withProtectedTestCors(async()=>{throw Error('secret')});const f=await fail(req);assert.equal(f.status,502);assert.deepEqual(await f.json(),{error:'Test failed'})
})
