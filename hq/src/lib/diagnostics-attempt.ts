import type {DiagnosticsResult} from './payment-diagnostics-core'
export const attemptKey='butterflii-sandbox-attempted'
export const lockName='butterflii-sandbox-diagnostics'
type Dependencies={
 lock:(callback:(acquired:boolean)=>Promise<DiagnosticsResult>)=>Promise<DiagnosticsResult>
 storage:()=>Pick<Storage,'getItem'|'setItem'>
 availability:()=>Promise<number|null>
 now:()=>number
 execute:(permitted:()=>boolean)=>Promise<DiagnosticsResult>
}
export async function guardedAttempt(permitted:()=>boolean,deps:Dependencies):Promise<DiagnosticsResult>{
 try{
  if(!permitted())return {status:'disabled'}
  return await deps.lock(async acquired=>{
   if(!acquired||!permitted())return {status:'disabled'}
   const storage=deps.storage()
   if(storage.getItem(attemptKey)!==null)return {status:'already_attempted'}
   const expiry=await deps.availability()
   if(expiry===null||!Number.isSafeInteger(expiry)||expiry<=deps.now()||!permitted())return {status:'disabled'}
   if(storage.getItem(attemptKey)!==null)return {status:'already_attempted'}
   storage.setItem(attemptKey,'1')
   if(storage.getItem(attemptKey)!=='1')return {status:'disabled'}
   const allowed=()=>permitted()&&deps.now()<expiry
   if(!allowed())return {status:'disabled'}
   try{return await deps.execute(allowed)}catch{return {status:'uncertain'}}
  })
 }catch{return {status:'uncertain'}}
}
