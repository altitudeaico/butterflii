import { supabase } from './supabase'

const endpoint = 'https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test'
const executionEnabled: boolean = false
let inFlight = false
let attempted = false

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

export async function requestPaymentDiagnostics(expectedParentId: string): Promise<DiagnosticsResult> {
  if (!executionEnabled) return { status: 'disabled' }
  if (inFlight) return { status: 'busy' }
  if (attempted) return { status: 'already_attempted' }
  inFlight = true
  const controller = new AbortController()
  let timeout: ReturnType<typeof setTimeout> | undefined
  async function run(): Promise<DiagnosticsResult> {
    const { data: { session }, error } = await supabase.auth.getSession()
    if (controller.signal.aborted) return { status: 'uncertain' }
    if (error || !session || session.user.id !== expectedParentId) return { status: 'unauthorised' }
    const { data: profile, error: profileError } = await supabase.from('profiles').select('id,role').eq('id', session.user.id).abortSignal(controller.signal).single()
    if (controller.signal.aborted) return { status: 'uncertain' }
    if (profileError || !profile || profile.id !== session.user.id || !['super_admin', 'ops_admin'].includes(profile.role)) return { status: 'unauthorised' }
    attempted = true
    const response = await fetch(endpoint, {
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
      timeout = setTimeout(() => {
        attempted = true
        controller.abort()
        resolve({ status: 'uncertain' })
      }, 20000)
    })])
  } catch {
    return { status: 'uncertain' }
  } finally {
    clearTimeout(timeout)
    inFlight = false
  }
}
