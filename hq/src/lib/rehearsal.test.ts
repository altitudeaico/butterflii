import test from 'node:test'
import assert from 'node:assert/strict'
import {reset,stock,command,externalIntegration,report} from './rehearsal.ts'
test('one original, approved artwork only, shared order identity and sequential events',()=>{
 let s=reset();const apply=(action:string,id:string,n:number)=>s=command(s,'super_admin','DEMO-EVENT-'+n,action,id)
 apply('reserve','sunset',1);assert.equal(s.orders.length,0)
 apply('reserve','lemons',1);assert.equal(stock(s,'lemons'),0)
 const id=s.orders[0].id;assert.equal(s.orders[0].customer,s.customers[0].id)
 apply('reserve','lemons',2);assert.equal(s.orders.length,1)
 apply('dispatch',id,2);assert.equal(s.orders[0].stage,'reserved')
 apply('pay',id,2);apply('pack',id,2);assert.equal(s.orders[0].stage,'paid')
 apply('pack',id,3);apply('dispatch',id,4);apply('deliver',id,5)
 assert.equal(s.orders[0].stage,'delivered');assert.equal(s.orders[0].id,id)
 assert.equal(s.events.length,5);assert.equal(reset().orders.length,0)
})
test('cancellation restores stock, artist denied, external integration fails closed',()=>{
 const s=reset();assert.equal(command(s,'artist','DEMO-EVENT-1','reserve','lemons'),s)
 const r=command(s,'ops_admin','DEMO-EVENT-1','reserve','lemons')
 const c=command(r,'ops_admin','DEMO-EVENT-2','cancel',r.orders[0].id)
 assert.equal(stock(c,'lemons'),1);assert.throws(externalIntegration,/disabled/)
 assert.equal(s.orders.length,0)
})

test('checkout quote gate, delivery price and mock decline retry',()=>{let s=reset();const role='ops_admin';assert.equal(command(s,role,'DEMO-EVENT-1','checkout','lemons','international'),s);s=command(s,role,'DEMO-EVENT-1','checkout','lemons','uk-mainland');assert.equal(s.orders[0].delivery,500);const id=s.orders[0].id;assert.equal(command(s,role,'DEMO-EVENT-2','checkout','lemons','collection'),s);s=command(s,role,'DEMO-EVENT-2','decline',id);assert.equal(s.orders[0].stage,'reserved');assert.equal(s.orders[0].payment,'declined');assert.equal(command(s,role,'DEMO-EVENT-3','dispatch',id),s);s=command(s,role,'DEMO-EVENT-3','pay',id);assert.equal(s.orders[0].payment,'confirmed');assert.equal(s.orders[0].id,id)})

test('collection return requires receipt before refund and restock',()=>{
 let s=reset();const run=(a:string,id='DEMO-ORDER-1')=>s=command(s,'ops_admin','DEMO-EVENT-'+(s.events.length+1),a,id,'collection')
 run('checkout','lemons');run('pay');run('pack');run('dispatch');assert.equal(s.orders[0].stage,'packed')
 run('ready');run('collect');run('request-return');run('refund-restock');assert.equal(stock(s,'lemons'),0)
 run('receive-return');run('refund-restock');assert.equal(stock(s,'lemons'),1);assert.equal(s.orders[0].payment,'refunded')
 const before=s;run('refund-restock');assert.equal(s,before)
})
test('missing artwork refund does not restore inventory; duplicate event rejected',()=>{
 let s=reset();const run=(a:string,id='DEMO-ORDER-1')=>s=command(s,'super_admin','DEMO-EVENT-'+(s.events.length+1),a,id,'uk-mainland')
 run('checkout','lemons');run('pay');run('pack');run('dispatch');run('missing')
 assert.equal(s.orders[0].care,'open');assert.equal(command(s,'super_admin','DEMO-EVENT-5','refund-no-stock','DEMO-ORDER-1'),s)
 run('retry-delivery');assert.equal(s.orders[0].stage,'exception');run('refund-no-stock');assert.equal(stock(s,'lemons'),0)
 run('resolve-care');assert.equal(s.orders[0].care,'resolved');assert.throws(externalIntegration)
})

test('ledger preserves sale and refund, attribution and date windows',()=>{
 let s=reset();s=command(s,'ops_admin','DEMO-EVENT-1','checkout','lemons','uk-mainland','newsletter');s=command(s,'ops_admin','DEMO-EVENT-2','pay','DEMO-ORDER-1');const paid=s;assert.equal(report(s).gross,2000);assert.equal(report(s).margin,1200);assert.ok(Object.isFrozen(s.ledger[0]));assert.ok(Object.isFrozen(s.ledger));s=command(s,'ops_admin','DEMO-EVENT-3','refund-cancel','DEMO-ORDER-1',undefined,'unattributed','2027-01-05');assert.equal(paid.ledger.length,1);assert.equal(report(s).net,0);assert.equal(report(s).margin,-800);assert.equal(report(s,'2027-01-04','2027-01-04').net,2000);assert.equal(report(s,'2027-01-05','2027-01-05').channels.find(c=>c.campaign==='newsletter')?.net,-2000);assert.equal(report(s).available,1);assert.ok(report(s).reconciled);assert.equal(command(s,'ops_admin','DEMO-EVENT-4','refund-cancel','DEMO-ORDER-1'),s);assert.equal(report(reset()).gross,0)
})

test('reconciliation detects altered costs and attribution',()=>{let s=reset();s=command(s,'ops_admin','DEMO-EVENT-1','reserve','lemons');s=command(s,'ops_admin','DEMO-EVENT-2','pay','DEMO-ORDER-1');assert.ok(report(s).reconciled);assert.equal(report({...s,ledger:[{...s.ledger[0],cost:-1}]}).reconciled,false);assert.equal(report({...s,ledger:[{...s.ledger[0],campaign:'social'}]}).reconciled,false)})
