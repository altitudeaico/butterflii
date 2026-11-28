import {useState} from 'react'
import {themes,plans,transition,eligible,gates,ready,parent} from '../lib/collection-plan'
import {catalogue} from '../lib/collection-catalogue'
export function CollectionWorkspace({role}:{role:string}){
 const [campaigns,setCampaigns]=useState(()=>plans(role))
 if(!parent(role))return null
 const act=(id:string,action:string,value='')=>setCampaigns(old=>old.map(c=>c.id===id?transition(role,c,catalogue,action,value)??c:c))
 return <section aria-label="Collection campaign rehearsal" className="space-y-3 rounded-xl border p-4"><h3>Collection campaign rehearsal</h3><p>Theme proposals only. No launch date, publishing or sending. Artwork approval is separate and cannot be granted here.</p>
 {campaigns.map(c=>{const t=themes.find(t=>t.id===c.id)!;return <article key={c.id} className="space-y-2 rounded border p-3"><h4>{t.name}</h4><p>{t.brief}</p><p>Social draft: {t.social}</p><p>Newsletter draft: {t.newsletter}</p><p role="status">{c.state} · {c.selected.length} selected · {ready(c,catalogue)?'Rehearsal gates met':'Not ready'}</p>
 {catalogue.filter(a=>t.slugs.some(s=>s===a.slug)).map(a=><div key={a.slug}>{a.name} · {a.status} <button type="button" disabled={c.state!=='draft'||!eligible(catalogue,a.slug)||c.selected.includes(a.slug)} onClick={()=>act(c.id,'select',a.slug)}>Select</button><button type="button" disabled={c.state!=='draft'||!c.selected.includes(a.slug)} onClick={()=>act(c.id,'remove',a.slug)}>Remove</button></div>)}
 {gates.map(g=><label key={g} className="block"><input type="checkbox" checked={c.checks.includes(g)} disabled={c.state!=='review'||c.checks.includes(g)} onChange={()=>act(c.id,'check',g)}/> Simulate {g} review</label>)}
 {['review','approve','revise','redraft','cancel'].map(a=><button type="button" key={a} disabled={!transition(role,c,catalogue,a)} onClick={()=>act(c.id,a)}>{a} rehearsal</button>)}</article>})}</section>
}
