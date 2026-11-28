'use strict';
const grid=document.getElementById('products');
for(const [slug,p] of Object.entries(window.ARTWORKS||{})){const url=new URL('artwork.html?piece='+encodeURIComponent(slug),location.href);const shareUrl=new URL('art/'+encodeURIComponent(slug)+'.html',location.href).href;const card=document.createElement('article');const img=document.createElement('img');img.src=p.image;img.alt=p.name;img.loading='lazy';const body=document.createElement('div');const title=document.createElement('h2');title.textContent=p.name;const desc=document.createElement('p');desc.textContent=p.medium+' · '+(['sold','reserved','display'].includes(p.status)?'':p.price+' · ')+({'pending-review':'Availability to be confirmed',available:'Available',reserved:'Reserved',sold:'Sold',display:'Gallery only'}[p.status]||'Availability to be confirmed');const link=document.createElement('a');link.className='cta';link.href=url.href;link.textContent='View artwork';const share=document.createElement('button');share.type='button';share.textContent='Share';share.addEventListener('click',async()=>{try{if(navigator.share){await navigator.share({title:p.name,url:shareUrl});}else if(navigator.clipboard){await navigator.clipboard.writeText(shareUrl);document.getElementById('status').textContent='Artwork link copied.';}else{window.prompt('Copy artwork link',shareUrl);}}catch(e){if(e.name!=='AbortError')window.prompt('Copy artwork link',shareUrl);}});body.append(title,desc,link,document.createTextNode(' '),share);card.append(img,body);grid.append(card);}

const merch=document.getElementById('merchandise');if(merch)for(const p of window.MERCHANDISE||[]){const card=document.createElement('article');if(p.image){const img=document.createElement('img');img.src=p.image;img.alt=p.name;img.loading='lazy';card.append(img);}const body=document.createElement('div');const title=document.createElement('h2');title.textContent=p.name;const desc=document.createElement('p');desc.textContent=p.desc;const price=document.createElement('p');price.textContent='£'+p.price.toFixed(2)+' · Coming soon';body.append(title,desc,price);card.append(body);merch.append(card);}

if(new URLSearchParams(location.search).get('basket-test')==='1'&&window.ButterfliiBasket){
document.getElementById('basket-preview').hidden=false;
document.getElementById('basket-destination').addEventListener('change',e=>window.ButterfliiBasket.setDestination(e.target.value));
document.getElementById('basket-clear').onclick=()=>window.ButterfliiBasket.clear();
const confirm=window.ButterfliiConfirmation.createPreview(window.ButterfliiBasket);
const panel=document.getElementById('confirmation-preview'),review=document.getElementById('basket-checkout');
const money=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100);
document.getElementById('basket-preview').addEventListener('click',e=>{if(e.target!==review&&!panel.contains(e.target))panel.hidden=true;},true);
document.getElementById('basket-destination').addEventListener('change',()=>panel.hidden=true);
document.getElementById('confirmation-close').onclick=()=>{panel.hidden=true;review.focus();};
review.onclick=()=>{
 const receipt=confirm();
 if(!receipt){panel.hidden=true;document.getElementById('basket-message').textContent='Choose collection or delivery and add at least one item to review the simulation.';return;}
 document.getElementById('confirmation-reference').textContent='Fictional reference: '+receipt.reference;
 const list=document.getElementById('confirmation-items');list.replaceChildren();
 for(const line of receipt.lines){const li=document.createElement('li');const name=window.ARTWORKS[line.slug]?.name||(window.MERCHANDISE||[]).find(p=>p.id===line.slug)?.name||line.slug;li.textContent=name+' × '+line.quantity+' · '+money(line.subtotal);list.append(li);}
 document.getElementById('confirmation-cost').textContent='Indicative subtotal: '+money(receipt.subtotal)+' · Final total not confirmed';
 document.getElementById('confirmation-destination').textContent=receipt.destination+' · Costs and arrangements to be confirmed';
 document.getElementById('basket-message').textContent='Simulation only. No order has been placed.';
 panel.hidden=false;document.getElementById('confirmation-title').focus();
};
function addButton(card,slug){const b=document.createElement('button');b.type='button';b.textContent='Add to test basket';b.onclick=()=>{panel.hidden=true;document.getElementById('status').textContent=window.ButterfliiBasket.add(slug)?'Added to test basket.':'Item unavailable or quantity limit reached.';};card.querySelector('div').append(b);}
Object.entries(window.ARTWORKS||{}).forEach(([slug,p],i)=>{if(!['sold','reserved','display'].includes(p.status))addButton(grid.children[i],slug);});
(window.MERCHANDISE||[]).forEach((p,i)=>addButton(merch.children[i],p.id));
}
