/* Lets the AI & Creativity section work offline after one visit (see sw.js). Nothing is sent anywhere. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', function () { navigator.serviceWorker.register('/ai/sw.js', { scope: '/ai/' }).catch(function () {}); });
})();
