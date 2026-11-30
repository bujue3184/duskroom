// Map the existing HTML desktop onto four projected corners, preserving its iframe and window state.
function placeDesktop(surface, corners, width, height) {
  const [a,b,c,d] = corners; // clockwise from upper left
  const dx1 = b.x-c.x, dx2 = d.x-c.x, dx3 = a.x-b.x+c.x-d.x;
  const dy1 = b.y-c.y, dy2 = d.y-c.y, dy3 = a.y-b.y+c.y-d.y;
  const den = dx1*dy2-dx2*dy1;
  if (Math.abs(den) < .00001) return;
  const g = (dx3*dy2-dx2*dy3)/den, h = (dx1*dy3-dx3*dy1)/den;
  surface.style.transform = 'matrix3d(' + [
    (b.x-a.x+g*b.x)/width, (b.y-a.y+g*b.y)/width, 0, g/width,
    (d.x-a.x+h*d.x)/height, (d.y-a.y+h*d.y)/height, 0, h/height,
    0,0,1,0, a.x,a.y,0,1
  ].join(',') + ')';
}

function startRoom({enter, leave, prepare}) {
  const $ = id => document.getElementById(id);
  const html = document.documentElement, surface = $('desktop-surface'), cv = $('room-view');
  const targets = $('room-objects'), shelf = $('room-shelf'), skip = $('room-skip'), back = $('room-return');
  const buttons = [...targets.querySelectorAll('button')];
  let renderer, room, camera, frameId, last, pose, focus, armed, flight, dead = false, visited = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer:coarse)');
  let lastView, layoutDirty = true;
  const restingHits = new Map();
  surface.inert = true;

  const preview = $('room-preview'), progress = $('room-progress');
  const meter = progress.querySelector('progress'), caption = progress.querySelector('span');
  const scores = recordings.map(discScore);
  const player = createRoomPlayer(scores);
  function step(value) {
    meter.value++;
    if (meter.value === 3) caption.textContent = '正在铺设场景';
    if (meter.value === 11) caption.textContent = '正在布置八音盒';
    return value;
  }
  function previewHome() {
    delete preview.dataset.closeup;
    delete preview.dataset.focus;
    preview.querySelector('[data-preview=laptop]').textContent = '笔记本';
    preview.querySelector('[data-preview=box]').textContent = '八音盒';
    shelf.hidden = back.hidden = true;
    targets.hidden = true;
    skip.hidden = false;
    surface.inert = true;
    html.dataset.room = 'loading';
    if (camera && !dead) showRoom();
  }
  function boxViewport() {
    const panel = shelf.getBoundingClientRect();
    return matchMedia('(min-width:1000px) and (min-aspect-ratio:4/3)').matches
      ? {width:panel.left, height:innerHeight} : {width:innerWidth, height:panel.top};
  }
  function framePreview() {
    if (!preview.hasAttribute('data-closeup')) return;
    const frame = preview.querySelector('.preview-frame'), box = frame.querySelector('[data-preview=box]');
    const area = boxViewport();
    const scale = Math.min(area.width*.84/box.offsetWidth, area.height*.86/box.offsetHeight);
    const x = area.width/2 - scale*(box.offsetLeft+box.offsetWidth/2);
    const y = area.height/2 - scale*(box.offsetTop+box.offsetHeight/2);
    frame.style.setProperty('--closeup', 'translate('+x+'px,'+y+'px) scale('+scale+')');
  }
  new ResizeObserver(framePreview).observe(shelf);
  addEventListener('resize',framePreview);
  preview.addEventListener('click',event => {
    if (!shelf.hidden && !event.target.closest('[data-preview]')) $('room-back').click();
  });
  function showBoxFromPreview() {
    pose = html.dataset.room = 'box';
    targets.hidden = skip.hidden = true;
    shelf.hidden = false;
    layoutDirty = true;
    const dir = new THREE.Vector3(-.055,.46,.89).normalize();
    camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(dir,new THREE.Vector3(),camera.up));
    camera.position.copy(closeup(room.bounds.box.getCenter(new THREE.Vector3()),camera.quaternion));
    last = performance.now();
    draw(last);
  }
  function openPreviewBox() {
    preview.dataset.focus = 'box';
    shelf.hidden = false;
    skip.hidden = true;
    preview.dataset.closeup = '';
    framePreview();
    if (camera && !dead) showBoxFromPreview();
    $('room-back').focus({preventScroll:true});
  }
  for (const item of preview.querySelectorAll('[data-preview]')) {
    item.onclick = event => {
      event.preventDefault();
      const id = item.dataset.preview;
      if (touch.matches && event.detail && preview.dataset.focus !== id) {
        preview.dataset.focus = id;
        item.textContent = id === 'box' ? '再点打开唱片架' : '再点进入桌面';
        return;
      }
      if (id === 'box') openPreviewBox();
      else toDesktop();
    };
  }
  if ($('preview-wait').matches(':popover-open')) {
    $('preview-wait').hidePopover();
    openPreviewBox();
  }
  function toDesktop() {
    cancelAnimationFrame(frameId);
    targets.hidden = shelf.hidden = true;
    surface.style.transform = surface.style.clipPath = surface.style.visibility = '';
    const first = !visited;
    visited = true;
    enter(first);
    back.hidden = false;
    if (!back.hidden && !document.body.classList.contains('mobile')) back.focus({preventScroll:true});
  }
  function fallback(error) {
    if (dead) return;
    dead = true;
    console.warn('小屋已切换到预览图', error);
    cancelAnimationFrame(frameId);
    renderer?.dispose();
    progress.hidden = true;
    if (html.dataset.room && html.dataset.room !== 'loading') previewHome();
  }
  skip.onclick = () => {
    toDesktop();
  };
  cv.addEventListener('webglcontextlost', event => { event.preventDefault(); fallback('WebGL context lost'); });
  const loadScript = src => new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(Error(src));
    document.head.append(script);
  });
  async function init() {
    if (navigator.deviceMemory && navigator.deviceMemory < 2) throw Error('设备内存不足');
    await Promise.all(['os/vendor/three.min.js','apps/room/box-model.js','apps/room/scene.js']
      .map(src => loadScript(src).then(step)));
    if (dead) return;
    renderer = new THREE.WebGLRenderer({canvas:cv, antialias:true, failIfMajorPerformanceCaveat:true});
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.05;
    room = await buildRoomScene(renderer, player, scores, step);
    if (dead) { renderer.dispose(); return; }
    camera = new THREE.PerspectiveCamera(35,1,.005,30);
    room.home.decompose(camera.position,camera.quaternion,new THREE.Vector3());
    resize();
    step();
    progress.hidden = true;
    if (html.dataset.room && !shelf.hidden) showBoxFromPreview();
    else if (html.dataset.room && !preview.dataset.focus) showRoom();
  }
  function resize() {
    if (!camera) return;
    restingHits.clear();
    layoutDirty = true;
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 760 ? 1.35 : 1.6));
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    const horizontalSpan = Math.max(.94, Math.min(1.125, camera.aspect*.9), Math.min(2.8,camera.aspect)*.49);
    camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(horizontalSpan/camera.aspect/2));
    camera.updateProjectionMatrix();
  }
  function showRoom() {
    layoutDirty = true;
    html.dataset.room = 'overview';
    leave();
    surface.inert = true;
    back.hidden = shelf.hidden = true;
    targets.hidden = skip.hidden = false;
    focus = armed = flight = null;
    mark();
    room.home.decompose(camera.position,camera.quaternion,new THREE.Vector3());
    pose = 'overview';
    last = performance.now();
    cancelAnimationFrame(frameId);
    draw(last);
  }
  let entrance;
  back.onclick = () => {
    if (!entrance || dead) { leave(); previewHome(); return; }
    if (reduced.matches) { showRoom(); return; }
    pose = html.dataset.room = 'returning';
    leave();
    back.hidden = targets.hidden = shelf.hidden = skip.hidden = true;
    surface.inert = true;
    flight = {time:performance.now(), reverse:true,
      position:entrance?.position || new THREE.Vector3().setFromMatrixPosition(room.home),
      rotation:entrance?.rotation || new THREE.Quaternion().setFromRotationMatrix(room.home)};
    last=flight.time;
    draw(last);
  };
  function mark() {
    for (const b of buttons) {
      const id=b.dataset.object;
      b.toggleAttribute('data-active', focus===id);
      b.firstElementChild.textContent = armed===id ? (id==='laptop'?'再点进入桌面':'再点打开唱片架') : (id==='laptop'?'笔记本':'八音盒');
    }
  }
  function aim(id) { if (pose === 'overview') {focus = id; mark();} }
  function overview() {
    if (!room || flight) return;
    pose = html.dataset.room = 'overview';
    focus = armed = null;
    shelf.hidden = true;
    targets.hidden = skip.hidden = false;
    mark();
  }
  function activate(id) {
    if (pose !== 'overview') return;
    armed = null;
    if (id === 'box') {
      pose = html.dataset.room = 'box';
      targets.hidden = skip.hidden = true;
      shelf.hidden = false;

      $('room-back').focus({preventScroll:true});
      return;
    }
    prepare?.(!visited);
    if (reduced.matches) { toDesktop(); return; }
    pose = html.dataset.room = 'entering';
    targets.hidden = skip.hidden = true;
    entrance = {position:camera.position.clone(), rotation:camera.quaternion.clone()};
    flight = {time:performance.now(), ...entrance};
  }
  for (const b of buttons) {
    const id = b.dataset.object;
    let inputType;
    b.onpointerdown = e => { inputType = e.pointerType; };
    b.onpointerenter = e => { if (e.pointerType === 'mouse') aim(id); };
    b.onpointerleave = e => { if (e.pointerType === 'mouse' && focus === id) aim(null); };
    b.onfocus = () => { if (b.matches(':focus-visible')) aim(id); };
    b.onblur = () => { if (!armed && focus === id) aim(null); };
    b.onclick = e => {
      if (e.detail !== 0 && inputType !== 'mouse' && armed !== id) {
        armed = id; aim(id); return;
      }
      activate(id);
    };
  }
  cv.onclick = event => {
    if (pose === 'box') {
      const ray = new THREE.Raycaster();
      ray.setFromCamera({x:event.clientX/innerWidth*2-1,y:1-event.clientY/innerHeight*2},camera);
      if (!ray.intersectObject(room.instrument,true).length) $('room-back').click();
    } else { armed = null; aim(null); }
  };
  $('room-back').onclick = () => { if (html.dataset.room === 'loading') { previewHome(); (html.dataset.room === 'loading' ? preview.querySelector('[data-preview=box]') : buttons[1]).focus(); return; } overview(); buttons[1].focus({preventScroll:true}); };
  addEventListener('keydown', e => {
    if (!html.dataset.room) return;
    if (e.key === 'Escape' && !shelf.hidden) $('room-back').click();
    else if (e.key === 'Escape' && armed) { armed = null; aim(null); }
  });
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange', () => {
    if (!camera || !html.dataset.room || html.dataset.room === 'loading' || dead) return;
    cancelAnimationFrame(frameId);
    if (!document.hidden) { last=performance.now(); draw(last); }
  });
  function project(point) {
    const v = point.clone().project(camera);
    return {x:(v.x+1)*innerWidth/2, y:(1-v.y)*innerHeight/2};
  }
  function locateButtons() {
    if (targets.hidden) return;
    for (const b of buttons) {
      const {min,max} = room.bounds[b.dataset.object];
      const points = [];
      for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z])
        points.push(project(new THREE.Vector3(x,y,z)));
      let left=Math.min(...points.map(p=>p.x)), top=Math.min(...points.map(p=>p.y));
      let right=Math.max(...points.map(p=>p.x)), bottom=Math.max(...points.map(p=>p.y));
      if (!restingHits.has(b)) restingHits.set(b,{left,top,right,bottom});
      // Retain the original silhouette while hovering so the moving edge cannot repeatedly unselect itself.
      if (focus===b.dataset.object) {
        const rest=restingHits.get(b);
        left=Math.min(left,rest.left); top=Math.min(top,rest.top);
        right=Math.max(right,rest.right); bottom=Math.max(bottom,rest.bottom);
      }
      b.style.transform='translate('+left+'px,'+top+'px)';
      b.style.width=(right-left)+'px';
      b.style.height=(bottom-top)+'px';
    }
  }
  let boxCorners, boxFrame;
  function closeup(box, rotation) {
    const {width,height} = boxViewport();
    const key = [width,height,innerWidth,innerHeight].join(',');
    if (boxFrame?.key === key) return boxFrame.position;
    if (!boxCorners) {
      const inverse = rotation.clone().invert();
      boxCorners = [];
      room.instrument.traverse(obj => {
        if (!obj.isMesh || !obj.visible) return;
        obj.geometry.computeBoundingBox();
        const {min,max} = obj.geometry.boundingBox;
        for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z])
          boxCorners.push(new THREE.Vector3(x,y,z).applyMatrix4(obj.matrixWorld).sub(box).applyQuaternion(inverse));
      });
    }
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    const left = (width*.08/innerWidth*2-1)*tan*camera.aspect;
    const right = (width*.92/innerWidth*2-1)*tan*camera.aspect;
    const top = (1-height*.07/innerHeight*2)*tan, bottom = (1-height*.93/innerHeight*2)*tan;
    // Fit the open lid and body separately, including their depth in perspective.
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity,zmax=-Infinity;
    for (const p of boxCorners) {
      xmin=Math.min(xmin,p.x+left*p.z); xmax=Math.max(xmax,p.x+right*p.z);
      ymin=Math.min(ymin,p.y+bottom*p.z); ymax=Math.max(ymax,p.y+top*p.z);
      zmax=Math.max(zmax,p.z);
    }
    const d=Math.max(zmax+camera.near,(xmax-xmin)/(right-left),(ymax-ymin)/(top-bottom));
    const position=new THREE.Vector3((xmin+xmax-(left+right)*d)/2,(ymin+ymax-(bottom+top)*d)/2,d)
      .applyQuaternion(rotation).add(box);
    boxFrame={key,position};
    return position;
  }
  function draw(t) {
    if (!html.dataset.room || dead || document.hidden) return;
    // Keep the continuously turning mechanism inexpensive on touch devices.
    if (touch.matches && !flight && t-last > 0 && t-last < 1000/31) {
      frameId=requestAnimationFrame(draw);
      return;
    }
    const dt=Math.min(.12,Math.max(0,(t-last)/1000)); last=t;
    const T=THREE, v=(x,y,z)=>new T.Vector3(x,y,z);
    const eye=new T.Vector3().setFromMatrixPosition(room.home);
    const rotation=new T.Quaternion().setFromRotationMatrix(room.home);
    const screenCenter=new T.Vector3().setFromMatrixPosition(room.screen);
    const normal=v(0,0,1).transformDirection(room.screen);
    const box=room.bounds.box.getCenter(new T.Vector3());
    let blend=0;
    if (flight) {
      const progress=Math.min(1,(t-flight.time)/1250);
      const elapsed=flight.reverse ? 1-progress : progress;
      const ease=elapsed*elapsed*(3-2*elapsed);
      const halfHeight=Math.tan(T.MathUtils.degToRad(camera.fov/2));
      const distance=Math.min(.0925/halfHeight,.148/(halfHeight*camera.aspect));
      eye.copy(screenCenter).addScaledVector(normal,distance);
      rotation.setFromRotationMatrix(room.screen);
      camera.position.lerpVectors(flight.position,eye,ease);
      camera.quaternion.slerpQuaternions(flight.rotation,rotation,ease);
      blend=T.MathUtils.smoothstep(elapsed,.68,1);
      if (progress===1) {
        const reverse=flight.reverse;
        flight=null;
        if (!reverse) { toDesktop(); return; }
        overview(); layoutDirty=true;
        buttons[0].focus({preventScroll:true});
      }
    } else {
      if (pose==='box') {
        const dir=v(-.055,.46,.89).normalize();
        rotation.setFromRotationMatrix(new T.Matrix4().lookAt(dir,v(0,0,0),camera.up));
        eye.copy(closeup(box,rotation));
      } else if (focus && !reduced.matches) {
        const target=focus==='box'?box:screenCenter;
        eye.lerp(target,armed ? .15 : .055);
        const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,target,camera.up));
        rotation.slerp(q,armed ? .33 : .13);
      }
      const damp=reduced.matches?1:1-Math.exp(-dt*(pose==='box'?5:7));
      camera.position.lerp(eye,damp); camera.quaternion.slerp(rotation,damp);
      if (camera.position.distanceToSquared(eye)<1e-12) camera.position.copy(eye);
      if (camera.quaternion.angleTo(rotation)<1e-6) camera.quaternion.copy(rotation);
    }
    camera.updateMatrixWorld();
    if (layoutDirty || flight || !lastView?.equals(camera.matrixWorld)) {
      const w=innerWidth,h=innerHeight;
      // 'Cover' on the physical display, with its real aspect ratio restored as the bezel leaves view.
      const physicalW=T.MathUtils.lerp(Math.max(.296,.185*w/h),Math.min(.296,.185*w/h),blend);
      const physicalH=physicalW*h/w;
      const corners=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>
        project(v(x*physicalW/2,y*physicalH/2,0).applyMatrix4(room.screen)));
      const behind=screenCenter.clone().applyMatrix4(camera.matrixWorldInverse).z>=-.005;
      surface.style.visibility=behind ? 'hidden' : '';
      placeDesktop(surface,corners,w,h);
      const insetY=Math.max(0,(1-.185/physicalH)*50), insetX=Math.max(0,(1-.296/physicalW)*50);
      surface.style.clipPath='inset('+insetY+'% '+insetX+'%)';
      locateButtons();
      lastView=camera.matrixWorld.clone();
      layoutDirty=false;
    }
    room.player.advance(dt);
    renderer.render(room.scene,camera);
    frameId=requestAnimationFrame(draw);
  }
  init().catch(fallback);
}
