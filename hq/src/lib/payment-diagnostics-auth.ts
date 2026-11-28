import { guardedAttempt, lockName } from './diagnostics-attempt'
import { boundedAvailability, readAvailability } from './diagnostics-availability'
import { supabase } from './supabase'
import { createDiagnosticsRequester } from './payment-diagnostics-core'

const execute = createDiagnosticsRequester(true, {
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

export function checkDiagnosticsAvailability(parentId:string):Promise<import('./diagnostics-availability').Availability|null>{
 return boundedAvailability(async signal=>{
  const {data:{session},error}=await supabase.auth.getSession()
  if(error||!session||session.user.id!==parentId||signal.aborted)return null
  const response=await fetch('https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test/status',{
   method:'GET',headers:{Authorization:'Bearer '+session.access_token},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal
  })
  if(response.status!==200)return null
  return readAvailability(await response.json(),Date.now())
 })
}
export async function requestPaymentDiagnostics(parentId:string,permitted:()=>boolean,runId:string){
 return guardedAttempt(permitted,{
  lock:async callback=>{
   if(!navigator.locks)return {status:'disabled'}
   return navigator.locks.request(lockName,{ifAvailable:true},lock=>callback(!!lock))
  },
  storage:()=>localStorage,
  availability:async()=>{const v=await checkDiagnosticsAvailability(parentId);return v?.runId===runId?v.expiresAt:null},
  now:Date.now,
  execute:allowed=>execute(parentId,allowed,runId)
 })
}
