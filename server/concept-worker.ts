interface Env { ASSETS: { fetch(request: Request): Promise<Response> } }
export default {
 async fetch(request: Request, env: Env): Promise<Response> {
  const path=new URL(request.url).pathname;
  if(path==='/api'||path.startsWith('/api/'))return Response.json({error:'Design preview only'},{status:404,headers:{'Cache-Control':'no-store'}});
  const response=await env.ASSETS.fetch(request);
  const headers=new Headers(response.headers);
  headers.set('X-Robots-Tag','noindex, nofollow');
  headers.set('Referrer-Policy','strict-origin-when-cross-origin');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
 }
};
