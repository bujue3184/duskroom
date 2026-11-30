// Shared by the room and the standalone instrument. Coordinates are local to the box.
function buildBoxModel(scene, {mobile, reduced, table, SONGS, ARR, AR}) {
  const TAU = Math.PI * 2, L = AR.LAYOUT, NT = AR.COMB.high - AR.COMB.low + 1;
  function makeNoise(seed) {
    const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
  const WOOD = (() => {                       // 胡桃木：生长纹 + 导管孔 + 细纤维（512²，约 26 万像素，每像素 4 次噪声）
    const S = 512, col = canvas(S), bump = canvas(S);
    const n1 = makeNoise(11), n2 = makeNoise(23), n3 = makeNoise(37);
    const ci = col.getContext('2d').createImageData(S, S), bi = bump.getContext('2d').createImageData(S, S);
    const cd = ci.data, bd = bi.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const warp = n1(x * .0045, y * .011) * 1.7 + n2(x * .03, y * .06) * .25;
      let t = Math.pow(.5 + .5 * Math.sin(y * .13 + warp * 4.2), 1.6);
      const fiber = n2(x * .09, y * 1.4);                   // 纤维顺着纹理（横向）
      const pore = n3(x * .35, y * 3.2) > .86 ? 1 : 0;      // 导管孔沿纹理拉长
      t = Math.min(1, Math.max(0, t * .7 + fiber * .3 - pore * .3 + .05));
      const j = (y * S + x) * 4, f = .9 + fiber * .14;
      // 深 #2c1910 → 中 #5c3822 → 浅 #805232
      const a = t < .5 ? t * 2 : (t - .5) * 2;
      if (t < .5) { cd[j] = (44 + 48 * a) * f; cd[j + 1] = (25 + 31 * a) * f; cd[j + 2] = (16 + 18 * a) * f; }
      else { cd[j] = (92 + 36 * a) * f; cd[j + 1] = (56 + 26 * a) * f; cd[j + 2] = (34 + 16 * a) * f; }
      cd[j + 3] = 255;
      const g = 128 + (t - .5) * 70 - pore * 60 + fiber * 30;
      bd[j] = bd[j + 1] = bd[j + 2] = g; bd[j + 3] = 255;
    }
    col.getContext('2d').putImageData(ci, 0, 0); bump.getContext('2d').putImageData(bi, 0, 0);
    return {col, bump};
  })();
  function tex(c, srgb, rx, ry) {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 8; return t;
  }
  function brushed(S, radial) {               // 拉丝金属的粗糙度贴图
    const c = canvas(S), g = c.getContext('2d'), n = makeNoise(5);
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < S * 1.5; i++) {
      const y = Math.random() * S, v = 90 + Math.random() * 90;
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.35)'; g.fillRect(0, y, S, Math.random() < .2 ? 2 : 1);
    }
    return c;
  }
  function inlayCanvas(w, h, draw) { const c = canvas(w, h), g = c.getContext('2d'); draw(g, w, h); return c; }
  function stringing(g, x, y, w, h, s) {     // 黄杨木线 + 乌木细线镶嵌
    g.strokeStyle = '#1a100a'; g.lineWidth = 5 * s; g.strokeRect(x, y, w, h);
    g.strokeStyle = '#e7cf9c'; g.lineWidth = 2.4 * s; g.strokeRect(x, y, w, h);
  }

  /* ================= 材质 ================= */
  const woodCol = tex(WOOD.col, true, .22, .22), woodBump = tex(WOOD.bump, false, .22, .22);
  const brushTex = tex(brushed(256), false, 1, 1);
  const M = {
    walnut: new THREE.MeshPhysicalMaterial({map: woodCol, bumpMap: woodBump, bumpScale: .6, roughness: .42, clearcoat: .9, clearcoatRoughness: .14}),
    walnutDark: new THREE.MeshPhysicalMaterial({map: woodCol, bumpMap: woodBump, bumpScale: .6, color: '#8b7b70', roughness: .45, clearcoat: .8, clearcoatRoughness: .2}),
    brass: new THREE.MeshPhysicalMaterial({color: '#c9a35a', metalness: 1, roughness: .26, clearcoat: .25}),
    brassSatin: new THREE.MeshPhysicalMaterial({color: '#b8934c', metalness: 1, roughness: .42, roughnessMap: brushTex}),
    steel: new THREE.MeshPhysicalMaterial({color: '#d9dde2', metalness: 1, roughness: .24, roughnessMap: brushTex, anisotropy: .85}),
    steelDark: new THREE.MeshPhysicalMaterial({color: '#8d9298', metalness: 1, roughness: .35}),
    japan: new THREE.MeshPhysicalMaterial({color: '#141816', roughness: .38, clearcoat: 1, clearcoatRoughness: .08}),
    felt: new THREE.MeshStandardMaterial({color: '#2b1d33', roughness: 1}),
    table: new THREE.MeshStandardMaterial({color: '#2a2430', roughness: .92, transparent: true}),
    handle: new THREE.MeshPhysicalMaterial({color: '#2b1810', roughness: .3, clearcoat: 1})
  };
  {
    const c = canvas(512), g = c.getContext('2d'), gr = g.createRadialGradient(256, 256, 60, 256, 256, 256);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    M.table.alphaMap = new THREE.CanvasTexture(c);
  }
  function shadowy(m, cast, recv) { m.castShadow = cast !== false; m.receiveShadow = recv !== false; return m; }
  function add(geo, mat, x, y, z, parent, cast, recv) { const m = shadowy(new THREE.Mesh(geo, mat), cast, recv); m.position.set(x || 0, y || 0, z || 0); (parent || scene).add(m); return m; }
  function scaleUV(geo, s) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s, uv.getY(i) * s); return geo; }
  function roundedRect(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  // 圆角方块：所有棱都倒圆角，宽 w 高 h 深 d，圆角 b
  function rbox(w, h, d, b) {
    b = Math.min(b, w / 2 - .002, h / 2 - .002, d / 2 - .002);
    const s = roundedRect(w - 2 * b, h - 2 * b, Math.min(b * .8, (w - 2 * b) / 2 - .001, (h - 2 * b) / 2 - .001));
    const g = new THREE.ExtrudeGeometry(s, {depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 4});
    g.translate(0, 0, -(d - 2 * b) / 2); return scaleUV(g, 1);
  }
  // 平放的圆角板（贴图按俯视平铺，适合要印图案的面）
  function slab(w, d, t, r, b) {
    const s = roundedRect(w - 2 * b, d - 2 * b, Math.max(.001, r - b));
    const g = new THREE.ExtrudeGeometry(s, {depth: t - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 8});
    g.translate(0, 0, b); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (-p.getZ(i) + d / 2) / d);
    return g;
  }
  function gearGeo(r, n, depth, th, hole) {
    const s = new THREE.Shape(), step = TAU / n;
    for (let i = 0; i < n; i++) {
      const a = i * step;
      [[a, r - depth], [a + step * .2, r], [a + step * .48, r], [a + step * .68, r - depth]].forEach(([q, rad], j) => {
        const x = Math.cos(q) * rad, y = Math.sin(q) * rad; if (i === 0 && j === 0) s.moveTo(x, y); else s.lineTo(x, y);
      });
    }
    s.closePath();
    if (hole) { const h = new THREE.Path(); h.absarc(0, 0, hole, 0, TAU, true); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, {depth: th, bevelEnabled: true, bevelThickness: th * .15, bevelSize: th * .12, bevelSegments: 1, curveSegments: 6});
    g.translate(0, 0, -th / 2); g.rotateX(-Math.PI / 2); return g;      // 平放，绕 y 轴转
  }
  function lathe(points, seg) { return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg || 32); }

  /* ================= 箱体 ================= */
  const W = 10.8, D = 8.4, T = .32, FEET = .22, PL = .28, H = 1.9;
  const BASE = FEET + PL, FLOOR = BASE + .12, TOP = BASE + H;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    add(lathe([[0, 0], [.2, 0], [.3, .06], [.32, .12], [.26, .19], [.16, .22], [0, .22]]), M.walnutDark, sx * (W / 2 - .2), 0, sz * (D / 2 - .2));
  }
  add(rbox(W + .34, PL, D + .34, .07), M.walnutDark, 0, FEET + PL / 2, 0);
  add(rbox(W + .18, .06, D + .18, .025), M.brassSatin, 0, BASE + .015, 0);
  add(rbox(W - 2 * T, .14, D - 2 * T, .02), M.felt, 0, BASE + .06, 0);
  add(rbox(W, H, T, .06), M.walnut, 0, BASE + H / 2, D / 2 - T / 2);
  add(rbox(W, H, T, .06), M.walnut, 0, BASE + H / 2, -D / 2 + T / 2);
  add(rbox(T, H, D - .02, .06), M.walnut, -W / 2 + T / 2, BASE + H / 2, 0);
  add(rbox(T, H, D - .02, .06), M.walnut, W / 2 - T / 2, BASE + H / 2, 0);
  // 上沿线脚
  add(rbox(W + .12, .1, .5, .045), M.walnutDark, 0, TOP - .03, D / 2 - .2);
  add(rbox(W + .12, .1, .5, .045), M.walnutDark, 0, TOP - .03, -D / 2 + .2);
  add(rbox(.5, .1, D + .12, .045), M.walnutDark, -W / 2 + .2, TOP - .03, 0);
  add(rbox(.5, .1, D + .12, .045), M.walnutDark, W / 2 - .2, TOP - .03, 0);
  // 正面镶嵌线与锁眼
  {
    const c = inlayCanvas(2048, 360, (g, w, h) => {
      stringing(g, 70, 46, w - 140, h - 92, 2);
      stringing(g, 96, 72, w - 192, h - 144, 1);
      g.fillStyle = '#e7cf9c'; for (const x of [70, w - 70]) for (const y of [46, h - 46]) { g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); }
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshPhysicalMaterial({map: t, transparent: true, alphaTest: .05, roughness: .4, clearcoat: .9, clearcoatRoughness: .14, polygonOffset: true, polygonOffsetFactor: -2});
    add(new THREE.PlaneGeometry(W - .3, (W - .3) * 360 / 2048), m, 0, BASE + H / 2 - .05, D / 2 + .003, scene, false, true);
    const plate = add(lathe([[0, 0], [.22, 0], [.24, .02], [.2, .04], [0, .045]], 40), M.brass, 0, BASE + H / 2 + .05, D / 2 + .005);
    plate.rotation.x = Math.PI / 2; plate.scale.set(1, 1, 1.45);
    const kh = add(new THREE.CylinderGeometry(.045, .045, .02, 16), M.japan, 0, BASE + H / 2 + .09, D / 2 + .05); kh.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(.04, .1, .02), M.japan, 0, BASE + H / 2 + .02, D / 2 + .05);
  }

  /* 盖子：外面胡桃木，里面一张石版印刷画 */
  function lidPrint(names, offset=0, total=names.length) {
    const w = 2048, h = 1600, scale = mobile ? .5 : 1;
    const c = canvas(w * scale, h * scale), g = c.getContext('2d'), n = makeNoise(77);
    g.scale(scale, scale);
    g.fillStyle = '#ece0c4'; g.fillRect(0, 0, w, h);
    { // 纸纹：在小画布上生成噪声再放大叠加
      const sw = 320, sh = 250, sc = canvas(sw, sh), sg = sc.getContext('2d'), id = sg.createImageData(sw, sh);
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        const v = n(x * .08, y * .08) * .6 + Math.random() * .4, j = (y * sw + x) * 4;
        id.data[j] = 120; id.data[j + 1] = 90; id.data[j + 2] = 50; id.data[j + 3] = v * 46;
      }
      sg.putImageData(id, 0, 0); g.drawImage(sc, 0, 0, w, h);
    }
    const fox = g.createRadialGradient(w / 2, h / 2, h * .35, w / 2, h / 2, w * .62);
    fox.addColorStop(0, 'rgba(120,80,30,0)'); fox.addColorStop(1, 'rgba(120,78,30,.42)');
    g.fillStyle = fox; g.fillRect(0, 0, w, h);
    const ink = '#32141b', gold = '#a8823c';
    g.strokeStyle = gold; g.lineWidth = 10; g.strokeRect(70, 70, w - 140, h - 140);
    g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(100, 100, w - 200, h - 200); g.strokeRect(112, 112, w - 224, h - 224);
    for (const [x, y] of [[112, 112], [w - 112, 112], [112, h - 112], [w - 112, h - 112]]) {
      g.save(); g.translate(x, y); g.strokeStyle = gold; g.lineWidth = 4;
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.arc(34, 0, 26, Math.PI * .1, Math.PI * 1.3); g.stroke(); }
      g.fillStyle = ink; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill(); g.restore();
    }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = ink;
    g.font = 'italic 70px Georgia,"Times New Roman",serif'; g.fillStyle = gold; g.fillText('Disc Musical Box', w / 2, 255);
    g.fillStyle = ink; g.fillRect(w / 2 - 420, 305, 840, 3);
    g.font = '54px "Songti SC","SimSun",serif'; g.fillText('唱 片 目 录', w / 2, 400);
    const titleFont = '600 69px "Songti SC","SimSun",serif';
    const artistFont = '53px "Songti SC","SimSun",serif';
    const step = Math.min(145, 934 / Math.max(1, names.length - 1));
    names.forEach((song, i) => {
      const y = 478 + i * step, left = 155, right = w - left;
      const title = String(offset+i + 1).padStart(2, '0') + '   ' + song.title;
      const artist = song.artist || song.composer;
      g.font = artistFont;
      const aw = Math.min(680, g.measureText(artist).width);
      g.font = titleFont;
      const tw = Math.min(975, g.measureText(title).width);
      g.fillStyle = ink; g.textAlign = 'left'; g.fillText(title, left, y, 975);
      g.font = artistFont; g.textAlign = 'right'; g.fillText(artist, right, y, 680);
      g.fillStyle = gold;
      for (let x = left + tw + 30; x < right - aw - 30; x += 22) g.fillRect(x, y - 12, 5, 5);
    });
    g.textAlign = 'center'; g.fillStyle = gold; g.font = 'italic 38px Georgia,serif';
    g.fillText(total>12 ? (1+offset/12)+' / '+Math.ceil(total/12) : 'bujue.chat  ·  MMXXVI', w / 2, Math.min(1470, 610 + (names.length-1)*step));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  let printMat;
  const lid = new THREE.Group(); lid.position.set(0, TOP + .02, -D / 2); scene.add(lid);
  const LT_ = .24;
  add(slab(W + .1, D + .1, LT_, .1, .05), M.walnut, 0, 0, D / 2, lid);
  add(rbox(W - .5, .06, .5, .03), M.walnutDark, 0, LT_ + .02, D - .1, lid);
  {
    printMat = new THREE.MeshStandardMaterial({map: lidPrint(SONGS.slice(0,12),0,SONGS.length), roughness: .9});
    const p = add(new THREE.PlaneGeometry(W - .9, D - .9), printMat, 0, -.004, D / 2, lid, false, true);
    p.rotation.x = Math.PI / 2;
    // 画框：四根细黄铜条围住印刷画（之前误用了整块板，把画挡住了）
    const fw = W - .62, fd = D - .62, ft = .07;
    add(rbox(fw, .03, ft, .012), M.brassSatin, 0, -.018, D / 2 - fd / 2, lid, false, true);
    add(rbox(fw, .03, ft, .012), M.brassSatin, 0, -.018, D / 2 + fd / 2, lid, false, true);
    add(rbox(ft, .03, fd, .012), M.brassSatin, -fw / 2, -.018, D / 2, lid, false, true);
    add(rbox(ft, .03, fd, .012), M.brassSatin, fw / 2, -.018, D / 2, lid, false, true);
  }
  for (const x of [-W / 2 + 1.4, W / 2 - 1.4]) { const hg = add(new THREE.CylinderGeometry(.07, .07, .8, 16), M.brass, x, TOP + .02, -D / 2 - .02); hg.rotation.z = Math.PI / 2; }
  const LID_OPEN = -1.94;
  lid.rotation.x = reduced ? LID_OPEN : -.05;

  /* ================= 机芯底板 ================= */
  const plateTex = (() => {
    const w = 2048, h = Math.round(2048 * (D - 2 * T - .2) / (W - 2 * T - .2)), c = canvas(w, h), g = c.getContext('2d');
    g.fillStyle = '#141816'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c79e52'; g.lineWidth = 6; g.strokeRect(36, 36, w - 72, h - 72);
    g.lineWidth = 2; g.strokeRect(54, 54, w - 108, h - 108);
    g.fillStyle = '#c79e52'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    g.font = '600 74px "Songti SC","STSong","SimSun","Noto Serif SC",serif'; g.fillText('不 觉', w - 120, h - 150);
    g.font = 'italic 34px Georgia,serif'; g.fillText('BUJUE · No. 42 · bujue.chat', w - 120, h - 100);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const PW = W - 2 * T - .2, PD = D - 2 * T - .2, PT = .14;
  add(slab(PW, PD, PT, .12, .03), new THREE.MeshPhysicalMaterial({map: plateTex, roughness: .36, clearcoat: 1, clearcoatRoughness: .08}), 0, FLOOR, 0);
  const PTOP = FLOOR + PT;

  /* ================= 唱片 ================= */
  const XD = -1.2, ZD = .15, YD = PTOP + .5;
  const discCol = canvas(mobile ? 1024 : 2048), discAlpha = canvas(mobile ? 1024 : 2048);
  const discColTex = new THREE.CanvasTexture(discCol); discColTex.colorSpace = THREE.SRGBColorSpace; discColTex.anisotropy = 8;
  const discAlphaTex = new THREE.CanvasTexture(discAlpha);
  const discMat = new THREE.MeshPhysicalMaterial({map: discColTex, alphaMap: discAlphaTex, alphaTest: .5, metalness: .88, roughness: .32, clearcoat: .2, side: THREE.DoubleSide});
  const discG = new THREE.Group(); discG.position.set(XD, YD, ZD); scene.add(discG);
  const spinner = new THREE.Group(); discG.add(spinner);
  const discMesh = add(new THREE.CircleGeometry(L.R, 160).rotateX(-Math.PI / 2), discMat, 0, 0, 0, spinner);
  add(new THREE.CylinderGeometry(L.R, L.R, .014, 160, 1, true), M.steelDark, 0, -.007, 0, spinner, false);
  // 转盘、主轴、压帽
  add(new THREE.CylinderGeometry(1.05, 1.1, .08, 64), M.brassSatin, 0, -.06, 0, discG);
  add(new THREE.CylinderGeometry(.42, .55, YD - PTOP - .1, 32), M.brass, 0, -(YD - PTOP) / 2 - .05, 0, discG);
  add(new THREE.CylinderGeometry(.09, .09, .26, 20), M.steel, 0, .1, 0, discG);
  const capG = new THREE.Group(); capG.position.y = .05; discG.add(capG);
  add(lathe([[0, 0], [.3, 0], [.31, .03], [.24, .08], [.14, .12], [.1, .2], [0, .21]], 48), M.brass, 0, 0, 0, capG);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(new THREE.BoxGeometry(.06, .05, .12), M.brass, Math.cos(a) * .27, .03, Math.sin(a) * .27, capG).rotation.y = -a; }

  /* ================= 钢梳 ================= */
  const LT = .74, TW = (L.rOut - L.rIn) / NT * .78, YT = YD + .032;
  const toothG = [], toothMat = [];
  // Extrude the steel tongue and its turned-down tip as a single profile.
  const profile = new THREE.Shape();
  profile.moveTo(0,.008);
  profile.lineTo(LT,.008); profile.lineTo(LT,-.025);
  profile.lineTo(LT-.022,-.025); profile.lineTo(LT-.022,-.008); profile.lineTo(0,-.008);
  profile.closePath();
  const toothGeo = new THREE.ExtrudeGeometry(profile,{depth:TW,bevelEnabled:false})
    .rotateY(Math.PI/2).translate(-TW/2,0,0);
  for (let i = 0; i < NT; i++) {
    const mat = M.steel.clone(); mat.emissive = new THREE.Color('#ffd8a0'); mat.emissiveIntensity = 0;
    const tooth = add(toothGeo, mat, XD + AR.trackRadius(i, NT, L), YT, ZD + LT);
    toothG.push(tooth); toothMat.push(mat);
  }
  const cx0 = XD + L.rIn - .12, cx1 = XD + L.R + .4, cmx = (cx0 + cx1) / 2, cw = cx1 - cx0;
  add(rbox(cw, .2, .55, .03), M.steel, cmx, YT + .085, ZD + LT + .26);
  add(rbox(cw + .1, .1, .36, .03), M.japan, cmx, YT + .23, ZD + LT + .26);
  for (let x = cx0 + .2; x < cx1 - .1; x += .42) add(lathe([[0, 0], [.055, 0], [.055, .02], [.03, .045], [0, .05]], 20), M.brass, x, YT + .28, ZD + LT + .26);
  add(rbox(.36, YT + .2 - PTOP, .5, .04), M.brass, cx1 - .2, PTOP + (YT + .2 - PTOP) / 2, ZD + LT + .26);
  add(rbox(cw * .5, .03, .14, .01), M.brassSatin, cmx, YT + .3, ZD + LT + .26);

  /* ================= 压杆（换片时抬起） ================= */
  const barG = new THREE.Group(); barG.position.set(XD - L.R - .3, YD + .14, ZD); scene.add(barG);
  add(rbox(.32, YD + .1 - PTOP, .36, .04), M.brass, XD - L.R - .3, PTOP + (YD + .1 - PTOP) / 2, ZD);   // 铰链立柱
  add(rbox(L.R - .2, .12, .22, .04), M.japan, (L.R - .2) / 2, 0, 0, barG);
  add(rbox(L.R - .6, .02, .05, .01), M.brassSatin, (L.R - .2) / 2, .07, 0, barG);
  for (const r of [1.2, 1.9, 2.6]) { const rl = add(new THREE.CylinderGeometry(.07, .07, .1, 20), M.steel, L.R + .3 - r, -.075, 0, barG); rl.rotation.z = Math.PI / 2; }
  { const hp = add(new THREE.CylinderGeometry(.09, .09, .5, 16), M.brass, 0, 0, 0, barG); hp.rotation.x = Math.PI / 2; }

  /* ================= 发条与调速器 ================= */
  const MXp = 3.95, BZ = -1.85, CYc = PTOP + .55;
  const barrel = new THREE.Group(); barrel.position.set(MXp, PTOP, BZ); scene.add(barrel);
  add(new THREE.CylinderGeometry(.62, .62, .8, 64), M.brass, 0, .45, 0, barrel);
  add(gearGeo(.7, 60, .05, .07, .1), M.brass, 0, .86, 0, barrel);
  const ratchet = add(gearGeo(.32, 16, .07, .06, .05), M.steel, 0, .93, 0, barrel);
  add(rbox(1.6, .08, .3, .03), M.brassSatin, MXp, PTOP + 1.02, BZ);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.06, .06, 1.02, 16), M.brass, MXp + s * .75, PTOP + .51, BZ);
  const g2 = new THREE.Group(); g2.position.set(3.4, PTOP + .62, -.55); scene.add(g2);
  add(gearGeo(.45, 40, .04, .05, .06), M.brass, 0, 0, 0, g2); add(gearGeo(.14, 10, .04, .14, .04), M.steel, 0, .1, 0, g2);
  add(new THREE.CylinderGeometry(.04, .04, .7, 12), M.steel, 3.4, PTOP + .35, -.55);
  const g3 = new THREE.Group(); g3.position.set(3.95, PTOP + .52, .55); scene.add(g3);
  add(gearGeo(.36, 30, .04, .05, .05), M.brass, 0, 0, 0, g3);
  add(new THREE.CylinderGeometry(.04, .04, .55, 12), M.steel, 3.95, PTOP + .27, .55);
  const fan = new THREE.Group(); fan.position.set(4.3, PTOP, 2.15); scene.add(fan);
  add(rbox(.9, .1, .5, .03), M.brassSatin, 0, .05, 0, fan);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.04, .04, 1.55, 12), M.brass, s * .35, .8, 0, fan);
  add(rbox(.9, .07, .14, .02), M.brassSatin, 0, 1.58, 0, fan);
  const fanSpin = new THREE.Group(); fanSpin.position.y = 0; fan.add(fanSpin);
  add(new THREE.CylinderGeometry(.03, .03, 1.5, 10), M.steel, 0, .8, 0, fanSpin);
  for (let k = 0; k < 6; k++) { const ring = add(new THREE.TorusGeometry(.045, .012, 6, 16), M.steel, 0, .4 + k * .045, 0, fanSpin); ring.rotation.x = Math.PI / 2; ring.rotation.y = k * .3; }
  const blades = new THREE.Group(); blades.position.y = 1.2; fanSpin.add(blades);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(.42, .3, .012), M.brassSatin, s * .23, 0, 0, blades);

  /* ================= 摇柄 ================= */
  const crank = new THREE.Group(); crank.position.set(W / 2 + .02, CYc, BZ); scene.add(crank);
  add(lathe([[0, 0], [.2, 0], [.22, .03], [.14, .07], [0, .07]], 32), M.brass, 0, 0, 0, crank).rotation.z = -Math.PI / 2;
  add(new THREE.CylinderGeometry(.05, .05, .35, 12), M.brass, .2, 0, 0, crank).rotation.z = Math.PI / 2;
  const arm = new THREE.Group(); arm.position.x = .38; crank.add(arm);
  add(rbox(.06, .9, .14, .025), M.brass, 0, -.42, 0, arm);
  add(new THREE.CylinderGeometry(.04, .04, .14, 12), M.brass, .07, -.82, 0, arm).rotation.z = Math.PI / 2;
  add(lathe([[0, 0], [.07, 0], [.085, .1], [.075, .22], [.09, .32], [0, .34]], 24), M.handle, .12, -.82, 0, arm).rotation.z = -Math.PI / 2;

  /* ================= 桌面 ================= */
  if (table) { const t = add(new THREE.CircleGeometry(22, 96), M.table, 0, 0, 0, scene, false, true); t.rotation.x = -Math.PI / 2; }

  /* ================= 拨齿高光 ================= */
  const glint = (() => {
    const c = canvas(64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,240,210,1)'); gr.addColorStop(.3, 'rgba(255,220,160,.5)'); gr.addColorStop(1, 'rgba(255,200,140,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const GL = Array.from({length: 24}, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glint, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0}));
    s.visible = false; scene.add(s); return {s, life: 1};
  });
  let glHead = 0;
  const TS = Array.from({length: NT}, (_, i) => ({amp: 0, t: 9, w: 38 + i * 2.2, dec: 3 + i * .11}));
  function pluck(i, vel) {
    const s = TS[i]; s.amp = .035 + .05 * vel; s.t = 0;
    const g = GL[glHead]; glHead = (glHead + 1) % GL.length;
    g.s.position.set(XD + AR.trackRadius(i, NT, L), YT + .01, ZD); g.life = 0; g.s.visible = true; g.v = vel;
  }

  function paintDisc(i) {
    AR.drawDisc(discCol, SONGS[i], ARR[i], 'color'); AR.drawDisc(discAlpha, SONGS[i], ARR[i], 'alpha');
    discColTex.needsUpdate = true; discAlphaTex.needsUpdate = true;
  }
  function printCatalogue(names,offset,total) {
    printMat.map.dispose();
    printMat.map=lidPrint(names,offset,total);
  }
  return {printCatalogue,lid,LID_OPEN,barG,spinner,discMat,discCol,discAlpha,crank,ratchet,barrel,g2,g3,fanSpin,pluck,TS,GL,toothG,toothMat,M,paintDisc,canvas};
}
