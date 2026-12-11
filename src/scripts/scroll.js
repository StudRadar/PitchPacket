function enableWheelSmoothing(softenPixelBursts = false) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.scrollingElement;
  if (!root) return;

  // Let the browser scroll this section directly instead of intercepting the wheel.
  let approachActive = false;
  const approach = document.getElementById('pitch-approach');
  if (approach && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      approachActive = entry.isIntersecting;
      if (approachActive) stop();
    }, { rootMargin: '-40% 0px -40% 0px' }).observe(approach);
  }

  const smoothingTime = 68;
  let frame = 0;
  let position = 0;
  let target = 0;
  let previousTime = 0;
  let lastScroll = 0;
  let pixelBurst = false;

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function step(now        ) {
    frame = 0;
    if (Math.abs(window.scrollY - lastScroll) > 2) return;
    const elapsed = Math.max(0, Math.min(50, now - previousTime));
    previousTime = now;
    const movement = (target - position) * (1 - Math.exp(-elapsed / smoothingTime));
    const limit = pixelBurst ? Math.min(42, elapsed * 2.4) : Infinity;
    position += Math.max(-limit, Math.min(limit, movement));
    if (Math.abs(target - position) < .75) position = target;
    window.scrollTo(window.scrollX, position);
    lastScroll = window.scrollY;
    if (position !== target) frame = requestAnimationFrame(step);
  }

  window.addEventListener('wheel', event => {
    const mode = event.deltaMode;
    const delta = event.deltaY;
    if (approachActive || reduced.matches || event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey ||
      event.shiftKey || !delta || Math.abs(event.deltaX) >= Math.abs(delta)) {
      stop();
      return;
    }

    // Let panels and other nested scroll areas handle their own input.
    const nestedScroll = event.composedPath().some(node =>
      node instanceof HTMLElement && node !== root &&
      (node.matches('dialog[open]') ||
        (node.scrollHeight > node.clientHeight && /^(auto|scroll)$/.test(getComputedStyle(node).overflowY))));
    if (nestedScroll) {
      stop();
      return;
    }

    const unit = mode === 1 ? parseFloat(getComputedStyle(root).lineHeight) || 16 : mode === 2 ? root.clientHeight : 1;
    pixelBurst = softenPixelBursts && mode === WheelEvent.DOM_DELTA_PIXEL;
    const magnitude = Math.abs(delta * unit);
    // Keep fine gestures and ordinary wheel notches intact; compress large pixel impulses.
    const excess = Math.max(0, magnitude - 120);
    const amount = Math.sign(delta) * (pixelBurst && excess ? 120 + 100 * excess / (100 + excess) : magnitude);
    const currentScroll = window.scrollY;
    if (!frame || Math.abs(currentScroll - lastScroll) > 2) {
      position = target = lastScroll = currentScroll;
      previousTime = performance.now();
    } else if (Math.sign(target - position) !== Math.sign(amount)) {
      target = position;
    }

    event.preventDefault();
    // Do not bank several screens of inertial input while the gesture is still active.
    const backlog = pixelBurst ? Math.max(240, root.clientHeight * .42) : Infinity;
    const next = Math.max(position - backlog, Math.min(position + backlog, target + amount));
    target = Math.max(0, Math.min(root.scrollHeight - root.clientHeight, next));
    if (!frame) frame = requestAnimationFrame(step);
  }, { passive: false });

  window.addEventListener('pointerdown', stop, { passive: true });
  window.addEventListener('keydown', stop);
  reduced.addEventListener('change', stop);
}
