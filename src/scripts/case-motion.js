/** A single playback controller, shared by all three animated case studies. */
document.querySelectorAll('dialog[data-project-tone]').forEach(panel => {
  const tone = panel.dataset.projectTone;
  const stage = panel.querySelector('[data-mobius-stage]');
  const cards = [...stage.querySelectorAll('.mobius-card')];
  if (!cards.some(card => card.dataset.motion)) return;
  const toggle = panel.querySelector('[data-' + tone + '-expand]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active, generation = 0, pending, request, art, objectURL;

  function clearMotion() {
    generation++;
    clearTimeout(pending);
    request?.abort();
    request = undefined;
    art?.parentElement?.removeAttribute('data-' + tone + '-playing');
    art?.remove();
    art = undefined;
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = undefined;
  }

  async function play(card, version) {
    if (!panel.open || reduced.matches || version !== generation) return;
    let url;
    try {
      const controller = new AbortController();
      request = controller;
      const response = await fetch(card.dataset.motion, { signal: controller.signal });
      if (!response.ok) return;
      const blob = new Blob([await response.blob()], { type: 'image/svg+xml' });
      if (version !== generation) return;
      url = URL.createObjectURL(blob);
      const thumb = new Image();
      thumb.src = url;
      await thumb.decode();
      if (version !== generation || !panel.open || reduced.matches) return;
      thumb.className = tone === 'partiya' ? 'partiya-motion' : tone + '-art';
      const layer = tone === 'partiya' ? thumb : document.createElement('span');
      layer.className = thumb.className;
      layer.setAttribute('aria-hidden', 'true');
      if (layer === thumb) {
        thumb.alt = '';
        thumb.draggable = false;
      } else {
        layer.style.backgroundImage = 'url("' + url + '")';
        card.setAttribute('data-' + tone + '-playing', '');
      }
      card.append(layer);
      art = layer;
      objectURL = url;
      url = undefined;
    } catch {
      // The unanimated poster remains visible when playback is interrupted.
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }

  function sync() {
    const next = panel.open ? cards.find(card => card.getAttribute('aria-hidden') === 'false') : undefined;
    if (next === active) return;
    clearMotion();
    active = next;
    if (!next) return;
    const title = next.getAttribute('data-' + tone + '-title');
    const poster = next.querySelector('img');
    if (title && poster) poster.alt = title;
    const version = generation;
    if (!reduced.matches) pending = setTimeout(() => play(next, version), tone === 'partiya' ? 70 : 0);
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
