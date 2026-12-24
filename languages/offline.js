/* Lets the Languages section work offline after one visit (see sw.js). Nothing is sent anywhere. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', function () { navigator.serviceWorker.register('/languages/sw.js', { scope: '/languages/' }).catch(function () {}); });
})();
