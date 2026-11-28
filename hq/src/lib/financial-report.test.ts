import test from 'node:test'
import assert from 'node:assert/strict'
import {financialReport,type Transaction} from './financial-report.ts'
const row:Transaction={product:'A',status:'paid',pence:1000,refund:200,productCost:300,packaging:50,delivery:100,fee:25}
test('fixture reconciliation and parent access',()=>{for(const role of ['super_admin','ops_admin']){const r=financialReport(role)!;assert.equal(r.gross,24500);assert.equal(r.refunds,500);assert.equal(r.net,24000);assert.equal(r.productCost,6500);assert.equal(r.packaging,2000);assert.equal(r.delivery,2500);assert.equal(r.fees,1000);assert.equal(r.costs,12000);assert.equal(r.contribution,12000);assert.equal(r.margin,50);assert.equal(r.products.reduce((s,p)=>s+p.contribution,0),r.contribution)}})
test('refunds reduce sales but do not erase incurred costs',()=>{const r=financialReport('ops_admin',[row])!;assert.equal(r.net,800);assert.equal(r.costs,475);assert.equal(r.contribution,325);assert.equal(r.margin,40.625)})
test('unpaid sales excluded but incurred costs retained',()=>{const r=financialReport('ops_admin',[{...row,status:'cancelled',refund:0}])!;assert.equal(r.net,0);assert.equal(r.contribution,-475);assert.equal(r.margin,null)})
test('full refund and empty period',()=>{assert.equal(financialReport('super_admin',[{...row,refund:1000}])!.contribution,-475);assert.equal(financialReport('super_admin',[])!.margin,null)})
test('invalid amounts rejected',()=>{for(const bad of [{...row,refund:1001},{...row,fee:-1},{...row,pence:0.5},{...row,status:'pending' as const}])assert.throws(()=>financialReport('super_admin',[bad]))})
test('artist and unknown roles cannot receive report',()=>{for(const role of ['artist','admin',''])assert.equal(financialReport(role),null)})
