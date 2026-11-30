// 不觉 · 圆盘八音盒 —— 编曲器与唱片打孔
// 1) 解析文本谱  2) 自动移调到钢梳音域  3) 折叠越界音  4) 同一根齿连敲太快时改用八度齿，否则舍弃
// 5) 限制同时发声数  6) 把每个音画成唱片上的一个孔
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const STEP = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const COMB = {low: 43, high: 84};                         // G2 … C6，半音齐全，42 齿
  const LAYOUT = {R: 3.3, rOut: 3.12, rIn: 0.9, theta: 0};   // 唱片半径、音轨外/内半径、梳齿所在角度（世界坐标）

  function toMidi(tok) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(tok);
    if (!m) throw new Error('无法识别的音名：' + tok);
    return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  const noteName = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

  function parseVoice(src, vel) {
    const notes = []; let t = 0;
    for (const tok of src.trim().split(/\s+/)) {
      if (!tok) continue;
      const [p, d] = tok.split(':');
      const dur = d === undefined ? 1 : parseFloat(d);
      if (!(dur > 0)) throw new Error('无法识别的时值：' + tok);
      if (p !== 'r') for (const q of p.split('+')) notes.push({beat: t, midi: toMidi(q), vel});
      t += dur;
    }
    return {notes, length: t};
  }

  function arrange(song, opt) {
    opt = Object.assign({low: COMB.low, high: COMB.high, minGap: .16, poly: 5}, opt);
    const {low, high} = opt;
    const raw = []; let len = 0;
    for (const v of song.voices) {
      const p = parseVoice(v.notes, v.vel == null ? .7 : v.vel);
      raw.push(...p.notes); len = Math.max(len, p.length);
    }
    const meter = song.meter || 4, pickup = song.pickup || 0;
    const bars = Math.ceil((len - pickup) / meter - 1e-6);
    const length = pickup + bars * meter;
    let transpose = song.transpose;
    if (transpose == null) {
      let best = Infinity;
      for (let s = -12; s <= 12; s++) {
        let out = 0;
        for (const n of raw) if (n.midi + s < low || n.midi + s > high) out++;
        const cost = out * 20 + Math.abs(s) * 6;
        if (cost < best) { best = cost; transpose = s; }
      }
    }
    const gap = opt.minGap * song.bpm / 60;                   // 最小间隔换算成拍
    raw.sort((a, b) => a.beat - b.beat || b.vel - a.vel || b.midi - a.midi);
    const last = new Map(), notes = [];
    let folded = 0, moved = 0, dropped = 0, merged = 0, gBeat = -1, gCount = 0;
    const free = (m, beat) => { const t = last.get(m); return t === undefined || beat - t >= gap - 1e-9; };
    for (const n of raw) {
      let m = n.midi + transpose;
      if (m < low || m > high) { folded++; while (m < low) m += 12; while (m > high) m -= 12; }
      if (Math.abs(n.beat - gBeat) > 1e-6) { gBeat = n.beat; gCount = 0; }
      if (last.has(m) && Math.abs(last.get(m) - n.beat) < 1e-6) { merged++; continue; }
      if (gCount >= opt.poly) { dropped++; continue; }
      if (!free(m, n.beat)) {
        const alt = [m + 12, m - 12].find(a => a >= low && a <= high && free(a, n.beat));
        if (alt === undefined) { dropped++; continue; }
        m = alt; moved++;
      }
      last.set(m, n.beat); gCount++;
      notes.push({beat: n.beat, midi: m, tooth: m - low, vel: n.vel});
    }
    notes.sort((a, b) => a.beat - b.beat || a.tooth - b.tooth);
    return {notes, length, transpose, folded, moved, dropped, merged, source: raw.length,
      teeth: high - low + 1, low, high, bpm: song.bpm, meter, pickup, seconds: length * 60 / song.bpm};
  }

  /* ---------- 唱片几何 ---------- */
  const trackRadius = (tooth, teeth, L) => L.rOut - (tooth + .5) * (L.rOut - L.rIn) / teeth;
  const holeAngle = (beat, length, L) => L.theta - beat / length * TAU;
  // 画布坐标：x → 唱片局部 x，y → 唱片局部 z（与 three.js 中平放的 CircleGeometry 对应）

  function holes(ctx, arr, L, k) {
    const w = .028, len = .085;
    for (const n of arr.notes) {
      const a = holeAngle(n.beat, arr.length, L), r = trackRadius(n.tooth, arr.teeth, L);
      ctx.save(); ctx.translate(Math.cos(a) * r * k, Math.sin(a) * r * k); ctx.rotate(a + Math.PI / 2);
      ctx.fillRect(-len * k / 2, -w * k / 2, len * k, w * k); ctx.restore();
    }
  }
  function driveSlots(ctx, L, k) {
    for (let i = 0; i < 96; i++) {
      const a = i / 96 * TAU, r = L.R - .07;
      ctx.save(); ctx.translate(Math.cos(a) * r * k, Math.sin(a) * r * k); ctx.rotate(a);
      ctx.fillRect(-.035 * k, -.05 * k, .07 * k, .1 * k); ctx.restore();
    }
  }
  function arcText(ctx, text, r, center, k, up) {
    const widths = [...text].map(c => ctx.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0) / (r * k);
    let a = center - (up ? total / 2 : -total / 2);
    [...text].forEach((c, i) => {
      const da = widths[i] / (r * k), m = a + (up ? da / 2 : -da / 2);
      ctx.save(); ctx.translate(Math.cos(m) * r * k, Math.sin(m) * r * k);
      ctx.rotate(m + (up ? Math.PI / 2 : -Math.PI / 2)); ctx.fillText(c, 0, 0); ctx.restore();
      a += up ? da : -da;
    });
  }

  // mode: 'color' 唱片表面；'alpha' 透明度（白=实心，黑=孔）；'thumb' 缩略图（表面 + 镂空）
  function drawDisc(canvas, song, arr, mode, L) {
    L = L || LAYOUT;
    const S = canvas.width, ctx = canvas.getContext('2d'), k = S / (2 * L.R);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, S, S);
    ctx.translate(S / 2, S / 2);
    if (mode === 'alpha') {
      ctx.fillStyle = '#000'; ctx.fillRect(-S / 2, -S / 2, S, S);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, L.R * k, 0, TAU); ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.arc(0, 0, .11 * k, 0, TAU); ctx.fill();
      driveSlots(ctx, L, k); holes(ctx, arr, L, k);
      return;
    }
    // 金属底色 + 车床纹
    const g = ctx.createRadialGradient(-.8 * k, -.9 * k, .2 * k, 0, 0, L.R * k);
    g.addColorStop(0, '#e7e4dd'); g.addColorStop(.6, '#d2cec5'); g.addColorStop(1, '#bfbab0');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, L.R * k, 0, TAU); ctx.fill();
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ringStep = Math.max(1, S / 900) / k;
    for (let r = .15; r < L.R; r += ringStep) {
      const v = rnd();
      ctx.strokeStyle = v > .5 ? 'rgba(255,255,255,' + (v - .5) * .16 + ')' : 'rgba(60,55,48,' + (.5 - v) * .12 + ')';
      ctx.lineWidth = Math.max(.6, ringStep * k * .9);
      ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.stroke();
    }
    // 音轨区：每 4 根齿一圈很淡的刻线，帮助看出音高分区
    ctx.strokeStyle = 'rgba(70,62,50,.14)'; ctx.lineWidth = Math.max(.5, S / 2400);
    for (let t = 0; t <= arr.teeth; t += 4) {
      const r = L.rOut - t * (L.rOut - L.rIn) / arr.teeth;
      ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.stroke();
    }
    // 小节刻度（外圈）
    ctx.strokeStyle = 'rgba(55,48,40,.5)';
    const barCount = Math.round((arr.length - arr.pickup) / arr.meter);
    for (let b = 0; b <= barCount; b++) {
      const a = holeAngle(arr.pickup + b * arr.meter, arr.length, L), major = b % 4 === 0;
      const r0 = L.R - .16, r1 = L.R - (major ? .27 : .21);
      ctx.lineWidth = Math.max(.6, (major ? 2.2 : 1.2) * S / 2048);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0 * k, Math.sin(a) * r0 * k); ctx.lineTo(Math.cos(a) * r1 * k, Math.sin(a) * r1 * k); ctx.stroke();
    }
    // 中心标签：哑光圆环 + 环形刻字
    const lg = ctx.createRadialGradient(0, 0, .12 * k, 0, 0, .78 * k);
    lg.addColorStop(0, '#a9a397'); lg.addColorStop(1, '#bdb7ab');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(0, 0, .78 * k, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(60,52,40,.55)'; ctx.lineWidth = Math.max(.6, 2 * S / 2048);
    for (const r of [.78, .74, .2]) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.stroke(); }
    if (S >= 512) {
      ctx.fillStyle = 'rgba(48,40,30,.78)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '600 ' + Math.round(.15 * k) + 'px "Songti SC","STSong","SimSun","Noto Serif SC",serif';
      arcText(ctx, song.title + ' · ' + (song.artist || song.composer), .56, -Math.PI / 2, k, true);
      ctx.font = 'italic ' + Math.round(.085 * k) + 'px Georgia,"Times New Roman",serif';
      arcText(ctx, song.file ? 'Disc Musical Box' : song.en + ' · ' + song.year, .44, -Math.PI / 2, k, true);
      ctx.font = Math.round(.075 * k) + 'px Georgia,serif';
      arcText(ctx, 'BUJUE · ' + (song.file ? '' : arr.notes.length + ' NOTES · ') + Math.round(arr.seconds) + ' SEC', .55, Math.PI / 2, k, false);
    }
    // 孔的阴影边（让孔看起来是冲压出来的）
    ctx.fillStyle = 'rgba(40,34,26,.55)';
    ctx.save(); ctx.scale(1.18, 1.18); ctx.restore();
    const shadowArr = {notes: arr.notes, length: arr.length, teeth: arr.teeth};
    ctx.save(); ctx.translate(.006 * k, .008 * k); holes(ctx, shadowArr, L, k); ctx.restore();
    ctx.strokeStyle = 'rgba(40,34,26,.45)'; ctx.lineWidth = Math.max(1, 3 * S / 2048);
    ctx.beginPath(); ctx.arc(0, 0, (L.R - .005) * k, 0, TAU); ctx.stroke();
    if (mode === 'thumb') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.arc(0, 0, .11 * k, 0, TAU); ctx.fill();
      driveSlots(ctx, L, k); holes(ctx, arr, L, k);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  root.MBArranger = {COMB, LAYOUT, toMidi, noteName, parseVoice, arrange, trackRadius, holeAngle, drawDisc};
})(typeof window !== 'undefined' ? window : globalThis);
