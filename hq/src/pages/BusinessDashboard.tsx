import {useAuth} from '../auth/useAuth'
import {dashboard} from '../lib/business-dashboard'
export function BusinessDashboard(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 if(loading||passwordRecovery||!session||!profile||profile.id!==session.user.id)return null
 const data=dashboard(profile.role)
 if(!data)return null
 const metric=(label:string,value:string|number)=><div className="rounded-lg border p-3"><dt className="text-sm">{label}</dt><dd className="text-2xl font-semibold">{value}</dd></div>
 return <section aria-label="Business command centre" className="space-y-4 rounded-xl border p-4">
 <h2 className="font-serif text-2xl">{data.kind==='parent'?'Business Command Centre':'My creative progress'}</h2>
 <p className="text-sm">Illustrative demo data only. Not actual business results.</p>
 {data.kind==='parent'&&<><dl className="grid grid-cols-2 gap-3">{metric('Simulated revenue',new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(data.revenuePence/100))}{metric('Simulated orders',data.orders)}{metric('Paid orders',data.paidOrders)}</dl><h3 className="font-semibold">Requires attention</h3><ul>{data.alerts.map(a=><li key={a.label}>{a.label}: {a.count}</li>)}</ul></>}
 <h3 className="font-semibold">Creative progress</h3><dl className="grid grid-cols-2 gap-3">{metric('Artworks created',data.creative.created)}{metric('Awaiting review',data.creative.awaitingReview)}{metric('Approved artworks',data.creative.approved)}</dl>
 {data.kind==='artist'&&<p>Keep creating and experimenting. Every artwork is a chance to learn something new.</p>}
 </section>
}
