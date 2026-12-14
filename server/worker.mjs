// The build embeds only public web assets in PUBLIC_ASSETS.
export default {
  async fetch(request,env) {
    const {pathname}=new URL(request.url);
    if(pathname==='/api/ranked'){
      try {
        return await ranked(request,env.DB,request.headers.get('oai-authenticated-user-id'));
      } catch {
        return reply({error:'Assessment unavailable. Refresh to resume.'},503);
      }
    }
    if(!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
    const file=PUBLIC_ASSETS[pathname==='/'?'/index.html':pathname];
    if(!file) return new Response('Not found',{status:404});
    return new Response(request.method==='HEAD'?null:file.body,{headers:{
      'Content-Type':file.type+'; charset=utf-8',
      'Cache-Control':'private, no-cache',
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'same-origin'
    }});
  }
};
