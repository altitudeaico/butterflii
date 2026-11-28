export function canApplyUpdate(ready:boolean,confirmed:boolean,blocked:boolean){return ready&&confirmed&&!blocked}
let active=0
export function beginProtectedOperation(){active++;let ended=false;return ()=>{if(!ended){ended=true;active--}}}
export function protectedOperationActive(){return active>0}

export const updateLock='butterflii-hq-update'
export async function withUpdateLock<T>(mode:'shared'|'exclusive',work:()=>Promise<T>):Promise<T|null>{
 if(!navigator.locks)return null
 return navigator.locks.request(updateLock,{mode,ifAvailable:true},lock=>lock?work():null)
}
