const endpoint = 'https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test'

export type DiagnosticsResult =
  | { status: 'disabled' | 'busy' | 'already_attempted' | 'unauthorised' | 'uncertain' }
  | { status: 'success'; sessionId: string; currency: 'gbp'; totalPence: 1350 }

export function validateDiagnosticsResponse(value: unknown): DiagnosticsResult {
  if (!value || typeof value !== 'object') return { status: 'uncertain' }
  const v = value as Record<string, unknown>
  if (v.mode !== 'test' || typeof v.session_id !== 'string' ||
      !/^cs_test_[A-Za-z0-9_]{1,250}$/.test(v.session_id) ||
      v.expected_currency !== 'gbp' || v.actual_currency !== 'gbp' ||
      v.expected_total_pence !== 1350 || v.actual_total_pence !== 1350) return { status: 'uncertain' }
  return { status: 'success', sessionId: v.session_id, currency: 'gbp', totalPence: 1350 }
}

type Session = { user: { id: string }; access_token: string }
type Dependencies = {
  getSession: () => Promise<Session | null>
  getProfile: (id: string, signal: AbortSignal) => Promise<{ id: string; role: string } | null>
  request: typeof fetch
  schedule: (callback: () => void, milliseconds: number) => ReturnType<typeof setTimeout>
  cancel: (handle: ReturnType<typeof setTimeout>) => void
}

export function createDiagnosticsRequester(executionEnabled: boolean, deps: Dependencies) {
 let inFlight = false
 let attempted = false
 return async function requestPaymentDiagnostics(expectedParentId: string, permitted:()=>boolean=()=>true, runId?:string): Promise<DiagnosticsResult> {
  if (!executionEnabled || !permitted() || typeof runId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(runId)) return { status: 'disabled' }
  const validatedRunId: string = runId
  if (inFlight) return { status: 'busy' }
  if (attempted) return { status: 'already_attempted' }
  inFlight = true
  const controller = new AbortController()
  let timeout: ReturnType<typeof setTimeout> | undefined
  async function run(): Promise<DiagnosticsResult> {
    const session = await deps.getSession()
    if (controller.signal.aborted) return { status: 'uncertain' }
    if (!session || session.user.id !== expectedParentId) return { status: 'unauthorised' }
    const profile = await deps.getProfile(session.user.id, controller.signal)
    if (controller.signal.aborted) return { status: 'uncertain' }
    if (!profile || profile.id !== session.user.id || !['super_admin', 'ops_admin'].includes(profile.role)) return { status: 'unauthorised' }
    if (!permitted()) return { status: 'disabled' }
    attempted = true
    const response = await deps.request(endpoint+'?runId='+encodeURIComponent(validatedRunId), {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + session.access_token },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    })
    if (response.status !== 200) return { status: 'uncertain' }
    const result = validateDiagnosticsResponse(await response.json())
    return controller.signal.aborted ? { status: 'uncertain' } : result
  }
  try {
    return await Promise.race([run(), new Promise<DiagnosticsResult>(resolve => {
      timeout = deps.schedule(() => {
        attempted = true
        controller.abort()
        resolve({ status: 'uncertain' })
      }, 20000)
    })])
  } catch {
    return { status: 'uncertain' }
  } finally {
    if (timeout !== undefined) deps.cancel(timeout)
    inFlight = false
  }
}
}
