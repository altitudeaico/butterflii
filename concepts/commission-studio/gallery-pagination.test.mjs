import test from 'node:test';
import assert from 'node:assert/strict';
import {galleryWorks,paginate,pageForAnchor} from './gallery-data.mjs';
test('eleven originals paginate without omissions or duplicates on desktop and mobile',()=>{
 assert.equal(galleryWorks.length,11);
 for(const size of [6,3]){
  const pages=paginate(galleryWorks,1,size).pages;
  const all=Array.from({length:pages},(_,i)=>paginate(galleryWorks,i+1,size).items).flat();
  assert.deepEqual(all.map(w=>w.slug),galleryWorks.map(w=>w.slug));
  assert.equal(new Set(all.map(w=>w.slug)).size,11);
 }
 assert.deepEqual([1,2].map(p=>paginate(galleryWorks,p,6).items.length),[6,5]);
 assert.deepEqual([1,2,3,4].map(p=>paginate(galleryWorks,p,3).items.length),[3,3,3,2]);
});
test('URL pages clamp safely and resizing retains the first visible artwork',()=>{
 assert.equal(paginate(galleryWorks,999,6).page,2);
 assert.equal(paginate(galleryWorks,-1,3).page,1);
 assert.equal(paginate(galleryWorks,'invalid',3).page,1);
 const page=pageForAnchor(2,6,3);
 assert.equal(page,3);
 assert.equal(paginate(galleryWorks,page,3).items[0].slug,paginate(galleryWorks,2,6).items[0].slug);
 assert.equal(pageForAnchor(2,3,6),1);
});
test('portfolio data has no purchase metadata and preserves per-work label positions',()=>{
 const corners=['top-left','top-right','bottom-left','bottom-right'];
 for(const work of galleryWorks){
  assert.ok(corners.includes(work.cardPosition));assert.ok(corners.includes(work.mobileCardPosition));
  assert.equal(work.price,undefined);assert.equal(work.checkout,undefined);
 }
 assert.equal(galleryWorks[0].slug,'wedding-gift');assert.ok(galleryWorks[0].id);assert.equal(galleryWorks.find(w=>w.slug==='lemons').cardPosition,'bottom-left');
});
