import { beginProtectedOperation, withUpdateLock } from '../lib/hq-update'
import { useEffect, useRef, useState } from 'react'
import { checkDiagnosticsAvailability, requestPaymentDiagnostics } from '../lib/payment-diagnostics-auth'
import { createPermissionGuard } from '../lib/diagnostics-availability'
import { availabilityFeedback, executionFeedback, type AvailabilityState } from '../lib/diagnostics-feedback'
import { useAuth } from '../auth/useAuth'

export function PaymentDiagnostics() {
  const { session, profile, loading, passwordRecovery } = useAuth()
  const busy = useRef(false)
  const [status, setStatus] = useState('No test executed from this panel.')
  const parentId = !loading && !passwordRecovery && session && profile && profile.id === session.user.id &&
    ['super_admin','ops_admin'].includes(profile.role) ? profile.id : null
  const [availability,setAvailability] = useState<{id:string;expiry:number;ticket:number;runId:string}|null>(null)
  const [attempted,setAttempted] = useState(false)
  const checking = useRef(false)
  const [feedback,setFeedback] = useState<AvailabilityState>('idle')
  const [isChecking,setIsChecking] = useState(false)
  const guard = useRef(createPermissionGuard()).current
  const identity = useRef(session?.access_token)
  if(identity.current!==session?.access_token){identity.current=session?.access_token;guard.invalidate()}
  const currentParent = useRef(parentId)
  if(currentParent.current!==parentId){currentParent.current=parentId;guard.invalidate()}
  useEffect(()=>{
    setAvailability(null)
    setFeedback('idle')
    if(!parentId)return
    const clear=()=>{guard.invalidate();setAvailability(null);setFeedback('revoked')}
    window.addEventListener('blur',clear)
    document.addEventListener('visibilitychange',clear)
    const timer=setInterval(()=>setAvailability(v=>v&&v.expiry>Date.now()?v:null),1000)
    return ()=>{guard.invalidate();clearInterval(timer);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear)}
  },[parentId,session?.access_token,guard])
  async function refreshAvailability(){
    if(!parentId||checking.current||busy.current||attempted)return
    if(document.visibilityState!=='visible'||!document.hasFocus())return
    const ticket=guard.begin()
    const finish=beginProtectedOperation()
    checking.current=true
    setIsChecking(true)
    setFeedback('checking')
    setAvailability(null)
    try{
      const verified=await withUpdateLock('shared',()=>checkDiagnosticsAvailability(parentId))
      if(!guard.valid(ticket)||currentParent.current!==parentId||document.visibilityState!=='visible'||!document.hasFocus())return
      if(verified!==null&&verified.expiresAt>Date.now()){
        setAvailability({id:parentId,ticket,runId:verified.runId,expiry:Math.min(verified.expiresAt,Date.now()+15000)})
        setFeedback('ready')
      }else setFeedback('unavailable')
    }catch{if(guard.valid(ticket))setFeedback('unavailable')}finally{checking.current=false;setIsChecking(false);finish()}
  }
  const executionEnabled = !!parentId && availability?.id===parentId && guard.valid(availability.ticket) && availability.expiry>Date.now() && !attempted

  async function runDiagnostics() {
    if (!executionEnabled || busy.current || loading || passwordRecovery || !session || !profile ||
        profile.id !== session.user.id || !['super_admin', 'ops_admin'].includes(profile.role)) return
    if(!availability)return
    const {ticket,expiry,runId}=availability
    const permitted=()=>guard.valid(ticket)&&currentParent.current===parentId&&Date.now()<expiry&&document.visibilityState==='visible'&&document.hasFocus()
    if(!permitted())return
    const finish=beginProtectedOperation()
    busy.current = true
    setAttempted(true)
    setAvailability(null)
    setStatus('Checking sandbox connectivity…')
    try {
      const result = await withUpdateLock('shared',()=>requestPaymentDiagnostics(profile.id,permitted,runId))
      setStatus(executionFeedback(result?.status ?? 'disabled'))
    } catch {
      setStatus('Test not verified. Stop and reconcile before another attempt.')
    } finally {
      busy.current = false
      finish()
    }
  }
  if (loading || passwordRecovery || !session || !profile ||
      profile.id !== session.user.id ||
      !['super_admin', 'ops_admin'].includes(profile.role)) return null

  return (
    <section aria-labelledby="payment-diagnostics-heading" className="rounded-2xl bg-white p-5 space-y-4">
      <h2 id="payment-diagnostics-heading" className="font-serif text-2xl">Payment diagnostics</h2>
      <p className="text-sm text-brand-dark/70">Parents only. Sandbox connectivity testing. No real payments or stock changes.</p>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3"><dt>Environment</dt><dd className="font-semibold">Sandbox</dd></div>
        <div className="flex justify-between gap-3"><dt>Customer checkout</dt><dd>Disabled</dd></div>
        <div className="flex justify-between gap-3"><dt>Parent session</dt><dd>Authenticated</dd></div>
        <div className="flex justify-between gap-3"><dt>Diagnostics execution</dt><dd>{executionEnabled ? 'Available for explicit test' : 'Not enabled'}</dd></div>
      </dl>
      <div className="rounded-xl border p-4 space-y-2">
        <h3 className="font-semibold">Connectivity test</h3>
        <p className="text-sm">Fictional product £10.00 + delivery £3.50</p>
        <p className="text-xl font-semibold">£13.50 GBP</p>
        <button type="button" disabled={attempted||isChecking} onClick={refreshAvailability} className="rounded border px-4 py-2">{isChecking ? 'Checking availability…' : 'Check sandbox availability'}</button>
        <button type="button" disabled={!executionEnabled} onClick={runDiagnostics} className="rounded bg-brand-purple text-white px-4 py-2 disabled:opacity-50 disabled:cursor-not-allowed">Run Stripe connectivity test</button>
        <p className="text-sm text-brand-dark/70">Check availability first. Permission expires after 15 seconds or when the window closes. No automatic test is executed.</p>
      </div>
      {!attempted && <p role="status" className="text-sm">{availabilityFeedback(feedback,executionEnabled)}</p>}
      <p role="status" className="text-sm">{status}</p>
    </section>
  )
}
