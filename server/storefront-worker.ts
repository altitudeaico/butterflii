import {handleStaging,stagingSettings,type StagingEnv,type StagingDependencies} from './staging-runtime.ts'
import {stagingOrigin} from './staging-checkout.ts'
import {protectedTestStatus} from './protected-test-status.ts'
import {readProtectedTestConfig} from './protected-test-config.ts'
import {createAuthenticatedTestRunner} from './protected-test-auth.ts'
import {withProtectedTestCors} from './protected-test-cors.ts'
import {createTestCheckout} from './stripe-checkout.ts'
interface Env extends StagingEnv {
 ASSETS: {fetch(request: Request): Promise<Response>}
 STRIPE_TEST_SECRET_KEY?: string
 STRIPE_TEST_ENABLED?: string
 STRIPE_TEST_RUN_ID?: string
 STRIPE_TEST_START_MS?: string
 STRIPE_TEST_EXPIRY_MS?: string
 HQ_URL?: string
 HQ_PUBLISHABLE_KEY?: string
}
function json(body: object,status: number,extra: Record<string,string> = {}) {
 return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}})
}
export function createStorefrontWorker(deps:StagingDependencies={}){return {
 async fetch(request: Request,env: Env): Promise<Response> {
  const path = new URL(request.url).pathname
  if(path === '/api/health') {
   if(request.method !== 'GET') return json({error:'Method not allowed'},405,{Allow:'GET'})
   return json({service:'butterflii',mode:'test',checkout:new URL(request.url).origin===stagingOrigin&&stagingSettings(env).ready?'test-only':'disabled'},200)
  }
  if(path === '/api/internal/stripe-test/status') {
   if(new URL(request.url).origin!=='https://butterflii.olatoyefirm.workers.dev')return json({error:'Not found'},404)
   return withProtectedTestCors(req=>protectedTestStatus(req,env),'GET')(request)
  }
  if(path === '/api/internal/stripe-test') {
   if(new URL(request.url).origin!=='https://butterflii.olatoyefirm.workers.dev')return json({error:'Not found'},404)
   return withProtectedTestCors(async(req)=>{
    const settings=readProtectedTestConfig(env,Date.now())
    if(!settings)return json({error:'Test unavailable'},503)
    const runner=createAuthenticatedTestRunner(settings.config,settings.hq,{now:Date.now,createSession:createTestCheckout})
    return runner(req)
   })(request)
  }
  if((path==='/api/checkout'||path.startsWith('/api/staging/'))&&new URL(request.url).origin===stagingOrigin)return handleStaging(request,env,deps)
  if(path.startsWith('/api/staging/'))return json({error:'Not found'},404)
  if(path === '/api/checkout') return json({error:'Checkout not enabled'},503)
  if(path === '/api' || path.startsWith('/api/')) return json({error:'Not found'},404)
  return env.ASSETS.fetch(request)
 }
}
}
export default createStorefrontWorker()
