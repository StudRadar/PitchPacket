function enableDeckAssembly(reduced                ) {
  const board = document.querySelector             ('.deck-board');
  if (!board) return;
  let pending = false;

  function draw() {
    pending = false;
    if (!board || reduced.matches) return;
    const top = board.getBoundingClientRect().top;
    const progress = Math.max(0, Math.min(1, (innerHeight * .99 - top) / (innerHeight * .53)));
    board.style.setProperty('--pack', (progress * progress * (3 - 2 * progress)).toFixed(4));
  }

  function schedule() {
    if (pending || reduced.matches) return;
    pending = true;
    requestAnimationFrame(draw);
  }

  function updatePreference() {
    board?.classList.toggle('is-scrubbing', !reduced.matches);
    draw();
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reduced.addEventListener('change', updatePreference);
  updatePreference();
}

function enableStageTabs(reduced                ) {
  const list = document.querySelector             ('.stage-tabs');
  if (!list) return;
  const tabs = [...list.querySelectorAll                   ('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls') ) );
  const descriptions = [...document.querySelectorAll             ('[data-stage-description]')];

  function select(index        ) {
    if (tabs[index].getAttribute('aria-selected') === 'true') return;
    tabs.forEach((tab, current) => {
      const selected = index === current;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[current].hidden = !selected;
      descriptions[current].hidden = !selected;
    });
    if (!reduced.matches) {
      panels[index].animate([{ opacity: .36, transform: 'translateY(10px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 330, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      const destinations                         = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (!Object.hasOwn(destinations, event.key)) return;
      event.preventDefault();
      const next = destinations[event.key];
      select(next);
      tabs[next].focus();
    });
  });
}

function enableServiceDeal(reduced                ) {
  document.querySelectorAll('.services').forEach(section => {
    const stage = section?.querySelector             ('.services-stage');
    if (!section || !stage) return;
    const cards = [...stage.querySelectorAll             ('.service-card')];
    const wide = matchMedia('(min-width: 860px) and (min-height: 520px)');
    const clamp = (value        ) => Math.min(1, Math.max(0, value));
    let scheduled = 0;
    let last = -1;

    function draw() {
      scheduled = 0;
      if (!section || !stage || !wide.matches || reduced.matches) return;
      const approach = innerHeight * .42;
      const distance = section.offsetHeight - stage.offsetHeight + approach;
      const progress = clamp((approach - section.getBoundingClientRect().top) / distance);
      if (progress === last) return;
      last = progress;
      let glow = 0;
      cards.forEach((card, index) => {
        const phase = clamp((progress - index * .24) / .48);
        const remaining = (1 - phase) ** 2.15;
        card.style.setProperty('--remaining', remaining.toFixed(4));
        card.style.setProperty('--arrival', clamp(phase * 5).toFixed(4));
        glow += phase;
      });
      stage.style.setProperty('--light', String(glow / cards.length));
    }

    function schedule() {
      if (!scheduled && wide.matches && !reduced.matches) scheduled = requestAnimationFrame(draw);
    }

    function setPreference() {
      section?.toggleAttribute('data-dealing', wide.matches && !reduced.matches);
      last = -1;
      schedule();
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    wide.addEventListener('change', setPreference);
    reduced.addEventListener('change', setPreference);
    setPreference();
  });
}
