export type Stage='reserved'|'paid'|'packed'|'dispatched'|'delivered'|'cancelled'|'ready'|'collected'|'exception'|'return-requested'|'returned'|'refunded'
export type Destination='collection'|'uk-mainland'|'uk-remote'|'international'
export type Order={id:string;artwork:string;customer:string;stage:Stage;amount:number;destination?:Destination;delivery?:number;payment?:'declined'|'confirmed'|'refunded';restocked?:boolean;care?:'open'|'resolved';issue?:'delayed'|'damaged'|'missing'}
export type State={artwork:{id:string;name:string;approved:boolean;price:number}[];customers:{id:string;name:string}[];orders:Order[];events:string[]}
export function reset():State{return {artwork:[{id:'lemons',name:'Lemons',approved:true,price:1500},{id:'sunset',name:'Sunset',approved:false,price:1200}],customers:[{id:'DEMO-CUSTOMER',name:'Fictional customer'}],orders:[],events:[]}}
export function stock(s:State,id:string){return s.artwork.some(a=>a.id===id&&a.approved)&&!s.orders.some(o=>o.artwork===id&&o.stage!=='cancelled'&&!(o.stage==='refunded'&&o.restocked))?1:0}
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
 if(action==='open-care'&&!o.care&&['dispatched','exception','delivered','collected','ready'].includes(o.stage))return {...s,orders:s.orders.map(x=>x.id===id?{...x,care:'open'}:x),events:[...s.events,event]}
 if(action==='resolve-care'&&o.care==='open')return {...s,orders:s.orders.map(x=>x.id===id?{...x,care:'resolved'}:x),events:[...s.events,event]}
 const next:Stage|undefined=action==='ready'&&o.stage==='packed'&&o.destination==='collection'?'ready':action==='collect'&&o.stage==='ready'?'collected': ['delayed','damaged','missing'].includes(action)&&o.stage==='dispatched'?'exception':action==='retry-delivery'&&o.stage==='exception'&&o.issue==='delayed'?'dispatched':action==='request-return'&&['delivered','collected'].includes(o.stage)?'return-requested':action==='receive-return'&&o.stage==='return-requested'?'returned':action==='refund-restock'&&o.stage==='returned'?'refunded':action==='refund-no-stock'&&['returned','exception'].includes(o.stage)?'refunded':action==='refund-cancel'&&['paid','packed','ready'].includes(o.stage)?'refunded':action==='pay'&&o.stage==='reserved'?'paid':action==='cancel'&&o.stage==='reserved'?'cancelled':action==='pack'&&o.stage==='paid'?'packed':action==='dispatch'&&o.stage==='packed'&&o.destination!=='collection'?'dispatched':action==='deliver'&&o.stage==='dispatched'?'delivered':undefined
 if(!next)return s
 return {...s,orders:s.orders.map(x=>x.id===id?{...x,stage:next,...(next==='paid'?{payment:'confirmed' as const}:{}),...(next==='exception'?{issue:action as 'delayed'|'damaged'|'missing',care:'open' as const}:{}),...(next==='refunded'?{payment:'refunded' as const,restocked:action==='refund-restock'||action==='refund-cancel'}:{})}:x),events:[...s.events,event]}
}
export function externalIntegration():never{throw new Error('External integrations disabled in rehearsal')}
