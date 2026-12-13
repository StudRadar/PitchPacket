const suctionStart = .18;
const suctionDuration = .15;
const suctionStagger = .003;
const suctionEdgeDelay = .012;
const maxSuctionDelay = 6 * suctionStagger + suctionEdgeDelay;
const suctionEnd = suctionStart + suctionDuration + maxSuctionDelay;

                                              
                                                                                          


function createFounderQuotePile(stage             , layer             , reduced                ) {
  const cards                = [];
  let head                      = [];
  let activeQuote                                                                      ;
  let flight                                                                                                        ;
  let raf = 0, last = 0, lag = 0, quiet = 0, awake = 0;
  let width = stage.clientWidth, height = stage.clientHeight;
  const step = 1 / 120;
  const dot = (a            , b            ) => a.x * b.x + a.y * b.y;
  const cross = (a            , b            ) => a.x * b.y - a.y * b.x;
  const sub = (a            , b            ) => ({ x: a.x - b.x, y: a.y - b.y });

  function box(card             ) {
    const u = { x: Math.cos(card.angle), y: Math.sin(card.angle) };
    const v = { x: -u.y, y: u.x };
    const hw = card.w / 2, hh = card.h / 2;
    const points = [
      { x: card.x - u.x * hw - v.x * hh, y: card.y - u.y * hw - v.y * hh },
      { x: card.x + u.x * hw - v.x * hh, y: card.y + u.y * hw - v.y * hh },
      { x: card.x + u.x * hw + v.x * hh, y: card.y + u.y * hw + v.y * hh },
      { x: card.x - u.x * hw + v.x * hh, y: card.y - u.y * hw + v.y * hh },
    ];
    return { u, v, points, hw, hh, ex: Math.abs(u.x) * hw + Math.abs(v.x) * hh, ey: Math.abs(u.y) * hw + Math.abs(v.y) * hh };
  }

  function paint(card             ) {
    const transform = 'translate3d(' + (card.x - card.baseW / 2).toFixed(2) + 'px,' + (card.y - card.baseH / 2).toFixed(2) + 'px,0) rotate(' + card.angle.toFixed(5) + 'rad) scale(' + card.scale.toFixed(4) + ')';
    if (transform !== card.painted) {
      card.node.style.transform = transform;
      card.painted = transform;
    }
  }

  // Solve the normal and friction impulses at the point of contact.
  function collide(a             , b                    , n            , depth        , p            , surfaceVelocity             ) {
    const ra = sub(p, a), rb = b ? sub(p, b) : { x: 0, y: 0 };
    const invSum = a.inv + (b?.inv ?? 0);
    const getRelative = () => ({
      x: (b ? b.vx - b.spin * rb.y : surfaceVelocity?.x ?? 0) - (a.vx - a.spin * ra.y),
      y: (b ? b.vy + b.spin * rb.x : surfaceVelocity?.y ?? 0) - (a.vy + a.spin * ra.x),
    });
    const denom = (axis            ) => invSum + cross(ra, axis) ** 2 * a.inertia + (b ? cross(rb, axis) ** 2 * b.inertia : 0);
    const apply = (axis            , j        ) => {
      a.vx -= axis.x * j * a.inv;
      a.vy -= axis.y * j * a.inv;
      a.spin -= cross(ra, axis) * j * a.inertia;
      if (b) {
        b.vx += axis.x * j * b.inv;
        b.vy += axis.y * j * b.inv;
        b.spin += cross(rb, axis) * j * b.inertia;
      }
    };
    const normalSpeed = dot(getRelative(), n);
    if (normalSpeed < 0) {
      const j = -normalSpeed * (normalSpeed < -135 ? 1.17 : 1) / denom(n);
      apply(n, j);
      const tangent = { x: -n.y, y: n.x };
      const drag = -dot(getRelative(), tangent) / denom(tangent);
      apply(tangent, Math.max(-j * .54, Math.min(j * .54, drag)));
    }
    const correction = .60 * Math.max(0, depth - .16) / invSum;
    a.x -= n.x * correction * a.inv;
    a.y -= n.y * correction * a.inv;
    if (b) {
      b.x += n.x * correction * b.inv;
      b.y += n.y * correction * b.inv;
    }
  }

  function cardCollision(a             , b             , A                        , B                        ) {
    const d = sub(b, a);
    if (Math.abs(d.x) >= A.ex + B.ex || Math.abs(d.y) >= A.ey + B.ey) return;
    let depth = Infinity, n = A.u;
    for (const axis of [A.u, A.v, B.u, B.v]) {
      const radius = (s          ) => Math.abs(dot(s.u, axis)) * s.hw + Math.abs(dot(s.v, axis)) * s.hh;
      const along = dot(d, axis);
      const overlap = radius(A) + radius(B) - Math.abs(along);
      if (overlap <= 0) return;
      if (overlap < depth) {
        depth = overlap;
        n = along >= 0 ? axis : { x: -axis.x, y: -axis.y };
      }
    }
    const tangent = { x: -n.y, y: n.x };
    const ar = A.points.map(p => dot(p, tangent)), br = B.points.map(p => dot(p, tangent));
    const contactT = (Math.max(Math.min(...ar), Math.min(...br)) + Math.min(Math.max(...ar), Math.max(...br))) / 2;
    const contactN = (Math.max(...A.points.map(p => dot(p, n))) + Math.min(...B.points.map(p => dot(p, n)))) / 2;
    collide(a, b, n, b.inv === 0 ? Math.min(12, depth) : depth, { x: n.x * contactN + tangent.x * contactT, y: n.y * contactN + tangent.y * contactT });
  }

  function bounds(card             ) {
    for (const wall of [
      { n: { x: 0, y: 1 }, at: height - 11 },
      { n: { x: -1, y: 0 }, at: -10 },
      { n: { x: 1, y: 0 }, at: width - 10 },
    ]) {
      const points = box(card).points;
      const depth = Math.max(...points.map(p => dot(p, wall.n) - wall.at));
      if (depth <= 0) continue;
      const contacts = points.filter(p => dot(p, wall.n) > wall.at + depth - .75);
      const hit = contacts.reduce((s, p) => ({ x: s.x + p.x / contacts.length, y: s.y + p.y / contacts.length }), { x: 0, y: 0 });
      collide(card, null, wall.n, depth, hit);
    }
  }

  function syncHead(shapes               ) {
    if (flight) return;
    if (!shapes.length) {
      head = [];
      return;
    }
    const next = shapes.map((shape, i) => {
      const current = head[i];
      if (!current) return { ...shape, tx: shape.x, ty: shape.y, vx: 0, vy: 0 };
      return { ...current, tx: shape.x, ty: shape.y, r: shape.r };
    });
    const movedNearCard = next.some(h => {
      const dx = h.tx - h.x, dy = h.ty - h.y;
      if (Math.hypot(dx, dy) < .7) return false;
      const extent = h.r + Math.hypot(dx, dy) + 10;
      return cards.some(c => {
        const halfW = c.w / 2, halfH = c.h / 2;
        if (Math.abs(c.x - h.x) > extent + Math.hypot(halfW, halfH) ||
            Math.abs(c.y - h.y) > extent + Math.hypot(halfW, halfH)) return false;
        // Test the actual rotated rectangle before waking the physics solver.
        const cos = Math.cos(c.angle), sin = Math.sin(c.angle);
        const x = h.x - c.x, y = h.y - c.y;
        const u = Math.max(0, Math.abs(x * cos + y * sin) - halfW);
        const v = Math.max(0, Math.abs(-x * sin + y * cos) - halfH);
        return u * u + v * v <= extent * extent;
      });
    });
    head = next;
    if (movedNearCard) {
      quiet = 0;
      awake = performance.now();
      if (!raf) raf = requestAnimationFrame(tick);
    } else if (!raf) {
      for (const h of head) {
        h.x = h.tx; h.y = h.ty; h.vx = h.vy = 0;
      }
    }
  }

  function advanceHead() {
    for (const h of head) {
      const dx = h.tx - h.x, dy = h.ty - h.y;
      const distance = Math.hypot(dx, dy);
      const mix = distance < .12 ? 1 : Math.min(.38, 6 / distance);
      h.x += dx * mix;
      h.y += dy * mix;
      h.vx = dx * mix / step;
      h.vy = dy * mix / step;
    }
  }

  function headCollision(card             , A                        ) {
    let hit                                                                                   ;
    for (const h of head) {
      const d = sub(h, card);
      if (Math.abs(d.x) > A.ex + h.r || Math.abs(d.y) > A.ey + h.r) continue;
      const dx = dot(d, A.u), dy = dot(d, A.v);
      const clampX = Math.max(-A.hw, Math.min(A.hw, dx));
      const clampY = Math.max(-A.hh, Math.min(A.hh, dy));
      const p = { x: card.x + clampX * A.u.x + clampY * A.v.x, y: card.y + clampX * A.u.y + clampY * A.v.y };
      const offset = sub(h, p);
      const distance = Math.hypot(offset.x, offset.y);
      if (distance >= h.r) continue;
      const marginX = A.hw - Math.abs(dx), marginY = A.hh - Math.abs(dy);
      const axis = marginX < marginY ? A.u : A.v;
      const side = (marginX < marginY ? dx : dy) >= 0 ? 1 : -1;
      const n = distance > .001 ? { x: offset.x / distance, y: offset.y / distance } : { x: axis.x * side, y: axis.y * side };
      const inside = distance <= .001 ? Math.max(0, Math.min(marginX, marginY)) : 0;
      if (inside) { p.x += n.x * inside; p.y += n.y * inside; }
      const depth = h.r - distance + inside;
      if (!hit || depth > hit.depth) hit = { h, n, p, depth };
    }
    if (hit) collide(card, null, hit.n, hit.depth, hit.p, { x: hit.h.vx, y: hit.h.vy });
  }

  function setActiveQuote(quote              , animate = true) {
    if (!quote || reduced.matches || flight || !quote.offsetWidth || !quote.offsetHeight) {
      activeQuote = undefined;
      return;
    }
    const rect = quote.getBoundingClientRect(), outer = stage.getBoundingClientRect();
    const angle = parseFloat(getComputedStyle(quote).getPropertyValue('--quote-angle')) * Math.PI / 180;
    const w = quote.offsetWidth, h = quote.offsetHeight;
    // The pinned quote is an immovable body. Its collision box opens with
    // the reveal; only the loose cards can move in response.
    const age = animate ? 0 : .225;
    const scale = animate ? .66 : 1;
    activeQuote = {
      age, w, h,
      body: { x: rect.left + rect.width / 2 - outer.left, y: rect.top + rect.height / 2 - outer.top,
        angle, w: w * scale, h: h * scale, inv: 0, inertia: 0, vx: 0, vy: 0, spin: 0 },
    };
    if (cards.length) {
      quiet = 0;
      awake = performance.now();
      if (!raf) raf = requestAnimationFrame(tick);
    }
  }

  function advance() {
    const pinned = activeQuote;
    if (pinned && pinned.age < .225) {
      pinned.age = Math.min(.225, pinned.age + step);
      const t = pinned.age / .225, scale = 1 - .34 * (1 - t) ** 2;
      pinned.body.w = pinned.w * scale;
      pinned.body.h = pinned.h * scale;
    }
    advanceHead();
    for (const c of cards) {
      if (c.age < .23) {
        c.age = Math.min(.23, c.age + step);
        const t = c.age / .23;
        c.scale = c.startScale + (.75 - c.startScale) * (t * t * (3 - 2 * t));
        c.w = c.baseW * c.scale;
        c.h = c.baseH * c.scale;
        c.inertia = 12 * c.inv / (c.w * c.w + c.h * c.h);
      }
      c.vy = Math.min(1150, c.vy + 1390 * step);
      c.vx *= .998;
      c.spin *= .994;
      c.x += c.vx * step;
      c.y += c.vy * step;
      c.angle += c.spin * step;
    }
    if (pinned) {
      const shape = box(pinned.body);
      for (const card of cards) cardCollision(card, pinned.body, box(card), shape);
    }
    for (let pass = 0; pass < 7; pass++) {
      const boxes = cards.map(box);
      for (let i = 0; i < cards.length; i++) {
        for (let j = i + 1; j < cards.length; j++) cardCollision(cards[i], cards[j], boxes[i], boxes[j]);
        headCollision(cards[i], box(cards[i]));
        bounds(cards[i]);
      }
    }
  }

  function tick(time        ) {
    raf = 0;
    lag += last ? Math.min(.035, (time - last) / 1000) : step;
    last = time;
    while (lag >= step) {
      advance();
      lag -= step;
    }
    cards.forEach(paint);
    if ((activeQuote && activeQuote.age < .225) || cards.some(c => Math.abs(c.vx) + Math.abs(c.vy) > 11 || Math.abs(c.spin) > .14)) quiet = 0;
    else quiet++;
    if (quiet < 23 && cards.length && time - awake < 4200) raf = requestAnimationFrame(tick);
    else {
      last = lag = 0;
      for (const card of cards) card.vx = card.vy = card.spin = 0;
    }
  }

  function clear() {
    cancelAnimationFrame(raf);
    raf = last = lag = quiet = 0;
    cards.length = 0;
    head = [];
    activeQuote = undefined;
    flight = undefined;
    delete layer.dataset.suction;
    layer.replaceChildren();
  }

  function drop(quote             ) {
    if (flight || reduced.matches || !quote.offsetWidth || !quote.offsetHeight) return;
    const outer = stage.getBoundingClientRect();
    const rect = quote.getBoundingClientRect();
    const sourceStyle = getComputedStyle(quote);
    const matrix = new DOMMatrixReadOnly(sourceStyle.transform);
    const angle = Math.atan2(matrix.b, matrix.a);
    const node = quote.cloneNode(true)               ;
    node.classList.add('founder-quote-debris');
    node.removeAttribute('aria-live');
    node.removeAttribute('aria-atomic');
    if (!quote.hasAttribute('data-side')) node.style.animation = 'none';
    node.removeAttribute('data-side');
    // Lock each line and the original type metrics. Scale the entire finished
    // card as it falls instead of shrinking its layout box around the text.
    node.style.fontSize = sourceStyle.fontSize;
    node.style.lineHeight = sourceStyle.lineHeight;
    node.style.width = 'max-content';
    node.style.minWidth = sourceStyle.width;
    node.style.height = 'auto';
    layer.append(node);
    const untransformed = node.getBoundingClientRect();
    const baseW = untransformed.width, baseH = untransformed.height;
    const startScale = Math.hypot(matrix.a, matrix.b);
    const w = baseW * startScale, h = baseH * startScale;
    const x = rect.left - outer.left + rect.width / 2;
    const sequential = cards.length;
    const side = sequential % 2 ? -1 : 1;
    const spread = Math.max(65, Math.min(165, width * .13)) * (.42 + (sequential % 5) * .14);
    const direction = sequential % 4 === 3 ? -side : side;
    const inv = 1 / Math.max(.7, w * h / 13200);
    const card              = { node, w, h, baseW, baseH, startScale, scale: startScale, age: 0, x, y: rect.top - outer.top + rect.height / 2, angle,
      vx: direction * spread, vy: -32, spin: side * (.55 + sequential % 3 * .15), inv, inertia: 12 * inv / (w * w + h * h) };
    if (cards.length >= 52) cards.shift()?.node.remove();
    cards.push(card);
    paint(card);
    quiet = 0;
    awake = performance.now();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  const size = new ResizeObserver(() => {
    const nextWidth = stage.clientWidth, nextHeight = stage.clientHeight;
    if (Math.abs(nextWidth - width) > 2 || Math.abs(nextHeight - height) > 2) clear();
    width = nextWidth;
    height = nextHeight;
  });
  size.observe(stage);
  reduced.addEventListener('change', () => { if (reduced.matches) clear(); });
  function captureForRocket() {
    if (reduced.matches || flight || !cards.length) return;
    cancelAnimationFrame(raf);
    raf = last = lag = quiet = 0;
    head = [];
    activeQuote = undefined;
    flight = cards.map((card, i) => ({
      card, x: card.x, y: card.y, angle: card.angle, scale: card.scale,
      delay: (i % 7) * suctionStagger + Math.min(suctionEdgeDelay, Math.abs(card.x / width - .5) * .028),
    }));
    layer.dataset.suction = 'true';
  }

  function restoreFromRocket() {
    if (!flight) return;
    for (const { card, x, y, angle, scale } of flight) {
      card.x = x;
      card.y = y;
      card.angle = angle;
      card.scale = scale;
      card.node.style.removeProperty('opacity');
      paint(card);
    }
    flight = undefined;
    delete layer.dataset.suction;
    if (cards.some(card => card.age < .23 || Math.abs(card.vx) + Math.abs(card.vy) > 11 || Math.abs(card.spin) > .14)) {
      awake = performance.now();
      if (!raf) raf = requestAnimationFrame(tick);
    }
  }

  function drawRocketSuction(progress        , entry            ) {
    if (!flight) return false;
    let complete = true;
    for (const item of flight) {
      const elapsed = progress - suctionStart - item.delay;
      const t = elapsed >= suctionDuration - 1e-8 ? 1 : Math.max(0, elapsed / suctionDuration);
      if (t < 1) complete = false;
      const pull = t * t * (3 - 2 * t);
      const side = item.x > entry.x ? 1 : -1;
      const arc = Math.sin(t * Math.PI) * Math.min(64, Math.abs(item.x - entry.x) * .16);
      item.card.x = item.x + (entry.x - item.x) * pull + side * arc * .42;
      item.card.y = item.y + (entry.y - item.y) * pull - arc;
      item.card.angle = item.angle + side * 1.05 * pull;
      item.card.scale = item.scale * Math.max(.025, 1 - pull * .977);
      // Keep cards readable until they are already inside the porthole.
      item.card.node.style.opacity = String(Math.min(1, Math.max(0, (1 - t) / .08)));
      paint(item.card);
    }
    return complete;
  }

  return { drop, clear, syncHead, setActiveQuote, captureForRocket, restoreFromRocket, drawRocketSuction, hasCards: () => cards.length > 0 };
}

const hitQuotes = [
  {
    "firstLine": "Я фаундер,",
    "lastLine": "а не дизайнер!",
    "side": "right"
  },
  {
    "firstLine": "Час сижу",
    "lastLine": "над первым слайдом.",
    "side": "left"
  },
  {
    "firstLine": "Сократил текст.",
    "lastLine": "Смысл потерялся.",
    "side": "right"
  },
  {
    "firstLine": "Да как уместить",
    "lastLine": "эту схему на один слайд?",
    "side": "left"
  },
  {
    "firstLine": "Вставил скриншот.",
    "lastLine": "Ничего не разобрать.",
    "side": "right"
  },
  {
    "firstLine": "Какой график",
    "lastLine": "сюда поставить?",
    "side": "left"
  },
  {
    "firstLine": "Поменял шрифт.",
    "lastLine": "Всё съехало.",
    "side": "right"
  },
  {
    "firstLine": "Полвечера",
    "lastLine": "двигаю стрелочки.",
    "side": "left"
  },
  {
    "firstLine": "Это на слайд",
    "lastLine": "или сказать устно?",
    "side": "right"
  },
  {
    "firstLine": "Тут всё важное.",
    "lastLine": "Что выделить?",
    "side": "left"
  },
  {
    "firstLine": "Таблицу вставил.",
    "lastLine": "Сам щурюсь.",
    "side": "right"
  },
  {
    "firstLine": "Цифры вынес.",
    "lastLine": "А вывод какой?",
    "side": "left"
  },
  {
    "firstLine": "Опять эти",
    "lastLine": "слайды",
    "side": "right"
  },
  {
    "firstLine": "Дедлайн",
    "lastLine": "близко",
    "side": "left"
  },
  {
    "firstLine": "Да какие",
    "lastLine": "5 минут?!",
    "side": "right"
  },
  {
    "firstLine": "Файл финал.",
    "lastLine": "Точно финал",
    "side": "left"
  }
];

function enableFounder(reduced                ) {
  const stage = document.querySelector             ('[data-founder]');
  if (!stage) return;

  const character = stage.querySelector                   ('.founder-character') ;
  const gaze = character.querySelector             ('.founder-gaze') ;
  const gazeVideo = gaze.querySelector                  ('.founder-gaze-video') ;
  const opening = stage.querySelector             ('.founder-opening') ;
  const hint = opening.querySelector             ('.founder-hint') ;
  const quote = opening.querySelector             ('.founder-quote') ;
  const openingQuote = [...quote.childNodes];
  const hammer = stage.querySelector             ('.founder-hammer') ;
  const handle = hammer.querySelector('img') ;
  const pile = createFounderQuotePile(stage, stage.querySelector             ('.founder-quote-pile') , reduced);
  const intro = stage.closest             ('.founder-intro') ;
  const hero = intro.querySelector             ('.hero') ;
  const isHalo = hero.classList.contains('hero--halo');
  const transitionsToPortfolio = intro.nextElementSibling?.classList.contains('mobius-portfolio');
  const section = stage.parentElement ;
  const rocket = stage.querySelector             ('.founder-rocket') ;
  // Scope changing custom properties to the elements that consume them. This
  // keeps flight updates out of the portrait, cards and unrelated sky layers.
  function styleWriter(element) {
    const previous = new Map();
    return (name, value) => {
      if (previous.get(name) === value) return;
      previous.set(name, value);
      element.style.setProperty(name, value);
    };
  }
  const rocketStyle = styleWriter(rocket.firstElementChild);
  const trailStyles = [...stage.querySelectorAll('.founder-rocket-trail span')].map(styleWriter);
  const launch = stage.querySelector('.founder-launch');
  const launchStyle = styleWriter(launch);
  const skyStyle = styleWriter(stage.querySelector('.founder-launch-sky'));
  const handoffStyle = styleWriter(stage.querySelector('.launch-sky-continuity'));
  const haloStyle = styleWriter(launch.querySelector('.founder-launch-halo'));
  const statementStyle = styleWriter(launch.querySelector('.launch-statement'));
  const starStyle = styleWriter(launch.querySelector('.founder-launch-stars'));
  const cloudStyles = [...launch.querySelectorAll('.founder-launch-clouds')].map(styleWriter);
  const captions = [...launch.querySelectorAll('.founder-launch-copy')].map(styleWriter);
  const founderStyle = styleWriter(character);
  const openingStyle = styleWriter(opening);
  const heroStyle = styleWriter(hero);
  const stageStyle = styleWriter(stage);
  const launchPause = section.querySelector             ('.founder-launch-pause') ;
  const runway = section.querySelector             ('.founder-launch-runway') ;
  const boardingScroll = .2;
  const boardingProgress = .4;
  const firstCaption = .605;
  const captionInterval = .127;
  const haloCaptionStarts = isHalo && captions.length === 3 ? [.605, .711, .818] : null;
  const captionScrollExtra = haloCaptionStarts ? .25 : isHalo ? .22 : 0;
  if (captionScrollExtra) runway.style.setProperty('--launch-runway-scale', String(1 + captionScrollExtra));
  intro.classList.add('has-launch');
  let reactionIndex = 0;
  let swing                       ;
  let impact                       ;
  let quoteReveal                       ;
  let frame = 0;
  let previousTravel = 0;
  let previousLaunchProgress = 0;
  let launchTarget = 0;
  let launchLead = 0;
  let launchRendered = 0;
  let launchFrame = 0;
  let launchTimestamp = 0;
  let launchInitialized = false;
  let launchGeometryDirty = true;
  let suctionCommitted = false;
  const launchLock = .08;


  // Angle increases clockwise from straight up. Use the late, left-facing
  // passage for the whole west side; the two raised poses meet above-left.
  const gazeJoin = -35;
  const videoLastFrame = 192 / 24;
  const gazeCues                     = [
    [-35, 30], [-18, 38], [0, 46], [23, 60], [45, 72], [70, 77],
    [90, 83], [113, 89], [135, 98], [158, 110], [180, 120],
    [204, 131], [225, 137], [248, 145], [270, 155],
    [288, 164], [307, 173], [325, 181],
  ];
  const gazeSlopes = gazeCues.map(([a, f], i) => {
    const [l, j] = gazeCues[Math.max(0, i - 1)];
    const [r, k] = gazeCues[Math.min(gazeCues.length - 1, i + 1)];
    const m = i > 0 ? (f - j) / (a - l) : (k - f) / (r - a);
    const n = i < gazeCues.length - 1 ? (k - f) / (r - a) : m;
    return 2 * m * n / (m + n);
  });
  const circularDelta = (to        , from        ) => wrap(to - from + 180, 360) - 180;
  function poseAt(angle        ) {
    const a = wrap(angle - gazeJoin, 360) + gazeJoin;
    const i = gazeCues.findIndex(([end]) => end > a);
    if (i <= 0) return gazeCues[0][1] / 24;
    const [x0, f0] = gazeCues[i - 1], [x1, f1] = gazeCues[i];
    const d = x1 - x0, t = (a - x0) / d, u = 1 - t;
    return (u * u * ((1 + 2 * t) * f0 + t * d * gazeSlopes[i - 1])
      + t * t * ((3 - 2 * t) * f1 - u * d * gazeSlopes[i])) / 24;
  }
  const wrap = (value        , period        ) => ((value % period) + period) % period;
  const precisionPointer = matchMedia('(any-pointer: fine)');
  let gazeAvailable = false;
  let gazeFrame = 0;
  let mediaReady = false, mediaChecked = false;
  let ringTime = 0;
  let previousGazeTick = 0;
  let lastPointerAt = 0;
  let swiftUntil = 0;
  let lastPointerGoal                    ;
  let followAngle                    ;
  let pointer                                      ;

  // The neutral poster is already available. Prepare the seek index close to
  // the portrait, but never eagerly stream all 193 poses on a scroll alone.
  function warmGazeIndex() {
    if (reduced.matches || !precisionPointer.matches || gazeVideo.hasAttribute('src')) return;
    if (!gazeVideo.canPlayType('video/webm; codecs="vp9"')) return;
    gazeVideo.preload = 'metadata';
    gazeVideo.src = gazeVideo.dataset.src;
  }

  function verifyGazeFrame() {
    if (mediaChecked || gazeVideo.readyState < 2) return;
    // Browsers that decode VP9 without its alpha channel keep the still poster.
    const probe = document.createElement('canvas');
    probe.width = probe.height = 1;
    const context = probe.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    context.drawImage(gazeVideo, 0, 0);
    mediaChecked = true;
    mediaReady = context.getImageData(0, 0, 1, 1).data[3] < 16;
    scheduleGaze();
  }
  gazeVideo.addEventListener('loadedmetadata', scheduleGaze);
  gazeVideo.addEventListener('loadeddata', verifyGazeFrame, { once: true });
  gazeVideo.addEventListener('seeked', () => {
    verifyGazeFrame();
    scheduleGaze();
  });
  gazeVideo.addEventListener('error', () => {
    mediaChecked = true;
    mediaReady = false;
    gaze.classList.remove('has-gaze-video');
  });

  function resetGaze() {
    ringTime = previousGazeTick = 0;
    lastPointerGoal = undefined;
    followAngle = undefined;
    gaze.classList.remove('has-gaze-video');
    if (mediaReady && !gazeVideo.seeking && gazeVideo.currentTime > .015) gazeVideo.currentTime = 0;
  }

  let pointerGeometry, hammerSize, hammerFrame = 0, pendingHammer;
  function geometry() {
    return pointerGeometry ??= { area: stage.getBoundingClientRect(), face: character.getBoundingClientRect() };
  }
  function invalidatePointerGeometry() { pointerGeometry = hammerSize = undefined; }
  window.addEventListener('scroll', () => { pointerGeometry = undefined; }, { passive: true });
  window.addEventListener('resize', invalidatePointerGeometry, { passive: true });
  const pointerSize = new ResizeObserver(invalidatePointerGeometry);
  pointerSize.observe(stage);
  pointerSize.observe(character);

  function pointerAngle() {
    if (!pointer) return undefined;
    const { area, face } = geometry();
    // The sticky stage reaches the viewport well before the character's head.
    // Avoid sampling a pose for an offscreen head if the cursor is still on the hero.
    if (face.top + Math.min(face.height * .15, 80) > innerHeight || face.bottom <= 0) return undefined;
    if (pointer.x < area.left || pointer.x > area.right || pointer.y < area.top || pointer.y > area.bottom) return undefined;
    // The hotspot moves with translate3d; only its dimensions matter here.
    const cursor = hammer.hidden ? undefined : (hammerSize ??= hammer.getBoundingClientRect());
    const dx = pointer.x + (cursor?.width ?? 0) * .08 - (face.left + face.width / 2);
    const dy = pointer.y - (cursor?.height ?? 0) * .15 - (face.top + face.height * .234);
    if (Math.hypot(dx, dy) < face.height * .033) return lastPointerGoal;
    return Math.atan2(dx, -dy) * 180 / Math.PI;
  }

  function updateGaze(time        ) {
    gazeFrame = 0;
    if (!gazeAvailable || reduced.matches || !precisionPointer.matches) {
      resetGaze();
      return;
    }
    if (gazeVideo.readyState < 1 || (mediaChecked && !mediaReady)) return;

    const goal = pointerAngle();
    // Metadata-only preload need not decode a frame. In that case the first
    // real pointer target starts the seek, while the poster stays visible.
    if (!mediaReady && goal === undefined) return;
    if (goal !== undefined) lastPointerGoal = goal;
    const swift = time < swiftUntil;
    const dt = previousGazeTick ? Math.min(.055, (time - previousGazeTick) / 1000) : .016;
    previousGazeTick = time;
    const follow = (distance        , speed        , damping        , maxStep        ) => {
      if (Math.abs(distance) < .024) return distance;
      const limit = Math.min(maxStep, speed * dt);
      const eased = distance * (1 - Math.exp(-dt / damping));
      return Math.max(-limit, Math.min(limit, eased));
    };

    let moving = false;
    if (goal === undefined) {
      // Return to the resting pose only when the pointer leaves the stage.
      followAngle = undefined;
      lastPointerGoal = undefined;
      const neutral = ringTime > videoLastFrame / 2 ? videoLastFrame : 0;
      const delta = neutral - ringTime;
      moving = Math.abs(delta) >= .024;
      ringTime = moving ? ringTime + follow(delta, 14, .045, .48) : neutral;
    } else {
      const remaining = followAngle === undefined ? 0 : circularDelta(goal, followAngle);
      const urgency = swift || Math.abs(remaining) > 40;
      moving = Math.abs(remaining) > .45;
      followAngle = moving
        ? followAngle  + follow(remaining, urgency ? 1220 : 740, urgency ? .036 : .055, urgency ? 34 : 18)
        : goal;
      ringTime = poseAt(followAngle);
    }

    const nextFrame = Math.min(192, Math.round(ringTime * 24));
    const nextTime = nextFrame ? (nextFrame + .08) / 24 : 0;
    // A slow frame decode must not pause the pointer-follow clock.
    // Once the decoder is free, seek to the newest pose, never queue old ones.
    if (!gazeVideo.seeking && Math.abs(nextTime - gazeVideo.currentTime) > .018) gazeVideo.currentTime = nextTime;
    if (mediaReady) gaze.classList.add('has-gaze-video');

    if (moving) scheduleGaze();
    else previousGazeTick = 0;
  }

  function scheduleGaze() {
    if (!gazeFrame) gazeFrame = requestAnimationFrame(updateGaze);
  }

  function stopGaze() {
    pointer = undefined;
    swiftUntil = lastPointerAt = 0;
    lastPointerGoal = undefined;
    followAngle = undefined;
    scheduleGaze();
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const now = performance.now();
    if (pointer) {
      const distance = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
      if (distance > 42 || distance > Math.max(4, (now - lastPointerAt) * .78)) swiftUntil = now + 145;
    }
    lastPointerAt = now;
    pointer = { x: event.clientX, y: event.clientY };
    if (gazeAvailable && !reduced.matches) scheduleGaze();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', stopGaze);
  window.addEventListener('blur', stopGaze);
  reduced.addEventListener('change', scheduleGaze);

  function resetFounder() {
    reactionIndex = 0;
    hint.hidden = false;
    quoteReveal?.cancel();
    quote.replaceChildren(...openingQuote);
    fitFounderQuote();
    pile.clear();
    delete quote.dataset.side;
    impact?.cancel();
    impact = undefined;
    clearFounderImpact();
    resetGaze();
    stopGaze();
    hideHammer();
  }

  function updateLaunch(progress        ) {
    const ease = (value        , from        , to        ) => {
      const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
      return t * t * (3 - 2 * t);
    };
    const phase = (from        , to        ) => ease(progress, from, to);
    if (progress === 0 && previousLaunchProgress === 0) return;
    const quoteWasHidden = previousLaunchProgress >= .04;
    previousLaunchProgress = progress;
    if (progress < launchLock && suctionCommitted) {
      resetFounder();
      suctionCommitted = false;
    }

    const boarding = phase(.20, .37);

    const previousQuote = 1 - phase(.01, .04);
    const { stageHeight, size, characterHeight, headY, stageWidth, bankTravel } =
      launchGeometry ??= measureLaunch();
    const arrivalY = headY - (stageHeight / 2 - size * .136);
    // Hold near the boarding point until the cards have been collected.
    const bottomY = stageHeight * .56 + size / 2;
    const waitingY = stageHeight * .145 + size * .43;
    const runwayFraction = (at        ) => at <= boardingProgress
      ? at * boardingScroll / boardingProgress
      : boardingScroll + (at - boardingProgress) * (1 - boardingScroll) / (1 - boardingProgress);
    const liftStart = runwayFraction(suctionEnd);
    const liftFinish = runwayFraction(.49);
    function rocketPose(at        ) {
      const approach = ease(at, .08, .257);
      // Ease in scroll distance so the boarding-to-flight timing split cannot jerk the rocket.
      const lift = ease(runwayFraction(at), liftStart, liftFinish);
      const flight = ease(at, .40, 1);
      const boost = ease(at, .39, .50);
      const departure = ease(at, .953, 1);
      const receding = ease(at, .918, .977);
      const takeoffY = bottomY + (waitingY - bottomY) * approach + (arrivalY - waitingY) * lift;
      return {
        x: (ease(at, .43, .58) - ease(at, .61, .78)) * bankTravel,
        y: takeoffY - (flight * .075 + boost * .079 + departure * .17) * stageHeight,
        takeoffY, flight, boost, departure,
        scale: 1 - boost * .06 - flight * .24 - receding * .38,
        thrust: ease(at, .381, .448) * (1 - ease(at, .46, .57) * .55) + departure * .4,
      };
    }
    const { x, y, takeoffY, flight, boost, departure, scale, thrust } = rocketPose(progress);
    statementStyle('--launch-statement-opacity', String(phase(.417, .437) * (1 - phase(.565, .604))));
    statementStyle('--launch-line-1', String(phase(.417, .455)));
    statementStyle('--launch-line-2', String(phase(.445, .49)));
    statementStyle('--launch-line-3', String(phase(.478, .524)));
    launchStyle('--launch-active', String(progress > .08 ? 1 - phase(.975, 1) : 0));
    rocketStyle('--rocket-y', `${y}px`);
    rocketStyle('--rocket-x', `${x}px`);
    rocketStyle('--rocket-tilt', `${(phase(.43, .51) - phase(.53, .61) - phase(.63, .69) + phase(.73, .81)) * 3.5}deg`);
    rocketStyle('--rocket-scale', String(scale));
    starStyle('--launch-stars-y', `${flight * 94 + boost * 16 + departure * 14}svh`);
    const cloudTravel = phase(.365, 1);
    const skyHandoff = isHalo && transitionsToPortfolio ? phase(.926, .971) : 0;
    handoffStyle('--launch-sky-handoff', String(skyHandoff));
    const cloudOpacity = phase(.378, .46) * (1 - phase(.94, 1)) * (1 - skyHandoff);
    for (const cloudStyle of cloudStyles) {
      cloudStyle('--launch-cloud-opacity', String(cloudOpacity));
      cloudStyle('--launch-cloud-motion', cloudOpacity > 0 ? 'running' : 'paused');
      if (cloudOpacity > 0) {
        cloudStyle('--launch-cloud-y', `${cloudTravel * 112 + boost * 11}svh`);
        cloudStyle('--launch-cloud-drift', `${Math.sin(cloudTravel * Math.PI) * 4}vw`);
      }
    }
    const skyEntry = phase(.31, .38);
    skyStyle('--launch-sky-opacity', String(transitionsToPortfolio ? skyEntry : skyEntry * (1 - phase(.955, 1))));
    const skyDepth = isHalo ? phase(.31, .405) : .83 * phase(.31, .413) + .17 * phase(.39, 1);
    skyStyle('--launch-sky-depth', `${skyDepth * 100}%`);
    skyStyle('--launch-sky-purple', `${phase(.49, .65) * 100}%`);
    skyStyle('--launch-sky-green', `${(isHalo ? phase(.655, .735) : phase(.67, .84)) * 100}%`);
    skyStyle('--launch-sky-return', `${(haloCaptionStarts ? phase(.785, .812) : isHalo ? phase(.805, .853) : phase(.775, .855)) * 100}%`);
    haloStyle('--launch-halo', String(phase(.365, .413) * (1 - phase(.43, .56))));
    haloStyle('--launch-halo-size', String(.74 + phase(.365, .56) * .54));
    const starsOpacity = phase(.39, .48) * (1 - skyHandoff);
    starStyle('--launch-stars-opacity', String(starsOpacity));
    const starMotion = starsOpacity > 0 && progress < 1 ? 'running' : 'paused';
    starStyle('--launch-star-motion', starMotion);
    rocketStyle('--launch-star-motion', starMotion);
    rocketStyle('--rocket-glow', String(thrust));
    rocketStyle('--rocket-exhaust-length', String(.65 + thrust * .79));
    const plumeVisible = phase(.401, .455);
    trailStyles.forEach((puffStyle, index) => {
      if (!plumeVisible) {
        puffStyle('opacity', '0');
        return;
      }
      const age = (index + 1) / (trailStyles.length + 2);
      const earlier = rocketPose(progress - age * .095);
      const puffOpacity = plumeVisible * earlier.thrust * (1 - age) ** 1.25 * .62;
      puffStyle('opacity', String(puffOpacity));
      if (!puffOpacity) return;
      const puffX = earlier.x + Math.sin(index * 2.4) * age * size * .085;
      const puffY = stageHeight / 2 + earlier.y + earlier.scale * size * .34 + age * stageHeight * .23;
      puffStyle('--trail-x', `${puffX}px`);
      puffStyle('--trail-y', `${puffY}px`);
      puffStyle('--trail-width', `${size * (.08 + age * .31)}px`);
    });
    const founderScale = 1 - boarding * .62;
    const founderY = Math.max(0, takeoffY - arrivalY) * boarding * .36;
    // Use the opaque shoulder of the sprite, not the transparent image edge or nose.
    const hairTop = headY + founderY - characterHeight * .21 * founderScale;
    const hullShoulderY = stageHeight * .5 + y - size * scale * .18;
    const hullCover = hairTop - hullShoulderY;
    const coverMargin = stageHeight * .015;
    // Use the hull for the handoff on smaller layouts, but finish it before the first launch line settles.
    const founderHidden = Math.max(ease(hullCover, -coverMargin * .6, coverMargin), phase(.438, .447));
    const cockpit = Math.max(ease(hullCover, coverMargin, coverMargin * 3), phase(.447, .453));
    rocketStyle('--rocket-pilot', String(cockpit));
    founderStyle('--launch-founder-scale', String(founderScale));
    founderStyle('--launch-founder-y', `${founderY}px`);
    founderStyle('--launch-founder-opacity', String(1 - founderHidden));
    openingStyle('--launch-prior-quote', String(previousQuote));
    let captionFocus = 0;
    captions.forEach((captionStyle, index) => {
      const start = haloCaptionStarts?.[index] ?? firstCaption + captionInterval * index;
      const nextStart = haloCaptionStarts ? haloCaptionStarts[index + 1] ?? .99 : start + captionInterval;
      const exit = Math.min(nextStart, haloCaptionStarts ? .99 : .985);
      const slot = haloCaptionStarts ? (exit - start) / captionInterval : 1;
      const entered = phase(start, start + .033 * slot);
      const passed = phase(exit - .045 * slot, exit - .012 * slot);
      const focus = phase(start + .024 * slot, start + .044 * slot) * (1 - phase(exit - .040 * slot, exit - .012 * slot));
      captionFocus = Math.max(captionFocus, focus);
      captionStyle('--caption-reveal', String(entered));
      captionStyle('--caption-title', String(phase(start + .006 * slot, start + .032 * slot)));
      captionStyle('--caption-detail', String(phase(start + .030 * slot, start + .065 * slot)));
      captionStyle('--caption-passed', String(passed));
    });
    rocketStyle('--launch-focus-dim', String(1 - captionFocus * .28));
    const rocketBlur = captionFocus * 15;
    rocketStyle('--launch-rocket-blur', rocketBlur > .05 ? 'blur(' + rocketBlur.toFixed(2) + 'px)' : 'none');

    if (progress >= .04) pile.setActiveQuote();
    else if (quoteWasHidden && reactionIndex > 0) pile.setActiveQuote(quote, false);
    const locked = progress >= launchLock;
    if (locked !== character.inert) {
      if (locked) hideHammer();
      character.inert = locked;
    }
    if (suctionCommitted) return;
    if (progress >= suctionEnd) {
      // Also handles scroll jumps that skip the whole suction interval.
      pile.clear();
      suctionCommitted = true;
    } else if (progress >= suctionStart && pile.hasCards()) {
      pile.captureForRocket();
      const complete = pile.drawRocketSuction(progress, {
        x: stageWidth / 2 + x,
        y: Math.min(stageHeight - 22, stageHeight / 2 + y - size * .136 * scale),
      });
      if (complete) {
        pile.clear();
        suctionCommitted = true;
      }
    } else {
      pile.restoreFromRocket();
      if (locked) pile.syncHead([]);
    }
  }

  // Add scroll distance around the captions rather than stretching the takeoff.
  function captionAdjustedScroll(fraction        ) {
    if (!captionScrollExtra || fraction <= 0 || fraction >= 1) return fraction;
    const from = boardingScroll + (.55 - boardingProgress) * (1 - boardingScroll) / (1 - boardingProgress);
    const to = .985;
    const distance = fraction * (1 + captionScrollExtra);
    if (distance <= from) return distance;
    if (distance >= to + captionScrollExtra) return distance - captionScrollExtra;
    // Invert the smooth distance curve; both edges keep the original scroll speed.
    let low = from, high = to;
    for (let i = 0; i < 16; i++) {
      const middle = (low + high) / 2;
      const t = (middle - from) / (to - from);
      const stretched = middle + captionScrollExtra * t * t * (3 - 2 * t);
      if (stretched < distance) low = middle;
      else high = middle;
    }
    return (low + high) / 2;
  }

  function launchProgressFor(fraction        ) {
    return fraction <= boardingScroll
      ? fraction * boardingProgress / boardingScroll
      : boardingProgress + (fraction - boardingScroll) * (1 - boardingProgress) / (1 - boardingScroll);
  }

  function renderLaunch(now        ) {
    launchFrame = 0;
    // Two short, frame-rate-independent stages soften discrete wheel input and reversals.
    const dt = launchTimestamp ? Math.max(0, Math.min(24, now - launchTimestamp)) : 16;
    launchTimestamp = now;
    const mix = 1 - Math.exp(-dt / 37);
    launchLead += (launchTarget - launchLead) * mix;
    const renderStep = (launchLead - launchRendered) * mix;
    const liftMin = .17, liftMax = .34;
    const maxStep = dt * .00052;
    const next = launchRendered + renderStep;
    if (launchRendered < liftMin) launchRendered = Math.min(next, liftMin + maxStep);
    else if (launchRendered > liftMax) launchRendered = Math.max(next, liftMax - maxStep);
    else launchRendered += Math.max(-maxStep, Math.min(maxStep, renderStep));
    const settled = Math.max(Math.abs(launchTarget - launchRendered), Math.abs(launchTarget - launchLead)) < .00015;
    if (settled) launchLead = launchRendered = launchTarget;
    updateLaunch(launchProgressFor(launchRendered));
    launchGeometryDirty = false;
    if (!settled) launchFrame = requestAnimationFrame(renderLaunch);
    else launchTimestamp = 0;
  }

  let launchGeometry;
  let introGeometry;
  function measureLaunch() {
    const characterHeight = character.offsetHeight;
    return {
      stageHeight: stage.offsetHeight,
      size: rocket.offsetWidth,
      characterHeight,
      headY: character.offsetTop + characterHeight * .21,
      stageWidth: stage.clientWidth,
      bankTravel: Math.min(stage.offsetWidth * .022, 32),
    };
  }

  function measureIntro() {
    const distance = Math.max(1, section.offsetTop + parseFloat(getComputedStyle(section).paddingTop));
    return {
      distance,
      anchorY: intro.getBoundingClientRect().top + scrollY,
      launchStart: distance + launchPause.offsetHeight,
      runwayLength: Math.max(1, runway.offsetHeight),
    };
  }

  function invalidateSceneGeometry() {
    launchGeometry = introGeometry = undefined;
    launchGeometryDirty = true;
    scheduleIntro();
  }

  const [emptyRocket, pilotRocket] = rocket.querySelectorAll('img[data-launch-src]');
  let emptyDecoded = false;
  function warmRocketArt(travel, launchStart, runwayLength) {
    const viewport = window.innerHeight;
    const reducedMotion = reduced.matches;
    const lead = viewport * (reducedMotion ? .55 : 1.15);
    if (travel + lead < launchStart || travel >= launchStart + runwayLength + viewport) return;
    if (!emptyRocket.hasAttribute('src')) {
      emptyRocket.src = emptyRocket.dataset.launchSrc;
      // Give the first visible texture the connection first. Both versions use
      // the same full-resolution pixels, including transparent edges.
      emptyRocket.decode().catch(() => {}).then(() => {
        emptyDecoded = true;
        scheduleIntro();
      });
    }
    // A scroll jump may land straight in a later phase, or in the static
    // reduced-motion scene; request both immediately in those cases.
    if (!pilotRocket.hasAttribute('src') &&
        (emptyDecoded || reducedMotion && travel >= launchStart || travel >= launchStart + viewport * .2)) {
      pilotRocket.src = pilotRocket.dataset.launchSrc;
      pilotRocket.decode().catch(() => {});
    }
  }
  const impactArt = [...stage.querySelectorAll('img[data-impact-src]')];
  function warmArt(images, key) {
    for (const image of images) {
      if (!image.hasAttribute('src')) image.src = image.dataset[key];
    }
  }

  function updateIntro() {
    frame = 0;
    const { distance, anchorY, launchStart, runwayLength } = introGeometry ??= measureIntro();
    const travel = scrollY - anchorY;
    if (isHalo) {
      const rounding = reduced.matches ? 0 : Math.max(0, Math.min(1, (distance - travel) / 86));
      stageStyle('--halo-founder-rounding', String(rounding));
    }
    const scroll = travel / distance;
    warmRocketArt(travel, launchStart, runwayLength);
    if (travel + window.innerHeight * .8 >= distance &&
        travel < launchStart) warmArt(impactArt, 'impactSrc');
    const launchScroll = Math.min(1, Math.max(0, (travel - launchStart) / runwayLength));
    launchTarget = reduced.matches ? 0 : captionAdjustedScroll(launchScroll);
    const launchProgress = launchProgressFor(launchTarget);
    const offscreen = travel < distance - window.innerHeight || travel > launchStart + runwayLength + window.innerHeight;
    if (!launchInitialized || reduced.matches || offscreen) {
      const needsUpdate = !launchInitialized || launchGeometryDirty || launchRendered !== launchTarget;
      launchInitialized = true;
      if (launchFrame) cancelAnimationFrame(launchFrame);
      launchFrame = launchTimestamp = 0;
      launchLead = launchRendered = launchTarget;
      if (needsUpdate) updateLaunch(launchProgress);
      launchGeometryDirty = false;
    } else if (!launchFrame && (launchGeometryDirty || launchRendered !== launchTarget)) {
      launchFrame = requestAnimationFrame(renderLaunch);
    }
    const progress = reduced.matches ? 0 : Math.min(1, Math.max(0, scroll));
    const opacity = isHalo ? 1 : 1 - Math.min(1, Math.max(0, (progress - .18) / .56));
    // The halo scene has zero extra scroll travel. Updating an inherited
    // variable on its entire wrapper did not change any pixels.
    if (!isHalo) stageStyle('--founder-progress', String(progress));
    const openingOpacity = isHalo ? 1 : Math.min(1, Math.max(0, (scroll - .56) / .32));
    openingStyle('--founder-opening-opacity', String(openingOpacity));
    openingStyle('visibility', openingOpacity === 0 ? 'hidden' : 'visible');
    const founderVisible = travel + window.innerHeight > distance;
    if (reactionIndex > 0 && travel < previousTravel && (isHalo ? !founderVisible : scroll <= .18)) resetFounder();
    previousTravel = travel;
    gazeAvailable = (isHalo ? founderVisible : scroll >= .56) && launchProgress < launchLock;
    if (gazeAvailable) {
      if (travel >= distance - innerHeight * .52) warmGazeIndex();
      if (pointer && stage .contains(document.elementFromPoint(pointer.x, pointer.y))) updateHammerPosition(pointer.x, pointer.y);
      else if (!hammer.hidden) hideHammer();
    } else if (!hammer.hidden) hideHammer();
    scheduleGaze();
    heroStyle('--founder-intro-opacity', String(opacity));
    const heroCovered = isHalo && !reduced.matches && travel >= distance;
    hero.classList.toggle('is-intro-hidden', heroCovered || opacity === 0);
  }

  function scheduleIntro() {
    if (!frame) frame = requestAnimationFrame(updateIntro);
  }

  window.addEventListener('scroll', scheduleIntro, { passive: true });
  window.addEventListener('pageshow', invalidateSceneGeometry);
  window.addEventListener('resize', invalidateSceneGeometry, { passive: true });
  reduced.addEventListener('change', invalidateSceneGeometry);
  const sceneGeometry = new ResizeObserver(invalidateSceneGeometry);
  for (const element of [hero, section, stage, launchPause, runway, rocket, character]) sceneGeometry.observe(element);

  const hitCanvas = document.createElement('canvas');
  hitCanvas.width = hitCanvas.height = 3;
  const hitContext = hitCanvas.getContext('2d', { willReadFrequently: true });
  const poster = gaze.querySelector                  ('.founder-gaze-poster') ;
  const impactPoses = [...gaze.querySelectorAll                  ('.founder-gaze-impact')];
  let visibleImpact                              ;

  function clearFounderImpact() {
    if (visibleImpact) visibleImpact.hidden = true;
    visibleImpact = undefined;
    gaze.classList.remove('has-founder-impact');
  }

  const founderHeadTrack                             = [
    [0, 43, 44], [.5, 43.5, 44], [1.1, 46, 46.5], [1.34, 46.5, 48], [1.93, 48.5, 48.5],
    [2.52, 47.5, 47.5], [3.02, 50.5, 50], [3.45, 53, 53], [3.72, 55.5, 56], [4.08, 58, 56.5],
    [4.59, 54.5, 54], [5.02, 46, 45.5], [5.5, 34.5, 36], [5.9, 31.5, 33.5], [6.35, 33, 36],
    [6.65, 35.5, 37], [7.14, 43, 43.5], [7.48, 45.5, 45.5], [8, 42, 44],
  ];
  let lastHeadTime = 0;
  let headRenderCallback = 0;

  function updatePileHead(time        ) {
    lastHeadTime = time;
    if (visibleImpact) time = .5;
    if (!gazeAvailable || character.inert || reduced.matches) {
      pile.syncHead([]);
      return;
    }
    const bounds = stage .getBoundingClientRect();
    const figure = (visibleImpact ?? (gaze.classList.contains('has-gaze-video') ? gazeVideo : poster)).getBoundingClientRect();
    if (!figure.width || !figure.height) return;
    const i = founderHeadTrack.findIndex(([end]) => end > time);
    const [t0, hair0, face0] = founderHeadTrack[Math.max(0, i < 0 ? founderHeadTrack.length - 1 : i - 1)];
    const [t1, hair1, face1] = founderHeadTrack[i < 0 ? founderHeadTrack.length - 1 : i];
    const blend = t1 > t0 ? Math.max(0, Math.min(1, (time - t0) / (t1 - t0))) : 0;
    const unit = figure.width / 88;
    const down = Math.max(0, 1 - Math.abs(time - 5) / 1.65);
    const up = Math.max(0, 1 - Math.min(Math.abs(time - 1.9) / 1.2, Math.abs(time - 7.2) / .77));
    const x = figure.left - bounds.left, y = figure.top - bounds.top;
    pile.syncHead([
      { x: x + (hair0 + (hair1 - hair0) * blend) * unit, y: y + (29 - 3 * down + 3 * up) * unit, r: 19.5 * unit },
      { x: x + (face0 + (face1 - face0) * blend) * unit, y: y + (43 + 6 * down - 2 * up) * unit, r: 16.3 * unit },
    ]);
  }

  function watchHeadFrames() {
    if (!gazeVideo.requestVideoFrameCallback || headRenderCallback || !pile.hasCards()) return;
    headRenderCallback = gazeVideo.requestVideoFrameCallback((_now, frame) => {
      headRenderCallback = 0;
      if (pile.hasCards()) {
        updatePileHead(frame.mediaTime);
        watchHeadFrames();
      }
    });
  }

  gazeVideo.addEventListener('seeked', () => {
    if (pile.hasCards() && !gazeVideo.requestVideoFrameCallback) updatePileHead(gazeVideo.currentTime);
  });


  function updateHammerPosition(x, y) {
    if (!gazeAvailable || character.inert || !precisionPointer.matches || !handle.naturalWidth) return;
    const { area } = geometry();
    hammer.style.transform = `translate3d(${x - area.left}px, ${y - area.top}px, 0)`;
    if (hammer.hidden) {
      hammer.hidden = false;
      hammerSize = undefined;
    }
  }

  function showHammer(event) {
    if (event.pointerType !== 'mouse') return;
    pendingHammer = event;
    if (!hammerFrame) hammerFrame = requestAnimationFrame(() => {
      hammerFrame = 0;
      if (pendingHammer) updateHammerPosition(pendingHammer.clientX, pendingHammer.clientY);
      pendingHammer = undefined;
    });
  }

  function hideHammer() {
    if (hammerFrame) cancelAnimationFrame(hammerFrame);
    hammerFrame = 0;
    pendingHammer = undefined;
    hammer.hidden = true;
    swing?.cancel();
  }

  stage.addEventListener('pointerenter', showHammer);
  stage.addEventListener('pointermove', showHammer);
  stage.addEventListener('pointerleave', hideHammer);
  stage.addEventListener('pointercancel', hideHammer);
  window.addEventListener('blur', hideHammer);
  handle.addEventListener('load', () => {
    if (pointer && stage.contains(document.elementFromPoint(pointer.x, pointer.y))) updateHammerPosition(pointer.x, pointer.y);
  });

  function hammerSwing() {
    swing?.cancel();
    swing = handle.animate(reduced.matches ? [
      { opacity: 1 }, { opacity: .63, offset: .35 }, { opacity: 1 },
    ] : [
      { transform: 'rotate(0deg)' },
      { transform: 'translate(2px,-4px) rotate(9deg)', offset: .13 },
      { transform: 'translate(-4px,5px) rotate(-32deg)', offset: .37 },
      { transform: 'rotate(0deg)' },
    ], { duration: reduced.matches ? 120 : 235, easing: 'ease-out' });
  }

  function hitFigure(x        , y        ) {
    const source = visibleImpact ?? (gaze.classList.contains('has-gaze-video') && gazeVideo.readyState >= 2 ? gazeVideo : poster);
    const rect = source.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const u = (x - rect.left) / rect.width, v = (y - rect.top) / rect.height;
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
    const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
    if (hitContext && sw > 0 && sh > 0) {
      try {
        hitContext.clearRect(0, 0, 3, 3);
        hitContext.drawImage(source, u * sw - 1.5, v * sh - 1.5, 3, 3, 0, 0, 3, 3);
        const pixels = hitContext.getImageData(0, 0, 3, 3).data;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 128) return true;
        return false;
      } catch {
        // Geometry remains usable even if a browser disallows canvas sampling.
      }
    }
    const oval = (cx        , cy        , rx        , ry        ) => ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1;
    return oval(.5, .18, .245, .175) || oval(.5, .54, .24, .24) || oval(.5, .81, .21, .19);
  }

  function fitFounderQuote() {
    quote.style.removeProperty('font-size');
    const lines = [...quote.querySelectorAll(':scope > span, :scope > strong')];
    const font = parseFloat(getComputedStyle(quote).fontSize);
    const ratio = Math.min(1, ...lines.filter(line => line.scrollWidth > line.clientWidth).map(line => (line.clientWidth - 1) / line.scrollWidth));
    if (ratio > 0 && ratio < 1) quote.style.fontSize = font * ratio + 'px';
  }

  window.addEventListener('resize', fitFounderQuote);
  void document.fonts.ready.then(fitFounderQuote);

  function reactToHit() {
    updatePileHead(pile.hasCards() ? lastHeadTime : gazeVideo.currentTime);
    pile.drop(quote);
    watchHeadFrames();
    const reaction = hitQuotes[reactionIndex++ % hitQuotes.length];
    quote.dataset.side = reaction.side;
    const firstLine = document.createElement('span');
    firstLine.textContent = reaction.firstLine;
    const lastLine = document.createElement('strong');
    lastLine.textContent = reaction.lastLine;
    quote.replaceChildren(firstLine, ' ', lastLine);
    fitFounderQuote();
    hint.hidden = true;

    quoteReveal?.cancel();
    pile.setActiveQuote(quote);
    if (reduced.matches) return;
    quoteReveal = quote.animate([
      { opacity: 0, transform: 'translateY(12px) rotate(0deg) scale(.93)' },
      { opacity: 1, transform: 'rotate(var(--quote-angle))' },
    ], { duration: 225, easing: 'cubic-bezier(.17,.8,.35,1.15)' });
    impact?.cancel();
    clearFounderImpact();
    const pose = impactPoses[(reactionIndex - 1) % impactPoses.length];
    const toward = reactionIndex % 2 ? -1 : 1;
    if (pose?.naturalWidth) {
      visibleImpact = pose;
      pose.hidden = false;
      gaze.classList.add('has-founder-impact');
      if (pile.hasCards()) updatePileHead(.5);
    }
    const hit = gaze.animate([
      { transform: 'translate(0,0) rotate(0deg) scale(1)' },
      { transform: 'translate(' + toward * 6 + 'px,5px) rotate(' + toward * 2.7 + 'deg) scale(.989,.963)', offset: .19 },
      { transform: 'translate(' + toward * -2 + 'px,-1px) rotate(' + toward * -.7 + 'deg) scale(1.005,1.006)', offset: .68 },
      { transform: 'translate(0,0) rotate(0deg) scale(1)' },
    ], { duration: 225, easing: 'cubic-bezier(.15,.68,.26,1)' });
    impact = hit;
    hit.onfinish = () => {
      if (impact !== hit) return;
      impact = undefined;
      clearFounderImpact();
      scheduleGaze();
    };
  }

  stage.addEventListener('click', event => {
    if (!gazeAvailable || character.inert || event.button !== 0 || event.defaultPrevented) return;
    const control = (event.target           ).closest('a, button, input, select, textarea');
    if (control && control !== character) return;
    if (event.detail === 0) {
      if (control === character) reactToHit();
      return;
    }
    if (!hammer.hidden) {
      updateHammerPosition(event.clientX, event.clientY);
      hammerSwing();
    }
    if (hitFigure(event.clientX, event.clientY)) reactToHit();
  });
  updateIntro();
}
