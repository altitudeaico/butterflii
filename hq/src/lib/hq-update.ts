export function canApplyUpdate(ready:boolean,confirmed:boolean,blocked:boolean){return ready&&confirmed&&!blocked}
let active=0
export function beginProtectedOperation(){active++;let ended=false;return ()=>{if(!ended){ended=true;active--}}}
export function protectedOperationActive(){return active>0}
