import {useState} from 'react'
import {useAuth} from '../auth/useAuth'
import {reset,stock,command,type Destination,type Order} from '../lib/rehearsal'
export function RehearsalWorkspace(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 if(loading||passwordRecovery||!session||!profile||profile.id!==session.user.id||!['super_admin','ops_admin'].includes(profile.role))return null
 return <Board role={profile.role}/>
}
const actions=['pay','cancel','pack','dispatch','deliver','ready','collect','delayed','damaged','missing','retry-delivery','request-return','receive-return','refund-restock','refund-no-stock','refund-cancel','open-care','resolve-care']
function Board({role}:{role:string}){
 const [state,setState]=useState(reset)
 const [basket,setBasket]=useState(''),[destination,setDestination]=useState<Destination>('collection')
 const [view,setView]=useState<'customer'|'hq'>('customer')
 const allowed=(o:Order,a:string)=>command(state,role,'DEMO-EVENT-'+(state.events.length+1),a,o.id)!==state
 const apply=(action:string,id:string)=>setState(s=>command(s,role,'DEMO-EVENT-'+(s.events.length+1),action,id))
 return <section aria-label="Connected business rehearsal" className="space-y-4 rounded-xl border p-4">
 <h2>Connected business rehearsal</h2><p>Fictional records only. External integrations disabled. No real payment or delivery.</p>
 <button type="button" onClick={()=>{setState(reset());setBasket('');setDestination('collection');setView('customer')}}>Reset rehearsal</button>
 <button onClick={()=>setView('customer')}>Customer view</button> <button onClick={()=>setView('hq')}>HQ view</button>
 {view==='customer'?<section aria-label="Customer rehearsal"><h3>Browse fictional artwork</h3>{state.artwork.map(a=><article key={a.id}>{a.name} · £{(a.price/100).toFixed(2)} <button disabled={!stock(state,a.id)||basket===a.id} onClick={()=>setBasket(a.id)}>Add {a.name} to basket</button></article>)}<h3>Basket</h3><p>{basket||'Empty'}</p><button disabled={!basket} onClick={()=>setBasket('')}>Remove basket item</button><label>Delivery option <select value={destination} onChange={e=>setDestination(e.target.value as Destination)}>{['collection','uk-mainland','uk-remote','international'].map(d=><option key={d}>{d}</option>)}</select></label><p>{destination==='collection'?'Free fictional collection':destination==='uk-mainland'?'Hypothetical delivery £5.00':'Quote required — confirmation blocked'}</p><button disabled={!basket||!stock(state,basket)||!['collection','uk-mainland'].includes(destination)} onClick={()=>{setState(s=>command(s,role,'DEMO-EVENT-'+(s.events.length+1),'checkout',basket,destination));setBasket('')}}>Confirm simulated order</button>{state.orders.map(o=><article key={o.id}><h4>{o.id}</h4><p>{o.stage} · {o.payment||'Awaiting mock payment'} · £{((o.amount+(o.delivery??0))/100).toFixed(2)}</p><button disabled={o.stage!=='reserved'||o.payment==='declined'} onClick={()=>apply('decline',o.id)}>Mock decline {o.id}</button><button disabled={o.stage!=='reserved'} onClick={()=>apply('pay',o.id)}>Mock success {o.id}</button><p>Tracking: {o.stage}</p><p>Care: {o.care||'None'} · Issue: {o.issue||'None'}</p>{['cancel','request-return','open-care'].map(a=><button key={a} disabled={!allowed(o,a)} onClick={()=>apply(a,o.id)}>{a} {o.id}</button>)}</article>)}</section>:<><h3>Artwork and inventory</h3>{state.artwork.map(a=><article key={a.id}><p>{a.name} · {a.approved?'Simulated approved':'Not approved'} · Available: {stock(state,a.id)}</p><button disabled={!stock(state,a.id)} onClick={()=>apply('reserve',a.id)}>Reserve {a.name}</button></article>)}
 <h3>Fictional customer</h3><p>{state.customers[0].name}</p>
 <h3>Shared orders</h3>{state.orders.map(o=><article key={o.id}><h4>{o.id}</h4><p>{o.artwork} · {o.customer} · £{(o.amount/100).toFixed(2)}</p><p role="status">{o.stage}</p><p>Care: {o.care||'None'} · Issue: {o.issue||'None'} · Payment: {o.payment||'Pending'}</p>{actions.map(action=><button key={action} disabled={!allowed(o,action)} onClick={()=>apply(action,o.id)}>{action} {o.id}</button>)}</article>)}
 </>}
 <p>Accepted simulated events: {state.events.length}</p>
 </section>
}
