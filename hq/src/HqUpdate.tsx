import {useEffect,useState} from 'react'
import {canApplyUpdate,protectedOperationActive,withUpdateLock,activateWaitingWorker} from './lib/hq-update'
declare const __HQ_RELEASE__:string
let ready=false
let notify:()=>void=()=>{}
let registration:ServiceWorkerRegistration|undefined
// Register directly: Workbox's window helper can reload other controlled tabs.
function announce(){ready=true;notify()}
if('serviceWorker' in navigator && import.meta.env.PROD){
 const initiallyControlled=!!navigator.serviceWorker.controller
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(initiallyControlled)announce()})
 void navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js').then(r=>{
  registration=r
  const inspect=()=>{if(r.waiting&&navigator.serviceWorker.controller)announce()}
  const watch=()=>{const worker=r.installing;worker?.addEventListener('statechange',inspect);inspect()}
  r.addEventListener('updatefound',watch);watch()
 }).catch(()=>{})
}
export function HqUpdate(){
 const [available,setAvailable]=useState(ready)
 const [dismissed,setDismissed]=useState(false)
 const [message,setMessage]=useState('')
 useEffect(()=>{
  notify=()=>{setAvailable(true);setDismissed(false)}
  if(ready)setAvailable(true)
  const check=()=>{if(document.visibilityState==='visible')void registration?.update().catch(()=>{})}
  window.addEventListener('focus',check)
  const timer=window.setInterval(check,60000)
  return ()=>{notify=()=>{};window.removeEventListener('focus',check);window.clearInterval(timer)}
 },[])
 async function apply(){
  if(protectedOperationActive()){setMessage('An operation is in progress. Finish it before updating.');return}
  const confirmed=window.confirm('Save any unfinished work and close other HQ tabs before updating. Reload HQ now?')
  if(!canApplyUpdate(ready,confirmed,protectedOperationActive()))return
  try{const applied=await withUpdateLock('exclusive',async()=>{if(protectedOperationActive())return false;const waiting=registration?.waiting;if(!waiting){location.reload();await new Promise<void>(()=>{});return true}await activateWaitingWorker(waiting);return true});if(!applied)setMessage('Another HQ tab is busy, or safe update locking is unavailable. Close other tabs and try again.')}catch{setMessage('Update failed. Keep working and try again later.')}
 }
 return <aside className="px-4 py-2 text-sm" aria-label="HQ release">
  <p>HQ version {__HQ_RELEASE__}</p>
  {available&&!dismissed&&<div role="status" className="rounded border p-3 space-y-2">
   <p>A new version of Butterflii HQ is available. Save unfinished work before updating.</p>
   <button type="button" onClick={apply} className="rounded border px-3 py-1">Update now</button>{' '}
   <button type="button" onClick={()=>setDismissed(true)} className="rounded border px-3 py-1">Later</button>
   {message&&<p>{message}</p>}
  </div>}
  {available&&dismissed&&<button type="button" onClick={()=>setDismissed(false)}>Show available update</button>}
 </aside>
}
