'use strict';
(async function(){
 const origin='https://bus-02-integration-candidate-butterflii.olatoyefirm.workers.dev';
 if(location.origin!==origin)return;
 const main=document.querySelector('main');if(!main)return;
 const panel=document.createElement('section');panel.id='staging-purchase';panel.setAttribute('aria-label','Test purchase');
 panel.style.cssText='border:2px solid #76249d;border-radius:18px;padding:24px;margin:24px 0;background:#fff;color:#2a0a3e;overflow-wrap:anywhere';
 panel.innerHTML='<h2>Try a test purchase</h2><p>Test mode. No real money is taken. Use test card details only. Collection is available for this rehearsal; delivery requires a quote. Merchandise is awaiting stock verification.</p><p id="staging-status" role="status" aria-live="polite">Checking test checkout…</p><form id="staging-login" hidden><p>Parent order view (optional, parents only)</p><label>Email <input name="email" type="email" autocomplete="username" required></label><label>Password <input name="password" type="password" autocomplete="current-password" required></label><button type="submit">Sign in to view all test orders</button></form><button id="staging-signout" type="button" hidden>Sign out of parent view</button><div id="staging-basket" hidden><h3>Your test basket</h3><div id="staging-lines"></div><p id="staging-total"></p><label>Collection or delivery <select id="staging-delivery"><option value="collection">Collection by arrangement · £0.00</option><option value="quote">Delivery · quote required</option></select></label><p id="staging-delivery-note"></p><button id="staging-pay" type="button" disabled>Continue to test payment</button><button id="staging-retry" type="button" hidden>Try payment again (same order)</button><p id="staging-pay-status" role="status" aria-live="assertive" style="margin:8px 0 0;font-weight:600"></p></div><section id="staging-confirmation" hidden><h3 tabindex="-1">Test order status</h3><p id="staging-result"></p><button id="staging-check" type="button">Check payment status</button><button id="staging-cancel" type="button">Cancel unpaid checkout</button></section><section id="staging-orders" hidden><h3>Parent order view</h3><p>Saved test orders. Notification records are previews; no customer emails or GHL messages are sent.</p><button id="staging-refresh" type="button">Refresh orders and stock</button><div id="staging-order-list"></div></section>';
 main.prepend(panel);
 const $=id=>document.getElementById(id),message=text=>{$('staging-status').textContent=text;};
 const payStatus=(text,kind='info')=>{const el=$('staging-pay-status');el.textContent=text;el.style.color=kind==='error'?'#b00020':kind==='ok'?'#1b5e20':'#2a0a3e';};
const money=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100);
 const basket=new Set(),buttons=new Map();let products=[],token='',userId='',config,epoch=0,busy=false,orderId='';
 const params=new URLSearchParams(location.search),returnOrder=params.get('order');
 const validId=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('butterflii-staging-auth'):null;
 const attemptKey=()=>'butterflii-staging-attempt-'+(userId||'guest');
 const controls=()=>{for(const [slug,b] of buttons){const p=products.find(p=>p.slug===slug);b.disabled=busy||!p?.available;b.textContent=p?.available?'Buy now (test)':'Unavailable for testing';}render();};
 function reset(){epoch++;token='';userId='';busy=false;$('staging-login').hidden=!config?.hqUrl;$('staging-signout').hidden=true;$('staging-orders').hidden=true;$('staging-order-list').replaceChildren();controls();}
 channel?.addEventListener('message',e=>{if(e.data==='signout'&&token){reset();message('Parent view signed out.');}});
 window.addEventListener('pageshow',e=>{if(e.persisted&&token){reset();message('Parent view signed out.');}});
 async function request(path,method='GET',body){
  const version=epoch,auth=token,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{const r=await fetch(path,{method,headers:{...(auth?{Authorization:'Bearer '+auth}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',redirect:'error',signal:controller.signal});const data=await r.json();if(version!==epoch)throw Error('Session changed. Sign in again.');if((r.status===401||r.status===403)&&auth){reset();throw Error('Parent sign-in required.');}if(!r.ok){const e=Error(data.error||'Test service unavailable.');e.diagnostic=data.diagnostic;throw e;}return data;}finally{clearTimeout(timer);}
 }
 function render(){
  const lines=$('staging-lines');lines.replaceChildren();let total=0;
  for(const slug of basket){const p=products.find(p=>p.slug===slug);if(!p)continue;total+=p.price;const row=document.createElement('p');row.textContent=p.name+' · '+money(p.price)+' ';const remove=document.createElement('button');remove.type='button';remove.textContent='Remove '+p.name;remove.disabled=busy;remove.onclick=()=>{basket.delete(slug);render();};row.append(remove);lines.append(row);}
  if(!basket.size)lines.textContent='Your test basket is empty.';
  $('staging-total').textContent='Item subtotal: '+money(total)+' · '+($('staging-delivery').value==='collection'?'Total: '+money(total):'Delivery quote required');
  $('staging-delivery-note').textContent=$('staging-delivery').value==='collection'?'Collection by arrangement. No delivery charge.':'Contact the studio for a delivery quote. Payment is unavailable for this selection.';
  $('staging-pay').disabled=busy||!basket.size||$('staging-delivery').value!=='collection'||[...basket].some(slug=>!products.find(p=>p.slug===slug)?.available);
  $('staging-delivery').disabled=busy;
 }
 function installButtons(){
  Object.keys(window.ARTWORKS||{}).forEach((slug,i)=>{
   const card=document.querySelectorAll('#products article')[i];if(!card||buttons.has(slug))return;
   const b=document.createElement('button');b.type='button';b.className='staging-buy';b.disabled=true;b.onclick=()=>{basket.add(slug);render();$('staging-basket').scrollIntoView({block:'nearest',behavior:'smooth'});message('Added to your test basket.');};card.querySelector('div').append(b);buttons.set(slug,b);
  });
  const slug=params.get('piece'),link=$('piece-buy');
  if(link&&Object.hasOwn(window.ARTWORKS||{},slug)&&!buttons.has(slug)){const b=document.createElement('button');b.type='button';b.className=link.className;b.disabled=true;b.onclick=()=>{basket.add(slug);render();panel.scrollIntoView({block:'start'});};link.replaceWith(b);buttons.set(slug,b);}
  controls();
 }
 async function refresh(){
  const catalogue=await request('/api/staging/catalogue');products=catalogue.products;
  if(token){
   const orders=await request('/api/staging/orders');const root=$('staging-order-list');root.replaceChildren();
   for(const order of orders.orders){const row=document.createElement('p');row.textContent=order.id+' · '+order.status+' · '+money(order.total)+' · '+order.notifications+' notification previews';root.append(row);}
   if(!orders.orders.length)root.textContent='No saved test orders yet.';
  }
  controls();
 }
 async function check(cancel=false){
  if(!validId(orderId))return;busy=true;controls();$('staging-check').disabled=true;$('staging-cancel').disabled=true;
  try{const data=await request('/api/staging/reconcile?id='+encodeURIComponent(orderId)+(cancel?'&cancel=1':''),'POST');
   const o=data.order;$('staging-confirmation').hidden=false;
   $('staging-result').textContent='Reference: '+o.id+' · '+o.status+' · '+money(o.total)+(o.status==='paid'?' · Test payment confirmed. No real money was taken. '+o.notifications.length+' notification previews recorded.':o.status==='expired'?' · Checkout expired. Stock has been released.':' · Payment is not confirmed. Stock remains reserved until payment or verified expiry.');
   $('staging-cancel').hidden=o.status!=='pending';$('staging-check').hidden=['paid','expired','cancelled'].includes(o.status);
   if(['paid','expired','cancelled'].includes(o.status)){try{localStorage.removeItem(attemptKey());}catch{}basket.clear();$('staging-retry').hidden=true;}
   await refresh();$('staging-confirmation').querySelector('h3').focus();
  }finally{busy=false;controls();$('staging-check').disabled=false;$('staging-cancel').disabled=false;}
 }
 async function checkout(retry=false){
  if(busy||(!retry&&$('staging-pay').disabled))return;
  if(!navigator.locks){message('This browser cannot safely coordinate checkout across tabs. Use a browser with Web Locks support.');return;}
  await navigator.locks.request('butterflii-staging-checkout',{ifAvailable:true},async lock=>{
   if(!lock){message('Checkout is already running in another tab.');return;}
   busy=true;controls();let items=[...basket].sort().map(slug=>({slug,quantity:1}));
   const key=attemptKey();
   try{
    let prior;try{prior=JSON.parse(localStorage.getItem(key)||'null');}catch{}
    if(prior&&validId(prior.orderId)){
     if(!retry&&JSON.stringify(prior.items)!==JSON.stringify(items)){orderId=prior.orderId;$('staging-confirmation').hidden=false;throw Error('A previous checkout needs checking or cancelling before you start a different basket.');}
     orderId=prior.orderId;items=prior.items;
    }else{if(retry)throw Error('No saved checkout to retry.');orderId=crypto.randomUUID();try{localStorage.setItem(key,JSON.stringify({orderId,items}));}catch{throw Error('Allow browser storage to safely retry a test checkout.');}}
    message('Creating your test checkout. Reference: '+orderId);payStatus('Creating your Stripe test checkout… Reference: '+orderId);
    const data=await request('/api/checkout','POST',{orderId,items,delivery:'collection'});
    const next=new URL(data.url);if(next.origin!=='https://checkout.stripe.com'||next.username||next.password||data.orderId!==orderId)throw Error('Unexpected payment destination.');
    location.assign(next.href);
   }catch(error){const d=error.diagnostic,where=d?({reservation:'reserving the artwork',validation:'checking the reservation',stripe:'contacting Stripe',save:'saving the Stripe session',configuration:'checking test configuration'}[d.stage]||'checkout'):'',detail=d?' Failed while '+where+(d.status?' (Stripe HTTP '+d.status+(d.code?', '+d.code:'')+')':'')+(d.requestId?' · Stripe request '+d.requestId:'')+'.':'';message(error.message+' Reference: '+(orderId||'not created'));payStatus('Payment did not start. '+error.message+detail+(orderId?' Your reference '+orderId+' and reserved item are kept. Use “Try payment again (same order)”.':''),'error');$('staging-retry').hidden=!orderId;$('staging-confirmation').hidden=!orderId;}
   finally{busy=false;controls();}
  });
 }
 $('staging-login').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,submit=form.querySelector('button'),version=epoch;submit.disabled=true;const fields=new FormData(form);const password=String(fields.get('password')||'');form.elements.password.value='';
  try{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);let r,data;
   try{r=await fetch(config.hqUrl+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:config.hqPublishableKey,'Content-Type':'application/json'},body:JSON.stringify({email:fields.get('email'),password}),redirect:'error',signal:controller.signal});data=await r.json();}finally{clearTimeout(timer);}
   if(version!==epoch)return;if(!r.ok||typeof data.access_token!=='string'||!validId(data.user?.id))throw Error('Sign-in was unsuccessful.');token=data.access_token;userId=data.user.id;
   await refresh();$('staging-login').hidden=true;$('staging-signout').hidden=false;$('staging-orders').hidden=false;
   message('Signed in to the parent order view.');
  }catch(error){message(error.message||'Sign-in unavailable.');}finally{submit.disabled=false;}
 };
 $('staging-signout').onclick=async()=>{const previous=token;reset();channel?.postMessage('signout');message('Signed out of the parent view. Guest test purchases are still available.');try{await fetch(config.hqUrl+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:config.hqPublishableKey,Authorization:'Bearer '+previous},signal:AbortSignal.timeout(5000)});}catch{/* local state already cleared */}};
 $('staging-delivery').onchange=render;$('staging-pay').onclick=()=>checkout();$('staging-retry').onclick=()=>checkout(true);
 $('staging-check').onclick=()=>check().catch(e=>message(e.message));$('staging-cancel').onclick=()=>check(true).catch(e=>message(e.message));$('staging-refresh').onclick=()=>refresh().catch(e=>message(e.message));
 try{
  config=await request('/api/staging/config');
  if(!config.ready){message('Test checkout setup is incomplete. Payments are unavailable until the test connection is ready.');return;}
  if(config.hqUrl!==undefined&&(config.hqUrl!=='https://ypyxshljancxlvtjlpyo.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.hqPublishableKey)))throw Error('Invalid test configuration.');
  installButtons();await refresh();
  $('staging-basket').hidden=false;$('staging-login').hidden=!config.hqUrl;
  message('Test mode. Choose an available artwork, select collection and continue to Stripe test checkout. No sign-in needed.');
  let saved;try{saved=JSON.parse(localStorage.getItem(attemptKey())||'null');}catch{}
  orderId=validId(returnOrder)?returnOrder:validId(saved?.orderId)?saved.orderId:'';
  if(orderId){$('staging-confirmation').hidden=false;$('staging-retry').hidden=!saved;await check(params.get('checkout')==='cancelled');if(!$('staging-retry').hidden)payStatus('Your previous test checkout (reference '+orderId+') has not reached payment yet. Its item stays reserved. Use “Try payment again (same order)”.','error');}
 }catch{message('Test checkout is unavailable. Please try again later.');}
})();
