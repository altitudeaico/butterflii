import {useState} from 'react'
import {useAuth} from '../auth/useAuth'
import {canViewOrders,filterOrders,summariseOrders} from '../lib/order-preview'
export function OrderPreview(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 const [status,setStatus]=useState('all')
 const [reconciliation,setReconciliation]=useState('all')
 if(loading||passwordRecovery||!session||profile?.id!==session.user.id||!canViewOrders(profile?.role))return null
 const orders=filterOrders(profile?.role,status,reconciliation)
 const summary=summariseOrders(filterOrders(profile?.role,'all','all'))
 return <section className="space-y-4 rounded-xl border p-4" aria-label="Simulated orders">
 <h2 className="font-serif text-2xl">Orders and reconciliation</h2>
 <p className="text-sm">Simulated data only. Read-only preview. Customer checkout is disabled.</p>
 <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Total orders',summary.total],['Paid revenue',new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(summary.paidPence/100)],['Pending',summary.pending],['Manual review',summary.review]].map(([label,value])=><div key={label} className="rounded border p-3"><dt className="text-xs">{label}</dt><dd className="text-xl font-semibold">{value}</dd></div>)}</dl>
 <div className="flex flex-wrap gap-4">
 <label>Order status <select value={status} onChange={e=>setStatus(e.target.value)}>{['all','pending','paid','cancelled','expired'].map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Reconciliation <select value={reconciliation} onChange={e=>setReconciliation(e.target.value)}>{['all','ready','leased','done','review'].map(s=><option key={s}>{s}</option>)}</select></label>
 </div>
 <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Order','Status','Total','Reconciliation','Attempts'].map(h=><th key={h} scope="col" className="p-2">{h}</th>)}</tr></thead><tbody>{orders.map(o=><tr key={o.id} className="border-t"><td className="p-2">{o.id}</td><td>{o.status}</td><td>{new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(o.total/100)}</td><td><span className={o.reconciliation==='review'?'font-semibold text-red-700':'font-medium'}>{({ready:'Waiting to retry',leased:'Processing',done:'Complete',review:'Manual review'})[o.reconciliation]}</span></td><td>{o.attempts}</td></tr>)}</tbody></table></div>
 {orders.length===0&&<p role="status">No matching simulated orders.</p>}
 </section>
}
