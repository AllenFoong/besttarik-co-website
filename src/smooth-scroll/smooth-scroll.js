/* Smooth scrolling (Lenis) on desktop / mouse + trackpad only.
   Phones keep native touch scrolling; off when the visitor prefers reduced motion.
   Hooks into GSAP ScrollTrigger when the page has it, so scroll animations follow the eased scroll. */
(function () {
  'use strict';
  if (!window.Lenis) return;
  if (!matchMedia('(pointer:fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const header = document.getElementById('header');
  const lenis = new Lenis({
    lerp: 0.09,            // lower = floatier
    wheelMultiplier: 1,
    smoothWheel: true,
    anchors: { offset: -((header && header.offsetHeight) || 72) }
  });
  window.__lenis = lenis;
  if (window.gsap && window.ScrollTrigger) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  /* pause while the full-screen menu is open (the menu sets overflow:hidden on <html>) */
  new MutationObserver(() => {
    if (document.documentElement.style.overflow === 'hidden') lenis.stop(); else lenis.start();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
})();
