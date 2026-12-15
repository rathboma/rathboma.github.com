// Switches between the two activities and starts them.
(function () {
  const R = window.Rot;
  const tabs = document.querySelectorAll('.tab');
  const started = {};

  function show(mode) {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.mode === mode)));
    document.getElementById('mode-bug').hidden = mode !== 'bug';
    document.getElementById('mode-turn').hidden = mode !== 'turn';
    R.store.set('mode', mode);
    if (!started[mode]) {
      started[mode] = true;
      (mode === 'bug' ? window.FollowTheBug : window.TurnIt).init();
    }
  }

  tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.mode)));
  show(R.store.get('mode', 'bug'));
})();
