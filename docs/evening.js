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
  // Keep the trail on the lake artwork's pixel grid, above the hills.
  const sky = document.createElement('canvas');
  sky.width = 640;
  sky.height = 100;
  sky.style.cssText = 'position:absolute;inset:0 auto auto 0;width:100%;height:40%;z-index:1';
  scene.append(sky);
  const light = sky.getContext('2d');
  const starInterval = () => 5 + Math.random()*10; // Seconds of visible animation between starts.
  let untilStar = starInterval(), untilBigCheck = 10, bigPending = false, meteor = null;
  function shootStar(dt) {
    untilStar -= dt;
    // Roll once per ten visible seconds. A big streak gets the sky to itself.
    untilBigCheck -= dt;

    if (untilBigCheck <= 0) {
      untilBigCheck = 10 + untilBigCheck % 10;
      if (Math.random() < 1/3) bigPending = true;
    }
    // Defer the visual event too. Never fire a second star over a punchline.
    // Coalesce missed requests so returning to the tab cannot create a burst.
    if (!meteor && (bigPending || untilStar <= 0) && !talk && joke.hidden && (!inView || (freeToSpeak() && !reeling()))) {
      const big = bigPending;
      bigPending = false;
      untilStar = starInterval();
      // The edges of the artwork are cropped differently on narrow screens.
      const bounds = scene.getBoundingClientRect();
      const right = Math.min(640, (document.documentElement.clientWidth-bounds.left)*640/bounds.width) - 10;
      const left = big ? moonX - (innerWidth <= 760 ? 65 : 74) : moonX + 26;
      const span = (right-left)*(big ? .96 : .58 + Math.random()*.32);
      const x = left + Math.random()*(right-left-span);
      const west = big || Math.random() < .5;
      meteor = {
        big, x: west ? x+span : x, dx: west ? -span : span,
        y: (innerWidth <= 760 ? 32 : 7) + Math.random()*(big ? 6 : 16),
        dy: big ? 54 : 24 + Math.random()*18, age: 0, duration: big ? 1.35 : .72 + Math.random()*.26
      };
      reactToStar(big, meteor.x+meteor.dx*.5);
    } else if (meteor) meteor.age += dt;
    if (!meteor) return;
    light.clearRect(0,0,sky.width,sky.height);
    const {x,y,dx,dy,age,duration} = meteor;
    const p = age/duration;
    if (p >= 1) { meteor = null; return; }
    const glow = progress(p,.14) * progress(1-p,.38);
    // A short amber tail grows behind the cream core and burns away at the end.
    const length = meteor.big ? Math.min(p,.56,2*(1-p)) : Math.min(p,.32,1-p);
    for (let i=0; i<length*Math.abs(dx); i++) {
      const offset = i/Math.abs(dx);
      light.globalAlpha = glow*(1-offset/length)**1.5;
      light.fillStyle = i<6 ? '#ffe3b5' : '#ffbb85';
      const tx = Math.round(x+dx*(p-offset)), ty = Math.round(y+dy*(p-offset));
      if (meteor.big) {
        const radius = Math.round(2*(1-offset/length));
        light.fillStyle = '#ffab5838';
        light.fillRect(tx,ty-radius-2,1,2*radius+5);
        light.fillStyle = i<18 ? '#fff0c5' : '#ffc082';
        light.fillRect(tx,ty-radius,1,2*radius+1);
      } else light.fillRect(tx,ty,1,1);
    }
    const cx = Math.round(x+dx*p), cy = Math.round(y+dy*p);
    if (meteor.big) {
      const halo = light.createRadialGradient(cx,cy,0,cx,cy,15);
      halo.addColorStop(0,'#ffda8f');
      halo.addColorStop(1,'#ff9b4600');
      light.globalAlpha = glow;
      light.fillStyle = halo;
      light.fillRect(cx-15,cy-15,30,30);
      light.fillStyle = '#fff4cf';
      light.fillRect(cx-3,cy-2,7,5);
      light.fillRect(cx-2,cy-3,5,7);
      light.fillRect(cx-7,cy,15,1);
      light.fillRect(cx,cy-7,1,15);
      return;
    }
    light.globalAlpha = glow*.32;
    light.fillStyle = '#ffd098';
    light.fillRect(cx-2,cy,5,1);
    light.fillRect(cx,cy-2,1,5);
    light.globalAlpha = glow;
    light.fillStyle = '#fff6d9';
    light.fillRect(cx,cy,2,2);
  }
  const source = new Image();
  const moon = scene.querySelector('.moon');
  const boat = scene.querySelector('.boat');
  const hull = boat.querySelector('img');
  // Animate the cloth on the original sprite grid. Keep the mast and hull rigid.
  const fabric = document.createElement('canvas');
  fabric.width = 178;
  fabric.height = 152;
  fabric.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated';
  const cloth = fabric.getContext('2d');
  let lastPose = -1;
  function sail(t, breeze) {
    if (!cloth || !hull.naturalWidth) return;
    if (reduced.matches) {
      fabric.hidden = true;
      hull.style.visibility = '';
      lastPose = -1;
      return;
    }
    // Hold the cloth poses at 12 fps while the boat rocks smoothly.
    const pose = Math.floor(t*12);
    if (pose === lastPose) return;
    lastPose = pose;
    const time = pose/12;
    const {sin,round,PI} = Math;
    const gust = .55 + .45*breeze;
    const beat = time*2.8 + .48*sin(time*1.7);
    cloth.imageSmoothingEnabled = false;
    cloth.clearRect(0,0,178,152);
    cloth.drawImage(hull,0,0);
    cloth.clearRect(0,0,112,109);
    cloth.clearRect(129,2,39,35);
    cloth.clearRect(125,37,53,80);

    // The large sail bows between its upper and lower ties. Each row
    // stretches toward the free edge, leaving the vertical seam at x=112.
    for (let y=0; y<109; y++) {
      const v = y/108;
      const wave = sin(beat-4*v) + .28*sin(2*beat-7*v);
      const bow = round(sin(PI*v)*(3 + gust*(6*wave + 4*breeze)));
      cloth.drawImage(hull,0,y,112,1,-bow,y,112+bow,1);
    }
    // The smaller sail takes the gust a few frames later.
    for (let x=125; x<178; x++) {
      const u = (x-125)/52;
      const lift = round(sin(PI*u)*(1 + 4*gust*sin(beat-.8-3*u)));
      cloth.drawImage(hull,x,37,1,80,x,37+lift,1,80);
    }
    // Stepped bands of light travel across the folds, clipped to the cloth.
    cloth.globalCompositeOperation = 'source-atop';
    for (let x=0; x<178; x++) {
      if (x>=112 && x<129) continue;
      const main = x<112;
      const u = main ? (112-x)/112 : (x-129)/49;
      const fold = sin(beat-5*u-(main ? 0 : .8));
      const top = round((main ? 21+86*u : 58-13*u) + 6*gust*fold);
      const depth = round((main ? 22 : 15)*sin(PI*u));
      cloth.fillStyle = 'rgba(255,211,176,'+(.042+.022*fold)+')';
      cloth.fillRect(x,top,1,depth);
      cloth.fillStyle = 'rgba(25,18,44,.11)';
      cloth.fillRect(x,top+depth,1,round(depth*.55));
    }
    cloth.globalCompositeOperation = 'source-over';

    // Faster waves run from the flagpole out to the forked tip.
    for (let x=129; x<168; x++) {
      const u = (x-129)/36;
      const phase = time*7.6 - u*6 + .6*sin(beat);
      const flap = round(u*(3+2*breeze)*(sin(phase)+.32*sin(phase*2+.8)));
      cloth.drawImage(hull,x,2,1,35,x,2+flap,1,35);
      if (x>131 && Math.cos(phase)>.35) {
        cloth.globalCompositeOperation = 'source-atop';
        cloth.fillStyle = 'rgba(255,188,119,.16)';
        cloth.fillRect(x,7+flap,1,23);
        cloth.globalCompositeOperation = 'source-over';
      }
    }
    if (!fabric.parentNode) hull.after(fabric);
    fabric.hidden = false;
    hull.style.visibility = 'hidden';
  }
  const quip = boat.querySelector('.fish-quip');
  quip.style.bottom = '51%';
  quip.style.overflowWrap = 'anywhere';
  const rig = Object.fromEntries([...boat.querySelectorAll('[id]')].map(el=>[el.id,el]));
  // One roll per event. Each entry is a whole exchange, spoken only by the turtle.
  const odds = {boot:.65, pirate:.90, treasure:1, star:.75, huge:.55};
  const stories = {
    boot: [
      ["WHO KEEPS THROWING SHOES IN HERE?!"],
      ["Somewhere, a fish is walking home barefoot."],
      ["OH MY GOD, ANOTHER ONE!", "DUCK! WE CAN OPEN A SHOP!"],
      ["I’m gonna fail again, aren’t I?", "HAHAHA, oh man…", "I can’t WAIT. Let’s do it again!"],
      ["DUCK! HE GOT ME!", "I pulled. He pulled back.", "THE BOOT CAUGHT A TURTLE!"],
      ["Dude, this wasn’t the plan.", "I hate it.", "HAHAHA, I LOVE IT."],
      ["Mum said I’d be great at this one day.", "She asked if I’m eating enough."],
      ["Dude… this one’s my size.", "That’s weirdly thoughtful."]
    ],
    pirate: [
      ["YOOOOO! LIMITED EDITION!", "Dude, this wasn’t the plan.", "I love it."],
      ["Somewhere, a pirate is still hopping.", "HAHAHAHA."],
      ["I’M THE CAPTAIN NOW!", "You’re still the duck."]
    ],
    treasure: [
      ["OH MY GOD.", "DUCK.", "I’M RICH! QUIT YOUR JOB!", "Wait… what do you do?"],
      ["DUCK! WE’RE GETTING WIFI!", "IN THE MIDDLE OF THE LAKE!", "HAHAHAHA."],
      ["BROOOOOO! WE’RE RICH!", "Hold on…", "I think happiness is experiencing me."],
      ["Oh, treasure!", "But I have enough.", "Yeah. I have enough."],
      ["DUCK, WE’RE RICH!", "We can go anywhere!", "To the moon, then?", "That bitch follows me everywhere. I wanna know what his deal is."],
      ["Mum’s the first person I wanna call.", "I’m sorry I didn’t listen, Mum.", "I hope you’ll forgive me."],
      ["WE’RE RICH! A BIGGER BOAT!", "A BIGGER NET!", "A BIGGER DUCK!", "Kidding. All those lights, all that money…", "We already had enough.", "I’m already way too blinded by them."]
    ],
    duck: [
      ["Bro…", "You’re so yellow.", "I love that about you."],
      ["HAHAHAHA.", "Look at your little feet, man."],
      ["Dude… out of all the ducks…", "God matched us.", "Or was it random selection?", "Either way, weird pair, eh?"],
      ["You’re one of my favourite arrangements of atoms in this world."],
      ["DUCK! ACT NATURAL.", "SOMEONE’S WATCHING."],
      ["Dude, we’re gonna be such funny old guys.", "Then what? Purgatory or straight to heaven?", "You’ll get straight in. Wait for me, yeah?"],
      ["Wait, duckling. Were you here this whole time?", "Man, I got blinded by all the lights in life."],
      ["You don’t talk much, do you?", "I like that.", "Are you a master? Like Master Yoda?", "Promise me you’ll stop at master.", "One PhD later…", "Most doctors turn evil. Think Doctor Doom."],
      ["You drive.", "I’m emotionally unavailable."],
      ["Dude, I can’t believe God let us be like this…", "Wait…", "Aren’t we thinking about God the wrong way?", "I don’t think it works the way we’ve been told.", "Isn’t most of it metaphorical?", "And here we are, taking everything literally."],
      ["How’d you get a part in Tom and Jerry but miss Kung Fu Panda?", "They went with a goose?!"]
    ],
    thought: [
      ["Bro… what if fish think we’re flying?", "Are we their gods?"],
      ["DUDE.", "WE’RE FLOATING ON A DRINK."],
      ["Dude. The moon’s following us AGAIN.", "Should I call the police?"],
      ["Bro… I take my house EVERYWHERE.", "That’s actually insane."],
      ["Imagine being a fish…", "And finding out about trees."],
      ["Dude, water is so good at being water.", "Does it know?", "Water is just too perfect at being itself…", "Shouldn’t water be the enlightened master?", "And aren’t we the fools then?"],
      ["Bro… yesterday was once the future.", "Time passes like…"],
      ["Who taught the first bird how to fly?"],
      ["Billions of years of the universe…", "And here we are.", "Doing what…?", "I once concluded appreciation is a vegetable, not a treat.", "But I wouldn’t, cuz it’s fun."],
      ["Dude… I hope tomorrow has another one of these."]
    ],
    star: [
      ["YOOOOOOOO! DID YOU SEE THAT?!"],
      ["DUDE, A STAR JUST FELL!", "Is he okay?"],
      ["Bro… the sky just did a little trick.", "For us?", "Or did we just make the whole sky about us?", "BAKA!"],
      ["Dude, I think the universe just winked at us."]
    ],
    huge: [
      ["HOLYYYYYYYY!", "DUCK! THAT ONE WAS HUGE!", "DO WE GET TWO WISHES?!", "I just want to experience this very moment to its fullest."],
      ["DUCK! Look at the lake!", "I saw it twice!", "Once up there. Once down here."],
      ["BRO, THAT ONE HAD A TAIL!", "I forgot to make a wish.", "I was too busy looking."]
    ],
    viewer: [
      ["You’ve been watching me fish for HOW LONG?"],
      ["Bro. Your code isn’t gonna write itself.", "Oh, dude… who am I kidding?"],
      ["I know you’re procrastinating.", "Me too. Enjoy, dude.", "FUN FUN UN UN NNNN!", "Are we happy here in the happy world, in the happy world?"],
      ["You came here for a color theme.", "Now you’re watching a turtle fish.", "Life’s beautiful, man.", "But is it?", "Is yours right now?"],
      ["Hey, you. Yeah, you.", "Hope you’re having a good day, man.", "I’m not. I wish I had a boomerang like yours.", "Then my life would be better."]
    ]
  };

  // Draw without replacement. Keep the last pick out of the first draw of a new round.
  const bags = new Map();
  function pickStory(group) {
    const pool = stories[group];
    let bag = bags.get(group);
    if (!bag) {
      bag = {left:[], last:null};
      bags.set(group,bag);
    }
    if (!bag.left.length) bag.left = pool.slice();
    const choices = bag.left.filter(s=>s!==bag.last);
    const next = choices[Math.floor(Math.random()*choices.length)] || bag.left[0];
    bag.left.splice(bag.left.indexOf(next),1);
    bag.last = next;
    return next;
  }

  let fishingTime = 0, inView = false, kind = 'boot';
  let nextBite = 13.15, biteStart = -100, landed = true, ordinaryCatches = 0;
  let boots = 0, dualBootTold = false, sawBoomerang = false;
  let talk = null, quietUntil = 0, nextIdle = 25 + Math.random()*30;
  let skyUntil = 0, skySide = 1, viewerDue = false;
  const lowerAt = 9.2;
  const freeToSpeak = () => !talk && fishingTime >= quietUntil;
  const reeling = () => fishingTime-biteStart < 3.1;
  function say(group, lines = pickStory(group), delay = .32) {
    const turnAt = group==='duck' ? 0 : lines.findIndex(line=>/duck|your job|you do\?|two wishes/i.test(line));
    talk = {group, lines, turnAt, index:-1, next:fishingTime+delay, began:fishingTime, beat:fishingTime};
  }
  // A single clock owns every bubble, including the silence between lines.
  function updateSpeech() {
    if (!talk) return;
    if (!quip.hidden) {
      const fade = Math.min(1,(fishingTime-talk.beat)/.14,(talk.next-fishingTime)/.14);
      quip.style.opacity = Math.max(0,fade);
      quip.style.transform = 'translateY('+(1-fade)*3+'px)';
    }
    if (fishingTime < talk.next) return;
    if (!quip.hidden) {
      quip.hidden = true;
      if (talk.index === talk.lines.length-1) {
        talk = null;
        quietUntil = fishingTime + 1.25;
      } else {
        talk.next = fishingTime + (talk.index===talk.lines.length-2 ? .54 : .26);
      }
      return;
    }
    const line = talk.lines[++talk.index];
    talk.beat = fishingTime;
    talk.next = fishingTime + 1.05 + line.length*.052;
    quip.style.opacity = 0;
    quip.textContent = line;
    quip.hidden = false;
  }
  function reactToStar(big, x) {
    if (!inView) return;
    skyUntil = fishingTime + (big ? 1.85 : 1.25);
    skySide = x > boatX+boatWidth*.2 ? 1 : -1;
    const group = big ? 'huge' : 'star';
    if (Math.random() < odds[group]) say(group, pickStory(group), .42);
    else quietUntil = skyUntil;
  }
  function updateFishing(dt) {
    fishingTime += dt;
    updateSpeech();
    if (!landed && fishingTime-biteStart >= 2.85) {
      landed = true;
      if (kind==='boot') boots++;
      if (Math.random() < odds[kind]) {
        if (kind==='boot' && boots>=2 && !dualBootTold) {
          dualBootTold = true;
          say(kind, ["Another boot?!", boots===2 ? "Wait, I have two now." : "Wait… put those two together.", "HAHAHA. Dual boot."]);
        } else say(kind);
      } else quietUntil = fishingTime+1.3;
    }
    if (!freeToSpeak() || reeling() || meteor) return;
    if (fishingTime >= nextBite) {
      biteStart = fishingTime;
      nextBite = biteStart + 15;
      landed = false;
      kind = Math.random()<.15 ? 'pirate' : ordinaryCatches++%10===6 ? 'treasure' : 'boot';
    } else if (viewerDue || fishingTime >= nextIdle) {
      if (viewerDue) {
        viewerDue = false;
        if (!sawBoomerang) {
          sawBoomerang = true;
          say('viewer', ["DUDE, WHERE DID YOU GET THAT BOOMERANG?!"]);
        } else say('viewer');
      } else {
        say(Math.random()<.12 ? 'viewer' : Math.random()<.55 ? 'duck' : 'thought');
      }
      nextIdle = fishingTime + 25 + Math.random()*30;
    }
  }
  // The original art combines both characters into paths of one-pixel runs.
  // Separate those runs once, so the head and duck have independent pivots.
  function svg(parent, tag, attrs={}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
    parent.append(el);
    return el;
  }
  const stillArt = rig.angler.cloneNode(true);
  stillArt.removeAttribute('id');
  stillArt.querySelector('#eyes')?.remove();
  stillArt.setAttribute('display','none');
  rig.angler.after(stillArt);
  const art = [...rig.angler.querySelectorAll('path')];
  const shell = svg(rig.angler,'g'), head = svg(rig.angler,'g'), duck = svg(rig.angler,'g');
  const ink = '#231820';
  svg(shell,'path',{fill:ink,d:'M34 98h19v4h-8v15H33v-15h1z'});
  svg(shell,'path',{fill:'#a8bd6a',d:'M34 100h10v16H34z'});
  svg(shell,'path',{fill:'#6b7a3a',d:'M45 99h9v1h2v4H45z'});
  for (const path of art) {
    const fill = path.getAttribute('fill');
    const parts = new Map([[head,''],[shell,''],[duck,'']]);
    for (const match of path.getAttribute('d').matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
      const x=+match[1], y=+match[2], width=+match[3];
      // Eye, smile and duck eye get articulated replacements below.
      if (fill===ink && ((x>=25 && x<=32 && y>=98 && y<=100) ||
          (x>=23 && x<=29 && y>=105 && y<=107) || (x>=47 && x<=49 && y<=91))) continue;
      const edge = y<94 ? 43 : y<97 ? 45 : 46;
      for (let col=x; col<x+width; col++) {
        const isDuck = (y<=101 && col>=edge) || fill==='#e8913a';
        const isHead = y<=110 && col<45 && !['#6b7a3a','#8c9c52','#465022'].includes(fill);
        const layer = isDuck ? duck : isHead ? head : shell;
        parts.set(layer,parts.get(layer)+'M'+col+' '+y+'h1v1h-1z');
      }
    }
    for (const [layer,d] of parts) if (d) svg(layer,'path',{fill,d});
    path.remove();
  }
  // Fill the pixels vacated by the original expressions.
  svg(head,'path',{fill:'#a8bd6a',d:'M25 98h8v3h-8zM23 105h9v3h-9zM41 93h1v1h-1z'});
  svg(head,'path',{fill:ink,d:'M41 93h2v1h-2zM43 95h1v2h-1zM43 97h2v5h-1z'});
  svg(head,'path',{fill:ink,d:'M28 111h10v1H28zM38 110h4v1h-4zM42 107h1v3h-1z'});
  svg(duck,'path',{fill:'#f7dc6a',d:'M47 90h3v2h-3z'});
  const eye = svg(head,'path',{fill:ink});
  const mouth = svg(head,'path',{fill:ink});
  const duckEye = svg(duck,'path',{fill:ink});
  const put = (el,value) => el.setAttribute('transform',value);
  function actOut(pull,flick) {
    if (reduced.matches) {
      stillArt.removeAttribute('display');
      rig.angler.setAttribute('display','none');
      return;
    }
    if (rig.angler.hasAttribute('display')) {
      rig.angler.removeAttribute('display');
      stillArt.setAttribute('display','none');
    }
    const t = fishingTime;
    const group = talk?.group;
    const line = quip.hidden ? '' : quip.textContent;
    const age = talk ? t-talk.began : 0;
    const elapsed = talk ? t-talk.beat : 0;
    const skyward = t < skyUntil;
    const astonished = ((group==='treasure' || group==='huge') && talk.index<=0) || line.endsWith('!');
    const laughing = /HAHA|FUN FUN|little feet/.test(line);
    const facingDuck = talk && talk.turnAt>=0 && talk.index+(quip.hidden ? 1 : 0)>=talk.turnAt;
    const right = skyward ? skySide>0 : facingDuck;
    const nod = line ? Math.sin(Math.min(1,elapsed/.52)*Math.PI) : 0;
    const hop = laughing ? 3.3*Math.abs(Math.sin(elapsed*11)) : astonished ? 2*nod : 0;
    const lean = pull*7-flick*3 + (astonished ? 6*nod : 0);
    put(rig.angler,'rotate('+lean+' 47 117)');
    const angle = skyward ? 31 : (group==='thought' ? 9 : 0) + (laughing ? 12 : 0) +
      (right ? 6 : -pull*6) - 6*nod + 1.8*Math.sin(t*2.1);
    // Pivot the head at the neck. Keep the rod and hand fixed when laughing.
    put(head,'translate('+(right ? 33 : 31)+' '+(100-hop)+') scale('+(right ? -1 : 1)+' 1) rotate('+angle+') translate(-31 -100)');
    // Keep the original happy arc in every pose, flattening it briefly to blink.
    const blink = (t+1.2)%4.73 < .16;
    eye.setAttribute('d', blink ? 'M26 100h6v1h-6z' :
      'M27 98h4v1h-4zM26 99h1v1h-1zM31 99h1v1h-1zM25 100h1v1h-1zM32 100h1v1h-1z');
    const open = line && (laughing || Math.sin(elapsed*18)>.05);
    mouth.setAttribute('d',open ? 'M23 105h8v2h-2v2h-4v-2h-2z' :
      'M23 105h1v1h2v1h1v-1h2v-1h2v1h-2v1h-2v1h-1v-1h-2v-1h-1z');
    // A silent, slightly late head tilt, with an independent blink.
    const listen = facingDuck ? progress(age-.38,.4) : 0;
    const tilt = skyward ? 18 : listen*(12+4*Math.sin(age*3)) + 2*Math.sin(t*1.8);
    put(duck,'translate('+(3+listen*1.5)+' '+(-.65*Math.sin(t*2.3)-hop*.3)+') rotate('+tilt+' 50 100)');
    duckEye.setAttribute('d', t && (t%3.81<.16 || (listen && elapsed>.55 && elapsed<.71)) ?
      'M47 91h3v1h-3z' : 'M48 90h1v1h1v1h-1v-1h-1v1h-1v-1h1z');
  }
  function progress(value, duration) {
    const x = Math.min(1,Math.max(0,value/duration));
    return x*x*(3-2*x);
  }
  function fish(t, lift, tilt) {
    const {sin} = Math;
    const bite = fishingTime-biteStart;
    const tug = progress(bite,.2)*(1-progress(bite-1.2,.4));
    const pull = progress(bite-1.4,1.45)*(1-progress(bite-lowerAt,1.3));
    const flick = tug*sin(bite*14);
    const tipX = -35+pull*15+flick;
    const tipY = 80+flick*4+tug*6-21*pull+sin(t)*1.3;
    const x = tipX+sin(t*1.4)*2+flick*4+pull*5*sin(bite*4);
    const water = 160 + sin(t*2.1)*1.3 - lift*178/boat.offsetWidth + tilt*2;
    const y = water + tug*4 + flick*2 - 62*pull;
    rig.pole.setAttribute('d',`M34 111 Q${1+pull*14} ${71-26*pull} ${tipX} ${tipY}`);
    rig.thread.setAttribute('d',`M${tipX} ${tipY} Q${x+3+flick*3} ${(tipY+y)/2} ${x} ${y}`);
    rig.float.setAttribute('transform',`translate(${x} ${y})`);
    actOut(pull,flick);
    rig.wake.setAttribute('cx',pull>.1?-35:x);
    rig.wake.setAttribute('cy',water);
    rig.wake.setAttribute('rx',7+sin(t*3)*2+tug*5+pull*12);
    rig.wake.setAttribute('opacity',.65*(1-pull));
    ['boot','treasure','pirate'].forEach(k => rig[k].setAttribute('opacity',0));
    const shown = rig[kind];
    shown.setAttribute('opacity',progress(pull-.2,.22));
    shown.setAttribute('transform',`translate(${x} ${y}) rotate(${sin(bite*4)*12-12})`);
    rig.weeds.setAttribute('transform',`rotate(${sin(t*3)*9} -5 5)`);
  }
  let moonX, boatX, boatWidth;
  function locate() {
    const room = document.documentElement.clientWidth - boat.getBoundingClientRect().left;
    quip.style.maxWidth = Math.min(220,innerWidth*.62,room-boat.offsetWidth*.16-10)+'px';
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
    sail(t,breeze);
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
        ctx.drawImage(fabric.hidden || !fabric.parentNode ? hull : fabric,0,149-y*3,178,2,round(boatX+bend),12+y+round(lift*.4),round(boatWidth),1);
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
      const dt = (now-previous)/1000;
      if (inView) updateFishing(dt);
      if (light) shootStar(dt);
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
    if (reduced.matches) {
      meteor = null;
      light?.clearRect(0,0,sky.width,sky.height);
      quip.hidden = true;
      talk = null;
      viewerDue = bigPending = false;
      quietUntil = skyUntil = 0;
      biteStart = -100;
      landed = true;
      nextBite = fishingTime+13.15;
      nextIdle = fishingTime+25+Math.random()*30;
      paint(0);
    }
    else frame = requestAnimationFrame(animate);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncLake();
  }).observe(scene);
  new IntersectionObserver(([entry])=>{
    inView=entry.intersectionRatio>=.75;
    if (inView) joke.hidden=true;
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
    if (++clicks%5 || reduced.matches) return;
    if (inView) {
      if (freeToSpeak() && !reeling()) viewerDue = true;
      return;
    }
    clearTimeout(hideJoke);
    joke.hidden=false;
    joke.style.left=Math.max(8,Math.min(e.clientX+8,innerWidth-joke.offsetWidth-10))+'px';
    joke.style.top=(e.clientY>joke.offsetHeight+18 ? e.clientY-joke.offsetHeight-12 : e.clientY+31)+'px';
    hideJoke=setTimeout(()=>joke.hidden=true,3400);
  });
})();
