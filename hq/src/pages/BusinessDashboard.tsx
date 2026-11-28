import {financialReport} from '../lib/financial-report'
import {useAuth} from '../auth/useAuth'
import {dashboard} from '../lib/business-dashboard'
export function BusinessDashboard(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 if(loading||passwordRecovery||!session||!profile||profile.id!==session.user.id)return null
 const data=dashboard(profile.role)
 if(!data)return null
 const finance=financialReport(profile.role)
 const money=(p:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(p/100)
 const metric=(label:string,value:string|number)=><div className="rounded-lg border p-3"><dt className="text-sm">{label}</dt><dd className="text-2xl font-semibold">{value}</dd></div>
 return <section aria-label="Business command centre" className="space-y-4 rounded-xl border p-4">
 <h2 className="font-serif text-2xl">{data.kind==='parent'?'Business Command Centre':'My creative progress'}</h2>
 <p className="text-sm">Illustrative demo data only. Not actual business results.</p>
 {data.kind==='parent'&&<><dl className="grid grid-cols-2 gap-3">{metric('Simulated revenue',new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(data.revenuePence/100))}{metric('Simulated orders',data.orders)}{metric('Paid orders',data.paidOrders)}</dl><h3 className="font-semibold">Requires attention</h3><ul>{data.alerts.map(a=><li key={a.label}>{a.label}: {a.count}</li>)}</ul></>}
 {finance&&<section aria-label="Simulated financial reporting" className="space-y-3">
 <h3 className="font-semibold">Financial performance</h3>
 <p className="text-sm">Demo only. Contribution excludes overheads and tax; it is not net profit.</p>
 <dl className="grid grid-cols-2 gap-3">{metric('Gross paid sales',money(finance.gross))}{metric('Refunds',money(finance.refunds))}{metric('Net sales',money(finance.net))}{metric('Product costs',money(finance.productCost))}{metric('Packaging',money(finance.packaging))}{metric('Delivery',money(finance.delivery))}{metric('Payment fees',money(finance.fees))}{metric('Contribution',money(finance.contribution))}{metric('Contribution margin',finance.margin===null?'Not applicable':finance.margin.toFixed(1)+'%')}</dl>
 <h4 className="font-semibold">Product profitability</h4><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Product','Net sales','Direct costs','Contribution','Margin'].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>{finance.products.map(p=><tr key={p.product}><th scope="row">{p.product}</th><td>{money(p.net)}</td><td>{money(p.costs)}</td><td>{money(p.contribution)}</td><td>{p.margin===null?'—':p.margin.toFixed(1)+'%'}</td></tr>)}</tbody></table></div>
 </section>}
 <h3 className="font-semibold">Creative progress</h3><dl className="grid grid-cols-2 gap-3">{metric('Artworks created',data.creative.created)}{metric('Awaiting review',data.creative.awaitingReview)}{metric('Approved artworks',data.creative.approved)}</dl>
 {data.kind==='artist'&&<p>Keep creating and experimenting. Every artwork is a chance to learn something new.</p>}
 </section>
}
