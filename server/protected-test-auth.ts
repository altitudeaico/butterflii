import {isHqPublishableKey} from './hq-publishable-key.ts'
import {createInventoryAuthenticator} from './inventory-auth.ts'
import {createProtectedTestRunner} from './protected-test-runner.ts'
type Config=Parameters<typeof createProtectedTestRunner>[0]
type Dependencies=Parameters<typeof createProtectedTestRunner>[1]
export function createAuthenticatedTestRunner(config:Config,hq:{hqUrl:string;hqPublishableKey:string},deps:Omit<Dependencies,'authenticate'>){
 const origin=new URL(hq.hqUrl)
 if(origin.origin!=='https://ypyxshljancxlvtjlpyo.supabase.co'||!isHqPublishableKey(hq.hqPublishableKey))throw new Error('Invalid HQ configuration')
 return createProtectedTestRunner(config,{...deps,authenticate:createInventoryAuthenticator(hq)})
}
