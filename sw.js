// RS-FACEIT notifications only. Nothing is cached here, so site updates always arrive.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
  let d={};try{d=e.data?.json()||{};}catch(_error){/* show a plain notification */}
  e.waitUntil(self.registration.showNotification(d.title||'RS-FACEIT',{body:d.body||'',tag:d.kind||'rs',renotify:true,icon:'icon-192.png',badge:'icon-192.png',data:{kind:d.kind||''}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const kind=e.notification.data?.kind||'';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async list=>{
    const page=list[0];
    if(page){page.postMessage({notification:kind});return page.focus();}
    return self.clients.openWindow('./');
  }));
});
