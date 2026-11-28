import test from 'node:test'
import assert from 'node:assert/strict'
import {checkoutKey,reconcileCheckout,recoveryAction,type Order,type Evidence} from './checkout-recovery-draft.ts'
const order:Order={id:'00000000-0000-0000-0000-000000000041',total:1500,session:null,status:'pending'}
const key=checkoutKey(order.id)
const session={kind:'session',orderId:order.id,key,session:'cs_test_recovery',amount:1500,currency:'gbp',livemode:false,state:'paid'} as const
test('timeout and unknown outcomes hold stock; retries use stable key',async()=>{
 const keys:string[]=[]
 assert.equal(await reconcileCheckout(order,async k=>{keys.push(k);throw Error('timeout')}),'hold')
 assert.equal(await reconcileCheckout(order,async k=>{keys.push(k);return {kind:'unknown'}}),'hold')
 assert.equal(await reconcileCheckout(order,async k=>{keys.push(k);return session}),'confirm')
 assert.deepEqual(keys,[key,key,key])
})
test('orphaned reservation requires definitive provider evidence',()=>{
 assert.equal(recoveryAction(order,{kind:'never-created',orderId:order.id,key}),'release-uncreated')
 assert.equal(recoveryAction({...order,session:session.session},{kind:'never-created',orderId:order.id,key}),'review')
 assert.equal(recoveryAction(order,{...session,state:'open'}),'attach')
 assert.equal(recoveryAction(order,{...session,state:'expired-unpaid'}),'expire')
})
test('duplicate and contradictory terminal evidence',()=>{
 assert.equal(recoveryAction({...order,status:'paid',session:session.session},session),'noop')
 assert.equal(recoveryAction({...order,status:'cancelled',session:session.session},session),'review')
 assert.equal(recoveryAction({...order,status:'expired',session:session.session},session),'review')
})
test('reject mismatched evidence',()=>{
 for(const bad of [{amount:1},{currency:'usd'},{livemode:true},{key:'wrong'},{orderId:'wrong'},{session:'cs_live_bad'}])
 assert.equal(recoveryAction(order,{...session,...bad} as Evidence),'review')
})
