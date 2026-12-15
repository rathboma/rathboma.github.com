// Shared grid model, transforms and drawing for the rotation practice page.
// A grid is a flat array of n*n cells: { color: 'w'|'b'|'y'|'k', tri: null|'up'|'right'|'down'|'left' }.
(function () {
  const DIRS = ['up', 'right', 'down', 'left'];
  const turnDir = (d, quarters) => (d ? DIRS[(DIRS.indexOf(d) + quarters + 4) % 4] : d);

  // Where a cell at (r, c) ends up, and how a triangle's direction changes, for each move.
  const OPS = {
    cw: { pos: (r, c, n) => [c, n - 1 - r], dir: (d) => turnDir(d, 1) },
    ccw: { pos: (r, c, n) => [n - 1 - c, r], dir: (d) => turnDir(d, 3) },
    r180: { pos: (r, c, n) => [n - 1 - r, n - 1 - c], dir: (d) => turnDir(d, 2) },
    flipH: {
      pos: (r, c, n) => [r, n - 1 - c],
      dir: (d) => ({ left: 'right', right: 'left' }[d] || d),
    },
    flipV: {
      pos: (r, c, n) => [n - 1 - r, c],
      dir: (d) => ({ up: 'down', down: 'up' }[d] || d),
    },
  };

  const OP_DEGREES = { cw: 90, ccw: -90, r180: 180 };

  function applyOp(grid, n, op) {
    const out = new Array(n * n);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const [nr, nc] = OPS[op].pos(r, c, n);
        const cell = grid[r * n + c];
        out[nr * n + nc] = { color: cell.color, tri: OPS[op].dir(cell.tri), triColor: cell.triColor };
      }
    }
    return out;
  }

  // Turn a grid clockwise by a number of quarter turns (negative = counter-clockwise).
  function rotateQuarters(grid, n, quarters) {
    let g = grid;
    for (let i = 0; i < ((quarters % 4) + 4) % 4; i++) g = applyOp(g, n, 'cw');
    return g;
  }

  function movePos(pos, n, op) {
    const [r, c] = OPS[op].pos(pos[0], pos[1], n);
    return [r, c];
  }

  const key = (grid) => grid.map((x) => x.color + (x.tri ? x.tri + x.triColor : '')).join(',');

  function randInt(max) {
    return Math.floor(Math.random() * max);
  }
  function pick(list) {
    return list[randInt(list.length)];
  }
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // True when the four turns of the grid all look different, and (optionally)
  // a mirror image does not match any turn. That keeps every puzzle's answer clear.
  function isClear(grid, n, noMirror) {
    const turns = [0, 1, 2, 3].map((q) => key(rotateQuarters(grid, n, q)));
    if (new Set(turns).size !== 4) return false;
    if (noMirror) {
      const mirror = key(applyOp(grid, n, 'flipH'));
      if (turns.includes(mirror)) return false;
    }
    return true;
  }

  // A random grid of colours (and optional triangles) whose turns are all different.
  function randomGrid(n, opts = {}) {
    const { filled = n === 2 ? 4 : 5, tris = 0, background = 'w', noMirror = false } = opts;
    for (let attempt = 0; attempt < 500; attempt++) {
      const grid = Array.from({ length: n * n }, () => ({ color: background, tri: null }));
      const spots = shuffle([...Array(n * n).keys()]);
      const palette = n === 2 ? ['b', 'y', 'k', 'w'] : ['b', 'y', 'b', 'y', 'k'];
      for (let i = 0; i < Math.min(filled, spots.length); i++) {
        grid[spots[i]].color = n === 2 ? palette[i % palette.length] : pick(palette);
      }
      for (let i = 0; i < tris; i++) {
        const cell = grid[spots[spots.length - 1 - i]];
        cell.color = 'w';
        cell.tri = pick(DIRS);
        cell.triColor = pick(['b', 'y']);
      }
      if (isClear(grid, n, noMirror)) return grid;
    }
    throw new Error('Could not make a clear grid');
  }

  // Name a spot the way a child would say it.
  function posName(pos, n) {
    const [r, c] = pos;
    if (n === 2) {
      return `${r === 0 ? 'top' : 'bottom'}-${c === 0 ? 'left' : 'right'} corner`;
    }
    const rows = ['top', 'middle', 'bottom'];
    const cols = ['left', 'middle', 'right'];
    if (r === 1 && c === 1) return 'very middle';
    if (r !== 1 && c !== 1) return `${rows[r]}-${cols[c]} corner`;
    if (r === 1) return `${cols[c]} side`;
    return `${rows[r]} side`;
  }

  // A square that is easy to follow: alone in its colour, preferring corners.
  function standoutCell(grid, n, avoid = []) {
    const counts = {};
    grid.forEach((cell) => {
      const k = cell.color + (cell.tri || '');
      counts[k] = (counts[k] || 0) + 1;
    });
    const center = n === 3 ? 4 : -1;
    const ok = (i) => i !== center && !avoid.some(([r, c]) => r * n + c === i);
    const isCorner = (i) => {
      const r = Math.floor(i / n), c = i % n;
      return (r === 0 || r === n - 1) && (c === 0 || c === n - 1);
    };
    const all = [...Array(n * n).keys()].filter(ok);
    const unique = all.filter((i) => counts[grid[i].color + (grid[i].tri || '')] === 1 && grid[i].color !== 'w');
    // Pick at random among the best spots so the ladybug doesn't always start in the same place.
    const tiers = [unique.filter(isCorner), unique, all.filter(isCorner), all];
    const best = pick(tiers.find((t) => t.length));
    return [Math.floor(best / n), best % n];
  }

  const TRI_ANGLE = { up: 0, right: 90, down: 180, left: 270 };
  const COLOR_NAMES = { w: 'white', b: 'blue', y: 'yellow', k: 'black' };

  function triangleSvg(dir, color) {
    const fill = color === 'y' ? 'var(--yellow)' : 'var(--blue)';
    return `<svg viewBox="0 0 100 100" class="tri" aria-hidden="true"><polygon points="50,14 86,82 14,82" fill="${fill}" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round" transform="rotate(${TRI_ANGLE[dir]} 50 50)"/></svg>`;
  }

  // Draw a grid into `el`. opts.onTap(r, c) makes the cells tappable.
  function renderGrid(el, grid, n, opts = {}) {
    el.innerHTML = '';
    el.classList.add('grid');
    el.style.setProperty('--n', n);
    grid.forEach((cell, i) => {
      const r = Math.floor(i / n), c = i % n;
      const tag = opts.onTap ? 'button' : 'div';
      const d = document.createElement(tag);
      d.className = `cell color-${opts.blank ? 'blank' : cell.color}`;
      d.dataset.r = r;
      d.dataset.c = c;
      if (opts.onTap) {
        d.type = 'button';
        d.setAttribute('aria-label', posName([r, c], n));
        d.addEventListener('click', () => opts.onTap(r, c));
      }
      if (cell.tri && !opts.blank) d.innerHTML = triangleSvg(cell.tri, cell.triColor);
      el.appendChild(d);
    });
    return el;
  }

  function cellEl(gridEl, pos) {
    return gridEl.querySelector(`.cell[data-r="${pos[0]}"][data-c="${pos[1]}"]`);
  }

  // Put a marker (ladybug, bee, guess ring) on a cell.
  function addMarker(gridEl, pos, kind) {
    const host = cellEl(gridEl, pos);
    if (!host) return null;
    const m = document.createElement('span');
    m.className = `marker marker-${kind}`;
    m.setAttribute('aria-hidden', 'true');
    m.textContent = { bug: '🐞', bee: '🐝', miss: '✕' }[kind] || '';
    host.appendChild(m);
    return m;
  }

  function clearMarkers(gridEl, kind) {
    gridEl.querySelectorAll(kind ? `.marker-${kind}` : '.marker').forEach((m) => m.remove());
  }

  const wait = (ms) => new Promise((res) => setTimeout(res, ms));

  // Turn a card element. Bugs on it turn back the other way, so they stay upright as they ride along.
  function spin(el, deg, ms, easing) {
    const t = ms ? `transform ${ms}ms ${easing || 'ease-in-out'}` : 'none';
    el.style.transition = t;
    el.style.transform = `rotate(${deg}deg)`;
    el.style.setProperty('--counter', `${-deg}deg`);
    el.style.setProperty('--marker-transition', t);
  }

  // Simple saved progress.
  const store = {
    get(k, fallback) {
      try {
        const v = localStorage.getItem(`nnatRotation.${k}`);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) {
        return fallback;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(`nnatRotation.${k}`, JSON.stringify(v));
      } catch (e) {
        /* private mode: progress just isn't saved */
      }
    },
  };

  window.Rot = {
    DIRS, OPS, OP_DEGREES, applyOp, rotateQuarters, movePos, key, randInt, pick, shuffle,
    isClear, randomGrid, posName, standoutCell, renderGrid, cellEl, addMarker, clearMarkers,
    wait, spin, store, COLOR_NAMES,
  };
})();
