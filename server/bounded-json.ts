export async function boundedJson(input:string|URL,init:RequestInit,ms=5000):Promise<any>{
 const controller=new AbortController()
 let timer:ReturnType<typeof setTimeout>|undefined
 try{
  return await Promise.race([
   (async()=>{const r=await fetch(input,{...init,signal:controller.signal});if(!r.ok||controller.signal.aborted)throw Error('Upstream unavailable');const value=await r.json();if(controller.signal.aborted)throw Error('Upstream unavailable');return value})(),
   new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Upstream timeout'))},ms)})
  ])
 }finally{if(timer!==undefined)clearTimeout(timer);controller.abort()}
}
