import React from 'react'
import './styles.css'

const plans = [
  {
    name: 'Редизайн',
    description: 'Презентация готова, нужен сильный дизайн',
    action: 'Обсудить редизайн',
    features: ['Разрабатываем единый стиль слайдов', 'Превращаем таблицы и схемы в понятные графики', 'Верстаем все слайды', 'Отдаём файл и PDF'],
    input: 'готовые тексты и цифры',
    exclusion: 'правки структуры и текстов'
  },
  {
    name: 'Дизайн + логика',
    recommended: true,
    description: 'Есть черновик, но мысль теряется',
    action: 'Обсудить дизайн и логику',
    features: ['Всё из тарифа «Редизайн»', 'Пересобираем структуру: что за чем показывать', 'Выстраиваем аргументы и сокращаем текст', 'Находим цифры, которые подтверждают вашу мысль'],
    input: 'черновик и ответы на вопросы о проекте'
  },
  {
    name: 'С нуля до выступления',
    description: 'Презентации ещё нет',
    action: 'Обсудить презентацию с нуля',
    features: ['Всё из тарифа «Дизайн + логика»', 'Разбираемся в продукте на созвоне', 'Пишем тексты слайдов', 'Репетируем питч и укладываем выступление в регламент'],
    input: '1–2 созвона и материалы о проекте'
  }
]
const extras = ['Срочная сдача', 'Версия на английском', 'Анимация слайдов', 'Адаптация под другой фонд или аудиторию', 'Шаблон для самостоятельных правок']

function Check(){return <span className="check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m20 6-11 11-5-5"/></svg></span>}

function discuss(name) {
  const dialog = document.getElementById('entry-feedback')
  const stage = dialog.querySelector('.entry-feedback-stage')
  stage.hidden = false
  stage.textContent = name
  dialog.querySelector('.entry-feedback-status').textContent = ''
  dialog.querySelector('.entry-feedback-copy').hidden = true
  dialog.showModal()
}

export default function App() {
  return <div className="pricing-frame"><section className="pricing" aria-labelledby="pricing-title">
    <div className="container">
      <header>
        <span className="badge">Стоимость</span>
        <h2 id="pricing-title">Сколько это стоит</h2>
        <p className="intro">Выберите вариант по тому, что у вас уже есть. Точную цену назовём после короткого брифа.</p>
      </header>
      <div className="plans">
        {plans.map((plan,i) => <article className={'plan plan-'+i} key={plan.name}>
          <div className="plan-title"><span>{plan.name}</span>{plan.recommended && <span className="badge">Рекомендуем</span>}</div>
          <p className="description">{plan.description}</p>
          <div className="price-line"><span className="price">[[от N ₽]]</span></div>
          <p className="note">Срок: [[от N дней]]</p>
          <button type="button" className={'action '+(plan.recommended?'primary':'')} onClick={()=>discuss(plan.name)}>{plan.action}</button>
          <ul aria-label="Что делаем">{plan.features.map(feature=><li key={feature}><Check/><span>{feature}</span></li>)}</ul>
          <div className="requirements">
            <p className="note"><strong>От вас:</strong> {plan.input}</p>
            {plan.exclusion && <p className="note"><strong>Не входит:</strong> {plan.exclusion}</p>}
          </div>
        </article>)}
      </div>
      <div className="details">
        <article className="plan plan-2">
          <div className="plan-title">Дополнительно <span className="badge">По запросу</span></div>
          <ul>{extras.map(item=><li key={item}><Check/><span>{item}</span></li>)}</ul>
        </article>
        <article className="plan">
          <div className="plan-title">Что влияет на цену</div>
          <p className="description">Количество слайдов, срочность, объём инфографики и анимации.</p>
          <p className="note">Точную цену и срок назовём после брифа, обычно в течение [[N часов]]. Бриф бесплатный.</p>
        </article>
      </div>
    </div>
  </section></div>
}
