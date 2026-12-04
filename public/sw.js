const CACHE_NAME = "khodro-chare-shell-v18";
const CACHE_PREFIX = "khodro-chare-shell-v";
const APP_SHELL = ["/offline.html", "/khodrochare-wordmark.png", "/khodrochare-symbol.png", "/fonts/Vazir.woff2", "/fonts/Vazir-Medium.woff2", "/fonts/Vazir-Bold.woff2"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).catch(() => undefined).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = (await caches.keys()).filter(key => key.startsWith(CACHE_PREFIX));
    // Keep the preceding build's hashed chunks for tabs still using that build.
    const previous = keys.filter(key => key !== CACHE_NAME).sort((a,b) => Number(b.slice(CACHE_PREFIX.length))-Number(a.slice(CACHE_PREFIX.length)))[0];
    await Promise.all(keys.filter(key => key !== CACHE_NAME && key !== previous).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  function remember(response) {
    if (response.ok && response.type !== 'opaque') {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => undefined));
    }
    return response;
  }
  if (request.mode === "navigate") {
    event.respondWith(fetch(request, {cache:'no-store'}).then(response => {
      if (response.headers.get('content-type')?.includes('text/html')) remember(response);
      return response;
    }).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(request, {ignoreSearch:true})) || (await cache.match('/offline.html')) || Response.error();
    }));
    return;
  }
  if (url.pathname.startsWith('/_next/static/')) {
    // Content-hashed Next assets are immutable; warm launches need no network trip.
    event.respondWith((async () => (await caches.match(request)) || remember(await fetch(request)))());
    return;
  }
  if (!["image", "font", "style", "script"].includes(request.destination)) return;
  event.respondWith(fetch(request).then(remember).catch(async () => (await caches.match(request)) || Response.error()));
});

// Push payloads contain a safe in-app route, never an arbitrary external link.
function notificationRoute(value){try{const url=new URL(value||'/home',self.location.origin);return url.origin===self.location.origin&&url.pathname==='/home'?url.href:new URL('/home',self.location.origin).href;}catch{return new URL('/home',self.location.origin).href;}}
self.addEventListener('push',event=>{
 let payload={};try{payload=event.data?.json()||{};}catch{}
 const title=typeof payload.title==='string'?payload.title.slice(0,120):'اعلان خودروچاره';
 event.waitUntil(self.registration.showNotification(title,{requireInteraction:true,body:typeof payload.body==='string'?payload.body.slice(0,500):'برای مشاهده جزئیات اپلیکیشن را باز کنید.',icon:'/khodrochare-symbol.png',badge:'/khodrochare-symbol.png',tag:typeof payload.tag==='string'?payload.tag.slice(0,200):'khodrochare-update',data:{url:notificationRoute(payload.url)}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();const target=notificationRoute(event.notification.data?.url);
 event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const client of windows){if(new URL(client.url).origin!==self.location.origin)continue;const next=await client.navigate(target);if(next)await next.focus();return;}await self.clients.openWindow(target);})());
});
self.addEventListener('pushsubscriptionchange',event=>{event.waitUntil((async()=>{for(const client of await self.clients.matchAll({type:'window'}))client.postMessage({type:'push-subscription-changed'});})());});
