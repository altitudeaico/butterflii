import {createServer} from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.cwd(),out=path.join(root,'dist-public');
execFileSync(process.execPath,['scripts/build-studio-release.cjs'],{cwd:root});
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.mp4':'video/mp4'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://local');let file=path.resolve(out,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(out+path.sep)&&file!==out)throw Error('path');if((await stat(file)).isDirectory())file=path.join(file,'index.html');const body=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(body);}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote']});
const output=process.env.MOBILE_SCREENSHOTS||'test-output/studio-mobile';await mkdir(output,{recursive:true});
try{
 for(const width of [320,360,390,430,768,1440]){
  const phone=width<=760,context=await browser.newContext({viewport:{width,height:844},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/functions/v1/**',route=>route.abort());
  for(const route of ['index.html','selected-works.html','elsie.html','commission-enquiry.html']){
   await page.goto(origin+'/'+route);await page.locator('html.mobile-nav-ready').waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' overflow '+width);
   const toggle=page.getByRole('button',{name:'Open menu',exact:true});
   assert.equal(await toggle.isVisible(),phone);
   if(phone){
    assert.ok((await toggle.boundingBox()).height>=44);await toggle.click();const menu=page.getByRole('dialog',{name:'Studio menu'});await menu.waitFor();
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');assert.equal(await page.evaluate(()=>document.querySelector('#studio-mobile-menu').matches(':modal')),true);
    for(const link of await menu.getByRole('link').all())assert.ok((await link.boundingBox()).height>=44);
    await page.screenshot({path:path.join(output,width+'-'+route.replace('.html','')+'-menu.png')});
    await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('.mobile-menu-toggle').getAttribute('aria-expanded')==='false');assert.equal(await menu.isVisible(),false);assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await toggle.evaluate(e=>e===document.activeElement),true);
   }else assert.equal(await page.locator('header > nav').isVisible(),true);
   if(route==='index.html'){
    await page.locator('#room-scene.is-ready').waitFor();await page.locator('#room-backdrop').evaluate(i=>i.decode());
    if(phone){const title=await page.locator('.room-title').boundingBox(),header=await page.locator('header').boundingBox();assert.ok(title.y>header.y+header.height,'hero text clears header');for(const control of await page.locator('.feature-controls button').all()){const bounds=await control.boundingBox();assert.ok(bounds&&title.y>=bounds.y+bounds.height+12,'hero text clears artwork controls');}}
   }
   if(route==='commission-enquiry.html'&&phone){
    const status=page.getByRole('status').filter({hasText:'Step 1 of 6'});assert.equal(await status.isVisible(),true);
    await page.getByLabel('Just exploring',{exact:true}).check();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('status').filter({hasText:'Step 2 of 6'}).waitFor();await page.locator('#reference-picker img').evaluateAll(imgs=>Promise.all(imgs.map(i=>{i.loading='eager';return i.decode().catch(()=>{throw Error('Artwork image did not load: '+i.src)})})));
   }
   if(route==='index.html'||route==='selected-works.html'){
    const portrait=await page.locator('.gallery-piece:not([data-orientation="landscape"])').evaluateAll(items=>items.map(f=>{const frame=f.querySelector('.gallery-display').getBoundingClientRect(),opening=f.querySelector('.gallery-canvas').getBoundingClientRect();return {w:frame.width,h:frame.height,aspect:opening.width/opening.height}}));
    for(const p of portrait){assert.ok(Math.abs(p.aspect-.8)<.002,'Portrait openings use 4:5');assert.ok(Math.abs(p.w-portrait[0].w)<1&&Math.abs(p.h-portrait[0].h)<1,'Portrait frames match dimensions');}
    if(route==='index.html')page.homePortrait=portrait[0];else {assert.ok(Math.abs(portrait[0].w-page.homePortrait.w)<1&&Math.abs(portrait[0].h-page.homePortrait.h)<1,'Home and gallery share portrait dimensions');}
   }
   for(const card of await page.locator('.art-label').all()){
    if(!await card.isVisible())continue;
    const layout=await card.evaluate(c=>{const t=c.querySelector('strong').getBoundingClientRect(),l=c.querySelector('img').getBoundingClientRect();return {titleBottom:t.bottom,logoTop:l.top,logoWidth:l.width,font:parseFloat(getComputedStyle(c.querySelector('strong')).fontSize)}});
    assert.ok(layout.titleBottom<=layout.logoTop,'Butterfly stays in the View row below the title');assert.ok(layout.logoWidth<=14.1,'Compact butterfly logo');assert.ok(layout.font<=(phone?12:16),'Compact label title');
   }
   await page.screenshot({path:path.join(output,width+'-'+route.replace('.html','')+'.png'),fullPage:false});
   if(route==='selected-works.html'){
    const golden=page.locator('[data-slug="golden-hour"] .art-label');assert.equal(await golden.getAttribute('data-corner'),'top-right');assert.equal(await golden.getAttribute('data-mobile-corner'),'top-right');
    const photo=page.locator('[data-slug="golden-hour"] .gallery-photo');assert.equal(await photo.evaluate(i=>getComputedStyle(i).objectFit),'contain');assert.ok((await photo.getAttribute('src')).includes('art-golden-hour-portrait.jpg'));const fitted=await photo.evaluate(i=>{const r=i.getBoundingClientRect();return {opening:r.width/r.height,image:i.naturalWidth/i.naturalHeight}});assert.ok(Math.abs(fitted.opening-fitted.image)<0.003,'Golden Hour frame opening matches image aspect without padding');await photo.evaluate(i=>i.decode());await page.locator('[data-slug="golden-hour"]').screenshot({path:path.join(output,width+'-golden-hour.png')});
    await page.getByRole('button',{name:'About Wedding Gift',exact:true}).click();
    await page.locator('#work-image').evaluate(i=>i.decode());assert.equal(await page.locator('#work-title').textContent(),'Wedding Gift');
    await page.getByRole('button',{name:'Watch Wedding Gift: the delivery',exact:true}).click();
    const video=page.locator('#media-dialog video');assert.ok((await video.getAttribute('src')).endsWith('wedding-gift-handover.mp4'));assert.equal(await video.getAttribute('autoplay'),null);
    await page.getByRole('button',{name:'Close media',exact:true}).click();await page.getByRole('button',{name:'Close artwork details',exact:true}).click();
    const nextPage=page.getByRole('navigation',{name:'Gallery pages',exact:true}).getByRole('button',{name:'Next',exact:true});
    while(await nextPage.isEnabled()){
     await nextPage.click();
     const sizes=await page.locator('.gallery-piece:not([data-orientation="landscape"]) .gallery-display').evaluateAll(items=>items.map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height}}));
     for(const size of sizes)assert.ok(Math.abs(size.w-page.homePortrait.w)<1&&Math.abs(size.h-page.homePortrait.h)<1,'Every gallery page uses the same portrait frame dimensions');
    }

   }

  }
  if(phone){
   await page.goto(origin+'/');await page.getByRole('button',{name:'Open menu',exact:true}).click();await page.getByRole('navigation',{name:'Mobile navigation',exact:true}).getByRole('link',{name:'Selected works',exact:true}).click();await page.waitForURL(url=>url.pathname==='/selected-works.html');assert.ok(new URL(page.url()).searchParams.has('v'),'Gallery navigation requests the current release');assert.equal(await page.getByRole('button',{name:'About Wedding Gift',exact:true}).isVisible(),true);assert.equal(await page.getByRole('dialog',{name:'Studio menu'}).isVisible(),false);
   await page.getByRole('button',{name:'Open menu',exact:true}).click();await page.setViewportSize({width:1024,height:768});await page.getByRole('dialog',{name:'Studio menu'}).waitFor({state:'hidden'});assert.equal(await page.getByRole('dialog',{name:'Studio menu'}).isVisible(),false);assert.equal(await page.locator('header > nav').isVisible(),true);
  }
  assert.deepEqual(errors,[]);await context.close();console.log('Studio layout and navigation passed at '+width+'px');
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
