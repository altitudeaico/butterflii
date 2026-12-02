import test from 'node:test'
import assert from 'node:assert/strict'
import {createFulfilment,advance,checklist,type Fulfilment} from './fulfilment-draft.ts'
const parent={id:'parent',role:'ops_admin'} as const
const artist={id:'artist',role:'artist'} as const
const make=(mode:'delivery'|'collection'='delivery')=>createFulfilment({id:'DEMO-001',status:'paid',simulated:true},mode)
const cmd=(f:Fulfilment,action:Parameters<typeof advance>[2]['action'],extra:Partial<Parameters<typeof advance>[2]>={})=>({id:'event-'+f.version,version:f.version,action,...extra})
function packed(f:Fulfilment){for(const check of checklist)f=advance(f,parent,cmd(f,'check',{check}));return advance(f,parent,cmd(f,'pack'))}
test('delivery requires complete packing, parent approval and simulated tracking',()=>{
 let f=make()
 assert.throws(()=>advance(f,parent,cmd(f,'pack')),/Packing incomplete/)
 assert.throws(()=>advance(f,parent,cmd(f,'dispatch',{tracking:'DEMO-TRACK'})),/Invalid dispatch/)
 f=packed(f)
 assert.throws(()=>advance(f,artist,cmd(f,'approve')),/Forbidden/)
 f=advance(f,parent,cmd(f,'approve'))
 assert.throws(()=>advance(f,parent,cmd(f,'dispatch',{tracking:'REAL-123'})),/Invalid dispatch/)
 f=advance(f,parent,cmd(f,'dispatch',{tracking:'DEMO-TRACK'}))
 assert.equal(f.stage,'dispatched');assert.equal(f.approvedBy,'parent')
 f=advance(f,parent,cmd(f,'complete'))
 assert.equal(f.stage,'completed');assert.equal(f.notifications.length,2)
 assert.ok(f.notifications.every(n=>n.simulated))
})
test('collection cannot dispatch and requires approval',()=>{
 let f=packed(make('collection'))
 assert.throws(()=>advance(f,parent,cmd(f,'ready_collection')),/Invalid collection/)
 f=advance(f,parent,cmd(f,'approve'))
 assert.throws(()=>advance(f,parent,cmd(f,'dispatch',{tracking:'DEMO-TRACK'})),/Invalid dispatch/)
 f=advance(f,parent,cmd(f,'ready_collection'))
 assert.equal(f.tracking,null)
 f=advance(f,parent,cmd(f,'complete'))
 assert.equal(f.stage,'completed')
})
test('reject unpaid, live, duplicate and stale commands without mutating input',()=>{
 assert.throws(()=>createFulfilment({id:'DEMO-001',status:'pending',simulated:true},'delivery'))
 assert.throws(()=>createFulfilment({id:'DEMO-001',status:'paid',simulated:false},'delivery'))
 const f=make(), c=cmd(f,'check',{check:checklist[0]})
 const next=advance(f,parent,c)
 assert.equal(f.version,0);assert.equal(f.checks.length,0)
 assert.throws(()=>advance(next,parent,c),/Duplicate/)
 assert.throws(()=>advance(next,parent,{...c,id:'other'}),/Stale/)
})
