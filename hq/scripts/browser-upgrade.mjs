import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,extname} from 'node:path'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
const temp=mkdtempSync(join(tmpdir(),'hq-upgrade-'))
let browser,server
try{
 for(const release of ['one','two'])execFileSync('node',['node_modules/vite/bin/vite.js','build','--outDir',join(temp,release)],{env:{...process.env,HQ_TEST_RELEASE:release,VITE_SUPABASE_URL:'https://fixture.invalid',VITE_SUPABASE_ANON_KEY:'fixture-only'},stdio:'inherit'})
 let release='one'
 server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname
  const file=join(temp,release,path==='/'?'index.html':path)
  if(!existsSync(file)){res.writeHead(404);res.end();return}
  const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json'}
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(readFileSync(file))
 })
 await new Promise(r=>server.listen(4180,'127.0.0.1',r))
 browser=await chromium.launch()
 const context=await browser.newContext()
 await context.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:4180'?r.continue():r.abort())
 const a=await context.newPage()
 const observe=(page,name)=>{page.on('framenavigated',frame=>{if(frame===page.mainFrame())console.log(name,'navigation',frame.url())});page.on('console',msg=>{if(msg.text().startsWith('SW controller'))console.log(name,msg.text())})}
 await context.addInitScript(()=>navigator.serviceWorker?.addEventListener('controllerchange',()=>console.log('SW controller changed')))
 observe(a,'tab A')
 await a.goto('http://127.0.0.1:4180/')
 await a.getByText('HQ version one',{exact:true}).waitFor()
 await a.evaluate(()=>navigator.serviceWorker.ready)
 await a.reload()
 await a.waitForFunction(()=>!!navigator.serviceWorker.controller)
 const b=await context.newPage()
 observe(b,'tab B')
 await b.goto('http://127.0.0.1:4180/')
 await b.getByText('HQ version one',{exact:true}).waitFor()
 await b.waitForFunction(()=>!!navigator.serviceWorker.controller)
 await b.evaluate(()=>{window.fixtureState='preserved';window.hold=navigator.locks.request('butterflii-hq-update',{mode:'shared'},async()=>{window.holding=true;await new Promise(r=>window.releaseLock=r)})})
 await b.waitForFunction(()=>window.holding===true)
 release='two'
 await a.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update()})
 await a.getByText('A new version of Butterflii HQ is available.',{exact:false}).waitFor()
 await a.getByRole('button',{name:'Later',exact:true}).click()
 await a.getByText('HQ version one',{exact:true}).waitFor()
 await a.getByRole('button',{name:'Show available update'}).click()
 a.on('dialog',d=>d.accept())
 await a.getByRole('button',{name:'Update now'}).click()
 await a.getByText('Another HQ tab is busy, or safe update locking is unavailable.',{exact:false}).waitFor()
 assert.equal(await a.evaluate(async()=> (await navigator.serviceWorker.getRegistration()).waiting?.state),'installed')
 await a.getByText('HQ version one',{exact:true}).waitFor()
 await b.evaluate(async()=>{window.releaseLock();await window.hold})
 // Observe the real activation request synchronously, before forwarding it.
 await a.evaluate(()=>{
  const original=ServiceWorker.prototype.postMessage
  ServiceWorker.prototype.postMessage=function(message,...rest){
   if(message?.type==='SKIP_WAITING'){
    window.activationProbe=navigator.locks.request('butterflii-hq-update',{mode:'shared',ifAvailable:true},lock=>{
     localStorage.setItem('activation-lock-probe',lock?'acquired':'blocked')
     original.call(this,message,...rest)
    })
    return
   }
   return original.call(this,message,...rest)
  }
 })
 await a.getByRole('button',{name:'Update now'}).click()
 await a.getByText('HQ version two',{exact:true}).waitFor({timeout:30000})
 assert.equal(await b.evaluate(()=>localStorage.getItem('activation-lock-probe')),'blocked')
 await b.getByText('HQ version one',{exact:true}).waitFor()
 assert.equal(await b.evaluate(()=>window.fixtureState),'preserved')
 await b.getByText('A new version of Butterflii HQ is available.',{exact:false}).waitFor()
 await b.waitForFunction(async()=>{const locks=await navigator.locks.query();return !locks.held.some(l=>l.name==='butterflii-hq-update')})
 assert.equal(await b.evaluate(()=>navigator.locks.request('butterflii-hq-update',{mode:'shared',ifAvailable:true},lock=>!!lock)),true)
 await b.reload()
 await b.getByText('HQ version two',{exact:true}).waitFor()
 console.log('PASS: actual built service worker upgrade, defer, explicit reload and new version')
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));rmSync(temp,{recursive:true,force:true})}
