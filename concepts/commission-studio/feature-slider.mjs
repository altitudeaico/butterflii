import {coverScene} from './room-layout.mjs';
const room=document.getElementById('studio');
const scene=document.getElementById('room-scene');
const backdrop=document.getElementById('room-backdrop');
function fitRoom(){
 if(!backdrop.naturalWidth||!backdrop.naturalHeight)return;
 const fit=coverScene(room.clientWidth,room.clientHeight,backdrop.naturalWidth,backdrop.naturalHeight,matchMedia('(max-width:760px)').matches?.5:.72);
 scene.style.width=fit.width+'px';scene.style.height=fit.height+'px';scene.style.left=fit.left+'px';scene.style.top=fit.top+'px';scene.classList.add('is-ready');
}
backdrop.addEventListener('load',fitRoom);
new ResizeObserver(fitRoom).observe(room);
matchMedia('(max-width:760px)').addEventListener('change',()=>requestAnimationFrame(fitRoom));
fitRoom();
const slides=[...room.querySelectorAll('[data-feature-slide]')];
const controls=[...room.querySelectorAll('[data-feature]')];
const prev=document.getElementById('feature-prev'),nextButton=document.getElementById('feature-next');
const pause=document.getElementById('feature-pause');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const copy=[
 {title:'Original paintings by Elsie.',subtitle:'Private commissions.',link:'Enter the studio',href:'#selected-works'},
 {title:'Meet Elsie.',subtitle:'The artist behind Butterflii.',link:'About Elsie',href:'elsie.html'},
 {title:'A painting of your own.',subtitle:'Made by commission.',link:'Enquire about a commission',href:'commission-enquiry.html'}
];
let current=0,timer=null,paused=reduced.matches;
function stop(){clearTimeout(timer);timer=null}
function schedule(){stop();if(!paused&&!document.hidden)timer=setTimeout(()=>{show((current+1)%slides.length);schedule()},9000)}
function syncPause(){pause.querySelector('path').setAttribute('d',paused?'M8 5l11 7-11 7z':'M9 5v14M15 5v14');pause.setAttribute('aria-label',paused?'Play feature slideshow':'Pause feature slideshow')}
function show(index,announce=false){current=index;slides.forEach((s,i)=>s.hidden=i!==index);controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));const data=copy[index];document.getElementById('feature-title').textContent=data.title;document.getElementById('feature-subtitle').textContent=data.subtitle;const link=document.getElementById('feature-link');link.textContent=data.link;link.href=data.href;if(announce)document.getElementById('feature-status').textContent='Feature '+(index+1)+' of '+slides.length+': '+data.title}
function select(index){paused=true;stop();syncPause();show(index,true)}
controls.forEach((button,i)=>button.addEventListener('click',()=>select(i)));
prev.addEventListener('click',()=>select((current-1+slides.length)%slides.length));nextButton.addEventListener('click',()=>select((current+1)%slides.length));
pause.addEventListener('click',()=>{paused=!paused;syncPause();schedule()});
room.addEventListener('focusin',event=>{stop();if(event.target===pause)return;paused=true;syncPause()});
room.addEventListener('pointerenter',stop);room.addEventListener('pointerleave',schedule);
room.addEventListener('keydown',event=>{if(event.target.closest('.feature-controls')&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();const next=(current+(event.key==='ArrowRight'?1:-1)+slides.length)%slides.length;select(next);(event.key==='ArrowRight'?nextButton:prev).focus()}});
let touchStart=null;
room.addEventListener('touchstart',event=>{touchStart={x:event.changedTouches[0].clientX,y:event.changedTouches[0].clientY}},{passive:true});
room.addEventListener('touchend',event=>{if(!touchStart)return;const x=event.changedTouches[0].clientX-touchStart.x,y=event.changedTouches[0].clientY-touchStart.y;touchStart=null;if(Math.abs(x)>60&&Math.abs(x)>Math.abs(y)*1.5)select((current+(x<0?1:-1)+slides.length)%slides.length)},{passive:true});
document.addEventListener('visibilitychange',schedule);
reduced.addEventListener('change',event=>{if(event.matches){paused=true;stop();syncPause()}});
// Never rotate a feature away while its artwork details are open.
const work=document.getElementById('work-dialog');work.addEventListener('close',schedule);work.addEventListener('focusin',()=>{paused=true;stop();syncPause()});
syncPause();schedule();
