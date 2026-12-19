/* Math concept labs · the lesson side of a 3D view. Puts a same-origin 3D page (?embed=1) in an auto-sizing iframe with
   no scroll bars, sends it the lesson's state with postMessage, and listens for its height. If the device has no WebGL,
   or the 3D page reports it cannot draw, the lab's own flat picture is used instead. Nothing leaves the page. */
(function (root) {
  'use strict';
  var heights = {};
  var gl = null;
  function has3D() {
    if (gl !== null) return gl;
    try { var c = document.createElement('canvas'); gl = !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch (e) { gl = false; }
    return gl;
  }
  /* o: { page: 'recipe3d.html', title, fallback: function () { return { node, show(payload) } } | null }
     returns { node, show(payload), is3D } */
  function frame(o) {
    var flat = null;
    function getFlat() { if (!flat && o.fallback) flat = o.fallback(); return flat; }
    if (!has3D()) {
      var f = getFlat();
      if (f) return { node: f.node, show: f.show, is3D: false };
      var empty = document.createElement('div'); empty.hidden = true;
      return { node: empty, show: function () {}, is3D: false };
    }
    var wrap = document.createElement('div'); wrap.className = 'lab3d';
    var ifr = document.createElement('iframe');
    ifr.className = 'lab3d__frame';
    ifr.title = o.title;
    ifr.setAttribute('src', o.page + '?embed=1');
    ifr.setAttribute('allow', 'xr-spatial-tracking; fullscreen');
    ifr.setAttribute('scrolling', 'no');
    if (heights[o.page]) ifr.style.height = heights[o.page] + 'px';
    var full = document.createElement('a');
    full.className = 'lab3d__full'; full.href = o.page;
    full.appendChild(document.createTextNode('Open Full-Screen / Quest 3S WebXR '));
    var arrow = document.createElement('span'); arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '↗'; full.appendChild(arrow);
    wrap.appendChild(ifr); wrap.appendChild(full);
    var ready = false, pending = null, last = null, gone = false;
    function send() {
      if (ready && pending && ifr.contentWindow) { ifr.contentWindow.postMessage({ type: 'hive-lab3d-show', payload: pending }, location.origin); pending = null; }
    }
    function useFlat() {
      if (gone) return; gone = true; window.removeEventListener('message', onMsg);
      var f = getFlat();
      if (f && wrap.parentNode) { wrap.parentNode.replaceChild(f.node, wrap); if (last) f.show(last); }
      else wrap.hidden = true;
    }
    function onMsg(e) {
      if (!wrap.isConnected && ready) { window.removeEventListener('message', onMsg); return; }
      if (e.origin !== location.origin || e.source !== ifr.contentWindow || !e.data) return;
      var t = e.data.type;
      if (t === 'hive-lab3d-ready') { ready = true; if (!pending && last) pending = last; send(); }
      else if (t === 'hive-lab3d-height') {
        var h = Math.round(+e.data.height);
        if (h > 0 && h < 5000) { ifr.style.height = h + 'px'; heights[o.page] = h; }
      } else if (t === 'hive-lab3d-nogl') useFlat();
    }
    window.addEventListener('message', onMsg);
    return {
      node: wrap, is3D: true,
      show: function (payload) {
        last = payload;
        if (gone) { var f = getFlat(); if (f) f.show(payload); return; }
        pending = payload; send();
      }
    };
  }
  root.HiveLab3D = { frame: frame, has3D: has3D };
})(typeof window !== 'undefined' ? window : this);
