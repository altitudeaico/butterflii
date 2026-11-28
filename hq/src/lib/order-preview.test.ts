import test from 'node:test'
import assert from 'node:assert/strict'
import {filterOrders,canViewOrders} from './order-preview.ts'
test('only parent roles see simulated orders',()=>{for(const role of [null,undefined,'artist','admin','']){assert.equal(canViewOrders(role),false);assert.deepEqual(filterOrders(role,'all','all'),[])}for(const role of ['super_admin','ops_admin'])assert.equal(filterOrders(role,'all','all').length,6)})
test('combined filters and empty results',()=>{assert.equal(filterOrders('ops_admin','pending','review')[0]?.id,'DEMO-003');assert.deepEqual(filterOrders('super_admin','paid','review'),[])})
