// 只負責顯示通知，不快取網頁，所以不會讓人看到舊版。
self.addEventListener('push', (event) => {
  const { title = '開桌', body = '', url = '/', tag } = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(title, { body, tag, renotify: !!tag, icon: '/icon-192.png', badge: '/icon-192.png', data: { url } }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (open) => {
    if (!open.length) return self.clients.openWindow(url);
    const page = await open[0].focus();
    return page.navigate(url).catch(() => self.clients.openWindow(url));
  }));
});
