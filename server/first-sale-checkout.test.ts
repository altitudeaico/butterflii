import test from 'node:test'
import assert from 'node:assert/strict'
import {startPersistentTestCheckout,type CheckoutStore} from './first-sale-checkout.ts'
import {firstSaleStore} from './first-sale-store.ts'
const id='00000000-0000-0000-0000-000000000001'
const config={secret:'sk_test_fixture',origin:'https://butterfliiartstudio.com'}
const items=[{slug:'lemons',quantity:1}]
function fixture(){
 const calls:string[]=[]
 let started=false
 const store:CheckoutStore={async start(orderId){calls.push('reserve');if(started)throw Error('Duplicate');started=true;return {orderId,key:'butterflii-test-'+orderId,total_pence:1000,delivery_pence:0,lines:[{name:'Lemons',quantity:1,unit_price_pence:1000}]}},async attach(_id,_event,evidence){calls.push('attach');assert.equal((evidence as {state:string}).state,'open');return 'attach'}}
 const provider=async(_config:typeof config,_id:string,quote:{total_pence:number})=>{calls.push('stripe');assert.equal(quote.total_pence,1000);return {id:'cs_test_fixture',url:'https://checkout.stripe.com/c/pay/test',currency:'gbp',amount_total:1000}}
 return {store,provider,calls}
}
test('reservation before Stripe, attachment before redirect, duplicate fails closed',async()=>{const f=fixture();assert.equal((await startPersistentTestCheckout(f.store,config,id,items,0,f.provider)).orderId,id);await assert.rejects(startPersistentTestCheckout(f.store,config,id,items,0,f.provider),/Duplicate/);assert.deepEqual(f.calls,['reserve','stripe','attach','reserve'])})
test('provider timeout holds reservation and blocks duplicate',async()=>{const f=fixture();await assert.rejects(startPersistentTestCheckout(f.store,config,id,items,0,async()=>{throw Error('timeout')}),/timeout/);await assert.rejects(startPersistentTestCheckout(f.store,config,id,items,0,f.provider),/Duplicate/);assert.deepEqual(f.calls,['reserve','reserve'])})
test('reject live keys, unapproved artwork and duplicate lines before database',async()=>{const f=fixture();await assert.rejects(startPersistentTestCheckout(f.store,{...config,secret:'sk_live_fixture'},id,items,0,f.provider));await assert.rejects(startPersistentTestCheckout(f.store,config,id,[{slug:'mug',quantity:1}],0,f.provider));await assert.rejects(startPersistentTestCheckout(f.store,config,id,[...items,...items],0,f.provider));assert.deepEqual(f.calls,[])})
test('attachment failure never returns checkout URL',async()=>{const f=fixture();f.store.attach=async()=>{throw Error('database unavailable')};await assert.rejects(startPersistentTestCheckout(f.store,config,id,items,0,f.provider),/database unavailable/)})
test('SQL adapter binds parameters instead of interpolating',async()=>{const store=firstSaleStore(async(sql,params)=>{assert.match(sql,/\$1::uuid,\$2::jsonb,\$3::integer/);assert.deepEqual(params,[id,JSON.stringify(items),0]);return {orderId:id}});await store.start(id,items,0)})
