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

export async function checkDiagnosticsAvailability(parentId:string):Promise<number|null>{
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),8000)
 try{
  const {data:{session},error}=await supabase.auth.getSession()
  if(error||!session||session.user.id!==parentId||controller.signal.aborted)return null
  const response=await fetch('https://butterflii.olatoyefirm.workers.dev/api/internal/stripe-test/status',{
   method:'GET',headers:{Authorization:'Bearer '+session.access_token},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal
  })
  if(response.status!==200)return null
  const value=await response.json()
  const now=Date.now()
  return !controller.signal.aborted&&value?.available===true&&Number.isSafeInteger(value.expiresAt)&&value.expiresAt>now&&value.expiresAt-now<=1800000?value.expiresAt:null
 }catch{return null}finally{clearTimeout(timer)}
}
export async function requestPaymentDiagnostics(parentId:string){
 const expiry=await checkDiagnosticsAvailability(parentId)
 if(expiry===null||expiry<=Date.now())return {status:'disabled'} as const
 return execute(parentId)
}
