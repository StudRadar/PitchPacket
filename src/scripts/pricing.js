(() => {
  const section = document.getElementById('pricing');
  const bar = section?.querySelector('[data-pricing-tabs]');
  const panel = section?.querySelector('[data-pricing-panel]');
  if (!bar || !panel) return;
  const tabs = [...bar.querySelectorAll('[role="tab"]')];
  const title = section.querySelector('#pp-price-3');
  const delivery = section.querySelector('[data-pricing-delivery]');
  const descriptions = [...section.querySelectorAll('[data-pricing-description]')];
  const buttons = [...section.querySelectorAll('[data-contact-stage]')];
  if (tabs.length !== 2 || !title || !delivery || descriptions.length !== 3 || buttons.length !== 3) return;
  const initial = {
    title:title.textContent, delivery:delivery.textContent,
    descriptions:descriptions.map(item=>item.textContent), labels:buttons.map(button=>button.dataset.contactStage)
  };
  const sending = {
    title:'С нуля для отправки',
    delivery:'Готовим PDF, который можно понять без докладчика',
    descriptions:['Слайды готовы, нужно аккуратно оформить их для отправки',
      'Есть черновик, добавим контекст, чтобы слайды поняли без вас',
      'Соберём презентацию, которую можно отправить перед встречей или после неё'],
    labels:[initial.labels[0],initial.labels[1],'С нуля для отправки']
  };
  function select(index, focus = false) {
    const tab = tabs[index], mode = tab.dataset.pricingMode;
    const copy = mode === 'send' ? sending : initial;
    tabs.forEach((item, position) => {
      item.setAttribute('aria-selected', String(position === index));
      item.tabIndex = position === index ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', tab.id);
    title.textContent = copy.title;
    delivery.textContent = copy.delivery;
    descriptions.forEach((item,i)=>{ item.textContent = copy.descriptions[i]; });
    buttons.forEach((button,i)=>{ button.dataset.contactStage = copy.labels[i] + ' · ' + tab.textContent; });
    if (focus) tab.focus();
  }
  bar.addEventListener('click', event => {
    const index = tabs.indexOf(event.target.closest('[role="tab"]'));
    if (index !== -1) select(index);
  });
  bar.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index === -1) return;
    let next;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') next = (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    else return;
    event.preventDefault();
    select(next, true);
  });
  panel.setAttribute('role','tabpanel');
  select(0);
  bar.hidden = false;
})();
