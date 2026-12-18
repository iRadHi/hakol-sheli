/* =========================================================
   Voice analysis: loudness (dBFS) + pitch (YIN) from the mic.
   Loudness is RELATIVE: phone mics are not calibrated, so every
   level is shown against the child's own comfortable baseline.
   ========================================================= */
var Mic = {
  stream: null, src: null, an: null, buf: null, d: null, on: false, sr: 48000, t0: 0,
  start: function () {
    Snd.init(); Music.stop();
    if (this.on) return Promise.resolve();
    var self = this;
    if (!Snd.ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('nomic'));
    // turn OFF browser voice processing – auto gain would hide loudness changes
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (st) {
      var c = Snd.ctx; if (c.state === 'suspended') c.resume();
      self.stream = st; self.src = c.createMediaStreamSource(st);
      self.an = c.createAnalyser(); self.an.fftSize = 2048; self.an.smoothingTimeConstant = 0;
      self.src.connect(self.an);
      self.buf = new Float32Array(2048); self.d = new Float32Array(1024); self.sr = c.sampleRate;
      self.on = true; self.t0 = Date.now();
    });
  },
  stop: function () {
    if (!this.on) return;
    try { this.stream.getTracks().forEach(function (t) { t.stop(); }); this.src.disconnect(); } catch (e) { }
    this.on = false; addMicTime((Date.now() - this.t0) / 1000);
  },
  /* one analysis frame -> {db, f (Hz, 0 if none), voiced} */
  read: function () {
    var b = this.buf; this.an.getFloatTimeDomainData(b);
    var s = 0; for (var i = 0; i < b.length; i++) s += b[i] * b[i];
    var db = 20 * Math.log10(Math.sqrt(s / b.length) + 1e-9);
    var f = yin(b, this.sr, this.d);
    var nz = S.noise;
    // a hoarse voice may defeat pitch tracking, so loud-enough sound also counts as voice
    var voiced = (f > 0 && db > nz + 6) || db > nz + 14;
    return { db: db, f: (f > 0 && db > nz + 6) ? f : 0, voiced: voiced };
  }
};

/* YIN pitch detector (de Cheveigné & Kawahara 2002), range ~70–700 Hz */
function yin(b, sr, d) {
  var W = 1024, minT = Math.floor(sr / 700), maxT = Math.min(W - 2, Math.floor(sr / 70)), t, i;
  for (t = 1; t <= maxT; t++) { var s = 0; for (i = 0; i < W; i++) { var x = b[i] - b[i + t]; s += x * x; } d[t] = s; }
  var run = 0; d[0] = 1;
  for (t = 1; t <= maxT; t++) { run += d[t]; d[t] = run ? d[t] * t / run : 1; }
  var tau = -1;
  for (t = minT; t <= maxT; t++) { if (d[t] < 0.25) { while (t + 1 <= maxT && d[t + 1] < d[t]) t++; tau = t; break; } }
  if (tau < 1) return 0;
  var a = d[tau - 1], m = d[tau], c = d[tau + 1], den = a - 2 * m + c, sh = den ? (a - c) / (2 * den) : 0;
  if (!isFinite(sh) || Math.abs(sh) > 1) sh = 0;
  return sr / (tau + sh);
}

/* Segments the frame stream into utterances (voice on -> voice off after a short gap) */
function Voice(gapMs) { this.gap = gapMs || 400; this.active = false; this.frames = []; this.t0 = 0; this.lastV = 0; this.dur = 0; }
Voice.prototype.update = function (r, now) {
  if (r.voiced) {
    if (!this.active) { this.active = true; this.t0 = now; this.frames = []; this.lastV = now; this.frames.push(r); return 'start'; }
    this.lastV = now; this.frames.push(r);
  } else if (this.active && now - this.lastV > this.gap) {
    this.active = false; this.dur = (this.lastV - this.t0) / 1000; return 'end';
  }
  return null;
};
Voice.prototype.held = function (now) { return this.active ? (now - this.t0) / 1000 : 0; };
/* robust loudness of an utterance: median of the louder half of voiced frames */
Voice.prototype.level = function () {
  var a = this.frames.map(function (r) { return r.db; }).sort(function (x, y) { return x - y; });
  return a.length ? median(a.slice(Math.floor(a.length / 2))) : -100;
};
Voice.prototype.pitch = function () {
  var a = this.frames.filter(function (r) { return r.f > 0; }).map(function (r) { return r.f; });
  return a.length >= 3 ? median(a) : 0;
};

function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function semis(f, ref) { return 12 * Math.log(f / ref) / Math.LN2; }
