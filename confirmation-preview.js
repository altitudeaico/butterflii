'use strict';
(function(){
const destinations={collection:'Collection by arrangement','uk-mainland':'UK mainland','uk-remote':'Northern Ireland or remote UK',europe:'Europe','north-america':'USA or Canada',international:'Rest of world'};
function createPreview(basket){
 const receipts=new Map();let sequence=0;
 return function confirm(){
  const s=basket.summary();
  if(!s.lines.length||!Object.hasOwn(destinations,s.destination))return null;
  const lines=s.lines.map(l=>({slug:l.slug,quantity:l.quantity,subtotal:l.subtotal,status:l.status})).sort((a,b)=>a.slug.localeCompare(b.slug));
  const key=JSON.stringify([s.destination,lines]);
  if(!receipts.has(key))receipts.set(key,{reference:'DEMO-'+String(++sequence).padStart(4,'0'),mode:'simulation',lines,subtotal:s.subtotal,destination:destinations[s.destination],deliveryCost:null,total:null});
  return JSON.parse(JSON.stringify(receipts.get(key)));
 };
}
window.ButterfliiConfirmation={createPreview};
})();
