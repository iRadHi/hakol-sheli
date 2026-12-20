/* =========================================================
   Voice analysis: loudness (dBFS) + pitch (YIN) + clarity (CPP)
   Loudness is RELATIVE: phone mics are not calibrated, so every
   level is shown against the child's own comfortable baseline.
   Background noise is tracked (nf) and subtracted from the voice.
   ========================================================= */
var Mic = {
  stream: null, src: null, an: null, buf: null, d: null, on: false, sr: 48000, t0: 0, nf: -60, freeze: false, lastP: 0, echoT: 0, mon: null, mbuf: null,
  start: function () {
    Snd.init(); Music.stop();
    if (this.on) return Promise.resolve();
    var self = this;
    if (!Snd.ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('nomic'));
    // turn OFF browser voice processing – auto gain / noise suppression would hide what we measure
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (st) {
      var c = Snd.ctx; if (c.state === 'suspended') c.resume();
      self.stream = st; self.src = c.createMediaStreamSource(st);
      self.an = c.createAnalyser(); self.an.fftSize = 2048; self.an.smoothingTimeConstant = 0;
      self.src.connect(self.an);
      self.buf = new Float32Array(2048); self.d = new Float32Array(1024); self.sr = c.sampleRate;
      self.on = true; self.t0 = Date.now(); self.nf = S.noise; self.freeze = false; self.lastP = 0; self.echoT = 0;
      // listen to our own game sounds, so the mic can ignore them (echo cancellation is off on purpose)
      if (!self.mon) { self.mon = c.createAnalyser(); self.mon.fftSize = 512; self.mbuf = new Float32Array(512); Snd.sfx.connect(self.mon); }
    });
  },
  stop: function () {
    if (!this.on) return;
    try { this.stream.getTracks().forEach(function (t) { t.stop(); }); this.src.disconnect(); } catch (e) { }
    this.on = false; addMicTime((Date.now() - this.t0) / 1000);
  },
  /* one analysis frame -> {db, nf, v (voice-only dB), f (Hz), voiced} */
  read: function () {
    var b = this.buf; this.an.getFloatTimeDomainData(b);
    var s = 0; for (var i = 0; i < b.length; i++) s += b[i] * b[i];
    var db = 20 * Math.log10(Math.sqrt(s / b.length) + 1e-9);
    var p = yin(b, this.sr, this.d), nf = this.nf, now = performance.now();
    // our own sound effects are playing (+ short room echo) -> this frame can't be trusted
    this.mon.getFloatTimeDomainData(this.mbuf);
    var e = 0; for (i = 0; i < this.mbuf.length; i++) e += this.mbuf[i] * this.mbuf[i];
    if (e / this.mbuf.length > 1e-6) this.echoT = now + 150;
    var echo = now < this.echoT;
    var hasP = !echo && p.f > 0 && db > nf + 6;
    if (hasP) this.lastP = now;
    // a hoarse voice may lose its pitch for a moment, so loud unpitched sound counts as voice –
    // but only as a continuation of real (pitched) voice. Otherwise rising background noise,
    // or the phone's auto-gain after she stops, would look like "still talking".
    var voiced = !echo && (hasP || (db > nf + 14 && now - this.lastP < 600));
    // slow noise-floor tracker: follows steady background, ignores voice
    if (this.freeze || echo) { } else if (db < nf) nf += (db - nf) * 0.005; else if (db - nf < 6) nf += (db - nf) * 0.01; else if (!voiced) nf += (db - nf) * 0.004;
    this.nf = Math.max(-90, nf);
    // h = harmonics-to-noise ratio (dB): how much of the sound is clean tone vs. breathy air noise.
    // voiced but no detectable period = very irregular/breathy sound -> 0
    var h = hasP ? hnr(b, this.sr / p.f) : voiced ? 0 : null;
    return { echo: echo, db: db, nf: this.nf, v: voiced ? minusNoise(db, this.nf) : -100, f: hasP ? p.f : 0, voiced: voiced, h: h };
  },
  cpp: function () { return cpp(this.buf, this.sr); }
};
/* power subtraction: voice level with the background noise removed */
function minusNoise(db, nf) { var x = Math.pow(10, db / 10) - Math.pow(10, nf / 10); return x > 0 ? 10 * Math.log10(x) : -100; }

/* YIN pitch detector (de Cheveigné & Kawahara 2002), range ~70–700 Hz */
function yin(b, sr, d) {
  var W = 1024, minT = Math.floor(sr / 700), maxT = Math.min(W - 2, Math.floor(sr / 70)), t, i;
  for (t = 1; t <= maxT; t++) { var s = 0; for (i = 0; i < W; i++) { var x = b[i] - b[i + t]; s += x * x; } d[t] = s; }
  var run = 0; d[0] = 1;
  for (t = 1; t <= maxT; t++) { run += d[t]; d[t] = run ? d[t] * t / run : 1; }
  var tau = -1;
  for (t = minT; t <= maxT; t++) { if (d[t] < 0.25) { while (t + 1 <= maxT && d[t + 1] < d[t]) t++; tau = t; break; } }
  if (tau < 1) return { f: 0 };
  var a = d[tau - 1], m = d[tau], c = d[tau + 1], den = a - 2 * m + c, sh = den ? (a - c) / (2 * den) : 0;
  if (!isFinite(sh) || Math.abs(sh) > 1) sh = 0;
  return { f: sr / (tau + sh) };
}

/* Harmonics-to-noise ratio from the normalized autocorrelation at the pitch period
   (Boersma 1993 idea, simplified). Breathy voice = air leaking through the folds = more noise = lower HNR.
   Like CPP, absolute numbers depend on mic and room – compare her to herself. */
function hnr(b, T) {
  var W = 1024, best = 0, t0 = Math.round(T);
  for (var t = t0 - 1; t <= t0 + 1; t++) {
    if (t < 1 || t + W > b.length) continue;
    var xy = 0, xx = 0, yy = 0;
    for (var i = 0; i < W; i++) { xy += b[i] * b[i + t]; xx += b[i] * b[i]; yy += b[i + t] * b[i + t]; }
    var r = xy / Math.sqrt(xx * yy + 1e-20); if (r > best) best = r;
  }
  best = Math.min(best, 0.999);
  return best <= 0 ? 0 : Math.max(0, 10 * Math.log10(best / (1 - best)));
}

/* Cepstral Peak Prominence – the standard acoustic measure of hoarseness.
   Our absolute numbers differ from clinical software (Praat/ADSV); use it as a personal TREND. */
var _fre = new Float64Array(2048), _fim = new Float64Array(2048);
function cpp(b, sr) {
  var N = 2048, re = _fre, im = _fim, i;
  for (i = 0; i < N; i++) { re[i] = b[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))); im[i] = 0; }
  fft(re, im);
  for (i = 0; i < N; i++) { re[i] = 10 * Math.log10(re[i] * re[i] + im[i] * im[i] + 1e-20); im[i] = 0; }
  fft(re, im);
  var H = N / 2, c = new Float64Array(H);
  for (i = 0; i < H; i++) c[i] = 10 * Math.log10(re[i] * re[i] + im[i] * im[i] + 1e-20);
  var q0 = Math.floor(sr / 400), q1 = Math.min(H - 1, Math.ceil(sr / 70)), qa = Math.round(sr * 0.001);
  var n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (i = qa; i < H; i++) { n++; sx += i; sy += c[i]; sxx += i * i; sxy += i * c[i]; }
  var m = (n * sxy - sx * sy) / (n * sxx - sx * sx), k = (sy - m * sx) / n, pk = q0;
  for (i = q0; i <= q1; i++) if (c[i] > c[pk]) pk = i;
  return c[pk] - (m * pk + k);
}
function fft(re, im) {
  var n = re.length, i, j, t, len, k;
  for (i = 1, j = 0; i < n; i++) { var bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (len = 2; len <= n; len <<= 1) {
    var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), h = len >> 1;
    for (i = 0; i < n; i += len) {
      var cr = 1, ci = 0;
      for (k = 0; k < h; k++) {
        var a = i + k, b2 = a + h, vr = re[b2] * cr - im[b2] * ci, vi = re[b2] * ci + im[b2] * cr;
        re[b2] = re[a] - vr; im[b2] = im[a] - vi; re[a] += vr; im[a] += vi;
        t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

/* Segments the frame stream into utterances (voice on -> voice off after a short gap) */
function Voice(gapMs) { this.gap = gapMs || 400; this.active = false; this.frames = []; this.t0 = 0; this.lastV = 0; this.dur = 0; }
Voice.prototype.update = function (r, now, on) {
  if (r.echo) return null;   // during our own sounds: keep the current state, decide on the next clean frame
  if (on === undefined) on = r.voiced;
  if (on) {
    if (!this.active) { this.active = true; this.t0 = now; this.frames = []; this.lastV = now; this.frames.push(r); return 'start'; }
    this.lastV = now; this.frames.push(r);
  } else if (this.active && now - this.lastV > this.gap) {
    this.active = false; this.dur = (this.lastV - this.t0) / 1000; return 'end';
  }
  return null;
};
Voice.prototype.held = function (now) { return this.active ? (now - this.t0) / 1000 : 0; };
/* robust loudness of an utterance (noise removed): median of the louder half of frames */
Voice.prototype.level = function () {
  var a = this.frames.map(function (r) { return r.v; }).sort(function (x, y) { return x - y; });
  return a.length ? median(a.slice(Math.floor(a.length / 2))) : -100;
};
Voice.prototype.pitch = function () {
  var a = this.frames.filter(function (r) { return r.f > 0; }).map(function (r) { return r.f; });
  return a.length >= 3 ? median(a) : 0;
};

function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function pctl(a, p) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
function semis(f, ref) { return 12 * Math.log(f / ref) / Math.LN2; }
function sd(a) { if (a.length < 2) return 0; var m = 0, i; for (i = 0; i < a.length; i++) m += a[i]; m /= a.length; var v = 0; for (i = 0; i < a.length; i++) v += (a[i] - m) * (a[i] - m); return Math.sqrt(v / (a.length - 1)); }

/* =========================================================
   Synthetic background noise for practising "talking over noise".
   Unpitched crowd murmur (so it can't be mistaken for her voice)
   + scene sounds. Real recordings could replace this later.
   ========================================================= */
var SCENES = {
  none: { n: 'בלי רעש', icon: '🔇' },
  cls: { n: 'כיתה', icon: '🏫', voices: 7, scrape: true },
  chug: { n: 'חוג', icon: '🎨', voices: 5, beat: true },
  scouts: { n: 'צופים בחוץ', icon: '🏕️', voices: 6, wind: true, fire: true, far: true }
};
var Amb = {
  nodes: [], timer: null, out: null, buf: null, tick: 0,
  noiseBuf: function () {
    var c = Snd.ctx; if (this.buf) return this.buf;
    var n = c.sampleRate * 3, b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
    for (var i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    return (this.buf = b);
  },
  src: function (type, f, q, dest) {
    var c = Snd.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf(); s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
    s.connect(fl); fl.connect(g); g.connect(dest || this.out); s.start(0, Math.random() * 2.5); this.nodes.push(s);
    return { g: g, fl: fl };
  },
  play: function (key, level) {
    this.stop(); var cfg = SCENES[key]; if (!cfg || !cfg.voices || !Snd.ctx) return;
    var c = Snd.ctx, self = this;
    this.out = c.createGain(); this.out.gain.value = [0.06, 0.12, 0.22][(level || 1) - 1];
    var dest = this.out;
    if (cfg.far) { var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; this.out.connect(lp); lp.connect(c.destination); this.lp = lp; }
    else this.out.connect(c.destination);
    var voices = [];
    for (var i = 0; i < cfg.voices; i++) { var v = this.src('bandpass', 350 + Math.random() * 1600, 1.4); v.on = Math.random() < .5; v.amp = 0.5 + Math.random() * 0.7; voices.push(v); }
    var wind = cfg.wind ? this.src('lowpass', 380, 0.7) : null;
    this.tick = 0;
    this.timer = setInterval(function () {
      var t = c.currentTime; self.tick++;
      voices.forEach(function (v) {   // speech-like on/off phrases with syllable flicker
        if (Math.random() < (v.on ? 0.06 : 0.09)) v.on = !v.on;
        v.g.gain.setTargetAtTime(v.on ? v.amp * (0.25 + Math.random() * 0.75) : 0.01, t, 0.03);
        if (Math.random() < .15) v.fl.frequency.setTargetAtTime(350 + Math.random() * 1600, t, 0.05);
      });
      if (wind && self.tick % 6 === 0) wind.g.gain.setTargetAtTime(0.6 + Math.random() * 1.2, t, 0.9);
      if (cfg.beat) { if (self.tick % 4 === 0) Snd.tone(110, 0, .18, 'sine', .9, 45, dest); if (self.tick % 2 === 1) Snd.noise(0, .04, .25, 7000, null, 'highpass', dest); }
      if (cfg.scrape && Math.random() < .012) Snd.noise(0, .45, .5, 300, 1200, 'bandpass', dest);
      if (cfg.scrape && Math.random() < .01) Snd.tone(180, 0, .08, 'triangle', .6, 90, dest);
      if (cfg.fire && Math.random() < .35) Snd.noise(Math.random() * .1, .015, .35 + Math.random() * .4, 2500, null, 'highpass', dest);
    }, 120);
  },
  stop: function () {
    clearInterval(this.timer); this.timer = null;
    this.nodes.forEach(function (n) { try { n.stop(); } catch (e) { } }); this.nodes = [];
    try { if (this.out) this.out.disconnect(); if (this.lp) this.lp.disconnect(); } catch (e) { }
    this.out = null; this.lp = null;
  }
};
