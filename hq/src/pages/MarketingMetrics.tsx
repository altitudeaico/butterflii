import {useState} from 'react'
import {report,fixtures,channels,campaigns,planLink} from '../lib/marketing-metrics'
const pct=(n:number|null)=>n===null?'Not available':(n*100).toFixed(2)+'%'
const money=(n:number|null)=>n===null?'Not available':'£'+(n/100).toFixed(2)
export function MarketingMetrics({role}:{role:string}){
 const [start,setStart]=useState('2027-01-01'),[end,setEnd]=useState('2027-01-31'),[channel,setChannel]=useState('instagram'),[campaign,setCampaign]=useState('summer')
 const r=report(role,fixtures,start,end)
 if(role!=='super_admin'&&role!=='ops_admin')return null
 return <section aria-label="Simulated marketing performance" className="space-y-3 rounded-xl border p-4"><h3>Marketing performance rehearsal</h3><p>Fictional aggregate data only. Costs are hypothetical, not actual spend. No visitor tracking or artist targets.</p><label>From <input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>To <input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label>
 {r?<><p role="status">Visits {r.total.visits} · Enquiries {r.total.enquiries} · Conversion {pct(r.total.conversion)} · New subscribers {r.total.subscribers} · Email click rate {pct(r.total.clickRate)} · Hypothetical cost {money(r.total.cost)} · Cost per enquiry {money(r.total.costPerEnquiry)}</p><p>Invalid rows {r.invalid} · Duplicate IDs excluded {r.duplicates}</p><h4>By channel</h4><ul>{r.channels.map(c=><li key={c.channel}>{c.channel}: {c.visits} visits, {c.enquiries} enquiries, {pct(c.conversion)}, {money(c.costPerEnquiry)} per enquiry</li>)}</ul><h4>By campaign</h4><ul>{r.campaigns.map(c=><li key={c.campaign}>{c.campaign}: {c.visits} visits, {c.enquiries} enquiries, {pct(c.conversion)}</li>)}</ul></>:<p role="alert">Choose a valid date range.</p>}
 <h4>Draft UTM link</h4><label>Channel <select value={channel} onChange={e=>setChannel(e.target.value)}>{channels.filter(c=>c!=='unattributed').map(c=><option key={c}>{c}</option>)}</select></label><label>Campaign <select value={campaign} onChange={e=>setCampaign(e.target.value)}>{campaigns.filter(c=>c!=='unattributed').map(c=><option key={c}>{c}</option>)}</select></label><p className="break-all">{planLink(role,channel,campaign)}</p><p>Planning text only; no link navigation or tracking.</p></section>
}
