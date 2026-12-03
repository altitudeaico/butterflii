import {test} from 'node:test';import assert from 'node:assert/strict';import {coverScene} from './room-layout.mjs';
test('the painting and photographed frame share the same transform across screen sizes',()=>{
 for(const [w,h,iw,ih,opening] of [[2048,1280,1672,941,[1193,302,225,302]],[1366,768,1672,941,[1193,302,225,302]],[1024,900,1672,941,[1193,302,225,302]],[390,844,1024,1536,[337,394,351,400]],[430,932,1024,1536,[337,394,351,400]]]){
  const focus=iw>ih?.72:.5;const f=coverScene(w,h,iw,ih,focus);assert.ok(f.width>=w-.001&&f.height>=h-.001);assert.ok(Math.abs(f.left-(w-f.width)*focus)<.001);assert.ok(Math.abs(f.top*2+f.height-h)<.001);
  const [x,y,pw,ph]=opening;const canvas={x:f.left+f.width*x/iw,y:f.top+f.height*y/ih,w:f.width*pw/iw,h:f.height*ph/ih};
  assert.ok(Math.abs(canvas.x-(f.left+x*f.scale))<.001);assert.ok(Math.abs(canvas.y-(f.top+y*f.scale))<.001);assert.ok(canvas.x>=0&&canvas.x+canvas.w<=w);assert.ok(canvas.y>=0&&canvas.y+canvas.h<=h);
 }
});
test('invalid room dimensions do not produce broken geometry',()=>{for(const dimensions of [[0,1,1,1],[1,-1,1,1],[1,1,NaN,1]])assert.throws(()=>coverScene(...dimensions),RangeError)});
