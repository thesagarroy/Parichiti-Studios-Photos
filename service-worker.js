/**
 * SERVICE WORKER FOR PASSPORT PHOTO GENERATOR
 * 
 * This service worker enables offline functionality and caching
 * for the passport photo generator PWA.
 */

const CACHE_NAME = 'passport-photo-v7';
const urlsToCache = [
  './',
  './index.html',
  './editor.html',
  './print.html',
  './css/styles.css',
  './js/mattingEngine.js',
  './js/printService.js',
  './js/app.js',
  './js/editor.js',
  './js/photoUpload.js',
  './js/canvasRenderer.js',
  './js/pdfGenerator.js',
  './lib/mediapipe/selfie_segmentation.js',
  './lib/mediapipe/selfie_segmentation.tflite',
  './lib/mediapipe/selfie_segmentation_landscape.tflite',
  './lib/mediapipe/selfie_segmentation_solution_simd_wasm_bin.js',
  './lib/mediapipe/selfie_segmentation_solution_simd_wasm_bin.wasm',
  './lib/mediapipe/selfie_segmentation_solution_wasm_bin.js',
  './lib/mediapipe/selfie_segmentation_solution_wasm_bin.wasm',
  './manifest.json',
  // CDN resources will be cached on first load
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.6.1/cropper.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.6.1/cropper.min.css'
];

// Install event - cache resources
self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Caching files');
        return cache.addAll(urlsToCache.map(url => new Request(url, { cache: 'reload' })))
          .catch(err => {
            // Some resources might fail (CDN), but continue anyway
            console.warn('Service Worker: Some resources failed to cache', err);
          });
      })
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log('Service Worker: Deleting old cache', cache);
            return caches.delete(cache);
          }
        })
      );
    })
    .then(() => self.clients.claim())
  );
});

// Fetch event - network first for app files so updates reach existing users immediately
self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) {
          return cachedResponse;
        }
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('Offline - resource unavailable', {
          status: 503,
          statusText: 'Service Unavailable'
        });
      })
  );
});

// Message event - communicate with main thread
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cache) => caches.delete(cache))
        );
      })
    );
  }
});

console.log('Service Worker: Loaded');
