import test from 'node:test'
import assert from 'node:assert/strict'
import {availabilityFeedback,executionFeedback} from './diagnostics-feedback.ts'
test('availability feedback never advertises readiness without valid permission',()=>{
 assert.match(availabilityFeedback('ready',false),/no longer valid/)
 assert.match(availabilityFeedback('ready',true),/15 seconds/)
 for(const state of ['idle','checking','unavailable','expired','revoked'] as const)assert.doesNotMatch(availabilityFeedback(state,false),/Sandbox available\./)
})
test('availability feedback distinguishes checking, unavailable and revoked',()=>{
 assert.match(availabilityFeedback('checking',false),/No test is being executed/)
 assert.match(availabilityFeedback('unavailable',false),/unavailable/)
 assert.match(availabilityFeedback('revoked',false),/cleared/)
 assert.match(availabilityFeedback('expired',false),/expired/)
})
test('execution feedback requires reconciliation and redacts unexpected errors',()=>{
 for(const state of ['success','busy','already_attempted','uncertain','secret-fixture'])assert.match(executionFeedback(state),/reconcile/i)
 assert.doesNotMatch(executionFeedback('secret-fixture'),/secret-fixture/)
 assert.match(executionFeedback('disabled'),/Do not retry/)
})
