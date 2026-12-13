/* Keep running: the game */
(() => {
  const wrap=document.getElementById('gameWrap');
  const cvs=document.getElementById("gameCanvas");
  const ctx=cvs.getContext('2d');
  const W=800,H=240,GROUND=204,PX=4;
  const ov=document.getElementById('ov'), ovTitle=document.getElementById('ovTitle'), ovText=document.getElementById('ovText'), ovBtn=document.getElementById('ovBtn');
  const hDist=document.getElementById('hDist'), hStab=document.getElementById('hStab'), hBest=document.getElementById('hBest');
  const COL={h:'#2b1d14',s:'#c98a5c',e:'#120c24',t:'#e2b867',p:'#5b4fae',b:'#e6eaf2'};
  const SPR={
    run1:["...hhhh...","..hhhhhh..","..hhssss..","..hssses..","...ssss...","....ss....","..tttttt..",".s.tttt.s.","...tttt...","...pppp...","..pp..pp..",".pp....pp.",".p......p.","bb......bb"],
    run2:["...hhhh...","..hhhhhh..","..hhssss..","..hssses..","...ssss...","....ss....","..tttttt..","..stttts..","...tttt...","...pppp...","....pp....","....pp....","...ppp....","...bbbb..."],
    jump:["...hhhh...","..hhhhhh..","..hhssss..","..hssses..","...ssss...","s...ss...s",".stttttts.","...tttt...","...tttt...","...pppp...","..pp..pp..","..bp..pb..","..........",".........."],
    duck:["......hhhh....",".....hhhhhh...","..tttthhssss..",".ttttthsssse..","ptttttt.ssss..","pp.ttttts.....","pp..pp........","bb..bb........"],
    dead:["..........","..........","..........","..........","..........","..........","..........","...hhhh...","..hhhhhh..",".thhsxsx..","tttssssss.","ttttttpppp","s.ttttpppb","......pp.b"]
  };
  COL.x='#ff6e6e';
  const CLOCK=["..rrrrr..",".rwwwwwr.","rwwwkwwwr","rwwwkwwwr","rwwwkkkwr","rwwwwwwwr","rwwwwwwwr",".rwwwwwr.","..rrrrr.."];
  const ENV=["rrrrrrrrrrr","rwwwwwwwwwr","rrwwwwwwwrr","rwrwwwwwrwr","rwwrrrrrwwr","rwwwwwwwwwr","rrrrrrrrrrr"];
  const CLOUD=["....rrrr......","..rrrrrrrr....",".rrrrrrrrrrrr.","rrrrrrrrrrrrrr","rrrrrrrrrrrrrr",".rrrrrrrrrrrr.","...r..r...r...","..r..r...r...."];
  const BIRD1=["r.........r","rr.......rr",".rr.....rr.","..rrrrrrr..","...rkrrr...","....rrr...."];
  const BIRD2=["...........","...........","...........","rrrrrrrrrrr","...rkrrr...","....rrr...."];
  const ORB=["..ggg..",".ggggg.","gg.g.gg","gggg.gg","gg.g.gg",".ggggg.","..ggg.."];
  const PAL={r:'#ff6e6e',w:'#e6eaf2',k:'#120c24',a:'#ffb547',g:'#5cd68e'};

  function spr(rows,x,y,px,pal){
    for(let r=0;r<rows.length;r++){const row=rows[r];for(let c=0;c<row.length;c++){const ch=row[c];if(ch==='.')continue;ctx.fillStyle=pal[ch];ctx.fillRect(Math.round(x+c*px),Math.round(y+r*px),px,px);}}
  }
  function label(t,x,y,color){ctx.font='12px Silkscreen, monospace';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(t,Math.round(x),Math.round(y));}

  // scenery
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const stars=Array.from({length:60},()=>({x:Math.random()*W,y:Math.random()*130,s:Math.random()<.2?3:2}));
  function makeSkyline(n,minH,maxH,minW,maxW){let x=0;const out=[];while(x<W*2){const w=Math.round(rnd(minW,maxW)/PX)*PX;const h=Math.round(rnd(minH,maxH)/PX)*PX;out.push({x,w,h,win:Math.random()<.6});x+=w+Math.round(rnd(0,3))*PX;}return out;}
  const far=makeSkyline(0,24,70,20,56), near=makeSkyline(0,12,40,28,72);

  let best=0; try{best=+localStorage.getItem('keepRunningBest')||0;}catch(e){}
  hBest.textContent=best;

  let state='ready', last=0, raf=0, inView=true;
  let p, obs, speed, dist, stab, nextSpawn, t, scroll, keyJump=false, keyDuck=false, killer='';

  function reset(){
    p={x:90,y:GROUND-56,vy:0,onGround:true,duck:false,frame:0};
    obs=[]; speed=330; dist=0; stab=0; nextSpawn=420; t=0; scroll=0; killer='';
  }
  reset();

  function spawn(){
    const r=Math.random();
    const late=dist>2500;
    if(r<0.16){ // stability orb
      const high=Math.random()<.5;
      obs.push({type:'orb',x:W+10,y:high?GROUND-118:GROUND-54,w:28,h:28});
    } else if(r<0.42){
      obs.push({type:'reject',x:W+10,y:GROUND-28,w:44,h:28});
    } else if(r<0.66){
      const tall=late&&Math.random()<.4;
      obs.push({type:'deadline',x:W+10,y:GROUND-(tall?72:36),w:36,h:tall?72:36,tall});
    } else if(r<0.85){
      obs.push({type:'failure',x:W+10,y:GROUND-92,w:56,h:32});
    } else {
      obs.push({type:'reviewer',x:W+10,y:GROUND-84,w:44,h:24,vx:-60});
    }
    const gap=speed*rnd(0.6,1.25)+120;
    nextSpawn=dist+gap;
  }

  function jump(){
    if(state!=='running'){start();return;}
    if(p.onGround){p.vy=-760;p.onGround=false;}
  }
  function start(){
    reset(); state='running'; ov.hidden=true; wrap.focus({preventScroll:true});
    last=performance.now(); cancelAnimationFrame(raf); raf=requestAnimationFrame(loop);
  }
  function gameOver(){
    state='over';
    const m=Math.floor(dist/10);
    const score=m+stab*25;
    if(score>best){best=score;try{localStorage.setItem('keepRunningBest',best);}catch(e){}}
    hBest.textContent=best;
    const titles={reject:'Desk rejected.',deadline:'The deadline caught you.',failure:'Failure happens.',reviewer:'Reviewer 2 has concerns.'};
    ovTitle.textContent=titles[killer]||'Ouch.';
    ovText.textContent=`You ran ${m} m and found stability ${stab} ${stab===1?'time':'times'}. Score ${score}. Press Space or tap to run again.`;
    ovBtn.textContent='Run again';
    ov.hidden=false;
  }

  function update(dt){
    t+=dt;
    speed=Math.min(820,330+t*9);
    const dx=speed*dt; dist+=dx; scroll+=dx;
    // player
    p.duck=keyDuck&&p.onGround;
    if(!p.onGround){
      p.vy+=(keyDuck?4200:2300)*dt;
      if(!keyJump&&p.vy<-320)p.vy=-320; // short hop when released early
      p.y+=p.vy*dt;
      const floorY=GROUND-56;
      if(p.y>=floorY){p.y=floorY;p.vy=0;p.onGround=true;}
    }
    p.frame+=dt*speed/34;
    if(dist>=nextSpawn)spawn();
    // obstacles
    for(const o of obs){o.x-=dx+(o.vx?(-o.vx)*dt:0);}
    obs=obs.filter(o=>o.x+o.w>-20&&!o.got);
    // hitbox
    const hb=p.duck?{x:p.x+4,y:GROUND-30,w:48,h:30}:{x:p.x+8,y:p.y+4,w:24,h:50};
    for(const o of obs){
      const m=o.type==='orb'?0:5;
      if(hb.x<o.x+o.w-m&&hb.x+hb.w>o.x+m&&hb.y<o.y+o.h-m&&hb.y+hb.h>o.y+m){
        if(o.type==='orb'){o.got=true;stab++;}
        else{killer=o.type;gameOver();return;}
      }
    }
    hDist.textContent=Math.floor(dist/10)+' m';
    hStab.textContent=stab;
  }

  function draw(){
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle='#0e0920';ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#3d3166';
    for(const s of stars)ctx.fillRect(s.x,s.y,s.s,s.s);
    // far skyline
    const fo=(scroll*0.15)%(W*2);
    for(const b of far){let x=b.x-fo;if(x+b.w<0)x+=W*2;if(x>W)continue;ctx.fillStyle='#1e1638';ctx.fillRect(Math.round(x),GROUND-b.h-26,b.w,b.h+26);}
    const no=(scroll*0.4)%(W*2);
    for(const b of near){let x=b.x-no;if(x+b.w<0)x+=W*2;if(x>W)continue;ctx.fillStyle='#2a1f4a';ctx.fillRect(Math.round(x),GROUND-b.h,b.w,b.h);
      if(b.win){ctx.fillStyle='#e2b86733';for(let wy=GROUND-b.h+8;wy<GROUND-8;wy+=12)for(let wx=x+6;wx<x+b.w-6;wx+=12)ctx.fillRect(Math.round(wx),wy,4,4);}}
    // ground
    ctx.fillStyle='#3a2d63';ctx.fillRect(0,GROUND,W,2);
    ctx.fillStyle='#150f2b';ctx.fillRect(0,GROUND+2,W,H-GROUND);
    ctx.fillStyle='#3a2d63';
    const go=scroll%48;for(let x=-go;x<W;x+=48){ctx.fillRect(Math.round(x),GROUND+12,16,PX);ctx.fillRect(Math.round(x+26),GROUND+26,8,PX);}
    // obstacles
    const flap=Math.floor(t*8)%2;
    for(const o of obs){
      if(o.type==='orb'){const bob=Math.sin(t*6+o.x*0.05)*3;spr(ORB,o.x,o.y+bob,PX,PAL);label('stability',o.x+14,o.y-6+bob,'#5cd68e');}
      else if(o.type==='reject'){spr(ENV,o.x,o.y,PX,PAL);label('REJECTED',o.x+22,o.y-8,'#ff6e6e');}
      else if(o.type==='deadline'){spr(CLOCK,o.x,o.y,PX,{...PAL,r:'#ffb547'});if(o.tall)spr(CLOCK,o.x,o.y+36,PX,{...PAL,r:'#ffb547'});label('DEADLINE',o.x+18,o.y-8,'#ffb547');}
      else if(o.type==='failure'){spr(CLOUD,o.x,o.y,PX,PAL);ctx.font='12px Silkscreen, monospace';ctx.textAlign='center';ctx.fillStyle='#120c24';ctx.fillText('FAIL',o.x+28,o.y+21);label('FAILURE',o.x+28,o.y-8,'#ff6e6e');}
      else if(o.type==='reviewer'){spr(flap?BIRD2:BIRD1,o.x,o.y,PX,PAL);label('REVIEWER 2',o.x+22,o.y-8,'#ff6e6e');}
    }
    // player
    let s;
    if(state==='over')s=SPR.dead;
    else if(!p.onGround)s=SPR.jump;
    else if(p.duck)s=SPR.duck;
    else s=(Math.floor(p.frame)%2)?SPR.run2:SPR.run1;
    const sy=(s===SPR.duck)?GROUND-s.length*PX:p.y;
    spr(s,p.x,state==='over'?GROUND-56:sy,PX,COL);
  }

  function loop(now){
    const dt=Math.min(0.033,(now-last)/1000);last=now;
    if(state==='running'&&inView&&!document.hidden)update(dt);
    draw();
    if(state==='running')raf=requestAnimationFrame(loop);
  }

  // input
  const isOurs=()=>state==='running'||wrap.contains(document.activeElement);
  document.addEventListener('keydown',e=>{
    if(!isOurs())return;
    if(['Space','ArrowUp','KeyW'].includes(e.code)){e.preventDefault();keyJump=true;if(!e.repeat)jump();}
    else if(['ArrowDown','KeyS'].includes(e.code)){e.preventDefault();keyDuck=true;}
  });
  document.addEventListener('keyup',e=>{
    if(['Space','ArrowUp','KeyW'].includes(e.code))keyJump=false;
    if(['ArrowDown','KeyS'].includes(e.code))keyDuck=false;
  });
  cvs.addEventListener('pointerdown',e=>{e.preventDefault();keyJump=true;jump();});
  cvs.addEventListener('pointerup',()=>{keyJump=false;});
  cvs.addEventListener('pointerleave',()=>{keyJump=false;});
  ovBtn.addEventListener('click',start);
  const pj=document.getElementById('padJump'), pd=document.getElementById('padDuck');
  pj.addEventListener('pointerdown',e=>{e.preventDefault();keyJump=true;jump();});
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>pj.addEventListener(ev,()=>keyJump=false));
  pd.addEventListener('pointerdown',e=>{e.preventDefault();keyDuck=true;if(state!=='running')start();});
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>pd.addEventListener(ev,()=>keyDuck=false));

  new IntersectionObserver(es=>{inView=es[0].isIntersecting;if(inView&&state==='running'){last=performance.now();}}).observe(wrap);
  document.addEventListener('visibilitychange',()=>{last=performance.now();});

  const first=()=>draw();
  if(document.fonts&&document.fonts.load){document.fonts.load('12px Silkscreen').then(first,first);}else first();
})();
