import { lerp } from './math.js';

let audio = null,
  soundOn = true;

export const sounds = {};

export function startSound() {
  if (audio) return;
  try {
    audio = new AudioContext();
  } catch {
    return;
  }
  const sr = audio.sampleRate,
    out = audio.createGain();
  out.gain.value = soundOn ? 0.9 : 0;
  out.connect(audio.destination);
  sounds.out = out;
  const make = (len, f) => {
    const b = audio.createBuffer(1, len * sr, sr),
      d = b.getChannelData(0);
    f(d);
    let p = 0;
    for (const v of d) p = Math.max(p, Math.abs(v));
    for (let i = 0; i < d.length; i++) d[i] *= 0.9 / p;
    return b;
  };
  // snow creaks because thousands of grains snap one after another
  sounds.crunch = [...Array(7)].map((_, q) =>
    make(0.34, (d) => {
      const N = d.length;
      let lp = 0;
      for (let g = 0; g < 420; g++) {
        const t = Math.random() ** 0.8,
          env = Math.sin(Math.PI * t ** 0.6) * (1 - t * 0.5),
          s = Math.floor(t * N * 0.92),
          l = Math.floor(sr * (0.0006 + 0.004 * Math.random() ** 2)),
          a = (Math.random() * 2 - 1) * env * Math.random();
        for (let i = 0; i < l && s + i < N; i++)
          d[s + i] += a * (Math.random() * 2 - 1 + Math.sin(i * (0.18 + q * 0.012))) * (1 - i / l);
      }
      for (let i = 0; i < N; i++) {
        lp += (d[i] - lp) * 0.42;
        d[i] = lp * 1.1;
      }
    }),
  );
  sounds.thud = make(0.3, (d) => {
    let l = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      l += (Math.random() * 2 - 1 - l) * lerp(0.25, 0.04, t);
      d[i] = l * 3 * Math.exp(-t * 9);
    }
  });
  sounds.woosh = make(0.4, (d) => {
    let l = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      l += (Math.random() * 2 - 1 - l) * 0.18;
      d[i] = l * Math.sin(Math.PI * t) ** 2;
    }
  });
  const wn = make(6, (d) => {
    let l = 0;
    for (let i = 0; i < d.length; i++) {
      l += (Math.random() * 2 - 1 - l) * 0.06;
      d[i] = l * 2.4;
    }
    for (let i = 0; i < sr * 0.5; i++) {
      const t = i / (sr * 0.5);
      d[i] = d[i] * t + d[d.length - Math.floor(sr * 0.5) + i] * (1 - t);
    }
  });
  const w = audio.createBufferSource();
  w.buffer = wn;
  w.loop = true;
  w.loopEnd = 5.5;
  const f = audio.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 380;
  f.Q.value = 0.6;
  sounds.windF = f;
  sounds.windG = audio.createGain();
  sounds.windG.gain.value = 0;
  w.connect(f).connect(sounds.windG).connect(out);
  w.start();
}

export function toggleSound() {
  soundOn = !soundOn;
  if (sounds.out) sounds.out.gain.value = soundOn ? 0.9 : 0;
  return soundOn;
}

export function pauseSound(paused) {
  if (audio) paused ? audio.suspend() : audio.resume();
}

export function play(b, vol = 1, rate = 1, pan = 0) {
  if (!audio || !b) return;
  const s = audio.createBufferSource(),
    g = audio.createGain(),
    p = audio.createStereoPanner();
  s.buffer = Array.isArray(b) ? b[Math.floor(Math.random() * b.length)] : b;
  s.playbackRate.value = rate * (0.92 + Math.random() * 0.16);
  g.gain.value = vol;
  p.pan.value = pan;
  s.connect(g).connect(p).connect(sounds.out);
  s.start();
}
