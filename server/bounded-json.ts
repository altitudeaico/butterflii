import {UpstreamError} from './checkout-diagnostics.ts'
export async function boundedJson(input:string|URL,init:RequestInit,ms=5000):Promise<any>{
 const controller=new AbortController()
 let timer:ReturnType<typeof setTimeout>|undefined
 try{
  return await Promise.race([
   (async()=>{const r=await fetch(input,{...init,redirect:'manual',signal:controller.signal});if(controller.signal.aborted)throw Error('Upstream unavailable');if(r.status>=300&&r.status<400)throw new UpstreamError(r.status,{code:'unexpected_redirect'});if(!r.ok){let e:any;try{e=(await r.json())?.error}catch{}throw new UpstreamError(r.status,{code:e?.code,type:e?.type,requestId:r.headers.get('request-id')})}const value=await r.json();if(controller.signal.aborted)throw Error('Upstream unavailable');return value})(),
   new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Upstream timeout'))},ms)})
  ])
 }finally{if(timer!==undefined)clearTimeout(timer);controller.abort()}
}
