import {useEffect,useRef,useState} from 'react'
import {useAuth} from '../auth/useAuth'
type Event={event_id:string;actor:string;action:string;detail:string|null;version:number}
type Order={id:string;mode:string;stage:string;version:number;checks:string[];tracking:string|null;exception_reason:string|null;events:Event[]}
export type SimulationTransport=(token:string,command?:{orderId:string;eventId:string;version:number;action:string;detail?:string},signal?:AbortSignal)=>Promise<{status:number;orders?:Order[]}>
export function PersistentFulfilment({transport}:{transport:SimulationTransport}){
 const {session,profile,loading,passwordRecovery}=useAuth()
 if(loading||passwordRecovery||!session||!profile||profile.id!==session.user.id||!['super_admin','ops_admin'].includes(profile.role))return null
 return <Board key={session.user.id+':'+session.access_token+':'+profile.role} token={session.access_token} transport={transport}/>
}
function Board({token,transport}:{token:string;transport:SimulationTransport}){
 const [orders,setOrders]=useState<Order[]>([])
 const [selected,setSelected]=useState('')
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(true)
 const [tracking,setTracking]=useState('')
 const current=useRef<AbortController|null>(null)
 useEffect(()=>{
  const controller=new AbortController()
  current.current=controller
  let active=true
  transport(token,undefined,controller.signal).then(r=>{if(active){if(r.status===200&&r.orders)setOrders(r.orders);else setMessage('Simulation unavailable')}}).catch(()=>{if(active)setMessage('Simulation unavailable')}).finally(()=>{if(active)setBusy(false)})
  return()=>{active=false;controller.abort();if(current.current===controller)current.current=null}
 },[token,transport])
 const order=orders.find(o=>o.id===selected)||orders[0]
 async function act(action:string,detail?:string){
  const controller=current.current
  if(!order||busy||!controller||controller.signal.aborted)return
  setBusy(true);setMessage('')
  try{
   const r=await transport(token,{orderId:order.id,eventId:crypto.randomUUID(),version:order.version,action,detail},controller.signal)
   if(controller.signal.aborted)return
   if((r.status===200||r.status===409)&&r.orders)setOrders(r.orders)
   if(r.status===409)setMessage('Order changed by another parent. Latest state loaded; review before retrying.')
   else if(r.status===401||r.status===403){setOrders([]);setMessage('Session not authorised')}
   else if(r.status!==200)setMessage('Action rejected')
  }catch{if(!controller.signal.aborted)setMessage('Simulation unavailable')}finally{if(!controller.signal.aborted)setBusy(false)}
 }
 const button=(label:string,action:string,enabled:boolean,detail?:string)=><button type="button" disabled={busy||!enabled} onClick={()=>void act(action,detail)}>{label}</button>
 return <section aria-label="Persistent simulated fulfilment"><h2>Persistent fulfilment simulation</h2><p>No real orders or notifications.</p>{message&&<p role="alert">{message}</p>}{order&&<>
 <label>Order <select value={order.id} onChange={e=>{setSelected(e.target.value);setTracking('');setMessage('')}}>{orders.map(o=><option key={o.id}>{o.id}</option>)}</select></label>
 <p role="status">Status: {order.stage}</p><p>Version: {order.version}</p>
 {['condition_checked','protected','label_checked'].map(c=><label key={c}><input type="checkbox" checked={order.checks.includes(c)} disabled={busy||order.stage!=='preparing'||order.checks.includes(c)} onChange={()=>void act('check',c)}/>{c}</label>)}
 {button('Mark packed','pack',order.stage==='preparing'&&order.checks.length===3)}
 {button('Parent approve','approve',order.stage==='packed')}
 {order.mode==='delivery'?<><label>Tracking <input value={tracking} onChange={e=>setTracking(e.target.value)}/></label>{button('Dispatch','dispatch',order.stage==='approved'&&/^DEMO-[A-Z0-9-]{1,60}$/.test(tracking),tracking)}</>:button('Ready for collection','ready_collection',order.stage==='approved')}
 {button('Complete','complete',['dispatched','awaiting_collection'].includes(order.stage))}
 {button('Report damage','exception',['preparing','packed','approved','dispatched','awaiting_collection'].includes(order.stage),'damaged')}
 {button('Failed delivery','exception',order.stage==='dispatched','failed_delivery')}
 {button('Missed collection','exception',order.stage==='awaiting_collection','missed_collection')}
 {order.exception_reason&&<p>Exception: {order.exception_reason}</p>}
 {button('Resolve and repack','resolve',order.stage==='exception','repack')}
 <h3>Audit history</h3><ol>{order.events.map(e=><li key={e.event_id}>{e.version}: {e.action} · {e.actor}{e.detail?' · '+e.detail:''}</li>)}</ol>
 <h3>Notification previews (not sent)</h3><ul>{order.events.filter(e=>['dispatch','ready_collection','complete'].includes(e.action)).map(e=><li key={e.event_id}>{e.action} · simulated</li>)}</ul>
 </>}</section>
}
