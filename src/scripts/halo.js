const haloStage = document.querySelector             ('[data-halo-stage]');
if (haloStage) startHaloRing(haloStage, matchMedia('(prefers-reduced-motion: reduce)'));

function haloCardCurve(width        , position        , lens        ) {
  const height = width * 9 / 16;
  const radius = Math.min(12, width * .035);
  const taper = position * height * .21 * lens;
  const left = Math.max(0, taper);
  const right = Math.max(0, -taper);
  const middle = (left + right) / 2 + height * (.035 + Math.abs(position) * .025) * lens;
  return { width, height, radius, left, right, controlLeft: (left + 2 * middle) / 3, controlRight: (right + 2 * middle) / 3 };
}

function haloCardOutline(curve                                  ) {
  const { width, height, radius, left, right, controlLeft, controlRight } = curve;
  const rightCorner = width - radius;
  const firstControl = radius + (width - 2 * radius) / 3;
  const secondControl = width - firstControl;
  const leftEdge = haloCardInset(curve, 0);
  const rightEdge = haloCardInset(curve, width);
  return `path("M ${radius} ${left} Q 0 ${leftEdge} 0 ${leftEdge + radius}
    L 0 ${height - leftEdge - radius} Q 0 ${height - leftEdge} ${radius} ${height - left}
    C ${firstControl} ${height - controlLeft} ${secondControl} ${height - controlRight} ${rightCorner} ${height - right}
    Q ${width} ${height - rightEdge} ${width} ${height - rightEdge - radius}
    L ${width} ${rightEdge + radius} Q ${width} ${rightEdge} ${rightCorner} ${right}
    C ${secondControl} ${controlRight} ${firstControl} ${controlLeft} ${radius} ${left} Z")`.replace(/\s+/g, ' ');
}

function haloCardInset({ width, radius, left, right, controlLeft, controlRight }                                  , x        ) {
  const t = (x - radius) / (width - 2 * radius);
  if (t < 0) return left + 3 * (controlLeft - left) * t;
  if (t > 1) return right + 3 * (right - controlRight) * (t - 1);
  const reverse = 1 - t;
  return left * reverse ** 3 + 3 * controlLeft * reverse ** 2 * t
    + 3 * controlRight * reverse * t ** 2 + right * t ** 3;
}

function haloArcAt(x        ) {
  const easing = 1 + .28 * x * x;
  return { height: 1.02 + .9984 * x * x / easing, slope: 1.9968 * x / (easing * easing) };
}

function haloLocalArc(leftX        , rightX        , leftDepth        , rightDepth        , referenceDepth        ) {
  const leftArc = haloArcAt(leftX);
  const rightArc = haloArcAt(rightX);
  const left = leftArc.height * leftDepth / referenceDepth;
  const right = rightArc.height * rightDepth / referenceDepth;
  // Match the projected slope at both ends, including the change in depth along the card.
  const depthChange = rightDepth - leftDepth;
  const span = rightX - leftX;
  const leftTangent = (leftArc.height * depthChange + leftArc.slope * span * rightDepth) / referenceDepth;
  const rightTangent = (rightArc.height * depthChange + rightArc.slope * span * leftDepth) / referenceDepth;
  return { left, right, controlLeft: left + leftTangent / 3, controlRight: right - rightTangent / 3 };
}

function paintHaloCard(
  context                          ,
  image                  ,
  curve                                  ,
  resolution,
  stripBudget,
) {
  const { width, height } = curve;
  const canvas = context.canvas;
  const pixelsWide = Math.round(width * resolution);
  const pixelsHigh = Math.round(height * resolution);
  if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
  if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
  context.clearRect(0, 0, pixelsWide, pixelsHigh);

  const fit = Math.min(pixelsWide / image.naturalWidth, pixelsHigh / image.naturalHeight);
  const imageWidth = Math.max(1, Math.round(image.naturalWidth * fit));
  const imageHeight = image.naturalHeight * fit;
  const startX = Math.floor((pixelsWide - imageWidth) / 2);
  const startY = (pixelsHigh - imageHeight) / 2;
  const strips = Math.min(stripBudget, imageWidth);
  const touchesOutline = startY < 1;
  for (let index = 0; index < strips; index++) {
    const from = Math.round(index / strips * imageWidth);
    const to = Math.round((index + 1) / strips * imageWidth);
    const leftX = (startX + from) / pixelsWide * width;
    const rightX = (startX + to) / pixelsWide * width;
    const x = (leftX + rightX) / 2;
    const inset = haloCardInset(curve, x) / height;
    const compression = 1 - inset * 2;
    const top = inset * pixelsHigh + startY * compression;
    // Cover subpixel seams at the bitmap edge so the vector path sets the visible contour.
    const edgePadding = touchesOutline
      ? Math.abs(haloCardInset(curve, rightX) - haloCardInset(curve, leftX)) * resolution / 2 + .75 : 0;
    context.drawImage(image, from / imageWidth * image.naturalWidth, 0,
      (to - from) / imageWidth * image.naturalWidth, image.naturalHeight,
      startX + from, top - edgePadding, to - from, imageHeight * compression + 2 * edgePadding);
  }
}

function startHaloRing(stage             , motion                ) {
  const hero = stage.closest             ('.hero') ;
  const header = document.querySelector             ('[data-header]');
  const copyBlock = hero.querySelector             ('.hero-copy') ;
  const ring = stage.querySelector             ('.halo-ring') ;
  const cards = [...ring.querySelectorAll             ('.halo-card')].map((element, sourceIndex) => ({
    element, image: element.querySelector('img') , texture: undefined                                        ,
    lastWarp: '', sourceIndex,
  }));
  if (cards.length < 3 || !CSS.supports('transform-style', 'preserve-3d')) return;

  const radius = 1000;
  const turn = Math.PI * 2;
  const slot = turn / cards.length;
  const sourceTemplate = stage.querySelector                     ('[data-halo-slides]');
  const sources = [...cards.map(({ image }) => image), ...Array.from(sourceTemplate?.content.querySelectorAll('img') ?? [])]
    .map(image => image.getAttribute('src') );
  const insideCardLimit = radius * Math.tan(slot / 2) * 2 * .98;
  const diveStart = 2.25;
  const diveEnd = 3.35;
  const lastIntroFrame = 4.12;
  const introSpeed = 1.62;
  const outsideElevation = .7;
  let width = 0;
  let height = 0;
  let outsideDistance = 0;
  let outsideFocal = 0;
  let cardWidth = 0;
  let elapsed = 0;
  let yaw = -.08;
  let velocity = 0;
  let frame = 0;
  let previousTime = 0;
  let visible = false;
  let started = false;
  let introSettling = false;
  let paused = false;
  let skyOpacity = -1;
  let drag;
  const styleCache = new WeakMap();
  function write(element, property, value) {
    let cache = styleCache.get(element);
    if (!cache) { cache = new Map(); styleCache.set(element, cache); }
    if (cache.get(property) === value) return;
    cache.set(property, value);
    element.style.setProperty(property, value);
  }

  const clamp = (value        ) => Math.max(0, Math.min(1, value));
  const mix = (from        , to        , progress        ) => from + (to - from) * progress;
  const ease = (start        , end        , time = elapsed) => {
    const t = clamp((time - start) / (end - start));
    return t * t * (3 - 2 * t);
  };

  function setSkyOpacity(opacity        ) {
    if (opacity === skyOpacity) return;
    skyOpacity = opacity;
    stage.style.setProperty('--halo-sky-opacity', String(opacity));
  }

  function fitOutsideView() {
    cardWidth = radius * slot * .91 * (width <= 680 ? 1.05 : 1);
    outsideFocal = Math.min(width * .86, height * 2.35);
    const ringEdge = Math.hypot(radius, cardWidth / 2);
    const halfCardHeight = cardWidth * 9 / 32;
    const sin = Math.sin(outsideElevation);
    const cos = Math.cos(outsideElevation);
    const horizontalFit = outsideFocal / Math.max(1, width * .36);
    const verticalFit = outsideFocal / Math.max(1, height * .38);
    // Fit the projected ring and card corners at every rotation, including the drop during assembly.
    const horizontal = ringEdge * Math.hypot(cos, horizontalFit) + halfCardHeight * sin;
    const vertical = Math.max(...[-1, 1].map(side => {
      const depth = side * verticalFit;
      const verticalSlope = depth * cos - sin;
      return ringEdge * Math.abs(cos + depth * sin)
        + Math.max(-halfCardHeight * verticalSlope, (halfCardHeight + 72) * verticalSlope);
    }));
    outsideDistance = Math.max(horizontal, vertical);
  }

  function draw() {
    if (!started || !width || !height) return;
    const dive = ease(diveStart, diveEnd);
    const lens = ease(2.75, 3.4);
    const alignEdges = ease(3.21, 3.57);
    const insideFocal = Math.min(width * (width <= 680 ? .89 : .68), height * 2.25);
    const focal = mix(outsideFocal, insideFocal, lens);
    const outsidePull = outsideDistance * mix(1.12, 1, ease(0, 1.88));
    // Keep the camera above the near wall until it has cleared the rim.
    const cameraZ = mix(outsidePull * Math.cos(outsideElevation), radius * .12, dive);
    const cameraY = mix(-outsidePull * Math.sin(outsideElevation), 0, Math.pow(dive, 1.65));
    const look = Math.atan2(-cameraY, cameraZ + radius * dive);
    write(stage, '--halo-perspective', `${focal}px`);
    write(stage, '--halo-card-width', `${cardWidth}px`);
    setSkyOpacity(ease(2.12, 3.08));
    if (elapsed === lastIntroFrame && !introSettling) {
      introSettling = true;
      header?.removeAttribute('data-halo-intro');
      if (header) void getComputedStyle(header).opacity;
      const fading = header?.getAnimations().filter(animation =>
        'transitionProperty' in animation && animation.transitionProperty === 'opacity') ?? [];
      void Promise.allSettled(fading.map(animation => animation.finished)).then(() => {
        stage.dataset.haloIntroComplete = '';
      });
    }
    write(stage, '--halo-frame', String(ease(2.95, 3.64)));
    write(stage, '--halo-edge-glow', String(lens));
    const copy = ease(3.03, 3.68);
    write(hero, '--halo-copy-opacity', String(copy));
    write(hero, '--halo-copy-y', `${(1 - copy) * 20}px`);
    ring.style.transform = `translateZ(${focal}px) rotateX(${-look}rad) translate3d(0, ${-cameraY}px, ${-cameraZ}px)`;

    const cosLook = Math.cos(look), sinLook = Math.sin(look);
    const projection = focal / (width / 2);
    const resolution = Math.max(1.5, Math.min(devicePixelRatio || 1, 2));
    // Match mesh detail to viewport size; preserve the exact vector silhouette.
    const stripBudget = width <= 680 ? 52 : 80;
    cards.forEach((slide, index) => {
      const { element: card, image } = slide;
      const angle = yaw + index * slot;
      const sin = Math.sin(angle), cos = Math.cos(angle);
      const x = sin * radius;
      const z = cos * radius;
      const depth = (cameraZ - z) * cosLook - cameraY * sinLook;
      if (alignEdges === 1 && depth < 0 && sources.length > cards.length) {
        const lap = Math.floor(angle / turn + .10);
        const source = ((index + lap * cards.length) % sources.length + sources.length) % sources.length;
        if (source !== slide.sourceIndex) {
          slide.sourceIndex = source;
          image.src = sources[source];
          slide.lastWarp = '';
        }
      }
      const facing = (cameraZ * cos - radius) / radius;
      const direction = Math.sign(facing || 1);
      const revealStart = .08 + 1.48 * index / (cards.length - 1);
      const shown = ease(revealStart, revealStart + .31);
      const outerEdge = width <= 680 ? .1 : .15;
      const visibility = ease(outerEdge, .55, depth / radius) * ease(.012, .19, Math.abs(facing));
      const opacity = shown * visibility;
      write(card, 'opacity', String(opacity));
      // Fully transparent cards do not need new projection, clipping, or canvas work.
      // Keep their source rotation above this guard so a returning card has the right image.
      if (opacity === 0) return;
      const size = mix(.66, 1, shown);
      const projectedX = focal * x / (Math.max(1, depth) * width / 2);
      const screenPosition = Math.max(-1, Math.min(1, projectedX));
      const screenEdge = Math.abs(screenPosition);
      const edgeLens = lens * screenEdge ** 2;
      // Keep every card within its own tangent segment so adjacent images cannot overlap inside the ring.
      const insideScale = insideCardLimit / cardWidth * mix(.98, 1, screenEdge ** 2);
      const scaleX = size * mix(1, insideScale, lens);
      const originalScaleY = size * (1 + .02 * lens + .60 * edgeLens);
      // Sample the shared arc at the projected corners of this card.
      const corner = Math.min(12, cardWidth * .035);
      const localHalfWidth = direction * (cardWidth / 2 - corner) * scaleX;
      const depthShift = sin * localHalfWidth;
      const xShift = cos * localHalfWidth;
      const leftDepth = Math.max(1, depth - depthShift);
      const rightDepth = Math.max(1, depth + depthShift);
      const arc = haloLocalArc(
        (x - xShift) * projection / leftDepth, (x + xShift) * projection / rightDepth,
        leftDepth, rightDepth, radius + cameraZ,
      );
      const envelope = Math.max(arc.left, arc.right, arc.controlLeft, arc.controlRight) * 1.04;
      const scaleY = mix(originalScaleY, envelope, alignEdges);
      card.style.transform = `translate3d(${x}px, ${(1 - shown) * 72}px, ${z}px) rotateY(${angle}rad) scale(${scaleX * direction}, ${scaleY})`;
      if (lens <= 0 || visibility <= 0 || Math.abs(projectedX) > 1.8 || !image.complete || !image.naturalWidth) {
        if (card.style.clipPath) card.style.clipPath = '';
        delete card.dataset.warped;
        slide.lastWarp = '';
        return;
      }

      const bend = Math.round(screenPosition * 128) / 128;
      const curve = haloCardCurve(cardWidth, bend, lens);
      const inset = (localHeight        ) => curve.height / 2 * (1 - localHeight / envelope);
      const quantize = (value        ) => Math.round(value * 8) / 8;
      curve.left = quantize(mix(curve.left, inset(arc.left), alignEdges));
      curve.right = quantize(mix(curve.right, inset(arc.right), alignEdges));
      curve.controlLeft = quantize(mix(curve.controlLeft, inset(arc.controlLeft), alignEdges));
      curve.controlRight = quantize(mix(curve.controlRight, inset(arc.controlRight), alignEdges));
      const warp = `${cardWidth}:${curve.left}:${curve.right}:${curve.controlLeft}:${curve.controlRight}:${resolution}:${stripBudget}`;
      if (warp === slide.lastWarp) return;
      card.style.clipPath = haloCardOutline(curve);
      if (!slide.texture) {
        const canvas = document.createElement('canvas');
        slide.texture = canvas.getContext('2d') ?? undefined;
        if (slide.texture) card.append(canvas);
      }
      if (slide.texture) {
        paintHaloCard(slide.texture, image, curve, resolution, stripBudget);
        card.dataset.warped = '';
      }
      slide.lastWarp = warp;
    });
  }

  function animate(time        ) {
    frame = 0;
    const step = previousTime ? Math.min((time - previousTime) / 1000, .04) : 0;
    previousTime = time;
    if (motion.matches) elapsed = lastIntroFrame;
    else if (!paused && !drag) {
      const animationStep = elapsed < lastIntroFrame ? step * introSpeed : step;
      elapsed = Math.min(elapsed + animationStep, lastIntroFrame);
      const introRotation = mix(.16, .28, ease(diveStart, diveEnd));
      const rotationSpeed = mix(introRotation, .142, ease(diveEnd, lastIntroFrame));
      yaw += animationStep * rotationSpeed + step * velocity;
      velocity *= Math.exp(-4.1 * step);
    }
    draw();
    if (visible && !motion.matches && !paused && !drag) queue();
    else previousTime = 0;
  }

  function queue() {
    if (started && visible && !document.hidden && !frame) frame = requestAnimationFrame(animate);
  }

  motion.addEventListener('change', queue);
  document.addEventListener('visibilitychange', () => {
    previousTime = 0;
    if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; }
    else queue();
  });
  stage.addEventListener('keydown', event => {
    if (event.code === 'Space' && !motion.matches) {
      event.preventDefault();
      if (event.repeat) return;
      paused = !paused;
      if (paused) elapsed = lastIntroFrame;
      velocity = 0;
      queue();
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    elapsed = lastIntroFrame;
    yaw += event.key === 'ArrowRight' ? -slot : slot;
    velocity = 0;
    queue();
  });
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag || elapsed < diveEnd) return;
    drag = { id: event.pointerId, x: event.clientX, time: event.timeStamp };
    velocity = 0;
    stage.setPointerCapture(event.pointerId);
    stage.dataset.dragging = '';
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const change = (drag.x - event.clientX) * 3 / Math.max(320, width);
    yaw += change;
    velocity = Math.max(-2.2, Math.min(2.2, change * 1000 / Math.max(8, event.timeStamp - drag.time)));
    drag.x = event.clientX;
    drag.time = event.timeStamp;
    queue();
  });

  function release(event              ) {
    if (drag?.id !== event.pointerId) return;
    if (event.type !== 'pointerup' || event.timeStamp - drag.time > 90) velocity = 0;
    drag = undefined;
    delete stage.dataset.dragging;
    queue();
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);

  const updateCopyHeight = () => stage.style.setProperty('--halo-copy-height', `${copyBlock.offsetHeight}px`);
  updateCopyHeight();
  new ResizeObserver(updateCopyHeight).observe(copyBlock);
  new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    fitOutsideView();
    queue();
  }).observe(stage);
  cards.forEach(({ image }) => image.addEventListener('load', queue));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    stage.toggleAttribute('data-halo-visible', visible);
    previousTime = 0;
    if (visible) queue();
    else if (frame) { cancelAnimationFrame(frame); frame = 0; }
  }).observe(stage);
  if (!motion.matches) {
    stage.dataset.loading = '';
    header?.setAttribute('data-halo-intro', '');
    setSkyOpacity(0);
    stage.style.setProperty('--halo-frame', '0');
    hero.style.setProperty('--halo-copy-opacity', '0');
  }
  Promise.race([
    Promise.allSettled((motion.matches ? cards : cards.slice(0, 3)).map(({ image }) => image.decode())),
    new Promise(resolve => setTimeout(resolve, motion.matches ? 1250 : 650)),
  ]).then(() => {
    started = true;
    delete stage.dataset.loading;
    stage.dataset.ready = '';
    stage.tabIndex = 0;
    if (motion.matches) elapsed = lastIntroFrame;
    draw();
    queue();
  });
}
