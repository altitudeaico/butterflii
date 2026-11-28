import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDiagnosticsRequester, validateDiagnosticsResponse } from './payment-diagnostics-core.ts'

const runId='12345678-1234-4234-8234-123456789abc'
const valid = { mode: 'test', session_id: 'cs_test_mock', expected_currency: 'gbp', actual_currency: 'gbp', expected_total_pence: 1350, actual_total_pence: 1350 }
function fixture(enabled = true, role = 'super_admin') {
  let calls = 0, authCalls = 0
  let fire = () => {}
  const deps: Parameters<typeof createDiagnosticsRequester>[1] = {
    async getSession() { authCalls++; return { user: { id: 'parent' }, access_token: 'mock-token' } },
    async getProfile(id) { return { id, role } },
    async request(url, init) {
      calls++
      assert.equal(url, 'https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test?runId='+runId)
      assert.equal(init?.method, 'POST')
      assert.deepEqual(init?.headers, { Authorization: 'Bearer mock-token' })
      assert.equal(init?.body, undefined)
      assert.equal(init?.redirect, 'error')
      assert.equal(init?.credentials, 'omit')
      return Response.json({ ...valid, secret: 'discard' })
    },
    schedule(callback, ms) { assert.equal(ms, 20000); fire = callback; return 1 as unknown as ReturnType<typeof setTimeout> },
    cancel() {},
  }
  const raw=createDiagnosticsRequester(enabled,deps)
  return { deps, raw, run:(id:string,permitted:()=>boolean=()=>true)=>raw(id,permitted,runId), calls: () => calls, authCalls: () => authCalls, timeout: () => fire() }
}
test('disabled gate prevents authentication and network', async () => {
  const f = fixture(false)
  assert.deepEqual(await f.run('parent'), { status: 'disabled' })
  assert.equal(f.authCalls(), 0); assert.equal(f.calls(), 0)
})
test('missing session, mismatched identity and artist are denied', async () => {
  const missing = fixture(); missing.deps.getSession = async () => null
  for (const [f, id] of [[missing, 'parent'], [fixture(), 'other'], [fixture(true, 'artist'), 'parent']] as const) {
    assert.deepEqual(await f.run(id), { status: 'unauthorised' })
    assert.equal(f.calls(), 0)
  }
})
test('mismatched profile denied', async () => {
  const f = fixture(); f.deps.getProfile = async () => ({ id: 'other', role: 'super_admin' })
  assert.deepEqual(await f.run('parent'), { status: 'unauthorised' })
  assert.equal(f.calls(), 0)
})
for (const role of ['super_admin', 'ops_admin']) test(role + ' valid response and redaction', async () => {
  const f = fixture(true, role)
  assert.deepEqual(await f.run('parent'), { status: 'success', sessionId: 'cs_test_mock', currency: 'gbp', totalPence: 1350 })
  assert.equal(f.calls(), 1)
  assert.deepEqual(await f.run('parent'), { status: 'already_attempted' })
})
test('concurrent requests blocked', async () => {
  const f = fixture(); const first = f.run('parent')
  assert.deepEqual(await f.run('parent'), { status: 'busy' })
  await first; assert.equal(f.calls(), 1)
})
test('authentication timeout prevents late Worker request', async () => {
  const f = fixture()
  let release!: (session: {user:{id:string};access_token:string}) => void
  f.deps.getSession = () => new Promise(resolve => { release = resolve })
  const pending = f.run('parent'); f.timeout()
  assert.deepEqual(await pending, { status: 'uncertain' })
  release({ user: { id: 'parent' }, access_token: 'mock-token' })
  await Promise.resolve(); await Promise.resolve()
  assert.equal(f.calls(), 0)
  assert.deepEqual(await f.run('parent'), { status: 'already_attempted' })
})
test('Worker timeout aborts signal and blocks retry', async () => {
  const f = fixture(); let signal: AbortSignal | null | undefined
  f.deps.request = async (_url, init) => { signal = init?.signal; return new Promise(() => {}) }
  const pending = f.run('parent')
  await Promise.resolve(); await Promise.resolve()
  f.timeout()
  assert.deepEqual(await pending, { status: 'uncertain' })
  assert.equal(signal?.aborted, true)
  assert.deepEqual(await f.run('parent'), { status: 'already_attempted' })
})
test('network errors are redacted and never retried', async () => {
  const f = fixture(); let count = 0
  f.deps.request = async () => { count++; throw new Error('mock-secret') }
  assert.deepEqual(await f.run('parent'), { status: 'uncertain' })
  assert.deepEqual(await f.run('parent'), { status: 'already_attempted' })
  assert.equal(count, 1)
})
test('invalid response values rejected', () => {
  for (const value of [null, [], {}, {...valid, mode:'live'}, {...valid, session_id:'cs_live_mock'}, {...valid, actual_currency:'usd'}, {...valid, expected_currency:'usd'}, {...valid, actual_total_pence:1351}, {...valid, expected_total_pence:'1350'}]) {
    assert.deepEqual(validateDiagnosticsResponse(value), { status: 'uncertain' })
  }
})
test('non-200 and malformed JSON fail closed', async () => {
  for (const response of [new Response('mock-secret', {status:503}), new Response('not json')]) {
    const f = fixture(); f.deps.request = async () => response
    assert.deepEqual(await f.run('parent'), { status: 'uncertain' })
  }
})

test('permission revoked during profile lookup blocks POST',async()=>{
 const f=fixture();let permitted=true
 f.deps.getProfile=async id=>{permitted=false;return {id,role:'super_admin'}}
 assert.deepEqual(await f.run('parent',()=>permitted),{status:'disabled'});assert.equal(f.calls(),0)
})

test('missing or malformed run ID blocks authentication and network',async()=>{
 const f=fixture();for(const id of [undefined,'','bad',runId.toUpperCase()])assert.deepEqual(await f.raw('parent',()=>true,id),{status:'disabled'});assert.equal(f.authCalls(),0);assert.equal(f.calls(),0)
})
