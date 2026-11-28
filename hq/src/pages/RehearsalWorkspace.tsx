import {useState} from 'react'
import {useAuth} from '../auth/useAuth'
import {reset,stock,command} from '../lib/rehearsal'
export function RehearsalWorkspace(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 if(loading||passwordRecovery||!session||!profile||profile.id!==session.user.id||!['super_admin','ops_admin'].includes(profile.role))return null
 return <Board role={profile.role}/>
}
function Board({role}:{role:string}){
 const [state,setState]=useState(reset)
 const apply=(action:string,id:string)=>setState(s=>command(s,role,'DEMO-EVENT-'+(s.events.length+1),action,id))
 return <section aria-label="Connected business rehearsal" className="space-y-4 rounded-xl border p-4">
 <h2>Connected business rehearsal</h2><p>Fictional records only. External integrations disabled. No real payment or delivery.</p>
 <button type="button" onClick={()=>setState(reset())}>Reset rehearsal</button>
 <h3>Artwork and inventory</h3>{state.artwork.map(a=><article key={a.id}><p>{a.name} · {a.approved?'Simulated approved':'Not approved'} · Available: {stock(state,a.id)}</p><button disabled={!stock(state,a.id)} onClick={()=>apply('reserve',a.id)}>Reserve {a.name}</button></article>)}
 <h3>Fictional customer</h3><p>{state.customers[0].name}</p>
 <h3>Shared orders</h3>{state.orders.map(o=><article key={o.id}><h4>{o.id}</h4><p>{o.artwork} · {o.customer} · £{(o.amount/100).toFixed(2)}</p><p role="status">{o.stage}</p>{[['pay','reserved'],['cancel','reserved'],['pack','paid'],['dispatch','packed'],['deliver','dispatched']].map(([action,stage])=><button key={action} disabled={o.stage!==stage} onClick={()=>apply(action,o.id)}>{action} {o.id}</button>)}</article>)}
 <p>Accepted simulated events: {state.events.length}</p>
 </section>
}
