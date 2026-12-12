const prefix = 'ideas-shell-' + self.registration.scope + '-'
const cacheName = prefix + '__BUILD__'
const assets = ['index.html','icon-192.png','icon-512.png','manifest.webmanifest']
const paths = assets.map(path=>new URL(path,self.registration.scope).href)
self.addEventListener('install', event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(paths.map(url=>new Request(url,{cache:'reload'})))))
})
self.addEventListener('activate', event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET')return
  const url=new URL(req.url)
  url.search=''
  const key=url.href===self.registration.scope?paths[0]:url.href
  if(!paths.includes(key))return
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(key))||fetch(req)))
})
