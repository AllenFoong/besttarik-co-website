/* DriftWall: plain-JS port of the React Bits style "DriftWall" component.
   A tilted 3D plane of photo columns that drift up and down at different speeds,
   with pointer parallax and a lifted tile under the pointer.
   Usage: DriftWall(container, { items:[{image,title}], columns, tileWidth, tileHeight, ... })
   Options may be a function of the container width (for responsive sizes). */
(function (global) {
  'use strict';
  const columnFactor = (i, v) => 1 + v * ((((i * 0.6180339887 + 0.35) % 1) * 2) - 1);

  function DriftWall(root, opts) {
    const read = () => Object.assign({
      items: [], columns: 5, tileWidth: 200, tileHeight: 132, gap: 18, radius: 14,
      tilt: 16, turn: -14, roll: 0, perspective: 1200, depth: 120, speed: 42, direction: 'up',
      variance: 0.45, parallax: 0.6, pauseOnHover: false, lift: 64, fade: 0.6, dim: 0.55,
      grayscale: false, overlayColor: '#060010', interactive: true
    }, typeof opts === 'function' ? opts(root.clientWidth) : opts);
    let o = read();
    const mq = global.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = mq.matches;

    root.classList.add('drift-wall');
    const plane = document.createElement('div'); plane.className = 'drift-wall__plane';
    root.appendChild(plane);

    let tracks = [], meta = [], offsets = [], vel = [], base = [];
    let hoveredCol = -1, wallHovered = false, active = null;
    const pointer = { x: 0, y: 0 }, damped = { x: 0, y: 0 };
    let height = root.clientHeight || 600, key = '';

    function setVars() {
      const s = root.style;
      s.setProperty('--dw-tile-w', o.tileWidth + 'px'); s.setProperty('--dw-tile-h', o.tileHeight + 'px');
      s.setProperty('--dw-gap', o.gap + 'px'); s.setProperty('--dw-radius', o.radius + 'px');
      s.setProperty('--dw-perspective', o.perspective + 'px'); s.setProperty('--dw-lift', o.lift + 'px');
      s.setProperty('--dw-dim', o.dim); s.setProperty('--dw-gray', o.grayscale ? 1 : 0);
      s.setProperty('--dw-overlay', o.overlayColor); s.setProperty('--dw-edge', Math.max(0, (1 - o.fade) * 100) + '%');
    }

    function build() {
      setVars();
      const cols = Array.from({ length: o.columns }, () => []);
      o.items.forEach((it, i) => cols[i % o.columns].push(it));
      const colItems = cols.map(c => (c.length ? c : o.items.slice(0, 1)));
      const unit = o.tileHeight + o.gap;
      meta = colItems.map(c => { const copyHeight = Math.max(unit, c.length * unit); return { copyHeight, copies: Math.max(2, Math.ceil((height * 1.6) / copyHeight) + 1) }; });
      const dir = o.direction === 'up' ? 1 : -1;
      base = colItems.map((_, c) => o.speed * columnFactor(c, o.variance) * dir * (c % 2 === 0 ? 1 : -1));
      offsets = meta.map((m, c) => m.copyHeight * ((c * 0.37) % 1));
      vel = colItems.map(() => 0);
      plane.textContent = '';
      tracks = colItems.map((col, c) => {
        const colEl = document.createElement('div'); colEl.className = 'drift-wall__col';
        const track = document.createElement('div'); track.className = 'drift-wall__track';
        for (let k = 0; k < meta[c].copies; k++) col.forEach((it, j) => {
          const tile = document.createElement('div');
          tile.className = 'drift-wall__tile'; tile.dataset.tileId = `${c}-${k}-${j}`; tile.dataset.col = c;
          const inner = document.createElement('span'); inner.className = 'drift-wall__inner';
          const img = document.createElement('img'); img.src = it.image; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
          const ov = document.createElement('span'); ov.className = 'drift-wall__overlay';
          inner.append(img, ov); tile.appendChild(inner); track.appendChild(tile);
        });
        colEl.appendChild(track); plane.appendChild(colEl);
        return track;
      });
      root.classList.toggle('drift-wall--reduced', reduced);
    }

    function planeTransform(px, py) {
      plane.style.transform = `translate(-50%, -50%) scale(1.18) rotateX(${o.tilt + py}deg) rotateY(${o.turn + px}deg) rotateZ(${o.roll}deg) translateZ(${-o.depth}px)`;
    }

    let raf = 0, last = null, visible = false;
    function frame(ts) {
      raf = 0;
      if (last === null) last = ts;
      const dt = Math.min(0.05, Math.max(0, ts - last) / 1000); last = ts;
      const maxTilt = o.parallax * 8, damp = 1 - Math.exp(-dt / 0.12);
      damped.x += (pointer.x * maxTilt - damped.x) * damp; damped.y += (-pointer.y * maxTilt - damped.y) * damp;
      planeTransform(damped.x, damped.y);
      for (let c = 0; c < tracks.length; c++) {
        const m = meta[c];
        if (!reduced) {
          const paused = wallHovered && o.pauseOnHover;
          const target = paused || hoveredCol === c ? 0 : base[c];
          vel[c] += (target - vel[c]) * (1 - Math.exp(-dt / (target === 0 ? 0.16 : 0.28)));
          let next = offsets[c] + vel[c] * dt;
          offsets[c] = ((next % m.copyHeight) + m.copyHeight) % m.copyHeight;
        }
        tracks[c].style.transform = `translate3d(0, ${-offsets[c]}px, 0)`;
      }
      if (visible && !reduced) raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf) { last = null; raf = requestAnimationFrame(frame); } };

    function setActive(tile) {
      if (active === tile) return;
      if (active) active.classList.remove('is-active');
      active = tile; hoveredCol = tile ? Number(tile.dataset.col) : -1;
      if (tile) tile.classList.add('is-active');
    }
    if (o.interactive) {
      /* listen on the section so the wall still reacts under text laid over it */
      const host = o.pointerTarget || root;
      host.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const r = root.getBoundingClientRect();
        if (o.parallax > 0 && !reduced) { pointer.x = (e.clientX - r.left) / r.width - 0.5; pointer.y = (e.clientY - r.top) / r.height - 0.5; }
        const prev = root.style.pointerEvents; root.style.pointerEvents = 'auto';
        const stack = document.elementsFromPoint(e.clientX, e.clientY);
        root.style.pointerEvents = prev;
        const hitsUi = stack.length && stack[0].closest && stack[0].closest('a,button');
        const tile = hitsUi ? null : stack.map(el => el.closest && el.closest('.drift-wall__tile')).find(Boolean) || null;
        setActive(tile); wake();
      });
      host.addEventListener('pointerenter', () => { wallHovered = true; });
      host.addEventListener('pointerleave', () => { wallHovered = false; pointer.x = pointer.y = 0; setActive(null); wake(); });
    }

    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) wake(); }, { rootMargin: '100px' }).observe(root);
    let rt = 0;
    new ResizeObserver(() => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const h = root.clientHeight || 600; o = read();
        const k = [o.columns, o.tileWidth, o.tileHeight, o.gap, Math.round(h / 100)].join();
        height = h;
        if (k !== key) { key = k; build(); }
        planeTransform(damped.x, damped.y); wake();
      }, 120);
    }).observe(root);
    mq.addEventListener && mq.addEventListener('change', e => { reduced = e.matches; root.classList.toggle('drift-wall--reduced', reduced); wake(); });

    key = [o.columns, o.tileWidth, o.tileHeight, o.gap, Math.round(height / 100)].join();
    build(); planeTransform(0, 0); frame(performance.now());
  }

  global.DriftWall = DriftWall;
})(window);
