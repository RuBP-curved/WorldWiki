const VERSION='1.5.0';
const SHA256='227ca7a73958cc1dbb80ea6345746d8350ff34b64f6d8b3f354a2fb24e7eafe8';
const page=new URL('./WorldWiki.html',self.location).href;
const prefix='ww-shell:'+self.registration.scope+':';
const current=prefix+SHA256;

async function download(){
 const response=await fetch(page+'?build='+SHA256,{
  cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(15000)
 });
 if(response.status!==200||!response.headers.get('content-type')?.startsWith('text/html'))throw Error('HTML unavailable');
 const bytes=await response.arrayBuffer();
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==SHA256)throw Error('Incomplete release');
 return new Response(bytes,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const verified=await download();
 await (await caches.open(current)).put(page,verified);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 const old=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==current);
 await Promise.allSettled(old.slice(0,-1).map(k=>caches.delete(k)));
})()));
self.addEventListener('message',e=>{
 if(e.data==='version')e.source?.postMessage({type:'ww-version',version:VERSION});
});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||req.mode!=='navigate'||url.origin!==self.location.origin||url.pathname!==new URL(page).pathname)return;
 event.respondWith((async()=>{
  const cache=await caches.open(current);
  const saved=await cache.match(page);
  if(saved)return saved;
  try{
   const r=await download();
   await cache.put(page,r.clone()).catch(()=>{});
   return r;
  }catch{
   for(const key of (await caches.keys()).reverse()){
    if(!key.startsWith(prefix))continue;
    const backup=await caches.match(page,{cacheName:key});
    if(backup)return backup;
   }
   return Response.error();
  }
 })());
});
