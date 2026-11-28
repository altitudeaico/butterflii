'use strict';
(function(){
const products=new Map();
for(const [slug,p] of Object.entries(window.ARTWORKS||{})) products.set(slug,{slug,name:p.name,price:Math.round(Number(p.price.replace('£',''))*100),max:1,status:p.status});
for(const p of window.MERCHANDISE||[]) products.set(p.id,{slug:p.id,name:p.name,price:Math.round(p.price*100),max:10,status:p.status});
const key='butterflii-basket-v1';
const destinations=['collection','uk-mainland','uk-remote','europe','north-america','international'];
let destination='';
function eligible(p){return p&&Number.isSafeInteger(p.price)&&p.price>0&&!['sold','reserved','display'].includes(p.status);}
function summary(){
 const lines=Object.entries(basket).map(([slug,quantity])=>{const p=products.get(slug);return {slug,quantity,subtotal:p.price*quantity,status:p.status||'pending-confirmation'};});
 return {lines,subtotal:lines.reduce((s,l)=>s+l.subtotal,0),destination,deliveryCost:null,total:null,quoteRequired:destination!==''&&destination!=='collection',confirmationRequired:true};
}
let basket=Object.create(null);
try{const saved=JSON.parse(localStorage.getItem(key)||'{}');for(const [slug,n] of Object.entries(saved)){const p=products.get(slug);if(eligible(p)&&Number.isInteger(n)&&n>0&&n<=p.max)basket[slug]=n;}}catch{}
const money=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100);
function save(){try{localStorage.setItem(key,JSON.stringify(basket));}catch{} render();}
function render(){
const root=document.getElementById('basket-items');if(!root)return;root.replaceChildren();
let total=0;
for(const [slug,n] of Object.entries(basket)){
const p=products.get(slug);total+=p.price*n;
const row=document.createElement('p');row.textContent=p.name+' × '+n+' · '+money(p.price*n)+' · '+(p.status==='available'?'Subject to confirmation':'Availability and price to be confirmed')+' ';
const remove=document.createElement('button');remove.type='button';remove.textContent='Remove one';remove.setAttribute('aria-label','Remove one '+p.name);remove.onclick=()=>window.ButterfliiBasket.remove(slug);const plus=document.createElement('button');plus.type='button';plus.textContent='Add one';plus.setAttribute('aria-label','Add one '+p.name);plus.disabled=n>=p.max;plus.onclick=()=>window.ButterfliiBasket.add(slug);const clear=document.createElement('button');clear.type='button';clear.textContent='Remove item';clear.setAttribute('aria-label','Remove item '+p.name);clear.onclick=()=>window.ButterfliiBasket.remove(slug,true);row.append(plus,remove,clear);root.append(row);
}
document.getElementById('basket-total').textContent=money(total);
document.getElementById('basket-count').textContent=String(Object.values(basket).reduce((a,b)=>a+b,0));
if(!Object.keys(basket).length)root.textContent='Your basket is empty.';
const checkout=document.getElementById('basket-checkout');if(checkout)checkout.disabled=!Object.keys(basket).length;
const delivery=document.getElementById('basket-delivery-cost');if(delivery)delivery.textContent=destination==='collection'?'Collection terms to be confirmed':destination?'Quote required':'Choose a destination';
const grand=document.getElementById('basket-grand-total');if(grand)grand.textContent='Not yet confirmed';
}
window.ButterfliiBasket={add(slug){const p=products.get(slug);if(!eligible(p))return false;const n=basket[slug]||0;if(n>=p.max)return false;basket[slug]=n+1;save();return true;},remove(slug,all=false){if(!Object.hasOwn(basket,slug))return false;if(all||basket[slug]===1)delete basket[slug];else basket[slug]--;save();return true;},setDestination(value){if(value!==''&&!destinations.includes(value))return false;destination=value;render();return true;},summary,clear(){basket=Object.create(null);save();},items(){return Object.entries(basket).map(([slug,quantity])=>({slug,quantity}));}};
render();
})();
