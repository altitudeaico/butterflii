// Unmounted reconciliation foundation. Store must implement durable, idempotent
// application and compare-and-set checkpoint under an exclusive pipeline lease.
type Row=Record<string,unknown>;
export interface ReconciliationStore {
 withLease<T>(pipeline:string,run:()=>Promise<T>):Promise<T>;
 checkpoint(pipeline:string):Promise<string>;
 applyCurrent(pipeline:string,row:Row):Promise<void>;
 advance(pipeline:string,previous:string,next:string):Promise<void>;
}
export interface Reader {
 searchModified(pipeline:string,since:string,page:number):Promise<Row[]>;
 getOpportunity(id:string):Promise<Row>;
}
export async function reconcilePipeline(pipeline:string,reader:Reader,store:ReconciliationStore,now=Date.now()){
 return store.withLease(pipeline,async()=>{
 const previous=await store.checkpoint(pipeline);
 const start=Date.parse(previous);
 if(!Number.isFinite(start)||start>now)throw Error('Invalid checkpoint');
 const since=new Date(Math.max(0,start-120000)).toISOString();
 // Advance only to run start, never to a future provider timestamp.
 // Offset pagination is not a snapshot; overlap plus periodic full scan required.
 let count=0;
 for(let page=1;page<=100;page++){
 const rows=await reader.searchModified(pipeline,since,page);
 for(const row of rows){
 if(typeof row.id!=='string'||row.pipelineId!==pipeline)throw Error('Scope mismatch');
 const current=await reader.getOpportunity(row.id);
 if(current.id!==row.id||current.pipelineId!==pipeline)throw Error('Record moved; reconcile separately');
 await store.applyCurrent(pipeline,current);count++;
 }
 if(rows.length<100){await store.advance(pipeline,previous,new Date(now).toISOString());return count;}
 }
 throw Error('Reconciliation page limit; checkpoint retained');
 });
}
