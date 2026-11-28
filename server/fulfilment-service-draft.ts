type Actor={id:string;role:string}
export type Command={orderId:string;eventId:string;version:number;action:string;detail?:string}
export type Store={read:()=>Promise<unknown>;advance:(command:Command,actor:Actor)=>Promise<void>}
export function createFulfilmentService(authenticate:(token:string)=>Promise<Actor|null>,store:Store){
 const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 return async(req:Request)=>{
  if(!['GET','POST'].includes(req.method))return json({error:'Method not allowed'},405)
  const token=req.headers.get('Authorization')?.match(/^Bearer ([^\s]{1,4096})$/i)?.[1]
  if(!token)return json({error:'Unauthenticated'},401)
  try{
   const actor=await authenticate(token)
   if(!actor||!actor.id||!['super_admin','ops_admin'].includes(actor.role))return json({error:'Forbidden'},403)
   if(req.method==='GET')return json({simulated:true,orders:await store.read()})
   const raw=await req.text()
   if(raw.length>4096)return json({error:'Invalid command'},400)
   let c:Command
   try{c=JSON.parse(raw)}catch{return json({error:'Invalid command'},400)}
   if(!c||typeof c!=='object'||Object.keys(c).some(k=>!['orderId','eventId','version','action','detail'].includes(k))||typeof c.orderId!=='string'||!/^DEMO-[A-Z0-9-]{1,60}$/.test(c.orderId)||typeof c.eventId!=='string'||! /^[A-Za-z0-9_-]{1,80}$/.test(c.eventId)||!Number.isSafeInteger(c.version)||c.version<0||!['check','pack','approve','dispatch','ready_collection','complete','exception','resolve'].includes(c.action)||(c.detail!==undefined&&(typeof c.detail!=='string'||c.detail.length>80)))return json({error:'Invalid command'},400)
   try{await store.advance(c,actor)}catch(e){
    const message=e instanceof Error?e.message:''
    if(/Stale version|Duplicate event/.test(message))return json({error:'Conflict',orders:await store.read(),simulated:true},409)
    if(/Invalid |Packing incomplete/.test(message))return json({error:'Action rejected'},422)
    throw e
   }
   return json({simulated:true,orders:await store.read()})
  }catch{return json({error:'Simulation unavailable'},503)}
 }
}
