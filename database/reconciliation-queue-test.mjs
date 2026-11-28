import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
assert.equal(process.env.GITHUB_ACTIONS,'true')
const env={...process.env}
for(const k of ['PGHOST','PGPORT','PGDATABASE','PGUSER','PGSERVICE','PGSERVICEFILE','PGOPTIONS'])delete env[k]
const args=['-X','-h','127.0.0.1','-U','postgres','-d','order_lifecycle_test','-v','ON_ERROR_STOP=1','-Atq']
const sql=q=>execFileSync('psql',[...args,'-c',q],{env,encoding:'utf8'}).trim()
const id='00000000-0000-0000-0000-000000000046'
// Isolate queue fixture from prior lifecycle scenarios.
sql("UPDATE butterflii.reconciliation_queue SET state='done' WHERE order_id<>'"+id+"'")
const claim='SELECT order_id||\':\'||generation FROM butterflii.claim_reconciliation()'
const child=spawn(process.execPath,['-e',`const {execFileSync}=require('node:child_process');console.log(execFileSync('psql',${JSON.stringify([...args,'-c',claim])},{encoding:'utf8'}).trim());setInterval(()=>{},1000)`],{env,stdio:['ignore','pipe','inherit']})
const exited=once(child,'exit')
try{
 const [chunk]=await once(child.stdout,'data')
 assert.equal(chunk.toString().trim(),id+':1')
}finally{child.kill('SIGKILL');await exited}
assert.equal(sql(claim),'')
sql("UPDATE butterflii.reconciliation_queue SET lease_until=clock_timestamp()-interval '1 second' WHERE order_id='"+id+"'")
assert.equal(sql(claim),id+':2')
const finish=(generation,event,evidence)=>"SELECT butterflii.finish_reconciliation('"+id+"',"+generation+",'"+event+"','"+JSON.stringify(evidence)+"')"
assert.throws(()=>sql(finish(1,'stale',{kind:'unknown'})),/Stale lease/)
assert.equal(sql(finish(2,'retry',{kind:'unknown'})),'hold')
assert.equal(sql(claim),'')
sql("UPDATE butterflii.reconciliation_queue SET available_at=clock_timestamp()-interval '1 second' WHERE order_id='"+id+"'")
assert.equal(sql(claim),id+':3')
const paid={kind:'session',orderId:id,key:'butterflii-test-'+id,session:'cs_test_queue',amount:1400,currency:'gbp',livemode:false,state:'paid'}
sql("ALTER TABLE butterflii.checkout_reconciliation ADD CONSTRAINT fixture_failure CHECK(event_id<>'db-failure')")
assert.throws(()=>sql(finish(3,'db-failure',paid)),/fixture_failure/)
assert.equal(sql("SELECT status FROM butterflii.orders WHERE id='"+id+"'"),'pending')
assert.equal(sql("SELECT state FROM butterflii.reconciliation_queue WHERE order_id='"+id+"'"),'leased')
sql('ALTER TABLE butterflii.checkout_reconciliation DROP CONSTRAINT fixture_failure')
assert.equal(sql(finish(3,'db-failure',paid)),'confirm')
assert.equal(sql("SELECT status||':'||reconciliation_state FROM butterflii.order_reconciliation_summary WHERE id='"+id+"'"),'paid:done')
assert.equal(sql("SELECT stock||':'||reserved FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000002'"),'0:0')
console.log('PASS: application termination, lease fencing, backoff, atomic rollback and recovery')

const exhausted='00000000-0000-0000-0000-000000000048'
sql("UPDATE butterflii.inventory SET stock=1 WHERE product_id='00000000-0000-0000-0000-000000000002'")
sql("SELECT butterflii.reserve_checkout('"+exhausted+"','[{\"slug\":\"mug\",\"quantity\":1}]',0)")
sql("SELECT butterflii.begin_checkout_attempt('"+exhausted+"')")
const worker=()=>new Promise((resolve,reject)=>{
 const p=spawn('psql',[...args,'-c',claim],{env});let out='',err=''
 p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d)
 p.on('error',reject);p.on('close',code=>code===0?resolve(out.trim()):reject(Error(err)))
})
// Hold a claim uncommitted and prove the other worker skips its locked row.
const gate=spawn('psql',args,{env,stdio:['pipe','pipe','inherit']})
const gateExit=once(gate,'exit')
let first
try{
 gate.stdin.write('BEGIN; '+claim+';\n')
 const [chunk]=await once(gate.stdout,'data')
 first=chunk.toString().trim()
 assert.equal(first,exhausted+':1')
 assert.equal(await worker(),'')
 gate.stdin.end('COMMIT;\n')
 const [code]=await gateExit
 assert.equal(code,0)
}finally{if(gate.exitCode===null)gate.kill('SIGKILL')}
const results=[first,await worker()]
assert.deepEqual(results.sort(),['',exhausted+':1'])
for(let generation=1;generation<=5;generation++){
 if(generation>1){
  sql("UPDATE butterflii.reconciliation_queue SET available_at=clock_timestamp()-interval '1 second' WHERE order_id='"+exhausted+"'")
  assert.equal(sql(claim),exhausted+':'+generation)
 }
 assert.equal(sql("SELECT butterflii.finish_reconciliation('"+exhausted+"',"+generation+",'unknown-"+generation+"','{\"kind\":\"unknown\"}')"),'hold')
}
assert.equal(sql(claim),'')
assert.equal(sql("SELECT state||':'||attempts FROM butterflii.reconciliation_queue WHERE order_id='"+exhausted+"'"),'review:5')
assert.throws(()=>sql("SELECT butterflii.finish_reconciliation('"+exhausted+"',5,'late','{\"kind\":\"unknown\"}')"),/Stale lease/)
assert.equal(sql("SELECT stock||':'||reserved FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000002'"),'1:1')
console.log('PASS: competing workers, retry exhaustion and stale worker rejection')
