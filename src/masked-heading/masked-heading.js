/* MaskedHeading: plain-JS port of the React Bits style "MaskedHeading" component.
   The heading's letters become a window onto an image or video (SVG clipPath made of the glyphs),
   with a slow drift, pointer parallax and a GSAP reveal (rise | scale | blur | wipe | fade | none).
   Usage: MaskedHeading(element, { text, mediaType:'video'|'image', src, poster, ... })
   Font size, family, weight and case come from the element's own CSS (the React textScale sizing is optional). */
(function (global) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const SVGNS = 'http://www.w3.org/2000/svg';
  let uid = 0;

  const SPOT_MASK = 'radial-gradient(circle var(--mh-spot-r, 160px) at var(--mh-spot-x, 50%) var(--mh-spot-y, 50%), ' +
    Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, u = clamp((t - 0.1) / 0.9, 0, 1);
      return `rgba(0, 0, 0, ${(u * u * u * (u * (u * 6 - 15) + 10)).toFixed(3)}) ${(t * 100).toFixed(1)}%`;
    }).join(', ') + ')';

  function MaskedHeading(root, opts) {
    const o = Object.assign({
      text: root.textContent.trim(), mediaType: 'image', src: '', poster: '',
      fillScale: 1.25, parallax: 26, drift: 18, hoverZoom: 0, brightness: 1, saturation: 1, grayscale: false,
      tint: '', spotlight: false, spotlightRadius: 160, outline: false, outlineColor: '', outlineWidth: 1,
      reveal: 'rise', duration: 1.1, stagger: 0.09, trigger: 'view', textScale: null
    }, opts || {});
    const gsap = global.gsap;
    const reduce = global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clipId = 'mh-' + (++uid);
    const words = String(o.text).split(/\s+/).filter(Boolean);
    const glyphs = words.flatMap((word, w) => Array.from(word).map(char => ({ char, w })));

    /* ---- build DOM ---- */
    root.classList.add('masked-heading');
    root.textContent = '';
    if (!root.hasAttribute('aria-label')) root.setAttribute('aria-label', o.text);
    const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
    const measure = el('span', 'masked-heading__measure'); measure.setAttribute('aria-hidden', 'true');
    const wordEls = [], baseEls = [];
    words.forEach((word, i) => {
      /* real spaces between words (not inside them) so a line's trailing space collapses and centred lines stay centred */
      if (i) measure.appendChild(document.createTextNode(' '));
      const w = el('span', 'masked-heading__word'); w.appendChild(document.createTextNode(word));
      const b = el('i', 'masked-heading__baseline'); w.appendChild(b);
      measure.appendChild(w); wordEls.push(w); baseEls.push(b);
    });
    const defs = document.createElementNS(SVGNS, 'svg'); defs.setAttribute('class', 'masked-heading__defs'); defs.setAttribute('aria-hidden', 'true'); defs.setAttribute('focusable', 'false');
    const d = document.createElementNS(SVGNS, 'defs'); const cp = document.createElementNS(SVGNS, 'clipPath');
    cp.setAttribute('id', clipId); cp.setAttribute('clipPathUnits', 'userSpaceOnUse');
    const glyphEls = glyphs.map(g => { const t = document.createElementNS(SVGNS, 'text'); t.textContent = g.char; cp.appendChild(t); return t; });
    d.appendChild(cp); defs.appendChild(d);
    const layer = el('span', 'masked-heading__reveal'); layer.setAttribute('aria-hidden', 'true');
    const clip = el('span', 'masked-heading__clip');
    clip.style.clipPath = `url(#${clipId})`; clip.style.webkitClipPath = `url(#${clipId})`;
    clip.style.setProperty('--mh-spot-r', Math.max(1, o.spotlightRadius) + 'px');
    const media = el('span', 'masked-heading__media');
    let source;
    if (o.mediaType === 'video') {
      source = el('video', 'masked-heading__source');
      Object.assign(source, { muted: true, loop: true, playsInline: true, autoplay: !reduce, preload: 'metadata' });
      source.setAttribute('muted', ''); source.setAttribute('playsinline', '');
      if (o.poster) source.poster = o.poster;
      source.src = o.src;
    } else {
      source = el('img', 'masked-heading__source'); source.alt = ''; source.draggable = false; source.decoding = 'async'; source.src = o.src;
    }
    media.appendChild(source); clip.appendChild(media);
    if (o.tint) { const t = el('span', 'masked-heading__tint'); t.style.background = o.tint; clip.appendChild(t); }
    if (o.spotlight) ['tone', 'shade'].forEach(k => { const s = el('span', 'masked-heading__spot masked-heading__spot--' + k); s.style.maskImage = s.style.webkitMaskImage = SPOT_MASK; clip.appendChild(s); });
    layer.appendChild(clip);
    let lineEls = [];
    let outlineSvg = null;
    if (o.outline) {
      outlineSvg = document.createElementNS(SVGNS, 'svg'); outlineSvg.setAttribute('class', 'masked-heading__outline'); outlineSvg.setAttribute('aria-hidden', 'true'); outlineSvg.setAttribute('focusable', 'false');
      outlineSvg.style.stroke = o.outlineColor || 'currentColor'; outlineSvg.style.strokeWidth = Math.max(0, o.outlineWidth);
      lineEls = glyphs.map(g => { const t = document.createElementNS(SVGNS, 'text'); t.textContent = g.char; outlineSvg.appendChild(t); return t; });
    }
    root.append(measure, defs, layer); if (outlineSvg) root.appendChild(outlineSvg);

    /* ---- state ---- */
    const off = { x: 0, y: 0, tx: 0, ty: 0, zoom: 0, px: 0, py: 0, sx: 0, sy: 0, lit: false };
    const paint = { transform: '', filter: '', spot: '' };
    let boxes = [];
    const states = glyphs.map(() => ({ x: 0, y: 0, s: 1 }));
    let tween = null;

    function place() {
      const scale = o.fillScale * (1 + Math.max(0, off.zoom));
      const maxX = Math.max(0, ((scale - 1) / 2) * root.clientWidth), maxY = Math.max(0, ((scale - 1) / 2) * root.clientHeight);
      const transform = `translate3d(${clamp(off.x, -maxX, maxX).toFixed(2)}px, ${clamp(off.y, -maxY, maxY).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      const filter = `brightness(${o.brightness}) saturate(${o.saturation})${o.grayscale ? ' grayscale(1)' : ''}`;
      if (paint.transform !== transform) { paint.transform = transform; media.style.transform = transform; }
      if (paint.filter !== filter) { paint.filter = filter; media.style.filter = filter; }
      if (o.spotlight) {
        const spot = `${off.sx.toFixed(1)} ${off.sy.toFixed(1)}`;
        if (paint.spot !== spot) { paint.spot = spot; clip.style.setProperty('--mh-spot-x', off.sx.toFixed(1) + 'px'); clip.style.setProperty('--mh-spot-y', off.sy.toFixed(1) + 'px'); }
      }
    }

    function renderGlyphs() {
      for (let i = 0; i < glyphEls.length; i++) {
        const g = glyphEls[i], box = boxes[i], st = states[i];
        if (!box || !st || (st.x === 0 && st.y === 0 && st.s === 1)) { if (g.hasAttribute('transform')) g.removeAttribute('transform'); continue; }
        const s = Math.max(st.s, 0.0001);
        const tx = box.cx * (1 - s) + st.x * (box.cx - box.lc), ty = box.cy * (1 - s) + st.y;
        g.setAttribute('transform', `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(4)})`);
      }
    }

    function sync() {
      if (o.textScale) root.style.fontSize = clamp(root.clientWidth * o.textScale, 20, 200).toFixed(1) + 'px';
      const cs = getComputedStyle(measure);
      const fontPx = parseFloat(cs.fontSize) || 48;
      const rootRect = root.getBoundingClientRect();
      const ratio = root.offsetWidth ? rootRect.width / root.offsetWidth || 1 : 1;
      const range = document.createRange();
      const next = []; let index = 0;
      for (let w = 0; w < wordEls.length; w++) {
        const box = wordEls[w], node = box.firstChild, baseline = baseEls[w].offsetTop;
        const boxRect = box.getBoundingClientRect(); let offset = 0;
        for (const char of Array.from(node.data)) {
          range.setStart(node, offset); range.setEnd(node, offset + char.length); offset += char.length;
          const r = range.getBoundingClientRect();
          const x = box.offsetLeft + (r.left - boxRect.left) / ratio, width = r.width / ratio;
          next[index++] = { x, y: baseline, w: width, cx: x + width / 2, cy: baseline - fontPx * 0.36, lc: 0 };
        }
      }
      const lines = new Map();
      next.forEach(b => { const l = lines.get(b.y) || { left: Infinity, right: -Infinity }; l.left = Math.min(l.left, b.x); l.right = Math.max(l.right, b.x + b.w); lines.set(b.y, l); });
      next.forEach(b => { const l = lines.get(b.y); b.lc = (l.left + l.right) / 2; });
      boxes = next;
      const write = t => { t.style.fontFamily = cs.fontFamily; t.style.fontSize = cs.fontSize; t.style.fontWeight = cs.fontWeight; t.style.fontStyle = cs.fontStyle; t.style.letterSpacing = cs.letterSpacing; };
      boxes.forEach((b, i) => [glyphEls[i], lineEls[i]].forEach(t => { if (!t) return; t.setAttribute('x', b.x.toFixed(2)); t.setAttribute('y', b.y); write(t); }));
      renderGlyphs(); place();
    }

    /* ---- drift / parallax loop ---- */
    let raf = 0, last = 0, clock = 0, visible = true, hovering = false, needsSync = false;
    function frame(now) {
      raf = 0;
      if (needsSync) { needsSync = false; sync(); }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
      if (reduce) { off.x = off.y = off.zoom = 0; }
      else {
        clock += dt;
        const dx = Math.sin(clock * 0.21) * o.drift, dy = Math.cos(clock * 0.17) * o.drift * 0.6;
        const ease = 1 - Math.exp(-dt / 0.18);
        off.x += (off.tx + dx - off.x) * ease; off.y += (off.ty + dy - off.y) * ease;
        off.zoom += ((hovering ? o.hoverZoom : 0) - off.zoom) * (1 - Math.exp(-dt / 0.35));
      }
      if (o.spotlight) {
        const w = root.clientWidth, h = root.clientHeight; let gx = w / 2, gy = h / 2;
        if (hovering) { gx = off.px; gy = off.py; }
        else if (!reduce) { gx = w * (0.5 + 0.36 * Math.sin(clock * 0.37)); gy = h * (0.5 + 0.22 * Math.sin(clock * 0.61 + 0.9)); }
        if (!off.lit || reduce) { off.sx = gx; off.sy = gy; off.lit = true; }
        else { const f = 1 - Math.exp(-dt / (hovering ? 0.12 : 0.6)); off.sx += (gx - off.sx) * f; off.sy += (gy - off.sy) * f; }
      }
      place();
      if (visible && !reduce) raf = requestAnimationFrame(frame);
    }
    function wake() { if (raf) return; last = 0; raf = requestAnimationFrame(frame); }
    function onMove(e) {
      const r = root.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / (r.width || 1)) * 2 - 1, ny = ((e.clientY - r.top) / (r.height || 1)) * 2 - 1;
      off.tx = clamp(nx, -1, 1) * -Math.max(0, o.parallax); off.ty = clamp(ny, -1, 1) * -Math.max(0, o.parallax);
      off.px = ((e.clientX - r.left) / (r.width || 1)) * root.clientWidth; off.py = ((e.clientY - r.top) / (r.height || 1)) * root.clientHeight;
      if (o.spotlight) wake();
    }
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerenter', e => { hovering = e.pointerType !== 'touch'; onMove(e); wake(); });
    root.addEventListener('pointerleave', () => { hovering = false; off.tx = off.ty = 0; wake(); });
    new ResizeObserver(() => { needsSync = true; wake(); }).observe(root);
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) wake();
      if (o.mediaType === 'video' && !reduce) { if (visible) { const p = source.play(); if (p && p.catch) p.catch(() => {}); } else source.pause(); }
    }).observe(root);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync).catch(() => {});
    if (o.mediaType === 'video' && reduce) source.pause();

    sync();
    root.classList.add('is-ready');

    /* ---- reveal ---- */
    const em = () => parseFloat(getComputedStyle(root).fontSize) || 48;
    const wordDelay = i => glyphs[i].w * o.stagger, letterDelay = i => i * o.stagger * 0.35;
    const clearLayer = () => { layer.style.opacity = ''; layer.style.transform = ''; layer.style.clipPath = ''; layer.style.filter = ''; };
    const settle = () => { states.forEach(st => { st.x = 0; st.y = 0; st.s = 1; }); renderGlyphs(); clearLayer(); };
    const rest = () => {
      const size = em();
      if (o.reveal === 'rise') states.forEach(st => { st.y = size * 1.15; });
      else if (o.reveal === 'scale') states.forEach(st => { st.y = size * 0.1; st.s = 0; });
      else if (o.reveal === 'blur') { states.forEach(st => { st.x = 0.22; }); layer.style.opacity = 0; layer.style.filter = `blur(${(size * 0.3).toFixed(2)}px)`; }
      else if (o.reveal === 'wipe') layer.style.clipPath = 'inset(0% 100% 0% 0%)';
      else if (o.reveal === 'fade') { layer.style.opacity = 0; layer.style.transform = 'scale(1.08)'; }
      renderGlyphs();
    };
    const play = () => {
      if (tween) tween.kill();
      const size = em();
      if (o.reveal === 'rise') { clearLayer(); tween = gsap.fromTo(states, { x: 0, y: size * 1.15, s: 1 }, { y: 0, duration: o.duration, stagger: wordDelay, ease: 'power4.out', overwrite: 'auto', onUpdate: renderGlyphs }); }
      else if (o.reveal === 'scale') { clearLayer(); tween = gsap.fromTo(states, { x: 0, y: size * 0.1, s: 0 }, { y: 0, s: 1, duration: o.duration, stagger: letterDelay, ease: 'expo.out', overwrite: 'auto', onUpdate: renderGlyphs }); }
      else if (o.reveal === 'blur') {
        const focus = { blur: size * 0.3, opacity: 0 };
        const tl = gsap.timeline({ onUpdate: renderGlyphs });
        tl.fromTo(states, { x: 0.22, y: 0, s: 1 }, { x: 0, duration: o.duration * 1.2, ease: 'expo.out' }, 0);
        tl.to(focus, { blur: 0, opacity: 1, duration: o.duration * 1.2, ease: 'power2.out', onUpdate: () => { layer.style.filter = focus.blur > 0.05 ? `blur(${focus.blur.toFixed(2)}px)` : ''; layer.style.opacity = focus.opacity.toFixed(3); } }, 0);
        tween = tl;
      } else if (o.reveal === 'wipe') {
        settle(); const st = { p: 100 }; layer.style.clipPath = 'inset(0% 100% 0% 0%)';
        tween = gsap.to(st, { p: 0, duration: o.duration, ease: 'power3.inOut', onUpdate: () => { layer.style.clipPath = `inset(0% ${st.p}% 0% 0%)`; } });
      } else { settle(); tween = gsap.fromTo(layer, { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: o.duration, ease: 'power3.out' }); }
      renderGlyphs();
    };

    if (o.reveal === 'none' || reduce || !gsap) settle();
    else if (o.trigger === 'hover') { settle(); root.addEventListener('pointerenter', play); }
    else if (o.trigger === 'view') {
      settle(); rest();
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { play(); io.disconnect(); } }, { threshold: 0.25 });
      io.observe(root);
    } else play();
    wake();
    return { sync, play };
  }

  global.MaskedHeading = MaskedHeading;
})(window);
