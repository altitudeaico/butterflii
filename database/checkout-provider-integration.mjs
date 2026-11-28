import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {checkoutKey,reconcileCheckout} from '../server/checkout-recovery-draft.ts'
assert.equal(process.env.GITHUB_ACTIONS,'true')
const env={...process.env}
for(const k of ['PGHOST','PGPORT','PGDATABASE','PGUSER','PGSERVICE','PGSERVICEFILE','PGOPTIONS'])delete env[k]
function sql(query){return execFileSync('psql',['-X','-h','127.0.0.1','-U','postgres','-d','order_lifecycle_test','-v','ON_ERROR_STOP=1','-Atq','-c',query],{env,encoding:'utf8'}).trim()}
const literal=v=>"'"+String(v).replaceAll("'","''")+"'"
const id='00000000-0000-0000-0000-000000000047'
const order={id,total:1400,session:null,status:'pending'}
sql("SELECT butterflii.reserve_checkout("+literal(id)+",'[{\"slug\":\"mug\",\"quantity\":1}]',0)")
assert.equal(sql('SELECT butterflii.begin_checkout_attempt('+literal(id)+')'),checkoutKey(id))
const keys=[]
async function apply(event,provider){
 let evidence
 const action=await reconcileCheckout(order,async key=>{keys.push(key);try{evidence=await provider(key);return evidence}catch{evidence={kind:'unknown'};return evidence}})
 const actual=sql('SELECT butterflii.reconcile_checkout_draft('+[id,event,JSON.stringify(evidence)].map(literal).join(',')+'::jsonb)')
 return {action,actual}
}
assert.deepEqual(await apply('timeout',async()=>{throw Error('mock timeout')}),{action:'hold',actual:'hold'})
const paid={kind:'session',orderId:id,key:checkoutKey(id),session:'cs_test_adapter',amount:1400,currency:'gbp',livemode:false,state:'paid'}
assert.deepEqual(await apply('paid',async()=>paid),{action:'confirm',actual:'confirm'})
assert.deepEqual(await apply('paid',async()=>paid),{action:'confirm',actual:'duplicate'})
assert.deepEqual(keys,[checkoutKey(id),checkoutKey(id),checkoutKey(id)])
assert.equal(sql("SELECT status FROM butterflii.orders WHERE id="+literal(id)),'paid')
assert.equal(sql("SELECT stock||':'||reserved FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000002'"),'1:1')
console.log('PASS: mocked provider timeout, stable key, atomic confirmation and duplicate event')
