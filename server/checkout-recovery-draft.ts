// Draft only: no runtime wiring, credentials or network calls.
export type Order = {id:string;total:number;session:string|null;status:'pending'|'paid'|'cancelled'|'expired'}
export type Evidence =
 | {kind:'unknown'}
 | {kind:'never-created';orderId:string;key:string}
 | {kind:'session';orderId:string;key:string;session:string;amount:number;currency:string;livemode:boolean;state:'open'|'paid'|'expired-unpaid'}
export type Action = 'hold'|'release-uncreated'|'attach'|'confirm'|'expire'|'noop'|'review'
export const checkoutKey=(id:string)=>'butterflii-test-'+id
// Evidence must originate from a trusted provider adapter, never a browser or an HTTP error alone.
export function recoveryAction(order:Order,evidence:Evidence):Action {
 if(evidence.kind==='unknown')return 'hold'
 if(evidence.orderId!==order.id||evidence.key!==checkoutKey(order.id))return 'review'
 if(evidence.kind==='never-created')return order.status==='pending'&&!order.session?'release-uncreated':'review'
 if(evidence.livemode!==false||evidence.currency!=='gbp'||evidence.amount!==order.total||!/^cs_test_[A-Za-z0-9_]+$/.test(evidence.session)||(order.session!==null&&order.session!==evidence.session))return 'review'
 if(order.status!=='pending')return order.session===evidence.session&&((order.status==='paid'&&evidence.state==='paid')||(order.status==='expired'&&evidence.state==='expired-unpaid'))?'noop':'review'
 if(evidence.state==='paid')return 'confirm'
 if(evidence.state==='expired-unpaid')return 'expire'
 return evidence.state==='open'?'attach':'review'
}
export async function reconcileCheckout(order:Order,lookup:(key:string)=>Promise<Evidence>):Promise<Action>{
 let evidence:Evidence
 try{evidence=await lookup(checkoutKey(order.id))}catch{return 'hold'}
 return recoveryAction(order,evidence)
}
