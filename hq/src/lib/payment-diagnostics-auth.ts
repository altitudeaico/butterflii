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

export function checkDiagnosticsAvailability(parentId:string):Promise<number|null>{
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
export async function requestPaymentDiagnostics(parentId:string,permitted:()=>boolean){
 if(!permitted()||!navigator.locks)return {status:'disabled'} as const
 return navigator.locks.request('butterflii-sandbox-diagnostics',{ifAvailable:true},async lock=>{
  if(!lock||!permitted())return {status:'disabled'} as const
  const expiry=await checkDiagnosticsAvailability(parentId)
  if(expiry===null||expiry<=Date.now()||!permitted())return {status:'disabled'} as const
  // Persist a conservative attempt marker before any execution. Never auto-clear.
  const key='butterflii-sandbox-attempted'
  try{
   if(localStorage.getItem(key)!==null)return {status:'already_attempted'} as const
   localStorage.setItem(key,'1')
  }catch{return {status:'disabled'} as const}
  return execute(parentId,()=>permitted()&&Date.now()<expiry)
 })
}
