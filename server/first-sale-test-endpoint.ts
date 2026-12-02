import {createFirstSaleTestService,type SqlExecutor} from './first-sale-store.ts'
// Deliberately not mounted in the production Worker. Collection-only test fixture.
export function firstSaleTestEndpoint(query:SqlExecutor,config:{secret:string;origin:string},authorize:(request:Request)=>Promise<boolean>){
 const checkout=createFirstSaleTestService(query,config)
 const reply=(body:object,status:number)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
 return async(request:Request)=>{
  const url=new URL(request.url)
  if(url.origin!=='http://127.0.0.1:4199'||url.pathname!=='/internal/first-sale-test')return reply({error:'Not found'},404)
  if(request.method!=='POST')return reply({error:'Method not allowed'},405)
  try{
   if(!await authorize(request))return reply({error:'Forbidden'},403)
   if(request.headers.get('Content-Type')!=='application/json')return reply({error:'Invalid content type'},415)
   const reader=request.body?.getReader()
   if(!reader)return reply({error:'Missing body'},400)
   let size=0;const decoder=new TextDecoder();let body=''
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply({error:'Body too large'},413)}body+=decoder.decode(value,{stream:true})}body+=decoder.decode()}finally{reader.releaseLock()}
   const input=JSON.parse(body)
   if(!input||typeof input!=='object'||Object.keys(input).some(k=>!['orderId','items'].includes(k)))return reply({error:'Invalid request'},400)
   return reply(await checkout(input.orderId,input.items,0),200)
  }catch{return reply({error:'Test checkout unavailable'},503)}
 }
}
