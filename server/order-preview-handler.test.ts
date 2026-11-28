import test from 'node:test'
import assert from 'node:assert/strict'
import {createOrderPreviewHandler} from './order-preview-handler.ts'
const handler=createOrderPreviewHandler(async token=>token==='fail'?Promise.reject(Error('offline')):{id:'fixture',role:token})
const req=(token?:string,query='',method='GET')=>new Request('https://fixture.invalid/orders'+query,{method,headers:token?{Authorization:'Bearer '+token,'X-Role':'super_admin'}:{}})
test('server rejects missing, artist, forged role and failed auth',async()=>{for(const [token,status] of [[undefined,401],['artist',403],['admin',403],['fail',401]] as const)assert.equal((await handler(req(token))).status,status)})
test('parent reads only, validated filters and no caching',async()=>{for(const role of ['super_admin','ops_admin']){const r=await handler(req(role,'?status=pending&reconciliation=review'));assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');const b=await r.json();assert.equal(b.orders.length,1);assert.equal(b.summary.total,6);assert.equal(b.summary.paidPence,1500)}assert.equal((await handler(req('super_admin','','POST'))).status,405);assert.equal((await handler(req('super_admin','?status=bad'))).status,400)})
