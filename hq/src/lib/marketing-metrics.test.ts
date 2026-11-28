import test from 'node:test'
import assert from 'node:assert/strict'
import {report,fixtures,planLink,ratio} from './marketing-metrics.ts'
const r='super_admin',start='2027-01-01',end='2027-01-31'
test('aggregate metrics and attribution',()=>{const x=report(r,fixtures,start,end)!;assert.equal(x.total.visits,1000);assert.equal(x.total.enquiries,21);assert.equal(x.total.conversion,.021);assert.equal(x.total.clickRate,.15);assert.equal(x.total.cost,2500);assert.equal(x.channels.find(c=>c.channel==='unattributed')!.visits,100);assert.equal(x.campaigns.find(c=>c.campaign==='summer')!.enquiries,10)})
test('zero denominators, dates and roles',()=>{assert.equal(ratio(0,0),null);assert.equal(report(r,fixtures,'2027-02-01','2027-02-28')!.total.conversion,null);assert.equal(report(r,fixtures,'2027-02-30',end),null);assert.equal(report(r,fixtures,end,start),null);assert.equal(report('artist',fixtures,start,end),null)})
test('duplicate IDs excluded entirely and invalid rows rejected',()=>{const x=report(r,[...fixtures,fixtures[0],{...fixtures[1],id:'DEMO-BAD',count:-1}],start,end)!;assert.equal(x.duplicates,1);assert.equal(x.invalid,1);assert.equal(x.total.visits,600)})
test('UTM allowlist and no arbitrary identifiers',()=>{assert.match(planLink(r,'newsletter','summer')!,/utm_medium=email/);assert.equal(planLink(r,'personal@example.com','summer'),null);assert.equal(planLink('artist','newsletter','summer'),null)})

test('cross-period duplicates and impossible ratios',()=>{const x=report(r,[...fixtures,{...fixtures[0],date:'2027-02-01'}],start,end)!;assert.equal(x.total.visits,600);const y=report(r,[{id:'DEMO-X',date:start,kind:'enquiry',count:1},{id:'DEMO-Y',date:start,kind:'email-click',count:2}],start,end)!;assert.equal(y.total.inconsistent,true);assert.equal(y.total.conversion,null);assert.equal(y.total.clickRate,null)})
