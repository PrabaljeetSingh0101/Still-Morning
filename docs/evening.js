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
  const hull = boat.querySelector('img');
  const quip = boat.querySelector('.fish-quip');
  const lines = ['Now I need the left one.', 'Somewhere, a fish is walking home barefoot.'];
  const rig = Object.fromEntries([...boat.querySelectorAll('[id]')].map(el=>[el.id,el]));
  let fishingTime = 0, lastLine = '', inView = false;
  const catchInterval = 15;
  const reelStart = catchInterval - 1.85; // The boot breaks the surface 1.85 s into the tug.
  const speechEnd = 3.55 + 4.45 * .75;
  const lowerAt = 2.85 + 5.65 * .75;
  function progress(value, duration) {
    const x = Math.min(1,Math.max(0,value/duration));
    return x*x*(3-2*x);
  }
  function fish(t, lift, tilt) {
    const {sin} = Math;
    const bite = fishingTime < reelStart ? -1 : (fishingTime-reelStart)%catchInterval;
    const tug = progress(bite,.2)*(1-progress(bite-1.2,.4));
    const pull = progress(bite-1.4,1.45)*(1-progress(bite-lowerAt,1.3));
    const look = progress(bite-3,.45)*(1-progress(bite-speechEnd,.4));
    const flick = tug*sin(bite*14);
    const tipX = -35+pull*15+flick;
    const tipY = 80+flick*4+tug*6-21*pull+sin(t)*1.3;
    const x = tipX+sin(t*1.4)*2+flick*4+pull*5*sin(bite*4);
    const water = 160 + sin(t*2.1)*1.3 - lift*178/boat.offsetWidth + tilt*2;
    const y = water + tug*4 + flick*2 - 62*pull;
    rig.pole.setAttribute('d',`M34 111 Q${1+pull*14} ${71-26*pull} ${tipX} ${tipY}`);
    rig.thread.setAttribute('d',`M${tipX} ${tipY} Q${x+3+flick*3} ${(tipY+y)/2} ${x} ${y}`);
    rig.float.setAttribute('transform',`translate(${x} ${y})`);
    rig.angler.setAttribute('transform',`rotate(${pull*9-flick*3} 47 117)`);
    rig.eyes.setAttribute('transform',`translate(${4*look} 0)`);
    rig.wake.setAttribute('cx',pull>.1?-35:x);
    rig.wake.setAttribute('cy',water);
    rig.wake.setAttribute('rx',7+sin(t*3)*2+tug*5+pull*12);
    rig.wake.setAttribute('opacity',.65*(1-pull));
    rig.boot.setAttribute('opacity',progress(pull-.2,.22));
    rig.boot.setAttribute('transform',`translate(${x} ${y}) rotate(${sin(bite*4)*12-12})`);
    rig.weeds.setAttribute('transform',`rotate(${sin(t*3)*9} -5 5)`);
    if (bite>=3.55 && bite<speechEnd) {
      if (quip.hidden) {
        const options=lines.filter(line=>line!==lastLine);
        lastLine=options[Math.floor(Math.random()*options.length)];
        quip.textContent=lastLine;
        quip.hidden=false;
      }
    } else quip.hidden=true;
  }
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
    fish(t,lift,tilt);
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
      if (hull.naturalWidth && y<24) {
        ctx.globalAlpha = .5*(1-y/24);
        const bend=wave(boatX,y+12,t,breeze)*(1+y*.25);
        ctx.drawImage(hull,0,149-y*3,178,2,round(boatX+bend),12+y+round(lift*.4),round(boatWidth),1);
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
    if (now-previous >= 33) {
      if (inView) fishingTime+=(now-previous)/1000;
      paint(now/1000);
      previous = now;
    }
    frame = requestAnimationFrame(animate);
  }
  function syncLake() {
    cancelAnimationFrame(frame);
    if (!ctx || !source.naturalWidth || !visible || document.hidden) return;
    locate();
    previous = performance.now();
    if (reduced.matches) { fishingTime=0; paint(0); }
    else frame = requestAnimationFrame(animate);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncLake();
  }).observe(scene);
  new IntersectionObserver(([entry])=>{
    inView=entry.intersectionRatio>=.75;
  },{threshold:.75}).observe(boat);
  window.addEventListener('resize',syncLake);
  document.addEventListener('visibilitychange',syncLake);
  reduced.addEventListener('change',syncLake);
  source.onload = syncLake;
  source.src = 'assets/lake.png';

  const cursor = document.querySelector('#sailor');
  const sprite = cursor.querySelector('img');
  const joke = document.querySelector('#joke');
  let step = 0, hideJoke, motion, idleTimer;
  function stopMoving() {
    clearTimeout(idleTimer);
    cursor.classList.remove('walking','gliding');
  }
  function clearCursor() {
    document.documentElement.classList.remove('sailing');
    cursor.hidden = joke.hidden = true;
    motion?.cancel();
    stopMoving();
    clearTimeout(hideJoke);
  }
  fine.addEventListener('change',clearCursor);
  reduced.addEventListener('change',clearCursor);
  window.addEventListener('blur',clearCursor);
  document.documentElement.addEventListener('pointerleave',clearCursor);
  document.addEventListener('pointermove',e => {
    if (!fine.matches || e.pointerType !== 'mouse' || !sprite.naturalWidth) return clearCursor();
    cursor.hidden = false;
    document.documentElement.classList.add('sailing');
    cursor.classList.toggle('interactive',!!e.target.closest('button,a,select'));
    cursor.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
    if (!reduced.matches && (e.movementX || e.movementY)) {
      motion?.cancel();
      cursor.style.setProperty('--lean', Math.max(-12,Math.min(12,e.movementX*.85))+'deg');
      if (!cursor.matches('.walking,.gliding')) {
        cursor.classList.add(Math.random()<.25 ? 'gliding' : 'walking');
      }
      if (cursor.classList.contains('gliding')) {
        cursor.style.setProperty('--heading',Math.atan2(e.movementY,e.movementX)+'rad');
      }
      clearTimeout(idleTimer);
      idleTimer = setTimeout(stopMoving,180);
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
    if (cursor.hidden || !e.detail || e.target.closest('a,button,pre,select,label') || !window.getSelection().isCollapsed) return;
    joke.hidden = true;
    clearTimeout(hideJoke);
    motion?.cancel();
    stopMoving();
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
