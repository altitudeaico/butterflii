import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {createOrderPreviewHandler} from '../../server/order-preview-handler.ts'
const handler=createOrderPreviewHandler(async token=>['super_admin','ops_admin','ops_admin_refreshed','artist'].includes(token)?{id:'fixture',role:token==='ops_admin_refreshed'?'ops_admin':token}:null)
const server=await createServer({configFile:false,root:process.cwd(),esbuild:{jsx:'automatic'},server:{host:'127.0.0.1',port:4182,strictPort:true},plugins:[{name:'mock-auth',enforce:'pre',resolveId(id){if(id==='../lib/supabase')return resolve('scripts/order-auth-mock.ts')}},{name:'fixture-api',configureServer(s){s.middlewares.use(async(req,res,next)=>{if(!req.url?.startsWith('/fixture-orders'))return next();const r=await handler(new Request('http://127.0.0.1:4182'+req.url,{headers:req.headers}));res.statusCode=r.status;r.headers.forEach((v,k)=>res.setHeader(k,v));res.end(await r.text())})}}]})
await server.listen()
let browser
try{
 browser=await chromium.launch({headless:true})
 const context=await browser.newContext({serviceWorkers:'block'})
 await context.route('**/*',async r=>{try{await (r.request().url().startsWith('http://127.0.0.1:4182/')?r.continue():r.abort())}catch(error){if(!/Route is already handled|Target.*closed|Request.*cancel/i.test(error.message))throw error}})
 const page=await context.newPage()
 const response=page.waitForResponse(r=>r.url().includes('/fixture-orders'))
 await page.goto('http://127.0.0.1:4182/scripts/order-browser.html')
 assert.equal((await response).headers()['cache-control'],'no-store')
 await page.getByText('DEMO-001',{exact:true}).waitFor()
 assert.equal(await page.locator('tbody tr').count(),6)
 await page.getByText('£15.00',{exact:true}).first().waitFor()
 await page.getByLabel('Order status').selectOption('pending')
 await page.getByLabel('Reconciliation').selectOption('review')
 await page.getByText('DEMO-003',{exact:true}).waitFor()
 assert.equal(await page.locator('tbody tr').count(),1)
 await page.getByRole('button',{name:'Sign out'}).click()
 await page.getByRole('region',{name:'Simulated orders'}).waitFor({state:'hidden'})
 await page.getByRole('button',{name:'Mum'}).click()
 await page.getByText('DEMO-003',{exact:true}).waitFor()
 await page.getByRole('button',{name:'Artist'}).click()
 await page.getByRole('region',{name:'Simulated orders'}).waitFor({state:'hidden'})
 await page.getByRole('button',{name:'Mum'}).click()
 await page.getByText('DEMO-003',{exact:true}).waitFor()
 await page.getByRole('button',{name:'Expire'}).click()
 await page.getByRole('alert').waitFor()
 assert.equal(await page.locator('tbody tr').count(),0)
 await page.getByRole('button',{name:'Mum'}).click()
 await page.getByText('DEMO-003',{exact:true}).waitFor()
 for(const transition of ['Artist','Refresh','Recover password','Sign out']){
  await page.getByRole('button',{name:'Mum'}).click()
  await page.getByLabel('Order status').selectOption('pending')
  await page.getByText('DEMO-003',{exact:true}).waitFor()
  let release,started
  const pending=new Promise(r=>{started=r})
  const gate=new Promise(r=>{release=r})
  const intercept=async route=>{started();await gate;await route.continue().catch(()=>{})}
  await page.route('**/fixture-orders?*',intercept,{times:1})
  await page.getByLabel('Order status').selectOption('all')
  await pending
  const refreshed=transition==='Refresh'?page.waitForRequest(r=>r.url().includes('/fixture-orders')&&r.headers().authorization==='Bearer ops_admin_refreshed'):null
  await page.getByRole('button',{name:transition,exact:true}).click()
  if(refreshed)await refreshed
  if(transition!=='Refresh')await page.getByRole('region',{name:'Simulated orders'}).waitFor({state:'hidden'})
  release()
  await page.unrouteAll({behavior:'wait'})
  if(transition==='Refresh')await page.getByText('DEMO-003',{exact:true}).waitFor()
  else assert.equal(await page.locator('tbody tr').count(),0)
  if(transition==='Recover password')await page.getByRole('button',{name:'Finish recovery'}).click()
  await page.getByRole('button',{name:'Mum'}).click()
  await page.getByText('DEMO-003',{exact:true}).waitFor()
  await page.getByLabel('Order status').selectOption('pending')
  await page.getByText('DEMO-003',{exact:true}).waitFor()
 }
 const denied=await context.request.get('http://127.0.0.1:4182/fixture-orders',{headers:{Authorization:'Bearer artist'}})
 assert.equal(denied.status(),403)
 console.log('PASS: order browser filters, roles, session expiry and no-store response')
}finally{await browser?.close();await server.close()}
