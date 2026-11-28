export type Transaction={product:string;status:'paid'|'pending'|'cancelled';pence:number;refund:number;productCost:number;packaging:number;delivery:number;fee:number}
const fixtures:(Transaction & {date:string})[]=[
 {date:'2026-11-02',product:'Art print',status:'paid',pence:2500,refund:0,productCost:700,packaging:200,delivery:300,fee:100},
 {date:'2026-11-05',product:'Original artwork',status:'paid',pence:4000,refund:0,productCost:1000,packaging:300,delivery:400,fee:150},
 {date:'2026-11-10',product:'Art print',status:'paid',pence:1500,refund:500,productCost:400,packaging:200,delivery:300,fee:80},
 {date:'2026-11-12',product:'Original artwork',status:'paid',pence:5500,refund:0,productCost:1500,packaging:400,delivery:500,fee:200},
 {date:'2026-11-17',product:'Art print',status:'paid',pence:3500,refund:0,productCost:900,packaging:300,delivery:300,fee:120},
 {date:'2026-11-23',product:'Original artwork',status:'paid',pence:5000,refund:0,productCost:1400,packaging:400,delivery:500,fee:250},
 {date:'2026-11-26',product:'Art print',status:'paid',pence:2500,refund:0,productCost:600,packaging:200,delivery:200,fee:100},
 {date:'2026-11-27',product:'Art print',status:'pending',pence:2000,refund:0,productCost:0,packaging:0,delivery:0,fee:0},
 {date:'2026-11-28',product:'Art print',status:'cancelled',pence:3000,refund:0,productCost:0,packaging:0,delivery:0,fee:0}
]
function totals(rows:readonly Transaction[]){
 let gross=0,refunds=0,productCost=0,packaging=0,delivery=0,fees=0
 for(const r of rows){
  if(!['paid','pending','cancelled'].includes(r.status)||!r.product.trim()||[r.pence,r.refund,r.productCost,r.packaging,r.delivery,r.fee].some(n=>!Number.isSafeInteger(n)||n<0)||r.refund>r.pence)throw Error('Invalid transaction')
  if(r.status==='paid'){gross+=r.pence;refunds+=r.refund}
  else if(r.refund!==0)throw Error('Refund requires payment')
  productCost+=r.productCost;packaging+=r.packaging;delivery+=r.delivery;fees+=r.fee
 }
 const net=gross-refunds,costs=productCost+packaging+delivery+fees,contribution=net-costs
 if([gross,refunds,productCost,packaging,delivery,fees,net,costs,contribution].some(n=>!Number.isSafeInteger(n)))throw Error('Unsafe total')
 return {gross,refunds,net,productCost,packaging,delivery,fees,costs,contribution,margin:net===0?null:contribution/net*100}
}
export function financialReport(role:string,rows:readonly Transaction[]=fixtures){
 if(role!=='super_admin'&&role!=='ops_admin')return null
 return {...totals(rows),products:[...new Set(rows.map(r=>r.product))].sort().map(product=>({product,...totals(rows.filter(r=>r.product===product))}))}
}

export const periods=['all','first-half','second-half','empty'] as const
export type Period=typeof periods[number]
const ranges={all:['2026-11-01','2026-12-01'], 'first-half':['2026-11-01','2026-11-16'],'second-half':['2026-11-16','2026-12-01'],empty:['2026-12-01','2027-01-01']} as const
export function salesTrends(role:string,period:Period){
 if(role!=='super_admin'&&role!=='ops_admin')return null
 if(!Object.hasOwn(ranges,period))return null
 const [start,end]=ranges[period]
 const rows=fixtures.filter(r=>r.date>=start&&r.date<end)
 const report=financialReport(role,rows)!
 const previous=period==='second-half'?financialReport(role,fixtures.filter(r=>r.date>=ranges['first-half'][0]&&r.date<ranges['first-half'][1])):null
 const weeks=['2026-11-01','2026-11-08','2026-11-15','2026-11-22','2026-11-29','2026-12-01']
 const trend=weeks.slice(0,-1).flatMap((date,i)=>{
  const stop=weeks[i+1]
  if(date>=end||stop<=start)return []
  const t=totals(rows.filter(r=>r.date>=date&&r.date<stop))
  return [{date,net:t.net,contribution:t.contribution,refunds:t.refunds}]
 })
 return {report,trend,empty:rows.length===0,rankings:[...report.products].sort((a,b)=>b.contribution-a.contribution||a.product.localeCompare(b.product)),comparison:previous?{net:report.net-previous.net,contribution:report.contribution-previous.contribution,refunds:report.refunds-previous.refunds}:null}
}
