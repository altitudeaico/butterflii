export type Role='super_admin'|'ops_admin'|'artist'
export type Stage='preparing'|'packed'|'approved'|'dispatched'|'awaiting_collection'|'completed'
export type Mode='delivery'|'collection'
export const checklist=['condition_checked','protected','label_checked'] as const
type Check=typeof checklist[number]
export type Fulfilment={id:string;mode:Mode;stage:Stage;checks:Check[];version:number;approvedBy:string|null;tracking:string|null;events:{id:string;actor:string;action:string}[];notifications:{id:string;kind:string;simulated:true}[]}
type Actor={id:string;role:Role}
type Command={id:string;version:number;action:'check'|'pack'|'approve'|'dispatch'|'ready_collection'|'complete';check?:Check;tracking?:string}
export function createFulfilment(order:{id:string;status:string;simulated:boolean},mode:Mode):Fulfilment{
 if(order.simulated!==true||order.status!=='paid'||!/^DEMO-[A-Z0-9-]+$/.test(order.id)||!['delivery','collection'].includes(mode))throw Error('Only simulated paid orders')
 return {id:order.id,mode,stage:'preparing',checks:[],version:0,approvedBy:null,tracking:null,events:[],notifications:[]}
}
export function advance(f:Fulfilment,actor:Actor,c:Command):Fulfilment{
 if(!actor.id||!['super_admin','ops_admin'].includes(actor.role))throw Error('Forbidden')
 if(!/^[A-Za-z0-9_-]{1,80}$/.test(c.id))throw Error('Invalid command')
 if(f.events.some(e=>e.id===c.id))throw Error('Duplicate command')
 if(c.version!==f.version)throw Error('Stale version')
 const next=structuredClone(f)
 switch(c.action){
 case 'check':
  if(f.stage!=='preparing'||!c.check||!checklist.includes(c.check))throw Error('Invalid checklist')
  if(!next.checks.includes(c.check))next.checks.push(c.check)
  break
 case 'pack':
  if(f.stage!=='preparing'||!checklist.every(x=>f.checks.includes(x)))throw Error('Packing incomplete')
  next.stage='packed';break
 case 'approve':
  if(f.stage!=='packed')throw Error('Invalid transition')
  next.stage='approved';next.approvedBy=actor.id;break
 case 'dispatch':
  if(f.stage!=='approved'||!f.approvedBy||f.mode!=='delivery'||!c.tracking||!/^DEMO-[A-Z0-9-]{1,60}$/.test(c.tracking))throw Error('Invalid dispatch')
  next.stage='dispatched';next.tracking=c.tracking;break
 case 'ready_collection':
  if(f.stage!=='approved'||!f.approvedBy||f.mode!=='collection')throw Error('Invalid collection')
  next.stage='awaiting_collection';break
 case 'complete':
  if(!['dispatched','awaiting_collection'].includes(f.stage))throw Error('Invalid transition')
  next.stage='completed';break
 default:throw Error('Invalid command')
 }
 next.version++
 next.events.push({id:c.id,actor:actor.id,action:c.action})
 if(['dispatch','ready_collection','complete'].includes(c.action))next.notifications.push({id:c.id,kind:c.action,simulated:true})
 return next
}
