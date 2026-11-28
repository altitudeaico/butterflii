export function createPermissionGuard(){
 let generation=0
 return {invalidate(){generation++},begin(){return ++generation},valid(ticket:number){return ticket===generation}}
}
export type Availability={runId:string;expiresAt:number}
export function readAvailability(value:unknown,now:number):Availability|null{
 if(!value||typeof value!=='object')return null
 const v=value as Record<string,unknown>
 return v.available===true&&typeof v.runId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v.runId)&&typeof v.expiresAt==='number'&&Number.isSafeInteger(v.expiresAt)&&v.expiresAt>now&&v.expiresAt-now<=1800000?{runId:v.runId,expiresAt:v.expiresAt}:null
}
export async function boundedAvailability(work:(signal:AbortSignal)=>Promise<Availability|null>,ms=8000):Promise<Availability|null>{
 const controller=new AbortController()
 let timer:ReturnType<typeof setTimeout>|undefined
 try{
  return await Promise.race([Promise.resolve().then(()=>work(controller.signal)).then(v=>controller.signal.aborted?null:v),new Promise<null>(resolve=>{timer=setTimeout(()=>{controller.abort();resolve(null)},ms)})])
 }catch{return null}finally{if(timer!==undefined)clearTimeout(timer);controller.abort()}
}
