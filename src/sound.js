// Wind, waves, birds, water, footsteps, engine, drift, splash — all Web Audio, no downloads
export function makeSound() {
  let x, master, on = true, analyser;
  const nodes = {};
  let suspendedByHidden = false;

  function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // Persisted mute state
  try { on = localStorage.getItem('dranlandia:mute') !== '1'; } catch { on = true; }

  // Old brown noise generator (matches original)
  const brownNoiseBuffer = (seconds) => {
    const n = x.sampleRate * seconds;
    const b = x.createBuffer(1, n, x.sampleRate);
    const d = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < n; i++) {
      l = (l + 0.03 * (Math.random() * 2 - 1)) / 1.03;
      d[i] = l * 3.2;
    }
    return b;
  };

  // One-time splash buffer (white noise with envelope)
  const splashBuffer = () => {
    const n = x.sampleRate * 0.6;
    const b = x.createBuffer(1, n, x.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2) * (1 + t * 3);
    }
    return b;
  };

  // Shared noise buffer for all engines (2s brown noise at low level)
  let sharedNoiseBuf = null;
  const getSharedNoiseBuf = () => {
    if (!sharedNoiseBuf) {
      const n = x.sampleRate * 2;
      sharedNoiseBuf = x.createBuffer(1, n, x.sampleRate);
      const d = sharedNoiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * 0.1;
    }
    return sharedNoiseBuf;
  };

  // Real engine using oscillators (saw/triangle) + lowpass + subtle noise
  const makeEngine = (type) => {
    const gain = x.createGain(); gain.gain.value = 0;
    const filter = x.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2;

    // Two saw oscillators slightly detuned + one triangle an octave lower
    const osc1 = x.createOscillator(); osc1.type = 'sawtooth';
    const osc2 = x.createOscillator(); osc2.type = 'sawtooth';
    const osc3 = x.createOscillator(); osc3.type = 'triangle';

    // Subtle noise layer (shared buffer)
    const noiseSrc = x.createBufferSource();
    noiseSrc.buffer = getSharedNoiseBuf(); noiseSrc.loop = true;

    const noiseGain = x.createGain(); noiseGain.gain.value = 0;
    const noiseFilter = x.createBiquadFilter();
    noiseFilter.type = 'bandpass'; noiseFilter.frequency.value = 200; noiseFilter.Q.value = 1;

    const oscGain = x.createGain(); oscGain.gain.value = 0;

    // Mix: oscillators -> filter -> gain -> master
    osc1.connect(filter);
    osc2.connect(filter);
    osc3.connect(filter);
    filter.connect(oscGain);

    // Noise: noiseSrc -> noiseFilter -> noiseGain -> master
    noiseSrc.connect(noiseFilter).connect(noiseGain);

    oscGain.connect(gain);
    noiseGain.connect(gain);
    gain.connect(master);

    osc1.start(); osc2.start(); osc3.start(); noiseSrc.start();

    if (type === 'boat') {
      filter.frequency.value = 180;
      osc1.frequency.value = 60; osc2.frequency.value = 61; osc3.frequency.value = 30;
    } else if (type === 'fast') {
      filter.frequency.value = 400;
      osc1.frequency.value = 90; osc2.frequency.value = 92; osc3.frequency.value = 45;
    } else {
      filter.frequency.value = 300;
      osc1.frequency.value = 80; osc2.frequency.value = 81; osc3.frequency.value = 40;
    }

    return {
      osc1, osc2, osc3, noiseSrc, noiseGain, oscGain, filter, gain, type,
      setFreq(f) {
        const base = type === 'boat' ? 60 : type === 'fast' ? 90 : 80;
        const ratio = f / (type === 'boat' ? 60 : type === 'fast' ? 90 : 80);
        osc1.frequency.setTargetAtTime(base * ratio, x.currentTime, 0.08);
        osc2.frequency.setTargetAtTime((base + 2) * ratio, x.currentTime, 0.08);
        osc3.frequency.setTargetAtTime((base / 2) * ratio, x.currentTime, 0.08);
        filter.frequency.setTargetAtTime(Math.max(80, Math.min(2000, f * 1.5)), x.currentTime, 0.08);
      },
      stop() {
        const ct = x.currentTime;
        oscGain.gain.cancelScheduledValues(ct);
        oscGain.gain.setTargetAtTime(0, ct, 0.1);
        noiseGain.gain.cancelScheduledValues(ct);
        noiseGain.gain.setTargetAtTime(0, ct, 0.1);
        setTimeout(() => {
          osc1.stop(); osc2.stop(); osc3.stop(); noiseSrc.stop();
          // Disconnect all nodes to prevent leaks
          osc1.disconnect(); osc2.disconnect(); osc3.disconnect();
          noiseSrc.disconnect();
          noiseFilter.disconnect();
          noiseGain.disconnect();
          oscGain.disconnect();
          filter.disconnect();
          gain.disconnect();
        }, 200);
      }
    };
  };

  const makeDrift = () => {
    const src = x.createBufferSource();
    const buf = x.createBuffer(1, x.sampleRate, x.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 0.5);
    src.buffer = buf; src.loop = true;
    const filter = x.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 3200; filter.Q.value = 4;
    const gain = x.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { src, filter, gain };
  };

  // Sand hiss + rolling sand sound
  const makeSandHiss = () => {
    const src = x.createBufferSource();
    const buf = x.createBuffer(1, x.sampleRate * 2, x.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.3;
    src.buffer = buf; src.loop = true;
    const filter = x.createBiquadFilter();
    filter.type = 'highpass'; filter.frequency.value = 800; filter.Q.value = 0.3;
    const gain = x.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { src, filter, gain };
  };

  // Rolling sand sound (lowpass noise, pitch/speed from 5 m/s)
  const makeSandRoll = () => {
    const src = x.createBufferSource();
    const buf = x.createBuffer(1, x.sampleRate * 2, x.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.15;
    src.buffer = buf; src.loop = true;
    const filter = x.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 600; filter.Q.value = 0.5;
    const gain = x.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { src, filter, gain };
  };

  const makeSplash = () => {
    const gain = x.createGain(); gain.gain.value = 0;
    const filter = x.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 600; filter.Q.value = 2;
    gain.connect(filter).connect(master);
    return { gain, filter, buffer: splashBuffer(), cooldown: 0 };
  };

  const makeWind = () => {
    const src = x.createBufferSource();
    src.buffer = brownNoiseBuffer(4);
    src.loop = true;
    const filter = x.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 420; filter.Q.value = 0.5;
    const gain = x.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { src, filter, gain };
  };

  const makeAmbient = (type, freq, q, gainMult = 1) => {
    const src = x.createBufferSource();
    src.buffer = brownNoiseBuffer(3);
    src.loop = true;
    const filter = x.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = x.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { src, filter, gain: gain.gain, gainMult };
  };

  const chirp = () => {
    if (!x) return;
    const o = x.createOscillator(), v = x.createGain(), t = x.currentTime;
    const f = 2300 + Math.random() * 1700, n = 2 + Math.random() * 4 | 0;
    v.gain.value = 0;
    for (let i = 0; i < n; i++) {
      const a = t + i * 0.13;
      o.frequency.setValueAtTime(f * (1 + Math.random() * 0.2), a);
      o.frequency.exponentialRampToValueAtTime(f * (0.75 + Math.random() * 0.6), a + 0.09);
      v.gain.setValueAtTime(0, a);
      v.gain.linearRampToValueAtTime(0.022, a + 0.02);
      v.gain.linearRampToValueAtTime(0, a + 0.1);
    }
    o.connect(v).connect(master);
    o.start(t); o.stop(t + n * 0.13 + 0.1);
  };

  const step = (vol) => {
    if (!x) return;
    const o = x.createBufferSource(), n = 1800, b = x.createBuffer(1, n, x.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    o.buffer = b;
    const f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500 + Math.random() * 300;
    const q = x.createGain(); q.gain.value = vol;
    o.connect(f).connect(q).connect(master);
    o.start();
  };

  const pluck = (f, a, v, d = 0.9) => {
    const o = x.createOscillator(), q = x.createGain(), l = x.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = f;
    l.type = 'lowpass'; l.frequency.setValueAtTime(f * 7, a); l.frequency.exponentialRampToValueAtTime(f * 1.6, a + 0.25);
    q.gain.setValueAtTime(0, a); q.gain.linearRampToValueAtTime(v, a + 0.006); q.gain.exponentialRampToValueAtTime(0.0004, a + d);
    o.connect(l).connect(q).connect(master);
    o.start(a); o.stop(a + d + 0.05);
  };

  const thud = (a, v, f0 = 120) => {
    const o = x.createOscillator(), q = x.createGain();
    o.frequency.setValueAtTime(f0, a); o.frequency.exponentialRampToValueAtTime(38, a + 0.16);
    q.gain.setValueAtTime(v, a); q.gain.exponentialRampToValueAtTime(0.0005, a + 0.3);
    o.connect(q).connect(master);
    o.start(a); o.stop(a + 0.35);
  };

  const CH = [[196, 247, 294, 392], [147, 220, 294, 370], [165, 247, 330, 392], [131, 196, 262, 330]];
  const PAT = [0, 2, 3, 1, 2, 3, 1, 2];
  let beat = 0, bt = 0, boomed = 0, stepT = 0, nextBird = 2;

  // Handle visibility changes
  const handleVisibilityChange = () => {
    if (!x) return;
    if (document.hidden) {
      if (x.state === 'running') {
        suspendedByHidden = true;
        x.suspend();
      }
    } else if (suspendedByHidden) {
      suspendedByHidden = false;
      x.resume();
    }
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pagehide', () => { if (x && x.state === 'running') { suspendedByHidden = true; x.suspend(); } });
  window.addEventListener('pageshow', () => { if (suspendedByHidden && x) { suspendedByHidden = false; x.resume(); } });

  return {
    click() { if (!x) return; step(0.5); setTimeout(() => x && step(0.35), 70); },

    start() {
      if (x) return;
      try {
        x = new (window.AudioContext || window.webkitAudioContext)();
        master = x.createGain();
        master.gain.value = on ? 0.8 : 0;
        const compressor = x.createDynamicsCompressor();
        compressor.threshold.value = -10;
        compressor.knee.value = 30;
        compressor.ratio.value = 12;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.15;
        analyser = x.createAnalyser();
        analyser.fftSize = 256;
        master.connect(compressor).connect(analyser).connect(x.destination);

        nodes.engine = null;
        nodes.drift = makeDrift();
        nodes.sandHiss = makeSandHiss();
        nodes.sandRoll = makeSandRoll();
        nodes.splash = makeSplash();
        nodes.wind = makeWind();
        nodes.sea = makeAmbient('lowpass', 620, 0.3, 1.0);
        nodes.water = makeAmbient('highpass', 900, 0.3, 1.0);
      } catch { x = null; }
    },

    toggle() {
      on = !on;
      if (x) master.gain.setTargetAtTime(on ? 0.8 : 0, x.currentTime, 0.05);
      try { localStorage.setItem('dranlandia:mute', on ? '0' : '1'); } catch {}
      return on;
    },

    isMuted() { return !on; },

    getAnalyser() { return analyser; },

    // Debug getters for verification
    getEngineGain() { return nodes.engine ? nodes.engine.gain.gain.value : 0; },
    getEngineFreq() { return nodes.engine ? nodes.engine.filter.frequency.value : 0; },
    getDriftGain() { return nodes.drift ? nodes.drift.gain.gain.value : 0; },
    getSandHissGain() { return nodes.sandHiss ? nodes.sandHiss.gain.gain.value : 0; },
    getSandRollGain() { return nodes.sandRoll ? nodes.sandRoll.gain.gain.value : 0; },
    getSplashGain() { return nodes.splash ? nodes.splash.gain.gain.value : 0; },
    getWindGain() { return nodes.wind ? nodes.wind.gain.gain.value : 0; },
    getWindFreq() { return nodes.wind ? nodes.wind.filter.frequency.value : 0; },
    getSeaGain() { return nodes.sea ? nodes.sea.gain.value : 0; },
    getWaterGain() { return nodes.water ? nodes.water.gain.value : 0; },
    getMasterGain() { return master ? master.gain.value : 0; },

    update(dt, t, s) {
      if (!x) return;
      const ct = x.currentTime;
      const setGain = (param, val, time = 0.15) => param.setTargetAtTime(clamp(val), ct, time);
      const setFreq = (param, val, time = 0.15) => param.setTargetAtTime(Math.max(20, Math.min(20000, val)), ct, time);

      // Paused: silence engine, drift, hiss completely
      const paused = s.paused === true;

      // Engine: follows throttle and speed with gear steps for cars, steady for boats
      // s.motor is true when riding a car or boat (set in main.js)
      const wantEngine = s.motor && !paused;
      const isFast = s.ride && s.rideFast === true;
      const isBoat = s.ride && s.rideType === 'boat';
      const engineType = isFast ? 'fast' : isBoat ? 'boat' : 'normal';
      if (wantEngine && (!nodes.engine || nodes.engine.type !== engineType)) {
        if (nodes.engine) nodes.engine.stop();
        nodes.engine = makeEngine(engineType);
      } else if (!wantEngine && nodes.engine) {
        nodes.engine.stop();
        nodes.engine = null;
      }

      if (nodes.engine) {
        const e = nodes.engine;
        const speedMs = Math.abs(s.rideV || 0);
        const speedKmh = speedMs * 3.6;
        const throttle = Math.abs(s.rideThrottle || 0);
        if (e.type === 'boat') {
          // Boat: steady motor sound based on speed
          const targetGain = 0.07 + speedKmh * 0.0025;
          setGain(e.gain.gain, targetGain);
          setGain(e.oscGain.gain, 1);
          setGain(e.noiseGain.gain, targetGain * 0.3);
          e.setFreq(60 + speedKmh * 0.4);
        } else {
          // Car: targetGain = k * (0.075 + 0.065 * throttle + 0.015 * gear)
          const gearSteps = [0, 25, 45, 65, 85];
          let gear = 0;
          for (let i = gearSteps.length - 1; i >= 0; i--) if (speedKmh >= gearSteps[i]) { gear = i; break; }
          const k = e.type === 'fast' ? 1.3 : 1.0;
          const targetGain = k * (0.075 + 0.065 * throttle + 0.015 * gear);
          setGain(e.gain.gain, targetGain);
          setGain(e.oscGain.gain, 1); // constant unity gain for oscillators
          setGain(e.noiseGain.gain, targetGain * 0.5);
          const baseFreq = e.type === 'fast' ? 90 : 80;
          const freq = baseFreq + speedKmh * (e.type === 'fast' ? 1.8 : 1.2) + gear * 25;
          e.setFreq(freq);
        }
      } else if (paused && !wantEngine) {
        // Engine already stopped above
      }

      // Drift screech or sand hiss/roll (silent when paused)
      const onSand = s.rideOnSand || false;
      const sliding = Math.abs(s.rideSlide || 0) > 1.0 && s.rideOnGround && !paused;
      const drifting = s.rideDrift > 0.3 && sliding && !onSand;
      
      if (drifting) {
        // Road drift screech
        setGain(nodes.drift.gain.gain, clamp((s.rideDrift || 0) * Math.abs(s.rideSlide || 0) * 0.08, 0, 0.25));
        setFreq(nodes.drift.filter.frequency, 2800 + Math.abs(s.rideSlide || 0) * 200, 0.1);
        setGain(nodes.sandHiss.gain.gain, 0);
        setGain(nodes.sandRoll.gain.gain, 0);
      } else if (onSand && s.rideOnGround && !paused) {
        // Sand: rolling sound always from ~5 m/s, hiss only when sliding
        const speedMs = Math.abs(s.rideV || 0);
        // Rolling sand sound from ~5 m/s (18 km/h)
        const rollGain = speedMs > 5 ? clamp((speedMs - 5) * 0.01, 0, 0.25) : 0;
        setGain(nodes.sandRoll.gain.gain, rollGain);
        setFreq(nodes.sandRoll.filter.frequency, 400 + speedMs * 30, 0.2);
        if (sliding) {
          // Hiss from sliding (lower drift threshold on sand)
          const slideAmount = Math.abs(s.rideSlide || 0);
          const hissGain = clamp((Math.max(s.rideDrift || 0, 0.15)) * slideAmount * 0.06, 0, 0.3);
          setGain(nodes.sandHiss.gain.gain, hissGain);
        } else {
          setGain(nodes.sandHiss.gain.gain, 0);
        }
        setGain(nodes.drift.gain.gain, 0);
      } else {
        setGain(nodes.drift.gain.gain, 0);
        setGain(nodes.sandHiss.gain.gain, 0);
        setGain(nodes.sandRoll.gain.gain, 0);
      }

      // Splash: one-shot on water entry with cooldown
      const sp = nodes.splash;
      if (s.splashTrigger && sp.cooldown <= 0) {
        const src = x.createBufferSource();
        src.buffer = sp.buffer;
        const v = x.createGain();
        // Proper clamp between 0.3 and 1.5
        const speedFactor = Math.max(0.3, Math.min(1.5, (s.splashSpeed || 0) / 30));
        v.gain.setValueAtTime(0, ct);
        v.gain.linearRampToValueAtTime(0.4 * speedFactor, ct + 0.01);
        v.gain.exponentialRampToValueAtTime(0.001, ct + 0.5);
        v.connect(sp.filter);
        src.connect(v);
        src.start(ct);
        sp.cooldown = 1.5;
      }
      if (sp.cooldown > 0) sp.cooldown -= dt;

      // Wind: rises with height, flying speed, AND driving speed (like old wind)
      // Cap total wind gain at ~0.5
      const heightFactor = s.high || 0;
      const flySpeed = s.flySpeed || 0;
      const driveSpeed = s.speed || 0;
      const windGain = Math.min(0.5, 0.05 + heightFactor * 0.18 + flySpeed * 0.008 + driveSpeed * 0.001);
      setGain(nodes.wind.gain.gain, windGain);
      setFreq(nodes.wind.filter.frequency, 360 + flySpeed * 2 + driveSpeed * 1.5 + Math.sin(t * 0.4) * 90, 0.3);

      // Sea and water ambience (brown noise, original gains)
      setGain(nodes.sea.gain, (s.sea || 0) * (0.34 + 0.22 * Math.sin(t * 0.75)));
      setGain(nodes.water.gain, (s.water || 0) * 0.3);

      // Party music
      if (s.party > 0.02) {
        if (bt < ct) bt = ct + 0.05;
        while (bt < ct + 0.25) {
          const c = CH[(beat >> 4) % 4], i = beat % 8, v = Math.pow(s.party, 1.6);
          pluck(c[PAT[i]], bt, 0.05 * v);
          if (i % 4 === 0) { pluck(c[0] / 2, bt, 0.06 * v, 1.2); thud(bt, 0.22 * v); }
          if (i % 4 === 2) for (const f of c) pluck(f, bt, 0.016 * v, 0.3);
          beat++; bt += 0.21;
        }
      }
      if (s.boom && s.boom[0] !== boomed && t > s.boom[0] + 0.35) {
        boomed = s.boom[0];
        thud(ct, 0.5 * Math.max(0.15, s.party), 90);
      }

      // Birds
      if (s.birds && (nextBird -= dt) < 0) { chirp(); nextBird = 0.8 + Math.random() * 5; }

      // Footsteps
      if (s.step > 0 && (stepT -= dt) < 0) { step(s.step > 6 ? 0.22 : 0.12); stepT = s.step > 6 ? 0.29 : 0.43; }
    }
  };
}