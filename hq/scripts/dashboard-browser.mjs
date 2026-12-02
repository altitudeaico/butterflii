import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const origin='http://127.0.0.1:4186'
const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{host:'127.0.0.1',port:4186,strictPort:true,hmr:false},plugins:[{name:'offline-auth',enforce:'pre',resolveId(id){if(id==='../lib/supabase')return '\0offline-supabase'},load(id){if(id==='\0offline-supabase')return 'export const supabase = {}'}}]})
let browser
try{
 await server.listen()
 browser=await chromium.launch({headless:true})
 const context=await browser.newContext({serviceWorkers:'block'})
 const external=[]
 await context.route('**/*',r=>{if(r.request().url().startsWith(origin+'/'))return r.continue();external.push(r.request().url());return r.abort()})
 const page=await context.newPage()
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin+'/dashboard-fixture.html')
 const dashboard=page.getByRole('region',{name:'Business command centre'})
 const finance=page.getByRole('region',{name:'Simulated financial reporting'})
 const tasks=page.getByRole('region',{name:'Operational action centre'})
 const studio=page.getByRole('region',{name:'Creative studio'})
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 const hidden=async l=>{await l.waitFor({state:'hidden'});assert.equal(await l.count(),0)}
 await finance.waitFor();await tasks.waitFor();await studio.waitFor()
 await page.getByLabel('Reporting period').selectOption('empty')
 await page.getByText('No simulated transactions in this period.').waitFor()
 await page.getByLabel('Reporting period').selectOption('second-half')
 await page.getByText(/Change from first half/).waitFor()
 await click('Complete EX-1')
 await page.getByLabel('Task filter').selectOption('completed')
 await tasks.getByText(/Resolve damaged artwork/).waitFor()
 await click('Refresh session')
 assert.equal(await page.getByLabel('Reporting period').inputValue(),'all')
 assert.equal(await page.getByLabel('Task filter').inputValue(),'open')
 await click('Complete EX-1')
 await click('Mum');await finance.waitFor()
 assert.equal(await page.getByLabel('Reporting period').inputValue(),'all')
 await page.getByLabel('Task filter').selectOption('completed')
 await tasks.getByText('No tasks in this view.').waitFor()
 await click('Artist');await studio.waitFor();await hidden(finance);await hidden(tasks)
 assert.equal(await page.getByText('Simulated revenue',{exact:true}).count(),0)
 await page.getByLabel('Choose an idea').selectOption('Explore a new colour palette')
 await studio.getByText('My idea: Explore a new colour palette').waitFor()
 await click('Refresh session');assert.equal(await page.getByLabel('Choose an idea').inputValue(),'')
 for(const toggle of ['Toggle recovery','Toggle loading','Toggle mismatch']){
  await click(toggle);await hidden(dashboard);await click(toggle);await studio.waitFor();await hidden(finance)
 }
 await click('Dad');await finance.waitFor()
 await click('Toggle recovery');await hidden(dashboard);await click('Toggle recovery');await finance.waitFor()
 await click('Sign out');await hidden(dashboard)
 await click('Unknown');await hidden(dashboard)
 await click('Artist');await studio.waitFor();await hidden(finance);await hidden(tasks)
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 console.log('PASS: dashboard role and session isolation, filters, tasks and creative goals')
}finally{await browser?.close();await server.close()}
