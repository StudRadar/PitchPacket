"""Local end-to-end checks; no publication or form submission to a third party."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json,os,sys
report={}
origin='http://127.0.0.1:'+os.getenv('PORT','6081')
chromium=os.environ.get('CHROMIUM_BIN')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=chromium,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for mobile in [False,True]:
  context=b.new_context(viewport={'width':390 if mobile else 1440,'height':844 if mobile else 900},is_mobile=mobile,has_touch=mobile,reduced_motion='reduce',permissions=['clipboard-read','clipboard-write'])
  p=context.new_page()
  errors=[]; request=[]; errors_http=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.on('request',lambda r:request.append(r.url))
  p.on('response', lambda r:errors_http.append((r.status,r.url)) if r.url.startswith(origin) and r.status>=400 else None)
  p.goto(origin+'/', wait_until='domcontentloaded')
  p.wait_for_timeout(700)
  assert len([r for r in request if '/assets/cases/' in r])==0
  assert p.evaluate('document.documentElement.scrollWidth===innerWidth')
  assert p.locator('section').count()==10
  # Compact navigation survives scroll and Escape.
  menu=p.locator('.menu-toggle')
  expect(menu).to_be_hidden()
  p.evaluate("scrollTo(0,document.querySelector('.hero').offsetHeight+5)")
  expect(menu).to_be_visible()
  if mobile: menu.tap()
  else:
   point=menu.bounding_box()
   p.mouse.move(point['x']+point['width']/2,point['y']+point['height']/2)
  expect(p.locator('.pitch-drawer')).to_have_attribute('open','')
  expect(menu).to_have_attribute('aria-expanded','true')
  p.keyboard.press('Escape')
  expect(menu).to_have_attribute('aria-expanded','false')
  expect(p.locator('.pitch-drawer')).not_to_have_attribute('open','')
  p.locator('.button--header').press('Enter')
  feedback=p.locator('#entry-feedback')
  expect(feedback).to_have_attribute('open','')
  expect(feedback.locator('.entry-feedback-stage')).to_be_hidden()
  p.keyboard.press('Escape')
  expect(feedback).not_to_have_attribute('open','')
  p.wait_for_timeout(120)
  # All nine case viewers and their static first slides.
  ids=p.locator('.mobius-case-link').evaluate_all("(xs)=>xs.map(x=>x.getAttribute('aria-controls'))")
  for i,sid in enumerate(ids):
   trigger=p.locator(f'button[aria-controls="{sid}"]')
   trigger.press('Enter')
   modal=p.locator(f'#{sid}')
   expect(modal).to_have_attribute('open','')
   first=modal.locator('.mobius-card').first
   expect(first).to_have_attribute('aria-hidden','false')
   expect(first.locator('img').first).to_have_js_property('complete',True,timeout=7000)
   assert first.locator('img').first.evaluate('x=>x.naturalWidth>0')
   p.keyboard.press('ArrowLeft')
   last=modal.locator('.mobius-card').last
   expect(last).to_have_attribute('aria-hidden','false')
   p.keyboard.press('ArrowRight')
   expect(first).to_have_attribute('aria-hidden','false')
   if (not mobile) and i in (0,1,2):
    with p.expect_download(timeout=20000) as dl:
     modal.locator('[data-mobius-download]').click()
    item=dl.value
    content=Path(item.path()).read_bytes()
    assert content.startswith(b'%PDF')
    n=modal.locator('.mobius-card').count()
    assert b'/Count '+str(n).encode()+b' ' in content
   expand=modal.locator('[data-mobius-expand]')
   expand.click()
   expect(expand).to_have_attribute('aria-pressed','true')
   p.keyboard.press('f')
   expect(expand).to_have_attribute('aria-pressed','false')
   p.keyboard.press('Escape')
   expect(modal).not_to_have_attribute('open','')
   p.wait_for_timeout(120)
  assert not any('/assets/cases/' in u for u in request)
  # Comparison popup, slider and navigation. Reduced-motion mode uses the visible grid.
  p.locator('.pp-ba-deck .pp-ba-tile').first.click()
  modal=p.locator('.pp-ba-dialog')
  expect(modal).to_have_attribute('open','')
  slider=modal.locator('input[type=range]')
  slider.press('ArrowRight')
  assert float(slider.input_value())>50
  old=modal.locator('output').inner_text()
  modal.locator('[data-ba-step="1"]').click()
  assert old!=modal.locator('output').inner_text()
  p.keyboard.press('Escape')
  expect(modal).not_to_have_attribute('open','')
  # Open feedback and verify the actual promised behavior: copy, not network send.
  entry=p.locator('.entry-card-trigger').first
  entry.scroll_into_view_if_needed()
  entry.click()
  form=p.locator('#entry-feedback')
  expect(form).to_have_attribute('open','')
  form.locator('[name=contact]').fill('@qa-local')
  form.locator('[name=task]').fill('Проверка формы')
  form.locator('button[type=submit]').click()
  expect(form.locator('.entry-feedback-status')).to_have_text('Заявка скопирована.')
  assert 'Проверка формы' in p.evaluate('navigator.clipboard.readText()')
  p.keyboard.press('Escape')
  # FAQ disclosure.
  question=p.locator('#faq details').nth(1)
  question.locator('summary').click()
  expect(question).to_have_attribute('open','')
  question.locator('summary').click()
  expect(question).not_to_have_attribute('open','')
  assert not errors,(mobile,errors)
  assert not errors_http,(mobile,errors_http)
  report['mobile' if mobile else 'desktop']={'viewers':len(ids),'keyboard_wrap':True,'comparison':True,'form_copy':True,'faq':True,'reduced_motion_no_fetch':True,'pdf_downloads':3 if not mobile else 0}
  context.close()
 # Normal motion: every SVG must be requested, decoded and attached ONLY for the active card.
 c=b.new_context(viewport={'width':1440,'height':900})
 p=c.new_page(); errors=[]; selected=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(origin+'/',wait_until='domcontentloaded')
 hero=p.locator('[data-halo-stage]')
 expect(hero).to_have_attribute('data-halo-intro-complete','',timeout=20000)
 for tone,sid,count,layer in [('partiya','mobius-case-0',13,'.case-motion-art'),('mederi','mobius-case-mederi',23,'.case-motion-art'),('aifort','mobius-case-aifort',19,'.case-motion-art')]:
  case=p.locator(f'button[aria-controls="{sid}"]')
  case.press('Enter')
  modal=p.locator(f'#{sid}')
  expect(modal).to_have_attribute('open','')
  modal.locator('.mobius-card').first.locator(layer).wait_for(state='attached',timeout=22000)
  toggle=modal.locator('[data-mobius-expand]')
  p.keyboard.press('f');expect(toggle).to_have_attribute('aria-pressed','true')
  p.keyboard.press('f');expect(toggle).to_have_attribute('aria-pressed','false')
  for i in range(count):
   card=modal.locator('.mobius-card').nth(i)
   if i: p.keyboard.press('ArrowRight')
   expect(card).to_have_attribute('aria-hidden','false',timeout=5000)
   el=card.locator(layer)
   el.wait_for(state='visible',timeout=14000)
   assert el.evaluate("(x)=>x.tagName==='IMG'?x.naturalWidth>0:getComputedStyle(x).backgroundImage.startsWith('url')"),(tone,i)
   assert modal.locator(layer).count()==1
   selected.append(f'{tone}/{i+1:02}')
  p.keyboard.press('ArrowRight')
  expect(modal.locator('.mobius-card').first).to_have_attribute('aria-hidden','false',timeout=5000)
  p.keyboard.press('Escape')
  expect(modal).not_to_have_attribute('open','')
  assert modal.locator(layer).count()==0
  p.wait_for_timeout(160)
 assert not errors,errors
 report['animated_slides']=selected
 c.close();b.close()
Path('qa').mkdir(exist_ok=True)
Path('qa/behaviors.json').write_text(json.dumps(report,indent=2))
print('Passed desktop/mobile scenarios and',len(selected),'animated slides.')
