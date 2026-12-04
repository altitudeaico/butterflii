const header=document.querySelector('body > header');
const original=header?.querySelector('nav');
if(header&&original){
 const mobile=matchMedia('(max-width:760px)');
 const button=document.createElement('button');
 button.type='button';button.className='mobile-menu-toggle';button.setAttribute('aria-label','Open menu');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','studio-mobile-menu');
 button.innerHTML='<span>Menu</span><span class="menu-icon" aria-hidden="true"><i></i><i></i></span>';
 const dialog=document.createElement('dialog');dialog.id='studio-mobile-menu';dialog.className='mobile-menu';dialog.setAttribute('aria-label','Studio menu');
 const top=document.createElement('div');top.className='mobile-menu-heading';
 const title=document.createElement('span');title.textContent='Butterflii Art Studio';
 const close=document.createElement('button');close.type='button';close.className='mobile-menu-close';close.textContent='Close';close.setAttribute('aria-label','Close menu');top.append(title,close);
 const nav=original.cloneNode(true);nav.setAttribute('aria-label','Mobile navigation');
 const normalise=path=>path.replace(/\/index\.html$/,'/');
 for(const link of nav.querySelectorAll('a')){const target=new URL(link.href);if(normalise(target.pathname)===normalise(location.pathname))link.setAttribute('aria-current','page');}
 const note=document.createElement('p');note.className='mobile-menu-note';note.textContent='Original art. Private commissions.';
 dialog.append(top,nav,note);document.body.append(dialog);header.append(button);
 const finish=()=>{button.setAttribute('aria-expanded','false');document.documentElement.classList.remove('studio-menu-open');};
 button.addEventListener('click',()=>{if(!mobile.matches)return;dialog.showModal();button.setAttribute('aria-expanded','true');document.documentElement.classList.add('studio-menu-open');});
 close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',finish);
 dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
 nav.addEventListener('click',event=>{if(event.target.closest('a'))dialog.close();});
 mobile.addEventListener('change',event=>{if(!event.matches&&dialog.open)dialog.close();});
 document.documentElement.classList.add('mobile-nav-ready');
}
// Keep the active step visible and give a short progress description on phones.
const progress=document.getElementById('enquiry-progress');
if(progress){
 const status=document.createElement('p');status.className='mobile-step-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');progress.before(status);
 const update=()=>{const steps=[...progress.children],active=steps.findIndex(step=>step.getAttribute('aria-current')==='step');if(active<0)return;status.textContent='Step '+(active+1)+' of '+steps.length+' · '+steps[active].textContent;};
 new MutationObserver(update).observe(progress,{subtree:true,attributes:true,attributeFilter:['aria-current']});update();
}
