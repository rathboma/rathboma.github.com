// Turn It Yourself: turn a card to match a target, fold flaps in, and spot turns versus flips.
(function () {
  const R = window.Rot;
  const $ = (id) => document.getElementById(id);
  const els = {};
  const state = {
    activity: 'match',
    stars: 0,
    moves: [], // signed quarter turns, one entry per settled move
    k: 0, // quarter turns (clockwise) from the card to the target
    n: 3,
    grid: null,
    solved: false,
    played: 0,
    fold: null,
    flip: null,
  };

  // ---------- A card you can drag or tap to turn, snapping to quarter turns ----------
  const turner = {
    quarters: 0,
    enabled: () => true,
    onBlocked: () => {},
    reset() {
      this.quarters = 0;
      this.show(0, 0);
    },
    show(deg, ms) {
      els.rot.style.transition = ms ? `transform ${ms}ms ease-out` : 'none';
      els.rot.style.transform = `rotate(${deg}deg)`;
    },
    turn(delta) {
      this.quarters += delta;
      this.show(this.quarters * 90, 450);
      settle(delta);
    },
  };

  function setupDrag() {
    let drag = null;
    const angleAt = (e) => {
      const box = els.wrap.getBoundingClientRect();
      return (Math.atan2(e.clientY - (box.top + box.height / 2), e.clientX - (box.left + box.width / 2)) * 180) / Math.PI;
    };
    els.rot.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.flap')) return; // flaps are tapped, not dragged
      if (!turner.enabled()) {
        turner.onBlocked();
        return;
      }
      drag = { last: angleAt(e), deg: turner.quarters * 90, moved: 0 };
      els.rot.setPointerCapture(e.pointerId);
      els.rot.classList.add('dragging');
    });
    els.rot.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const a = angleAt(e);
      let d = a - drag.last;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      drag.last = a;
      drag.deg += d;
      drag.moved += Math.abs(d);
      turner.show(drag.deg, 0);
    });
    const end = () => {
      if (!drag) return;
      const snapped = Math.round(drag.deg / 90);
      const delta = snapped - turner.quarters;
      turner.quarters = snapped;
      turner.show(snapped * 90, 250);
      els.rot.classList.remove('dragging');
      drag = null;
      if (delta !== 0) settle(delta);
    };
    els.rot.addEventListener('pointerup', end);
    els.rot.addEventListener('pointercancel', end);
  }

  const net = () => ((turner.quarters % 4) + 4) % 4;
  const NET_WORDS = ['back where it started', 'a quarter turn right', 'upside down', 'a quarter turn left'];

  function drawMoves() {
    if (!state.moves.length) {
      els.moves.innerHTML = '<span class="muted">Drag the card around, or use the buttons.</span>';
      return;
    }
    const arrows = state.moves
      .map((m) => (m > 0 ? '↻'.repeat(m) : '↺'.repeat(-m)))
      .join(' ');
    els.moves.innerHTML = `You turned: <span class="arrows">${arrows}</span> = <b>${NET_WORDS[net()]}</b>`;
  }

  function settle(delta) {
    state.moves.push(delta);
    drawMoves();
    if (state.activity === 'match') checkMatch();
    if (state.activity === 'fold') checkFold();
  }

  // ---------- Shared bits ----------
  function coach(html) {
    els.coach.innerHTML = html;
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
  function addStar() {
    state.stars += 1;
    R.store.set('turnStars', state.stars);
    drawStars();
  }
  function drawStars() {
    els.stars.textContent = state.stars ? `⭐ ${state.stars}` : '';
  }
  function shortestWords(k) {
    return ['no turn', 'One turn right ↻', 'Two turns, either way', 'One turn left ↺'][k];
  }
  function card(html) {
    els.rot.innerHTML = html || '';
    els.rot.className = 'card-rot turnable';
  }
  function setupBoard({ left, right, buttons = true, choices = false }) {
    els.leftCaption.textContent = left;
    els.rightCaption.textContent = right;
    els.buttons.hidden = !buttons;
    els.moves.hidden = !buttons;
    els.choices.hidden = !choices;
    els.targetRot.style.transition = 'none';
    els.targetRot.style.transform = '';
    els.targetRot.classList.remove('flip-demo');
    state.moves = [];
    state.solved = false;
    turner.reset();
    drawMoves();
    setActions([]);
  }

  // ---------- Match it ----------
  function newMatch() {
    const n = state.played < 3 ? 2 : 3;
    state.n = n;
    state.grid = R.randomGrid(n, { tris: n === 3 ? 1 : 0, filled: n === 3 ? 4 : 4 });
    state.k = 1 + R.randInt(3);
    setupBoard({ left: 'Your card', right: 'Make it look like this' });
    els.boards.dataset.n = n;
    card('<div id="turn-card"></div>');
    R.renderGrid($('turn-card'), state.grid, n);
    R.renderGrid(els.target, R.rotateQuarters(state.grid, n, state.k), n);
    turner.enabled = () => !state.solved;
    turner.onBlocked = () => {};
    coach('Turn your card until it looks exactly like the picture on the right.');
    setActions([{ label: '🐞 Help me follow a square', onClick: matchHelp }]);
  }

  function matchHelp() {
    if (state.solved) return;
    const n = state.n;
    const cardGrid = $('turn-card');
    R.clearMarkers(cardGrid);
    R.clearMarkers(els.target);
    const pos = R.standoutCell(state.grid, n);
    let to = pos;
    for (let i = 0; i < state.k; i++) to = R.movePos(to, n, 'cw');
    R.addMarker(cardGrid, pos, 'bug');
    R.addMarker(els.target, to, 'bug');
    coach(`The ladybug starts on the <b>${R.posName(pos, n)}</b> of your card. In the target it’s on the <b>${R.posName(to, n)}</b>. Turn your card until the ladybug gets there.`);
  }

  function checkMatch() {
    if (state.solved || net() !== state.k) return;
    state.solved = true;
    state.played += 1;
    const used = state.moves.reduce((a, m) => a + Math.abs(m), 0);
    const fewest = state.k === 2 ? 2 : 1;
    let msg = '<span class="yay">Matched!</span> ';
    if (state.k === 2) {
      msg += 'That was <b>upside down</b>: two quarter turns. Right-right or left-left both get there, because every square jumps to the opposite side.';
    } else if (used > fewest) {
      msg += `You used ${used} quarter turns. <b>${shortestWords(state.k)}</b> does the same thing!`;
    } else {
      msg += `Exactly right: <b>${shortestWords(state.k).toLowerCase()}</b>.`;
    }
    if (used <= fewest) addStar();
    coach(msg);
    setActions([{ label: 'Next card →', onClick: newMatch, primary: true }]);
  }

  // ---------- Fold it ----------
  // Flap cells sit just outside the frame. Folding one in mirrors it across the edge it hangs from.
  const SIDES = {
    top: { to: (i) => [0, i], mirror: 'flipV' },
    bottom: { to: (i) => [2, i], mirror: 'flipV' },
    left: { to: (i) => [i, 0], mirror: 'flipH' },
    right: { to: (i) => [i, 2], mirror: 'flipH' },
  };
  const MIRROR_DIR = {
    flipV: (d) => ({ up: 'down', down: 'up' }[d] || d),
    flipH: (d) => ({ left: 'right', right: 'left' }[d] || d),
  };

  function makeFoldPuzzle(withTurn) {
    for (let attempt = 0; attempt < 300; attempt++) {
      const sides = R.shuffle(Object.keys(SIDES)).slice(0, R.pick([2, 3, 3]));
      const used = new Set();
      const flaps = {};
      sides.forEach((side) => {
        const cells = [null, null, null];
        const count = R.pick([1, 2]);
        R.shuffle([0, 1, 2]).forEach((i) => {
          if (cells.filter(Boolean).length >= count) return;
          const spot = SIDES[side].to(i).join(',');
          if (used.has(spot)) return;
          used.add(spot);
          cells[i] = { tri: R.pick(R.DIRS), triColor: R.pick(['b', 'y']) };
        });
        flaps[side] = cells;
      });
      const folded = Array.from({ length: 9 }, () => ({ color: 'w', tri: null }));
      Object.entries(flaps).forEach(([side, cells]) => {
        cells.forEach((cell, i) => {
          if (!cell) return;
          const [r, c] = SIDES[side].to(i);
          folded[r * 3 + c] = { color: 'w', tri: MIRROR_DIR[SIDES[side].mirror](cell.tri), triColor: cell.triColor };
        });
      });
      const shapes = folded.filter((x) => x.tri).length;
      // Folding should visibly change something: at least one triangle must point a new way.
      const changes = Object.entries(flaps).some(([side, cells]) =>
        cells.some((c) => c && MIRROR_DIR[SIDES[side].mirror](c.tri) !== c.tri));
      if (shapes < 2 || !changes) continue;
      if (withTurn && !R.isClear(folded, 3)) continue;
      return { flaps, folded, k: withTurn ? 1 + R.randInt(3) : 0 };
    }
    throw new Error('Could not make a fold puzzle');
  }

  function newFold() {
    const withTurn = state.played >= 2;
    const p = makeFoldPuzzle(withTurn);
    state.fold = { ...p, done: {}, frame: Array.from({ length: 9 }, () => ({ color: 'w', tri: null })) };
    state.k = p.k;
    state.n = 3;
    setupBoard({ left: 'Your card: tap the flaps', right: 'Make it look like this' });
    els.boards.dataset.n = 'fold';
    card('<div class="fold-stage"><div class="fold-frame" id="fold-frame"></div></div>');
    els.rot.classList.add('fold-rot');
    const stage = els.rot.querySelector('.fold-stage');
    Object.entries(p.flaps).forEach(([side, cells]) => {
      const flap = document.createElement('button');
      flap.type = 'button';
      flap.className = `flap flap-${side}`;
      flap.setAttribute('aria-label', `Fold the ${side} flap in`);
      cells.forEach((cell) => {
        const fc = document.createElement('div');
        fc.className = 'flap-cell';
        if (cell) {
          R.renderGrid(fc, [{ color: 'w', tri: cell.tri, triColor: cell.triColor }], 1);
        }
        flap.appendChild(fc);
      });
      flap.addEventListener('click', () => foldFlap(side, flap));
      stage.appendChild(flap);
    });
    R.renderGrid($('fold-frame'), state.fold.frame, 3);
    R.renderGrid(els.target, R.rotateQuarters(p.folded, 3, p.k), 3);
    turner.enabled = () => !state.solved && allFolded();
    turner.onBlocked = () => {
      if (!state.solved) coach('Fold all the flaps in <b>first</b>. Then turn.');
    };
    coach(p.k
      ? 'Two steps: <b>fold</b> every flap in (tap it), <b>then turn</b> the card to match.'
      : 'Tap each flap to fold it into the square. Watch which way the triangles point after they flip over!');
  }

  function allFolded() {
    return Object.keys(state.fold.flaps).every((s) => state.fold.done[s]);
  }

  async function foldFlap(side, flapEl) {
    if (state.fold.done[side] || state.solved) return;
    state.fold.done[side] = true;
    flapEl.classList.add('folded');
    await R.wait(800);
    state.fold.flaps[side].forEach((cell, i) => {
      if (!cell) return;
      const [r, c] = SIDES[side].to(i);
      state.fold.frame[r * 3 + c] = { color: 'w', tri: MIRROR_DIR[SIDES[side].mirror](cell.tri), triColor: cell.triColor };
    });
    R.renderGrid($('fold-frame'), state.fold.frame, 3);
    flapEl.classList.add('gone');
    if (!allFolded()) {
      coach(side === 'top' || side === 'bottom'
        ? 'Folding flips the flap over, like a mirror. On a top or bottom flap, <b>up</b> becomes <b>down</b>. Keep folding!'
        : 'Folding flips the flap over, like a mirror. On a side flap, <b>left</b> becomes <b>right</b>. Keep folding!');
      return;
    }
    if (state.k === 0) {
      checkFold();
    } else {
      coach('All folded! Now <b>turn</b> your card until it matches. Tip: follow one triangle.');
      setActions([{ label: '🐞 Help me follow a square', onClick: foldHelp }]);
    }
  }

  function foldHelp() {
    const pos = R.standoutCell(state.fold.frame, 3);
    let to = pos;
    for (let i = 0; i < state.k; i++) to = R.movePos(to, 3, 'cw');
    R.clearMarkers($('fold-frame'));
    R.clearMarkers(els.target);
    R.addMarker($('fold-frame'), pos, 'bug');
    R.addMarker(els.target, to, 'bug');
    coach(`Follow the ladybug: it’s on the <b>${R.posName(pos, 3)}</b> now and needs to get to the <b>${R.posName(to, 3)}</b>.`);
  }

  function checkFold() {
    if (state.solved || !allFolded() || net() !== state.k) return;
    state.solved = true;
    state.played += 1;
    const used = state.moves.reduce((a, m) => a + Math.abs(m), 0);
    const fewest = state.k === 2 ? 2 : state.k ? 1 : 0;
    let msg = '<span class="yay">You did it!</span> ';
    msg += state.k
      ? `Fold first, then ${NET_WORDS[state.k]}. That’s exactly how these puzzles work.`
      : 'Folding flips each flap over like a mirror, so some triangles now point the opposite way.';
    if (used <= fewest) addStar();
    coach(msg);
    setActions([{ label: 'Next puzzle →', onClick: newFold, primary: true }]);
  }

  // ---------- Turned or flipped? ----------
  function newFlip() {
    const grid = R.randomGrid(3, { tris: 1, filled: 4, noMirror: true });
    const op = R.pick(['cw', 'ccw', 'r180', 'flipH', 'flipV']);
    state.flip = { grid, op, answered: false };
    state.n = 3;
    setupBoard({ left: 'First picture', right: 'Second picture', buttons: false, choices: true });
    els.boards.dataset.n = 3;
    card('<div id="flip-left"></div>');
    R.renderGrid($('flip-left'), grid, 3);
    R.renderGrid(els.target, R.applyOp(grid, 3, op), 3);
    els.choices.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    turner.enabled = () => false;
    turner.onBlocked = () => {};
    coach('Was the first picture <b>turned</b> or <b>flipped</b> (like a mirror) to make the second one?');
  }

  const RING = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];

  async function answerFlip(choice) {
    const f = state.flip;
    if (!f || f.answered) return;
    f.answered = true;
    els.choices.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    const isTurn = ['cw', 'ccw', 'r180'].includes(f.op);
    const right = (choice === 'turn') === isTurn;
    if (right) addStar();

    // Mark a ladybug and the next square clockwise (the bee) in both pictures.
    const bug = R.standoutCell(f.grid, 3);
    const i = RING.findIndex(([r, c]) => r === bug[0] && c === bug[1]);
    const bee = RING[(i + 1) % RING.length];
    const left = $('flip-left');
    R.addMarker(left, bug, 'bug');
    R.addMarker(left, bee, 'bee');
    R.addMarker(els.target, R.movePos(bug, 3, f.op), 'bug');
    R.addMarker(els.target, R.movePos(bee, 3, f.op), 'bee');

    const start = right ? '<span class="yay">Right!</span> ' : 'Not this time. ';
    const how = { cw: 'turned a quarter turn right', ccw: 'turned a quarter turn left', r180: 'turned upside down', flipH: 'flipped side to side, like a mirror', flipV: 'flipped top to bottom, like a reflection in water' }[f.op];
    const why = isTurn
      ? 'Going around clockwise, the bee comes right <b>after</b> the ladybug in both pictures. Same order means it was turned.'
      : 'In the first picture the bee comes right <b>after</b> the ladybug going clockwise. In the second, it comes right <b>before</b>. Backwards order means a flip, and a flip is never a right answer to a turning puzzle.';
    coach(`${start}It was <b>${how}</b>. ${why}`);
    setActions([
      { label: '↺ Show me', onClick: () => demoFlip() },
      { label: 'Next →', onClick: newFlip, primary: true },
    ]);
    await R.wait(400);
    demoFlip();
  }

  // Animate the first picture into the second, so the turn or flip can be seen.
  async function demoFlip() {
    const f = state.flip;
    const t = {
      cw: 'rotate(90deg)',
      ccw: 'rotate(-90deg)',
      r180: 'rotate(180deg)',
      flipH: 'perspective(900px) rotateY(180deg)',
      flipV: 'perspective(900px) rotateX(180deg)',
    }[f.op];
    turner.show(0, 0);
    els.rot.style.transform = f.op.startsWith('flip') ? 'perspective(900px)' : 'rotate(0deg)';
    await R.wait(80);
    els.rot.style.transition = 'transform 1400ms ease-in-out';
    els.rot.style.transform = t;
  }

  // ---------- Switching activities ----------
  const STARTERS = { match: newMatch, fold: newFold, flip: newFlip };

  function show(activity) {
    if (state.activity !== activity) state.played = 0;
    state.activity = activity;
    R.store.set('turnActivity', activity);
    document.querySelectorAll('.subtab').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.activity === activity)));
    STARTERS[activity]();
  }

  function init() {
    els.rot = $('turn-rot');
    els.wrap = $('turn-wrap');
    els.target = $('turn-target');
    els.targetRot = $('turn-target-rot');
    els.boards = $('turn-boards');
    els.buttons = $('turn-buttons');
    els.moves = $('turn-moves');
    els.choices = $('flip-choices');
    els.coach = $('turn-coach');
    els.actions = $('turn-actions');
    els.stars = $('turn-stars');
    els.leftCaption = $('turn-left-caption');
    els.rightCaption = $('turn-right-caption');

    state.stars = R.store.get('turnStars', 0);
    drawStars();
    setupDrag();
    els.buttons.querySelectorAll('.turn-btn').forEach((b) => b.addEventListener('click', () => {
      if (!turner.enabled()) {
        turner.onBlocked();
        return;
      }
      turner.turn(Number(b.dataset.turn));
    }));
    els.choices.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => answerFlip(b.dataset.choice)));
    document.querySelectorAll('.subtab').forEach((b) => b.addEventListener('click', () => show(b.dataset.activity)));
    show(R.store.get('turnActivity', 'match'));
  }

  window.TurnIt = { init };
})();
