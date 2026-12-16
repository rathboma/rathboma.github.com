// Follow the Bug: a ladybug sits on the card. Guess where it will be, then watch the picture turn.
(function () {
  const R = window.Rot;
  const ui = window.Play.ui;

  const LEVELS = [
    { name: 'Quarter turn right', n: 2, ops: ['cw'] },
    { name: 'Quarter turns, right and left', n: 2, ops: ['cw', 'ccw'], bee: true },
    { name: 'Quarter turns, bigger grid', n: 3, ops: ['cw', 'ccw'], bee: true },
    { name: 'Half turns, slowly', n: 2, ops: ['r180'], pause: true, bee: true },
    { name: 'Half turns, bigger grid', n: 3, ops: ['r180'], pause: true, bee: true },
    { name: 'Half turns, fast', n: 3, ops: ['r180'], bee: true },
    { name: 'Quarter and half turns', n: [2, 3], ops: ['cw', 'ccw', 'r180'], bee: true },
  ];

  const PROMPTS = {
    cw: ['↻', '<b>Quarter</b> turn <b>right</b>'],
    ccw: ['↺', '<b>Quarter</b> turn <b>left</b>'],
    r180: ['↻↻', '<b>Half</b> turn (upside down)'],
  };

  const state = {
    level: 0, round: 0, results: [], n: 2, op: 'cw', grid: null,
    bug: null, bee: null, guessBug: null, guessBee: null, phase: 'guessBug', busy: false, recorded: false,
  };

  const els = () => ui.els;

  function start() {
    state.level = Math.min(R.store.get('bugLevel', 0), LEVELS.length - 1);
    beginSet();
  }

  function beginSet() {
    state.round = 0;
    state.results = [];
    ui.showBoards();
    ui.levelTag(`Level ${state.level + 1}`);
    newRound();
  }

  // Bee sits on the next square going clockwise around the edge, so "same order" checks work.
  function nextOnRing(pos, n) {
    const ring = n === 2
      ? [[0, 0], [0, 1], [1, 1], [1, 0]]
      : [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
    const i = ring.findIndex(([r, c]) => r === pos[0] && c === pos[1]);
    return ring[(i + 1) % ring.length];
  }

  function newRound() {
    const lvl = LEVELS[state.level];
    state.n = Array.isArray(lvl.n) ? R.pick(lvl.n) : lvl.n;
    state.op = R.pick(lvl.ops);
    state.grid = R.randomGrid(state.n);
    state.guessBug = state.guessBee = null;
    state.recorded = false;
    state.busy = false;

    ui.resetBoards();
    ui.layout(String(state.n));
    ui.between(PROMPTS[state.op][0]);
    ui.prompt(...PROMPTS[state.op]);

    const card = document.createElement('div');
    els().leftRot.appendChild(card);
    R.renderGrid(card, state.grid, state.n);
    R.renderGrid(els().right, state.grid, state.n, { onTap: guess, blank: true });
    els().right.classList.add('answer-blank', 'waiting');

    state.bug = R.standoutCell(state.grid, state.n);
    R.addMarker(card, state.bug, 'bug');
    state.bee = lvl.bee ? nextOnRing(state.bug, state.n) : null;
    if (state.bee) R.addMarker(card, state.bee, 'bee');
    state.phase = 'guessBug';

    ui.coach('Tap where the 🐞 will be.');
    ui.controls([]);
    ui.dots(state.results, state.round);
  }

  // Tapping places the 🐞 guess, then the 🐝 guess. Tapping a square that already has a guess takes it off.
  // The turn only plays when she presses Go, so she can change her mind first.
  function guess(r, c) {
    if (state.busy || !['guessBug', 'guessBee', 'ready'].includes(state.phase)) return;
    const pos = [r, c];
    if (same(state.guessBug, pos)) {
      state.guessBug = null;
    } else if (same(state.guessBee, pos)) {
      state.guessBee = null;
    } else if (!state.guessBug) {
      state.guessBug = pos;
    } else if (state.bee && !state.guessBee) {
      state.guessBee = pos;
    } else {
      ui.coach('Tap a bug to take it off.');
      return;
    }
    drawGuesses();
  }

  function drawGuesses() {
    const right = els().right;
    R.clearMarkers(right);
    if (state.guessBug) R.addMarker(right, state.guessBug, 'bug').classList.add('guess');
    if (state.guessBee) R.addMarker(right, state.guessBee, 'bee').classList.add('guess');

    if (!state.guessBug) {
      state.phase = 'guessBug';
      ui.coach('Tap where the 🐞 will be.');
      ui.controls([]);
    } else if (state.bee && !state.guessBee) {
      state.phase = 'guessBee';
      ui.coach('Now tap where the 🐝 will be.');
      ui.controls([]);
    } else {
      state.phase = 'ready';
      ui.coach('Ready? Tap a bug again to change it.');
      ui.controls([{ label: 'Go! ' + PROMPTS[state.op][0], onClick: () => play(0), kind: 'primary big' }]);
    }
  }

  function setRotation(deg, ms) {
    const rot = els().leftRot;
    R.spin(rot, deg, ms, 'ease-in-out');
  }

  function center(pos, n) {
    return [((pos[1] + 0.5) * 100) / n, ((pos[0] + 0.5) * 100) / n];
  }

  // Draw the path a marker takes for one quarter turn, as an arc around the middle.
  function drawArc(from, n, dirSign, cls) {
    const [x0, y0] = center(from, n);
    const dx = x0 - 50, dy = y0 - 50;
    const rad = Math.hypot(dx, dy);
    // Clockwise on screen (y down): (dx, dy) -> (-dy, dx).
    const [ex, ey] = dirSign > 0 ? [50 - dy, 50 + dx] : [50 + dy, 50 - dx];
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', `M${x0} ${y0} A${rad} ${rad} 0 0 ${dirSign > 0 ? 1 : 0} ${ex} ${ey}`);
    p.setAttribute('class', `arc ${cls}`);
    p.setAttribute('pathLength', '1');
    els().trail.appendChild(p);
    return R.movePos(from, n, dirSign > 0 ? 'cw' : 'ccw');
  }

  function startDot(pos, n, kind) {
    const [x, y] = center(pos, n);
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    t.setAttribute('cx', x);
    t.setAttribute('cy', y);
    t.setAttribute('r', 4);
    t.setAttribute('class', `start-dot ${kind}`);
    els().trail.appendChild(t);
  }

  // Animate the turn. dirSign: 1 = clockwise, -1 = counter-clockwise, 0 = the puzzle's own way.
  async function play(dirSign) {
    const token = ui.session();
    state.busy = true;
    state.phase = 'playing';
    els().right.classList.remove('waiting');
    ui.controls([]);
    const n = state.n;
    const lvl = LEVELS[state.level];
    const sign = dirSign || (state.op === 'ccw' ? -1 : 1);
    const quarters = state.op === 'r180' ? 2 : 1;
    const stepMs = 1100;

    setRotation(0, 0);
    els().trail.innerHTML = '';
    await R.wait(60);
    if (!ui.alive(token)) return;
    startDot(state.bug, n, 'bug');
    if (state.bee) startDot(state.bee, n, 'bee');

    let bugAt = state.bug, beeAt = state.bee;
    if (lvl.pause || quarters === 1) {
      for (let q = 1; q <= quarters; q++) {
        bugAt = drawArc(bugAt, n, sign, 'bug');
        if (beeAt) beeAt = drawArc(beeAt, n, sign, 'bee');
        setRotation(q * 90 * sign, stepMs);
        await R.wait(stepMs + 50);
        if (!ui.alive(token)) return;
        if (q < quarters) {
          ui.coach('<b>One</b> quarter turn…');
          await R.wait(900);
          if (!ui.alive(token)) return;
          ui.coach('<b>Two!</b>');
        }
      }
    } else {
      for (let q = 0; q < quarters; q++) {
        bugAt = drawArc(bugAt, n, sign, 'bug');
        if (beeAt) beeAt = drawArc(beeAt, n, sign, 'bee');
      }
      setRotation(quarters * 90 * sign, stepMs * 1.5);
      await R.wait(stepMs * 1.5 + 50);
      if (!ui.alive(token)) return;
    }
    state.busy = false;
    reveal();
  }

  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

  function reveal() {
    const n = state.n;
    const bugTo = R.movePos(state.bug, n, state.op);
    const beeTo = state.bee ? R.movePos(state.bee, n, state.op) : null;

    R.renderGrid(els().right, R.applyOp(state.grid, n, state.op), n);
    els().right.classList.remove('answer-blank');
    R.addMarker(els().right, bugTo, 'bug');
    if (beeTo) R.addMarker(els().right, beeTo, 'bee');
    const bugRight = same(state.guessBug, bugTo);
    const beeRight = !state.bee || same(state.guessBee, beeTo);
    if (!bugRight) R.addMarker(els().right, state.guessBug, 'miss');
    if (state.bee && !beeRight && !same(state.guessBee, state.guessBug)) R.addMarker(els().right, state.guessBee, 'miss');

    if (!state.recorded) {
      state.results[state.round] = bugRight && beeRight;
      state.recorded = true;
      ui.dots(state.results, state.round);
    }

    if (bugRight && beeRight) ui.coach('<span class="yay">Yes! 🎉</span>');
    else if (!bugRight) ui.coach('Oops! Look where the 🐞 went.');
    else ui.coach('The 🐞 was right! Look where the 🐝 went.');

    ui.controls([
      { label: '↺', onClick: () => !state.busy && play(0), kind: 'turn', aria: 'Watch again' },
      { label: 'Next →', onClick: next, kind: 'primary big' },
    ]);
  }

  function next() {
    if (state.round < ui.ROUNDS - 1) {
      state.round += 1;
      newRound();
      return;
    }
    const good = state.results.filter(Boolean).length;
    const lastLevel = state.level === LEVELS.length - 1;
    if (good >= 4 && !lastLevel) {
      R.store.set('bugLevel', state.level + 1);
      ui.finishSet(good, {
        title: 'Level done!',
        next: { label: 'Next level →', onClick: () => { state.level += 1; beginSet(); } },
      });
    } else {
      ui.finishSet(good, { title: good >= 4 ? 'Level done!' : 'Nice try!', again: beginSet });
    }
  }

  // Level chips on the start page.
  function renderLevelPick(el) {
    const chosen = Math.min(R.store.get('bugLevel', 0), LEVELS.length - 1);
    el.innerHTML = '<span class="level-label">Level:</span>';
    LEVELS.forEach((lvl, i) => {
      const b = document.createElement('button');
      b.className = `chip${i === chosen ? ' on' : ''}`;
      b.textContent = String(i + 1);
      b.title = lvl.name;
      b.setAttribute('aria-label', `Level ${i + 1}: ${lvl.name}`);
      b.addEventListener('click', () => {
        R.store.set('bugLevel', i);
        renderLevelPick(el);
      });
      el.appendChild(b);
    });
    const name = document.createElement('span');
    name.className = 'level-name';
    name.textContent = LEVELS[chosen].name;
    el.appendChild(name);
  }

  window.Play.register('bug', { start, renderLevelPick });
})();
