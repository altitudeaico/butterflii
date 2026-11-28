export type Stage='reserved'|'paid'|'packed'|'dispatched'|'delivered'|'cancelled'
export type Destination='collection'|'uk-mainland'|'uk-remote'|'international'
export type Order={id:string;artwork:string;customer:string;stage:Stage;amount:number;destination?:Destination;delivery?:number;payment?:'declined'|'confirmed'}
export type State={artwork:{id:string;name:string;approved:boolean;price:number}[];customers:{id:string;name:string}[];orders:Order[];events:string[]}
export function reset():State{return {artwork:[{id:'lemons',name:'Lemons',approved:true,price:1500},{id:'sunset',name:'Sunset',approved:false,price:1200}],customers:[{id:'DEMO-CUSTOMER',name:'Fictional customer'}],orders:[],events:[]}}
export function stock(s:State,id:string){return s.artwork.some(a=>a.id===id&&a.approved)&&!s.orders.some(o=>o.artwork===id&&o.stage!=='cancelled')?1:0}
export function command(s:State,role:string,event:string,action:string,id:string,destination?:Destination):State{
 if(!['super_admin','ops_admin'].includes(role)||!/^DEMO-EVENT-[0-9]+$/.test(event)||s.events.includes(event))return s
 if(action==='reserve'||action==='checkout'){
 if(action==='checkout'&&destination!=='collection'&&destination!=='uk-mainland')return s
 const a=s.artwork.find(a=>a.id===id)
 if(!a||!stock(s,id))return s
 return {...s,orders:[...s.orders,{id:'DEMO-ORDER-'+(s.orders.length+1),artwork:id,customer:'DEMO-CUSTOMER',stage:'reserved',amount:a.price,...(action==='checkout'?{destination,delivery:destination==='collection'?0:500}:{})}],events:[...s.events,event]}
 }
 const o=s.orders.find(o=>o.id===id)
 if(!o)return s
 if(action==='decline'&&o.stage==='reserved'&&o.payment!=='declined')return {...s,orders:s.orders.map(x=>x.id===id?{...x,payment:'declined'}:x),events:[...s.events,event]}
 const next:Stage|undefined=action==='pay'&&o.stage==='reserved'?'paid':action==='cancel'&&o.stage==='reserved'?'cancelled':action==='pack'&&o.stage==='paid'?'packed':action==='dispatch'&&o.stage==='packed'?'dispatched':action==='deliver'&&o.stage==='dispatched'?'delivered':undefined
 if(!next)return s
 return {...s,orders:s.orders.map(x=>x.id===id?{...x,stage:next,...(next==='paid'?{payment:'confirmed' as const}:{})}:x),events:[...s.events,event]}
}
export function externalIntegration():never{throw new Error('External integrations disabled in rehearsal')}
