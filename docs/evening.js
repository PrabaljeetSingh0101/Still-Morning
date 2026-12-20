(() => {
  const scene = document.querySelector('.scene');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none)');

  // Positions are on the same 640 × 250 pixel grid as lake.png.
  const stars = [[26,48],[65,15],[253,21],[315,34],[344,87],[420,20],[544,53],[607,22],
    [361,26],[438,52],[558,21],[497,23],[290,14],[375,83],[94,30],[584,62],[408,81],
    [524,45],[313,66],[454,27],[569,44],[333,44],[592,15],[437,94]];
  stars.forEach(([x,y],i) => {
    const star = document.createElement('span');
    star.className = 'spark';
    const size = i < 8 ? 4 : 2;
    star.style.cssText = `left:${x/6.4}%;top:${y/2.5}%;width:${size}px;height:${size}px;--period:${2.6+i*1.37%3.3}s;--delay:${-i*1.63}s`;
    scene.append(star);
  });

  const surface = scene.querySelector('canvas');
  const ctx = surface.getContext('2d');
  const source = new Image();
  const moon = scene.querySelector('.moon');
  const boat = scene.querySelector('.boat');
  let moonX, boatX, boatWidth;
  function locate() {
    const units = surface.width / scene.clientWidth;
    moonX = (moon.offsetLeft + moon.offsetWidth/2) * units;
    boatX = boat.offsetLeft * units;
    boatWidth = boat.offsetWidth * units;
  }
  // A gust travels across the lake, gathering speed and fading at the far bank.
  function wind(x,y,t) {
    const phase = x*.012 - t*.82 + .36*Math.sin(y*.14+t*.4);
    return Math.max(0,Math.cos(phase))**4;
  }
  // Small crests travel obliquely. Their spacing grows towards the foreground.
  function wave(x,y,t,gust) {
    const depth = 38*Math.log1p(y/19);
    return Math.sin(depth*.8 + x*.055 - t*1.8) * .58
      + Math.sin(depth*1.25 - x*.072 - t*1.35) * .35
      + Math.cos(depth*2.3 + x*.16 - t*3.1) * (.14 + gust*.48);
  }
  function paint(t) {
    const {sin,cos,round} = Math;
    const breeze = wind(boatX+boatWidth/2,12,t);
    const lift = sin(t*1.08)*1.6 + sin(t*2.1)*(.35+breeze);
    const tilt = .48*cos(t*1.28) + breeze*(.85+.35*sin(t*2.4));
    boat.style.transform = reduced.matches?'none':`translateY(${lift}px) rotate(${tilt}deg)`;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source,0,154,640,70,0,0,640,70);
    for (let y=0; y<64; y++) {
      const end = 604-y*.52;
      const width = 12+Math.floor(y/5);
      for(let x=38+y; x<end; x+=width){
        const gust=wind(x,y,t);
        const height=wave(x,y,t,gust);
        const shift=round((1.15+y*.048)*height + gust*2.1);
        const rise=round((.6+y*.018)*height);
        ctx.drawImage(source,x+shift,154+Math.max(0,y+rise),width,1,x,y,width,1);
        if(gust>.1 && height>.35){
          ctx.globalAlpha=(height-.35)*gust*.34;
          ctx.fillStyle='#ffc89b';
          ctx.fillRect(x+shift, y, round(width*(height-.3)),1);
          ctx.globalAlpha=1;
        }
      }
    }
    // Broken reflections of the hull and moon. The crests spread toward the viewer.
    for (let y=0; y<44; y++) {
      const shimmer = wave(moonX,y,t,wind(moonX,y,t));
      const drift = round(shimmer*(1+y*.12));
      if (boat.naturalWidth && y<24) {
        ctx.globalAlpha = .5*(1-y/24);
        const bend=wave(boatX,y+12,t,breeze)*(1+y*.25);
        ctx.drawImage(boat,0,149-y*3,178,2,round(boatX+bend),12+y+round(lift*.4),round(boatWidth),1);
      }
      ctx.globalAlpha = Math.min(1,Math.max(0,.42+.55*shimmer))*(1-y/44);
      ctx.fillStyle = '#ffd29c';
      const offset = sin(y*33.3+t*.28)*(5+y*.41)+drift;
      ctx.fillRect(round(moonX+offset)-3,y+1,round(2+5*(1+sin(y*2.3-t))),1);
    }
    ctx.globalAlpha = 1;
  }
  let frame, previous = -100, visible = false;
  function animate(now) {
    if (now-previous >= 33) { paint(now/1000); previous = now; }
    frame = requestAnimationFrame(animate);
  }
  function syncLake() {
    cancelAnimationFrame(frame);
    if (!ctx || !source.naturalWidth || !visible || document.hidden) return;
    locate();
    if (reduced.matches) paint(0);
    else frame = requestAnimationFrame(animate);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncLake();
  }).observe(scene);
  window.addEventListener('resize',syncLake);
  document.addEventListener('visibilitychange',syncLake);
  reduced.addEventListener('change',syncLake);
  source.onload = syncLake;
  source.src = 'assets/lake.png';

  const cursor = document.querySelector('#sailor');
  const sprite = cursor.querySelector('img');
  const joke = document.querySelector('#joke');
  const toggle = document.querySelector('#cursor-toggle');
  let enabled = true, step = 0, hideJoke, motion, stopWalking;
  try { enabled = localStorage.getItem('clay-cursor') !== 'off'; } catch {}
  function clearCursor() {
    document.documentElement.classList.remove('sailing');
    cursor.hidden = joke.hidden = true;
    motion?.cancel();
    cursor.classList.remove('walking');
    clearTimeout(stopWalking);
    clearTimeout(hideJoke);
  }
  function updateToggle() {
    clearCursor();
    toggle.hidden = !fine.matches;
    toggle.setAttribute('aria-pressed',enabled);
    toggle.textContent = `Sailor cursor: ${enabled ? 'on' : 'off'}`;
  }
  toggle.onclick = () => {
    enabled = !enabled;
    try { localStorage.setItem('clay-cursor',enabled?'on':'off'); } catch {}
    updateToggle();
  };
  updateToggle();
  fine.addEventListener('change',updateToggle);
  reduced.addEventListener('change',clearCursor);
  window.addEventListener('blur',clearCursor);
  document.documentElement.addEventListener('pointerleave',clearCursor);
  document.addEventListener('pointermove',e => {
    if (!enabled || !fine.matches || e.pointerType !== 'mouse' || !sprite.naturalWidth) return clearCursor();
    cursor.hidden = false;
    document.documentElement.classList.add('sailing');
    cursor.classList.toggle('interactive',!!e.target.closest('button,a'));
    cursor.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
    if (!reduced.matches && (e.movementX || e.movementY)) {
      motion?.cancel();
      cursor.style.setProperty('--lean', Math.max(-12,Math.min(12,e.movementX*.85))+'deg');
      cursor.classList.add('walking');
      clearTimeout(stopWalking);
      stopWalking = setTimeout(()=>cursor.classList.remove('walking'),110);
    }
  });
  const stand = 'translateY(0)';
  const sit = 'scale(1.1,.63)';
  const actions = [
    [700,[stand,sit,sit,sit,'scale(.94,1.1)',stand]],
    [580,[stand,sit,'translateY(-18px)','translateY(-23px)','translateY(-15px)',sit,stand]],
    [1050,[stand,...Array(3).fill(['translate(-5px,-4px) rotate(-16deg)',stand,'translate(5px,-4px) rotate(16deg)',stand]).flat()]],
    // Dip, rise onto one foot, pirouette three times, then bow.
    [1860,[
      {offset:0,transform:'translateY(0) rotate(-2deg) rotateY(0deg)'},
      {offset:.12,transform:'translateY(0) rotate(-10deg) rotateY(0deg) scaleY(.7)'},
      {offset:.23,transform:'translateY(-6px) rotate(8deg) rotateY(0deg) scaleY(1.15)'},
      {offset:.8,transform:'translateY(-6px) rotate(-8deg) rotateY(1080deg) scaleY(1.15)'},
      {offset:.91,transform:'translateY(0) rotate(18deg) rotateY(1080deg) scaleY(.8)'},
      {offset:1,transform:'translateY(0) rotate(0deg) rotateY(1080deg)'}
    ]]
  ];
  document.addEventListener('click',e => {
    if (cursor.hidden || !e.detail || e.target.closest('a,button,pre') || !window.getSelection().isCollapsed) return;
    joke.hidden = true;
    clearTimeout(hideJoke);
    motion?.cancel();
    cursor.classList.remove('walking');
    const action = actions[step++ % (actions.length+1)];
    if (action) {
      const keys=typeof action[1][0]==='string'?{transform:action[1]}:action[1];
      if (!reduced.matches) motion = sprite.animate(keys, {duration:action[0],easing:'ease-in-out'});
      return;
    }
    joke.hidden = false;
    joke.style.left = Math.max(8,Math.min(e.clientX+8,innerWidth-joke.offsetWidth-10))+'px';
    joke.style.top = (e.clientY>joke.offsetHeight+18 ? e.clientY-joke.offsetHeight-12 : e.clientY+31)+'px';
    hideJoke = setTimeout(()=>joke.hidden=true,3400);
  });
})();
