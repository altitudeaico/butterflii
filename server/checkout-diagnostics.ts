// Safe staging checkout diagnostics. Only fixed step names, the order UUID,
// an HTTP status and Stripe's short error code/type/request id are ever logged.
// Never keys, headers, customer details, URLs or provider response bodies.
export type CheckoutStep='reservation-returned'|'reservation-valid'|'stripe-request-started'|'stripe-response'|'session-saved'|'failed'
export type CheckoutStage='configuration'|'reservation'|'validation'|'stripe'|'save'
export interface SafeDetail{stage?:CheckoutStage;status?:number;code?:string;type?:string;requestId?:string;reason?:string}
const token=/^[a-z0-9_]{1,64}$/,requestId=/^req_[A-Za-z0-9]{1,64}$/,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function safeDetail(d:SafeDetail):SafeDetail{
 const out:SafeDetail={}
 if(d.stage&&['configuration','reservation','validation','stripe','save'].includes(d.stage))out.stage=d.stage
 if(Number.isInteger(d.status)&&d.status!>=100&&d.status!<=599)out.status=d.status
 if(typeof d.code==='string'&&token.test(d.code))out.code=d.code
 if(typeof d.type==='string'&&token.test(d.type))out.type=d.type
 if(typeof d.requestId==='string'&&requestId.test(d.requestId))out.requestId=d.requestId
 if(typeof d.reason==='string'&&token.test(d.reason))out.reason=d.reason
 return out
}
export type CheckoutTrace=(orderId:string,step:CheckoutStep,detail?:SafeDetail)=>void
export const logCheckoutStep:CheckoutTrace=(orderId,step,detail={})=>{
 console.log(JSON.stringify({event:'butterflii.staging.checkout',orderId:uuid.test(orderId)?orderId:'invalid',step,...safeDetail(detail)}))
}
// Carries only safe, allow-listed fields; message stays generic for existing callers.
export class CheckoutFailure extends Error{
 readonly detail:SafeDetail
 constructor(message:string,detail:SafeDetail){super(message);this.name='CheckoutFailure';this.detail=safeDetail(detail)}
}
export class UpstreamError extends Error{
 readonly status:number;readonly code?:string;readonly type?:string;readonly requestId?:string
 constructor(status:number,info:{code?:unknown;type?:unknown;requestId?:unknown}={}){
  super('Upstream unavailable');this.name='UpstreamError';this.status=status
  const s=safeDetail({code:info.code as string,type:info.type as string,requestId:info.requestId as string})
  this.code=s.code;this.type=s.type;this.requestId=s.requestId
 }
}
// Maps any thrown value to a fixed reason; free-text messages are never echoed.
export function reasonFor(error:unknown):string{
 const m=error instanceof Error?error.message:''
 for(const [pattern,reason] of [[/timeout/i,'timeout'],[/Upstream unavailable/,'upstream_error'],[/Stock unavailable|Basket conflict|Duplicate|Unapproved artwork/,'stock_or_basket'],[/Invalid reservation|Invalid reserved total/,'invalid_reservation'],[/Unexpected checkout response|Invalid provider/,'invalid_provider_response'],[/Test configuration required|Test Stripe key required/,'configuration'],[/attachment|reconciliation/i,'save_failed']] as [RegExp,string][])if(pattern.test(m))return reason
 return 'unexpected'
}
