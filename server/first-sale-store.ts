import {startPersistentTestCheckout,type CheckoutStore} from './first-sale-checkout.ts'
// A dedicated server-side SQL connection is injected; never use a browser client or service key here.
export type SqlExecutor=(sql:string,parameters:readonly unknown[])=>Promise<unknown>
export function firstSaleStore(query:SqlExecutor):CheckoutStore{
 return {
 async start(id,items,shipping){return await query('SELECT butterflii.start_first_sale_checkout($1::uuid,$2::jsonb,$3::integer) AS result',[id,JSON.stringify(items),shipping]) as Awaited<ReturnType<CheckoutStore['start']>>},
 async attach(id,event,evidence){const result=await query('SELECT butterflii.reconcile_checkout_draft($1::uuid,$2::text,$3::jsonb) AS result',[id,event,JSON.stringify(evidence)]);if(typeof result!=='string')throw Error('Invalid database response');return result}
 }
}
export function createFirstSaleTestService(query:SqlExecutor,config:{secret:string;origin:string}){
 const store=firstSaleStore(query)
 return (id:string,items:{slug:string;quantity:number}[],shipping:number)=>startPersistentTestCheckout(store,config,id,items,shipping)
}
