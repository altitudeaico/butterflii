export type Stage='reserved'|'paid'|'packed'|'dispatched'|'delivered'|'cancelled'|'ready'|'collected'|'exception'|'return-requested'|'returned'|'refunded'
export type Destination='collection'|'uk-mainland'|'uk-remote'|'international'
export type Campaign='organic'|'newsletter'|'social'|'unattributed'
export type Transaction=Readonly<{id:string;order:string;date:string;kind:'sale'|'refund';artwork:number;delivery:number;cost:number;campaign:Campaign}>
export type Order={id:string;artwork:string;customer:string;stage:Stage;amount:number;destination?:Destination;delivery?:number;payment?:'declined'|'confirmed'|'refunded';campaign?:Campaign;restocked?:boolean;care?:'open'|'resolved';issue?:'delayed'|'damaged'|'missing'}
export type State={artwork:{id:string;name:string;approved:boolean;price:number}[];customers:{id:string;name:string}[];orders:Order[];events:string[];ledger:readonly Transaction[]}
export function reset():State{return {artwork:[{id:'lemons',name:'Lemons',approved:true,price:1500},{id:'sunset',name:'Sunset',approved:false,price:1200}],customers:[{id:'DEMO-CUSTOMER',name:'Fictional customer'}],orders:[],events:[],ledger:Object.freeze([])}}
export function stock(s:State,id:string){return s.artwork.some(a=>a.id===id&&a.approved)&&!s.orders.some(o=>o.artwork===id&&o.stage!=='cancelled'&&!(o.stage==='refunded'&&o.restocked))?1:0}
export function command(s:State,role:string,event:string,action:string,id:string,destination?:Destination,campaign:Campaign='unattributed',date='2027-01-04'):State{
 if(!['organic','newsletter','social','unattributed'].includes(campaign)||!/^2027-01-(0[1-9]|[12][0-9]|3[01])$/.test(date))return s
 if(!['super_admin','ops_admin'].includes(role)||!/^DEMO-EVENT-[0-9]+$/.test(event)||s.events.includes(event))return s
 if(action==='reserve'||action==='checkout'){
 if(action==='checkout'&&destination!=='collection'&&destination!=='uk-mainland')return s
 const a=s.artwork.find(a=>a.id===id)
 if(!a||!stock(s,id))return s
 return {...s,orders:[...s.orders,{id:'DEMO-ORDER-'+(s.orders.length+1),artwork:id,customer:'DEMO-CUSTOMER',stage:'reserved',amount:a.price,campaign,...(action==='checkout'?{destination,delivery:destination==='collection'?0:500}:{})}],events:[...s.events,event]}
 }
 const o=s.orders.find(o=>o.id===id)
 if(!o)return s
 if(action==='decline'&&o.stage==='reserved'&&o.payment!=='declined')return {...s,orders:s.orders.map(x=>x.id===id?{...x,payment:'declined'}:x),events:[...s.events,event]}
 if(action==='open-care'&&!o.care&&['dispatched','exception','delivered','collected','ready'].includes(o.stage))return {...s,orders:s.orders.map(x=>x.id===id?{...x,care:'open'}:x),events:[...s.events,event]}
 if(action==='resolve-care'&&o.care==='open')return {...s,orders:s.orders.map(x=>x.id===id?{...x,care:'resolved'}:x),events:[...s.events,event]}
 const next:Stage|undefined=action==='ready'&&o.stage==='packed'&&o.destination==='collection'?'ready':action==='collect'&&o.stage==='ready'?'collected': ['delayed','damaged','missing'].includes(action)&&o.stage==='dispatched'?'exception':action==='retry-delivery'&&o.stage==='exception'&&o.issue==='delayed'?'dispatched':action==='request-return'&&['delivered','collected'].includes(o.stage)?'return-requested':action==='receive-return'&&o.stage==='return-requested'?'returned':action==='refund-restock'&&o.stage==='returned'?'refunded':action==='refund-no-stock'&&['returned','exception'].includes(o.stage)?'refunded':action==='refund-cancel'&&['paid','packed','ready'].includes(o.stage)?'refunded':action==='pay'&&o.stage==='reserved'?'paid':action==='cancel'&&o.stage==='reserved'?'cancelled':action==='pack'&&o.stage==='paid'?'packed':action==='dispatch'&&o.stage==='packed'&&o.destination!=='collection'?'dispatched':action==='deliver'&&o.stage==='dispatched'?'delivered':undefined
 if(!next)return s
 const sale=s.ledger.find(t=>t.order===id&&t.kind==='sale')
 if(next==='paid'&&sale||next==='refunded'&&(!sale||s.ledger.some(t=>t.order===id&&t.kind==='refund')||date<sale.date))return s
 const ledger=next==='paid'||next==='refunded'?Object.freeze([...s.ledger,Object.freeze({id:event,order:id,date,kind:next==='paid'?'sale' as const:'refund' as const,artwork:o.amount,delivery:o.delivery??0,cost:next==='paid'?300+(o.delivery??0):0,campaign:o.campaign??'unattributed'})]):s.ledger
 return {...s,ledger,orders:s.orders.map(x=>x.id===id?{...x,stage:next,...(next==='paid'?{payment:'confirmed' as const}:{}),...(next==='exception'?{issue:action as 'delayed'|'damaged'|'missing',care:'open' as const}:{}),...(next==='refunded'?{payment:'refunded' as const,restocked:action==='refund-restock'||action==='refund-cancel'}:{})}:x),events:[...s.events,event]}
}
export function externalIntegration():never{throw new Error('External integrations disabled in rehearsal')}

export function report(s:State,from='2027-01-01',to='2027-01-31'){
 const rows=s.ledger.filter(t=>t.date>=from&&t.date<=to)
 const sum=(kind:'sale'|'refund',field:'artwork'|'delivery')=>rows.filter(t=>t.kind===kind).reduce((n,t)=>n+t[field],0)
 const gross=sum('sale','artwork')+sum('sale','delivery'),refunds=sum('refund','artwork')+sum('refund','delivery'),cost=rows.reduce((n,t)=>n+t.cost,0)
 const channels=['organic','newsletter','social','unattributed'].map(campaign=>({campaign,net:rows.filter(t=>t.campaign===campaign).reduce((n,t)=>n+(t.kind==='sale'?1:-1)*(t.artwork+t.delivery),0)}))
 const validMoney=(n:number)=>Number.isSafeInteger(n)&&n>=0
 const reconciled=s.ledger.every(t=>validMoney(t.artwork)&&validMoney(t.delivery)&&validMoney(t.cost)&&/^2027-01-(0[1-9]|[12][0-9]|3[01])$/.test(t.date)&&['sale','refund'].includes(t.kind)&&['organic','newsletter','social','unattributed'].includes(t.campaign)&&t.cost===(t.kind==='sale'?300+t.delivery:0)&&s.orders.some(o=>o.id===t.order&&(o.campaign??'unattributed')===t.campaign)&& (t.kind==='sale'||s.ledger.some(x=>x.order===t.order&&x.kind==='sale'&&x.date<=t.date)))&&new Set(s.ledger.map(t=>t.id)).size===s.ledger.length&&s.ledger.every(t=>s.events.includes(t.id)&&s.orders.some(o=>o.id===t.order&&o.amount===t.artwork&&(o.delivery??0)===t.delivery))&&s.orders.every(o=>s.ledger.filter(t=>t.order===o.id&&t.kind==='sale').length===Number(o.payment==='confirmed'||o.payment==='refunded')&&s.ledger.filter(t=>t.order===o.id&&t.kind==='refund').length===Number(o.payment==='refunded'))
 return {gross,refunds,net:gross-refunds,delivery:sum('sale','delivery')-sum('refund','delivery'),cost,margin:gross-refunds-cost,channels,reconciled,available:s.artwork.reduce((n,a)=>n+stock(s,a.id),0),outstanding:s.orders.filter(o=>!['delivered','collected','cancelled','refunded'].includes(o.stage)).length}
}
