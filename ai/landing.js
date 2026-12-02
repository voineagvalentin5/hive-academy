/* AI & Creativity landing page: shows how far you have got in each lab (kept on this device only). */
(function () {
  'use strict';
  try {
    var d = JSON.parse(localStorage.getItem('hive-ai-labs-v1'));
    var labs = (d && d.v === 1 && d.labs) || {};
    document.querySelectorAll('[data-lab]').forEach(function (card) {
      var l = labs[card.getAttribute('data-lab')];
      var n = l && l.done ? l.done.length : 0;
      var total = Number(card.getAttribute('data-total')) || 0;
      var p = card.querySelector('.progress');
      if (!p || n === 0) return;
      p.textContent = n >= total ? 'Finished: all ' + total + ' rounds.' : 'You have finished ' + n + ' of ' + total + ' rounds.';
      p.hidden = false;
    });
  } catch (e) { /* no storage: the page works without it */ }
})();
