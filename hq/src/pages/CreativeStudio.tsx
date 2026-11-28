import {useState} from 'react'
import {useAuth} from '../auth/useAuth'
import {creativeStudio,chooseGoal} from '../lib/creative-studio'
export function CreativeStudio(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 if(loading||passwordRecovery||!session||!profile||profile.id!==session.user.id||!creativeStudio(profile.role))return null
 return <Studio key={session.user.id+':'+session.access_token+':'+profile.role} role={profile.role}/>
}
function Studio({role}:{role:string}){
 const [goal,setGoal]=useState<string|null>(null)
 const data=creativeStudio(role)
 if(!data)return null
 return <section aria-label="Creative studio" className="space-y-4 rounded-xl border p-4">
 <h2 className="font-serif text-2xl">My creative journey</h2><p>Example artwork and example parent feedback only. Create at your own pace, whenever you feel inspired.</p>
 <dl className="grid grid-cols-3 gap-2">{[['Created',data.progress.created],['Ready for feedback',data.progress.awaitingReview],['Approved',data.progress.approved]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
 <h3>My portfolio</h3><ul>{data.artworks.map(a=><li key={a.id}>{a.title} · {a.stage==='review'?'Ready for feedback':a.stage==='approved'?'Approved':'Work in progress'}</li>)}</ul>
 <h3>Celebrate creativity</h3><ul>{data.achievements.filter(a=>a.earned).map(a=><li key={a.title}><strong>{a.title}</strong> — {a.description}</li>)}</ul>
 <h3>Example encouragement from Mum and Dad</h3>{data.feedback.map(f=><blockquote key={f.artwork}>{f.message}<footer>{f.from} · {f.artwork} (example)</footer></blockquote>)}
 <h3>Ideas to explore</h3><p>Optional ideas, not targets. You can change your mind or take a break.</p>
 {role==='artist'?<><label>Choose an idea <select value={goal??''} onChange={e=>setGoal(chooseGoal(role,e.target.value))}><option value="">No goal for now</option>{data.goals.map(g=><option key={g}>{g}</option>)}</select></label>{goal&&<p>My idea: {goal}</p>}<p>Ideas reset when this session closes.</p></>:<ul>{data.goals.map(g=><li key={g}>{g}</li>)}</ul>}
 <h3>Portfolio milestones</h3><ul>{data.milestones.filter(m=>m.reached).map(m=><li key={m.title}>{m.title}</li>)}</ul>
 </section>
}
