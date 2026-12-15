// Match It, Fold It, and Turned or Flipped: the hands-on activities.
(function () {
  const R = window.Rot;
  const Play = window.Play;
  const ui = Play.ui;
  const els = () => ui.els;

  // ---------- A card you can drag or tap to turn, snapping to quarter turns ----------
  const turner = {
    quarters: 0,
    moves: 0, // quarter turns used, counting each one
    enabled: () => false,
    onBlocked: () => {},
    onSettle: () => {},
    reset() {
      this.quarters = 0;
      this.moves = 0;
      this.enabled = () => false;
      this.onBlocked = () => {};
      this.onSettle = () => {};
      this.show(0, 0);
    },
    show(deg, ms) {
      R.spin(els().leftRot, deg, ms, 'ease-out');
    },
    turn(delta) {
      if (!this.enabled()) {
        this.onBlocked();
        return;
      }
      this.quarters += delta;
      this.moves += Math.abs(delta);
      this.show(this.quarters * 90, 450);
      this.onSettle();
    },
    net() {
      return ((this.quarters % 4) + 4) % 4;
    },
  };

  function setupDrag() {
    const rot = document.getElementById('left-rot');
    const wrap = document.getElementById('left-wrap');
    let drag = null;
    const angleAt = (e) => {
      const box = wrap.getBoundingClientRect();
      return (Math.atan2(e.clientY - (box.top + box.height / 2), e.clientX - (box.left + box.width / 2)) * 180) / Math.PI;
    };
    rot.addEventListener('pointerdown', (e) => {
      if (!['match', 'fold'].includes(Play.current())) return;
      if (e.target.closest('.flap')) return; // flaps are tapped, not dragged
      if (!turner.enabled()) {
        turner.onBlocked();
        return;
      }
      drag = { last: angleAt(e), deg: turner.quarters * 90 };
      rot.setPointerCapture(e.pointerId);
      rot.classList.add('dragging');
    });
    rot.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const a = angleAt(e);
      let d = a - drag.last;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      drag.last = a;
      drag.deg += d;
      turner.show(drag.deg, 0);
    });
    const end = () => {
      if (!drag) return;
      const snapped = Math.round(drag.deg / 90);
      const delta = snapped - turner.quarters;
      turner.quarters = snapped;
      turner.moves += Math.abs(delta);
      turner.show(snapped * 90, 250);
      rot.classList.remove('dragging');
      drag = null;
      if (delta !== 0) turner.onSettle();
    };
    rot.addEventListener('pointerup', end);
    rot.addEventListener('pointercancel', end);
  }

  const TURN_BUTTONS = [
    { label: '↺', onClick: () => turner.turn(-1), kind: 'turn', aria: 'Quarter turn left' },
    { label: '↻', onClick: () => turner.turn(1), kind: 'turn', aria: 'Quarter turn right' },
  ];

  // A set of 5 puzzles with progress dots, shared by all three activities.
  function makeSet(newRound) {
    const set = { round: 0, results: [] };
    set.begin = () => {
      set.round = 0;
      set.results = [];
      ui.showBoards();
      newRound(set);
    };
    set.record = (value) => {
      set.results[set.round] = value;
      ui.dots(set.results, set.round);
    };
    set.next = () => {
      if (set.round < ui.ROUNDS - 1) {
        set.round += 1;
        newRound(set);
      } else {
        const good = set.results.filter((r) => r === true || r === 'done').length;
        ui.finishSet(good, { again: set.begin });
      }
    };
    return set;
  }

  const nextButton = (set) => ({ label: 'Next →', onClick: set.next, kind: 'primary big' });

  // ---------- Match It ----------
  const match = makeSet((set) => {
    const n = set.round < 2 ? 2 : 3;
    const grid = R.randomGrid(n, { tris: n === 3 ? 1 : 0, filled: 4 });
    const k = 1 + R.randInt(3);
    ui.resetBoards();
    turner.reset();
    ui.layout(String(n));
    ui.between('→');
    ui.prompt('🔄', 'Make them <b>match</b>');
    ui.dots(set.results, set.round);

    const card = document.createElement('div');
    els().leftRot.appendChild(card);
    els().leftRot.classList.add('turnable');
    R.renderGrid(card, grid, n);
    R.renderGrid(els().right, R.rotateQuarters(grid, n, k), n);

    // The ladybug shows the square to follow, on both cards.
    const bug = R.standoutCell(grid, n);
    let to = bug;
    for (let i = 0; i < k; i++) to = R.movePos(to, n, 'cw');
    R.addMarker(card, bug, 'bug');
    R.addMarker(els().right, to, 'bug');

    let solved = false;
    turner.enabled = () => !solved;
    turner.onSettle = () => {
      if (solved || turner.net() !== k) return;
      solved = true;
      const fewest = k === 2 ? 2 : 1;
      set.record(turner.moves <= fewest ? true : 'done');
      const quicker = { 1: 'one quarter turn right ↻', 3: 'one quarter turn left ↺' }[k];
      ui.coach(turner.moves > fewest && quicker
        ? `<span class="yay">Yes! 🎉</span> Quicker: <b>${quicker}</b>`
        : '<span class="yay">Yes! 🎉</span>');
      ui.controls([nextButton(set)]);
    };
    ui.coach('Turn it until the 🐞 is in the same spot.');
    ui.controls(TURN_BUTTONS);
  });

  // ---------- Fold It ----------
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
  const foldedCell = (side, cell) => ({ color: 'w', tri: MIRROR_DIR[SIDES[side].mirror](cell.tri), triColor: cell.triColor });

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
          folded[r * 3 + c] = foldedCell(side, cell);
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

  const fold = makeSet((set) => {
    const p = makeFoldPuzzle(set.round >= 2);
    const frame = Array.from({ length: 9 }, () => ({ color: 'w', tri: null }));
    const done = {};
    let solved = false;
    const token = ui.session();

    ui.resetBoards();
    turner.reset();
    ui.layout('fold');
    ui.between('→');
    ui.prompt('📄', p.k ? '<b>Fold</b>, then <b>turn</b>' : '<b>Fold</b> it in');
    ui.dots(set.results, set.round);

    els().leftRot.classList.add('turnable');
    els().leftRot.innerHTML = '<div class="fold-stage"><div class="fold-frame"></div></div>';
    const stage = els().leftRot.querySelector('.fold-stage');
    const frameEl = stage.querySelector('.fold-frame');
    R.renderGrid(frameEl, frame, 3);
    R.renderGrid(els().right, R.rotateQuarters(p.folded, 3, p.k), 3);

    const allFolded = () => Object.keys(p.flaps).every((s) => done[s]);

    const win = () => {
      solved = true;
      set.record(true);
      ui.coach('<span class="yay">Yes! 🎉</span>');
      ui.controls([nextButton(set)]);
    };

    Object.entries(p.flaps).forEach(([side, cells]) => {
      const flap = document.createElement('button');
      flap.type = 'button';
      flap.className = `flap flap-${side}`;
      flap.setAttribute('aria-label', `Fold the ${side} flap in`);
      cells.forEach((cell) => {
        const fc = document.createElement('div');
        fc.className = 'flap-cell';
        if (cell) R.renderGrid(fc, [{ color: 'w', tri: cell.tri, triColor: cell.triColor }], 1);
        flap.appendChild(fc);
      });
      flap.addEventListener('click', async () => {
        if (done[side] || solved) return;
        done[side] = true;
        flap.classList.add('folded');
        await R.wait(800);
        if (!ui.alive(token)) return;
        cells.forEach((cell, i) => {
          if (!cell) return;
          const [r, c] = SIDES[side].to(i);
          frame[r * 3 + c] = foldedCell(side, cell);
        });
        R.renderGrid(frameEl, frame, 3);
        flap.classList.add('gone');
        if (!allFolded()) return;
        if (p.k === 0) {
          win();
        } else {
          ui.prompt('🔄', 'Now <b>turn</b> it');
          ui.coach('Make it match.');
          ui.controls(TURN_BUTTONS);
        }
      });
      stage.appendChild(flap);
    });

    turner.enabled = () => !solved && allFolded();
    turner.onBlocked = () => {
      if (!solved) ui.coach('Fold all the flaps <b>first</b>.');
    };
    turner.onSettle = () => {
      if (!solved && allFolded() && turner.net() === p.k) win();
    };
    ui.coach('Tap each flap.');
    ui.controls([]);
  });

  // ---------- Turned or Flipped? ----------
  const RING = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
  const DEMO = {
    cw: 'rotate(90deg)',
    ccw: 'rotate(-90deg)',
    r180: 'rotate(180deg)',
    flipH: 'perspective(900px) rotateY(180deg)',
    flipV: 'perspective(900px) rotateX(180deg)',
  };

  const flip = makeSet((set) => {
    const grid = R.randomGrid(3, { tris: 1, filled: 4, noMirror: true });
    const op = R.pick(['cw', 'ccw', 'r180', 'flipH', 'flipV']);
    const isTurn = ['cw', 'ccw', 'r180'].includes(op);
    let answered = false;
    const token = ui.session();

    ui.resetBoards();
    turner.reset();
    ui.layout('3');
    ui.between('→');
    ui.prompt('🪞', '<b>Turned</b> or <b>flipped</b>?');
    ui.dots(set.results, set.round);

    const card = document.createElement('div');
    els().leftRot.appendChild(card);
    R.renderGrid(card, grid, 3);
    R.renderGrid(els().right, R.applyOp(grid, 3, op), 3);

    async function demo() {
      const rot = els().leftRot;
      rot.style.transition = 'none';
      rot.style.transform = op.startsWith('flip') ? 'perspective(900px)' : 'rotate(0deg)';
      await R.wait(80);
      if (!ui.alive(token)) return;
      rot.style.transition = 'transform 1400ms ease-in-out';
      rot.style.transform = DEMO[op];
      // Hold the result, then go back so both pictures can be compared again.
      await R.wait(2600);
      if (!ui.alive(token)) return;
      rot.style.transform = op.startsWith('flip') ? 'perspective(900px)' : 'rotate(0deg)';
    }

    function answer(choice) {
      if (answered) return;
      answered = true;
      const right = (choice === 'turn') === isTurn;
      set.record(right);

      // Ladybug, and the bee on the next square clockwise: same order = turned, backwards = flipped.
      const bug = R.standoutCell(grid, 3);
      const i = RING.findIndex(([r, c]) => r === bug[0] && c === bug[1]);
      const bee = RING[(i + 1) % RING.length];
      R.addMarker(card, bug, 'bug');
      R.addMarker(card, bee, 'bee');
      R.addMarker(els().right, R.movePos(bug, 3, op), 'bug');
      R.addMarker(els().right, R.movePos(bee, 3, op), 'bee');

      const what = isTurn ? 'It was <b>turned</b>.' : 'It was <b>flipped</b>, like a mirror.';
      ui.coach(right ? `<span class="yay">Yes! 🎉</span> ${what}` : `Oops! ${what}`);
      ui.controls([
        { label: '↺', onClick: demo, kind: 'turn', aria: 'Show me again' },
        nextButton(set),
      ]);
      setTimeout(demo, 300);
    }

    ui.coach('');
    ui.controls([
      { label: '↻ Turned', onClick: () => answer('turn'), kind: 'big' },
      { label: '⇋ Flipped', onClick: () => answer('flip'), kind: 'big' },
    ]);
  });

  setupDrag();
  Play.register('match', { start: match.begin });
  Play.register('fold', { start: fold.begin });
  Play.register('flip', { start: flip.begin });
})();
