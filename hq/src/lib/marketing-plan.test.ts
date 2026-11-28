import test from 'node:test'
import assert from 'node:assert/strict'
import {marketingPlan,advance,audiences} from './marketing-plan.ts'
test('only parents see campaign fixtures',()=>{for(const role of ['artist','unknown',null])assert.deepEqual(marketingPlan(role),[]);for(const role of ['super_admin','ops_admin'])assert.equal(marketingPlan(role).length,3);assert.equal(audiences.length,3)})
test('approval requires review and cannot be repeated',()=>{const c=marketingPlan('super_admin')[0];assert.equal(advance('artist',c,'review'),null);assert.equal(advance('super_admin',c,'approve'),null);const r=advance('ops_admin',c,'review')!;assert.equal(r.state,'review');const a=advance('super_admin',r,'approve')!;assert.equal(a.state,'approved');assert.equal(advance('super_admin',a,'approve'),null);assert.equal(advance('super_admin',a,'publish'),null);assert.equal(marketingPlan('super_admin')[0].state,'draft')})
test('unknown campaigns rejected',()=>{const c=marketingPlan('ops_admin')[0];assert.equal(advance('ops_admin',{...c,id:'unknown'},'review'),null)})
