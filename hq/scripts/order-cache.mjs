import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {chromium} from 'playwright'
import {createOrderPreviewHandler} from '../../server/order-preview-handler.ts'
const handler=createOrderPreviewHandler(async token=>token==='parent'?{id:'fixture',role:'super_admin'}:null)
let requests=0
const root=resolve('dist')
const server=createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://127.0.0.1:4183')
 if(url.pathname==='/fixture-orders'){
 requests++
 const r=await handler(new Request(url,{headers:req.headers}))
 res.writeHead(r.status,Object.fromEntries(r.headers));return res.end(await r.text())
 }
 const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
 if(!file.startsWith(root+'/')){res.writeHead(403);return res.end()}
 const body=await readFile(file)
 res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'})[extname(file)]||'application/octet-stream')
 res.end(body)
 }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(4183,'127.0.0.1',r))
let browser
try{
 browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
 const context=await browser.newContext({serviceWorkers:'allow'})
 const page=await context.newPage()
 await page.goto('http://127.0.0.1:4183/')
 await page.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready})
 await page.reload()
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
 assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL),'http://127.0.0.1:4183/sw.js')
 const read=token=>page.evaluate(async token=>{const r=await fetch('/fixture-orders',{headers:{Authorization:'Bearer '+token},cache:'no-store'});return {status:r.status,body:await r.text(),cache:r.headers.get('cache-control')}},token)
 const first=await read('parent')
 assert.equal(first.status,200);assert.match(first.body,/DEMO-001/);assert.equal(first.cache,'no-store')
 const denied=await read('signed-out')
 assert.notEqual(denied.status,200);assert.doesNotMatch(denied.body,/DEMO-001/)
 assert.equal(requests,2)
 const cached=await page.evaluate(async()=>{const out=[];for(const name of await caches.keys()){const cache=await caches.open(name);for(const req of await cache.keys())out.push(req.url)}return out})
 assert.ok(cached.length>0,'Workbox precache must exist')
 assert.ok(!cached.some(url=>url.includes('/fixture-orders')))
 await context.setOffline(true)
 assert.equal(await page.evaluate(async()=>{try{const r=await fetch('/fixture-orders',{headers:{Authorization:'Bearer parent'}});return (await r.text()).includes('DEMO-001')}catch{return false}}),false)
 console.log('PASS: generated Workbox worker, real Cache Storage, denied session and offline non-replay')
}finally{await browser?.close();await new Promise(r=>server.close(r))}
