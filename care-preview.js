'use strict';
(function(){
const cases={
 damaged:['Damaged artwork','Keep packaging if safe and contact the studio for guidance.'],
 missing:['Missing item','Contact the studio to check the item summary.'],
 delayed:['Delivery delay','Contact the studio for an update on arrangements.'],
 cancellation:['Cancellation','Contact the studio promptly to discuss cancellation rights.'],
 return:['Return request','Ask the studio about applicable return arrangements and rights.'],
 refund:['Refund request','Contact the studio to discuss the applicable remedy.']
};
function createCase(key){
 if(typeof key!=='string'||!Object.hasOwn(cases,key))return null;
 let state='Received';
 const snapshot=()=>({reference:'DEMO-CARE-'+key.toUpperCase(),title:cases[key][0],guidance:cases[key][1],state,simulation:true});
 return {snapshot,advance(role,action){
  if(role!=='demo-parent')return false;
  if(state==='Received'&&action==='review')state='Under review';
  else if(state==='Under review'&&action==='approve')state='Simulated response approved';
  else return false;
  return true;
 }};
}
window.ButterfliiCare={createCase};
if(new URLSearchParams(location.search).get('care-test')!=='1')return;
const panel=document.getElementById('care-preview');if(!panel)return;panel.hidden=false;
const select=document.getElementById('care-scenario'),status=document.getElementById('care-status'),review=document.getElementById('care-review'),approve=document.getElementById('care-approve');let current=null;
function render(){const c=current?.snapshot();status.textContent=c?c.reference+' · '+c.title+' · '+c.state+'. '+c.guidance:'Choose a fictional case.';review.disabled=c?.state!=='Received';approve.disabled=c?.state!=='Under review';}
select.addEventListener('change',()=>{current=createCase(select.value);render()});
review.addEventListener('click',()=>{current?.advance('demo-parent','review');render()});
approve.addEventListener('click',()=>{current?.advance('demo-parent','approve');render()});render();
})();
