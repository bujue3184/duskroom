function discScore(track) {
    const notes = Array.from(atob(track.punches), (c, beat) => ({beat, tooth:c.charCodeAt(0)}));
    return {notes, length:notes.length, teeth:MBArranger.COMB.high-MBArranger.COMB.low+1, pickup:0, meter:4, seconds:track.seconds};
}

/* Animate the mechanism from the same media clock that both UIs control. */
function createRoomPlayer(scores) {
  let model;
  const {audio} = siteMusic;
  const rack = document.querySelector('#room-records');
  const toggle = document.querySelector('#room-play');
  const title = document.querySelector('#room-track');
  let painted = -1, previousSlot = -1;
  let printed='';
  function update() {
    const i = siteMusic.index;
    const offset=Math.floor(Math.max(0,playlist.order.indexOf(i))/12)*12;
    const page=playlist.order.slice(offset,offset+12);
    const signature=[offset,playlist.order.length,...page].join(',');
    if (model && printed!==signature) {
      model.printCatalogue(page.map(n=>recordings[n]),offset,playlist.order.length);
      printed=signature;
    }
    if (i < 0 || !playlist.order.length) {
      title.textContent='歌单为空';
      toggle.textContent='播放';
      toggle.disabled=true;
      return;
    }
    toggle.disabled=false;
    if (model && painted !== i) {
      if (!scores[i]) scores[i]=discScore(recordings[i]);
      model.paintDisc(i);
      painted = i;
      previousSlot = -1;
    }
    toggle.textContent = audio.paused ? '播放' : '暂停';
    title.textContent = recordings[i].title + (siteMusic.failed ? ' · 播放失败' : '');
    [...rack.children].forEach((button, n) => button.setAttribute('aria-pressed', String(Number(button.dataset.track) === i)));
  }
  const chooser=document.querySelector('#queue-track'), status=document.querySelector('#queue-status');
  const up=document.querySelector('#queue-up'), down=document.querySelector('#queue-down');
  function limits() {
    up.disabled=chooser.selectedIndex<=0;
    document.querySelector('#queue-remove').disabled = !chooser.value || !!recordings[Number(chooser.value)].blob;
    chooser.disabled = !chooser.length;
    down.disabled=chooser.selectedIndex>=chooser.length-1;
  }
  function renderQueue() {
    const selected=chooser.value;
    rack.replaceChildren(); chooser.replaceChildren();
    playlist.order.forEach(i => {
    const track=recordings[i];
    if (!scores[i]) scores[i]=discScore(track);
    chooser.add(new Option(track.title,String(i)));
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.track = i;
    button.title = track.title + ' · ' + track.artist;
    const disc = document.createElement('canvas');
    disc.width = disc.height = 100;
    MBArranger.drawDisc(disc, track, scores[i], 'thumb');
    const label = document.createElement('span');
    label.textContent = track.title;
    button.append(disc, label);
    button.addEventListener('click', () => siteMusic.select(i));
    rack.append(button);
  });
    chooser.value=selected || String(siteMusic.index);
    if (chooser.selectedIndex<0 && chooser.length) chooser.selectedIndex=0;
    limits(); updatePaging(); update();
  }
  chooser.onchange=limits;
  function move(direction) {
    try { playlist.move(Number(chooser.value),direction); }
    catch { status.textContent='当前顺序仅在本次打开期间有效'; }
  }
  document.querySelector('#queue-remove').onclick = () => {
    try { playlist.remove(Number(chooser.value)); status.textContent='已从此浏览器的歌单移除'; }
    catch { status.textContent='无法保存更改，请检查浏览器存储权限'; }
  };
  document.querySelector('#queue-restore').onclick = async event => {
    const button = event.currentTarget;
    button.disabled = true;
    status.textContent='正在读取云端歌单…';
    try { await playlist.restore(); status.textContent='已恢复最新预制歌单，导入的歌曲已保留'; }
    catch { status.textContent='恢复失败，请检查网络与浏览器存储权限后重试'; }
    finally { button.disabled=false; }
  };
  up.onclick=()=>move(-1);
  down.onclick=()=>move(1);
  document.querySelector('#queue-files').onchange=async event=>{
    const input=event.target, files=Array.from(input.files);
    input.disabled=true;
    try {
      await playlist.add(files);
      status.textContent='已保存 '+files.length+' 首到此浏览器';
    } catch(error) { status.textContent=error.message; }
    finally { input.disabled=false; input.value=''; }
  };
  const prev = document.querySelector('#records-prev'), next = document.querySelector('#records-next');
  function updatePaging() {
    prev.disabled = rack.scrollLeft <= 1;
    next.disabled = rack.scrollLeft + rack.clientWidth >= rack.scrollWidth - 1;
  }
  function page(direction) {
    rack.scrollBy({left:direction * rack.clientWidth, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'});
  }
  prev.onclick = () => page(-1);
  next.onclick = () => page(1);
  rack.addEventListener('scroll', updatePaging, {passive:true});
  new ResizeObserver(updatePaging).observe(rack);
  toggle.addEventListener('click', siteMusic.toggle);
  siteMusic.changes.addEventListener('change', update);
  playlist.changes.addEventListener('change',renderQueue);
  renderQueue();

  function advance(dt) {
    if (!scores[siteMusic.index]) return;
    const t = audio.currentTime;
    const angle = t * Math.PI * 2 / 24;
    model.spinner.rotation.y = -angle;
    model.barrel.rotation.y = -angle * .45;
    model.g2.rotation.y = angle * 4;
    model.g3.rotation.y = -angle * 11;
    model.fanSpin.rotation.y = t * 34;
    const notes = scores[siteMusic.index].notes;
    const slot = Math.floor(t * notes.length / 24) % notes.length;
    if (!audio.paused && slot !== previousSlot) model.pluck(notes[slot].tooth, .68);
    previousSlot = slot;
    for (let i = 0; i < model.TS.length; i++) {
      const tooth = model.TS[i];
      tooth.t += dt;
      if (tooth.t > 5) continue;
      model.toothG[i].rotation.x = tooth.amp * Math.exp(-tooth.t * tooth.dec) * Math.cos(tooth.w * tooth.t);
      model.toothMat[i].emissiveIntensity = Math.exp(-tooth.t * 9) * .35;
    }
    for (const glint of model.GL) {
      if (!glint.s.visible) continue;
      glint.life += dt;
      glint.s.visible = glint.life < .35;
      const remaining = Math.max(0, 1 - glint.life / .35);
      glint.s.material.opacity = remaining * (.35 + .4 * glint.v);
      glint.s.scale.setScalar(.12 + .18 * (1 - remaining));
    }
  }
  return {advance, attach(instrument) { model = instrument; update(); }};
}
