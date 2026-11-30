async function buildRoomScene(renderer, player, scores, step) {
  const T = THREE, base = 'apps/room/';
  async function read(file, type) {
    const response = await fetch(base + file);
    if (!response.ok) throw Error(file + ' ' + response.status);
    return response[type]();
  }
  const loader = new T.TextureLoader();
  const compact = matchMedia('(pointer:coarse), (max-width:740px)').matches || navigator.deviceMemory <= 4;
  function plateName(name) {

    if (!compact && name === 'laptop') return 'laptop-hd';
    return compact && ['table','window','grain'].includes(name) ? name+'-small' : name;
  }
  const [data, buffer, table, windowMap, casing, probe, desktopMap, grain] = await Promise.all([
    read('scene.json', 'json').then(step), read('geometry.bin', 'arrayBuffer').then(step),
    ...['table', 'window', 'laptop', 'reflections', 'display', 'grain'].map(name => loader.loadAsync(base + plateName(name) + '.webp').then(step))
  ]);
  const scene = new T.Scene();
  const matrix = array => new T.Matrix4().fromArray(array);
  const home = matrix(data.camera), screen = matrix(data.screen);
  const laptop = new T.Group(), instrument = new T.Group();
  instrument.applyMatrix4(matrix(data.box));
  scene.add(laptop, instrument);
  // These plates have already gone through Cycles' AgX display transform.
  // Interpolate camera-space position and project per pixel, including on the long table triangles.
  function projected(map, pose, width, aspect, topMap) {
    map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    return new T.ShaderMaterial({
      defines:topMap ? {TABLE_TOP:1} : {},
      uniforms:{grain:{value:topMap || null}, plate:{value:map}, view:{value:pose.clone().invert()}, span:{value:new T.Vector2(width,width/aspect)}},
      vertexShader:`uniform mat4 view; varying vec3 sourcePos, worldPos;
        void main(){vec4 world=modelMatrix*vec4(position,1.); worldPos=world.xyz; sourcePos=(view*world).xyz;
        gl_Position=projectionMatrix*viewMatrix*world;}`,
      fragmentShader:`uniform sampler2D plate, grain; uniform vec2 span; varying vec3 sourcePos, worldPos;
        void main(){
          vec2 uv=.5+sourcePos.xy/(-sourcePos.z*span);
          vec4 color=texture2D(plate,uv);
          #ifdef TABLE_TOP
          vec3 n=normalize(cross(dFdx(worldPos),dFdy(worldPos)));
          float overhead=smoothstep(.31,.62,normalize(cameraPosition-worldPos).y);
          vec2 topUV=.5+vec2(worldPos.x+.45,-worldPos.z-1.554)/vec2(1.68,1.68*896./1664.);
          color=mix(color,texture2D(grain,topUV),smoothstep(.93,.99,n.y)*overhead);
          #endif
          gl_FragColor=color;
        }`,
      extensions:{derivatives:true},
      side:T.DoubleSide
    });
  }
  const deskMat = projected(table, home, data.plateWidth, data.plateAspect, grain);
  const laptopMat = projected(casing, matrix(data.laptopCamera), 36/50, 1400/900);
  for (const item of data.meshes) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(buffer, item.offset, item.vertices*3), 3));
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(buffer, item.offset + item.vertices*12, item.indices), 1));
    const isDesk = item.group === 'desk';
    (isDesk ? scene : laptop).add(new T.Mesh(geometry, isDesk ? deskMat : laptopMat));
  }
  desktopMap.colorSpace = T.SRGBColorSpace;
  const display = new T.Mesh(new T.PlaneGeometry(.296,.185), new T.MeshBasicMaterial({map:desktopMap,toneMapped:false}));
  display.applyMatrix4(screen);
  scene.add(display);
  // The windowsill/back wall lies at this depth in the authored camera. Keep it in world space for parallax.
  const backdrop = new T.Mesh(new T.PlaneGeometry(16, 16), projected(windowMap, home, data.plateWidth, data.plateAspect));
  backdrop.applyMatrix4(home);
  backdrop.translateZ(-1.64);
  scene.add(backdrop);
  probe.colorSpace = T.SRGBColorSpace;
  probe.mapping = T.EquirectangularReflectionMapping;
  scene.environment = probe;
  const ambient = new T.HemisphereLight(0xffe4bd, 0x564037, 1.25);
  scene.add(ambient);
  const sun = new T.DirectionalLight(0xffdfae, 2.4);
  sun.position.set(1.1, 2.5, -2.8);
  const fill = new T.DirectionalLight(0xffead9, 1.05);
  fill.position.set(-1, 1.9, .2);
  scene.add(sun, fill);
  // The recording supplies the sound. Its sampled pitches only shape the punched metal disc.

  const model = buildBoxModel(instrument, {mobile:compact, reduced:true, table:false, AR:MBArranger, SONGS:recordings, ARR:scores});
  model.M.walnut.bumpScale = model.M.walnutDark.bumpScale = .012;
  // Cap one-time artwork memory for the small physical instrument.
  const seen = new Set();
  instrument.traverse(obj => {
    for (const tex of [obj.material?.map, obj.material?.alphaMap]) {
      if (!tex || seen.has(tex)) continue;
      seen.add(tex);
      if (!compact || tex.image?.width <= 1024 || !tex.image) continue;
      const c = document.createElement('canvas');
      c.width = 1024; c.height = Math.round(tex.image.height * 1024 / tex.image.width);
      c.getContext('2d').drawImage(tex.image, 0, 0, c.width, c.height);
      tex.image = c; tex.needsUpdate = true;
    }
  });
  player.attach(model);
  scene.updateMatrixWorld(true);
  return {scene, home, screen, player, instrument, bounds:{
    laptop:new T.Box3().setFromObject(laptop),
    box:new T.Box3().setFromObject(instrument)
  }};
}
