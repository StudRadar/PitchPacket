const header = document.querySelector('[data-header]');
const menu = header.querySelector('.menu-toggle');
const drawer = document.getElementById('main-nav');
const drawerSheet = drawer.querySelector('.pitch-drawer-sheet');
const hero = document.querySelector('.hero');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hoverMenu = matchMedia('(hover: hover) and (pointer: fine)');
let suppressHoverUntil = 0;
function closeMenu() {
  suppressHoverUntil = performance.now() + 430;
  menu.setAttribute('aria-expanded', 'false');
  if (drawer.open) drawer.close();
}
function openMenu(event) {
  if (drawer.open || !header.hasAttribute('data-header-compact')
      || document.querySelector('dialog[open]')) return;
  drawer.toggleAttribute('data-pointer-open', event.type === 'pointerenter' || event.detail > 0);
  drawer.showModal();
  menu.setAttribute('aria-expanded', 'true');
}
menu.addEventListener('pointerenter', event => {
  if (hoverMenu.matches && event.pointerType === 'mouse'
      && performance.now() > suppressHoverUntil) openMenu(event);
});
menu.addEventListener('click', openMenu);
drawerSheet.addEventListener('pointerleave', event => {
  if (drawer.open && hoverMenu.matches && event.pointerType === 'mouse') closeMenu();
});
drawer.addEventListener('keydown', () => drawer.removeAttribute('data-pointer-open'));
drawer.addEventListener('cancel', event => { event.preventDefault(); closeMenu(); });
drawer.addEventListener('click', event => {
  if (event.target === drawer || event.target.closest('.pitch-drawer-links a, [data-contact-trigger]')) closeMenu();
}, { capture: true });
drawer.addEventListener('close', () => {
  if (!drawer.open) menu.setAttribute('aria-expanded', 'false');
});
let headerFrame = 0;
let compact = false;
let heroHeight = hero.offsetHeight;
const sky = hero.querySelector('.halo-stage');
let skyHeight = sky?.offsetHeight ?? heroHeight;
function syncHeader() {
  headerFrame = 0;
  // Do not show the burger while the initial screen is still the viewport.
  const next = scrollY >= Math.max(100, heroHeight - 80);
  if (!next && compact && drawer.open) closeMenu();
  compact = next;
  header.toggleAttribute('data-header-compact', compact);
  const onSky = !compact && scrollY < skyHeight - 52;
  header.toggleAttribute('data-halo-sky-header', onSky);
  header.toggleAttribute('data-header-on-paper', !compact && !onSky);
}
const queueHeader = () => { if (!headerFrame) headerFrame = requestAnimationFrame(syncHeader); };
window.addEventListener('scroll', queueHeader, { passive: true });
const headerGeometry = new ResizeObserver(entries => {
  // The hero sky resizes every frame during the intro. Reuse dimensions
  // already delivered by the observer and only update if a threshold moved
  // past the current viewport, rather than scheduling redundant header work.
  for (const entry of entries) {
    const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
    if (entry.target === hero) heroHeight = Math.round(height);
    else if (entry.target === sky) skyHeight = Math.round(height);
  }
  if (!sky) skyHeight = heroHeight;
  const y = window.scrollY;
  const nextCompact = y >= Math.max(100, heroHeight - 80);
  const nextOnSky = !nextCompact && y < skyHeight - 52;
  if (nextCompact !== compact || nextOnSky !== header.hasAttribute('data-halo-sky-header')) queueHeader();
});
headerGeometry.observe(hero);
if (sky) headerGeometry.observe(sky);
syncHeader();

function enableMagneticButtons() {
  const fine = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const selector = '.button, .pp-price-cta, .entry-feedback-submit, .pitch-social';
  let active, bounds, frame = 0, x, y;
  function reset() {
    active?.style.removeProperty('--button-magnet-x');
    active?.style.removeProperty('--button-magnet-y');
    active = bounds = null;
  }
  document.addEventListener('pointermove', event => {
    if (!fine.matches || event.pointerType !== 'mouse') return;
    x = event.clientX; y = event.clientY;
    const target = event.target.closest(selector);
    if (target && active !== target) {
      reset();
      active = target;
      bounds = active.getBoundingClientRect();
    }
    if (!active) return;
    if (!target && (x < bounds.left - 6 || x > bounds.right + 6
      || y < bounds.top - 6 || y > bounds.bottom + 6)) { reset(); return; }
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!active) return;
      const clamp = value => Math.max(-2.6, Math.min(2.6, value));
      active.style.setProperty('--button-magnet-x', clamp((x - (bounds.left + bounds.right) / 2) * .065).toFixed(2) + 'px');
      active.style.setProperty('--button-magnet-y', clamp((y - (bounds.top + bounds.bottom) / 2) * .09).toFixed(2) + 'px');
    });
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('scroll', reset, { passive: true });
  window.addEventListener('resize', reset);
  fine.addEventListener('change', reset);
}
enableMagneticButtons();

if (hero.matches('.hero--halo, .hero--tunnel')) enableWheelSmoothing(hero.matches('.hero--halo'));
enableHeroTrail(hero, reduced);
enableFounder(reduced);
enablePortfolio(reduced);
enableHeroHeadline(hero, reduced);
enableTiltedSlides(hero, reduced);
enableServiceDeal(reduced);

const industrySection = document.getElementById("industries");
const industryDialog = industrySection?.querySelector("dialog");
const industryTitle = industryDialog?.querySelector("h3");
const industryNote = industryDialog?.querySelector("p");
if (industrySection && industryDialog && industryTitle && industryNote) {
  industrySection.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    const card = event.target.closest                   (".startup-industry-card");
    if (!card || industryDialog.open) return;
    industryTitle.textContent = card.querySelector("span")?.textContent ?? "";
    industryNote.textContent = card.dataset.industryNote ?? "";
    industryDialog.showModal();
  });
}
