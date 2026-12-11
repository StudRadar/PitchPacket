"""Small controlled comparison: cold browser contexts, same origin/server/codec and emulated link."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'), args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 result=[]
 for port,variant in [(6081,'candidate'),(6080,'reference')]:
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  p=c.new_page()
  if variant=='reference':
   css=Path('qa/tiktok-google.css').read_text()
   fonts=json.loads(Path('qa/font-map.json').read_text())
   p.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=css))
   p.route('https://fonts.gstatic.com/**',lambda r:r.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Content-Type':'font/woff2'},path='src/public/assets/fonts/'+fonts[r.request.url]) if r.request.url in fonts else r.abort())
  p.add_init_script("""window.qa={lcp:0,cls:0,longTask:0};
  new PerformanceObserver(l=>l.getEntries().forEach(x=>qa.lcp=x.startTime)).observe({type:'largest-contentful-paint',buffered:true});
  let start=0,last=0,sum=0;
  new PerformanceObserver(l=>l.getEntries().forEach(x=>{
    if(x.hadRecentInput)return;
    if(last && x.startTime-last<1000 && x.startTime-start<5000)sum+=x.value;
    else {start=x.startTime;sum=x.value;}
    last=x.startTime;qa.cls=Math.max(qa.cls,sum);
  })).observe({type:'layout-shift',buffered:true});
  new PerformanceObserver(l=>l.getEntries().forEach(x=>qa.longTask+=Math.max(0,x.duration-50))).observe({type:'longtask',buffered:true});
  const mutation=new MutationObserver(()=>{if(!qa.heroReady&&document.querySelector('[data-halo-intro-complete]')){qa.heroReady=performance.now();mutation.disconnect()}});
  mutation.observe(document,{subtree:true,attributes:true,attributeFilter:['data-halo-intro-complete']});""")
  d=c.new_cdp_session(p)
  d.send('Network.enable')
  d.send('Network.setCacheDisabled',{'cacheDisabled':True})
  d.send('Network.emulateNetworkConditions',{'offline':False,'latency':50,'downloadThroughput':1_500_000,'uploadThroughput':375_000})
  d.send('Emulation.setCPUThrottlingRate',{'rate':2})
  p.goto(f'http://127.0.0.1:{port}/',wait_until='load',timeout=120000)
  p.locator('[data-halo-intro-complete]').wait_for(state='attached',timeout=30000)
  p.wait_for_timeout(600)
  record=p.evaluate("""()=>{const n=performance.getEntriesByType('navigation')[0];const r=performance.getEntriesByType('resource');return{...qa,navBytes:n.transferSize,startBytes:n.transferSize+r.reduce((s,x)=>s+x.transferSize,0),domReady:n.domContentLoadedEventEnd,load:n.loadEventEnd,requests:r.filter(x=>x.transferSize>0).length+1}}""")
  # Separate per-scroll frame sample; compare only within the same headless setup.
  d.send('Emulation.setCPUThrottlingRate',{'rate':1})
  d.send('Network.emulateNetworkConditions',{'offline':False,'latency':0,'downloadThroughput':-1,'uploadThroughput':-1})
  p.evaluate("""()=>{const f=document.querySelector('.founder'); scrollTo(0,f.getBoundingClientRect().top+scrollY)}""")
  p.wait_for_timeout(1100)
  record['scrollFrames']=p.evaluate("""()=>new Promise(resolve=>{let base,last;const arr=[];const runway=document.querySelector('.founder-launch-runway');const top=runway.getBoundingClientRect().top+scrollY;
  const span=runway.offsetHeight;
  function tick(t){base??=t;if(last)arr.push(t-last);last=t;const d=(t-base)/2500;scrollTo(0,top+Math.min(1,d)*span);if(d<1)requestAnimationFrame(tick);else{arr.sort((a,b)=>a-b);resolve({n:arr.length,p50:arr[Math.floor(arr.length*.5)],p95:arr[Math.floor(arr.length*.95)],slow50:arr.filter(x=>x>50).length})}}requestAnimationFrame(tick)})""")
  record['variant']=variant
  result.append(record)
  print(record,flush=True)
  c.close()
 b.close()
Path('qa/controlled-perf.json').write_text(json.dumps(result,indent=2))
