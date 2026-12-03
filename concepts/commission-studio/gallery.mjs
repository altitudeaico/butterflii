import {galleryWorks,paginate,pageForAnchor} from './gallery-data.mjs';
const fullGallery=document.body.dataset.view==='gallery';
const media=matchMedia('(max-width:700px)');let pageSize=media.matches?3:6;let currentPage=Number(new URLSearchParams(location.search).get('page'))||1;let currentSlug='';
const corners=['bottom-left','bottom-right','top-left','top-right'];
const labels={'bottom-left':'Lower left','bottom-right':'Lower right','top-left':'Upper left','top-right':'Upper right'};
const workDialog=document.getElementById('work-dialog'),enquiryDialog=document.getElementById('enquiry-dialog');
const workBySlug=Object.fromEntries(galleryWorks.map(w=>[w.slug,w]));
let previousFocus=null;
function openWork(slug){const work=workBySlug[slug];if(!work)return;if(!workDialog.open)previousFocus=document.activeElement;currentSlug=slug;document.getElementById('work-image').src='assets/art-'+slug+'.jpg';document.getElementById('work-image').alt=work.title+', original painting by Elsie';document.getElementById('work-title').textContent=work.title;document.getElementById('work-description').textContent=work.description;const index=galleryWorks.findIndex(w=>w.slug===slug);document.getElementById('work-counter').textContent='Work '+(index+1)+' of '+galleryWorks.length;document.getElementById('previous-work').disabled=index===0;document.getElementById('next-work').disabled=index===galleryWorks.length-1;if(!workDialog.open)workDialog.showModal()}
function renderGallery(focus=false){
 const root=document.getElementById('gallery-grid');root.replaceChildren();
 const result=paginate(galleryWorks,currentPage,pageSize);currentPage=result.page;
 const shown=fullGallery?result.items:galleryWorks.slice(0,3);
 for(const work of shown){
 const figure=document.createElement('figure');figure.className='gallery-piece';figure.dataset.slug=work.slug;
 const display=document.createElement('div');display.className='gallery-display';
 const canvas=document.createElement('div');canvas.className='gallery-canvas';
 const photo=document.createElement('img');photo.className='gallery-photo';photo.src='assets/art-'+work.slug+'.jpg';photo.alt=work.title+', original painting by Elsie';photo.loading='lazy';canvas.append(photo);
 const card=document.createElement('button');card.type='button';card.className='art-label';card.dataset.corner=work.cardPosition;card.dataset.mobileCorner=work.mobileCardPosition;card.setAttribute('aria-label','About '+work.title);card.setAttribute('aria-haspopup','dialog');
 const logo=document.createElement('img');logo.src='assets/butterflii-logo.png';logo.alt='';logo.setAttribute('aria-hidden','true');
 const artist=document.createElement('span');artist.className='artist';artist.textContent='Elsie';
 const title=document.createElement('strong');title.textContent=work.title;
 const medium=document.createElement('span');medium.className='medium';medium.textContent='Acrylic on canvas';
 const about=document.createElement('span');about.className='about';about.append(document.createTextNode('About this work'));const plus=document.createElement('b');plus.textContent='+';plus.setAttribute('aria-hidden','true');about.append(plus);card.append(logo,artist,title,medium,about);card.onclick=()=>openWork(work.slug);canvas.append(card);display.append(canvas);figure.append(display);
 const tools=document.createElement('details');tools.className='placement-tools';const summary=document.createElement('summary');summary.textContent='Preview label placement';tools.append(summary);
 for(const mobile of [false,true]){
  const note=document.createElement('p');note.textContent=mobile?'Mobile position':'Desktop position';tools.append(note);const options=document.createElement('div');options.className='corner-options';options.setAttribute('role','group');options.setAttribute('aria-label',work.title+' '+note.textContent.toLowerCase());
  for(const corner of corners){const button=document.createElement('button');button.type='button';button.textContent=labels[corner];button.setAttribute('aria-pressed',String(corner===(mobile?work.mobileCardPosition:work.cardPosition)));button.onclick=()=>{if(mobile){work.mobileCardPosition=corner;card.dataset.mobileCorner=corner}else{work.cardPosition=corner;card.dataset.corner=corner}for(const b of options.children)b.setAttribute('aria-pressed',String(b===button))};options.append(button)}tools.append(options)
 }
 const note=document.createElement('p');note.textContent='Design review only. Refresh restores the saved positions.';tools.append(note);figure.append(tools);document.getElementById('gallery-grid').append(figure);
}

 const status=document.getElementById('gallery-status');
 if(fullGallery){
  status.textContent='Showing '+(result.start+1)+'–'+(result.start+result.items.length)+' of '+result.total+' works';
  const nav=document.getElementById('gallery-pagination');nav.replaceChildren();
  const add=(label,target,disabled=false,active=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;if(active)b.setAttribute('aria-current','page');b.onclick=()=>{currentPage=target;const url=new URL(location.href);url.searchParams.set('page',String(target));history.pushState({page:target},'',url);renderGallery(true)};nav.append(b)};
  add('Previous',currentPage-1,currentPage===1);for(let n=1;n<=result.pages;n++)add(String(n),n,false,n===currentPage);add('Next',currentPage+1,currentPage===result.pages);
 }else status.textContent='Three works from the portfolio';
 if(focus){document.getElementById('gallery-heading').focus({preventScroll:true});document.getElementById('selected-works').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})}
}
renderGallery();
media.addEventListener('change',event=>{const next=event.matches?3:6;currentPage=pageForAnchor(currentPage,pageSize,next);pageSize=next;if(fullGallery){const u=new URL(location.href);u.searchParams.set('page',String(currentPage));history.replaceState({page:currentPage},'',u)}renderGallery()});
window.addEventListener('popstate',()=>{currentPage=Number(new URLSearchParams(location.search).get('page'))||1;renderGallery(true)});
function moveWork(delta){const index=galleryWorks.findIndex(w=>w.slug===currentSlug);const next=galleryWorks[index+delta];if(next)openWork(next.slug)}
document.getElementById('previous-work').onclick=()=>moveWork(-1);document.getElementById('next-work').onclick=()=>moveWork(1);
workDialog.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();moveWork(-1)}if(event.key==='ArrowRight'){event.preventDefault();moveWork(1)}});
for(const b of document.querySelectorAll('.room [data-work]'))b.addEventListener('click',()=>openWork(b.dataset.work));
document.getElementById('close-work').onclick=()=>workDialog.close();workDialog.addEventListener('close',()=>{const target=previousFocus?.isConnected?previousFocus:document.getElementById('gallery-heading');target?.focus({preventScroll:true})});document.getElementById('close-enquiry').onclick=()=>enquiryDialog.close();const enquire=document.getElementById('enquire');if(enquire)enquire.onclick=()=>enquiryDialog.showModal();document.getElementById('work-enquire').onclick=()=>{workDialog.close();enquiryDialog.showModal()};
