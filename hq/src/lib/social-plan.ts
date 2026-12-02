export const pillars=['Artwork showcases','Creative process','Art in your home','Creative gifting','New collections'] as const
const examples=[
 {id:'SOC-01',pillar:pillars[0],platform:'Instagram',date:'2027-01-04',brief:'Showcase the colours of a painting',caption:'A little colour inspiration for your day. Explore the studio gallery.'},
 {id:'SOC-02',pillar:pillars[1],platform:'Facebook',date:'2027-01-06',brief:'Discuss painting techniques without personal imagery',caption:'Explore how colour and texture can transform a canvas.'},
 {id:'SOC-03',pillar:pillars[2],platform:'Pinterest',date:'2027-01-08',brief:'Share colour palette inspiration',caption:'Colourful artwork inspiration for a welcoming home.'},
 {id:'SOC-04',pillar:pillars[3],platform:'Instagram',date:'2027-01-11',brief:'Explore thoughtful gift ideas',caption:'Looking for creative gift inspiration? Explore the gallery.'},
 {id:'SOC-05',pillar:pillars[4],platform:'Facebook',date:'2027-01-13',brief:'Preview a possible collection theme',caption:'Discover colourful ideas from the studio collection.'}
] as const
type State='draft'|'review'|'revision'|'rejected'|'approved'
export type SocialPost={id:string;pillar:string;platform:string;date:string;brief:string;caption:string;state:State;privacy:boolean;artwork:boolean}
export function isParent(role:unknown){return role==='super_admin'||role==='ops_admin'}
export function socialPlan(role:unknown):SocialPost[]{return isParent(role)?examples.map(x=>({...x,state:'draft',privacy:false,artwork:false})):[]}
export function transition(role:unknown,p:SocialPost,action:string):SocialPost|null{
 if(!isParent(role)||!examples.some(x=>x.id===p.id))return null
 if(p.state==='draft'&&action==='review')return {...p,state:'review',privacy:false,artwork:false}
 if(p.state==='review'){
 if(action==='privacy'&&!p.privacy)return {...p,privacy:true}
 if(action==='artwork'&&!p.artwork)return {...p,artwork:true}
 if(action==='approve'&&p.privacy&&p.artwork)return {...p,state:'approved'}
 if(action==='revise'||action==='reject')return {...p,state:action==='revise'?'revision':'rejected',privacy:false,artwork:false}
 }
 if(p.state==='revision'&&action==='redraft')return {...p,state:'draft',privacy:false,artwork:false}
 return null
}
