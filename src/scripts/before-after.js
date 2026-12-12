(() => {
  'use strict';
  const root = document.querySelector('#before-after');
  const field = root.querySelector('.pp-ba-field');
  const buttons = [...root.querySelectorAll('.pp-ba-tile')];
  const pause = root.querySelector('.pp-ba-pause');
  const modal = root.querySelector('dialog');
  const comparison = modal.querySelector('.pp-ba-comparison');
  const slider = modal.querySelector('input');
  const after = comparison.querySelector('img');
  const draftTitle = comparison.querySelector('h3');
  const draftList = comparison.querySelector('ul');
  const title = modal.querySelector('h2');
  const counter = modal.querySelector('output');
  const close = modal.querySelector('.mobius-close');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
/* Closing Tiles Sphere projection adapted from Marquee by Andrii Boichuk / floo.design.
 * © 2026 Andrii Boichuk · https://aboichuk.com · MIT · https://aboichuk.com/privacy/#license · ref ab-fbf82ebd
 */
const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
const clamp = (a, v, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => {
  const t = clamp(0, (v - a) / (b - a), 1);
  return t * t * (3 - 2 * t);
};


// Same grid as the original: a chessboard of cells on a sphere around the camera.
function sphereLayout(W, H, safe, rows, fov, fill, nImg) {
  const F = Math.max(W, H * 1.2, 560) / 2 / Math.tan(clamp(25, fov, 65) * RAD);
  const span = 2 * Math.atan(Math.sqrt(W * H) / 2 / F);
  const l = clamp(0.7, Math.sqrt(W * H) / 1138, 1);
  const d = (span / clamp(2, rows * l, 16)) * 1.06;
  const c = clamp(0.4, fill, 0.9);
  const u = (safe.y1 - safe.y0) / 2;
  const p = Math.max(8, H / 2 - u);
  const big = F * d * c > 0.75 * p;
  const m = big ? Math.max(d, Math.atan((u + p / 2) / F)) : d;
  const h = big ? Math.min(0.6 * p, F * m * c) : F * m * c;
  const w = (h * 16) / 9;
  const I = Math.min(
    Math.floor((72 * RAD) / m),
    Math.max(1, Math.ceil((Math.atan((H / 2 + Math.abs(safe.y0 + safe.y1) / 2) / F) + h / F / 2) / m - 1e-9) - 1),
  );
  const B = Math.cos(Math.min(I * m + h / F / 2, Math.PI / 2 - 0.01));
  const D = 2 * Math.max(1, Math.floor((Math.PI * B) / ((m * 16) / 9)));
  const j = TAU / D;
  const lat = [];
  const lon = [];
  const img = [];
  for (let V = -I; V <= I; V++)
    for (let L = V & 1; L < D; L += 2) {
      lat.push(V * m);
      lon.push(L * j);
      img.push((((L >> 1) + (V + I) * 5) % nImg + nImg) % nImg);
    }
  return { F, w, h, W, H, safe, lat, lon, img };
}

// Projected look of one tile: visible or not, and how washed out (near the copy, at the edges).
function sphereWash(o, lat, lon) {
  const { F, w, h, W, H, safe } = o;
  const cl = Math.cos(lat);
  const sl = Math.sin(lat);
  const co = Math.cos(lon);
  const so = Math.sin(lon);
  const ctr = [F * cl * so, F * sl, F * cl * co];
  const ex = [co, 0, -so];
  const ey = [-sl * so, cl, -sl * co];
  const xs = [];
  const ys = [];
  for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    const z = ctr[2] + (a * w * ex[2] + b * h * ey[2]) / 2;
    if (z < 0.15 * F) return 1;
    xs.push((F * (ctr[0] + (a * w * ex[0] + b * h * ey[0]) / 2)) / z);
    ys.push((-F * (ctr[1] + (a * w * ex[1] + b * h * ey[1]) / 2)) / z);
  }
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  if (x0 > W / 2 || x1 < -W / 2 || y0 > H / 2 || y1 < -H / 2) return 1;
  const A = cl * co;
  const mx = (F * cl * so) / A;
  const my = (-F * sl) / A;
  const k = 1.08;
  const bx0 = mx + (x0 - mx) * k;
  const bx1 = mx + (x1 - mx) * k;
  const by0 = my + (y0 - my) * k;
  const by1 = my + (y1 - my) * k;
  const ft = Math.max(
    smooth(0, 1.5 * w, Math.max(safe.x0 - 2 - bx1, bx0 - safe.x1 - 2)),
    smooth(0, 0.15 * h, Math.max(safe.y0 - 2 - by1, by0 - safe.y1 - 2)),
  );
  const X = 0.34 * smooth(0.7, 1.3, Math.hypot(mx / (W / 2), my / (H / 2)));
  const facing = cl * co - (w * Math.abs(so) + h * Math.abs(sl * co)) / 2 / F;
  return 1 - (1 - X) * ft * smooth(0.15, 0.32, facing);
}


  const head = field.querySelector('.pp-ba-head');
  const sphere = field.querySelector('.pp-ba-orbit');
  const toggle = root.querySelector('.pp-ba-view');
  const originalDeck = root.querySelector('.pp-ba-deck');
  let active=0, opener, inView=false, paused=false, list=false, frame=0, previous=0;
  let geometry, orbitTiles=[], gesture=null, suppressClick=false, angle=.23, velocity=0;
  let arrivalFrame=0, arrivalVisible=false, galleryShown=true, arrivalActive=false;
  function updateArrival(){
    arrivalFrame=0;
    const direct=root.matches(':target');
    const animate=root.hasAttribute('data-moving')&&!direct;
    const rect=root.getBoundingClientRect();
    const travel=Math.max(1,rect.height-field.offsetHeight);
    const t=animate?Math.max(0,Math.min(1,-rect.top/travel)):1;
    const eased=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u);};
    const reveal=eased(.59,.87,t);
    const cloud=eased(0,.66,t);
    root.style.setProperty('--pp-ba-reveal',reveal.toFixed(3));
    root.style.setProperty('--pp-cloud-lift',((1-cloud)*64).toFixed(1)+'px');
    root.style.setProperty('--pp-cloud-show', animate ? String(.58+.42*cloud) : '1');
    root.toggleAttribute('data-gallery-wait',animate&&reveal<=.01);
    const shown=!animate||reveal>.01;
    if(shown!==galleryShown){galleryShown=shown;if(shown)paint();syncMotion();}
  }
  function queueArrival(){if(!arrivalFrame)arrivalFrame=requestAnimationFrame(updateArrival);}
  new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting!==arrivalActive){
      arrivalActive=entry.isIntersecting;
      if(arrivalActive){
        window.addEventListener('scroll',queueArrival,{passive:true});
        layout();
      }
      else window.removeEventListener('scroll',queueArrival);
    }
    queueArrival();
  },{rootMargin:'120px 0px'}).observe(root);
  window.addEventListener('resize',queueArrival,{passive:true});
  window.addEventListener('hashchange',queueArrival);
  const format=n=>String(n).padStart(2,'0');
  const damp=(value,max)=>Math.max(-max,Math.min(max,value));

  function layout(){
    if(!arrivalActive||!root.hasAttribute('data-moving'))return;
    const r=field.getBoundingClientRect(), c=head.getBoundingClientRect();
    const W=r.width,H=r.height;
    if(W<1||H<1)return;
    const safe={x0:c.left-r.left-W/2-16,x1:c.right-r.left-W/2+16,y0:c.top-r.top-H/2-14,y1:c.bottom-r.top-H/2+14};
    geometry=sphereLayout(W,H,safe,W<620?5.4:7.8,47,.90,buttons.length);
    sphere.style.perspective=geometry.F+'px';
    sphere.style.setProperty('--tile-width',geometry.w+'px');
    if(orbitTiles.length!==geometry.lat.length){
      orbitTiles=[];
      const fragment=document.createDocumentFragment();
      for(let index=0;index<geometry.lat.length;index++){
        const b=document.createElement('button');
        b.type='button'; b.tabIndex=-1;b.className='pp-ba-tile';
        const img=document.createElement('img');img.alt='';img.draggable=false;img.decoding='async';b.append(img);
        orbitTiles.push(b);fragment.append(b);
      }
      sphere.replaceChildren(fragment);
    }
    for(let i=0;i<orbitTiles.length;i++){
      const b=orbitTiles[i], index=geometry.img[i];
      if(b.dataset.index!==String(index))b.firstElementChild.removeAttribute('src');
      b.dataset.index=index;b.setAttribute('aria-label',buttons[index].getAttribute('aria-label'));b.setAttribute('aria-haspopup','dialog');
    }
    paint();
  }
  function paint(){
    if(!geometry||!galleryShown||!root.hasAttribute('data-moving'))return;
    const {F,lat,lon,img}=geometry;
    for(let i=0;i<orbitTiles.length;i++){
      const b=orbitTiles[i], azimuth=((lon[i]+angle+Math.PI)%TAU+TAU)%TAU-Math.PI;
      const wash=Math.abs(azimuth)>1.42?1:sphereWash(geometry,lat[i],azimuth);
      const visible=wash<.985;
      const status=visible?'visible':'hidden';
      if(b.style.visibility!==status)b.style.visibility=status;
      if(!visible)continue;
      if(!b.firstElementChild.hasAttribute('src'))b.firstElementChild.src=buttons[img[i]].firstElementChild.getAttribute('src');
      b.style.opacity=(1-wash).toFixed(3);
      b.style.pointerEvents=wash>.68?'none':'auto';
      b.style.transform=`translateZ(${F}px) rotateY(${-azimuth}rad) rotateX(${-lat[i]}rad) translateZ(${-F}px)`;
    }
  }
  function running(){return inView&&galleryShown&&!document.hidden&&!modal.open&&!list&&!reduced.matches&&(!paused||Math.abs(velocity)>.02||!!gesture);}
  function tick(now){
    frame=0;
    if(!running()){previous=0;return;}
    const dt=previous?Math.min((now-previous)/1000,.034):0;previous=now;
    if(!gesture){
      angle+=(velocity+(paused?0:.092))*dt;
      velocity*=Math.exp(-dt*5.2);
      if(Math.abs(velocity)<.02)velocity=0;
      paint();
    }
    frame=requestAnimationFrame(tick);
  }
  function syncMotion(){
    if(running()){if(!frame)frame=requestAnimationFrame(tick);}
    else if(frame){cancelAnimationFrame(frame);frame=0;previous=0;}
  }
  function motionMode(){
    const moving=!list&&!reduced.matches;
    root.toggleAttribute('data-moving',moving);
    sphere.hidden=!moving;originalDeck.hidden=moving;
    toggle.textContent=moving?'Все слайды':'Вернуться к орбите';
    toggle.hidden=reduced.matches;
    updateArrival();
    if(moving&&arrivalActive)layout();
    syncMotion();
  }
  function drawSlider(){
    comparison.style.setProperty('--cut',slider.value+'%');
    slider.setAttribute('aria-valuetext',`До: ${slider.value}%, после: ${100-Number(slider.value)}%`);
  }
  function show(index){
    active=(index+buttons.length)%buttons.length;
    const button=buttons[active], preview=button.querySelector('img'), template=button.nextElementSibling;
    title.textContent=button.dataset.title;
    draftTitle.textContent=template.content.querySelector('h3').textContent;
    draftList.replaceChildren(...[...template.content.querySelectorAll('li')].map(li=>li.cloneNode(true)));
    after.src=preview.getAttribute('src');
    after.alt='Готовый слайд: '+button.dataset.title;
    counter.textContent=format(active+1)+' / '+format(buttons.length);
    slider.value=50;drawSlider();
  }
  function openFrom(button,index){
    opener=button;show(index); modal.showModal();syncMotion();slider.focus();
  }
  buttons.forEach((button,index)=>button.addEventListener('click',()=>openFrom(button,index)));
  sphere.addEventListener('click',e=>{
    if(suppressClick){e.preventDefault();return;}
    const b=e.target.closest('button[data-index]');
    if(b)openFrom(b,Number(b.dataset.index));
  });
  sphere.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||!geometry)return;
    suppressClick=false;velocity=0;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.timeStamp,moved:false};
    syncMotion();
  });
  window.addEventListener('pointermove',e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.moved){
      if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;
      gesture.moved=suppressClick=true;
      sphere.setPointerCapture(e.pointerId);
      sphere.dataset.dragging='';
    }
    const change=dx/geometry.F*1.65;
    const speed=damp(change/Math.max(.008,(e.timeStamp-gesture.last)/1000),6.5);
    velocity=speed*.68+velocity*.32;
    angle+=change;
    gesture.x=e.clientX;gesture.last=e.timeStamp;
    paint();
  },{passive:true});
  function endDrag(e){
    if(!gesture||gesture.id!==e.pointerId)return;
    if(e.type==='pointercancel'||!gesture.moved||e.timeStamp-gesture.last>95)velocity=0;
    gesture=null;
    delete sphere.dataset.dragging;
    syncMotion();
  }
  window.addEventListener('pointerup',endDrag);
  window.addEventListener('pointercancel',endDrag);
  sphere.addEventListener('wheel',e=>{
    if(!geometry||!galleryShown)return;
    const dx=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX;
    if(!dx||(!e.shiftKey&&Math.abs(dx)<Math.abs(e.deltaY)))return;
    if(e.cancelable)e.preventDefault();
    angle+=damp(dx,185)/geometry.F*1.5;
    paint();
  },{passive:false});
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;syncMotion();}).observe(field);
  const sizes=new ResizeObserver(layout);sizes.observe(field);sizes.observe(head);
  document.addEventListener('visibilitychange',syncMotion);
  reduced.addEventListener?.('change',motionMode);
  pause.addEventListener('click',()=>{
    paused=!paused;velocity=0;pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Запустить движение':'Остановить движение';syncMotion();
  });
  toggle.addEventListener('click',()=>{list=!list;motionMode();});
  slider.addEventListener('input',drawSlider);
  close.addEventListener('click',()=>modal.close());
  modal.querySelectorAll('[data-ba-step]').forEach(button=>button.addEventListener('click',()=>show(active+Number(button.dataset.baStep))));
  modal.addEventListener('keydown',e=>{
    if(e.target===slider || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(active+(e.key==='ArrowRight'?1:-1));}
  });
  let backdropDown=false;
  modal.addEventListener('pointerdown',e=>{backdropDown=e.target===modal;});
  modal.addEventListener('click',e=>{if(backdropDown&&e.target===modal)modal.close();backdropDown=false;});
  modal.addEventListener('close',()=>{(opener?.isConnected?opener:toggle)?.focus({preventScroll:true});syncMotion();});
  motionMode();
})();
