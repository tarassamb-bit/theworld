// Wind, waves, birds, water, footsteps, engine, drift, splash — all Web Audio, no downloads
export function makeSound() {
  let x, master, on = true, analyser;
  const nodes = {};

  function clampGain(v) { return Math.max(0, Math.min(1, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // Persisted mute state
  try { on = localStorage.getItem('dranlandia:mute') !== '1'; } catch { on = true; }

  const noiseBuffer = (seconds, fn) => {
    const n = x.sampleRate * seconds, b = x.createBuffer(1, n, x.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = fn(i, n);
    return b;
  };

  // One-time splash buffer
  const splashBuffer = () => noiseBuffer(0.6, (i, n) => {
    const t = i / n;
    return (Math.random() * 2 - 1) * Math.pow(1 - t, 2) * (1 + t * 3);
  });

  const makeEngine = (type) => {
    const src = x.createBufferSource();
    const buf = noiseBuffer(2, (i, n) => {
      const t = i / n;
      return (Math.random() * 2 - 1) * (0.3 + 0.7 * Math.sin(t * Math.PI * 40));
    });
    src.buffer = buf; src.loop = true;
    const filter = x.createBiquadFilter();
    if (type === 'boat') {
      filter.type = 'lowpass'; filter.frequency.value = 180; filter.Q.value = 2;
    } else if (type === 'fast') {
      filter.type = 'bandpass'; filter.frequency.value = 100; filter.Q.value = 4;
    } else {
      filter.type = 'bandpass'; filter.frequency.value = 110; filter.Q.value = 3;
    }
    const gain = x.createGain(); gain.gain.value = 0;
    const distort = type === 'fast' ? x.createWaveShaper() : null;
    if (distort) {
      const curve = new Float32Array(4096);
      for (let i = 0; i < 4096; i++) {
        const v = (i - 2048) / 2048;
        curve[i] = Math.tanh(v * 3) * 0.6;
      }
      distort.curve = curve; distort.oversample = '2x';
    }
    const chain = distort ? [src, filter, distort, gain] : [src, filter, gain];
    chain.reduce((a, b) => a.connect(b)).connect(master);
    src.start();
    return { src, filter, gain, distort, type };
  };

  const makeDrift = () => {
    const src = x.createBufferSource();
    const buf = noiseBuffer(1, (i, n) => (Math.random() * 2 - 1) * Math.pow(1 - i / n, 0.5));
    src.buffer = buf; src.loop = true;
    const filter = x.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 3200; filter.Q.value = 4;
    const gain = x.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { src, filter, gain };
  };

  const makeSandHiss = () => {
    const src = x.createBufferSource();
    const buf = noiseBuffer(2, (i, n) => (Math.random() * 2 - 1) * 0.3);
    src.buffer = buf; src.loop = true;
    const filter = x.createBiquadFilter();
    filter.type = 'highpass'; filter.frequency.value = 800; filter.Q.value = 0.3;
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
    const buf = noiseBuffer(4, (i, n) => {
      const t = i / n;
      return (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(t * Math.PI * 20));
    });
    src.buffer = buf; src.loop = true;
    const filter = x.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 420; filter.Q.value = 0.5;
    const gain = x.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { src, filter, gain };
  };

  const makeAmbient = (type, freq, q) => {
    const src = x.createBufferSource();
    const buf = noiseBuffer(3, (i, n) => (Math.random() * 2 - 1) * 0.5);
    src.buffer = buf; src.loop = true;
    const filter = x.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = x.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { src, filter, gain: gain.gain };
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

  return {
    click() { if (!x) return; step(0.5); setTimeout(() => x && step(0.35), 70); },

    start() {
      if (x) return;
      try {
        x = new (window.AudioContext || window.webkitAudioContext)();
        master = x.createGain();
        master.gain.value = on ? 0.7 : 0;
        analyser = x.createAnalyser();
        analyser.fftSize = 256;
        master.connect(analyser).connect(x.destination);

        nodes.engine = null;
        nodes.drift = makeDrift();
        nodes.sandHiss = makeSandHiss();
        nodes.splash = makeSplash();
        nodes.wind = makeWind();
        nodes.sea = makeAmbient('lowpass', 620, 0.3);
        nodes.water = makeAmbient('highpass', 900, 0.3);
      } catch { x = null; }
    },

    toggle() {
      on = !on;
      if (x) master.gain.setTargetAtTime(on ? 0.7 : 0, x.currentTime, 0.05);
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
    getSplashGain() { return nodes.splash ? nodes.splash.gain.gain.value : 0; },
    getWindGain() { return nodes.wind ? nodes.wind.gain.gain.value : 0; },
    getWindFreq() { return nodes.wind ? nodes.wind.filter.frequency.value : 0; },
    getSeaGain() { return nodes.sea ? nodes.sea.gain.value : 0; },
    getWaterGain() { return nodes.water ? nodes.water.gain.value : 0; },
    getMasterGain() { return master ? master.gain.value : 0; },

    update(dt, t, s) {
      if (!x) return;
      const ct = x.currentTime;
      const setGain = (param, val, time = 0.15) => param.setTargetAtTime(clampGain(val), ct, time);
      const setFreq = (param, val, time = 0.15) => param.setTargetAtTime(Math.max(20, Math.min(20000, val)), ct, time);

      // Engine: follows throttle and speed with gear steps for cars, steady for boats
      // rideType 'car' or 'boat', rideFast for pink car
      const wantEngine = s.ride && (s.rideType === 'car' || s.rideType === 'boat');
      const isFast = s.ride && s.rideFast === true;
      const isBoat = s.ride && s.rideType === 'boat';
      const engineType = isFast ? 'fast' : isBoat ? 'boat' : 'normal';
      if (wantEngine && (!nodes.engine || nodes.engine.type !== engineType)) {
        if (nodes.engine) { nodes.engine.gain.gain.cancelScheduledValues(ct); nodes.engine.gain.gain.setTargetAtTime(0, ct, 0.1); nodes.engine.src.stop(ct + 0.2); }
        nodes.engine = makeEngine(engineType);
      } else if (!wantEngine && nodes.engine) {
        nodes.engine.gain.gain.cancelScheduledValues(ct);
        nodes.engine.gain.gain.setTargetAtTime(0, ct, 0.2);
        nodes.engine.src.stop(ct + 0.3);
        nodes.engine = null;
      }

      if (nodes.engine) {
        const e = nodes.engine;
        const speedMs = Math.abs(s.rideV || 0);
        const speedKmh = speedMs * 3.6;
        const throttle = Math.abs(s.rideThrottle || 0);
        if (e.type === 'boat') {
          // Boat: steady motor sound based on speed
          setGain(e.gain.gain, 0.2 + speedKmh * 0.008);
          setFreq(e.filter.frequency, 100 + speedKmh * 0.5, 0.2);
        } else {
          // Car: gear steps
          const idle = throttle === 0 ? 0.15 : 0;
          const gearSteps = [0, 25, 45, 65, 85];
          let gear = 0;
          for (let i = gearSteps.length - 1; i >= 0; i--) if (speedKmh >= gearSteps[i]) { gear = i; break; }
          const targetRPM = idle + throttle * 0.85 + gear * 0.15;
          const gainMult = e.type === 'fast' ? 0.4 : 0.35;
          setGain(e.gain.gain, targetRPM * gainMult);
          const baseFreq = e.type === 'fast' ? 100 : 110;
          const freq = baseFreq + speedKmh * (e.type === 'fast' ? 1.8 : 1.2) + gear * 25;
          setFreq(e.filter.frequency, freq, 0.1);
        }
      }

      // Drift screech or sand hiss
      const onSand = s.rideOnSand || false;
      const drifting = s.rideDrift > 0.3 && Math.abs(s.rideSlide || 0) > 1.5 && s.rideOnGround;
      if (drifting && !onSand) {
        setGain(nodes.drift.gain.gain, clampGain((s.rideDrift || 0) * Math.abs(s.rideSlide || 0) * 0.02));
        setFreq(nodes.drift.filter.frequency, 2800 + Math.abs(s.rideSlide || 0) * 200, 0.1);
        setGain(nodes.sandHiss.gain.gain, 0);
      } else if (drifting && onSand) {
        setGain(nodes.sandHiss.gain.gain, clampGain((s.rideDrift || 0) * Math.abs(s.rideSlide || 0) * 0.015));
        setGain(nodes.drift.gain.gain, 0);
      } else {
        setGain(nodes.drift.gain.gain, 0);
        setGain(nodes.sandHiss.gain.gain, 0);
      }

      // Splash: one-shot on water entry with cooldown
      const sp = nodes.splash;
      if (s.splashTrigger && sp.cooldown <= 0) {
        const src = x.createBufferSource();
        src.buffer = sp.buffer;
        const v = x.createGain();
        const speedFactor = clampGain((s.splashSpeed || 0) / 30, 0.3, 1.5);
        v.gain.setValueAtTime(0, ct);
        v.gain.linearRampToValueAtTime(0.4 * speedFactor, ct + 0.01);
        v.gain.exponentialRampToValueAtTime(0.001, ct + 0.5);
        v.connect(sp.filter); // filter already connected to master
        src.connect(v);
        src.start(ct);
        sp.cooldown = 1.5;
      }
      if (sp.cooldown > 0) sp.cooldown -= dt;

      // Wind: rises with height, flying speed, AND driving speed (like old wind)
      const heightFactor = s.high || 0;
      const flySpeed = s.flySpeed || 0;
      const driveSpeed = s.speed || 0; // walking/driving speed for wind
      setGain(nodes.wind.gain.gain, 0.05 + heightFactor * 0.18 + flySpeed * 0.008 + driveSpeed * 0.001);
      setFreq(nodes.wind.filter.frequency, 360 + flySpeed * 2 + driveSpeed * 1.5 + Math.sin(t * 0.4) * 90, 0.3);

      // Sea and water ambience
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