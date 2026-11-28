export type Stage='reserved'|'paid'|'packed'|'dispatched'|'delivered'|'cancelled'
export type Order={id:string;artwork:string;customer:string;stage:Stage;amount:number}
export type State={artwork:{id:string;name:string;approved:boolean;price:number}[];customers:{id:string;name:string}[];orders:Order[];events:string[]}
export function reset():State{return {artwork:[{id:'lemons',name:'Lemons',approved:true,price:1500},{id:'sunset',name:'Sunset',approved:false,price:1200}],customers:[{id:'DEMO-CUSTOMER',name:'Fictional customer'}],orders:[],events:[]}}
export function stock(s:State,id:string){return s.artwork.some(a=>a.id===id&&a.approved)&&!s.orders.some(o=>o.artwork===id&&o.stage!=='cancelled')?1:0}
export function command(s:State,role:string,event:string,action:string,id:string):State{
 if(!['super_admin','ops_admin'].includes(role)||!/^DEMO-EVENT-[0-9]+$/.test(event)||s.events.includes(event))return s
 if(action==='reserve'){
 const a=s.artwork.find(a=>a.id===id)
 if(!a||!stock(s,id))return s
 return {...s,orders:[...s.orders,{id:'DEMO-ORDER-'+(s.orders.length+1),artwork:id,customer:'DEMO-CUSTOMER',stage:'reserved',amount:a.price}],events:[...s.events,event]}
 }
 const o=s.orders.find(o=>o.id===id)
 if(!o)return s
 const next:Stage|undefined=action==='pay'&&o.stage==='reserved'?'paid':action==='cancel'&&o.stage==='reserved'?'cancelled':action==='pack'&&o.stage==='paid'?'packed':action==='dispatch'&&o.stage==='packed'?'dispatched':action==='deliver'&&o.stage==='dispatched'?'delivered':undefined
 if(!next)return s
 return {...s,orders:s.orders.map(x=>x.id===id?{...x,stage:next}:x),events:[...s.events,event]}
}
export function externalIntegration():never{throw new Error('External integrations disabled in rehearsal')}
