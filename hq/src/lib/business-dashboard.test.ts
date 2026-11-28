import test from 'node:test'
import assert from 'node:assert/strict'
import {dashboard} from './business-dashboard.ts'
test('parent metrics count only paid revenue and use integer pence',()=>{for(const role of ['super_admin','ops_admin']){const d=dashboard(role);assert.ok(d&&d.kind==='parent');assert.equal(d.revenuePence,24500);assert.equal(d.paidOrders,7);assert.equal(d.orders,9);assert.equal(d.alerts.length,4)}})
test('artist projection contains creative metrics only',()=>{const d=dashboard('artist');assert.deepEqual(d,{kind:'artist',creative:{created:8,awaitingReview:4,approved:3}})})
test('unknown roles denied and fixture state cannot be mutated',()=>{assert.equal(dashboard('admin'),null);assert.equal(dashboard(''),null);const d=dashboard('artist');if(d)d.creative.created=999;assert.equal(dashboard('artist')?.creative.created,8)})
