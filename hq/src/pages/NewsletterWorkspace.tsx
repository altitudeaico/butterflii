import {useState} from 'react'
import {createNewsletter,subscriberIds,consentText,emailDrafts,draftTransition,parent,type DraftState} from '../lib/newsletter-plan'
export function NewsletterWorkspace({role}:{role:string}){
 const [model]=useState(()=>createNewsletter(role))
 const [id,setId]=useState<string>(subscriberIds[0])
 const [consent,setConsent]=useState(false)
 const [status,setStatus]=useState('')
 const [records,setRecords]=useState(()=>model.list())
 const [drafts,setDrafts]=useState<Record<string,DraftState>>({WELCOME:'draft',COLLECTION:'draft'})
 if(!parent(role))return null
 function act(action:string){const ok=action==='request'?model.request(id,consent):action==='confirm'?model.confirm(id):model.unsubscribe(id);setRecords(model.list());setConsent(false);setStatus(ok?'Simulated change recorded':'Action blocked by consent or lifecycle rules')}
 return <section aria-label="Newsletter rehearsal" className="space-y-3 rounded-xl border p-4"><h3>Newsletter rehearsal</h3><p>Fictional IDs only. No email addresses, network requests or actual messages.</p>
 <label>Demo subscriber <select value={id} onChange={e=>{setId(e.target.value);setConsent(false)}}>{subscriberIds.map(x=><option key={x}>{x}</option>)}</select></label>
 <label className="block"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> {consentText}</label>
 <button type="button" disabled={!consent} onClick={()=>act('request')}>Simulate opt-in</button>{' '}<button type="button" onClick={()=>act('confirm')}>Simulate confirmation</button>{' '}<button type="button" onClick={()=>act('unsubscribe')}>Simulate unsubscribe</button>
 <p role="status">{status}</p><ul>{records.map(r=><li key={r.id}>{r.id}: {r.state} · {r.consentVersion||'No consent'}</li>)}</ul><p>Eligible fictional subscribers: {model.eligible().length}</p>
 {emailDrafts.map(d=><article key={d.id} className="rounded border p-3"><h4>{d.subject}</h4><p>{d.body}</p><p>Draft status: {drafts[d.id]}</p>{['review','approve','reject'].map(a=><button type="button" key={a} disabled={!draftTransition(role,drafts[d.id],a)} onClick={()=>setDrafts(old=>({...old,[d.id]:draftTransition(role,old[d.id],a)??old[d.id]}))}>{a} {d.id}</button>)}</article>)}
 <p>Approval does not send email. Actual sender identity, privacy notice and working unsubscribe link must be verified before launch.</p></section>
}
