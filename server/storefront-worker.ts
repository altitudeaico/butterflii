import {createAuthenticatedTestRunner} from './protected-test-auth.ts'
import {withProtectedTestCors} from './protected-test-cors.ts'
import {createTestCheckout} from './stripe-checkout.ts'
interface Env {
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
export default {
 async fetch(request: Request,env: Env): Promise<Response> {
  const path = new URL(request.url).pathname
  if(path === '/api/health') {
   if(request.method !== 'GET') return json({error:'Method not allowed'},405,{Allow:'GET'})
   return json({service:'butterflii',mode:'test',checkout:'disabled'},200)
  }
  if(path === '/api/internal/stripe-test') {
   return withProtectedTestCors(async(req)=>{
    if(env.STRIPE_TEST_ENABLED!=='true'||!env.HQ_URL||!env.HQ_PUBLISHABLE_KEY||!env.STRIPE_TEST_RUN_ID||!env.STRIPE_TEST_START_MS||!env.STRIPE_TEST_EXPIRY_MS)return json({error:'Test unavailable'},503)
    const runner=createAuthenticatedTestRunner({enabled:true,secret:env.STRIPE_TEST_SECRET_KEY,runId:env.STRIPE_TEST_RUN_ID,startsAt:Number(env.STRIPE_TEST_START_MS),expiresAt:Number(env.STRIPE_TEST_EXPIRY_MS)},{hqUrl:env.HQ_URL,hqPublishableKey:env.HQ_PUBLISHABLE_KEY},{now:Date.now,createSession:createTestCheckout})
    return runner(req)
   })(request)
  }
  if(path === '/api/checkout') return json({error:'Checkout not enabled'},503)
  if(path === '/api' || path.startsWith('/api/')) return json({error:'Not found'},404)
  return env.ASSETS.fetch(request)
 }
}
