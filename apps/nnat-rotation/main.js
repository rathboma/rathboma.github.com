// The start page, the shared play area, and switching between activities.
window.Play = (function () {
  const R = window.Rot;
  const $ = (id) => document.getElementById(id);
  const ROUNDS = 5;
  const activities = {};
  let els = null;
  let current = null;
  let session = 0;

  const ui = {
    ROUNDS,
    get els() {
      return els;
    },
    // Each start of an activity gets a new session number, so old animations can tell they should stop.
    session: () => session,
    alive: (token) => token === session,

    prompt(icon, text) {
      els.prompt.innerHTML = `${icon ? `<span class="p-icon">${icon}</span>` : ''}<span class="p-text">${text}</span>`;
    },
    coach(html) {
      els.coach.innerHTML = html || '';
    },
    // Buttons under the boards. kind: 'primary' | 'turn' | 'big' | 'small'.
    controls(list) {
      els.controls.innerHTML = '';
      list.forEach(({ label, onClick, kind, aria }) => {
        const b = document.createElement('button');
        b.className = `btn ${kind || ''}`;
        b.innerHTML = label;
        if (aria) b.setAttribute('aria-label', aria);
        b.addEventListener('click', onClick);
        els.controls.appendChild(b);
      });
    },
    dots(results, at) {
      els.dots.innerHTML = '';
      for (let i = 0; i < ROUNDS; i++) {
        const d = document.createElement('span');
        const r = results[i];
        d.className = `dot${r === true ? ' good' : r === false ? ' miss' : r === 'done' ? ' done' : ''}${i === at ? ' current' : ''}`;
        els.dots.appendChild(d);
      }
    },
    levelTag(text) {
      els.levelTag.textContent = text || '';
    },
    // '2', '3' or 'fold': sets how big the squares are.
    layout(kind) {
      els.boards.dataset.n = kind;
    },
    between(text) {
      els.between.textContent = text;
      els.between.classList.toggle('arrow', text === '→');
    },
    // Clear both boards and put the left card back to its start position.
    resetBoards() {
      els.leftRot.style.transition = 'none';
      els.leftRot.style.transform = '';
      els.leftRot.style.setProperty('--counter', '0deg');
      els.leftRot.className = 'card-rot';
      els.leftRot.innerHTML = '';
      els.trail.innerHTML = '';
      els.right.innerHTML = '';
      els.right.className = '';
    },
    finishSet(good, { title, again, next }) {
      ui.prompt('🎉', title || 'All done!');
      ui.coach(`You got <b>${good} of ${ROUNDS}</b>.`);
      ui.resetBoards();
      els.boards.hidden = true;
      ui.controls(next ? [{ label: next.label, onClick: next.onClick, kind: 'primary big' }] : [{ label: 'Play again', onClick: again, kind: 'primary big' }]);
    },
    showBoards() {
      els.boards.hidden = false;
    },
  };

  function register(name, activity) {
    activities[name] = activity;
  }

  function route() {
    const name = location.hash.replace('#', '');
    session += 1;
    if (!activities[name]) {
      current = null;
      els.home.hidden = false;
      els.play.hidden = true;
      if (activities.bug && activities.bug.renderLevelPick) activities.bug.renderLevelPick($('level-pick'));
      window.scrollTo(0, 0);
      return;
    }
    current = name;
    els.home.hidden = true;
    els.play.hidden = false;
    ui.levelTag('');
    ui.coach('');
    ui.controls([]);
    ui.showBoards();
    ui.resetBoards();
    activities[name].start();
    window.scrollTo(0, 0);
  }

  function boot() {
    els = {
      home: $('home'), play: $('play'), prompt: $('prompt'), coach: $('coach'), controls: $('controls'),
      dots: $('dots'), levelTag: $('level-tag'), boards: $('boards'), between: $('between'),
      leftWrap: $('left-wrap'), leftRot: $('left-rot'), trail: $('trail'), right: $('right'),
    };
    document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => {
      location.hash = b.dataset.start;
    }));
    $('home-btn').addEventListener('click', () => {
      location.hash = '';
    });
    window.addEventListener('hashchange', route);
    Object.values(activities).forEach((a) => a.init && a.init());
    route();
  }

  return { ui, register, boot, current: () => current };
})();
