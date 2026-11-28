import {isHqPublishableKey} from './hq-publishable-key.ts'
import {readProtectedTestConfig} from './protected-test-config.ts'
import {createInventoryAuthenticator} from './inventory-auth.ts'

type Runtime=Parameters<typeof readProtectedTestConfig>[0]
export async function protectedTestStatus(request:Request,env:Runtime):Promise<Response>{
 const reply=(status:number,body:object)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 if(request.method!=='GET')return reply(405,{error:'Method not allowed'})
 if(new URL(request.url).search||request.body!==null)return reply(400,{error:'Parameters not accepted'})
 const token=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]{1,16384})$/)?.[1]
 if(!token)return reply(401,{error:'Authentication required'})
 if(env.HQ_URL!=='https://ypyxshljancxlvtjlpyo.supabase.co'||!isHqPublishableKey(env.HQ_PUBLISHABLE_KEY))return reply(503,{available:false})
 try{
  const parent=await createInventoryAuthenticator({hqUrl:env.HQ_URL,hqPublishableKey:env.HQ_PUBLISHABLE_KEY})(token)
  if(!parent)return reply(403,{error:'Forbidden'})
  const settings=readProtectedTestConfig(env,Date.now())
  return reply(200,settings?{available:true,runId:settings.config.runId,expiresAt:settings.config.expiresAt}:{available:false})
 }catch{return reply(503,{available:false})}
}
