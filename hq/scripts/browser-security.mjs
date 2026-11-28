import {pathToFileURL} from 'node:url'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright')
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:4179,strictPort:true}})
await server.listen()
let browser
try{
 browser=await chromium.launch({headless:true})
 const context=await browser.newContext()
 await context.route('**/*',route=>new URL(route.request().url()).origin==='http://127.0.0.1:4179'?route.continue():route.abort())
 const a=await context.newPage(),b=await context.newPage()
 for(const page of [a,b]){
  await page.route('http://127.0.0.1:4179/fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Local security fixture</title>'}))
  await page.goto('http://127.0.0.1:4179/fixture')
  await page.evaluate(async()=>{
   const {guardedAttempt,lockName}=await import('/src/lib/diagnostics-attempt.ts')
   const {createPermissionGuard}=await import('/src/lib/diagnostics-availability.ts')
   const guard=createPermissionGuard()
   window.fixture={guard,run:async(delay=0)=>{
    const ticket=guard.begin()
    return guardedAttempt(()=>guard.valid(ticket),{
     lock:callback=>navigator.locks.request(lockName,{ifAvailable:true},lock=>callback(!!lock)),
     storage:()=>localStorage,now:Date.now,
     availability:async()=>{await new Promise(r=>setTimeout(r,delay));return Date.now()+10000},
     execute:async permitted=>{if(!permitted())return {status:'disabled'};localStorage.setItem('fixture-executions',String(Number(localStorage.getItem('fixture-executions')||0)+1));return {status:'success'}}
    })
   }}
  })
 }
 const results=await Promise.all([a.evaluate(()=>window.fixture.run(300)),b.evaluate(()=>window.fixture.run(300))])
 assert.equal(results.filter(x=>x.status==='success').length,1)
 assert.equal(await a.evaluate(()=>localStorage.getItem('fixture-executions')),'1')
 await a.reload()
 assert.equal(await a.evaluate(()=>localStorage.getItem('butterflii-sandbox-attempted')),'1')
 assert.equal((await b.evaluate(()=>window.fixture.run())).status,'already_attempted')
 // Reset only the isolated fixture origin, never production.
 await b.evaluate(()=>localStorage.clear())
 const revoked=await b.evaluate(async()=>{
  const pending=window.fixture.run(300)
  setTimeout(()=>window.fixture.guard.invalidate(),50)
  return pending
 })
 assert.equal(revoked.status,'disabled')
 assert.equal(await b.evaluate(()=>localStorage.getItem('fixture-executions')),null)
 const hold=b.evaluate(async()=>{
 const {withUpdateLock}=await import('/src/lib/hq-update.ts')
 return withUpdateLock('shared',async()=>{window.fixtureHolding=true;await new Promise(r=>window.fixtureRelease=r);return true})
 })
 await b.waitForFunction(()=>window.fixtureHolding===true)
 try{
  assert.equal(await a.evaluate(async()=>{const {withUpdateLock}=await import('/src/lib/hq-update.ts');return withUpdateLock('exclusive',async()=>true)}),null)
 }finally{await b.evaluate(()=>window.fixtureRelease())}
 assert.equal(await hold,true)
 assert.equal(await a.evaluate(async()=>{const {withUpdateLock}=await import('/src/lib/hq-update.ts');return withUpdateLock('exclusive',async()=>true)}),true)
 console.log('PASS: cross-tab update exclusion')
 console.log('PASS: real browser Web Locks, persistent marker, duplicate refusal and pending permission revocation (simulated execution only)')
}finally{await browser?.close();await server.close()}
