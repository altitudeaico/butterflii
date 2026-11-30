import {useEffect,useState} from 'react'
import {useAuth} from '../auth/useAuth'
const origin='https://bus-02-integration-candidate-butterflii.olatoyefirm.workers.dev'
type Row={id:string;status:string;total:number;notifications:number}
// Explicit build opt-in; production and artist lenses never mount this component.
export function StagingOrders(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 const allowed=import.meta.env.VITE_STAGING_COMMERCE_ORIGIN===origin&&location.origin===origin&&!loading&&!passwordRecovery&&!!session&&profile?.id===session.user.id&&['super_admin','ops_admin'].includes(profile.role)
 const token=allowed?session?.access_token:undefined
 const [version,setVersion]=useState(0),[result,setResult]=useState<{token:string;rows:Row[]|null}|null>(null)
 useEffect(()=>{
  if(!token)return
  const controller=new AbortController()
  fetch(origin+'/api/staging/orders',{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error('Unavailable')
   const data=await r.json()
   if(data.mode!=='test'||data.notifications!=='dry-run'||!Array.isArray(data.orders)||data.orders.some((o:Row)=>typeof o.id!=='string'||!Number.isSafeInteger(o.total)||o.total<0||!Number.isInteger(o.notifications)||o.notifications<0))throw Error('Invalid response')
   if(!controller.signal.aborted)setResult({token,rows:data.orders})
  }).catch(()=>{if(!controller.signal.aborted)setResult({token,rows:null})})
  return ()=>controller.abort()
 },[token,version])
 if(!allowed||!token)return null
 const current=result?.token===token?result:null
 return <section aria-label="Saved staging orders" className="space-y-3 rounded-xl border p-4">
 <h2 className="font-serif text-2xl">Saved staging orders</h2>
 <p>Stripe test purchases only. Notification records are previews. No customer emails or GHL messages are sent.</p>
 <button onClick={()=>{setResult(null);setVersion(v=>v+1)}}>Refresh saved orders</button>
 {!current?<p role="status">Loading saved test orders…</p>:!current.rows?<p role="alert">Test orders are unavailable. Check your parent access and staging connection.</p>:current.rows.length===0?<p>No saved test orders yet.</p>:<div className="overflow-x-auto"><table className="w-full text-left"><thead><tr>{['Reference','Status','Total','Notification previews'].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{current.rows.map(o=><tr key={o.id}><td>{o.id}</td><td>{o.status}</td><td>{new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(o.total/100)}</td><td>{o.notifications}</td></tr>)}</tbody></table></div>}
 </section>
}
