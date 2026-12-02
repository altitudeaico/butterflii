import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {handleStaging,stagingSettings} from './staging-runtime.ts'
import {stagingOrigin} from './staging-checkout.ts'
import {fixture,env} from '../tests/helpers/staging-fixture.mjs'
const make=(path='/api/staging/config',method='GET',headers={})=>new Request(stagingOrigin+path,{method,headers})
test('staging gates fail closed without database/provider/authentication access',async t=>{
 const upstream=t.mock.method(globalThis,'fetch',async()=>{throw Error('Network must not run')})
 for(const override of [{BUTTERFLII_ENVIRONMENT:'production'},{STAGING_CHECKOUT_ENABLED:'false'},{STRIPE_TEST_SECRET_KEY:'rk_live_fixture'},{STRIPE_TEST_SECRET_KEY:'sk_live_fixture'},{STAGING_DATABASE:undefined}]){
  assert.equal(stagingSettings({...env,...override}).ready,false)
  assert.notEqual((await handleStaging(make('/api/checkout','POST'),{...env,...override})).status,200)
 }
 // Guest checkout does not depend on HQ settings; the parent order view does.
 for(const override of [{HQ_URL:'https://evil.example'},{HQ_PUBLISHABLE_KEY:'sb_secret_fixture'},{STAGING_PARENT_IDS:''},{STAGING_PARENT_IDS:'bad'}]){
  const s=stagingSettings({...env,...override});assert.equal(s.ready,true);assert.equal(s.adminReady,false)
  const config=await (await handleStaging(make(),{...env,...override})).json();assert.equal(config.ready,true);assert.equal(config.hqUrl,undefined);assert.equal(config.hqPublishableKey,undefined)
  assert.equal((await handleStaging(make('/api/staging/orders','GET',{Origin:stagingOrigin,Authorization:'Bearer parent'}),{...env,...override},{query:async()=>{throw Error('Database must not run')}})).status,503)
 }
 assert.equal((await handleStaging(new Request('https://butterfliiartstudio.com/api/staging/config'),env)).status,404)
 assert.equal((await handleStaging(new Request('https://butterfliiartstudio.com/api/checkout',{method:'POST',headers:{Origin:'https://butterfliiartstudio.com'}}),env)).status,404)
 const config=await (await handleStaging(make(),env)).json();assert.equal(config.ready,true);assert.equal(config.guest,true);assert.equal(JSON.stringify(config).includes('rk_test_'),false)
 assert.equal((await handleStaging(make('/api/staging/orders','GET',{Origin:'https://evil.example'}),env)).status,403)
 assert.equal((await handleStaging(make('/api/staging/orders','GET',{Origin:stagingOrigin}),env)).status,401)
 assert.equal((await handleStaging(make('/api/checkout','POST',{Origin:'https://evil.example'}),env)).status,403)
 assert.equal(upstream.mock.callCount(),0)
})
test('real SQL reservation, retry, payment, replay, stock and notification previews form one journey',async t=>{
 const f=await fixture();t.after(()=>f.db.close());t.mock.method(globalThis,'fetch',f.provider)
 const id=randomUUID(),body={orderId:id,items:[{slug:'lemons',quantity:1}],delivery:'collection'}
 for(const token of ['artist','unlisted','expired',null])assert.equal((await f.request('/api/staging/orders','GET',undefined,token)).status,token===null?401:403)
 const create=await f.request('/api/checkout','POST',body,null);assert.equal(create.status,200,await create.clone().text());const checkout=await create.json();assert.equal(checkout.orderId,id)
 const session=[...f.sessions.values()][0];assert.match(session.success_url,/shop\.html\?order=.+&checkout=return$/)
 assert.equal((await f.request('/api/checkout','POST',body,null)).status,200)
 assert.equal(f.sessions.size,1)
 let inventory=(await f.db.query("SELECT stock,reserved FROM butterflii.inventory i JOIN butterflii.products p ON p.id=i.product_id WHERE p.slug='lemons'")).rows[0];assert.deepEqual(inventory,{stock:1,reserved:1})
 assert.equal((await f.request('/api/checkout','POST',{...body,orderId:randomUUID()})).status,409)
 assert.equal((await f.request('/api/checkout','POST',{...body,items:[{slug:'sunset',quantity:1}]})).status,409)
 session.status='complete';session.payment_status='paid'
 assert.equal((await f.webhook(session)).status,204)
 assert.equal((await f.webhook(session)).status,204)
 const reconcile=await f.request('/api/staging/reconcile?id='+id,'POST',undefined,null);assert.equal(reconcile.status,200,await reconcile.clone().text());const confirmation=await reconcile.json();assert.equal(confirmation.order.status,'paid');assert.equal(confirmation.order.notifications.length,3);assert.equal(JSON.stringify(confirmation).includes(session.id),false)
 inventory=(await f.db.query("SELECT stock,reserved FROM butterflii.inventory i JOIN butterflii.products p ON p.id=i.product_id WHERE p.slug='lemons'")).rows[0];assert.deepEqual(inventory,{stock:0,reserved:0})
 assert.equal((await f.db.query('SELECT count(*)::int n FROM butterflii.orders')).rows[0].n,1)
 assert.equal((await f.db.query('SELECT count(*)::int n FROM butterflii.staging_notification_outbox')).rows[0].n,3)
 const orders=await (await f.request('/api/staging/orders')).json();assert.equal(orders.orders[0].status,'paid');assert.equal(orders.orders[0].notifications,3)
 const catalogue=await (await f.request('/api/staging/catalogue','GET',undefined,null)).json();assert.equal(catalogue.products.find(p=>p.slug==='lemons').available,false)
 await assert.rejects(f.db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE butterflii_storefront');await tx.exec('SELECT * FROM butterflii.orders')}),/permission denied/)
 await assert.rejects(f.db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE anon');await tx.exec('SELECT butterflii.staging_orders()')}),/permission denied/)
})
test('lost provider response retries same order without double stock; cancellation releases only verified expiry',async t=>{
 const f=await fixture();t.after(()=>f.db.close());t.mock.method(globalThis,'fetch',f.provider)
 const id=randomUUID(),body={orderId:id,items:[{slug:'giraffe',quantity:1}],delivery:'collection'};f.loseResponse()
 assert.equal((await f.request('/api/checkout','POST',body)).status,503)
 assert.equal((await f.db.query('SELECT sum(reserved)::int n FROM butterflii.inventory')).rows[0].n,1)
 assert.equal((await f.request('/api/checkout','POST',body)).status,200);assert.equal(f.sessions.size,1)
 f.setUnavailable(true);assert.equal((await f.request('/api/staging/reconcile?id='+id+'&cancel=1','POST')).status,503)
 assert.equal((await f.db.query('SELECT sum(reserved)::int n FROM butterflii.inventory')).rows[0].n,1)
 f.setUnavailable(false);const result=await (await f.request('/api/staging/reconcile?id='+id+'&cancel=1','POST')).json();assert.equal(result.order.status,'expired');assert.equal(result.order.notifications.length,0)
 assert.equal((await f.db.query('SELECT sum(reserved)::int n FROM butterflii.inventory')).rows[0].n,0)
 assert.equal((await f.db.query('SELECT sum(stock)::int n FROM butterflii.inventory')).rows[0].n,9)
})
test('tampered prices, delivery, quantity, provider evidence and webhook signature cannot confirm payment',async t=>{
 const f=await fixture();t.after(()=>f.db.close());t.mock.method(globalThis,'fetch',f.provider)
 const id=randomUUID(),body={orderId:id,items:[{slug:'sunset',quantity:1}],delivery:'collection'}
 for(const input of [{...body,total:1},{...body,delivery:'international'},{...body,items:[{slug:'sunset',quantity:1,price:1}]},{...body,items:[{slug:'sunset',quantity:2}]}])assert.equal((await f.request('/api/checkout','POST',input)).status,400)
 assert.equal(f.createCalls,0);assert.equal((await f.request('/api/checkout','POST',body)).status,200)
 const session=[...f.sessions.values()][0];session.status='complete';session.payment_status='paid';session.amount_total=1
 assert.equal((await f.request('/api/staging/reconcile?id='+id,'POST')).status,503)
 assert.equal((await f.worker.fetch(new Request(stagingOrigin+'/api/staging/stripe-webhook',{method:'POST',body:'{}',headers:{'Stripe-Signature':'invalid'}}),env)).status,400)
 assert.equal((await f.db.query('SELECT status FROM butterflii.orders')).rows[0].status,'pending')
 assert.equal((await f.db.query('SELECT count(*)::int n FROM butterflii.staging_notification_outbox')).rows[0].n,0)
})

test('staging health is truthful while production health remains disabled',async()=>{
 const {default:worker}=await import('./storefront-worker.ts')
 const ready=await (await worker.fetch(new Request(stagingOrigin+'/api/health'),env)).json()
 assert.equal(ready.checkout,'test-only')
 const production=await (await worker.fetch(new Request('https://butterfliiartstudio.com/api/health'),env)).json()
 assert.equal(production.checkout,'disabled')
})

test('prepared Hyperdrive identity inherits bounded functions without table access or runtime membership',async t=>{
 const f=await fixture();t.after(()=>f.db.close())
 const access=await f.db.transaction(async tx=>{
  await tx.exec('SET LOCAL ROLE butterflii_staging_login')
  return (await tx.query("SELECT butterflii.staging_catalogue() AS products,pg_has_role(current_user,'butterflii_checkout_runtime','MEMBER') AS runtime_member")).rows[0]
 })
 assert.equal(access.products.length,9)
 assert.equal(access.runtime_member,false)
 await assert.rejects(f.db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE butterflii_staging_login');await tx.exec('SELECT * FROM butterflii.orders')}),/permission denied/)
 await assert.rejects(f.db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE butterflii_staging_login');await tx.exec('UPDATE butterflii.inventory SET stock=99')}),/permission denied/)
 const role=(await f.db.query("SELECT rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname='butterflii_staging_login'")).rows[0]
 assert.ok(Object.values(role).every(value=>value===false))
})
