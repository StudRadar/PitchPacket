(() => {
  const section = document.querySelector('.pp-layout');
  if (!section) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 740px)');
  const offsets = [[-.54,.72,.10,.01],[-.18,.54,.09,-.02],[.48,.57,.10,.02],[1,.86,.17,.025],[-1,.92,.16,.03],[1.16,1,.20,.045],[-1.12,.93,.17,.015],[-.18,.7,.10,.035],[.75,.7,.13,.055]];
  const slots = Array.from(section.querySelectorAll('.pp-layout-tile'), (slot,index) => ({
    slot, card:slot.firstElementChild, offsets:offsets[index] || [0,.5,.09,0], last:''
  })).filter((item) => item.card);
  let frame=0;
  let active=false;
  const clamp=(n)=>Math.min(1,Math.max(0,n));
  function draw() {
    frame=0;
    if (!active) return;
    const h=Math.max(1,window.innerHeight);
    const box=section.getBoundingClientRect();
    if (box.top > h*1.35 || box.bottom < -h*.35) return;
    const small=narrow.matches;
    const grid=section.querySelector('.pp-layout-grid');
    if (!grid) return;
    const gs=getComputedStyle(grid);
    const gapX=parseFloat(gs.columnGap)||0;
    const gapY=parseFloat(gs.rowGap)||0;
    const bounds=grid.getBoundingClientRect();
    const spread=Math.min(bounds.width*.24,340)*(small?.27:1);
    const rise=Math.min(h*.28,224)*(small?.46:1);
    const center=bounds.left+bounds.width/2;
    const plans=slots.map((item,i)=>{
      const rect=item.slot.getBoundingClientRect();
      const [x,y,depth,phase]=item.offsets;
      const start=h*(1.36+phase);
      const end=h*(.20-phase);
      const p=clamp((start-rect.top)/Math.max(1,start-end));
      const away=Math.pow(1-p,1.52);
      const leftSide=rect.left+rect.width/2<center;
      const origin=leftSide?1:0;
      const side=leftSide?-1:1;
      const wide=rect.width>bounds.width*.40 && rect.height<rect.width*.65;
      const strength=small?.14:(wide?.50:.86);
      const scale=1+strength*away;
      const dx=side*(.29+Math.abs(x)*.71)*spread*away;
      const dy=(.67+y*.37)*rise*away;
      return { item,i,rect,origin,scale,dx,dy,w:rect.width*scale,h:rect.height*scale,
        x:rect.left+rect.width*origin*(1-scale)+dx,y:rect.top+dy,away };
    }).sort((a,b)=>Math.abs(a.rect.top-b.rect.top)<2?a.rect.left-b.rect.left:a.rect.top-b.rect.top);
    const placed=[];
    for(const card of plans) {
      // A reference-style fanned entrance; keep each animated rectangle separate.
      for(const prev of placed) {
        if(Math.abs(prev.rect.top-card.rect.top)<2) {
          card.x=Math.max(card.x,prev.x+prev.w+gapX*.85);
        }
      }
      for(const prev of placed) {
        if(Math.abs(prev.rect.top-card.rect.top)>=2 && prev.x<card.x+card.w && card.x<prev.x+prev.w) {
          card.y=Math.max(card.y,prev.y+prev.h+gapY*.85);
        }
      }
      placed.push(card);
      const x=card.dx+card.x-(card.rect.left+card.rect.width*card.origin*(1-card.scale)+card.dx);
      const y=card.y-card.rect.top;
      const transform=card.away<.00001&&Math.abs(x)+Math.abs(y)<.02?'':'translate3d('+x.toFixed(3)+'px,'+y.toFixed(3)+'px,0) scale('+card.scale.toFixed(5)+')';
      if(transform!==card.item.last) {
        card.item.card.style.transformOrigin=transform?(card.origin?'100% 0':'0 0'):'';
        card.item.card.style.transform=transform;
        card.item.last=transform;
      }
    }
  }
  function queue() { if (active && !frame) frame=requestAnimationFrame(draw); }
  function syncMotion() {
    active=!motion.matches;
    if (active) {
      draw();
    } else {
      if (frame) cancelAnimationFrame(frame);
      frame=0;
      slots.forEach((item)=>{item.card.style.removeProperty('transform'); item.card.style.removeProperty('transform-origin'); item.card.style.removeProperty('box-shadow'); item.last='';});
    }
  }
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue,{passive:true});
  window.addEventListener('pageshow',queue);
  motion.addEventListener('change',syncMotion);
  if ('ResizeObserver' in window) {
    const resize=new ResizeObserver(queue);
    resize.observe(section);
    if (document.body) resize.observe(document.body);
  }
  syncMotion();
})();
