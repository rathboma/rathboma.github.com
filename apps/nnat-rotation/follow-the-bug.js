// Follow the Bug: put a ladybug on a square, guess where it lands, then watch the picture turn.
(function () {
  const R = window.Rot;

  const LEVELS = [
    { name: 'Quarter turn right', n: 2, ops: ['cw'] },
    { name: 'Quarter turns, both ways', n: 2, ops: ['cw', 'ccw'], bee: true },
    { name: 'Bigger grid', n: 3, ops: ['cw', 'ccw'], bee: true },
    { name: 'Upside down, one step at a time', n: 2, ops: ['r180'], pause: true, bee: true },
    { name: 'Upside down, bigger grid', n: 3, ops: ['r180'], pause: true, bee: true },
    { name: 'Upside down, all at once', n: 3, ops: ['r180'], bee: true },
    { name: 'Mix it up', n: [2, 3], ops: ['cw', 'ccw', 'r180'], bee: true },
  ];
  const ROUNDS = 5;

  const INSTRUCTIONS = {
    cw: {
      icon: '↻',
      text: 'Turn it <b>right</b>, a quarter turn',
      sub: 'Clockwise: the way a clock’s hands go. The top goes to the right side.',
    },
    ccw: {
      icon: '↺',
      text: 'Turn it <b>left</b>, a quarter turn',
      sub: 'Counter-clockwise: backwards from a clock. The top goes to the left side.',
    },
    r180: {
      icon: '↻↻',
      text: 'Turn it <b>upside down</b>, a half turn',
      sub: '180°: two quarter turns. The top goes to the bottom.',
    },
  };

  const MOVE_WORDS = { cw: 'a quarter turn right', ccw: 'a quarter turn left', r180: 'upside down' };

  const $ = (id) => document.getElementById(id);
  const els = {};
  const state = {
    level: 0,
    round: 0,
    results: [],
    n: 2,
    op: 'cw',
    grid: null,
    bug: null,
    bee: null,
    guessBug: null,
    guessBee: null,
    phase: 'pick',
    busy: false,
    recorded: false,
  };

  function init() {
    ['bug-level-name', 'bug-dots', 'bug-instruction', 'bug-boards', 'bug-rot', 'bug-card', 'bug-trail',
      'bug-answer', 'bug-between', 'bug-coach', 'bug-actions', 'bug-prev', 'bug-next-level']
      .forEach((id) => { els[id.replace('bug-', '')] = $(id); });

    els.prev.addEventListener('click', () => goLevel(state.level - 1));
    els['next-level'].addEventListener('click', () => goLevel(state.level + 1));
    goLevel(R.store.get('bugLevel', 0));
  }

  function goLevel(i) {
    state.level = Math.max(0, Math.min(LEVELS.length - 1, i));
    R.store.set('bugLevel', state.level);
    state.round = 0;
    state.results = [];
    els.prev.disabled = state.level === 0;
    els['next-level'].disabled = state.level === LEVELS.length - 1;
    els['level-name'].textContent = `Level ${state.level + 1} of ${LEVELS.length}: ${LEVELS[state.level].name}`;
    newRound();
  }

  function drawDots() {
    els.dots.innerHTML = '';
    for (let i = 0; i < ROUNDS; i++) {
      const d = document.createElement('span');
      const r = state.results[i];
      d.className = `dot${r === true ? ' good' : r === false ? ' miss' : ''}${i === state.round ? ' current' : ''}`;
      els.dots.appendChild(d);
    }
  }

  function setActions(list) {
    els.actions.innerHTML = '';
    list.forEach(({ label, onClick, primary }) => {
      const b = document.createElement('button');
      b.className = `btn${primary ? ' primary' : ''}`;
      b.innerHTML = label;
      b.addEventListener('click', onClick);
      els.actions.appendChild(b);
    });
  }

  function coach(html) {
    els.coach.innerHTML = html;
  }

  function newRound() {
    const lvl = LEVELS[state.level];
    state.n = Array.isArray(lvl.n) ? R.pick(lvl.n) : lvl.n;
    state.op = R.pick(lvl.ops);
    state.grid = R.randomGrid(state.n);
    state.bug = state.bee = state.guessBug = state.guessBee = null;
    state.phase = 'pick';
    state.recorded = false;

    const ins = INSTRUCTIONS[state.op];
    els.instruction.innerHTML = `<span class="big-icon">${ins.icon}</span><span><span class="ins-main">${ins.text}</span><span class="ins-sub">${ins.sub}</span></span>`;
    els.between.textContent = ins.icon;
    els.boards.dataset.n = state.n;

    setRotation(0, 0);
    els.trail.innerHTML = '';
    R.renderGrid(els.card, state.grid, state.n, { onTap: pickSquare });
    R.renderGrid(els.answer, state.grid, state.n, { onTap: guessSquare, blank: true });
    els.answer.classList.add('answer-blank');

    const hint = R.standoutCell(state.grid, state.n);
    R.cellEl(els.card, hint).classList.add('hint-pulse');
    coach('Tap a square on the <b>Before</b> card to put the ladybug on it. A square that looks different from the others is easiest to follow.');
    setActions([]);
    drawDots();
  }

  // Bee sits on the next square going clockwise around the edge, so "same order" checks work.
  function ring(n) {
    return n === 2
      ? [[0, 0], [0, 1], [1, 1], [1, 0]]
      : [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
  }
  function nextOnRing(pos, n) {
    const rg = ring(n);
    const i = rg.findIndex(([r, c]) => r === pos[0] && c === pos[1]);
    return rg[(i + 1) % rg.length];
  }

  function pickSquare(r, c) {
    if (state.phase !== 'pick' || state.busy) return;
    if (state.n === 3 && r === 1 && c === 1) {
      coach('The very middle square never moves when the picture turns, so it’s no fun to follow. Pick a different one!');
      return;
    }
    els.card.querySelectorAll('.hint-pulse').forEach((x) => x.classList.remove('hint-pulse'));
    state.bug = [r, c];
    R.addMarker(els.card, state.bug, 'bug');
    if (LEVELS[state.level].bee) {
      state.bee = nextOnRing(state.bug, state.n);
      R.addMarker(els.card, state.bee, 'bee');
    }
    state.phase = 'guessBug';
    els.answer.classList.add('waiting');
    coach(`The ladybug is on the <b>${R.posName(state.bug, state.n)}</b>. After the turn, where will it be? Tap the <b>After</b> box.`);
  }

  function guessSquare(r, c) {
    if (state.busy) return;
    if (state.phase === 'guessBug') {
      state.guessBug = [r, c];
      R.addMarker(els.answer, state.guessBug, 'bug').classList.add('guess');
      if (state.bee) {
        state.phase = 'guessBee';
        coach(`Now check a second square. The bee is right next to the ladybug, on the <b>${R.posName(state.bee, state.n)}</b>. Where will the bee land?`);
      } else {
        play();
      }
    } else if (state.phase === 'guessBee') {
      state.guessBee = [r, c];
      R.addMarker(els.answer, state.guessBee, 'bee').classList.add('guess');
      play();
    }
  }

  function setRotation(deg, ms) {
    els.rot.style.transition = ms ? `transform ${ms}ms ease-in-out` : 'none';
    els.rot.style.transform = `rotate(${deg}deg)`;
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
    const sweep = dirSign > 0 ? 1 : 0;
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', `M${x0} ${y0} A${rad} ${rad} 0 0 ${sweep} ${ex} ${ey}`);
    p.setAttribute('class', `arc ${cls}`);
    p.setAttribute('pathLength', '1');
    els.trail.appendChild(p);
    const op = dirSign > 0 ? 'cw' : 'ccw';
    return R.movePos(from, n, op);
  }

  function ghost(pos, n, kind) {
    const [x, y] = center(pos, n);
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    t.setAttribute('cx', x);
    t.setAttribute('cy', y);
    t.setAttribute('r', 4);
    t.setAttribute('class', `start-dot ${kind}`);
    els.trail.appendChild(t);
  }

  // Animate the turn. dirSign: 1 = clockwise, -1 = counter-clockwise (only matters for 180).
  async function play(dirSign) {
    state.busy = true;
    state.phase = 'playing';
    els.answer.classList.remove('waiting');
    const n = state.n;
    const lvl = LEVELS[state.level];
    const sign = dirSign || (state.op === 'ccw' ? -1 : 1);
    const quarters = state.op === 'r180' ? 2 : 1;
    const stepMs = 1100;

    setRotation(0, 0);
    els.trail.innerHTML = '';
    await R.wait(60);
    ghost(state.bug, n, 'bug');
    if (state.bee) ghost(state.bee, n, 'bee');

    let bugAt = state.bug, beeAt = state.bee;
    const showSteps = lvl.pause || quarters === 1;
    if (showSteps) {
      for (let q = 1; q <= quarters; q++) {
        bugAt = drawArc(bugAt, n, sign, 'bug');
        if (beeAt) beeAt = drawArc(beeAt, n, sign, 'bee');
        setRotation(q * 90 * sign, stepMs);
        await R.wait(stepMs + 50);
        if (q < quarters) {
          coach('That’s <b>one</b> quarter turn. Here comes the second one…');
          await R.wait(1100);
        }
      }
    } else {
      for (let q = 0; q < quarters; q++) {
        bugAt = drawArc(bugAt, n, sign, 'bug');
        if (beeAt) beeAt = drawArc(beeAt, n, sign, 'bee');
      }
      setRotation(quarters * 90 * sign, stepMs * 1.5);
      await R.wait(stepMs * 1.5 + 50);
    }
    state.busy = false;
    reveal(dirSign);
  }

  function same(a, b) {
    return a && b && a[0] === b[0] && a[1] === b[1];
  }

  function reveal(dirSign) {
    const n = state.n;
    const bugTo = R.movePos(state.bug, n, state.op);
    const beeTo = state.bee ? R.movePos(state.bee, n, state.op) : null;
    const after = R.applyOp(state.grid, n, state.op);

    R.renderGrid(els.answer, after, n);
    els.answer.classList.remove('answer-blank');
    R.addMarker(els.answer, bugTo, 'bug');
    if (beeTo) R.addMarker(els.answer, beeTo, 'bee');
    const bugRight = same(state.guessBug, bugTo);
    const beeRight = !state.bee || same(state.guessBee, beeTo);
    if (!bugRight) R.addMarker(els.answer, state.guessBug, 'miss');
    if (state.bee && !beeRight && !same(state.guessBee, state.guessBug)) R.addMarker(els.answer, state.guessBee, 'miss');

    if (!state.recorded) {
      state.results[state.round] = bugRight && beeRight;
      state.recorded = true;
      drawDots();
    }

    const from = R.posName(state.bug, n), to = R.posName(bugTo, n);
    let msg;
    if (dirSign === -1) {
      msg = 'See? Turning upside down to the <b>left</b> lands every square in the same place as turning to the right. Upside down means <b>jump to the opposite side</b>.';
    } else if (bugRight && beeRight) {
      msg = `<span class="yay">Yes!</span> 🐞 ${cap(from)} → <b>${to}</b>.`;
      if (state.bee) msg += ' The bee landed right too, so you know the picture was turned, not flipped.';
      if (state.op === 'r180') msg += ' Upside down sends every square to the <b>opposite side</b>.';
    } else if (!bugRight) {
      msg = `Not quite. The ladybug went from the ${from} to the <b>${to}</b>. Press <b>Watch again</b> and follow it with your finger.`;
    } else {
      msg = `The ladybug was right! But the bee went from the ${R.posName(state.bee, n)} to the <b>${R.posName(beeTo, n)}</b>. Checking a second square catches tricky answers.`;
    }
    coach(msg);

    const actions = [{ label: '↺ Watch again', onClick: () => replay(0) }];
    if (state.op === 'r180') actions.push({ label: 'Turn it the <b>other</b> way', onClick: () => replay(-1) });
    const last = state.round === ROUNDS - 1;
    actions.push({ label: last ? 'Finish level →' : 'Next puzzle →', onClick: next, primary: true });
    setActions(actions);
  }

  async function replay(dirSign) {
    if (state.busy) return;
    setActions([]);
    coach(dirSign === -1 ? 'Watch: this time it turns the <b>other way</b>…' : 'Watch the ladybug…');
    await play(dirSign);
  }

  function cap(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function next() {
    if (state.round < ROUNDS - 1) {
      state.round += 1;
      newRound();
      return;
    }
    const right = state.results.filter(Boolean).length;
    const best = R.store.get('bugBest', {});
    best[state.level] = Math.max(best[state.level] || 0, right);
    R.store.set('bugBest', best);
    state.round = ROUNDS;
    drawDots();
    const lastLevel = state.level === LEVELS.length - 1;
    coach(`<span class="yay">Level done!</span> You got <b>${right} of ${ROUNDS}</b> right on the first try. ${right >= 4 ? 'Ready for the next one!' : 'Try it once more to get even better.'}`);
    const actions = [{ label: 'Play this level again', onClick: () => goLevel(state.level), primary: right < 4 }];
    if (!lastLevel) actions.push({ label: 'Next level →', onClick: () => goLevel(state.level + 1), primary: right >= 4 });
    setActions(actions);
  }

  window.FollowTheBug = { init, MOVE_WORDS };
})();
