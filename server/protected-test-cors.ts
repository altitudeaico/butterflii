const origin='https://butterfliiartstudio.com'
const base={'Cache-Control':'no-store','Vary':'Origin, Access-Control-Request-Method, Access-Control-Request-Headers','X-Content-Type-Options':'nosniff'}
export function withProtectedTestCors(handler:(request:Request)=>Promise<Response>,method:'GET'|'POST'='POST'){
 return async(request:Request):Promise<Response>=>{
 const allowed=request.headers.get('Origin')===origin
 const headers=new Headers(base)
 if(allowed)headers.set('Access-Control-Allow-Origin',origin)
 const error=(status:number,message:string)=>{const h=new Headers(headers);h.set('Content-Type','application/json');return new Response(JSON.stringify({error:message}),{status,headers:h})}
 if(!allowed)return error(403,'Forbidden')
 if(request.method==='OPTIONS'){
 const requested=request.headers.get('Access-Control-Request-Headers')?.split(',').map(s=>s.trim().toLowerCase())??[]
 if(request.headers.get('Access-Control-Request-Method')!==method||requested.length!==1||requested[0]!=='authorization')return error(403,'Forbidden')
 headers.set('Access-Control-Allow-Methods',method+', OPTIONS')
 headers.set('Access-Control-Allow-Headers','Authorization')
 headers.set('Access-Control-Max-Age','0')
 return new Response(null,{status:204,headers})
 }
 if(request.method!==method)return error(405,'Method not allowed')
 try{
 const response=await handler(request)
 const h=new Headers(response.headers)
 for(const key of [...h.keys()])if(key.toLowerCase().startsWith('access-control-')||key.toLowerCase()==='set-cookie')h.delete(key)
 headers.forEach((value,key)=>h.set(key,value))
 return new Response(response.body,{status:response.status,headers:h})
 }catch{return error(502,'Test failed')}
 }
}
