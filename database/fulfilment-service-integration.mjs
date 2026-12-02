import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createFulfilmentService} from '../server/fulfilment-service-draft.ts'
if(process.env.GITHUB_ACTIONS!=='true')throw Error('CI only')
const sql=q=>execFileSync('psql',['-X','-h','127.0.0.1','-U','postgres','-d','fulfilment_sim_test','-v','ON_ERROR_STOP=1','-At','-c',q],{encoding:'utf8',env:{PATH:process.env.PATH,PGPASSWORD:process.env.PGPASSWORD}}).trim()
const lit=s=>s==null?'NULL':"'"+String(s).replaceAll("'","''")+"'"
const store={read:async()=>JSON.parse(sql("SELECT coalesce(json_agg(o ORDER BY id),'[]') FROM (SELECT orders.*, (SELECT coalesce(json_agg(e ORDER BY version),'[]') FROM fulfilment_sim.events e WHERE e.order_id=orders.id) AS events FROM fulfilment_sim.orders) o")),advance:async(c,a)=>{try{sql("SELECT fulfilment_sim.advance("+[c.orderId,c.eventId,c.version,a.id,a.role,c.action,c.detail].map(lit).join(',')+")")}catch(e){throw Error(String(e.stderr))}}}
const handler=()=>createFulfilmentService(async t=>t==='parent'?{id:'fixture-parent',role:'ops_admin'}:t==='artist'?{id:'fixture-artist',role:'artist'}:null,store)
const req=(token,body)=>new Request('http://fixture.invalid/fulfilment',{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})})
sql("INSERT INTO fulfilment_sim.orders(id,mode) VALUES ('DEMO-SERVICE','delivery')")
const c={orderId:'DEMO-SERVICE',eventId:'damage',version:0,action:'exception',detail:'damaged'}
assert.equal((await handler()(req('artist',c))).status,403)
assert.equal((await handler()(req('parent',{...c,role:'super_admin'}))).status,400)
assert.equal((await handler()(req('parent',c))).status,200)
const r=await handler()(req('parent'))
assert.equal(r.headers.get('cache-control'),'no-store')
const order=(await r.json()).orders.find(o=>o.id===c.orderId)
assert.equal(order.stage,'exception');assert.equal(order.events[0].actor,'fixture-parent')
const conflict=await handler()(req('parent',{...c,eventId:'other'}))
assert.equal(conflict.status,409)
assert.equal((await conflict.json()).orders.find(o=>o.id===c.orderId).version,1)
assert.equal((await handler()(req('parent',{...c,eventId:'resolve',version:1,action:'resolve',detail:'repack'}))).status,200)
assert.equal((await handler()(req('parent',{...c,eventId:'dispatch',version:2,action:'dispatch',detail:'DEMO-TRACK'}))).status,422)
console.log('PASS: authenticated persistence, damage, conflict recovery and durable history')

assert.equal((await handler()(new Request('http://fixture.invalid/fulfilment'))).status,401)
assert.equal((await handler()(req('invalid'))).status,403)
assert.equal((await handler()(req('artist'))).status,403)
assert.equal((await handler()(req('parent',c))).status,409)
const before=sql("SELECT version||':'||stage FROM fulfilment_sim.orders WHERE id='DEMO-SERVICE'")
sql("ALTER TABLE fulfilment_sim.events ADD CONSTRAINT fixture_rollback CHECK(event_id <> 'rollback-test')")
try{
 const rejected=await handler()(req('parent',{...c,eventId:'rollback-test',version:2,action:'check',detail:'protected'}))
 assert.equal(rejected.status,503)
 assert.equal(sql("SELECT version||':'||stage FROM fulfilment_sim.orders WHERE id='DEMO-SERVICE'"),before)
 assert.equal(sql("SELECT cardinality(checks) FROM fulfilment_sim.orders WHERE id='DEMO-SERVICE'"),'0')
 assert.equal(sql("SELECT count(*) FROM fulfilment_sim.events WHERE order_id='DEMO-SERVICE'"),'2')
}finally{sql("ALTER TABLE fulfilment_sim.events DROP CONSTRAINT fixture_rollback")}
