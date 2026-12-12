/** A single playback controller, shared by all three animated case studies. */
document.querySelectorAll('dialog[data-project-tone]').forEach(panel => {
  const tone = panel.dataset.projectTone;
  const stage = panel.querySelector('[data-mobius-stage]');
  const cards = [...stage.querySelectorAll('.mobius-card')];
  if (!cards.some(card => card.dataset.motion)) return;
  const toggle = panel.querySelector('[data-' + tone + '-expand]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active, generation = 0, pending, art, objectURL;
  const assets = new Map();

  function clearMotion() {
    generation++;
    clearTimeout(pending);
    active?.removeAttribute('data-case-motion');
    art?.remove();
    art = undefined;
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = undefined;
  }

  function discardExcept(keep) {
    for (const [card, job] of assets) {
      if (keep.has(card)) continue;
      job.controller.abort();
      assets.delete(card);
    }
  }

  function loadMotion(card) {
    if (!card?.dataset.motion) return Promise.resolve(null);
    const existing = assets.get(card);
    if (existing) return existing.promise;
    const controller = new AbortController();
    const job = { controller };
    job.promise = (async () => {
      try {
        const response = await fetch(card.dataset.motion, { signal: controller.signal });
        if (!response.ok) return null;
        const blob = await response.blob();
        return blob.type === 'image/svg+xml' ? blob : blob.slice(0, blob.size, 'image/svg+xml');
      } catch {
        return null;
      }
    })();
    assets.set(card, job);
    void job.promise.then(blob => { if (!blob && assets.get(card) === job) assets.delete(card); });
    return job.promise;
  }

  function nearby(card) {
    const i = cards.indexOf(card);
    return [cards[(i + 1) % cards.length], cards[(i + cards.length - 1) % cards.length]];
  }

  async function play(card, version, neighbors) {
    let url;
    const isCurrent = () => version === generation && panel.open && !reduced.matches;
    try {
      const blob = await loadMotion(card);
      if (!isCurrent()) return;
      if (!blob) {
        card.removeAttribute('data-case-motion');
        return;
      }
      url = URL.createObjectURL(blob);
      const layer = new Image();
      layer.className = 'case-motion-art';
      layer.alt = '';
      layer.draggable = false;
      layer.setAttribute('aria-hidden', 'true');
      layer.src = url;
      await layer.decode();
      if (!isCurrent()) return;
      card.append(layer);
      art = layer;
      objectURL = url;
      url = undefined;
      card.setAttribute('data-case-motion', 'playing');
    } catch {
      if (isCurrent()) card.removeAttribute('data-case-motion');
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (isCurrent()) {
        clearTimeout(pending);
        // Keep only nearby slides warm, so fast changes do not download an entire deck.
        for (const neighbor of neighbors) if (neighbor !== card) void loadMotion(neighbor);
      }
    }
  }

  function sync() {
    const next = panel.open ? cards.find(card => card.getAttribute('aria-hidden') === 'false') : undefined;
    if (next === active) return;
    clearMotion();
    active = next;
    if (!next || reduced.matches || !next.dataset.motion) {
      discardExcept(new Set());
      return;
    }
    const title = next.getAttribute('data-' + tone + '-title');
    const poster = next.querySelector('img');
    if (title && poster) poster.alt = title;
    const neighbors = nearby(next);
    discardExcept(new Set([next, ...neighbors]));
    // This observer runs before paint. Never paint the final poster in the selected slot
    // while the first frame of the animation is being prepared.
    next.setAttribute('data-case-motion', 'waiting');
    const version = generation;
    pending = setTimeout(() => {
      if (version !== generation) return;
      clearMotion();
      discardExcept(new Set(neighbors));
    }, 3500);
    void play(next, version, neighbors);
  }

  const activeChanges = new MutationObserver(sync);
  const visibility = new MutationObserver(() => {
    if (panel.open) activeChanges.observe(stage, {subtree:true, attributes:true, attributeFilter:['aria-hidden']});
    else {
      activeChanges.disconnect();
      setExpanded(false);
    }
    sync();
  });
  visibility.observe(panel, {attributes:true, attributeFilter:['open']});
  reduced.addEventListener('change', () => { clearMotion(); active = undefined; sync(); });

  function setExpanded(on) {
    const label = on ? 'Вернуть карусель' : 'Развернуть слайд';
    panel.toggleAttribute('data-' + tone + '-expanded', on);
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
  }
  toggle?.addEventListener('click', () => setExpanded(toggle.getAttribute('aria-pressed') !== 'true'));
  panel.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'f' && !(event.ctrlKey || event.metaKey || event.altKey)) {
      event.preventDefault();
      setExpanded(toggle?.getAttribute('aria-pressed') !== 'true');
    }
  });
});
