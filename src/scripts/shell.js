const header = document.querySelector('[data-header]');
const menu = header.querySelector('.menu-toggle');
const nav = document.getElementById('main-nav');
const hero = document.querySelector('.hero');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hoverMenu = matchMedia('(hover: hover) and (pointer: fine)');
let pinned = false;
let menuTimer = 0;
const menuOpen = () => menu.getAttribute('aria-expanded') === 'true';
function setMenu(open) {
  clearTimeout(menuTimer);
  if (!open) pinned = false;
  menu.setAttribute('aria-expanded', String(open));
}
function closeAfterLeave(event) {
  if (!hoverMenu.matches || event.pointerType !== 'mouse' || pinned
    || nav.contains(event.relatedTarget) || menu.contains(event.relatedTarget)) return;
  clearTimeout(menuTimer);
  menuTimer = setTimeout(() => {
    if (!nav.contains(document.activeElement)) setMenu(false);
  }, 190);
}
menu.addEventListener('pointerenter', event => {
  if (hoverMenu.matches && event.pointerType === 'mouse') setMenu(true);
});
menu.addEventListener('pointerleave', closeAfterLeave);
nav.addEventListener('pointerenter', () => clearTimeout(menuTimer));
nav.addEventListener('pointerleave', closeAfterLeave);
menu.addEventListener('click', event => {
  if (hoverMenu.matches && event.detail && menuOpen() && !pinned) {
    pinned = true;
    return;
  }
  setMenu(!menuOpen());
  pinned = menuOpen();
});
document.addEventListener('click', event => {
  if (menuOpen() && (!header.contains(event.target) || event.target.closest('nav :is(a,button)'))) setMenu(false);
});
document.addEventListener('focusin', event => {
  if (menuOpen() && !nav.contains(event.target) && event.target !== menu) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuOpen()) {
    setMenu(false);
    menu.focus();
  }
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
  if (!next && compact) setMenu(false);
  compact = next;
  header.toggleAttribute('data-header-compact', compact);
  const onSky = !compact && scrollY < skyHeight - 52;
  header.toggleAttribute('data-halo-sky-header', onSky);
  header.toggleAttribute('data-header-on-paper', !compact && !onSky);
}
const queueHeader = () => { if (!headerFrame) headerFrame = requestAnimationFrame(syncHeader); };
window.addEventListener('scroll', queueHeader, { passive: true });
const headerGeometry = new ResizeObserver(() => {
  heroHeight = hero.offsetHeight;
  skyHeight = sky?.offsetHeight ?? heroHeight;
  queueHeader();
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
