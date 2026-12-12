function enableHeroTrail(hero             , reduced                ) {
  const gallery = hero.querySelector                     ('#hero-slide-sources');
  const layer = hero.querySelector             ('.hero-trail');
  const sources = [...(gallery?.content.querySelectorAll('img') ?? [])];
  if (!layer || !sources.length) return;

  const desktop = matchMedia('(hover: hover) and (pointer: fine)');
  const guardedButtons = [...hero.querySelectorAll             ('[data-trail-guard] > .button')];
  const guardDistance = 28;
  const active = new Map                             ();
  const loaded = new Map                          ();
  let next = 0;
  let previous                                                    ;

  function prepare(index        ) {
    if (loaded.has(index)) return;
    const image = new Image();
    image.decoding = 'async';
    image.src = sources[index].src;
    loaded.set(index, image);
  }

  function remove(image                  ) {
    active.get(image)?.cancel();
    active.delete(image);
    image.remove();
  }

  function clearTrail() {
    for (const image of active.keys()) remove(image);
    previous = undefined;
  }

  function updatePreference() {
    if (desktop.matches && !reduced.matches) {
      prepare(next);
      prepare((next + 1) % sources.length);
    } else {
      clearTrail();
    }
  }

  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !desktop.matches || reduced.matches) return;
    if (event.target instanceof Element && event.target.closest('.hero-heading-line, .hero-word, .hero-summary, .hero-actions')) {
      previous = undefined;
      return;
    }
    const nearButton = guardedButtons.some(button => {
      const { left, right, top, bottom } = button.getBoundingClientRect();
      return event.clientX >= left - guardDistance && event.clientX <= right + guardDistance
        && event.clientY >= top - guardDistance && event.clientY <= bottom + guardDistance;
    });
    if (nearButton) {
      previous = undefined;
      return;
    }
    const { left, top } = layer.getBoundingClientRect();
    const point = { x: event.clientX - left, y: event.clientY - top, time: event.timeStamp };
    if (previous && (Math.hypot(point.x - previous.x, point.y - previous.y) < 100 || point.time - previous.time < 70)) return;

    const source = loaded.get(next);
    if (!source?.complete) return;
    next = (next + 1) % sources.length;
    prepare(next);
    prepare((next + 1) % sources.length);
    if (!source.naturalWidth) return;

    const image = source.cloneNode()                    ;
    image.className = 'hero-trail-image';
    image.alt = '';
    image.style.left = `${point.x}px`;
    image.style.top = `${point.y}px`;
    layer.append(image);

    const angle = Math.random() * 40 - 20;
    const transform = (scale        ) => `rotate(${angle}deg) scale(${scale})`;
    const motion = image.animate([
      { transform: transform(0), easing: 'cubic-bezier(.333333, 1.666667, .666667, 1)' },
      { transform: transform(1), offset: .5, easing: 'cubic-bezier(.333333, 0, .666667, 0)' },
      { transform: transform(0) },
    ], { duration: 1200, fill: 'both' });
    active.set(image, motion);
    motion.onfinish = () => remove(image);
    previous = point;
  }, { passive: true });

  hero.addEventListener('pointerleave', () => { previous = undefined; });
  desktop.addEventListener('change', updatePreference);
  reduced.addEventListener('change', updatePreference);
  updatePreference();
}

function enableHeroHeadline(hero             , reduced                ) {
  const mask = hero.querySelector             ('[data-hero-words]') ;
  const firstWord = mask.querySelector             ('.hero-word') ;
  const words = mask.dataset.heroWords .split('|');
  const duration = 690;
  const rise = 'cubic-bezier(.25,.68,.26,1)';
  let current = firstWord;
  let index = 0;
  let inView = false;
  let timer                    ;
  let motions              = [];

  function advance() {
    if (motions.length) return;
    index = (index + 1) % words.length;
    const outgoing = current;
    const incoming = firstWord.cloneNode(false)               ;
    incoming.textContent = words[index];
    mask.append(incoming);

    const exit = outgoing.animate([
      { transform: 'translateY(0) scaleY(1)', opacity: 1, easing: rise },
      { transform: 'translateY(-108%) scaleY(.88)', opacity: 0, offset: .68 },
      { transform: 'translateY(-108%) scaleY(.88)', opacity: 0 },
    ], { duration, fill: 'both' });
    const enter = incoming.animate([
      { transform: 'translateY(106%) scaleY(.9)', opacity: .35, easing: rise },
      { transform: 'translateY(-5%) scaleY(1.055)', opacity: 1, offset: .78, easing: 'cubic-bezier(.23,.75,.32,1)' },
      { transform: 'translateY(0) scaleY(1)', opacity: 1 },
    ], { duration, fill: 'both' });
    motions = [exit, enter];
    enter.onfinish = () => {
      outgoing.remove();
      exit.cancel();
      enter.cancel();
      current = incoming;
      motions = [];
    };
  }

  function scheduleHeadline() {
    window.clearInterval(timer);
    if (inView && !document.hidden && !reduced.matches) timer = window.setInterval(advance, 2000);
  }

  function updateMotion() {
    window.clearInterval(timer);
    motions.forEach(motion => {
      motion.onfinish = null;
      motion.cancel();
    });
    motions = [];
    mask.replaceChildren(firstWord);
    current = firstWord;
    index = 0;
    scheduleHeadline();
  }

  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; scheduleHeadline(); }).observe(mask);
  document.addEventListener('visibilitychange', scheduleHeadline);
  reduced.addEventListener('change', updateMotion);
  updateMotion();
}

function enableTiltedSlides(hero             , reduced                ) {
  const stage = hero.querySelector             ('.tilted-stage');
  if (!stage) return;
  const slides = [...stage.querySelectorAll('img')];
  const canvas = stage.querySelector('canvas') ;
  const pause = hero.querySelector                  ('.tilted-toggle') ;
  const context = canvas.getContext('2d');
  if (!context) return;

  const stripCount = 32;
  const secondsPerSlide = 4;
  let phase = 0;
  let previousTime                    ;
  let request = 0;
  let width = 0;
  let height = 0;
  let tileWidth = 0;
  let onScreen = true;

  function draw() {
    if (!width || !height || !tileWidth) return;
    const tileHeight = tileWidth * 9 / 16;
    const pitch = tileWidth * 1.055;
    // Map each vertical slice onto the inside of a cylinder before projecting it.
    const radius = Math.max(width * .55, tileWidth * 1.1);
    const perspective = radius * 2.45;
    const arcLimit = radius * 1.47;
    const project = (arc        ) => {
      const angle = arc / radius;
      const depth = radius * (1 - Math.cos(angle));
      const scale = perspective / (perspective - depth);
      return { x: width / 2 + radius * Math.sin(angle) * scale, h: tileHeight * scale };
    };

    context .clearRect(0, 0, width, height);
    const frame = Math.floor(phase);
    const offset = (phase - frame) * pitch;
    const slots = Math.ceil(arcLimit / pitch) + 1;
    for (let slot = -slots; slot <= slots; slot++) {
      const image = slides[((frame + slot) % slides.length + slides.length) % slides.length];
      if (!image.complete || !image.naturalWidth) continue;
      const firstArc = slot * pitch - offset - tileWidth / 2;
      const sourceSlice = image.naturalWidth / stripCount;
      for (let strip = 0; strip < stripCount; strip++) {
        const from = firstArc + strip * tileWidth / stripCount;
        const to = from + tileWidth / stripCount;
        if (from < -arcLimit || to > arcLimit) continue;
        const left = project(from);
        const right = project(to);
        const sliceHeight = (left.h + right.h) / 2;
        context .drawImage(image, strip * sourceSlice, 0, sourceSlice, image.naturalHeight,
          left.x, (height - sliceHeight) / 2, right.x - left.x + .55, sliceHeight);
      }
    }
  }

  function tick(time        ) {
    if (previousTime !== undefined) phase = (phase + Math.min(time - previousTime, 50) / (secondsPerSlide * 1000)) % slides.length;
    previousTime = time;
    draw();
    request = requestAnimationFrame(tick);
  }

  function updateMotion() {
    cancelAnimationFrame(request);
    previousTime = undefined;
    if (reduced.matches) phase = 0;
    if (!reduced.matches && !pause.checked && onScreen && slides.length > 1) {
      request = requestAnimationFrame(tick);
    } else {
      draw();
    }
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    tileWidth = slides[0].getBoundingClientRect().width;
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context .setTransform(density, 0, 0, density, 0, 0);
    draw();
  }

  const track = stage.querySelector             ('.tilted-track') ;
  slides.forEach(slide => slide.addEventListener('load', draw));
  if (slides[0].complete && slides[0].naturalWidth) showCanvas();
  else slides[0].addEventListener('load', showCanvas, { once: true });

  function showCanvas() {
    canvas.hidden = false;
    track.classList.add('is-canvas-source');
    resize();
  }

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    updateMotion();
  }).observe(stage);
  pause.addEventListener('change', updateMotion);
  reduced.addEventListener('change', updateMotion);
  updateMotion();
}
