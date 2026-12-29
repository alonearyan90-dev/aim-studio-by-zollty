/* ============================================================================
   Aim STudio by zollty — Procedural Web Audio Synthesizer (Pure BGMI Arsenal)
   Zero external audio files required; punchy gunshots & tactile hit feedback
   ============================================================================ */
window.AS_AUDIO = (function () {
  let ctx = null;
  let noiseBuffer = null;
  let muted = false;
  let masterVol = 0.65;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const sr = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, sr, sr);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < sr; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setMuted(val) { muted = !!val; }
  function isMuted() { return muted; }
  function setVolume(v) { masterVol = Math.max(0, Math.min(1, v)); }

  function playNoiseBurst(duration, freq, q, gainPeak, filterType, delay) {
    const c = ensureContext();
    if (!c || muted || !noiseBuffer) return;
    const t = c.currentTime + (delay || 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = filterType || 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(q || 1, t);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak * masterVol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  function playTone(type, f1, f2, duration, gainPeak, delay) {
    const c = ensureContext();
    if (!c || muted) return;
    const t = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + duration);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak * masterVol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function playShot(soundType) {
    if (muted) return;
    ensureContext();
    switch (soundType) {
      case 'ar_light': // M416
        playNoiseBurst(0.11, 1450, 0.9, 0.42, 'bandpass', 0);
        playNoiseBurst(0.06, 3800, 0.6, 0.16, 'highpass', 0);
        playTone('triangle', 190, 58, 0.09, 0.36, 0);
        break;
      case 'ar_scar': // SCAR-L
        playNoiseBurst(0.12, 1280, 1.0, 0.44, 'bandpass', 0);
        playTone('sawtooth', 165, 52, 0.1, 0.32, 0);
        break;
      case 'ar_heavy': // AKM
        playNoiseBurst(0.16, 860, 0.75, 0.56, 'bandpass', 0);
        playNoiseBurst(0.09, 2600, 0.7, 0.22, 'highpass', 0);
        playTone('triangle', 145, 42, 0.13, 0.46, 0);
        break;
      case 'ar_beryl': // Beryl M762
        playNoiseBurst(0.14, 1020, 0.85, 0.55, 'bandpass', 0);
        playNoiseBurst(0.07, 3200, 0.6, 0.22, 'highpass', 0);
        playTone('sawtooth', 160, 44, 0.11, 0.38, 0);
        break;
      case 'ar_groza': // Groza
        playNoiseBurst(0.10, 1120, 0.9, 0.54, 'bandpass', 0);
        playNoiseBurst(0.06, 3500, 0.7, 0.24, 'highpass', 0);
        playTone('sawtooth', 175, 48, 0.085, 0.40, 0);
        break;
      case 'lmg_dp28': // DP-28
        playNoiseBurst(0.18, 780, 0.8, 0.52, 'bandpass', 0);
        playNoiseBurst(0.07, 2400, 1.2, 0.18, 'bandpass', 0.01);
        playTone('triangle', 128, 38, 0.14, 0.48, 0);
        break;
      case 'smg': // UMP45
        playNoiseBurst(0.08, 1950, 1.1, 0.34, 'bandpass', 0);
        playTone('triangle', 240, 82, 0.065, 0.26, 0);
        break;
      case 'sniper': // AWM
        playNoiseBurst(0.36, 720, 0.55, 0.68, 'lowpass', 0);
        playNoiseBurst(0.2, 2200, 0.8, 0.36, 'bandpass', 0);
        playTone('sawtooth', 130, 32, 0.28, 0.52, 0);
        playNoiseBurst(0.05, 3200, 2.5, 0.18, 'bandpass', 0.42);
        playNoiseBurst(0.05, 2400, 2.5, 0.18, 'bandpass', 0.56);
        break;
      default:
        playNoiseBurst(0.11, 1400, 1, 0.4, 'bandpass', 0);
        playTone('triangle', 180, 55, 0.09, 0.3, 0);
    }
  }

  function playHitBody() {
    if (muted) return;
    playTone('triangle', 320, 140, 0.06, 0.24, 0);
    playNoiseBurst(0.035, 1600, 1.5, 0.14, 'bandpass', 0);
  }

  function playHitHead() {
    if (muted) return;
    playTone('sine', 1480, 1120, 0.12, 0.36, 0);
    playTone('triangle', 2280, 1800, 0.08, 0.22, 0);
    playNoiseBurst(0.045, 4600, 2.2, 0.2, 'bandpass', 0);
  }

  function playHitArmor() {
    if (muted) return;
    playTone('square', 980, 480, 0.06, 0.11, 0);
    playNoiseBurst(0.04, 3400, 3.0, 0.1, 'bandpass', 0);
  }

  function playKill() {
    if (muted) return;
    playTone('sine', 660, 990, 0.11, 0.22, 0.02);
    playTone('sine', 1320, 1320, 0.14, 0.15, 0.09);
  }

  function playReload(done) {
    if (muted) return;
    if (!done) {
      playNoiseBurst(0.06, 2000, 2.0, 0.18, 'bandpass', 0);
      playTone('square', 220, 150, 0.05, 0.12, 0.03);
    } else {
      playNoiseBurst(0.05, 2900, 2.5, 0.2, 'bandpass', 0);
      playTone('triangle', 340, 520, 0.06, 0.15, 0.04);
    }
  }

  function playEmptyClick() {
    if (muted) return;
    playTone('square', 520, 300, 0.025, 0.1, 0);
  }

  function playTick(isFinal) {
    if (muted) return;
    playTone('sine', isFinal ? 980 : 620, isFinal ? 1280 : 620, isFinal ? 0.22 : 0.07, 0.24, 0);
  }

  function playRoundEnd() {
    if (muted) return;
    playTone('triangle', 523.25, 523.25, 0.18, 0.25, 0);
    playTone('triangle', 659.25, 659.25, 0.18, 0.25, 0.14);
    playTone('triangle', 783.99, 783.99, 0.38, 0.28, 0.28);
  }

  function playScopeClick(zoomIn) {
    if (muted) return;
    playNoiseBurst(0.03, zoomIn ? 3100 : 2100, 3.0, 0.12, 'bandpass', 0);
  }

  return {
    ensureContext,
    setMuted,
    isMuted,
    setVolume,
    playShot,
    playHitBody,
    playHitHead,
    playHitArmor,
    playKill,
    playReload,
    playEmptyClick,
    playTick,
    playRoundEnd,
    playScopeClick
  };
})();
