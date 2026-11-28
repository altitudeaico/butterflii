const orders=[{pence:2500,status:'paid'},{pence:4000,status:'paid'},{pence:1500,status:'paid'},{pence:5500,status:'paid'},{pence:3500,status:'paid'},{pence:5000,status:'paid'},{pence:2500,status:'paid'},{pence:2000,status:'pending'},{pence:3000,status:'cancelled'}] as const
const creative={created:8,awaitingReview:4,approved:3}
export function dashboard(role:string){
 if(role==='artist')return {kind:'artist' as const,creative:{...creative}}
 if(role!=='super_admin'&&role!=='ops_admin')return null
 return {kind:'parent' as const,creative:{...creative},revenuePence:orders.filter(o=>o.status==='paid').reduce((s,o)=>s+o.pence,0),paidOrders:orders.filter(o=>o.status==='paid').length,orders:orders.length,alerts:[{label:'Artwork awaiting review',count:creative.awaitingReview},{label:'Orders awaiting packing',count:3},{label:'Parent approvals required',count:3},{label:'Fulfilment exceptions',count:2}]}
}
