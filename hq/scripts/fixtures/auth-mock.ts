let listener:(event:string,session:any)=>void=()=>{}
let session:any=null
let role='super_admin'
let delay=0
export const fixture={
 change(event:string,id:string|null,token:string,nextRole:string,ms=0){
  role=nextRole;delay=ms;session=id?{user:{id},access_token:token}:null;listener(event,session)
 }
}
export const supabase={
 auth:{getSession:async()=>({data:{session}}),onAuthStateChange:(cb:typeof listener)=>{listener=cb;return {data:{subscription:{unsubscribe(){listener=()=>{}}}}}},signOut:async()=>fixture.change('SIGNED_OUT',null,'','')},
 from:()=>({select:()=>({eq:(_key:string,id:string)=>({single:async()=>{const r=role,d=delay;await new Promise(resolve=>setTimeout(resolve,d));return {data:{id,role:r},error:null}}})})})
}
