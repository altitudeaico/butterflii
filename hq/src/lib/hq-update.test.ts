import test from 'node:test'
import assert from 'node:assert/strict'
import {canApplyUpdate,beginProtectedOperation,protectedOperationActive} from './hq-update.ts'
test('update requires explicit confirmation and waiting release',()=>{
 for(const ready of [true,false])for(const confirmed of [true,false])for(const blocked of [true,false])assert.equal(canApplyUpdate(ready,confirmed,blocked),ready&&confirmed&&!blocked)
})
test('overlapping operations block refresh until both finish',()=>{
 const a=beginProtectedOperation(),b=beginProtectedOperation()
 assert.equal(protectedOperationActive(),true);a();a();assert.equal(protectedOperationActive(),true);b();assert.equal(protectedOperationActive(),false)
})
