import {PersistentFulfilment,type SimulationTransport} from './PersistentFulfilment'
import {useState} from 'react'
import {useAuth} from '../auth/useAuth'
import {advance,createFulfilment,checklist} from '../../../server/fulfilment-draft'
type Actor=Parameters<typeof advance>[1]
type Command=Parameters<typeof advance>[2]
const labels={condition_checked:'Artwork condition checked',protected:'Protective packaging fitted',label_checked:'Order label checked'}
export function FulfilmentWorkspace({transport}:{transport?:SimulationTransport}={}){
 return transport?<PersistentFulfilment transport={transport}/>:<LocalFulfilment/>
}
function LocalFulfilment(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 if(loading||passwordRecovery||!session||!profile||profile.id!==session.user.id||(profile.role!=='super_admin'&&profile.role!=='ops_admin'))return null
 return <FulfilmentBoard key={session.user.id+':'+session.access_token+':'+profile.role} actor={{id:profile.id,role:profile.role}}/>
}
export function FulfilmentBoard({actor}:{actor:Actor}){
 const [orders,setOrders]=useState(()=>[createFulfilment({id:'DEMO-001',status:'paid',simulated:true},'delivery'),createFulfilment({id:'DEMO-002',status:'paid',simulated:true},'collection')])
 const [selected,setSelected]=useState('DEMO-001')
 const [tracking,setTracking]=useState('')
 const [error,setError]=useState('')
 const f=orders.find(o=>o.id===selected)!
 if(actor.role!=='super_admin'&&actor.role!=='ops_admin')return null
 function apply(action:Command['action'],extra:Partial<Command>={}){
  try{
   const next=advance(f,actor,{id:f.id+'-'+f.version,version:f.version,action,...extra})
   setOrders(old=>old.map(o=>o.id===f.id&&o.version===f.version?next:o));setError('')
  }catch(e){setError(e instanceof Error?e.message:'Action rejected')}
 }
 const button=(label:string,action:Command['action'],disabled:boolean,extra:Partial<Command>={})=><button type="button" className="rounded border px-3 py-2 disabled:opacity-40" disabled={disabled} onClick={()=>apply(action,extra)}>{label}</button>
 return <section aria-label="Simulated fulfilment" className="space-y-4 rounded-xl border p-4">
 <h2 className="font-serif text-2xl">Order fulfilment</h2><p>Simulation only. No real orders or messages. Changes reset when this workspace closes.</p>
 <label>Simulated order <select value={selected} onChange={e=>{setSelected(e.target.value);setTracking('');setError('')}}>{orders.map(o=><option key={o.id} value={o.id}>{o.id} ({o.mode})</option>)}</select></label>
 <p role="status">Status: {f.stage.replaceAll('_',' ')}</p>
 <fieldset className="space-y-2"><legend>Packing checklist</legend>{checklist.map(check=><label className="block" key={check}><input type="checkbox" checked={f.checks.includes(check)} disabled={f.stage!=='preparing'||f.checks.includes(check)} onChange={()=>apply('check',{check})}/> {labels[check]}</label>)}</fieldset>
 <div className="flex flex-wrap gap-2">{button('Mark packed','pack',f.stage!=='preparing'||f.checks.length!==checklist.length)}{button('Parent approve','approve',f.stage!=='packed')}</div>
 {f.mode==='delivery'?<div className="space-y-2"><label>Simulated tracking reference <input className="border" value={tracking} placeholder="DEMO-TRACK" disabled={f.stage!=='approved'} onChange={e=>setTracking(e.target.value)}/></label>{button('Confirm dispatch','dispatch',f.stage!=='approved'||!/^DEMO-[A-Z0-9-]{1,60}$/.test(tracking),{tracking})}{f.tracking&&<p>Tracking: {f.tracking}</p>}</div>:button('Ready for collection','ready_collection',f.stage!=='approved')}
 {button(f.mode==='delivery'?'Confirm delivered':'Confirm collected','complete',!['dispatched','awaiting_collection'].includes(f.stage))}
 {error&&<p role="alert">{error}</p>}
 <h3 className="font-semibold">Audit history</h3><ol>{f.events.map(e=><li key={e.id}>{e.action.replaceAll('_',' ')} · Parent action</li>)}</ol>
 <h3 className="font-semibold">Notification previews (not sent)</h3><ul>{f.notifications.map(n=><li key={n.id}>{n.kind==='dispatch'?'Your simulated order has been dispatched.':n.kind==='ready_collection'?'Your simulated order is ready for collection.':'Your simulated order is complete.'}</li>)}</ul>
 </section>
}
