function enablePortfolio(reduced                ) {
  const carousel = document.querySelector             ('[data-portfolio]');
  if (!carousel) return;

  const stage = carousel.querySelector             ('[data-portfolio-stage]') ;
  const slides = [...stage.querySelectorAll('img')];
  if (slides.length < 2) return;

  const controls = carousel.querySelector             ('.portfolio-controls') ;
  const count = controls.querySelector('output') ;
  const canvas = stage.querySelector('canvas') ;
  const context = canvas.getContext('2d');
  const wrap = (index        ) => (index % slides.length + slides.length) % slides.length;
  const bound = (value        , limit        ) => Math.min(limit, Math.max(-limit, value));
  const nearest = (index        , position        ) => wrap(index - position + slides.length / 2) - slides.length / 2;
  const number = (index        ) => String(index).padStart(2, '0');
  const strips = 40;
  let width = 0;
  let height = 0;
  let position = 0;
  let target = 0;
  let velocity = 0;
  let active = 0;
  let request = 0;
  let lastTime = 0;
  let drag                                                                                                        ;

  const cardWidth = () => Math.min(width * (width <= 680 ? .76 : .43), height * 1.24);
  const step = () => cardWidth() * 1.065;

  function draw() {
    const index = wrap(Math.round(position));
    if (index !== active) {
      slides[active].hidden = true;
      slides[index].hidden = false;
      active = index;
      count.value = `${number(index + 1)} / ${number(slides.length)}`;
    }

    if (!context || !width || !height) return;
    const activeSlide = slides[active];
    canvas.hidden = !activeSlide.naturalWidth;
    if (canvas.hidden) return;

    const tileWidth = cardWidth();
    const tileHeight = tileWidth * 9 / 16;
    const halfWidth = tileWidth / 2;
    const halfHeight = tileHeight / 2;
    const radius = Math.min(20, tileWidth * .06);
    const project = (x        ) => {
      const lens = Math.max(0, Math.min(Math.abs(x / (width / 2)), 1.45) - .22) ** 2;
      return { x: width / 2 + x * (1 - .035 * lens), stretch: 1 + .45 * lens };
    };

    context.clearRect(0, 0, width, height);
    const visible = slides.map((slide, i) => ({ slide, offset: nearest(i, position) * step() }))
      .filter(({ slide, offset }) => slide.naturalWidth && Math.abs(offset) < width / 2 + tileWidth)
      .sort((a, b) => Math.abs(b.offset) - Math.abs(a.offset));

    for (const { slide, offset } of visible) {
      const points = Array.from({ length: strips + 1 }, (_, strip) => {
        const x = strip / strips * tileWidth;
        const edge = Math.max(0, radius - Math.min(x, tileWidth - x));
        const corner = radius - Math.sqrt(radius * radius - edge * edge);
        const projected = project(offset - halfWidth + x);
        return { ...projected, edgeHeight: (halfHeight - corner) * projected.stretch };
      });

      context.save();
      context.beginPath();
      context.moveTo(points[0].x, height / 2 - points[0].edgeHeight);
      points.slice(1).forEach(point => context.lineTo(point.x, height / 2 - point.edgeHeight));
      for (let i = strips; i >= 0; i--) {
        const point = points[i];
        context.lineTo(point.x, height / 2 + point.edgeHeight);
      }
      context.closePath();
      context.clip();
      const fit = Math.min(tileWidth / slide.naturalWidth, tileHeight / slide.naturalHeight);
      const imageWidth = slide.naturalWidth * fit;
      const imageHeight = slide.naturalHeight * fit;
      const imageLeft = (tileWidth - imageWidth) / 2;
      context.fillStyle = '#17191f';
      context.fillRect(points[0].x, 0, points[strips].x - points[0].x, height);
      for (let strip = 0; strip < strips; strip++) {
        const left = strip * tileWidth / strips;
        const right = (strip + 1) * tileWidth / strips;
        const from = Math.max(left, imageLeft);
        const to = Math.min(right, imageLeft + imageWidth);
        if (to <= from) continue;
        const start = project(offset - halfWidth + from).x;
        const end = project(offset - halfWidth + to).x;
        const sliceHeight = imageHeight * project(offset - halfWidth + (from + to) / 2).stretch;
        context.drawImage(slide, (from - imageLeft) / fit, 0, (to - from) / fit, slide.naturalHeight,
          start, (height - sliceHeight) / 2, end - start + .75, sliceHeight);
      }

      const edgeShade = Math.min(.25, (offset / (width / 2)) ** 2 * .21);
      context.fillStyle = `rgb(18 24 40 / ${edgeShade})`;
      context.fillRect(points[0].x, 0, points[strips].x - points[0].x, height);
      context.restore();
    }
  }

  function tick(time        ) {
    request = 0;
    const dt = lastTime ? Math.min((time - lastTime) / 1000, .05) : 1 / 60;
    lastTime = time;
    if (!drag) {
      const distance = position - target;
      const resistance = Math.exp(-13 * dt);
      const momentum = velocity + distance * 13;
      position = target + (distance + momentum * dt) * resistance;
      velocity = (velocity - momentum * 13 * dt) * resistance;
      if (reduced.matches || (Math.abs(position - target) < .001 && Math.abs(velocity) < .01)) {
        position = target = wrap(target);
        velocity = 0;
      }
    }
    draw();
    if (!drag && position !== target) redraw();
    else lastTime = 0;
  }

  function redraw() {
    if (!request) request = requestAnimationFrame(tick);
  }

  function go(direction        ) {
    target += direction;
    redraw();
  }

  function release(event              ) {
    if (!drag || drag.id !== event.pointerId) return;
    const flick = event.type === 'pointerup' && event.timeStamp - drag.time < 100;
    velocity = flick && !reduced.matches ? bound(drag.speed, 9) : 0;
    target = Math.round(position + bound(velocity * .15, 1.7));
    drag = undefined;
    redraw();
  }

  const resize = new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context?.setTransform(density, 0, 0, density, 0, 0);
    redraw();
  });
  resize.observe(stage);
  slides.forEach(slide => slide.addEventListener('load', redraw));
  reduced.addEventListener('change', redraw);

  controls.hidden = false;
  carousel.tabIndex = 0;
  controls.querySelectorAll                   ('[data-portfolio-step]').forEach(button => {
    button.addEventListener('click', () => go(Number(button.dataset.portfolioStep)));
  });
  carousel.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go(event.key === 'ArrowRight' ? 1 : -1);
  });
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag || !step()) return;
    drag = { id: event.pointerId, x: event.clientX, position, previous: position, time: event.timeStamp, speed: 0 };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    position = drag.position + (drag.x - event.clientX) / step();
    const speed = (position - drag.previous) / Math.max(.008, (event.timeStamp - drag.time) / 1000);
    drag.speed = drag.speed * .6 + speed * .4;
    drag.previous = position;
    drag.time = event.timeStamp;
    redraw();
  });
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);
}
