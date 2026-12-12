// Warm the first portfolio covers during the heading transition, rather than
// waiting for the transformed cards themselves to enter the browser's lazy window.
const work = document.getElementById('work');
const workRunway = work?.querySelector('.mobius-heading-runway');
if (workRunway) {
  const covers = [...work.querySelectorAll('.mobius-cases .mobius-case-stack img')].slice(0, 3);
  const warmPortfolioCovers = () => {
    observer.disconnect();
    document.removeEventListener('click', onPortfolioLink, true);
    covers.forEach((image, index) => {
      if (index < 2) image.fetchPriority = 'high';
      image.loading = 'eager';
    });
  };
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) warmPortfolioCovers();
  }, { rootMargin: '900px 0px 900px 0px' });
  function onPortfolioLink(event) {
    if (event.target instanceof Element && event.target.closest('a[href="#work"]')) {
      warmPortfolioCovers();
    }
  }
  observer.observe(workRunway);
  document.addEventListener('click', onPortfolioLink, true);
}

document.querySelectorAll             ('.mobius-heading-runway').forEach(headingRunway => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = headingRunway.querySelector             ('.mobius-heading-stage') ;
  let frame = 0;
  let previous = -1;
  const updateHeading = () => {
    frame = 0;
    if (reducedMotion.matches) return;
    const runway = headingRunway.getBoundingClientRect();
    const travel = Math.max(1, runway.height - stage.offsetHeight);
    const t = Math.max(0, Math.min(1, (-runway.top / travel - .075) / .925));
    const morph = (1 - Math.cos(Math.PI * t)) / 2;
    if (morph !== previous) {
      headingRunway.style.setProperty('--heading-morph', String(morph));
      previous = morph;
    }
  };
  const queueHeading = () => { if (!frame) frame = requestAnimationFrame(updateHeading); };
  headingRunway.dataset.mobiusHeadingMotion = "";
  window.addEventListener('scroll', queueHeading, { passive: true });
  window.addEventListener('resize', queueHeading);
  reducedMotion.addEventListener('change', queueHeading);
  updateHeading();
});

                                                                    

// One image per page. Byte offsets must include the original JPEG bytes.
function buildMobiusSlidesPdf(slides                  ) {
  if (!slides.length) throw new Error('Empty presentation');
  const encoder = new TextEncoder();
  const parts             = [];
  const offsets = [0];
  let length = 0;
  const write = (value                                         ) => {
    const chunk = typeof value === 'string' ? encoder.encode(value) : value;
    parts.push(chunk);
    length += chunk instanceof Blob ? chunk.size : chunk.byteLength;
  };
  const object = (id        , header        , stream                                 ) => {
    offsets[id] = length;
    write(`${id} 0 obj\n${header}`);
    if (stream) {
      write('\nstream\n');
      write(stream);
      write('\nendstream');
    }
    write('\nendobj\n');
  };
  write('%PDF-1.4\n');
  write(new Uint8Array([37, 226, 227, 207, 211, 10]));
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const kids = slides.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  object(2, `<< /Type /Pages /Count ${slides.length} /Kids [${kids}] >>`);
  slides.forEach(({ width, height, jpeg }, i) => {
    const page = 3 + i * 3;
    const w = 960;
    const h = Math.round(w * height / width * 1000) / 1000;
    const commands = encoder.encode(`q\n${w} 0 0 ${h} 0 0 cm\n/Slide Do\nQ\n`);
    object(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Slide ${page + 2} 0 R >> >> /Contents ${page + 1} 0 R >>`);
    object(page + 1, `<< /Length ${commands.byteLength} >>`, commands);
    object(page + 2, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>`, jpeg);
  });
  const xref = length;
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) write(`${String(offset).padStart(10, '0')} 00000 n \n`);
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

async function saveMobiusPresentation(panel                   , button                   ) {
  const status = panel.querySelector             ('[data-mobius-download-status]') ;
  button.disabled = true;
  status.textContent = 'Готовим PDF…';
  try {
    const images = [...panel.querySelectorAll                  ('.mobius-card img:not(.case-motion-art)')];
    const slides                   = [];
    const canvas = document.createElement('canvas');
    for (const image of images) {
      // Use a fresh image: hidden cards can be outside the lazy-loading viewport.
      const source = new Image();
      source.src = image.dataset.poster || image.currentSrc || image.src;
      await source.decode();
      canvas.width = source.naturalWidth;
      canvas.height = source.naturalHeight;
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Canvas is unavailable');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source, 0, 0);
      const jpeg = await new Promise      ((resolve, reject) => canvas.toBlob(
        blob => blob?.type === 'image/jpeg' ? resolve(blob) : reject(new Error('JPEG encoding failed')), 'image/jpeg', .94,
      ));
      slides.push({ width: canvas.width, height: canvas.height, jpeg });
    }
    if (!panel.open) return;
    const url = URL.createObjectURL(buildMobiusSlidesPdf(slides));
    const link = document.createElement('a');
    const title = panel.querySelector('h2')?.textContent?.trim() || 'ПитчПакет';
    link.href = url;
    link.download = `${title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '–')}.pdf`;
    link.hidden = true;
    panel.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status.textContent = '';
  } catch (error) {
    status.textContent = 'Не удалось скачать PDF. Попробуй ещё раз.';
    console.error('Portfolio PDF:', error);
  } finally {
    button.disabled = false;
    if (!panel.open) status.textContent = '';
  }
}

const caseHover = matchMedia('(any-hover: hover) and (any-pointer: fine)');
const caseMotion = matchMedia('(prefers-reduced-motion: reduce)');
let updateCaseHover                          ;
window.addEventListener('scroll', () => updateCaseHover?.(), { passive: true });
window.addEventListener('resize', () => updateCaseHover?.());

document.querySelectorAll                   ('.mobius-case-link').forEach((button, index) => {
  const panel = document.getElementById(button.getAttribute('aria-controls') )                     ;
  const stack = button.querySelector             ('.mobius-case-stack') ;
  const cursor = button.querySelector             ('.mobius-case-cursor') ;
  const card = button.closest             ('.mobius-case') ;
  let pointer                                      ;
  let opening = false;
  let hoverFrame = 0;
  let reveal                                          ;

  const reset = () => {
    pointer = undefined;
    if (hoverFrame) cancelAnimationFrame(hoverFrame);
    hoverFrame = 0;
    delete button.dataset.caseCursor;
    delete button.dataset.casePressed;
    if (updateCaseHover === queueCursor) updateCaseHover = undefined;
  };
  function paintCursor() {
    hoverFrame = 0;
    if (!pointer || !caseHover.matches || panel.open || opening) return;
    const rect = stack.getBoundingClientRect();
    if (pointer.x < rect.left || pointer.x >= rect.right || pointer.y < rect.top || pointer.y >= rect.bottom) {
      delete button.dataset.caseCursor;
      delete button.dataset.casePressed;
      return;
    }
    const parent = card.getBoundingClientRect();
    const x = pointer.x - parent.left;
    const y = pointer.y - parent.top;
    // Keep the label attached to the pointer, but give its movement a small,
    // 6px-bounded follow-through rather than a full-card floating animation.
    const nudge = (value, fraction) => caseMotion.matches ? value
      : value + 6 * (2 * Math.max(0, Math.min(1, fraction)) - 1);
    cursor.style.setProperty('--case-cursor-x', nudge(x, x / parent.width) + 'px');
    cursor.style.setProperty('--case-cursor-y', nudge(y, y / parent.height) + 'px');
    button.dataset.caseCursor = 'true';
  }
  const queueCursor = () => { if (!hoverFrame) hoverFrame = requestAnimationFrame(paintCursor); };
  const track = (event              ) => {
    if (event.pointerType !== 'mouse' || !caseHover.matches || opening) return;
    pointer = { x: event.clientX, y: event.clientY };
    updateCaseHover = queueCursor;
    queueCursor();
  };
  button.addEventListener('pointerenter', track);
  button.addEventListener('pointermove', track);
  button.addEventListener('pointerleave', reset);
  button.addEventListener('pointercancel', reset);
  button.addEventListener('pointerdown', event => {
    track(event);
    if (event.button === 0 && event.pointerType === 'mouse' && button.dataset.caseCursor) button.dataset.casePressed = 'true';
  });
  button.addEventListener('pointerup', () => { delete button.dataset.casePressed; });
  caseHover.addEventListener('change', reset);
  window.addEventListener('blur', reset);

  function openCase() {
    const origin = stack.getBoundingClientRect();
    reset();
    delete button.dataset.caseOpening;
    opening = false;
    if (panel.open) return;
    const posters = panel.querySelectorAll('img[data-poster]:not([src])');
    posters.forEach((poster, slideIndex) => {
      poster.loading = 'eager';
      poster.fetchPriority = slideIndex === 0 ? 'high' : slideIndex <= 2 ? 'auto' : 'low';
      poster.src = poster.dataset.poster;
    });
    panel.showModal();
    const cover = panel.querySelector             ('[data-mobius-cover]') ;
    if (!cover.childElementCount) {
      const image = button.querySelector('img') .cloneNode()                    ;
      image.alt = 'Титульный слайд';
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
      if (panel.dataset.coverPoster) image.src = panel.dataset.coverPoster;
      image.loading = 'eager';
      cover.append(image);
      reveal = enableMobiusPortfolio(panel, matchMedia('(prefers-reduced-motion: reduce)'), index % 2 ? 1 : -1);
    }
    reveal?.(origin, origin.width);
  }
  button.addEventListener('click', event => {
    if (opening || panel.open) return;
    if (!event.detail || !button.dataset.caseCursor || caseMotion.matches) { openCase(); return; }
    opening = true;
    button.dataset.caseOpening = 'true';
    const click = cursor.animate([
      { scale: .86, boxShadow: '0 0 0 0 color-mix(in srgb, var(--brand-blue) 33%, transparent)' },
      { scale: 1.04, boxShadow: '0 0 0 8px transparent' },
    ], { duration: 125, easing: 'ease-out' });
    void click.finished.then(openCase, openCase);
  });
  panel.addEventListener('click', event => {
    if (event.target === panel) panel.close();
  });
  const download = panel.querySelector                   ('[data-mobius-download]') ;
  download.addEventListener('click', () => { void saveMobiusPresentation(panel, download); });
  const expand = panel.querySelector('[data-mobius-expand]');
  const icon = expand?.querySelector('path');
  function setExpanded(on) {
    const label = on ? 'Вернуть карусель' : 'Развернуть слайд';
    panel.toggleAttribute('data-mobius-expanded', on);
    if (!expand) return;
    expand.setAttribute('aria-pressed', String(on));
    expand.title = label;
    expand.setAttribute('aria-label', label);
    icon?.setAttribute('d', on
      ? 'M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5'
      : 'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5');
  }
  const toggleExpanded = () => setExpanded(!panel.hasAttribute('data-mobius-expanded'));
  expand?.addEventListener('click', toggleExpanded);
  panel.addEventListener('keydown', event => {
    if (!expand || event.repeat || event.ctrlKey || event.metaKey || event.altKey || !['f', 'а'].includes(event.key.toLowerCase())) return;
    event.preventDefault();
    toggleExpanded();
  });
  panel.addEventListener('close', () => {
    setExpanded(false);
    const focused = document.activeElement;
    if (focused === document.body || !focused || panel.contains(focused)) {
      button.focus({ preventScroll: true });
    }
  });
});

function enableMobiusPortfolio(panel                   , reduced                , side        ) {
  const stage = panel.querySelector             ('[data-mobius-stage]') ;
  const cards = [...stage.querySelectorAll             ('.mobius-card')];
  if (cards.length < 2) return;

  const bar = panel.querySelector             ('.mobius-bar') ;
  const count = bar.querySelector('output') ;
  let width = stage.clientWidth;
  let height = stage.clientHeight;
  let position = 0;
  let target = 0;
  let current = 0;
  let frame = 0;
  let lastTime = 0;
  let lastWheel = 0;
  let wheelTravel = 0;
  let origin                                                     ;
  let opening = 1;
  let openingStarted                    ;
  let drag                                                                                ;

  const mix = (from        , to        , weight        ) => from + (to - from) * weight;
  const transition = (from        , to        , value        ) => {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  const activeIndex = () => ((Math.round(position) % cards.length) + cards.length) % cards.length;
  const pad = (value        ) => String(value).padStart(2, '0');

  function draw() {
    if (!width || !height) return;
    const cardWidth = Math.min(width * (width <= 560 ? .77 : .46), height * 1.2, 520);
    const cardHeight = cardWidth * 9 / 16;
    const perspective = Math.max(540, Math.min(1800, width * 1.4));
    // The reference lifts the stack, separates the sheets, then folds them onto the band.
    const phase = opening * .315;
    const lift = transition(.055, .185, phase);
    const spread = transition(.14, .235, phase);
    const unfold = transition(.235, .315, phase);
    const radiusX = width * mix(.29, .32, transition(460, 1050, width));
    const radiusY = Math.min(height * .29, width * .30);
    const coilHeight = Math.min(height * .20, width * .14);
    const verticalFit = Math.min(1, Math.max(.76, height / width));
    const active = activeIndex();
    stage.style.setProperty('--mobius-width', `${cardWidth}px`);
    stage.style.setProperty('--mobius-perspective', `${perspective}px`);

    if (active !== current) {
      count.value = `${pad(active + 1)} / ${pad(cards.length)}`;
      current = active;
    }

    cards.forEach((card, index) => {
      const angle = (index - position) / cards.length * Math.PI * 2;
      const over = Math.sin(angle), depth = Math.cos(angle);
      const near = (depth + 1) * .5;
      const halfTwist = Math.sin(angle * .5);
      const halfCosine = Math.cos(angle * .5);
      const across = halfCosine * .58;
      const orbitX = radiusX * over * (.91 + .17 * across);
      const orbitY = (radiusY * (.76 * depth - .49 * over + .18 * depth * across)
        - coilHeight * halfTwist * .58) * verticalFit;
      const orbitZ = cardWidth * .30 * depth * (1 + .32 * across);
      const slot = index / (cards.length - 1);
      const offset = slot * 2 - 1;
      const edge = slot * Math.min(cards.length - 1, 7) * 3.5;
      const deckX = mix(origin?.x ?? 0, side * width * .077, lift) - side * offset * cardWidth * .26 * spread;
      const deckY = mix((origin?.y ?? 0) + edge, -radiusY * .37, lift) - offset * cardHeight * .18 * spread;
      const deckZ = mix(100, -50, slot) * 1.26 * Math.min(1.15, cardWidth / 460) * spread - (1 - spread) * slot;
      const z = mix(deckZ, orbitZ, unfold);
      const correction = (perspective - z) / perspective;
      const x = mix(deckX, orbitX, unfold) * correction;
      const y = mix(deckY, orbitY, unfold) * correction;
      const rx = mix(13 * lift, halfTwist * (1 - near) * 38, unfold);
      const ry = mix(side * (15 * lift + 28 * spread), over * halfCosine * 28, unfold);
      const rz = mix(side * (lift + 6 * spread), halfTwist * (1 - near) * 98 - over * 24, unfold);
      const deckScale = mix((origin?.width ?? cardWidth) / cardWidth, 1, lift) * mix(1, .88, spread);
      const size = mix(deckScale, mix(.66, 1, near), unfold) * correction;
      card.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateZ(${rz}deg) rotateY(${ry}deg) rotateX(${rx}deg) scale(${size})`;
      // Keep the selected slide above the orbit, including after a half-twist at the wrap.
      card.style.zIndex = index === active ? "10000" : String(Math.round(z * 12) + 6000);
      card.style.setProperty('--glass-angle', `${135 + ry * .57 + rz * .45}deg`);
      const hidden = String(index !== active);
      if (card.getAttribute('aria-hidden') !== hidden) card.setAttribute('aria-hidden', hidden);
    });
  }

  function animate(now        ) {
    frame = 0;
    if (opening < 1) {
      openingStarted ??= now;
      opening = reduced.matches ? 1 : Math.min(1, (now - openingStarted) / 740);
    }
    const step = lastTime ? Math.min((now - lastTime) / 1000, .05) : 1 / 60;
    if (!drag?.moved) position = mix(position, target, reduced.matches ? 1 : 1 - Math.exp(-step * 12));
    if (!drag?.moved && Math.abs(position - target) < .002) {
      position = target;
      if (Math.abs(position) >= cards.length * 2) position = target = position % (cards.length * 2);
    }
    draw();
    if (opening < 1 || (!drag?.moved && position !== target)) {
      lastTime = now;
      queue();
    } else lastTime = 0;
  }

  function queue() {
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function advance(direction        ) {
    target += direction;
    queue();
  }

  bar.querySelectorAll                   ('[data-mobius-step]').forEach(button => {
    button.addEventListener('click', () => advance(Number(button.dataset.mobiusStep)));
  });
  panel.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      advance(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  panel.addEventListener('close', () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    opening = 1;
    openingStarted = undefined;
    origin = undefined;
    drag = undefined;
    delete panel.dataset.dragging;
    target = position = 0;
    draw();
  });

  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: position, moved: false };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const horizontal = drag.x - event.clientX;
    if (!drag.moved && Math.abs(horizontal) > Math.max(8, Math.abs(drag.y - event.clientY))) {
      drag.moved = true;
      panel.dataset.dragging = '';
    }
    if (drag.moved) {
      position = drag.from + horizontal / Math.max(75, width * .19);
      queue();
    }
  });
  function release(event              ) {
    if (drag?.id !== event.pointerId) return;
    if (drag.moved) {
      target = Math.round(position);
      queue();
    }
    drag = undefined;
    delete panel.dataset.dragging;
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);
  stage.addEventListener('wheel', event => {
    const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (event.ctrlKey || event.metaKey || (!horizontal && panel.scrollHeight > panel.clientHeight)) return;
    if (event.cancelable) event.preventDefault();
    if (event.timeStamp - lastWheel > 180) wheelTravel = 0;
    lastWheel = event.timeStamp;
    wheelTravel += (horizontal ? event.deltaX : event.deltaY) * (event.deltaMode === 1 ? 16 : 1);
    if (Math.abs(wheelTravel) >= 55 && Math.abs(position - target) < .38) {
      advance(Math.sign(wheelTravel));
      wheelTravel = 0;
    }
  }, { passive: false });

  new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    draw();
  }).observe(stage);
  stage.tabIndex = 0;
  bar.hidden = false;
  return (rect         , coverWidth        ) => {
    const bounds = stage.getBoundingClientRect();
    width = stage.clientWidth;
    height = stage.clientHeight;
    origin = {
      x: rect.left + rect.width / 2 - bounds.left - bounds.width / 2,
      y: rect.top + rect.height / 2 - bounds.top - bounds.height / 2,
      width: coverWidth || rect.width,
    };
    opening = reduced.matches ? 1 : 0;
    openingStarted = undefined;
    draw();
    if (opening < 1) queue();
  };
}
