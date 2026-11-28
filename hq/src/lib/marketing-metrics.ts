export const channels=['instagram','facebook','pinterest','search','newsletter','unattributed'] as const
export const campaigns=['summer','joy','colour','unattributed'] as const
export type Event={id:string;date:string;channel?:string;campaign?:string;kind:string;count:number}
export const kinds=['visit','enquiry','subscriber','email-delivered','email-click','cost-pence'] as const
export const parent=(r:unknown)=>r==='super_admin'||r==='ops_admin'
export const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
export const ratio=(a:number,b:number)=>b>0?a/b:null
export function report(role:unknown,events:Event[],start:string,end:string){
 if(!parent(role)||!validDate(start)||!validDate(end)||start>end)return null
 const seen=new Set<string>(),duplicates=new Set<string>();let invalid=0
 const rows:Event[]=[]
 for(const e of events){if(!/^DEMO-[A-Z0-9-]+$/.test(e.id)||!validDate(e.date)||!kinds.some(k=>k===e.kind)||!Number.isSafeInteger(e.count)||e.count<0||e.count>1000000){invalid++;continue}
 if(seen.has(e.id)){duplicates.add(e.id);continue}seen.add(e.id)
 rows.push({...e,channel:channels.some(c=>c===e.channel)?e.channel:'unattributed',campaign:campaigns.some(c=>c===e.campaign)?e.campaign:'unattributed'})
 }
 const clean=rows.filter(e=>!duplicates.has(e.id)&&e.date>=start&&e.date<=end)
 const sum=(r:Event[],k:string)=>r.filter(e=>e.kind===k).reduce((a,e)=>a+e.count,0)
 const metrics=(r:Event[])=>{const visits=sum(r,'visit'),enquiries=sum(r,'enquiry'),subscribers=sum(r,'subscriber'),delivered=sum(r,'email-delivered'),clicks=sum(r,'email-click'),cost=sum(r,'cost-pence');return {visits,enquiries,subscribers,delivered,clicks,cost,conversion:enquiries>visits?null:ratio(enquiries,visits),clickRate:clicks>delivered?null:ratio(clicks,delivered),inconsistent:enquiries>visits||clicks>delivered,costPerEnquiry:ratio(cost,enquiries)}}
 return {total:metrics(clean),channels:channels.map(channel=>({channel,...metrics(clean.filter(e=>e.channel===channel))})),campaigns:campaigns.map(campaign=>({campaign,...metrics(clean.filter(e=>e.campaign===campaign))})),invalid,duplicates:duplicates.size}
}
export function planLink(role:unknown,channel:string,campaign:string){if(!parent(role)||!channels.some(c=>c===channel&&c!=='unattributed')||!campaigns.some(c=>c===campaign&&c!=='unattributed'))return null;const q=new URLSearchParams({utm_source:channel,utm_medium:channel==='newsletter'?'email':channel==='search'?'organic':'social',utm_campaign:'demo-'+campaign});return 'https://butterfliiartstudio.com/gallery.html?'+q.toString()}
export const fixtures:Event[]=[
 {id:'DEMO-1',date:'2027-01-04',channel:'instagram',campaign:'summer',kind:'visit',count:400},
 {id:'DEMO-2',date:'2027-01-04',channel:'instagram',campaign:'summer',kind:'enquiry',count:10},
 {id:'DEMO-3',date:'2027-01-06',channel:'search',campaign:'joy',kind:'visit',count:300},
 {id:'DEMO-4',date:'2027-01-06',channel:'search',campaign:'joy',kind:'enquiry',count:6},
 {id:'DEMO-5',date:'2027-01-08',channel:'newsletter',campaign:'colour',kind:'visit',count:200},
 {id:'DEMO-6',date:'2027-01-08',channel:'newsletter',campaign:'colour',kind:'enquiry',count:5},
 {id:'DEMO-7',date:'2027-01-08',channel:'newsletter',campaign:'colour',kind:'email-delivered',count:80},
 {id:'DEMO-8',date:'2027-01-08',channel:'newsletter',campaign:'colour',kind:'email-click',count:12},
 {id:'DEMO-9',date:'2027-01-08',kind:'subscriber',count:20},
 {id:'DEMO-10',date:'2027-01-08',kind:'visit',count:100},
 {id:'DEMO-11',date:'2027-01-08',channel:'instagram',campaign:'summer',kind:'cost-pence',count:2500}
]
