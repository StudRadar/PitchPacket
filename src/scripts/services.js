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
