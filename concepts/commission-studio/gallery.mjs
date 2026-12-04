import {renderWorkMedia,openLinkedMedia,closeLinkedMedia,copyDetailLink,detailUrl} from './media.mjs?v=golden-hour';
import {galleryWorks,paginate,pageForAnchor} from './gallery-data.mjs?v=golden-hour';
const fullGallery=document.body.dataset.view==='gallery';
const media=matchMedia('(max-width:700px)');let pageSize=media.matches?3:6;let currentPage=Number(new URLSearchParams(location.search).get('page'))||1;let currentSlug='';
const corners=['bottom-left','bottom-right','top-left','top-right'];
const labels={'bottom-left':'Lower left','bottom-right':'Lower right','top-left':'Upper left','top-right':'Upper right'};
const workDialog=document.getElementById('work-dialog'),enquiryDialog=document.getElementById('enquiry-dialog');
const workBySlug=Object.fromEntries(galleryWorks.map(w=>[w.slug,w]));
let previousFocus=null;
function openWork(slug,sync=true){const work=workBySlug[slug];if(!work)return;if(!workDialog.open)previousFocus=document.activeElement;currentSlug=slug;if(sync)detailUrl(slug,null);renderWorkMedia(slug);document.getElementById('work-image').src=work.imageSrc||'assets/art-'+slug+'.jpg';document.getElementById('work-image').alt=work.title+', original painting by Elsie';document.getElementById('work-title').textContent=work.title;document.getElementById('work-description').textContent=work.description;const index=galleryWorks.findIndex(w=>w.slug===slug);document.getElementById('work-counter').textContent='Work '+(index+1)+' of '+galleryWorks.length;document.getElementById('previous-work').disabled=index===0;document.getElementById('next-work').disabled=index===galleryWorks.length-1;if(!workDialog.open)workDialog.showModal()}
function renderGallery(focus=false){
 const root=document.getElementById('gallery-grid');root.replaceChildren();
 const result=paginate(galleryWorks,currentPage,pageSize);currentPage=result.page;
 const shown=fullGallery?result.items:galleryWorks.slice(0,3);
 for(const work of shown){
 const figure=document.createElement('figure');figure.className='gallery-piece';figure.dataset.slug=work.slug;if(work.cardOrientation||work.orientation)figure.dataset.orientation=work.cardOrientation||work.orientation;
 const display=document.createElement('div');display.className='gallery-display';
 const canvas=document.createElement('div');canvas.className='gallery-canvas';
 const photo=document.createElement('img');photo.className='gallery-photo';photo.src=work.cardImageSrc||work.imageSrc||'assets/art-'+work.slug+'.jpg';photo.alt=work.title+', original painting by Elsie';photo.loading='lazy';if(work.imageFit==='contain'){photo.style.cssText='width:100%;height:100%;left:0;top:0;object-fit:contain;background:#281124'}canvas.append(photo);
 const card=document.createElement('button');card.type='button';card.className='art-label';card.dataset.corner=work.cardPosition;card.dataset.mobileCorner=work.mobileCardPosition;card.setAttribute('aria-label','About '+work.title);card.setAttribute('aria-haspopup','dialog');
 const logo=document.createElement('img');logo.src='assets/butterflii-logo.png';logo.alt='';logo.setAttribute('aria-hidden','true');
 const title=document.createElement('strong');title.textContent=work.title;
 const about=document.createElement('span');about.className='about';about.append(document.createTextNode('View'),logo);card.append(title,about);card.onclick=()=>openWork(work.slug);canvas.append(card);display.append(canvas);figure.append(display);
 document.getElementById('gallery-grid').append(figure);
}

 const status=document.getElementById('gallery-status');
 if(fullGallery){
  status.textContent='Showing '+(result.start+1)+'–'+(result.start+result.items.length)+' of '+result.total+' works';
  const nav=document.getElementById('gallery-pagination');nav.replaceChildren();
  const add=(label,target,disabled=false,active=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;if(active)b.setAttribute('aria-current','page');b.onclick=()=>{currentPage=target;const url=new URL(location.href);url.searchParams.set('page',String(target));history.pushState({page:target},'',url);renderGallery(true)};nav.append(b)};
  add('Previous',currentPage-1,currentPage===1);for(let n=1;n<=result.pages;n++)add(String(n),n,false,n===currentPage);add('Next',currentPage+1,currentPage===result.pages);
 }else status.textContent='';
 if(focus){document.getElementById('gallery-heading').focus({preventScroll:true});document.getElementById('selected-works').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})}
}
renderGallery();
media.addEventListener('change',event=>{const next=event.matches?3:6;currentPage=pageForAnchor(currentPage,pageSize,next);pageSize=next;if(fullGallery){const u=new URL(location.href);u.searchParams.set('page',String(currentPage));history.replaceState({page:currentPage},'',u)}renderGallery()});
window.addEventListener('popstate',()=>{currentPage=Number(new URLSearchParams(location.search).get('page'))||1;renderGallery();const q=new URLSearchParams(location.search),slug=q.get('work');closeLinkedMedia();if(slug&&workBySlug[slug])openWork(slug,false);else if(workDialog.open)workDialog.close();openLinkedMedia()});
function moveWork(delta){const index=galleryWorks.findIndex(w=>w.slug===currentSlug);const next=galleryWorks[index+delta];if(next)openWork(next.slug)}
document.getElementById('previous-work').onclick=()=>moveWork(-1);document.getElementById('next-work').onclick=()=>moveWork(1);
workDialog.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();moveWork(-1)}if(event.key==='ArrowRight'){event.preventDefault();moveWork(1)}});
for(const b of document.querySelectorAll('.room [data-work]'))b.addEventListener('click',()=>openWork(b.dataset.work));
document.getElementById('close-work').onclick=()=>workDialog.close();workDialog.addEventListener('close',()=>{if(!workDialog.open&&new URLSearchParams(location.search).get('work')===currentSlug&&!new URLSearchParams(location.search).get('media'))detailUrl(null,null,true);const target=previousFocus?.isConnected?previousFocus:document.getElementById('gallery-heading');target?.focus({preventScroll:true})});const enquire=document.getElementById('enquire');if(enquire)enquire.onclick=()=>location.href='commission-enquiry.html';document.getElementById('work-enquire').onclick=()=>location.href='commission-enquiry.html?reference='+encodeURIComponent(currentSlug);

const linkedWork=new URLSearchParams(location.search).get('work');if(linkedWork&&workBySlug[linkedWork])openWork(linkedWork,false);
openLinkedMedia();
const copy=document.createElement('button');copy.type='button';copy.className='detail-share';copy.textContent='Copy link';copy.onclick=()=>copyDetailLink(copy);workDialog.querySelector('.detail-copy').append(copy);
const related=document.getElementById('work-media');workDialog.querySelector('.detail-copy').append(related);
