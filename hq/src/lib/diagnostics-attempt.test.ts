import test from 'node:test'
import assert from 'node:assert/strict'
import {guardedAttempt,attemptKey} from './diagnostics-attempt.ts'
type Deps=Parameters<typeof guardedAttempt>[1]
function fixture(){
 const map=new Map<string,string>();let locked=false,calls=0
 const deps:Deps={
  lock:async cb=>{if(locked)return cb(false);locked=true;try{return await cb(true)}finally{locked=false}},
  storage:()=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>{map.set(k,v)}}),
  availability:async()=>2000,now:()=>1000,
  execute:async allowed=>{assert.equal(allowed(),true);calls++;return {status:'uncertain'}}
 }
 return {deps,map,calls:()=>calls,run:()=>guardedAttempt(()=>true,deps)}
}
test('concurrent tabs and reload share one persistent attempt',async()=>{
 const f=fixture();const first=f.run()
 assert.deepEqual(await f.run(),{status:'disabled'})
 await first
 assert.equal(f.calls(),1);assert.equal(f.map.get(attemptKey),'1')
 assert.deepEqual(await guardedAttempt(()=>true,{...f.deps}),{status:'already_attempted'})
 assert.equal(f.calls(),1)
})
test('unknown existing marker blocks execution',async()=>{
 const f=fixture();f.map.set(attemptKey,'unknown')
 assert.deepEqual(await f.run(),{status:'already_attempted'});assert.equal(f.calls(),0)
})
test('lock rejection and storage exceptions fail closed',async()=>{
 for(const mode of ['lock','read','write','readback']){
 const f=fixture()
 if(mode==='lock')f.deps.lock=async()=>{throw Error('secret')}
 if(mode==='read')f.deps.storage=()=>{throw Error('secret')}
 if(mode==='write')f.deps.storage=()=>({getItem:()=>null,setItem:()=>{throw Error('secret')}})
 if(mode==='readback')f.deps.storage=()=>({getItem:()=>null,setItem:()=>{}})
 assert.notEqual((await f.run()).status,'success');assert.equal(f.calls(),0)
 }
})
test('expiry and revoked permission block execution',async()=>{
 const f=fixture();f.deps.availability=async()=>1000
 assert.deepEqual(await f.run(),{status:'disabled'});assert.equal(f.calls(),0)
 let allowed=true;f.deps.availability=async()=>{allowed=false;return 2000}
 assert.deepEqual(await guardedAttempt(()=>allowed,f.deps),{status:'disabled'});assert.equal(f.calls(),0)
})
test('execution exception preserves marker and prevents retry',async()=>{
 const f=fixture();f.deps.execute=async()=>{throw Error('secret')}
 assert.deepEqual(await f.run(),{status:'uncertain'})
 assert.equal(f.map.get(attemptKey),'1')
 assert.deepEqual(await f.run(),{status:'already_attempted'})
})
