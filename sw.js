const CACHE_NAME = 'calculadora-laboral-py-v1';
const urlsToCache = [ '.', 'index.html', 'style.css', 'script.js', 'manifest.json', 'jspdf.umd.min.js', 'html2canvas.min.js', 'docx.js', 'icon-192.png', 'icon-512.png' ];
self.addEventListener('install', event => { event.waitUntil( caches.open(CACHE_NAME).then(cache => { return cache.addAll(urlsToCache); }) ); });
self.addEventListener('fetch', event => { event.respondWith( caches.match(event.request).then(response => { return response || fetch(event.request); }) ); });