export const audiences = [
 {id:'decor',name:'Colourful home decor buyers',need:'Original artwork to brighten a space'},
 {id:'gifts',name:'Thoughtful gift buyers',need:'A distinctive creative gift'},
 {id:'collectors',name:'Independent art supporters',need:'Discover original work from a small studio'}
] as const
const fixtures = [
 {id:'DEMO-MKT-01',title:'Colour for your home',audience:'decor',channel:'Organic social',message:'Discover colourful original artwork.',state:'draft'},
 {id:'DEMO-MKT-02',title:'A creative gift',audience:'gifts',channel:'Search',message:'Explore original artwork for thoughtful gifts.',state:'draft'},
 {id:'DEMO-MKT-03',title:'Studio collection preview',audience:'collectors',channel:'Newsletter',message:'Discover new creative collections.',state:'draft'}
] as const
export type CampaignState='draft'|'review'|'approved'
export type Campaign={id:string;title:string;audience:string;channel:string;message:string;state:CampaignState}
export function parent(role:unknown){return role==='super_admin'||role==='ops_admin'}
export function marketingPlan(role:unknown):Campaign[]{return parent(role)?fixtures.map(c=>({...c})):[]}
export function advance(role:unknown,c:Campaign,action:unknown):Campaign|null{
 if(!parent(role)||!fixtures.some(f=>f.id===c.id))return null
 if(c.state==='draft'&&action==='review')return {...c,state:'review'}
 if(c.state==='review'&&action==='approve')return {...c,state:'approved'}
 return null
}
