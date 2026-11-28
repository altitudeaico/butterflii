import {isHqPublishableKey} from './hq-publishable-key.ts'
type Runtime={
 STRIPE_TEST_ENABLED?:string
 STRIPE_TEST_SECRET_KEY?:string
 STRIPE_TEST_RUN_ID?:string
 STRIPE_TEST_START_MS?:string
 STRIPE_TEST_EXPIRY_MS?:string
 HQ_URL?:string
 HQ_PUBLISHABLE_KEY?:string
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
function timestamp(value:unknown){
 if(typeof value!=='string'||!/^[1-9][0-9]{12}$/.test(value))return NaN
 return Number(value)
}
export function readProtectedTestConfig(env:Runtime,now:number){
 if(env.STRIPE_TEST_ENABLED!=='true'||!Number.isSafeInteger(now))return null
 const startsAt=timestamp(env.STRIPE_TEST_START_MS),expiresAt=timestamp(env.STRIPE_TEST_EXPIRY_MS)
 if(!Number.isSafeInteger(startsAt)||!Number.isSafeInteger(expiresAt)||startsAt>now||expiresAt<=now||expiresAt-startsAt>1800000)return null
 if(typeof env.STRIPE_TEST_RUN_ID!=='string'||!uuid.test(env.STRIPE_TEST_RUN_ID))return null
 if(typeof env.STRIPE_TEST_SECRET_KEY!=='string'||!/^rk_test_[A-Za-z0-9]+$/.test(env.STRIPE_TEST_SECRET_KEY))return null
 if(env.HQ_URL!=='https://ypyxshljancxlvtjlpyo.supabase.co'||!isHqPublishableKey(env.HQ_PUBLISHABLE_KEY))return null
 return {config:{enabled:true,secret:env.STRIPE_TEST_SECRET_KEY,runId:env.STRIPE_TEST_RUN_ID,startsAt,expiresAt},hq:{hqUrl:env.HQ_URL,hqPublishableKey:env.HQ_PUBLISHABLE_KEY}}
}
