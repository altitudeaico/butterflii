// Unmounted. Persistence must atomically validate lease and apply snapshot.
type Row=Record<string,unknown>;
export type Claim={locationId:string;kind:'contact'|'opportunity';remoteId:string;token:string};
export interface RefreshStore{
 claim(location:string):Promise<Claim|null>;
 applyAndFinish(claim:Claim,snapshot:Row):Promise<boolean>;
 retry(claim:Claim):Promise<boolean>;
}
export interface RefreshReader{
 getOpportunity(id:string):Promise<Row>;
 getContact(id:string):Promise<Row>;
}
export async function processRefresh(location:string,reader:RefreshReader,store:RefreshStore,limit=20){
 if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('Invalid batch limit');
 const result={applied:0,retried:0,leaseLost:0};
 for(let i=0;i<limit;i++){
 const claim=await store.claim(location);
 if(!claim)break;
 if(claim.locationId!==location)throw Error('Queue scope mismatch');
 try{
 const row=claim.kind==='opportunity'?await reader.getOpportunity(claim.remoteId):await reader.getContact(claim.remoteId);
 if(row.id!==claim.remoteId||row.locationId!==location)throw Error('Record scope mismatch');
 if(await store.applyAndFinish(claim,row))result.applied++;else result.leaseLost++;
 }catch{
 if(await store.retry(claim))result.retried++;else result.leaseLost++;
 }
 }
 return result;
}
