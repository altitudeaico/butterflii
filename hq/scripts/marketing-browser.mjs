import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
const origin='http://127.0.0.1:4179'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4179','--strictPort'],{env:{...process.env,VITE_SUPABASE_URL:'https://mock.invalid',VITE_SUPABASE_ANON_KEY:'fictional-test-key'},stdio:'inherit'})
let browser
try{
 for(let i=0;i<100;i++){try{if((await fetch(origin+'/marketing-test.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch()
 const context=await browser.newContext({serviceWorkers:'block'})
 const blocked=[];await context.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();blocked.push(r.request().url());return r.abort()})
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin+'/marketing-test.html')
 const board=page.getByRole('region',{name:'Marketing planning',exact:true}),auth=page.getByLabel('Mock auth')
 await board.waitFor()
 await board.getByRole('button',{name:'Review DEMO-MKT-01',exact:true}).click()
 await board.getByRole('button',{name:'Approve rehearsal DEMO-MKT-01',exact:true}).click()
 const social=page.getByRole('region',{name:'Social content calendar'})
 await social.getByRole('button',{name:'Submit for review SOC-01'}).click()
 assert.equal(await social.getByRole('button',{name:'Approve rehearsal SOC-01'}).isDisabled(),true)
 await social.getByRole('button',{name:'Simulate privacy review SOC-01'}).click()
 await social.getByRole('button',{name:'Request revision SOC-01'}).click()
 await social.getByRole('button',{name:'Return to draft SOC-01'}).click()
 await social.getByRole('button',{name:'Submit for review SOC-01'}).click()
 await social.getByRole('button',{name:'Simulate privacy review SOC-01'}).click()
 await social.getByRole('button',{name:'Simulate artwork review SOC-01'}).click()
 await social.getByRole('button',{name:'Approve rehearsal SOC-01'}).click()
 const news=page.getByRole('region',{name:'Newsletter rehearsal'})
 assert.equal(await news.getByRole('button',{name:'Simulate opt-in'}).isDisabled(),true)
 await news.getByRole('checkbox').check();await news.getByRole('button',{name:'Simulate opt-in'}).click();await news.getByRole('button',{name:'Simulate confirmation'}).click();await news.getByRole('button',{name:'Simulate unsubscribe'}).click()
 await news.getByRole('checkbox').check();await news.getByRole('button',{name:'Simulate opt-in'}).click()
 await news.getByText('Eligible fictional subscribers: 0').waitFor()
 const collection=page.getByRole('region',{name:'Collection campaign rehearsal'})
 for(const b of await collection.getByRole('button',{name:'Select',exact:true}).all())assert.equal(await b.isDisabled(),true)
 await collection.getByRole('button',{name:'cancel rehearsal'}).first().click()
 const metrics=page.getByRole('region',{name:'Simulated marketing performance'})
 await metrics.getByText(/Visits 1000/).waitFor();await metrics.getByLabel('From').fill('2027-02-01');await metrics.getByRole('alert').waitFor();await metrics.getByLabel('To').fill('2027-02-28');await metrics.getByText(/Visits 0/).waitFor()
 for(const mode of ['artist','signedout','loading','recovery','mismatch']){await auth.selectOption(mode);await board.waitFor({state:'detached'});await auth.selectOption('parent');await board.waitFor();assert.equal(await board.getByRole('button',{name:'Approve rehearsal DEMO-MKT-01',exact:true}).isDisabled(),true)}
 for(const mode of ['ops','refresh','other']){await auth.selectOption(mode);await board.waitFor();assert.equal(await board.getByRole('button',{name:'Approve rehearsal DEMO-MKT-01',exact:true}).isDisabled(),true)}
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[])
}finally{await browser?.close();server.kill()}
