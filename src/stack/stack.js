/* Stack: plain-JS port of the React Bits style "Stack" component (motion/react springs replaced by a tiny spring engine).
   A pile of cards; drag or flick the top card away and it tucks in at the back. Optional autoplay.
   Usage: const s = Stack(root, { cards:[HTMLElement|{src,alt}], layout:'fan'|'cascade'|'deck'|'pile', visible, spread, depth,
                                  radius, frame, frameColor, shadow, tilt, threshold, speed, sendToBackOnClick,
                                  autoplay, autoplayDelay, pauseOnHover, onChange(topIndex) });
          s.next()  sends the top card to the back. */
(function (global) {
  'use strict';
  const ORIGINS = { fan: [0.9, 0.9], cascade: [0.5, 0.5], deck: [0.5, 0], pile: [0.5, 0.5] };
  const EXITS = { fan: [1, -0.3], cascade: [0.8, 0.6], deck: [0, 1] };
  const SHADOW = '0 14px 34px -10px rgba(0, 0, 0, 0.45), 0 3px 8px -2px rgba(0, 0, 0, 0.18)';
  const CLICK_SLOP = 6, FLICK_SPEED = 650, LEAN_SPEED = 1300, LEAN_REACH = 260, PRESS_SCALE = 1.035;
  const SPRINGS = { place: [260, 24], settle: [320, 34], tuck: [240, 28], face: [240, 30], lean: [240, 28], press: [420, 34], fling: [650, 42] };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const noise = seed => { const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

  const placement = (layout, p, card, spread, depth) => {
    if (layout === 'cascade') return { x: -p * spread * 28, y: -p * spread * 28, rotate: 0, scale: 1 - p * depth * 0.07 };
    if (layout === 'deck') return { x: 0, y: -p * spread * 32, rotate: 0, scale: 1 - p * depth * 0.1 };
    if (layout === 'pile') return { x: (noise(card + 1) - 0.5) * spread * 56, y: (noise(card + 2) - 0.5) * spread * 44, rotate: (noise(card + 3) - 0.5) * spread * 40, scale: 1 - p * depth * 0.03 };
    return { x: 0, y: 0, rotate: p * spread * 8, scale: 1 - p * depth * 0.12 };
  };
  const releaseVelocity = (samples, time) => {
    const recent = samples.filter(s => time - s[2] <= 100);
    if (recent.length < 2) return [0, 0];
    const a = recent[0], b = recent[recent.length - 1], el = Math.max((b[2] - a[2]) / 1000, 0.008);
    return [(b[0] - a[0]) / el, (b[1] - a[1]) / el];
  };

  /* ---- tiny spring / tween engine (one shared rAF loop) ---- */
  const active = new Set(); let loopRaf = 0, lastT = 0; const dirty = new Set();
  function tick(t) {
    const dt = Math.min(0.032, lastT ? (t - lastT) / 1000 : 0.016); lastT = t;
    active.forEach(v => { v.step(dt, t); });
    dirty.forEach(fn => fn()); dirty.clear();
    loopRaf = active.size ? requestAnimationFrame(tick) : 0; if (!loopRaf) lastT = 0;
  }
  const kick = () => { if (!loopRaf) loopRaf = requestAnimationFrame(tick); };
  class Value {
    constructor(v, onChange) { this.v = v; this.vel = 0; this.anim = null; this.onChange = onChange; }
    get() { return this.v; }
    getVelocity() { return this.vel; }
    set(v) { this.stop(); this.v = v; this.vel = 0; dirty.add(this.onChange); kick(); }
    stop() { this.anim = null; active.delete(this); }
    to(target, tr) {
      const now = performance.now();
      this.anim = Object.assign({ target, start: now + (tr.delay || 0) * 1000, from: this.v }, tr);
      if (tr.velocity != null) this.vel = tr.velocity;
      active.add(this); kick();
    }
    step(dt, t) {
      const a = this.anim; if (!a) { active.delete(this); return; }
      if (t < a.start) return;
      if (a.type === 'spring') {
        const k = a.stiffness, c = a.damping;
        const acc = -k * (this.v - a.target) - c * this.vel;
        this.vel += acc * dt; this.v += this.vel * dt;
        if (Math.abs(this.vel) < (a.restSpeed || 0.5) && Math.abs(this.v - a.target) < (a.restDelta || 0.01)) { this.v = a.target; this.vel = 0; this.stop(); }
      } else {
        if (a.from == null || a.t0 == null) { a.from = this.v; a.t0 = t; }
        const p = clamp((t - a.t0) / (a.duration * 1000), 0, 1), e = 1 - Math.pow(1 - p, 3);
        const prev = this.v; this.v = mix(a.from, a.target, e); this.vel = (this.v - prev) / Math.max(dt, 0.001);
        if (p >= 1) { this.vel = 0; this.stop(); }
      }
      dirty.add(this.onChange);
    }
  }

  function Stack(root, opts) {
    const o = Object.assign({ cards: [], layout: 'fan', visible: 4, spread: 0.5, depth: 0.5, radius: 16, frame: 0, frameColor: '#ffffff',
      shadow: true, tilt: 30, threshold: 90, speed: 1, sendToBackOnClick: false, autoplay: false, autoplayDelay: 3000, pauseOnHover: false,
      onChange: null, ariaLabel: 'Card stack' }, opts || {});
    const reduce = global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const count = o.cards.length, shape = ORIGINS[o.layout] ? o.layout : 'fan';
    const S = { layout: shape, visible: clamp(Math.round(o.visible), 1, Math.max(count, 1)), spread: clamp(o.spread, 0, 2), depth: clamp(o.depth, 0, 1),
      tilt: clamp(o.tilt, 0, 89), threshold: Math.max(o.threshold, 0), speed: clamp(o.speed, 0.2, 4), count, reduce };
    let order = Array.from({ length: count }, (_, i) => i);
    const flying = new Map(); let drag = null, dragging = false, hovered = false, alive = true;

    root.classList.add('stack'); root.tabIndex = 0; root.setAttribute('role', 'group'); root.setAttribute('aria-label', o.ariaLabel);
    const [ox, oy] = ORIGINS[shape];
    const cards = o.cards.map((c, i) => {
      const el = document.createElement('div'); el.className = 'stack-card';
      el.style.transformOrigin = `${ox * 100}% ${oy * 100}%`;
      const face = document.createElement('div'); face.className = 'stack-card-face';
      face.style.borderRadius = o.radius + 'px'; face.style.padding = o.frame + 'px';
      face.style.backgroundColor = o.frame > 0 ? o.frameColor : 'transparent'; face.style.boxShadow = o.shadow ? SHADOW : 'none';
      const content = document.createElement('div'); content.className = 'stack-card-content'; content.style.borderRadius = Math.max(0, o.radius - o.frame) + 'px';
      if (c instanceof Element) content.appendChild(c);
      else { const im = document.createElement('img'); im.src = c.src; im.alt = c.alt || ''; im.draggable = false; im.decoding = 'async'; if (c.position) im.style.objectPosition = c.position; content.appendChild(im); }
      const shade = document.createElement('div'); shade.className = 'stack-card-shade'; shade.style.borderRadius = o.radius + 'px';
      face.append(content, shade); el.appendChild(face); root.appendChild(el);
      const render = () => {
        el.style.transform = `translate3d(${V.x.v}px, ${V.y.v}px, 0) rotate(${V.rotate.v}deg) scale(${V.scale.v})`;
        el.style.zIndex = Math.round(V.z.v); el.style.opacity = V.opacity.v;
        face.style.transformOrigin = `${V.grabX.v * 100}% ${V.grabY.v * 100}%`;
        face.style.transform = `perspective(800px) rotateX(${V.tiltX.v}deg) rotateY(${V.tiltY.v}deg) rotate(${V.spin.v}deg) scale(${V.lift.v})`;
        shade.style.opacity = V.shade.v;
      };
      const p = order.indexOf(i);
      const start = placement(shape, reduce ? Math.min(p, S.visible - 1) : 0, i, S.spread, S.depth);
      const V = {};
      const mk = v => new Value(v, render);
      Object.assign(V, { x: mk(start.x), y: mk(start.y), rotate: mk(start.rotate), scale: mk(start.scale), tiltX: mk(0), tiltY: mk(0), spin: mk(0),
        lift: mk(1), grabX: mk(.5), grabY: mk(.5), z: mk(count - p), opacity: mk(p < S.visible ? 1 : 0), shade: mk(0) });
      render();
      el.addEventListener('pointerdown', e => onDown(e, i));
      return { el, V };
    });

    const spring = (kind, extra = {}) => {
      if (S.reduce) return { duration: 0.2, delay: extra.delay || 0 };
      const [k, c] = SPRINGS[kind];
      return Object.assign({ type: 'spring', stiffness: k * S.speed * S.speed, damping: c * S.speed, restDelta: 0.01, restSpeed: 0.5 }, extra);
    };
    const settleFace = (V, delay = 0) => { const t = spring('face', { delay }); V.tiltX.to(0, t); V.tiltY.to(0, t); V.spin.to(0, t); V.lift.to(1, t); };

    function placeCard(i, position, { delay = 0, lift = 0, kind = 'place', velocity = null, keepZ = false } = {}) {
      const V = cards[i].V, shown = Math.min(position, S.visible - 1);
      const target = placement(S.layout, shown, i, S.spread, S.depth);
      if (lift > 0 && shown > 0) {
        const ahead = placement(S.layout, shown - 1, i, S.spread, S.depth);
        target.x = mix(target.x, ahead.x, lift); target.y = mix(target.y, ahead.y, lift);
        target.rotate = mix(target.rotate, ahead.rotate, lift); target.scale = mix(target.scale, ahead.scale, lift);
      }
      const ms = spring(kind, { delay }), fade = { duration: S.reduce ? 0.2 : 0.35 / S.speed, delay };
      if (!keepZ) V.z.set(S.count - position);
      V.x.to(target.x, velocity ? Object.assign({}, ms, { velocity: velocity[0] }) : ms);
      V.y.to(target.y, velocity ? Object.assign({}, ms, { velocity: velocity[1] }) : ms);
      V.rotate.to(target.rotate, ms); V.scale.to(target.scale, ms);
      settleFace(V, delay);
      V.opacity.to(position < S.visible ? 1 : 0, fade);
      V.shade.to(Math.min(0.6, shown * S.depth * 0.14 * (1 - lift)), fade);
    }
    function placeAll({ stagger = 0, lift = 0, released = -1, velocity = null, kind = 'place' } = {}) {
      order.forEach((i, position) => {
        const flight = flying.get(i);
        if (flight && !flight.turned) return;
        if (drag && drag.moved && drag.card === i) return;
        const isRel = i === released;
        placeCard(i, position, { delay: position * stagger, lift: position > 0 ? lift : 0, kind: flight ? 'tuck' : isRel ? 'settle' : kind, velocity: isRel ? velocity : null, keepZ: !!flight });
      });
    }
    function commit(next) {
      const prevTop = order[0]; order = next;
      cards.forEach((c, i) => { if (order[0] === i) { c.el.removeAttribute('aria-hidden'); c.el.dataset.top = ''; } else { c.el.setAttribute('aria-hidden', 'true'); delete c.el.dataset.top; } });
      placeAll();
      if (order[0] !== prevTop && o.onChange) o.onChange(order[0]);
      schedule();
    }

    function sendToBack(direction, velocity = null) {
      if (order.length < 2) return;
      const top = order[0];
      if (flying.has(top)) return;
      const next = order.slice(1).concat(top);
      if (S.reduce) { commit(next); return; }
      let [dx, dy] = direction || EXITS[S.layout] || [Math.cos(noise(top + 9) * 6.283), Math.sin(noise(top + 9) * 6.283)];
      const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const b = root.getBoundingClientRect(), w = b.width || 240, h = b.height || 240;
      const clearance = Math.min(w / Math.max(Math.abs(dx), 0.01), h / Math.max(Math.abs(dy), 0.01));
      const home = placement(S.layout, 0, top, S.spread, S.depth), travel = clearance * 1.12 + 40;
      const out = [home.x + dx * travel, home.y + dy * travel];
      const V = cards[top].V, launch = spring('fling'), flight = { turned: false };
      flying.set(top, flight); V.z.set(S.count + 1);
      V.x.to(out[0], velocity ? Object.assign({}, launch, { velocity: velocity[0] }) : launch);
      V.y.to(out[1], velocity ? Object.assign({}, launch, { velocity: velocity[1] }) : launch);
      settleFace(V);
      commit(next);
      const span = Math.max(Math.hypot(out[0] - V.x.get(), out[1] - V.y.get()), 1);
      let landed = false;
      const turn = () => { flight.turned = true; const p = order.indexOf(top); if (p >= 0) placeCard(top, p, { kind: 'tuck', keepZ: !landed }); };
      const land = () => { landed = true; if (flying.get(top) === flight) flying.delete(top); const p = order.indexOf(top); if (p >= 0) V.z.set(S.count - p); schedule(); };
      const fallback = setTimeout(() => { if (!flight.turned) turn(); if (!landed) land(); }, 1500 / S.speed);
      const clearOfPile = () => {
        const mine = cards[top].el.getBoundingClientRect();
        for (let i = 0; i < cards.length; i++) {
          if (i === top || flying.has(i) || cards[i].V.opacity.get() < 0.5) continue;
          const bx = cards[i].el.getBoundingClientRect();
          if (mine.left < bx.right && mine.right > bx.left && mine.top < bx.bottom && mine.bottom > bx.top) return false;
        }
        return true;
      };
      const watch = () => {
        if (!alive || (flight.turned && landed)) { clearTimeout(fallback); return; }
        const x = V.x.get(), y = V.y.get(), outward = V.x.getVelocity() * dx + V.y.getVelocity() * dy;
        if (!flight.turned && (Math.hypot(out[0] - x, out[1] - y) <= span * 0.06 || outward < 0)) turn();
        if (!landed && (clearOfPile() || (flight.turned && outward < 0))) land();
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    }

    function lean(d) {
      if (S.reduce) return;
      const V = cards[d.card].V, offX = V.x.get() - d.homeX, offY = V.y.get() - d.homeY;
      const side = clamp(d.vx / LEAN_SPEED, -1, 1) * 0.7 + clamp(offX / LEAN_REACH, -1, 1) * 0.3;
      const up = clamp(-d.vy / LEAN_SPEED, -1, 1) * 0.7 + clamp(-offY / LEAN_REACH, -1, 1) * 0.3;
      const f = spring('lean');
      V.tiltY.to(side * S.tilt, f); V.tiltX.to(up * S.tilt, f); V.spin.to(clamp(offX / LEAN_REACH, -1, 1) * 6, f);
    }
    function onMove(e) {
      const d = drag; if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.startX, dy = e.clientY - d.startY, V = cards[d.card].V;
      if (!d.moved) {
        if (Math.hypot(dx, dy) < CLICK_SLOP) return;
        /* on touch, a mostly vertical move is a page scroll, not a card drag */
        if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { cancel(e); return; }
        d.moved = true; V.x.stop(); V.y.stop();
        d.originX = V.x.get() - dx; d.originY = V.y.get() - dy;
        try { d.element.setPointerCapture(d.id); } catch (_) {}
        dragging = true; root.classList.add('is-dragging'); clearTimeout(timer);
      }
      V.x.set(d.originX + dx); V.y.set(d.originY + dy);
      d.samples.push([e.clientX, e.clientY, e.timeStamp]); if (d.samples.length > 12) d.samples.shift();
      [d.vx, d.vy] = releaseVelocity(d.samples, e.timeStamp);
      lean(d);
      clearTimeout(d.idle);
      d.idle = setTimeout(() => { if (drag !== d) return; d.vx = 0; d.vy = 0; lean(d); }, 70);
      const progress = clamp(Math.hypot(dx, dy) / Math.max(S.threshold, 1), 0, 1);
      if (Math.abs(progress - d.progress) > 0.02) { d.progress = progress; placeAll({ lift: progress * 0.4, kind: 'settle' }); }
    }
    function detach() { removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp); }
    function cancel(e) { const d = drag; drag = null; detach(); clearTimeout(d.idle); settleFace(cards[d.card].V); schedule(); }
    function onUp(e) {
      const d = drag; if (!d || e.pointerId !== d.id) return;
      drag = null; clearTimeout(d.idle); detach();
      try { d.element.releasePointerCapture(d.id); } catch (_) {}
      if (!d.moved) { if (e.type === 'pointerup' && o.sendToBackOnClick) sendToBack(null); else settleFace(cards[d.card].V); schedule(); return; }
      dragging = false; root.classList.remove('is-dragging');
      const dx = e.clientX - d.startX, dy = e.clientY - d.startY, [vx, vy] = releaseVelocity(d.samples, e.timeStamp);
      const dist = Math.hypot(dx, dy), pace = Math.hypot(vx, vy), flick = pace > FLICK_SPEED && dist > 16 && vx * dx + vy * dy > 0;
      if (e.type === 'pointerup' && S.count > 1 && (dist > S.threshold || flick)) sendToBack(pace > 300 ? [vx, vy] : [dx, dy], [vx, vy]);
      else { placeAll({ released: d.card, velocity: [clamp(vx, -3000, 3000), clamp(vy, -3000, 3000)] }); schedule(); }
    }
    function onDown(e, i) {
      if (e.button !== 0 || drag) return;
      if (order[0] !== i || flying.has(i)) return;
      const V = cards[i].V, home = placement(S.layout, 0, i, S.spread, S.depth), b = e.currentTarget.getBoundingClientRect();
      V.grabX.set(clamp((e.clientX - b.left) / Math.max(b.width, 1), 0, 1)); V.grabY.set(clamp((e.clientY - b.top) / Math.max(b.height, 1), 0, 1));
      if (!S.reduce) V.lift.to(PRESS_SCALE, spring('press'));
      drag = { card: i, id: e.pointerId, element: e.currentTarget, startX: e.clientX, startY: e.clientY, originX: 0, originY: 0, homeX: home.x, homeY: home.y,
        vx: 0, vy: 0, idle: 0, moved: false, progress: 0, samples: [[e.clientX, e.clientY, e.timeStamp]] };
      if (e.pointerType === 'mouse') e.preventDefault();
      addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
    }
    root.addEventListener('keydown', e => {
      if (e.target !== root) return;
      if (['ArrowRight', 'ArrowDown', 'Enter', ' '].includes(e.key)) { e.preventDefault(); sendToBack(null); }
    });

    /* autoplay: only while on screen and the tab is visible; pauses on hover / while dragging */
    let timer = 0, inView = true;
    function schedule() {
      clearTimeout(timer);
      if (!o.autoplay || count < 2 || dragging || drag || (o.pauseOnHover && hovered) || !inView || document.hidden) return;
      timer = setTimeout(() => sendToBack(null), Math.max(300, o.autoplayDelay));
    }
    root.addEventListener('mouseenter', () => { hovered = true; schedule(); });
    root.addEventListener('mouseleave', () => { hovered = false; schedule(); });
    if ('IntersectionObserver' in global) new IntersectionObserver(([en]) => { inView = en.isIntersecting; schedule(); }, { threshold: 0.3 }).observe(root);
    document.addEventListener('visibilitychange', schedule);

    commit(order.slice());
    placeAll({ stagger: 0.06 });
    return { next: () => sendToBack(null), get top() { return order[0]; } };
  }
  global.Stack = Stack;
})(window);
