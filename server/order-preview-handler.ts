import {canViewOrders,filterOrders,summariseOrders} from '../hq/src/lib/order-preview.ts'
// Draft handler: deliberately not registered with any Worker or live route.
export function createOrderPreviewHandler(authenticate:(token:string)=>Promise<{id:string;role:string}|null>){
 return async(request:Request)=>{
 const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 if(request.method!=='GET')return reply({error:'Method not allowed'},405)
 const token=request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
 if(!token||token.length>16384)return reply({error:'Unauthorised'},401)
 let actor
 try{actor=await authenticate(token)}catch{return reply({error:'Unauthorised'},401)}
 if(!actor?.id||!canViewOrders(actor.role))return reply({error:'Forbidden'},403)
 const q=new URL(request.url).searchParams
 const status=q.get('status')??'all', reconciliation=q.get('reconciliation')??'all'
 if(!['all','pending','paid','cancelled','expired'].includes(status)||!['all','ready','leased','done','review'].includes(reconciliation))return reply({error:'Invalid filter'},400)
 return reply({simulated:true,orders:filterOrders(actor.role,status,reconciliation),summary:summariseOrders(filterOrders(actor.role,'all','all'))})
 }
}
