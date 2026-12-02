import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {createFulfilmentService} from '../../server/fulfilment-service-draft.ts'
if(process.env.GITHUB_ACTIONS!=='true')throw Error('CI only')
const sql=q=>execFileSync('psql',['-X','-h','127.0.0.1','-U','postgres','-d','fulfilment_sim_test','-v','ON_ERROR_STOP=1','-At','-c',q],{encoding:'utf8',env:{PATH:process.env.PATH,PGPASSWORD:process.env.PGPASSWORD}}).trim()
const lit=s=>s==null?'NULL':"'"+String(s).replaceAll("'","''")+"'"
sql("INSERT INTO fulfilment_sim.orders(id,mode) VALUES ('DEMO-BROWSER','delivery')")
const handler=createFulfilmentService(async t=>t==='fixture-one'?{id:'mum',role:'ops_admin'}:t==='fixture-dad'?{id:'dad',role:'super_admin'}:null,{read:async()=>JSON.parse(sql("SELECT json_agg(o) FROM (SELECT orders.*, (SELECT coalesce(json_agg(e ORDER BY version),'[]') FROM fulfilment_sim.events e WHERE e.order_id=orders.id) AS events FROM fulfilment_sim.orders WHERE id='DEMO-BROWSER') o")),advance:async(c,a)=>{try{sql("SELECT fulfilment_sim.advance("+[c.orderId,c.eventId,c.version,a.id,a.role,c.action,c.detail].map(lit).join(',')+")")}catch(e){throw Error(String(e.stderr))}}})
const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{host:'127.0.0.1',port:4185,strictPort:true},plugins:[{name:'fixture',enforce:'pre',resolveId(id){if(id==='../lib/supabase')return '\0offline-supabase'},load(id){if(id==='\0offline-supabase')return 'export const supabase = {}'},configureServer(s){s.middlewares.use('/fixture-fulfilment',async(req,res)=>{try{let body='';for await(const chunk of req)body+=chunk;const r=await handler(new Request('http://127.0.0.1:4185/fixture-fulfilment',{method:req.method,headers:req.headers,body:req.method==='POST'?body:undefined}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())}catch{res.writeHead(500);res.end()}})}}]})
let browser
try{
 await server.listen();browser=await chromium.launch({headless:true})
 const open=async(parent)=>{const c=await browser.newContext({serviceWorkers:'block'});await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:4185/')?r.continue():r.abort());const p=await c.newPage();await p.goto('http://127.0.0.1:4185/fulfilment-fixture.html?persistent=1&parent='+parent);await p.getByText('Version: 0',{exact:true}).waitFor();return p}
 const mum=await open('mum'),dad=await open('dad')
 await mum.getByLabel('condition_checked').click()
 await mum.getByText('Version: 1',{exact:true}).waitFor()
 assert.ok(await mum.getByLabel('condition_checked').isChecked())
 await dad.getByLabel('protected').click()
 await dad.getByRole('alert').filter({hasText:'Order changed by another parent'}).waitFor()
 assert.ok(await dad.getByLabel('condition_checked').isChecked())
 await dad.getByRole('button',{name:'Report damage'}).click()
 await dad.getByText('Status: exception').waitFor()
 await dad.reload()
 await dad.getByText('Exception: damaged').waitFor()
 await dad.getByRole('button',{name:'Resolve and repack'}).click()
 await dad.getByText('Status: preparing').waitFor()
 assert.equal(sql("SELECT count(*) FROM fulfilment_sim.events WHERE order_id='DEMO-BROWSER'"),'3')
 await dad.getByText('1: check · mum · condition_checked').waitFor()
 await dad.getByText('2: exception · dad · damaged').waitFor()
 await dad.getByRole('button',{name:'Artist session'}).click()
 await dad.getByRole('region',{name:'Persistent simulated fulfilment'}).waitFor({state:'hidden'})
 await dad.getByRole('button',{name:'Parent session'}).click()
 await dad.getByText('Version: 3',{exact:true}).waitFor()
 let release,started
 const gate=new Promise(r=>release=r),seen=new Promise(r=>started=r)
 await dad.route('**/fixture-fulfilment',async route=>{
  if(route.request().method()!=='POST')return route.continue()
  const response=await route.fetch()
  started()
  await gate
  await route.fulfill({response}).catch(()=>{})
 },{times:1})
 try{
  await dad.getByLabel('protected').click()
  await seen
  await dad.getByRole('button',{name:'Sign out fixture'}).click()
  await dad.getByRole('region',{name:'Persistent simulated fulfilment'}).waitFor({state:'hidden'})
 }finally{release()}
 await dad.unrouteAll({behavior:'wait'})
 assert.equal(await dad.getByText('DEMO-BROWSER',{exact:true}).count(),0)
 await dad.getByRole('button',{name:'Parent session'}).click()
 await dad.getByText('Version: 4',{exact:true}).waitFor()
 await dad.getByRole('button',{name:'Refresh fixture'}).click()
 await dad.getByRole('alert').filter({hasText:'Simulation unavailable'}).waitFor()
 assert.equal(await dad.getByText('DEMO-BROWSER',{exact:true}).count(),0)
 console.log('PASS: two parent conflict, reload, exception resolution and durable audit')
}finally{await browser?.close();await server.close()}
