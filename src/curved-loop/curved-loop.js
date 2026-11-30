/* CurvedLoop: plain-JS port of the React Bits style "CurvedLoop" component.
   Text running endlessly along an SVG curve (arc | wave | line), draggable with fling, optional scroll boost.
   Usage: CurvedLoop(container, { marqueeText, speed, curveAmount, direction:'left'|'right', interactive, pauseOnHover,
                                  color, edgeFade, shape, fontSize, fontWeight, letterSpacing, outline, separator,
                                  separatorColor, scrollBoost, className }) */
(function (global) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const VW = 1440, VH = 120, MAX_FLING = 4000, WAVE = 960, TAU = Math.PI * 2;
  let uid = 0;
  const wrap = (v, len) => (len > 0 ? (((v % len) + len) % len) - len : v);
  const edgeMask = amount => {
    const size = Math.min(Math.max(amount, 0), 1) * 50; if (size <= 0) return '';
    const L = [], R = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10, a = (t * t * t * (t * (t * 6 - 15) + 10)).toFixed(3); L.push(`rgba(0,0,0,${a}) ${(t * size).toFixed(2)}%`); R.unshift(`rgba(0,0,0,${a}) ${(100 - t * size).toFixed(2)}%`); }
    return `linear-gradient(to right, ${L.concat(R).join(', ')})`;
  };
  const wavePath = (amp, base) => {
    const from = -100, to = VW + 100, k = TAU / WAVE;
    const y = x => base + amp * Math.cos(k * (x - VW / 2)), sl = x => -amp * k * Math.sin(k * (x - VW / 2));
    const n = Math.ceil((to - from) / (WAVE / 8)), st = (to - from) / n, f = v => v.toFixed(2);
    let d = `M${f(from)},${f(y(from))}`;
    for (let i = 0; i < n; i++) { const a = from + i * st, b = a + st; d += ` C${f(a + st / 3)},${f(y(a) + sl(a) * st / 3)} ${f(b - st / 3)},${f(y(b) - sl(b) * st / 3)} ${f(b)},${f(y(b))}`; }
    return d;
  };

  function CurvedLoop(host, opts) {
    const o = Object.assign({ marqueeText: '', speed: 2, curveAmount: 400, direction: 'left', interactive: true, pauseOnHover: false,
      color: 'currentColor', edgeFade: 0, shape: 'arc', fontSize: 96, fontWeight: 700, letterSpacing: 0, outline: false,
      separator: '', separatorColor: '', scrollBoost: 0, className: '' }, opts || {});
    const reduce = global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const body = o.marqueeText.replace(/\s+$/, ''), mark = String(o.separator || '').trim();
    const unit = mark ? `${body} ${mark} ` : `${body} `;
    const id = 'curve-' + (++uid);
    const base = VH / 2 + o.fontSize * 0.36;
    const d = o.shape === 'line' ? `M-100,${base} L${VW + 100},${base}` : o.shape === 'wave' ? wavePath(o.curveAmount * 0.25, base) : `M-100,40 Q500,${40 + o.curveAmount} 1540,40`;

    const jacket = document.createElement('div'); jacket.className = 'curved-loop-jacket';
    jacket.style.visibility = 'hidden';
    if (o.interactive) { jacket.style.cursor = 'grab'; jacket.style.touchAction = 'pan-y'; }
    const m = edgeMask(o.edgeFade); if (m) { jacket.style.maskImage = m; jacket.style.webkitMaskImage = m; }
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'curved-loop-svg'); svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    svg.style.fontSize = o.fontSize + 'px'; svg.style.fontWeight = o.fontWeight; svg.style.letterSpacing = o.letterSpacing + 'px';
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', body);
    const measure = document.createElementNS(NS, 'text'); measure.setAttribute('xml:space', 'preserve'); if (o.className) measure.setAttribute('class', o.className);
    measure.style.visibility = 'hidden'; measure.textContent = unit;
    const defs = document.createElementNS(NS, 'defs'); const path = document.createElementNS(NS, 'path');
    path.setAttribute('id', id); path.setAttribute('d', d); path.setAttribute('fill', 'none'); defs.appendChild(path);
    const text = document.createElementNS(NS, 'text'); text.setAttribute('xml:space', 'preserve'); if (o.className) text.setAttribute('class', o.className);
    if (o.outline) { text.setAttribute('fill', 'none'); text.setAttribute('stroke', o.color); text.setAttribute('stroke-width', o.fontSize * 0.03); text.setAttribute('stroke-linejoin', 'round'); }
    else text.setAttribute('fill', o.color);
    const tp = document.createElementNS(NS, 'textPath'); tp.setAttribute('href', '#' + id); tp.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#' + id);
    text.appendChild(tp); svg.append(measure, defs, text); jacket.appendChild(svg); host.appendChild(jacket);

    let spacing = 0, offset = 0, velocity = 0, dir = o.direction, hover = false;
    const drag = { active: false, x: 0, time: 0, scale: 1, velocity: 0 };
    const scroll = { distance: 0, level: 0 };
    function build() {
      spacing = measure.getComputedTextLength(); if (!spacing) return;
      const pathLen = path.getTotalLength() || 1800, copies = Math.ceil(pathLen / spacing) + 2;
      tp.textContent = '';
      for (let i = 0; i < copies; i++) {
        tp.appendChild(document.createTextNode(body + ' '));
        if (mark) { const ts = document.createElementNS(NS, 'tspan'); ts.textContent = mark; if (o.separatorColor) { ts.setAttribute(o.outline ? 'stroke' : 'fill', o.separatorColor); } tp.appendChild(ts); tp.appendChild(document.createTextNode(' ')); }
      }
      offset = wrap(offset, spacing); tp.setAttribute('startOffset', offset + 'px');
      jacket.style.visibility = 'visible';
    }
    build();
    if (document.fonts) { document.fonts.ready.then(build); document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', build); }

    if (o.scrollBoost) { let last = scrollY; addEventListener('scroll', () => { scroll.distance += Math.abs(scrollY - last); last = scrollY; }, { passive: true }); }
    let raf = 0, lastT = 0, visible = true;
    function tick(now) {
      raf = 0; if (!visible) return;
      const dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 0; lastT = now;
      const rate = dt > 0 ? scroll.distance / dt : 0; scroll.distance = 0;
      scroll.level += (rate - scroll.level) * (1 - Math.exp(-dt * (rate > scroll.level ? 10 : 2.4)));
      if (!drag.active && spacing) {
        const sign = dir === 'right' ? 1 : -1, halted = reduce || (o.pauseOnHover && hover);
        const target = halted ? 0 : sign * o.speed * 60, extra = halted ? 0 : sign * scroll.level * o.scrollBoost * 0.3;
        velocity += (target - velocity) * (1 - Math.exp(-dt * 3));
        const step = (velocity + extra) * dt;
        if (Math.abs(step) > 0.0001) { offset = wrap(offset + step, spacing); tp.setAttribute('startOffset', offset + 'px'); }
      }
      raf = requestAnimationFrame(tick);
    }
    if ('IntersectionObserver' in global) new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) { lastT = 0; scroll.level = 0; raf = requestAnimationFrame(tick); } }).observe(jacket);
    raf = requestAnimationFrame(tick);

    if (o.interactive) {
      jacket.addEventListener('pointerdown', e => {
        if (!spacing) return;
        const r = svg.getBoundingClientRect();
        Object.assign(drag, { active: true, x: e.clientX, time: performance.now(), scale: VW / (r.width || VW), velocity: 0 });
        velocity = 0; jacket.style.cursor = 'grabbing';
        try { jacket.setPointerCapture(e.pointerId); } catch (_) {}
      });
      jacket.addEventListener('pointermove', e => {
        if (!drag.active) return;
        const now = performance.now(), delta = (e.clientX - drag.x) * drag.scale, dt = Math.max(now - drag.time, 1) / 1000;
        drag.x = e.clientX; drag.time = now; drag.velocity = drag.velocity * 0.5 + (delta / dt) * 0.5;
        offset = wrap(offset + delta, spacing); tp.setAttribute('startOffset', offset + 'px');
      });
      const end = () => {
        if (!drag.active) return; drag.active = false; jacket.style.cursor = 'grab';
        const fling = performance.now() - drag.time > 100 ? 0 : Math.max(-MAX_FLING, Math.min(MAX_FLING, drag.velocity));
        velocity = fling; if (Math.abs(fling) > 60) dir = fling > 0 ? 'right' : 'left';
      };
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => jacket.addEventListener(ev, end));
      jacket.addEventListener('pointerenter', () => { hover = true; });
      jacket.addEventListener('pointerleave', () => { hover = false; end(); });
    }
    return { rebuild: build };
  }
  global.CurvedLoop = CurvedLoop;
})(window);
