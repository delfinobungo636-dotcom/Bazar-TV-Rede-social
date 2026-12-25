importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

// Lê a configuração Firebase passada dinamicamente no registo do Service Worker (sem chaves hardcoded no repositório)
const swParams = new URL(self.location.href).searchParams;
const swFirebaseConfig = {
  apiKey: swParams.get('apiKey') || '',
  authDomain: swParams.get('authDomain') || '',
  projectId: swParams.get('projectId') || '',
  storageBucket: swParams.get('storageBucket') || '',
  messagingSenderId: swParams.get('messagingSenderId') || '',
  appId: swParams.get('appId') || '',
};

if (swFirebaseConfig.apiKey && swFirebaseConfig.projectId) {
  firebase.initializeApp(swFirebaseConfig);
  const messaging = firebase.messaging();

  // Trata notificações Push recebidas com a app em segundo plano ou fechada
  messaging.onBackgroundMessage((payload) => {
    const title = payload?.notification?.title || payload?.data?.title || 'Bazar Social';
    const body = payload?.notification?.body || payload?.data?.body || 'Tens uma nova interação na Bazar Social.';
    const targetUrl = payload?.data?.url || '/notifications';

    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      vibrate: [120, 60, 120],
      data: { url: targetUrl },
    });
  });
}

// Ao tocar na notificação, foca ou abre a rota exata dentro da PWA
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/notifications';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});