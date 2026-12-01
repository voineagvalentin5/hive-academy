// Knowledge checks for the lesson pages. Nothing is stored and nothing is sent anywhere:
// the answers stay in the page. Each .q has data-answer (the index of the right option)
// and data-right (a sentence that explains it).
(function () {
  'use strict';
  document.querySelectorAll('.q').forEach(function (q) {
    var answer = Number(q.getAttribute('data-answer'));
    var why = q.getAttribute('data-right') || '';
    var fb = q.querySelector('.q__fb');
    var opts = Array.prototype.slice.call(q.querySelectorAll('.q__opts button'));
    opts.forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        opts.forEach(function (b) { b.classList.remove('is-right', 'is-wrong'); });
        if (i === answer) {
          btn.classList.add('is-right');
          fb.textContent = 'Right. ' + why;
        } else {
          btn.classList.add('is-wrong');
          fb.textContent = 'Not quite. Try another.';
        }
      });
    });
  });
})();
