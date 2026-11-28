export function createPermissionGuard(){
 let generation=0
 return {invalidate(){generation++},begin(){return ++generation},valid(ticket:number){return ticket===generation}}
}
export function readAvailability(value:unknown,now:number):number|null{
 if(!value||typeof value!=='object')return null
 const v=value as Record<string,unknown>
 return v.available===true&&typeof v.expiresAt==='number'&&Number.isSafeInteger(v.expiresAt)&&v.expiresAt>now&&v.expiresAt-now<=1800000?v.expiresAt:null
}
export async function boundedAvailability(work:(signal:AbortSignal)=>Promise<number|null>,ms=8000):Promise<number|null>{
 const controller=new AbortController()
 let timer:ReturnType<typeof setTimeout>|undefined
 try{
  return await Promise.race([Promise.resolve().then(()=>work(controller.signal)).then(v=>controller.signal.aborted?null:v),new Promise<null>(resolve=>{timer=setTimeout(()=>{controller.abort();resolve(null)},ms)})])
 }catch{return null}finally{if(timer!==undefined)clearTimeout(timer);controller.abort()}
}
