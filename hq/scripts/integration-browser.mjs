import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const origin='http://127.0.0.1:4188'
process.env.VITE_SUPABASE_URL='https://mock.invalid'
process.env.VITE_SUPABASE_ANON_KEY='fictional-test-key'
const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{host:'127.0.0.1',port:4188,strictPort:true,hmr:false}})
let browser
try{
 await server.listen();browser=await chromium.launch()
 const context=await browser.newContext({serviceWorkers:'block'})
 const external=[]
 await context.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();external.push(new URL(r.request().url()).hostname);return r.abort()})
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin+'/integration-fixture.html')
 const auth=page.getByLabel('Mock auth')
 const parentRegions=['Connected business rehearsal','Marketing planning','Simulated orders','Simulated fulfilment','Simulated financial reporting']
 const visible=async()=>{for(const name of parentRegions)await page.getByRole('region',{name,exact:true}).waitFor()}
 const hidden=async()=>{for(const name of parentRegions)await page.getByRole('region',{name,exact:true}).waitFor({state:'detached'})}
 await visible()
 await page.getByRole('button',{name:'Reserve Lemons'}).click()
 await page.getByRole('button',{name:'pay DEMO-ORDER-1',exact:true}).click()
 await page.getByRole('button',{name:'pack DEMO-ORDER-1',exact:true}).click()
 await page.getByRole('button',{name:'dispatch DEMO-ORDER-1',exact:true}).click()
 await page.getByRole('button',{name:'deliver DEMO-ORDER-1',exact:true}).click()
 await page.getByRole('button',{name:'Reset rehearsal'}).click()
 assert.equal(await page.getByRole('button',{name:'Reserve Lemons'}).isEnabled(),true)
 await page.getByLabel('Order status').selectOption('paid')
 await auth.selectOption('refresh');await visible();assert.equal(await page.getByLabel('Order status').inputValue(),'all')
 for(const mode of ['artist','signedout','loading','recovery','mismatch','unknown']){await auth.selectOption(mode);await hidden();await auth.selectOption('parent');await visible()}
 await auth.selectOption('ops');await visible()
 await auth.selectOption('other');await visible()
 assert.deepEqual(errors,[])
 // No external requests permitted from rehearsal lenses.
 assert.deepEqual(external,[])
}finally{await browser?.close();await server.close()}
