let listener:(event:string,session:any)=>void=()=>{}
let session:any=null
let role='super_admin'
let delay=0
const pending=new Map<string,()=>void>()
const completed:string[]=[]
export const fixture={
 pending:(id:string)=>pending.has(id),
 completed:(id:string)=>completed.includes(id),
 release(id:string){const release=pending.get(id);if(!release)throw new Error('No pending profile');release()},
 change(event:string,id:string|null,token:string,nextRole:string,ms=0){
  role=nextRole;delay=ms;session=id?{user:{id},access_token:token}:null;listener(event,session)
 }
}
export const supabase={
 auth:{getSession:async()=>({data:{session}}),onAuthStateChange:(cb:typeof listener)=>{listener=cb;return {data:{subscription:{unsubscribe(){listener=()=>{}}}}}},signOut:async()=>fixture.change('SIGNED_OUT',null,'','')},
 from:()=>({select:()=>({eq:(_key:string,id:string)=>({single:async()=>{const r=role,d=delay;if(d)await new Promise<void>(resolve=>pending.set(id,()=>{pending.delete(id);resolve()}));completed.push(id);return {data:{id,role:r},error:null}}})})})
}
