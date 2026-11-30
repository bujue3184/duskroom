function createBoxSound(NT) {
  const A = {ctx: null};
  const detune = Array.from({length: NT}, (_, i) => Math.sin(i * 12.9898) * 4);
  function impulse(c, sec) {
    const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate), att = c.sampleRate * .01;
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3) * (i < att ? i / att : 1); }
    return b;
  }
  function ensureAudio() {
    if (A.ctx) return;
    const c = new (window.AudioContext || window.webkitAudioContext)();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .003; comp.release.value = .25;
    const master = c.createGain(); master.gain.value = .85; comp.connect(master); master.connect(c.destination);
    const body = c.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 380; body.Q.value = .9; body.gain.value = 4;
    const soft = c.createBiquadFilter(); soft.type = 'highshelf'; soft.frequency.value = 6500; soft.gain.value = -6;
    const bus = c.createGain(); bus.gain.value = .5; bus.connect(body); body.connect(soft); soft.connect(comp);
    const verb = c.createConvolver(); verb.buffer = impulse(c, 2.8);
    const wet = c.createGain(); wet.gain.value = .3; soft.connect(verb); verb.connect(wet); wet.connect(comp);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // 调速器的风声与齿轮声，音量跟转速走
    const whir = c.createBufferSource(); whir.buffer = nb; whir.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 1100; wf.Q.value = .6;
    const wg = c.createGain(); wg.gain.value = 0; whir.connect(wf); wf.connect(wg); wg.connect(comp); whir.start();
    Object.assign(A, {ctx: c, bus, noise: nb, whirGain: wg});
  }
  function voice(midi, t, vel, tooth) {
    const c = A.ctx, f = 440 * Math.pow(2, (midi - 69) / 12), k = Math.min(1, Math.max(0, (midi - 43) / 41)), dur = 3.8 - 2.5 * k;
    const out = c.createGain(); out.gain.value = vel * (1.15 - .45 * k); out.connect(A.bus);
    const part = (ratio, amp, dec, det) => {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = f * ratio; o.detune.value = detune[tooth] + (det || 0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + dec);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + dec + .05); return o;
    };
    const main = part(1, .42, dur); part(1, .1, dur * .85, 4); part(2, .09, dur * .3); part(3, .03, dur * .16);
    if (f * 5.4 < c.sampleRate / 2.2) part(5.4, .05, .08);
    if (f * 8.9 < c.sampleRate / 2.2) part(8.9, .025, .04);
    const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = A.noise; bp.type = 'bandpass'; bp.frequency.value = Math.min(9000, f * 4); bp.Q.value = 2;
    g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.0001, t + .02);
    s.connect(bp); bp.connect(g); g.connect(out); s.start(t, Math.random(), .03);
    main.onended = () => out.disconnect();
  }
  function clunk(freq, q, gain, len) {
    if (!A.ctx) return;
    const c = A.ctx, t = c.currentTime, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = A.noise; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(bp); bp.connect(g); g.connect(A.bus); s.start(t, Math.random(), len + .02);
  }
  return {A, ensureAudio, voice, clunk};
}
