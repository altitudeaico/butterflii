// Full storefront -> Worker -> real disposable PostgreSQL -> mocked Stripe browser regression.
// Every browser request is intercepted. No external network, credentials, charges or messages.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
import {fixture,env,parentId} from '../tests/helpers/staging-fixture.mjs';
import {stagingOrigin} from '../server/staging-checkout.ts';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=resolve('dist-public'),hqRoot=resolve('dist-staging'),hq=env.HQ_URL;
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}:{})});let current;
const originalFetch=globalThis.fetch;globalThis.fetch=(...args)=>current.provider(...args);
const types={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.css':'text/css','.webmanifest':'application/manifest+json'};
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
try{
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  current=await fixture();const f=current,errors=[],external=[];let role='parent',checkoutRequests=0,loseNext=false,holdCheckout,releaseCheckout;
  const context=await browser.newContext({viewport,serviceWorkers:'block'});
  await context.route('**/*',async route=>{
   try{
    const r=route.request(),url=new URL(r.url());
    if(url.origin===hq){
     assert.ok(['/auth/v1/token','/auth/v1/logout','/auth/v1/user','/rest/v1/profiles'].includes(url.pathname),'Expected fixture auth path: '+url.pathname);
     const user={id:parentId,aud:'authenticated',role:'authenticated',email:'parent@example.invalid',app_metadata:{},user_metadata:{}};
     const profile={id:parentId,role:role==='artist'?'artist':'super_admin',display_name:'Fixture parent'};
     const body=url.pathname==='/rest/v1/profiles'?profile:url.pathname==='/auth/v1/user'?user:{access_token:role,token_type:'bearer',expires_in:3600,refresh_token:'fixture-refresh',user};
     return route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':stagingOrigin,'Access-Control-Allow-Headers':r.headers()['access-control-request-headers']||'apikey,content-type,authorization,x-client-info,accept-profile','Access-Control-Allow-Methods':'GET,POST,OPTIONS'},body:JSON.stringify(body)});
    }
    if(url.origin==='https://checkout.stripe.com'){
     const s=f.sessions.get(url.pathname.split('/').at(-1));assert.ok(s,'Fixture checkout exists');
     if(url.pathname.startsWith('/fixture-pay/')){s.status='complete';s.payment_status='paid';return route.fulfill({contentType:'text/html',body:'<p>Mock payment complete.</p><script>location.replace('+JSON.stringify(s.success_url)+')</script>'});}
     return route.fulfill({contentType:'text/html',body:'<h1>Mock Stripe test checkout</h1><p>No real payment provider is contacted.</p><button onclick="document.getElementById(\'decline\').hidden=false">Use declined test card</button><p id="decline" hidden>Test card declined. Choose another test card.</p><a href="/fixture-pay/'+s.id+'">Complete mock test payment</a> <a href="'+escape(s.cancel_url)+'">Back to shop</a>'});
    }
    if(![stagingOrigin,'https://butterfliiartstudio.com'].includes(url.origin)){external.push(url.origin);return route.abort();}
    if(url.pathname.startsWith('/api/')){
     if(url.pathname==='/api/checkout'){checkoutRequests++;if(holdCheckout)await holdCheckout;}
     const req=new Request(r.url(),{method:r.method(),headers:r.headers(),...(['POST','PUT'].includes(r.method())?{body:r.postData()||undefined}:{})});
     const result=await f.worker.fetch(req,env);
     if(url.pathname==='/api/checkout'&&loseNext){loseNext=false;return route.abort('failed');}
     return route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body:await result.text()});
    }
    const base=url.pathname.startsWith('/hq/')?hqRoot:root;
    let file=resolve(base,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(base+sep))return route.abort();
    if(url.pathname.startsWith('/hq/')&&!extname(url.pathname))file=resolve(base,'hq/index.html');
    return route.fulfill({status:200,contentType:types[extname(file)]||'application/octet-stream',body:await readFile(file)});
   }catch(error){errors.push(error.message);return route.fulfill({status:500,body:'Fixture failure'});}
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  const go=path=>page.goto(stagingOrigin+path);
  async function login(p=page){await p.locator('#staging-login').waitFor({state:'visible'});await p.getByLabel('Email',{exact:true}).fill('parent@example.invalid');await p.getByLabel('Password',{exact:true}).fill('fixture-only');await p.getByRole('button',{name:'Sign in to view all test orders'}).click();try{await p.locator('#staging-basket').waitFor({state:'visible'});}catch(error){throw Error(error.message+'; sign-in status: '+await p.locator('#staging-status').innerText()+'; fixture errors: '+errors.join('; '));}}
  const buy=(p,name)=>p.locator('#products article').filter({has:p.getByRole('heading',{name,exact:true})}).getByRole('button',{name:'Buy now (test)'});
  await page.goto('https://butterfliiartstudio.com/shop.html');assert.equal(await page.locator('#staging-purchase').count(),0);assert.equal(await page.getByRole('button',{name:'Buy now (test)'}).count(),0);
  // Signed-out guest: buy without any HQ sign-in.
  await go('/shop.html');await page.getByText('No sign-in needed.',{exact:false}).waitFor();assert.equal(await page.locator('#staging-orders').isVisible(),false);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Mobile page fits');
  await buy(page,'Lemons').click();await buy(page,'Lemons').click();assert.equal(await page.getByRole('button',{name:'Remove Lemons'}).count(),1);
  await page.locator('#staging-delivery').selectOption('quote');assert.equal(await page.locator('#staging-pay').isDisabled(),true);await page.locator('#staging-delivery').selectOption('collection');
  await page.getByRole('button',{name:'Remove Lemons'}).click();assert.equal(await page.locator('#staging-pay').isDisabled(),true);await buy(page,'Lemons').click();
  // Real Web Lock coordinates two guest tabs during an in-flight checkout.
  const second=await context.newPage();await second.goto(stagingOrigin+'/shop.html');await buy(second,'Lemons').click();
  holdCheckout=new Promise(r=>releaseCheckout=r);const started=page.waitForRequest(r=>new URL(r.url()).pathname==='/api/checkout');await page.locator('#staging-pay').click();const sent=await started;assert.equal(sent.headers()['authorization'],undefined,'Guest checkout sends no credential');
  await second.locator('#staging-pay').click();await second.getByText('Checkout is already running in another tab.').waitFor();assert.equal(checkoutRequests,1);releaseCheckout();holdCheckout=null;
  await page.getByRole('heading',{name:'Mock Stripe test checkout'}).waitFor();
  await page.getByRole('button',{name:'Use declined test card'}).click();await page.getByText('Test card declined. Choose another test card.').waitFor();
  assert.equal((await f.db.query('SELECT status FROM butterflii.orders')).rows[0].status,'pending');
  await page.getByRole('link',{name:'Complete mock test payment'}).click();await page.locator('#staging-result').filter({hasText:'Test payment confirmed'}).waitFor();
  assert.equal((await f.db.query('SELECT count(*)::int n FROM butterflii.staging_notification_outbox')).rows[0].n,3);
  const lemon=page.locator('#products article').filter({has:page.getByRole('heading',{name:'Lemons',exact:true})}).locator('button.staging-buy');assert.equal(await lemon.isDisabled(),true);
  // Parent order view remains behind HQ sign-in.
  await login();await page.locator('#staging-orders').waitFor({state:'visible'});await page.locator('#staging-order-list').getByText(/paid.*3 notification previews/).waitFor();
  const hqPage=await context.newPage();await hqPage.goto(stagingOrigin+'/hq/login');await hqPage.getByRole('button',{name:"I'm an adult"}).click();await hqPage.getByPlaceholder('Email',{exact:true}).fill('parent@example.invalid');await hqPage.getByPlaceholder('Password',{exact:true}).fill('fixture-only');await hqPage.getByRole('button',{name:'Sign in',exact:true}).click();
  const savedOrders=hqPage.getByRole('region',{name:'Saved staging orders'});await savedOrders.waitFor();await savedOrders.getByRole('cell',{name:'paid',exact:true}).waitFor();assert.equal(await savedOrders.getByRole('cell',{name:'3',exact:true}).count(),1);
  await hqPage.getByRole('button',{name:'Sign out',exact:true}).click();await savedOrders.waitFor({state:'hidden'});await hqPage.close();
  await page.locator('#staging-signout').click();assert.equal(await page.locator('#staging-orders').isVisible(),false);assert.equal(await page.locator('#staging-order-list').innerText(),'');assert.equal(await page.locator('#staging-basket').isVisible(),true);
  // A lost browser response retries the same order and same Stripe session.
  await go('/shop.html');await buy(page,'Giraffe').click();loseNext=true;await page.locator('#staging-pay').click();await page.locator('#staging-retry').waitFor({state:'visible'});await page.locator('#staging-pay-status').filter({hasText:'Payment did not start'}).waitFor();assert.match(await page.locator('#staging-pay-status').innerText(),/reserved item are kept/);
  const sessionsBefore=f.sessions.size;await page.locator('#staging-retry').click();await page.getByRole('heading',{name:'Mock Stripe test checkout'}).waitFor();assert.equal(f.sessions.size,sessionsBefore);
  await page.getByRole('link',{name:'Back to shop'}).click();await page.locator('#staging-result').filter({hasText:'Stock has been released'}).waitFor();
  assert.equal((await f.db.query("SELECT count(*)::int n FROM butterflii.orders WHERE status='expired'")).rows[0].n,1);
  assert.equal((await f.db.query('SELECT sum(reserved)::int n FROM butterflii.inventory')).rows[0].n,0);
  // A non-parent HQ account cannot open the order view.
  role='artist';await go('/shop.html');await page.locator('#staging-login').waitFor();await page.getByLabel('Email',{exact:true}).fill('artist@example.invalid');await page.getByLabel('Password',{exact:true}).fill('fixture-only');await page.getByRole('button',{name:'Sign in to view all test orders'}).click();await page.getByText('Parent sign-in required.').waitFor();assert.equal(await page.locator('#staging-orders').isVisible(),false);
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);await context.close();await f.db.close();console.log('Staging purchase browser passed at '+viewport.width+'px: guest success, decline, cancel, retry, duplicate, cross-tab, protected parent view and sign-out.');
 }
}finally{globalThis.fetch=originalFetch;await browser.close();}
