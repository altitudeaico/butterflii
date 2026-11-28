let listener:(event:string,session:any)=>void=()=>{}
let current:any={access_token:'super_admin',user:{id:'super_admin'}}
export function emit(role:string|null,event='SIGNED_IN'){
 current=role?{access_token:event==='TOKEN_REFRESHED'&&role==='ops_admin'?'ops_admin_refreshed':role,user:{id:role}}:null
 listener(event,current)
}
export const supabase={auth:{getSession:async()=>({data:{session:current}}),onAuthStateChange:(fn:typeof listener)=>{listener=fn;return {data:{subscription:{unsubscribe(){listener=()=>{}}}}}},signOut:async()=>emit(null,'SIGNED_OUT')},from:()=>({select:()=>({eq:(_key:string,id:string)=>({single:async()=>({data:{id,role:id==='expired'?'ops_admin':id},error:null})})})})}
