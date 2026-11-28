import {useState} from 'react'
import {useAuth} from '../auth/useAuth'
import {alertCounts,completeTask,filteredTasks,type Filter} from '../lib/action-centre'
export function ActionCentre(){
 const {session,profile,loading,passwordRecovery}=useAuth()
 if(loading||passwordRecovery||!session||!profile||profile.id!==session.user.id||!['super_admin','ops_admin'].includes(profile.role))return null
 return <Board key={session.user.id+':'+session.access_token+':'+profile.role} role={profile.role}/>
}
function Board({role}:{role:string}){
 const [completed,setCompleted]=useState<string[]>([])
 const [filter,setFilter]=useState<Filter>('open')
 const visible=filteredTasks(role,completed,filter)
 return <section aria-label="Operational action centre" className="space-y-3 rounded-xl border p-4">
 <h2 className="font-serif text-2xl">Operational action centre</h2><p>Simulation only. Completing a task here does not change an order, artwork or stock. Progress resets when this session closes.</p>
 <h3>Requires attention</h3><ul>{alertCounts(role,completed).map(a=><li key={a.label}>{a.label}: {a.count}</li>)}</ul>
 <label>Task filter <select value={filter} onChange={e=>setFilter(e.target.value as Filter)}><option value="open">Open tasks</option><option value="mine">My responsibilities</option><option value="completed">Completed tasks</option><option value="all">All tasks</option></select></label>
 {!visible.length&&<p role="status">No tasks in this view.</p>}
 <ul className="space-y-2">{visible.map(t=><li key={t.id} className="rounded border p-3"><p>{t.label}</p><p>{['','High','Medium','Routine'][t.priority]} · {t.owner==='super_admin'?'Dad':'Mum'} · {completed.includes(t.id)?'Completed':'Open'}</p>{!completed.includes(t.id)&&<button type="button" onClick={()=>setCompleted(old=>completeTask(role,old,t.id))}>Complete {t.id}</button>}</li>)}</ul>
 </section>
}
