import { supabase } from './supabase'
import { createDiagnosticsRequester } from './payment-diagnostics-core'

export const requestPaymentDiagnostics = createDiagnosticsRequester(false, {
  async getSession() {
    const { data: { session }, error } = await supabase.auth.getSession()
    return error ? null : session
  },
  async getProfile(id, signal) {
    const { data, error } = await supabase.from('profiles').select('id,role').eq('id', id).abortSignal(signal).single()
    return error ? null : data
  },
  request: (input, init) => fetch(input, init),
  schedule: (callback, ms) => setTimeout(callback, ms),
  cancel: handle => clearTimeout(handle),
})
