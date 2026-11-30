const buildRate = 1.2;
const orbitFadeMs = 1500;
const swarmPalette = ['#8654e8','#14988b','#e36836','#3179ef','#d9448f','#a38316'];

function startDesktopMusic() {
  const control = document.querySelector('#music-toggle');
  control.hidden = false;
  return {
    showOnIntro(dialog) { dialog.append(control); },
    pauseForAnimation() { control.hidden = true; siteMusic.hold(); },
    leaveDesktop() { control.hidden = true; },
    enterDesktop() {
      document.querySelector('#desktop-surface').append(control);
      control.hidden = false;
    }
  };
}

function startDesktopIntro(openJournal) {
  const dialog = document.querySelector('#intro');
  const key = 'bujue.desktop.swarm.v7';
  let seen;
  try { seen = sessionStorage.getItem(key); } catch {}
  if (seen || !dialog.showModal) { openJournal(); startDesktopMusic(); return; }
  const entry = dialog.querySelector('.intro-entry');
  const orbit = entry.querySelector('.intro-orbit');
  const mobile = () => document.body.classList.contains('mobile');
  swarmPalette.slice(0,mobile()?4:6).forEach((ink,i,p) => {
    const a = 2*Math.PI*i/p.length;
    const el = document.createElement('i');
    el.className='intro-pointer';
    el.style.cssText='left:'+(50+50*Math.cos(a))+'%;top:'+(50+50*Math.sin(a))+'%;--angle:'+(a*180/Math.PI+135)+'deg;--ink:'+ink;
    orbit.append(el);
  });
  const music = startDesktopMusic();
  music.showOnIntro(dialog);
  dialog.showModal();
  const controller = new AbortController();
  const signal = controller.signal;
  const proximity = new AbortController();
  dialog.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const r = entry.getBoundingClientRect();
    const distance = Math.hypot(event.clientX-r.left-r.width/2, event.clientY-r.top-r.height/2);
    entry.classList.toggle('near', distance < r.width/2 + 96);
  }, {passive:true, signal:proximity.signal});
  dialog.addEventListener('pointerleave', () => entry.classList.remove('near'), {signal:proximity.signal});
  function finish() {
    if (signal.aborted) return;
    controller.abort();
    proximity.abort();
    try { sessionStorage.setItem(key,'1'); } catch {}
    music.enterDesktop(); siteMusic.resume(); dialog.close(); dialog.remove(); openJournal();
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish();});
  entry.addEventListener('click',async event => {
    proximity.abort();
    music.pauseForAnimation();
    if (mobile() || matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
    try {
      const mouse = {x:event.detail ? event.clientX : innerWidth/2, y:event.detail ? event.clientY : innerHeight/2};
      window.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;},{signal,passive:true});
      const starts = [...orbit.children].map(el=>{const r=el.getBoundingClientRect();return [r.x,r.y];});
      const clickedAt = performance.now();
      disperseIntro(dialog, entry, starts);
      openJournal();
      const frame = document.querySelector('#win-journal iframe');
      const layout = await new Promise(resolve=>{
        let timer,timeout;
        function end(value) {clearInterval(timer);clearTimeout(timeout);window.removeEventListener('message',reply);resolve(value);}
        function reply(e) {if(e.source===frame.contentWindow && e.data?.type==='bujue-intro-layout') end(e.data);}
        window.addEventListener('message',reply);
        const request=()=>frame.contentWindow.postMessage('bujue-intro-layout',location.protocol==='file:'?'*':location.origin);
        timer=setInterval(request,65);timeout=setTimeout(()=>end(null),1500);request();
        signal.addEventListener('abort',()=>end(null),{once:true});
      });
      if (signal.aborted) return;
      await playOriginal(dialog,frame,layout,clickedAt,finish,signal,mouse);
    } catch (error) {console.warn(error);finish();}
  },{once:true});
}

function disperseIntro(dialog, entry, starts) {
  const r = entry.getBoundingClientRect();
  const center = [r.x+r.width/2,r.y+r.height/2];
  const pointers = [...entry.querySelectorAll('.intro-pointer')];
  entry.animate([{opacity:1},{opacity:0}],{duration:400,fill:'forwards'});
  const veil = dialog.querySelector('.intro-veil');
  // Keep the real window covered throughout iframe startup.
  veil.style.background = '#eeecf5';
  pointers.forEach((el,i)=>{
    const [x,y] = starts[i];
    const dx=x-center[0], dy=y-center[1];
    dialog.append(el);
    el.style.left=x+'px';el.style.top=y+'px';
    el.animate([
      {transform:'translate(0,0)',opacity:1},
      {transform:'translate('+(-dx*.18)+'px,'+(-dy*.18)+'px)',offset:.16,opacity:1},
      {transform:'translate('+(dx*1.35-dy*.45)+'px,'+(dy*1.35+dx*.45)+'px)',offset:.72,opacity:1},
      {transform:'translate('+(dx*2.15-dy*.5)+'px,'+(dy*2.15+dx*.5)+'px)',opacity:.12}
    ],{duration:1140+i*25,easing:'ease-in-out',fill:'forwards'});
  });
}

async function playOriginal(dialog,frame,layout,clickedAt,finish,signal,mouse) {
  const delay = ms=>new Promise(resolve=>setTimeout(resolve,ms));
  // The extension normally obtains iframe pixels from the browser's screenshot API.
  // Paint only our journal's visible lettering and rules into that viewport slot.
  if (layout) {
    const canvas=document.createElement('canvas');
    canvas.width=innerWidth;canvas.height=innerHeight;
    const ctx=canvas.getContext('2d');
    const r=frame.getBoundingClientRect();
    ctx.translate(r.x,r.y);ctx.fillStyle='#faf9f6';ctx.fillRect(0,0,r.width,r.height);
    ctx.beginPath();ctx.rect(0,0,r.width,r.height);ctx.clip();
    ctx.textBaseline='top';
    for (const row of layout.rows) {
      ctx.font=row.font;ctx.fillStyle=row.color;ctx.fillText(row.text,row.x,row.y);
    }
    ctx.fillStyle='#cfc8cf';
    for (const rule of layout.rules) ctx.fillRect(rule.x,rule.y,rule.w,1);
    window.__swarmShot=canvas.toDataURL();
  }
  await delay(Math.max(0,900-(performance.now()-clickedAt)));
  if (signal.aborted) {window.__swarmShot=null;return;}
  const script=document.createElement('script');
  script.src='os/vendor/swarm-rebuild.js';
  const loaded=new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=()=>reject(Error('Swarm engine unavailable'));});
  document.head.append(script);
  await loaded;
  const api=window.__swarmRebuild;
  if (signal.aborted) {api?.stop(false);return;}
  const app=api?.app;
  if (!app) {finish();return;}
  signal.addEventListener('abort',()=>{if(api.app)api.stop(false);},{once:true});
  const deadline=performance.now()+4000;
  while (!signal.aborted && !app.view?.bg.classList.contains('on') && performance.now()<deadline) await delay(16);
  if (signal.aborted) return;
  if (!app.view?.bg.classList.contains('on')) {finish();return;}
  app.engine.speed=buildRate;
  app.engine.mouse={...mouse};
  app.view.intro.style.visibility='hidden';
  app.setHudHidden(true);
  await dialog.animate([{opacity:1},{opacity:0}],{duration:280,fill:'forwards'}).finished;
  if (signal.aborted) return;
  dialog.close();dialog.remove();
  const limit=performance.now()+45000;
  while (api.app && !app.complete && performance.now()<limit && !signal.aborted) await delay(100);
  if (api.app && app.complete && !signal.aborted) {
    // Let the original boids reach the pointer before starting the orbit hold.
    const arrivalDeadline=performance.now()+4500;
    while (api.app && performance.now()<arrivalDeadline) {
      const center=app.engine.flockTarget();
      const flock=app.engine.cursors;
      if (flock.length && flock.filter(c=>Math.hypot(c.x-center.x,c.y-center.y)<255).length >= flock.length*.85) break;
      await delay(80);
    }
    const holdUntil=performance.now()+2800;
    while (api.app && performance.now()<holdUntil) await delay(80);
    if (api.app) {
      const host=app.view.host;
      host.style.setProperty('transition','opacity '+orbitFadeMs+'ms ease-in-out','important');
      host.style.setProperty('opacity','0','important');
      await delay(orbitFadeMs);
    }
  }
  if (api.app) api.stop(false);
  finish();
}
