export type OrderPreview={id:string;status:'pending'|'paid'|'cancelled'|'expired';total:number;reconciliation:'ready'|'leased'|'done'|'review';attempts:number}
export const canViewOrders=(role:unknown)=>role==='super_admin'||role==='ops_admin'
export const simulatedOrders:readonly OrderPreview[]=[
{id:'DEMO-001',status:'paid',total:1500,reconciliation:'done',attempts:1},
{id:'DEMO-002',status:'pending',total:2800,reconciliation:'ready',attempts:2},
{id:'DEMO-003',status:'pending',total:1400,reconciliation:'review',attempts:5},
{id:'DEMO-004',status:'expired',total:1500,reconciliation:'done',attempts:1},
{id:'DEMO-005',status:'cancelled',total:2900,reconciliation:'done',attempts:0},
{id:'DEMO-006',status:'pending',total:1400,reconciliation:'leased',attempts:1}]
export function filterOrders(role:unknown,status:string,reconciliation:string){
return canViewOrders(role)?simulatedOrders.filter(o=>(status==='all'||o.status===status)&&(reconciliation==='all'||o.reconciliation===reconciliation)):[]
}

export function summariseOrders(orders:readonly OrderPreview[]){return {total:orders.length,paidPence:orders.filter(o=>o.status==='paid').reduce((sum,o)=>sum+o.total,0),pending:orders.filter(o=>o.status==='pending').length,review:orders.filter(o=>o.reconciliation==='review').length}}
