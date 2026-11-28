import {useState} from 'react'
import {pillars,socialPlan,transition} from '../lib/social-plan'
export function SocialWorkspace({role}:{role:string}){
 const [posts,setPosts]=useState(()=>socialPlan(role))
 if(role!=='super_admin'&&role!=='ops_admin')return null
 const act=(id:string,action:string)=>setPosts(old=>old.map(p=>p.id===id?transition(role,p,action)??p:p))
 return <section aria-label="Social content calendar" className="space-y-4 rounded-xl border p-4">
 <h3>Social content calendar</h3><p>Fictional dates and captions. No scheduled publishing. All checks are rehearsal only, not actual artwork approval.</p>
 <ul>{pillars.map(p=><li key={p}>{p}</li>)}</ul>
 {posts.map(p=><article key={p.id} className="space-y-2 rounded-lg border p-3"><h4>{p.platform} · <time dateTime={p.date}>{p.date}</time> · {p.pillar}</h4><p>{p.brief}</p><p>{p.caption}</p><p role="status">{p.state} · Privacy {p.privacy?'reviewed':'pending'} · Artwork {p.artwork?'reviewed':'pending'}</p>
 <p>Check for personal details, identifying imagery, unverified claims and actual artwork permission before any future publication.</p>
 {([['review','Submit for review',p.state==='draft'],['privacy','Simulate privacy review',p.state==='review'&&!p.privacy],['artwork','Simulate artwork review',p.state==='review'&&!p.artwork],['approve','Approve rehearsal',p.state==='review'&&p.privacy&&p.artwork],['revise','Request revision',p.state==='review'],['reject','Reject',p.state==='review'],['redraft','Return to draft',p.state==='revision']] as const).map(([action,label,enabled])=><button key={action} type="button" className="m-1 rounded border px-2 py-1" disabled={!enabled} onClick={()=>act(p.id,action)}>{label} {p.id}</button>)}</article>)}
 </section>
}
