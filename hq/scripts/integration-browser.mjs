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
 await page.getByRole('button',{name:'Add Lemons to basket'}).click()
 await page.getByLabel('Delivery option').selectOption('international')
 assert.equal(await page.getByRole('button',{name:'Confirm simulated order'}).isDisabled(),true)
 await page.getByLabel('Delivery option').selectOption('uk-mainland')
 await page.getByLabel('Fictional campaign').selectOption('newsletter')
 await page.getByRole('button',{name:'Confirm simulated order'}).click()
 assert.equal(await page.getByRole('button',{name:'Add Lemons to basket'}).isDisabled(),true)
 await page.getByRole('button',{name:'Mock decline DEMO-ORDER-1'}).click()
 await page.getByRole('button',{name:'Mock success DEMO-ORDER-1'}).click()
 await page.getByRole('button',{name:'HQ view'}).click()
 assert.equal(await page.getByTestId('report-gross').innerText(),'£20.00')
 await page.getByText('newsletter: £20.00',{exact:true}).waitFor()
 await page.getByRole('button',{name:'pack DEMO-ORDER-1',exact:true}).click()
 await page.getByRole('button',{name:'dispatch DEMO-ORDER-1',exact:true}).click()
 await page.getByRole('button',{name:'deliver DEMO-ORDER-1',exact:true}).click()
 await page.getByRole('button',{name:'Customer view'}).click()
 await page.getByText('Tracking: delivered',{exact:true}).waitFor()
 await page.getByRole('button',{name:'Reset rehearsal'}).click()
 assert.equal(await page.getByRole('button',{name:'Add Lemons to basket'}).isEnabled(),true)
 await page.getByRole('button',{name:'Add Lemons to basket'}).click()
 await page.getByRole('button',{name:'Confirm simulated order'}).click()
 await page.getByRole('button',{name:'Mock success DEMO-ORDER-1'}).click()
 await page.getByRole('button',{name:'HQ view'}).click()
 const act=async a=>page.getByRole('button',{name:a+' DEMO-ORDER-1',exact:true}).click()
 await act('pack');await act('ready');await act('collect')
 await page.getByRole('button',{name:'Customer view'}).click()
 await page.getByText('Tracking: collected',{exact:true}).waitFor()
 await act('request-return')
 await page.getByRole('button',{name:'HQ view'}).click()
 await act('receive-return');await act('refund-restock')
 assert.equal(await page.getByTestId('report-net').innerText(),'£0.00')
 assert.equal(await page.getByTestId('report-refunds').innerText(),'£15.00')
 await page.getByText('Ledger reconciled',{exact:true}).waitFor()
 await page.getByLabel('Report from').fill('2027-01-05')
 assert.equal(await page.getByTestId('report-gross').innerText(),'£0.00')
 await page.getByRole('button',{name:'Customer view'}).click()
 await page.getByText('Tracking: refunded',{exact:true}).waitFor()
 assert.equal(await page.getByRole('button',{name:'Add Lemons to basket'}).isEnabled(),true)
 await page.getByLabel('Order status').selectOption('paid')
 await auth.selectOption('refresh');await visible();assert.equal(await page.getByLabel('Order status').inputValue(),'all')
 for(const mode of ['artist','signedout','loading','recovery','mismatch','unknown']){await auth.selectOption(mode);await hidden();await auth.selectOption('parent');await visible()}
 await auth.selectOption('ops');await visible()
 await auth.selectOption('other');await visible()
 assert.deepEqual(errors,[])
 // No external requests permitted from rehearsal lenses.
 assert.deepEqual(external,[])
}finally{await browser?.close();await server.close()}
