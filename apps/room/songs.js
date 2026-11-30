// 不觉 · 圆盘八音盒 —— 唱片架
// 每首曲子是若干声部的文本谱：音名[:拍数]，r 是休止，和弦用 + 连接，例如 "C4+E4+G4:2"。
// 编曲器（arranger.js）会自动移调、折叠音域、分配重复音，然后在唱片上打孔。
// 以下曲目均为公有领域作品。
(function (root) {
  'use strict';
  const rep = (s, n) => Array(n).fill(s).join(' ');

  // —— 卡农：低音 8 个和弦循环，声部依次进入 ——
  const canonBass = 'D4:2 A3:2 B3:2 F#3:2 G3:2 D3:2 G3:2 A3:2';
  const canonArp = 'r:1 F#4:1 r:1 C#5:1 r:1 D5:1 r:1 A4:1 r:1 B4:1 r:1 F#4:1 r:1 B4:1 r:1 C#5:1';
  const canonV1 = 'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2';
  const canonV2 = 'D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2';
  const canonV3 = 'D5 F#5 A5 G5 F#5 D5 F#5 E5 D5 B4 D5 A5 G5 B5 A5 G5';

  // —— 致爱丽丝：A 段两遍，单位为八分音符 ——
  const eliseA = 'E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1.5 C4:.5 E4:.5 A4:.5 B4:1.5 E4:.5 G#4:.5 B4:.5 ' +
                 'C5:1.5 E4:.5 E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1.5 C4:.5 E4:.5 A4:.5 B4:1.5 E4:.5 C5:.5 B4:.5';
  const lA = 'A2:.5 E3:.5 A3:.5 r:1.5', lE = 'E2:.5 E3:.5 G#3:.5 r:1.5';
  const eliseL = ['r:3', lA, lE, lA, 'r:3', lA, lE, lA].join(' ');

  // —— 欢乐颂 ——
  const odeA1 = 'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 E5:1.5 D5:.5 D5:2';
  const odeA2 = 'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5:1.5 C5:.5 C5:2';
  const odeB = 'D5 D5 E5 C5 D5 E5:.5 F5:.5 E5 C5 D5 E5:.5 F5:.5 E5 D5 C5 D5 G4:2';
  const odeLA1 = 'C3:2 E3:2 G2:2 B2:2 C3:2 E3:2 C3:2 G2:2';
  const odeLA2 = 'C3:2 E3:2 G2:2 B2:2 C3:2 E3:2 G2:2 C3:2';
  const odeLB = 'G2:2 C3:2 G2:2 C3:2 G2:2 B2:2 C3:2 G2:2';

  // —— 小星星：右手旋律 + 左手阿尔贝蒂低音 ——
  const alb = {C:'C4:.5 G4:.5 E4:.5 G4:.5', F:'C4:.5 A4:.5 F4:.5 A4:.5', G:'B3:.5 G4:.5 D4:.5 G4:.5'};
  const albLine = s => s.split('').map(c => alb[c]).join(' ');
  const twinkleA = 'C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2';
  const twinkleB = 'G5 G5 F5 F5 E5 E5 D5:2 G5 G5 F5 F5 E5 E5 D5:2';

  // —— 摇篮曲：3/4 拍，一拍弱起，左手圆舞曲伴奏 ——
  const waltz = {C:'C3:1 E4+G4:1 E4+G4:1', G:'G2:1 D4+F4:1 D4+F4:1', F:'F2:1 A3+C4:1 A3+C4:1'};
  const lullabyHarm = 'CCFCGGGCFCGCFCGC';

  root.MB_SONGS = [
    {
      id: 'canon', title: '卡农', en: 'Canon in D', composer: '帕赫贝尔', year: '约 1680',
      bpm: 72, meter: 4,
      voices: [
        {vel: .85, notes: rep(canonBass, 4) + ' D3:4'},
        {vel: .45, notes: canonArp + ' r:48 r:4'},
        {vel: .9,  notes: 'r:16 ' + canonV1 + ' ' + canonV1 + ' ' + canonV3 + ' D5:4'},
        {vel: .7,  notes: 'r:32 ' + canonV2 + ' ' + canonV2 + ' F#4+A4:4'}
      ]
    },
    {
      id: 'elise', title: '致爱丽丝', en: 'Für Elise', composer: '贝多芬', year: '1810',
      bpm: 120, meter: 3, pickup: 1,
      voices: [
        {vel: .9, notes: 'E5:.5 D#5:.5 ' + eliseA + ' A4:1.5 r:.5 E5:.5 D#5:.5 ' + eliseA + ' A4:3'},
        {vel: .6, notes: 'r:1 ' + eliseL + ' ' + eliseL}
      ]
    },
    {
      id: 'ode', title: '欢乐颂', en: 'Ode to Joy', composer: '贝多芬', year: '1824',
      bpm: 108, meter: 4,
      voices: [
        {vel: .9, notes: [odeA1, odeA2, odeB, odeA2].join(' ')},
        {vel: .65, notes: [odeLA1, odeLA2, odeLB, odeLA2].join(' ')}
      ]
    },
    {
      id: 'twinkle', title: '小星星', en: 'Twinkle, Twinkle', composer: '法国民谣', year: '1761',
      bpm: 92, meter: 4,
      voices: [
        {vel: .9, notes: [twinkleA, twinkleB, twinkleA].join(' ')},
        {vel: .5, notes: [albLine('CCFC'), albLine('FCGC'), albLine('CFCG'), albLine('CFCG'), albLine('CCFC'), albLine('FCGC')].join(' ')}
      ]
    },
    {
      id: 'lullaby', title: '摇篮曲', en: 'Wiegenlied', composer: '勃拉姆斯', year: '1868',
      bpm: 84, meter: 3, pickup: 1,
      voices: [
        {vel: .9, notes: 'E5:.5 E5:.5 G5:2 E5:.5 E5:.5 G5:2 E5:.5 G5:.5 C6:1 B5:1.5 A5:.5 A5:1 G5:1 D5:.5 E5:.5 ' +
                         'F5:1 D5:1 D5:.5 E5:.5 F5:2 D5:.5 F5:.5 B5:.5 A5:.5 G5:1 B5:1 C6:2 C5:.5 C5:.5 ' +
                         'C6:2 A5:.5 F5:.5 G5:2 E5:.5 C5:.5 F5:1 G5:1 A5:1 G5:2 C5:.5 C5:.5 ' +
                         'C6:2 A5:.5 F5:.5 G5:2 E5:.5 C5:.5 F5:1 E5:1 D5:1 C5:3'},
        {vel: .55, notes: 'r:1 ' + lullabyHarm.split('').map(c => waltz[c]).join(' ')}
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
