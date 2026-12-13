from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 p=b.new_page(viewport={'width':1440,'height':900})
 p.goto('http://127.0.0.1:6081/',wait_until='domcontentloaded')
 expect(p.locator('[data-halo-stage]')).to_have_attribute('data-halo-intro-complete','',timeout=20000)
 # Rapid scroll to the orbital section and confirm its visual states get rebuilt.
 before=p.locator('.founder-rocket-empty')
 assert before.get_attribute('src') is None
 state=[]
 for fraction in [.14,.55,.88,.36]:
  p.evaluate("""(f)=>{const s=document.querySelector('.founder-launch-runway');window.scrollTo(0,s.getBoundingClientRect().top+scrollY+s.offsetHeight*f)}""",fraction)
  p.wait_for_timeout(650)
  state.append(p.locator('.founder-rocket-flight').evaluate(
   "e=>[getComputedStyle(e).translate,getComputedStyle(e).scale,getComputedStyle(e).filter].join('|')"))
 assert len(set(state))>=3
 assert all(x.evaluate('e=>e.complete&&e.naturalWidth===1348') for x in p.locator('.founder-rocket img').all())
 # Actual mouse hover and drag in Partiya.
 case=p.locator('.mobius-case-link').first
 cover=case.locator('.mobius-case-stack')
 cover.scroll_into_view_if_needed()
 p.wait_for_timeout(800)
 cover.hover()
 expect(case).to_have_attribute('data-case-cursor','true')
 assert 'Смотретькейс' in ''.join(case.locator('.mobius-case-cursor').text_content().split())
 cover.click()
 m=p.locator('#mobius-case-0')
 expect(m).to_have_attribute('open','')
 expect(m.locator('output')).to_have_text('01 / 13')
 stage=m.locator('[data-mobius-stage]')
 box=stage.bounding_box()
 p.wait_for_timeout(800)
 x=box['x']+box['width']*.60
 y=box['y']+box['height']*.48
 p.mouse.move(x,y);p.mouse.down()
 p.mouse.move(x-box['width']*.29,y,steps=12);p.mouse.up()
 expect(m.locator('output')).not_to_have_text('01 / 13',timeout=4000)
 p.keyboard.press('Escape')
 expect(m).not_to_have_attribute('open','')
 # No horizontal clipping across common viewport widths.
 for width in [320,390,768,1024,1440,1920]:
  p.set_viewport_size({'width':width,'height':850})
  assert p.evaluate('document.documentElement.scrollWidth===innerWidth'),width
 p.close();b.close()
Path('qa/interactions.json').write_text(json.dumps({'launch_offsets':4,'rocket_images':2,'pointer_cursor':True,'pointer_drag':True,'viewport_widths':[320,390,768,1024,1440,1920]},indent=2))
print('Passed rocket, pointer hover, drag, and six viewport widths.')
