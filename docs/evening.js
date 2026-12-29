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
  const lines = ["My mum thinks one day I'll be great at this.", "One big fish. Then I'll be happy.", "Okay, two big fish. Then I'll be happy.", "Bigger net. Bigger boat. No sleep.", "Another boot. Maybe this is who I am.", "Wait, duckling. Were you here this whole time?"];
  // These play after the treasure boot, then the story starts again.
  const after = ["I have learned nothing. Haha. Cast again.", "I know this ends badly. Haha. Watch me.", "I could row away. Watch how hard I'm not rowing. Haha. You want more? I'm not satisfied."];
  const treasureLine = 'Oh, treasure! But I have enough.';
  const pirateLine = 'Somewhere, a pirate is still hopping.';
  const rig = Object.fromEntries([...boat.querySelectorAll('[id]')].map(el=>[el.id,el]));
  let fishingTime = 0, inView = false, catchNo = -1, nextLine = 0, kind = 'boot', words = '';
  const catchInterval = 15;
  const reelStart = catchInterval - 1.85; // The boot breaks the surface 1.85 s into the tug.
  const speechEnd = 9; // long enough to read the longest line
  const lowerAt = 9.2;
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
    // Decided once per catch: a pirate boot 15% of the time, otherwise the next joke, with the treasure boot after the last one.
    const now = bite<0 ? -1 : Math.floor((fishingTime-reelStart)/catchInterval);
    if (now>catchNo) {
      catchNo = now;
      if (Math.random()<.15) { kind = 'pirate'; words = pirateLine; }
      else {
        const turn = nextLine++ % (lines.length+1+after.length);
        kind = turn===lines.length ? 'treasure' : 'boot';
        words = turn<lines.length ? lines[turn] : turn===lines.length ? treasureLine : after[turn-lines.length-1];
      }
    }
    ['boot','treasure','pirate'].forEach(k => rig[k].setAttribute('opacity',0));
    const shown = rig[kind];
    shown.setAttribute('opacity',progress(pull-.2,.22));
    shown.setAttribute('transform',`translate(${x} ${y}) rotate(${sin(bite*4)*12-12})`);
    rig.weeds.setAttribute('transform',`rotate(${sin(t*3)*9} -5 5)`);
    if (bite>=3.55 && bite<speechEnd) {
      if (quip.hidden) {
        quip.textContent=words;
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

  // Mouse pointer: a cream dot with a boomerang that fidgets by itself and does tricks on click.
  const cursor = document.querySelector('#sailor');
  const rang = cursor.querySelector('svg');
  const dot = cursor.querySelector('i');
  const joke = document.querySelector('#joke');
  const TIME = {twirl:900,rock:900,toss:850,flip:800,mini:1100,throw:3400,juggle:2500,fumble:3300,bonk:2300,corkscrew:2600};
  const TRICKS = ['throw','juggle','fumble','bonk','corkscrew'], WEIGHTS = [3,1.5,1.5,1.5,1.5];
  const SMALL = ['mini','twirl','toss','flip','rock'];
  const P = Math.PI, clamp = v => Math.max(0,Math.min(1,v)), inX = v => Math.max(22,Math.min(innerWidth-22,v));
  const arc = (ax,ay,cx,cy,h,p) => [ax+(cx-ax)*p, ay+(cy-ay)*p-4*h*p*(1-p)];
  let x=0, y=0, hx=0, hy=0, bx=0, by=0, ang=0, act=null, mood=WEIGHTS, clicks=0;
  let caught=-1e4, moved=-1e4, next=0, last='', loop, hideJoke;
  function start(n) { act={n,t:performance.now(),sx:bx,sy:by,a0:ang%360,dir:x>innerWidth/2?-1:1,mx:null}; }
  function pick() {
    if (clicks%4===0) mood = WEIGHTS.map(w=>w*(.5+Math.random()));
    let r = Math.random()*mood.reduce((s,w)=>s+w,0);
    for (let i=0;i<mood.length;i++) if ((r-=mood[i])<0) return TRICKS[i];
    return TRICKS[0];
  }
  function seg(t,D) {
    let u=t*D.reduce((s,v)=>s+v,0), i=0;
    while (i<D.length-1 && u>D[i]) u-=D[i++];
    return [i,clamp(u/D[i])];
  }
  function drawRang(now) {
    const moving = now-moved<400;
    if (!reduced.matches && now>next) {
      next = now+(moving?1900:3000);
      if (!act && Math.random()<(moving?.8:.6)) {
        const c = SMALL.filter(n=>n!==last);
        last = c[Math.floor(Math.random()*c.length)];
        start(last);
      }
    }
    hx+=(x+20-hx)*.3; hy+=(y+22-hy)*.3;
    let cx=hx, cy=hy, a=0, sc=1, flip=1, T=0, sq=1, hit=0;
    if (act) {
      const t=clamp((now-act.t)/TIME[act.n]), s=Math.sin(P*t), e=t*t*(3-2*t);
      const fx=act.sx+(hx-act.sx)*e, fy=act.sy+(hy-act.sy)*e, d=act.dir;
      a=act.a0*(1-e);
      if (act.n==='twirl') a+=720*e;
      if (act.n==='rock') a+=Math.sin(4*P*t)*26;
      if (act.n==='toss') { cy-=38*s; a+=360*e; }
      if (act.n==='flip') { flip=Math.cos(4*P*e); cy-=14*s; }
      if (act.n==='mini') { cx=fx+d*44*(1-Math.cos(2*P*e)); cy=fy-40*Math.sin(2*P*e); a+=1440*e*d; }
      if (act.n==='throw') {
        const R=Math.max(100,Math.min(300,((d>0?innerWidth-act.sx:act.sx)-20)/1.12)), H=Math.max(90,Math.min(210,act.sy-40));
        const pull=t<.09?Math.sin(P/2*t/.09):Math.max(0,1-(t-.09)/.1);
        const u=clamp((t-.09)/.71), w=u+.08*Math.sin(2*P*u), q=2*P*w, h=clamp((t-.8)/.2), hs=h*h*(3-2*h);
        const far=(1-Math.cos(q))/2, v=clamp((t-.09)/.91), lay=clamp((v-.35)/.45);
        cx=fx+d*R*(.62*Math.sin(q)+.38*(1-Math.cos(q)))-d*28*pull+d*9*Math.sin(3*P*h)*(1-h);
        cy=fy-H*far-46*w*(1-hs)+12*pull;
        sc=1-.52*far; T=d*(16+74*lay*lay*(3-2*lay)); sq=1-.58*Math.min(1,v*9,(1-t)*10);
        a+=d*360*18*(v+.15*v*v*v)/1.15-d*45*pull;
      }
      if (act.n==='juggle') {
        const [i,p]=seg(t,[7.7,9.5,12.2,7.7]), top=y-16;
        const A=i===0?[act.sx,act.sy]:[x,top], B=i===3?[hx,hy]:[x,top];
        [cx,cy]=arc(A[0],A[1],B[0],B[1],[60,90,150,60][i],p);
        if (i>0&&i<3) cx+=(i===1?16:-16)*Math.sin(P*p);
        a+=d*360*(i+p); if (i>0&&p<.1) hit=1-p/.1;
      }
      if (act.n==='fumble') {
        const [i,p]=seg(t,[.9,.5,.45,.27,.5,.65]), F=innerHeight-24;
        if (i>0&&act.mx===null) { act.mx=inX(hx+26*d); act.my=hy-6; }
        const X1=act.mx, X2=inX(X1+60*d), X3=inX(X1+94*d), X4=inX(X1+110*d);
        if (i===0) { cx=act.sx+(hx+26*d-act.sx)*p+d*150*Math.sin(P*p); cy=act.sy+(hy-6-act.sy)*p-90*Math.sin(P*p); a+=d*720*p; }
        if (i===1) { [cx,cy]=arc(X1,act.my,X2,F,50,p); a+=d*(720+380*p); }
        if (i===2) { [cx,cy]=arc(X2,F,X3,F,60,p); a+=d*(1100+340*p); }
        if (i===3) { [cx,cy]=arc(X3,F,X4,F,20,p); a+=d*(1440+135*p); }
        if (i===4) { cx=X4; cy=F; a+=d*(1575+14*Math.sin(6*P*p)*(1-p)); }
        if (i===5) { [cx,cy]=arc(X4,F,hx,hy,110,p); a+=d*(1575+585*p); }
      }
      if (act.n==='bonk') {
        const [i,p]=seg(t,[.9,.55,.7]), tx=inX(x+d*170);
        if (i===0) { [cx,cy]=arc(act.sx,act.sy,tx,-50,0,p); cx+=d*70*Math.sin(P*p); a+=d*720*p; }
        if (i===1) { const q=p*p; cx=tx+(x-tx)*q; cy=-50+(y-14+50)*q; a+=d*(720+720*q); }
        if (i===2) { [cx,cy]=arc(x,y-14,hx,hy,100,p); a+=d*(1440+720*p); if (p<.25) hit=1-p/.25; }
      }
      if (act.n==='corkscrew') {
        const q=7*P*e, r=85*s;
        cx=fx+d*r*Math.sin(q); cy=fy-150*Math.pow(s,.8)+r*.3*(1-Math.cos(q));
        sc=1+.55*s*Math.cos(q); flip=Math.cos(6*P*e); a+=1440*e*d;
      }
      if (t>=1) { if (TRICKS.includes(act.n)) caught=now; act=null; }
    }
    const c=(now-caught)/280; if (c<1) sc*=1+.35*Math.sin(P*c);
    bx=cx; by=cy; ang=a;
    rang.style.transform=`translate(${cx-20}px,${cy-20}px) rotate(${T}deg) scale(${sc*flip*sq},${sc}) rotate(${a-T}deg)`;
    dot.style.transform=`translate(${x-4.5}px,${y-4.5}px) scale(${1+hit},${1-.6*hit})`;
    loop=requestAnimationFrame(drawRang);
  }
  function clearCursor() {
    cancelAnimationFrame(loop);
    clearTimeout(hideJoke);
    document.documentElement.classList.remove('sailing');
    cursor.hidden=joke.hidden=true;
    act=null;
  }
  fine.addEventListener('change',clearCursor);
  reduced.addEventListener('change',clearCursor);
  window.addEventListener('blur',clearCursor);
  document.documentElement.addEventListener('pointerleave',clearCursor);
  document.addEventListener('pointermove',e => {
    if (!fine.matches || e.pointerType!=='mouse') return clearCursor();
    const now=performance.now();
    if (cursor.hidden) {
      x=e.clientX; y=e.clientY; bx=hx=x+20; by=hy=y+22; next=now+2000;
      cursor.hidden=false;
      document.documentElement.classList.add('sailing');
      loop=requestAnimationFrame(drawRang);
    }
    if (Math.hypot(e.clientX-x,e.clientY-y)>2) {
      if (now-moved>400) next=Math.min(next,now+900);
      moved=now;
    }
    x=e.clientX; y=e.clientY;
    cursor.classList.toggle('interactive',!!e.target.closest('button,a,select'));
  });
  document.addEventListener('click',e => {
    if (cursor.hidden || !e.detail || e.target.closest('a,button,pre,select,label') || !window.getSelection().isCollapsed) return;
    if (!reduced.matches && !(act && TRICKS.includes(act.n))) start(pick());
    if (++clicks%5) return;
    clearTimeout(hideJoke);
    joke.hidden=false;
    joke.style.left=Math.max(8,Math.min(e.clientX+8,innerWidth-joke.offsetWidth-10))+'px';
    joke.style.top=(e.clientY>joke.offsetHeight+18 ? e.clientY-joke.offsetHeight-12 : e.clientY+31)+'px';
    hideJoke=setTimeout(()=>joke.hidden=true,3400);
  });
})();