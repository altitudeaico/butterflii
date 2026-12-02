export type Parent='super_admin'|'ops_admin'
export type Task={id:string;label:string;category:'artwork'|'orders'|'inventory';priority:1|2|3;owner:Parent}
const artwork=Array.from({length:4},(_,i)=>({id:'ART-'+(i+1),status:'review'}))
const orders=[...Array.from({length:3},(_,i)=>({id:'PACK-'+(i+1),status:'packing'})),...Array.from({length:3},(_,i)=>({id:'APP-'+(i+1),status:'approval'})),{id:'EX-1',status:'damaged'},{id:'EX-2',status:'failed_delivery'}]
const stock=[{id:'PRINT',available:2,threshold:3},{id:'CARD',available:8,threshold:3}]
export function tasks(role:string):Task[]{
 if(role!=='super_admin'&&role!=='ops_admin')return []
 const result:Task[]=[
 ...artwork.filter(a=>a.status==='review').map(a=>({id:a.id,label:'Review artwork '+a.id,category:'artwork',priority:2,owner:'super_admin'} as const)),
 ...orders.map(o=>({id:o.id,label:({packing:'Pack order',approval:'Approve packed order',damaged:'Resolve damaged artwork',failed_delivery:'Resolve failed delivery'}[o.status]??'Review order')+' '+o.id,category:'orders',priority:o.status==='packing'?2:1,owner:o.status==='approval'?'super_admin':'ops_admin'} as Task)),
 ...stock.filter(s=>s.available<s.threshold).map(s=>({id:s.id,label:'Review low stock '+s.id,category:'inventory',priority:3,owner:'ops_admin'} as const))]
 return result.sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id))
}
export type Filter='open'|'completed'|'mine'|'all'
export function filteredTasks(role:string,completed:readonly string[],filter:Filter){
 return tasks(role).filter(t=>filter==='all'||(filter==='completed'?completed.includes(t.id):!completed.includes(t.id)&&(filter!=='mine'||t.owner===role)))
}
export function completeTask(role:string,completed:readonly string[],id:string){
 if(!tasks(role).some(t=>t.id===id))return [...completed]
 return [...new Set([...completed,id])]
}
export function alertCounts(role:string,completed:readonly string[]=[]){
 const open=filteredTasks(role,completed,'open')
 return [{label:'Artwork awaiting review',count:open.filter(t=>t.category==='artwork').length},{label:'Orders awaiting packing',count:open.filter(t=>t.id.startsWith('PACK-')).length},{label:'Parent approvals required',count:open.filter(t=>t.id.startsWith('APP-')).length},{label:'Fulfilment exceptions',count:open.filter(t=>t.id.startsWith('EX-')).length},{label:'Low stock',count:open.filter(t=>t.category==='inventory').length}]
}
