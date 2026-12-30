// 只負責顯示通知，不快取網頁，所以不會讓人看到舊版。
// 網站在 GitHub Pages 時放在 /Nono/ 底下，所以網址都從自己的位置算起
const at = (path) => new URL(path.replace(/^\//, ''), self.registration.scope).href;
self.addEventListener('push', (event) => {
  const { title = '開桌', body = '', url = '/', tag } = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(title, { body, tag, renotify: !!tag, icon: at('icon-192.png?v=2'), data: { url } }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = at(event.notification.data.url);
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (open) => {
    if (!open.length) return self.clients.openWindow(url);
    const page = await open[0].focus();
    return page.navigate(url).catch(() => self.clients.openWindow(url));
  }));
});
