// Service worker mínimo: solo muestra notificaciones y abre la app al tocarlas (no guarda nada en caché).
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",()=>{});   // requerido por algunos navegadores para poder instalar la app
self.addEventListener("notificationclick",e=>{e.notification.close();
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{const c=l.find(x=>x.url.includes("/trabajadores/"));return c?c.focus():self.clients.openWindow("/trabajadores/")}))});
