import { MarketingMetrics } from './MarketingMetrics'
import { CollectionWorkspace } from './CollectionWorkspace'
import { NewsletterWorkspace } from './NewsletterWorkspace'
import { SocialWorkspace } from './SocialWorkspace'
import { useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { advance, audiences, marketingPlan, parent } from '../lib/marketing-plan'
export function MarketingWorkspace(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 if(loading||passwordRecovery||!session||!profile||profile.id!==session.user.id||!parent(profile.role))return null
 return <Board key={session.user.id+':'+session.access_token+':'+profile.role} role={profile.role}/>
}
function Board({role}:{role:string}){
 const [campaigns,setCampaigns]=useState(()=>marketingPlan(role))
 return <section aria-label="Marketing planning" className="space-y-4 rounded-xl border p-4">
 <h2 className="font-serif text-2xl">Marketing planning</h2>
 <p>Fictional planning only. No publishing, spending, tracking or customer contact. Approval is a rehearsal, not permission to launch.</p>
 <h3 className="font-semibold">Audience hypotheses</h3>
 <ul>{audiences.map(a=><li key={a.id}>{a.name}: {a.need}</li>)}</ul>
 <h3 className="font-semibold">Example campaigns</h3>
 {campaigns.map(c=><article key={c.id} className="space-y-2 rounded-lg border p-3"><h4>{c.title}</h4><p>{c.channel} · {c.message}</p><p role="status">{c.state}</p><button type="button" disabled={c.state!=='draft'} onClick={()=>setCampaigns(old=>old.map(x=>x.id===c.id?advance(role,x,'review')??x:x))}>Review {c.id}</button>{' '}<button type="button" disabled={c.state!=='review'} onClick={()=>setCampaigns(old=>old.map(x=>x.id===c.id?advance(role,x,'approve')??x:x))}>Approve rehearsal {c.id}</button></article>)}
 <p>Keep artwork at the centre. No personal details, child-directed targeting, sales targets for the artist or unverified product claims.</p>
 <SocialWorkspace role={role}/>
 <NewsletterWorkspace role={role}/>
 <CollectionWorkspace role={role}/>
 <MarketingMetrics role={role}/>
 </section>
}
