export function canApplyUpdate(ready:boolean,confirmed:boolean,blocked:boolean){return ready&&confirmed&&!blocked}
let active=0
export function beginProtectedOperation(){active++;let ended=false;return ()=>{if(!ended){ended=true;active--}}}
export function protectedOperationActive(){return active>0}

export const updateLock='butterflii-hq-update'
export async function withUpdateLock<T>(mode:'shared'|'exclusive',work:()=>Promise<T>):Promise<T|null>{
 if(!navigator.locks)return null
 return navigator.locks.request(updateLock,{mode,ifAvailable:true},lock=>lock?work():null)
}

export async function activateWaitingWorker(worker:ServiceWorker){
 // Keep the caller's exclusive lock until activation, then until this page unloads.
 // No timeout-based unlock after sending SKIP_WAITING: activation may still be pending.
 await new Promise<void>((resolve,reject)=>{
  const changed=()=>{if(worker.state==='activated'){worker.removeEventListener('statechange',changed);resolve()}else if(worker.state==='redundant'){worker.removeEventListener('statechange',changed);reject(new Error('Update became redundant'))}}
  worker.addEventListener('statechange',changed)
  try{worker.postMessage({type:'SKIP_WAITING'});changed()}catch(error){worker.removeEventListener('statechange',changed);reject(error)}
 })
 location.reload()
 await new Promise<void>(()=>{})
}
