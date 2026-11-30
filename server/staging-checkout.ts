import {createFirstSaleTestService,type SqlExecutor} from './first-sale-store.ts'
export const stagingOrigin='https://bus-02-integration-candidate-butterflii.olatoyefirm.workers.dev'
export function stagingCheckout(query:SqlExecutor,env:{BUTTERFLII_ENVIRONMENT?:string;STAGING_CHECKOUT_ENABLED?:string;STRIPE_TEST_SECRET_KEY?:string},authorize:(request:Request)=>Promise<boolean>){
 const reply=(body:object,status:number)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 return async(request:Request)=>{
 const url=new URL(request.url)
 if(url.origin!==stagingOrigin||url.pathname!=='/api/checkout'||env.BUTTERFLII_ENVIRONMENT!=='staging'||env.STAGING_CHECKOUT_ENABLED!=='true')return reply({error:'Checkout unavailable'},404)
 if(request.method!=='POST')return reply({error:'Method not allowed'},405)
 if(request.headers.get('Origin')!==stagingOrigin)return reply({error:'Forbidden'},403)
 if(!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(env.STRIPE_TEST_SECRET_KEY||''))return reply({error:'Checkout unavailable'},503)
 try{
 if(!await authorize(request))return reply({error:'Forbidden'},403)
 if(request.headers.get('Content-Type')!=='application/json')return reply({error:'Invalid content type'},415)
 const reader=request.body?.getReader()
 if(!reader)return reply({error:'Missing body'},400)
 let size=0,body='';const decoder=new TextDecoder()
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply({error:'Body too large'},413)}body+=decoder.decode(value,{stream:true})}body+=decoder.decode()}finally{reader.releaseLock()}
 let input;try{input=JSON.parse(body)}catch{return reply({error:'Invalid JSON'},400)}
 if(!input||typeof input!=='object'||Object.keys(input).some(k=>!['orderId','items','delivery'].includes(k))||input.delivery!=='collection')return reply({error:'Only collection is available in this rehearsal'},400)
 return reply(await createFirstSaleTestService(query,{secret:env.STRIPE_TEST_SECRET_KEY!,origin:stagingOrigin})(input.orderId,input.items,0),200)
 }catch{return reply({error:'Test checkout unavailable'},503)}
 }
}
