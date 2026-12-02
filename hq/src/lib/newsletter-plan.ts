export const consentVersion='DEMO-CONSENT-1'
export const consentText='I agree to receive Butterflii artwork news and collection announcements by email. I can unsubscribe at any time.'
const ids=['DEMO-001','DEMO-002','DEMO-003'] as const
export const subscriberIds=ids
export type Subscriber={id:string;state:'pending'|'subscribed'|'suppressed';consentVersion:string;consentSequence:number}
export const parent=(role:unknown)=>role==='super_admin'||role==='ops_admin'
export function createNewsletter(role:unknown){
 const records=new Map<string,Subscriber>();let sequence=0
 const allowed=(id:string)=>parent(role)&&ids.some(x=>x===id)
 return {
 list:()=>parent(role)?Array.from(records.values(),x=>({...x})):[],
 request(id:string,consent:unknown){if(!allowed(id)||consent!==true||records.has(id))return false;records.set(id,{id,state:'pending',consentVersion,consentSequence:++sequence});return true},
 confirm(id:string){const r=records.get(id);if(!allowed(id)||r?.state!=='pending')return false;records.set(id,{...r,state:'subscribed'});return true},
 unsubscribe(id:string){if(!allowed(id))return false;const r=records.get(id);if(r?.state==='suppressed')return false;records.set(id,{id,state:'suppressed',consentVersion:r?.consentVersion??'',consentSequence:r?.consentSequence??0});return true},
 eligible:()=>parent(role)?Array.from(records.values()).filter(r=>r.state==='subscribed').map(r=>r.id):[]
 }
}
export const emailDrafts=[
 {id:'WELCOME',subject:'Welcome to Butterflii Art Studio',body:'Thank you for joining our studio newsletter. Discover colourful artwork and creative inspiration. You can unsubscribe at any time.'},
 {id:'COLLECTION',subject:'A little colour inspiration',body:'Explore the studio gallery and discover original artwork. Availability is subject to confirmation. You can unsubscribe at any time.'}
] as const
export type DraftState='draft'|'review'|'approved'|'rejected'
export function draftTransition(role:unknown,state:DraftState,action:string):DraftState|null{
 if(!parent(role))return null
 if(state==='draft'&&action==='review')return 'review'
 if(state==='review'&&action==='approve')return 'approved'
 if(state==='review'&&action==='reject')return 'rejected'
 return null
}
