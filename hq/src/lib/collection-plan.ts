export type Art={slug:string;name:string;status:string}
export const themes=[{id:'summer',name:'Summer Dreams',slugs:['turtle-in-the-sea','sunset','starfish'],brief:'Explore coastal colours',social:'Coastal colour inspiration',newsletter:'Discover coastal artwork themes'},{id:'joy',name:'Little Joys',slugs:['lemons','giraffe','bubbles'],brief:'Celebrate playful colours',social:'A little colour for your day',newsletter:'Explore playful artwork themes'},{id:'colour',name:'Colour Stories',slugs:['red-sky','abstract','purple-abstract'],brief:'Explore abstract colour',social:'Discover expressive colour',newsletter:'Explore abstract artwork themes'}] as const
export const parent=(r:unknown)=>r==='super_admin'||r==='ops_admin'
export type Campaign={id:string;selected:string[];state:'draft'|'review'|'revision'|'approved'|'cancelled';checks:string[]}
export const gates=['privacy','social','newsletter','commercial'] as const
export function plans(role:unknown):Campaign[]{return parent(role)?themes.map(t=>({id:t.id,selected:[],state:'draft',checks:[]})):[]}
export function eligible(art:Art[],slug:string){const matches=art.filter(a=>a.slug===slug);return matches.length===1&&matches[0].status==='approved'}
export function ready(c:Campaign,art:Art[]){const t=themes.find(t=>t.id===c.id);return !!t&&c.selected.length>0&&new Set(c.selected).size===c.selected.length&&c.selected.every(s=>t.slugs.some(x=>x===s)&&eligible(art,s))&&gates.every(g=>c.checks.includes(g))}
export function transition(role:unknown,c:Campaign,art:Art[],action:string,value=''):Campaign|null{
 const t=themes.find(t=>t.id===c.id);if(!parent(role)||!t)return null
 if(action==='cancel'&&c.state!=='cancelled')return {...c,state:'cancelled',checks:[]}
 if(c.state==='draft'){
 if(action==='select'&&t.slugs.some(s=>s===value)&&eligible(art,value)&&!c.selected.includes(value))return {...c,selected:[...c.selected,value],checks:[]}
 if(action==='remove'&&c.selected.includes(value))return {...c,selected:c.selected.filter(s=>s!==value),checks:[]}
 if(action==='review'&&c.selected.length&&c.selected.every(s=>eligible(art,s)))return {...c,state:'review',checks:[]}
 }
 if(c.state==='review'){
 if(action==='check'&&gates.some(g=>g===value)&&!c.checks.includes(value))return {...c,checks:[...c.checks,value]}
 if(action==='approve'&&ready(c,art))return {...c,state:'approved'}
 if(action==='revise')return {...c,state:'revision',checks:[]}
 }
 if(c.state==='revision'&&action==='redraft')return {...c,state:'draft',checks:[]}
 return null
}
