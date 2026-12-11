(() => {
  const section = document.querySelector('.pp-layout');
  const grid = section?.querySelector('.pp-layout-grid');
  if (!grid) return;
  if (!('IntersectionObserver' in window)) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 740px)');
  const offsets = [[-.54,.72,.01],[-.18,.54,-.02],[.48,.57,.02],[1,.86,.025],[-1,.92,.03],[1.16,1,.045],[-1.12,.93,.015],[-.18,.7,.035]];
  const slots = [...section.querySelectorAll('.pp-layout-tile')].map((slot,index) => ({
    slot, card: slot.firstElementChild, offsets: offsets[index], last: '', origin: '',
  }));
  let frame = 0;
  let nearby = false;
  let geometry;
  const clamp = n => Math.min(1, Math.max(0, n));

  function measure(top) {
    const height = Math.max(1, innerHeight);
    const small = narrow.matches;
    const bounds = grid.getBoundingClientRect();
    const style = getComputedStyle(grid);
    const center = bounds.left + bounds.width / 2;
    const tiles = slots.map(item => {
      const box = item.slot.getBoundingClientRect();
      const left = box.left + box.width / 2 < center;
      const [x,y,phase] = item.offsets;
      return {
        item, top: box.top - top, left: box.left, width: box.width, height: box.height,
        origin: left ? 1 : 0, side: left ? -1 : 1,
        start: height * (1.36 + phase), end: height * (.20 - phase),
        x, y, strength: small ? .14 : (box.width > bounds.width * .4 && box.height < box.width * .65 ? .50 : .86),
      };
    }).sort((a,b) => Math.abs(a.top-b.top) < 2 ? a.left-b.left : a.top-b.top);
    return {
      tiles, height, gapX: (parseFloat(style.columnGap) || 0) * .85, gapY: (parseFloat(style.rowGap) || 0) * .85,
      spread: Math.min(bounds.width * .24, 340) * (small ? .27 : 1),
      rise: Math.min(height * .28, 224) * (small ? .46 : 1),
    };
  }

  function draw() {
    frame = 0;
    if (!nearby || motion.matches || document.hidden) return;
    // Geometry is constant during scroll; only the outer section's vertical offset changes.
    const box = section.getBoundingClientRect();
    if (box.top > innerHeight * 1.35 || box.bottom < -innerHeight * .35) return;
    geometry ??= measure(box.top);
    const { tiles, gapX, gapY, spread, rise } = geometry;
    const placed = [];
    for (const tile of tiles) {
      const top = box.top + tile.top;
      const away = (1 - clamp((tile.start - top) / Math.max(1, tile.start - tile.end))) ** 1.52;
      const scale = 1 + tile.strength * away;
      const base = tile.left + tile.width * tile.origin * (1 - scale);
      const plan = {
        row: tile.top, x: base + tile.side * (.29 + Math.abs(tile.x) * .71) * spread * away,
        y: top + (.67 + tile.y * .37) * rise * away, w: tile.width * scale, h: tile.height * scale,
      };
      // Keep same-row cards separated, then stack around earlier rows as before.
      for (const earlier of placed) {
        if (Math.abs(earlier.row - plan.row) < 2) plan.x = Math.max(plan.x, earlier.x + earlier.w + gapX);
      }
      for (const earlier of placed) {
        if (Math.abs(earlier.row - plan.row) >= 2 && earlier.x < plan.x + plan.w && plan.x < earlier.x + earlier.w) {
          plan.y = Math.max(plan.y, earlier.y + earlier.h + gapY);
        }
      }
      placed.push(plan);
      const x = plan.x - base, y = plan.y - top;
      const transform = away < .00001 && Math.abs(x) + Math.abs(y) < .02 ? '' :
        `translate3d(${x.toFixed(3)}px,${y.toFixed(3)}px,0) scale(${scale.toFixed(5)})`;
      const origin = transform ? (tile.origin ? '100% 0' : '0 0') : '';
      if (transform !== tile.item.last) {
        tile.item.card.style.transform = transform;
        tile.item.last = transform;
      }
      if (origin !== tile.item.origin) {
        tile.item.card.style.transformOrigin = origin;
        tile.item.origin = origin;
      }
    }
  }

  function queue() {
    if (nearby && !motion.matches && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }
  function invalidate() { geometry = undefined; queue(); }
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  function syncMotion() {
    section.classList.toggle('pp-layout-is-near', nearby && !motion.matches);
    if (motion.matches) {
      stop();
      for (const item of slots) {
        item.card.style.removeProperty('transform');
        item.card.style.removeProperty('transform-origin');
        item.last = item.origin = '';
      }
    } else invalidate();
  }
  new IntersectionObserver(([entry]) => {
    nearby = entry.isIntersecting;
    section.classList.toggle('pp-layout-is-near', nearby && !motion.matches);
    if (nearby) invalidate(); else stop();
  }, { rootMargin: '35% 0px 35% 0px' }).observe(section);
  const resize = new ResizeObserver(invalidate);
  resize.observe(section);
  resize.observe(grid);
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', invalidate, { passive: true });
  window.addEventListener('pageshow', invalidate);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else invalidate(); });
  motion.addEventListener('change', syncMotion);
  narrow.addEventListener('change', invalidate);
})();

(() => {
  const section = document.getElementById('pitch-approach');
  if (!section || !('IntersectionObserver' in window)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;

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
