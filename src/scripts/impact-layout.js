(() => {
  const section = document.getElementById('pitch-approach');
  if (!section || !('IntersectionObserver' in window)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;

  // Animate once on entry, never recompute card positions while scrolling.
  const cards = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      cards.unobserve(target);
      if (!reduced.matches) target.firstElementChild.animate(
        [{ opacity: .68, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { duration: 360, easing: 'cubic-bezier(.2,.72,.24,1)' },
      );
    }
  }, { threshold: .12 });
  section.querySelectorAll('.pp-layout-tile').forEach(tile => cards.observe(tile));

  // The detailed vector morph repaints on every frame. Run it at most once,
  // while the illustration is in view and the page has stopped scrolling.
  const poster = section.querySelector('.pp-layout-knot img');
  if (!poster?.dataset.motionSrc) return;
  let visible = false, started = false, timer;
  const player = new Image();
  player.alt = '';
  player.className = 'pp-layout-knot-motion';
  const reset = () => {
    clearTimeout(timer);
    player.remove();
    player.removeAttribute('src');
  };
  const maybePlay = () => {
    reset();
    if (!visible || started || reduced.matches || document.hidden) return;
    timer = setTimeout(() => {
      if (!visible || started || reduced.matches || document.hidden) return;
      started = true;
      player.src = poster.dataset.motionSrc;
      poster.after(player);
      timer = setTimeout(reset, 8000);
    }, 350);
  };
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    maybePlay();
  }, { threshold: .65 });
  visibility.observe(poster.parentElement);
  window.addEventListener('scroll', maybePlay, { passive: true });
  document.addEventListener('visibilitychange', maybePlay);
  reduced.addEventListener('change', maybePlay);
})();
