// Procedural soundscape with WebAudio. No audio files: city hum, rain, birds by
// day, crickets at night, a slow music-box melody, and a chime for moments.
export function createAudio() {
  let ac = null, master, amb, rainG, musicG, sfxG, cityF, started = false;
  const A = { sound: true, music: true };
  let nextBird = 0, nextCricket = 0, nextNote = 0, step = 0;

  function noise(type) {
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.start();
    return src;
  }

  A.start = () => {
    if (started) return; started = true;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ac.createGain(); master.gain.value = A.sound ? 0.9 : 0; master.connect(ac.destination);
    amb = ac.createGain(); amb.gain.value = 0.18; amb.connect(master);
    cityF = ac.createBiquadFilter(); cityF.type = 'lowpass'; cityF.frequency.value = 380;
    noise('brown').connect(cityF); cityF.connect(amb);
    rainG = ac.createGain(); rainG.gain.value = 0; rainG.connect(master);
    const rf = ac.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 2400; rf.Q.value = 0.5;
    noise('white').connect(rf); rf.connect(rainG);
    // music bus with a soft echo
    musicG = ac.createGain(); musicG.gain.value = A.music ? 0.22 : 0;
    const dl = ac.createDelay(); dl.delayTime.value = 0.42; const fb = ac.createGain(); fb.gain.value = 0.35;
    musicG.connect(master); musicG.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(master);
    sfxG = ac.createGain(); sfxG.gain.value = 0.35; sfxG.connect(master);
  };
  A.resume = () => ac?.state === 'suspended' && ac.resume();

  function tone(freq, t0, dur, gain, type = 'sine', dest = sfxG, glide = 0) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
  }

  // Gentle pentatonic progression, one note every beat, chord changes every 8.
  const CHORDS = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /** Called every frame with the world state. */
  A.update = ({ hour, weather, traffic, dark, speed }) => {
    if (!ac) return;
    const now = ac.currentTime;
    master.gain.setTargetAtTime(A.sound ? 0.9 : 0, now, 0.2);
    musicG.gain.setTargetAtTime(A.music && A.sound ? 0.2 : 0, now, 0.3);
    amb.gain.setTargetAtTime(0.06 + traffic * 0.05, now, 1);
    cityF.frequency.setTargetAtTime(260 + traffic * 160, now, 1);
    rainG.gain.setTargetAtTime(weather === 'rain' ? 0.09 : 0, now, 1.5);
    if (!A.sound) return;
    // birds by day (not in rain), crickets on warm nights
    if (now > nextBird && dark < 0.3 && weather !== 'rain') {
      nextBird = now + 1.5 + Math.random() * 5;
      const f = 2400 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) tone(f * (1 + Math.random() * 0.1), now + i * 0.11, 0.09, 0.05, 'sine', sfxG, 1.3 + Math.random() * 0.3);
    }
    if (now > nextCricket && dark > 0.6 && weather === 'clear') {
      nextCricket = now + 0.9 + Math.random() * 1.6;
      for (let i = 0; i < 3; i++) tone(4600, now + i * 0.06, 0.04, 0.025, 'triangle');
    }
    if (now > nextNote && A.music) {
      const beat = 0.62 + dark * 0.25; // slower at night
      nextNote = now + beat;
      const ch = CHORDS[Math.floor(step / 8) % CHORDS.length], pat = [0, 2, 1, 3, 2, 1, 3, 0];
      const m = ch[pat[step % 8]] + (step % 16 < 8 ? 12 : 0);
      if (Math.random() > 0.18) tone(hz(m), now, 1.6, 0.18, 'triangle', musicG);
      if (step % 8 === 0) tone(hz(ch[0] - 12), now, 3, 0.12, 'sine', musicG);
      step++;
    }
  };
  A.chime = (big = false) => {
    if (!ac || !A.sound) return;
    const n = ac.currentTime;
    tone(hz(84), n, 0.8, 0.22, 'sine'); tone(hz(88), n + 0.09, 0.9, 0.18, 'sine');
    if (big) tone(hz(91), n + 0.18, 1.2, 0.16, 'sine');
  };
  A.tap = () => { if (ac && A.sound) tone(hz(76), ac.currentTime, 0.12, 0.08, 'triangle'); };
  return A;
}
