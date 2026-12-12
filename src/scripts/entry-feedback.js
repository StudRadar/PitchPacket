(() => {
  const section = document.querySelector('#start.entry-scenarios');
  const dialog = document.getElementById('entry-feedback');
  if (!section || !dialog || typeof dialog.showModal !== 'function') return;
  const form = dialog.querySelector('form');
  const stage = dialog.querySelector('.entry-feedback-stage');
  const status = dialog.querySelector('.entry-feedback-status');
  const copy = dialog.querySelector('.entry-feedback-copy');
  const contactField = form.elements.namedItem('contact');
  const defaultContactHint = contactField.placeholder;
  function openForm(stageName = '', channel = '') {
    if (dialog.open) return;
    stage.textContent = stageName;
    stage.hidden = !stageName;
    status.textContent = '';
    copy.hidden = true;
    contactField.placeholder = channel === 'Telegram' ? '@имя_в_Telegram' : channel === 'MAX' ? 'Ссылка на ваш профиль в MAX' : defaultContactHint;
    dialog.showModal();
    if (channel) contactField.focus();
  }
  section.addEventListener('click', event => {
    const trigger = event.target.closest('.entry-card-trigger');
    if (!trigger || +getComputedStyle(trigger.parentElement).opacity < .8) return;
    openForm(trigger.parentElement.querySelector('h3').textContent);
  });
  document.querySelectorAll('[data-contact-trigger]').forEach(trigger => {
    trigger.addEventListener('click', event => {
      event.preventDefault();
      openForm(trigger.dataset.contactStage || '', trigger.dataset.contactChannel || '');
    });
  });
  const enableCards = () => {
    section.querySelectorAll('.entry-card-trigger').forEach(trigger => {
      trigger.disabled = +getComputedStyle(trigger.parentElement).opacity < .8;
    });
  };
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; enableCards(); });
  };
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  const observer = new MutationObserver(schedule);
  observer.observe(section, {attributes:true, attributeFilter:['data-dealing'], subtree:false});
  section.querySelectorAll('.service-card').forEach(card => observer.observe(card, {attributes:true, attributeFilter:['style']}));
  schedule();
  dialog.querySelector('.entry-feedback-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const contact = String(data.get('contact') || '').trim();
    const task = String(data.get('task') || '').trim();
    if (!contact || !task) { status.textContent = 'Укажите контакт и пару слов о задаче.'; return; }
    copy.value = [stage.textContent && 'Этап: ' + stage.textContent, name && 'Имя: ' + name, 'Контакт: ' + contact, '', task].filter((line,i) => line || i === 3).join(String.fromCharCode(10));
    try {
      await navigator.clipboard.writeText(copy.value);
      copy.hidden = true;
      status.textContent = 'Заявка скопирована.';
    } catch {
      copy.hidden = false;
      copy.focus();
      copy.select();
      status.textContent = 'Текст выделен. Нажмите Ctrl+C или ⌘C, чтобы скопировать.';
    }
  });
})();
