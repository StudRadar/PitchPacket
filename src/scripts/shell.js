const header = document.querySelector             ('[data-header]') ;
const menu = document.querySelector                   ('.menu-toggle') ;
const nav = document.getElementById('main-nav') ;
const hero = document.querySelector             ('.hero') ;
const dialogTitle = document.getElementById('dialog-title') ;
const dialog = dialogTitle.closest                   ('dialog') ;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

menu.addEventListener('click', () => menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') === 'false')));
document.addEventListener('click', event => {
  const target = event.target           ;
  if (!header.contains(target) || target.closest('a')) menu.setAttribute('aria-expanded', 'false');
  const link = target.closest                   ('[data-planned]');
  if (!link || document.querySelector(link.hash)) return;
  event.preventDefault();
  dialogTitle.textContent = link.textContent;
  dialog.showModal();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

const haloHeader = header.hasAttribute('data-halo-header');
let last = scrollY;
function updateHeader(position        ) {
  if (Math.abs(position - last) < 3 && position > 80) return;
  if (menu.getAttribute('aria-expanded') !== 'true') {
    header.classList.toggle('is-hidden', position > 100 && position > last);
  }
  last = position;
}

if (haloHeader) {
  const actionRow = header.querySelector('.pitch-header-actions') ;
  const orderButton = actionRow.querySelector('.button--header') ;
  const soundButton = header.querySelector('.pitch-sound-toggle');
  let frame = 0;
  let compact                     ;
  const syncHaloHeader = () => {
    frame = 0;
    const compactNow = scrollY > 88;
    if (compactNow !== compact) {
      compact = compactNow;
      header.toggleAttribute('data-header-compact', compactNow);
      if (soundButton) {
        if (compactNow) nav.append(soundButton);
        else actionRow.insertBefore(soundButton, orderButton);
      }
    }
    header.toggleAttribute('data-halo-sky-header', !compactNow);
  };
  const queueHaloHeader = () => { if (!frame) frame = requestAnimationFrame(syncHaloHeader); };
  window.addEventListener('scroll', queueHaloHeader, { passive: true });
  window.addEventListener('resize', queueHaloHeader);
  syncHaloHeader();
} else {
  window.addEventListener('scroll', () => updateHeader(scrollY), { passive: true });
}
if (hero.matches('.hero--halo, .hero--tunnel')) enableWheelSmoothing(hero.matches('.hero--halo'));
enableHeroTrail(hero, reduced);
enablePitchSound();
enableFounder(reduced);
enablePortfolio(reduced);
enableHeroHeadline(hero, reduced);
enableTiltedSlides(hero, reduced);
enableServiceDeal(reduced);
enableDeckAssembly(reduced);
enableStageTabs(reduced);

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
