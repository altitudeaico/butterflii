'use strict';
(function(){
const delivery=['Order confirmed','Preparing artwork','Ready for dispatch','On its way','Delivered'];
const collection=['Order confirmed','Preparing artwork','Ready for collection','Collected'];
const fixtures={
 preparing:{reference:'DEMO-TRACK-01',method:'Delivery',steps:delivery,current:1},
 dispatched:{reference:'DEMO-TRACK-02',method:'Delivery',steps:delivery,current:3},
 delivered:{reference:'DEMO-TRACK-03',method:'Delivery',steps:delivery,current:4},
 collection:{reference:'DEMO-TRACK-04',method:'Collection',steps:collection,current:2},
 collected:{reference:'DEMO-TRACK-05',method:'Collection',steps:collection,current:3},
 delayed:{reference:'DEMO-TRACK-06',method:'Delivery',steps:delivery,current:3,exception:'Delivery delayed. The studio would confirm revised arrangements.'},
 missed:{reference:'DEMO-TRACK-07',method:'Collection',steps:collection,current:2,exception:'Collection missed. The studio would arrange another suitable time.'},
 damaged:{reference:'DEMO-TRACK-08',method:'Delivery',steps:delivery,current:1,exception:'Artwork requires another condition check before dispatch.'}
};
function scenario(key){
 if(typeof key!=='string'||!Object.hasOwn(fixtures,key))return null;
 const f=fixtures[key];return {reference:f.reference,method:f.method,exception:f.exception||null,steps:f.steps.map((label,i)=>({label,status:i<f.current||(!f.exception&&f.current===f.steps.length-1)?'Complete':i===f.current?'Current':'Pending'}))};
}
window.ButterfliiTracking={scenario};
if(new URLSearchParams(location.search).get('tracking-test')!=='1')return;
const panel=document.getElementById('tracking-preview');if(!panel)return;
panel.hidden=false;
const select=document.getElementById('tracking-scenario'),list=document.getElementById('tracking-steps'),status=document.getElementById('tracking-status');
function render(){
 const f=scenario(select.value);list.replaceChildren();
 status.textContent=f?f.reference+' · '+f.method+(f.exception?' · '+f.exception:''):'Choose a fictional scenario.';
 if(!f)return;
 for(const step of f.steps){const li=document.createElement('li');li.textContent=step.label+' — '+step.status;if(step.status==='Current')li.setAttribute('aria-current','step');list.append(li);}
}
select.addEventListener('change',render);render();
})();
