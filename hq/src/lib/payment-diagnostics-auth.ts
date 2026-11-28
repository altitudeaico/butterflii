import { supabase } from './supabase'

const endpoint = 'https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test'
// Release gate: do not enable until request/response handling and security tests pass.
const executionEnabled: boolean = false

export async function requestPaymentDiagnostics(expectedParentId: string): Promise<Response> {
  if (!executionEnabled) throw new Error('Diagnostics execution disabled')
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error || !session || session.user.id !== expectedParentId) throw new Error('Parent authentication required')
  const { data: profile, error: profileError } = await supabase.from('profiles').select('id,role').eq('id', session.user.id).single()
  if (profileError || !profile || profile.id !== session.user.id || !['super_admin', 'ops_admin'].includes(profile.role)) throw new Error('Parent authentication required')
  return fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + session.access_token },
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  })
}
