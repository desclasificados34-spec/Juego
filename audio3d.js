(() => {
  'use strict';

  let ctx = null, masterGain = null, sfxGain = null;
  let masterVol = 0.9, sfxVol = 0.9, muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      applyVolumes();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function applyVolumes() {
    if (!masterGain || !sfxGain) return;
    masterGain.gain.value = muted ? 0 : masterVol;
    sfxGain.gain.value = sfxVol;
  }

  function setVolumes(m, s, isMuted) {
    masterVol = Math.max(0, Math.min(1, Number(m)));
    sfxVol = Math.max(0, Math.min(1, Number(s)));
    if (typeof isMuted === 'boolean') muted = isMuted;
    applyVolumes();
  }

  function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }

  function connectSpatial(node, panVal, distMeters) {
    const pan = Math.max(-1, Math.min(1, Number(panVal) || 0));
    const dist = Number(distMeters) > 0 ? Number(distMeters) : 6;
    const distAtten = Math.max(0.24, Math.min(1.0, 8.0 / Math.max(5.0, dist)));

    const attenGain = ctx.createGain();
    attenGain.gain.value = distAtten;
    node.connect(attenGain);

    if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      attenGain.connect(panner);
      panner.connect(sfxGain);
    } else {
      attenGain.connect(sfxGain);
    }
  }

  function play(type, panVal, distMeters, weaponId) {
    if (!ensure() || muted || masterVol <= 0.01 || sfxVol <= 0.01) return;
    const now = ctx.currentTime;
    const jit = 0.95 + Math.random() * 0.1;

    if (type === 'FIRE') {
      const isAwp = weaponId === 'awp';
      const isAk = weaponId === 'ak';
      const dur = isAwp ? 0.24 : (isAk ? 0.14 : 0.11);
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * (isAwp ? 0.34 : 0.22)));
      const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = jit;
      const flt = ctx.createBiquadFilter();
      flt.type = isAwp ? 'lowpass' : 'bandpass';
      flt.frequency.value = (isAwp ? 1500 : (isAk ? 780 : (weaponId === 'mp5' ? 1420 : 1080))) * jit;
      const g = ctx.createGain();
      g.gain.setValueAtTime(isAwp ? 0.88 : 0.66, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + dur);
      src.connect(flt); flt.connect(g); connectSpatial(g, panVal, distMeters || 5); src.start(now);

      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime((isAwp ? 115 : (isAk ? 140 : 170)) * jit, now);
      o.frequency.exponentialRampToValueAtTime(34, now + (isAwp ? 0.18 : 0.09));
      og.gain.setValueAtTime(isAwp ? 0.78 : 0.54, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + (isAwp ? 0.19 : 0.095));
      o.connect(og); connectSpatial(og, panVal, distMeters || 5); o.start(now); o.stop(now + (isAwp ? 0.20 : 0.10));
    } else if (type === 'DRY') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(940 * jit, now);
      g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      o.connect(g); connectSpatial(g, 0, 5); o.start(now); o.stop(now + 0.04);
    } else if (type === 'RELOAD') {
      [0, 0.17].forEach((off, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime((i === 0 ? 420 : 720) * jit, now + off);
        g.gain.setValueAtTime(0.22, now + off); g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.07);
        o.connect(g); connectSpatial(g, 0, 5); o.start(now + off); o.stop(now + off + 0.08);
      });
    } else if (type === 'HIT') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(1920 * jit, now); o.frequency.exponentialRampToValueAtTime(2480, now + 0.055);
      g.gain.setValueAtTime(0.32, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      o.connect(g); connectSpatial(g, panVal, 6); o.start(now); o.stop(now + 0.065);
    } else if (type === 'HEADSHOT') {
      // Clasico "dink" metalico de casco tactico
      [2600, 3400].forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(freq * jit, now + i * 0.03);
        g.gain.setValueAtTime(0.36, now + i * 0.03); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.09);
        o.connect(g); connectSpatial(g, panVal, 6); o.start(now + i * 0.03); o.stop(now + i * 0.03 + 0.1);
      });
    } else if (type === 'HURT') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(145, now); o.frequency.exponentialRampToValueAtTime(60, now + 0.18);
      g.gain.setValueAtTime(0.42, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      o.connect(g); connectSpatial(g, panVal, 5); o.start(now); o.stop(now + 0.20);
    } else if (type === 'C4_BEEP') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(2850, now);
      g.gain.setValueAtTime(0.24, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      o.connect(g); connectSpatial(g, panVal, distMeters || 8); o.start(now); o.stop(now + 0.08);
    } else if (type === 'C4_DEFUSE' || type === 'WIN') {
      [523, 659, 784, 1046].forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(freq, now + i * 0.075);
        g.gain.setValueAtTime(0.18, now + i * 0.075); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.09);
        o.connect(g); connectSpatial(g, 0, 5); o.start(now + i * 0.075); o.stop(now + i * 0.075 + 0.1);
      });
    } else if (type === 'EXPLOSION') {
      const len = Math.floor(ctx.sampleRate * 0.65);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      const src = ctx.createBufferSource(); src.buffer = buf;
      const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 420;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.95, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.65);
      src.connect(flt); flt.connect(g); connectSpatial(g, panVal, distMeters || 8); src.start(now);
    }
  }

  window.ARStrikeAudio = { ensure, setVolumes, suspend, play };
})();
