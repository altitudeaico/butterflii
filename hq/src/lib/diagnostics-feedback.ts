export type AvailabilityState='idle'|'checking'|'unavailable'|'ready'|'expired'|'revoked'
export function availabilityFeedback(state:AvailabilityState,enabled:boolean):string{
 if(state==='ready'&&!enabled)return 'Permission no longer valid. Check availability again.'
 switch(state){
 case 'idle':return 'Sandbox execution is disabled until availability is verified.'
 case 'checking':return 'Checking sandbox availability… No test is being executed.'
 case 'unavailable':return 'Sandbox unavailable or verification failed. No test was executed by this check.'
 case 'ready':return 'Sandbox available. Select Run Stripe connectivity test within 15 seconds or before the activation window closes.'
 case 'expired':return 'Permission expired. Check availability again.'
 case 'revoked':return 'Permission cleared because the session or window changed. Check availability again.'
 }
}
export function executionFeedback(status:string):string{
 if(status==='success')return 'Sandbox session verified: £13.50 GBP. Reconcile in Stripe before any further attempt.'
 if(status==='disabled')return 'Diagnostics execution refused. Do not retry until the attempt state is reviewed.'
 if(status==='already_attempted'||status==='busy')return 'Another attempt exists or is in progress. Stop and reconcile before another attempt.'
 return 'Test not verified. Stop and reconcile before another attempt.'
}
