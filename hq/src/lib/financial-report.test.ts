import test from 'node:test'
import assert from 'node:assert/strict'
import {financialReport,salesTrends,type Transaction,type Period} from './financial-report.ts'
const row:Transaction={product:'A',status:'paid',pence:1000,refund:200,productCost:300,packaging:50,delivery:100,fee:25}
test('fixture reconciliation and parent access',()=>{for(const role of ['super_admin','ops_admin']){const r=financialReport(role)!;assert.equal(r.gross,24500);assert.equal(r.refunds,500);assert.equal(r.net,24000);assert.equal(r.productCost,6500);assert.equal(r.packaging,2000);assert.equal(r.delivery,2500);assert.equal(r.fees,1000);assert.equal(r.costs,12000);assert.equal(r.contribution,12000);assert.equal(r.margin,50);assert.equal(r.products.reduce((s,p)=>s+p.contribution,0),r.contribution)}})
test('refunds reduce sales but do not erase incurred costs',()=>{const r=financialReport('ops_admin',[row])!;assert.equal(r.net,800);assert.equal(r.costs,475);assert.equal(r.contribution,325);assert.equal(r.margin,40.625)})
test('unpaid sales excluded but incurred costs retained',()=>{const r=financialReport('ops_admin',[{...row,status:'cancelled',refund:0}])!;assert.equal(r.net,0);assert.equal(r.contribution,-475);assert.equal(r.margin,null)})
test('full refund and empty period',()=>{assert.equal(financialReport('super_admin',[{...row,refund:1000}])!.contribution,-475);assert.equal(financialReport('super_admin',[])!.margin,null)})
test('invalid amounts rejected',()=>{for(const bad of [{...row,refund:1001},{...row,fee:-1},{...row,pence:0.5},{...row,status:'pending' as const}])assert.throws(()=>financialReport('super_admin',[bad]))})
test('artist and unknown roles cannot receive report',()=>{for(const role of ['artist','admin',''])assert.equal(financialReport(role),null)})

test('periods reconcile to full report and weekly trends',()=>{
 const all=salesTrends('ops_admin','all')!,a=salesTrends('ops_admin','first-half')!,b=salesTrends('ops_admin','second-half')!
 for(const k of ['net','contribution','refunds'] as const){
  assert.equal(a.report[k]+b.report[k],all.report[k])
  assert.equal(b.comparison![k],b.report[k]-a.report[k])
  for(const p of [all,a,b])assert.equal(p.trend.reduce((s,t)=>s+t[k],0),p.report[k])
 }
 assert.equal(a.report.net,13000);assert.equal(b.report.net,11000)
 assert.equal(a.report.refunds,500);assert.equal(b.report.refunds,0)
 assert.equal(all.rankings[0].product,'Original artwork')
 assert.ok(all.rankings[0].contribution>=all.rankings[1].contribution)
})
test('empty and invalid periods and non-parent roles',()=>{
 const empty=salesTrends('super_admin','empty')!
 assert.equal(empty.empty,true);assert.equal(empty.report.net,0);assert.equal(empty.report.margin,null);assert.deepEqual(empty.rankings,[]);assert.deepEqual(empty.trend,[])
 assert.equal(salesTrends('ops_admin','invalid' as Period),null)
 for(const role of ['artist','admin',''])assert.equal(salesTrends(role,'all'),null)
})
