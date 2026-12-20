/* =========================================================
   הקול שלי – voice training games
   state · sound · screens · exercises · progress
   ========================================================= */
var KEY = 'voice_v1';
var S = load();
function load() {
  var d = {
    name: '', buddy: null, owned: ['shushi', 'gogo', 'momo', 'bibi'], coins: 0, sound: true, music: true,
    noise: -60, base: null, habit: 0, calDay: null, step: 3, limitMin: 20, override: null,
    mptBest: 0, balloonBest: 0, ladderLevel: 1, ladderMax: 0, streak: 0, lastDay: null, days: {}, micDay: {},
    seenHow: {}, checks: [], fields: []
  };
  try { var s = JSON.parse(localStorage.getItem(KEY)); if (s) for (var k in s) d[k] = s[k]; } catch (e) { }
  return d;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function P(a) { return a[Math.floor(Math.random() * a.length)]; }
function mon(k) { return MONS[k || 'shushi'].png; }
function today(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function day() { var t = today(); if (!S.days[t]) S.days[t] = {}; return S.days[t]; }
function addMicTime(sec) { var t = today(); S.micDay[t] = (S.micDay[t] || 0) + sec; save(); }
function overLimit() { return (S.micDay[today()] || 0) >= S.limitMin * 60 && S.override !== today(); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

var STARTERS = ['shushi', 'gogo', 'momo', 'bibi'];
var PRICES = { zigi: 60, popi: 80, toto: 100, lulu: 130, kiki: 160, bubu: 200 };

/* ---------------- sound (WebAudio synth, same style as Lenny / Physics) ---------------- */
var Snd = {
  ctx: null, sfx: null, mus: null,
  init: function () {
    try {
      if (!this.ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.ctx = new C(); this.sfx = this.ctx.createGain(); this.sfx.connect(this.ctx.destination); this.mus = this.ctx.createGain(); this.mus.gain.value = .55; this.mus.connect(this.ctx.destination); }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { }
  },
  tone: function (f, t0, d, type, vol, to, bus) {
    if (!this.ctx) return; if (!bus && !S.sound) return;
    try {
      var c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .25, t + .015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(bus || this.sfx); o.start(t); o.stop(t + d + .05);
    } catch (e) { }
  },
  noise: function (t0, d, vol, f0, f1, ft, bus) {
    if (!this.ctx) return; if (!bus && !S.sound) return;
    try {
      var c = this.ctx, t = c.currentTime + t0, n = Math.ceil(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0);
      for (var i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
      var s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; fl.type = ft || 'bandpass'; fl.Q.value = 1.2;
      fl.frequency.setValueAtTime(f0, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.03, d / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.connect(fl); fl.connect(g); g.connect(bus || this.sfx); s.start(t); s.stop(t + d + .02);
    } catch (e) { }
  },
  tap: function () { this.tone(620, 0, .07, 'triangle', .12); },
  correct: function () { var n = [523.25, 659.25, 783.99, 1046.5]; for (var i = 0; i < n.length; i++) this.tone(n[i], i * .085, .26, 'triangle', .24); },
  soft: function () { this.tone(330, 0, .18, 'sine', .14, 260); },
  coin: function () { this.tone(988, 0, .07, 'square', .05); this.tone(1318, .06, .12, 'square', .05); },
  star: function (i) { this.tone(660 + i * 220, 0, .3, 'triangle', .26); this.tone(990 + i * 330, .06, .3, 'sine', .12); },
  beep: function (hi) { this.tone(hi ? 880 : 520, 0, .15, 'triangle', .2); },
  win: function () { var n = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]; for (var i = 0; i < n.length; i++) this.tone(n[i], i * .11, .34, 'triangle', .24); },
  levelUp: function () { var n = [392, 523.25, 659.25, 783.99, 1046.5]; for (var i = 0; i < n.length; i++) this.tone(n[i], i * .07, .22, 'square', .08); this.sparkle(.35, 8, .6); },
  whoosh: function () { this.noise(0, .35, .2, 400, 3000); },
  sparkle: function (t0, n, dur) { var p = [1568, 1760, 2093, 2349, 2637, 3136]; for (var i = 0; i < n; i++) this.tone(P(p), t0 + Math.random() * dur, .18, 'triangle', .07); }
};

/* background music: gentle synth loop – only on menus, never while the mic listens */
var Music = {
  timer: null, step: 0,
  chords: [[261.63, 329.63, 392], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]],
  start: function () {
    if (this.timer || !S.music || !Snd.ctx || Mic.on) return;
    var self = this;
    this.timer = setInterval(function () {
      var b = self.step % 16, bar = Math.floor(self.step / 16) % 4, ch = self.chords[bar], bus = Snd.mus;
      if (b === 0 || b === 10) Snd.tone(ch[0] / 2, 0, .45, 'sine', .14, null, bus);
      if (b % 2 === 0) Snd.tone(ch[[0, 1, 2, 1][(b / 2) % 4]] * 2, 0, .22, 'triangle', .035, null, bus);
      if (b === 4 || b === 12) Snd.noise(0, .06, .025, 2500, null, 'highpass', bus);
      if (bar === 3 && b === 14) Snd.tone(ch[2] * 2, 0, .3, 'sine', .03, null, bus);
      self.step++;
    }, 150);
  },
  stop: function () { clearInterval(this.timer); this.timer = null; }
};
document.addEventListener('pointerdown', function () { Snd.init(); if (S.music && !Mic.on) Music.start(); }, { passive: true });

/* ---------------- shell ---------------- */
var root, cleanup = null;
function show(html, after) {
  if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
  Amb.stop(); hush(); Mic.freeze = false;
  root.innerHTML = html; window.scrollTo(0, 0);
  if (after) after();
}
function topbar(title, back, help) {
  return '<div class="top">' + (back ? '<button class="iconbtn" data-back aria-label="חזרה">➜</button>' : '<span class="logo">🎤</span>') +
    '<div class="ttl">' + title + '</div>' + (help ? '<button class="iconbtn" id="bHelp" title="איך משחקים?">❓</button>' : '') +
    (S.streak ? '<span class="pill" title="ימים ברצף">🔥' + S.streak + '</span>' : '') +
    '<span class="pill" id="coins"><img src="' + IMG.coin + '" alt="">' + S.coins + '</span>' +
    (back ? '' : '<button class="iconbtn" id="bMus" title="מוזיקה">' + (S.music ? '🎵' : '<s>🎵</s>') + '</button>') +
    '<button class="iconbtn" id="bSnd" title="צלילים">' + (S.sound ? '🔊' : '🔇') + '</button></div>';
}
function bindTop(help) {
  var b = $('[data-back]'); if (b) b.onclick = function () { Snd.tap(); home(); };
  var hb = $('#bHelp'); if (hb && help) hb.onclick = function () { Snd.tap(); help(); };
  var m = $('#bMus'); if (m) m.onclick = function () { S.music = !S.music; save(); if (S.music) { Snd.init(); Music.start(); } else Music.stop(); this.innerHTML = S.music ? '🎵' : '<s>🎵</s>'; };
  $('#bSnd').onclick = function () { S.sound = !S.sound; save(); this.innerHTML = S.sound ? '🔊' : '🔇'; Snd.tap(); };
}
function addCoins(n) { S.coins += n; save(); var p = $('#coins'); if (p) { p.innerHTML = '<img src="' + IMG.coin + '" alt="">' + S.coins; p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); } }
function toast(t) { var d = document.createElement('div'); d.className = 'toast'; d.innerHTML = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2400); }
function confetti() {
  for (var i = 0; i < 26; i++) { var d = document.createElement('img'); d.src = P([IMG.star, IMG.coin]); d.className = 'conf'; d.style.left = Math.random() * 100 + 'vw'; d.style.animationDelay = Math.random() * .6 + 's'; d.style.width = (16 + Math.random() * 18) + 'px'; document.body.appendChild(d); setTimeout(function (x) { x.remove(); }.bind(null, d), 2600); }
}
var IMC = {}; function im(src) { if (!IMC[src]) { var i = new Image(); i.src = src; IMC[src] = i; } return IMC[src]; }
function canvas(cv) { var r = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; cv.width = w * r; cv.height = h * r; var g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.direction = 'ltr'; return { g: g, w: w, h: h }; }
function loop(fn) {
  var id, last = performance.now(), dead = false;
  function f(t) { if (dead) return; var dt = Math.min(.05, (t - last) / 1000); last = t; fn(dt, t); id = requestAnimationFrame(f); }
  id = requestAnimationFrame(f);
  return function () { dead = true; cancelAnimationFrame(id); };
}
function say(t, ms) { var el = $('#say'); if (!el) return; el.innerHTML = t; el.classList.remove('hide'); clearTimeout(say.tm); if (ms) say.tm = setTimeout(function () { el.classList.add('hide'); }, ms); }
function hideSay() { var el = $('#say'); if (el) el.classList.add('hide'); }

/* ---------------- clear instructions: numbered steps + read aloud ---------------- */
function speak(t) {
  try {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(t.replace(/<[^>]+>/g, '').replace(/[\u{1F000}-\u{1FAFF}☀-➿️‍]/gu, ''));
    u.lang = 'he-IL'; u.rate = 0.95;
    var hv = speechSynthesis.getVoices().filter(function (v) { return /^he/i.test(v.lang); })[0]; if (hv) u.voice = hv;
    speechSynthesis.speak(u);
  } catch (e) { }
}
function hush() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { } }
var HOWTO = {
  balloon: { t: '🎈 בלון הזמזום', steps: [['👄', 'סגרי את השפתיים בעדינות.'], ['🎵', 'זמזמי <b>"ממממ"</b> רך ונעים – כמו כשאוכלים משהו טעים.'], ['🎈', 'כל עוד את מזמזמת, הבלון טס ואוסף מטבעות. הפס למעלה מתמלא עד היעד.'], ['🌬️', 'נגמר האוויר? מפסיקים, נושמים, ומתחילים זמזום חדש.']], tip: 'לא צריך חזק! אם תזמזמי חזק מדי הבלון יאט. אפשר גם לזמזם דרך קשית 🥤' },
  mpt: { t: '🌬️ הנשימה הארוכה', steps: [['🪑', 'שבי זקוף, כתפיים רפויות.'], ['👆', 'לחצי על <b>"מוכנה!"</b> – תהיה ספירה 3, 2, 1.'], ['🌬️', 'בזמן הספירה – קחי נשימה עמוקה מהבטן.'], ['🗣️', 'כשכתוב <b>"עכשיו!"</b> – אמרי <b>"אהההה"</b> רגוע וארוך, בקול רגיל.'], ['✋', 'נגמר האוויר – פשוט עוצרים. יש 3 ניסיונות.']], tip: 'זה לא תחרות חוזק – זה תחרות זמן. קול רגיל ונוח.' },
  ladder: { t: '📣 עד קצה הכיתה', steps: [['📖', 'למטה מופיעה מילה או משפט.'], ['🎯', 'החבר עם ה־🎯 מעל הראש – אליו הקול צריך להגיע.'], ['🗣️', 'אמרי את המילה <b>פעם אחת</b>, בקול מלא ונוח, ואז חכי רגע.'], ['📊', 'הפס בצד שמאל מראה כמה חזק הקול. <b>האזור הירוק</b> = בדיוק טוב.'], ['👂', 'החבר שמע? מקבלים מטבעות. 2 הצלחות ברצף = עולים רמה, והחבר הבא רחוק יותר.']], tip: 'קול חזק בא מהבטן ומהשפתיים, לא מהגרון. צעקה לא מקבלת נקודות 🙂' },
  field: { t: '🏫 בדיקה בשטח', steps: [['📍', 'עשי את הבדיקה במקום עם רעש אמיתי – כיתה, חוג, צופים.'], ['📱', 'החזיקי את הטלפון כ־30 ס״מ מהפה (אורך של סרגל).'], ['🤫', 'שלב 1: שתקי 4 שניות – האפליקציה מודדת את הרעש מסביב.'], ['🗣️', 'שלב 2: קראי את המשפט בקול <b>הרגיל</b> שלך, כמו בשיחה עם חברה.'], ['📣', 'שלב 3: קראי שוב בקול <b>"של כיתה"</b> – חזק יותר אבל נוח.']], tip: 'בסוף תראי עד איזה מרחק שומעים אותך ברעש הזה.' },
  clar: { t: '💎 קול צלול', steps: [['📱', 'הטלפון כ־30 ס״מ מהפה, בחדר שקט.'], ['🐝', 'התחילי ב<b>"ממממ"</b> והרגישי זמזום בשפתיים ובאף.'], ['👄', 'פתחי לאט ל<b>"מממאאאא"</b> – בקול הרגיל והנוח שלך.'], ['💎', 'המחוג מראה כמה הקול צלול. כשהוא עובר את ה־🎯 והפס ירוק – היהלום מאיר ואת אוספת מטבעות.'], ['💨', 'יוצאים ענני אוויר? יש הרבה אוויר בקול. זמזמי יותר "קדימה" – לא חזק יותר.']], tip: 'הזמזום הראשון בפעם הראשונה רק מוצא את נקודת הפתיחה שלך. הגברה או לחיצה בגרון לא מקבלות נקודות 🙂' },
  check: { t: '🩺 בדיקת מצב הקול', steps: [['🤫', 'מקום שקט, הטלפון כ־30 ס״מ מהפה.'], ['1️⃣', '"אהההה" רגיל – 4 שניות.'], ['2️⃣', '"אהההה" הכי ארוך שאפשר.'], ['3️⃣', '"סססס" ארוך, ואז "זזזז" ארוך.'], ['4️⃣', 'קריאה "היי!" – כאילו קוראים לחברה בצד השני של החצר.']], tip: 'כל שלב מוסבר על המסך. בסוף מקבלים דוח "מצב הקול שלי". לוקח כ־3 דקות.' }
};
function howto(key, go) {
  var H = HOWTO[key];
  var text = H.t + '. ' + H.steps.map(function (s, i) { return 'שלב ' + (i + 1) + ': ' + s[1]; }).join(' ') + ' ' + H.tip;
  show(topbar(H.t, true) + '<div class="wrap"><h2 class="center">איך עושים את זה?</h2>' +
    H.steps.map(function (s, i) { return '<div class="step"><span class="num">' + (i + 1) + '</span><span class="sic">' + s[0] + '</span><span>' + s[1] + '</span></div>'; }).join('') +
    '<div class="card note">💡 ' + H.tip + '</div><div class="row"><button class="btn ghost" id="rd">🔈 הקריאי לי</button><button class="btn big leaf" id="go">הבנתי, מתחילים ▶</button></div></div>', function () {
      bindTop();
      $('#rd').onclick = function () { Snd.tap(); speak(text); };
      $('#go').onclick = function () { Snd.tap(); hush(); S.seenHow[key] = (S.seenHow[key] || 0) + 1; save(); go(); };
    });
}
/* show the how-to automatically the first 2 times, then go straight in */
function begin(key, go) { if ((S.seenHow[key] || 0) < 2) howto(key, go); else go(); }
/* live chip so she always knows whether the app hears her */
function hearChip(r, noiseOk) {
  var el = $('#hear'); if (!el) return;
  var st = r.voiced ? 'on' : (!noiseOk && r.nf - S.noise > 12) ? 'noisy' : 'off';
  if (el.dataset.s === st) return; el.dataset.s = st; el.className = 'hear ' + st;
  el.textContent = st === 'on' ? '👂 שומעת אותך' : st === 'noisy' ? '🔊 רועש סביבך' : '🎤 מחכה לקול';
}
var CHIP = '<span class="hear off" id="hear">🎤 מחכה לקול</span>';

/* run an exercise only after the mic is open (and the daily voice budget allows it) */
function withMic(go) {
  if (overLimit()) return restScreen(go);
  Mic.start().then(go).catch(function () {
    show(topbar('מיקרופון', true) + '<div class="wrap center"><div style="font-size:70px">🎙️</div><h2>צריך גישה למיקרופון</h2>' +
      '<p>כדי שהמשחקים ישמעו אותך, צריך לאשר לאפליקציה להשתמש במיקרופון.<br>לחצי על סמל המנעול ליד הכתובת ← הרשאות ← מיקרופון ← לאשר.</p>' +
      '<p class="muted">בטלפון האפליקציה חייבת לרוץ מכתובת מאובטחת (https).</p><button class="btn" id="again">לנסות שוב</button></div>', function () {
        bindTop(); $('#again').onclick = function () { withMic(go); };
      });
  });
}

/* ---------------- first run ---------------- */
function intro() {
  show('<div class="start"><img class="bob" src="' + mon('momo') + '" style="height:120px" alt=""><h1>הקול שלי</h1><p class="muted">משחקים קטנים שמחזקים את הקול – כל יום עוד קצת 💜</p>' +
    '<div class="card note" style="text-align:right"><b>להורים:</b> האפליקציה היא כלי תרגול בבית, לא תחליף לקלינאית תקשורת. מומלץ להראות אותה לקלינאית ולהתאים יחד את היעדים. ' +
    'התרגילים מתגמלים קול <b>יעיל ונוח</b>, לא צעקה, ויש מגבלת זמן יומית. כל ההקלטות והנתונים נשארים במכשיר בלבד.</div>' +
    '<p><b>איך קוראים לך?</b></p><input class="name" id="nm" maxlength="20" placeholder="השם שלך" value="' + esc(S.name) + '">' +
    '<p><b>בחרי חבר שיתאמן איתך:</b></p><div class="buddies">' +
    STARTERS.map(function (k) { return '<button class="buddy" data-k="' + k + '"><img class="m" src="' + mon(k) + '" alt=""><span>' + MONS[k].name + '</span></button>'; }).join('') +
    '</div></div>', function () {
      $$('.buddy').forEach(function (b) {
        b.onclick = function () { Snd.init(); Snd.correct(); S.name = $('#nm').value.trim(); S.buddy = b.dataset.k; save(); calibrate(home); };
      });
    });
}

/* ---------------- calibration: room noise + comfortable voice ---------------- */
function calibrate(next) {
  show(topbar('🎯 כיול הקול', !!S.base) + '<div class="wrap"><div class="instr">לפני שמתחילים, האפליקציה צריכה להכיר את הקול <b>הנוח</b> שלך. ממנו נמדוד כל התקדמות.</div>' +
    '<div class="step"><span class="num">1</span><span class="sic">📱</span><span>שבי בחדר שקט. החזיקי את הטלפון כ־30 ס״מ מהפה (אורך של סרגל) – <b>ותמיד באותו מרחק</b>, גם באימונים.</span></div>' +
    '<div class="step"><span class="num">2</span><span class="sic">🤫</span><span>לחצי "מתחילים" ו<b>שתקי</b> – מודדים את השקט בחדר (שתי שניות).</span></div>' +
    '<div class="step"><span class="num">3</span><span class="sic">🗣️</span><span>אחרי הצפצוף אמרי <b>"אהההה"</b> בקול רגיל, כמו בשיחה, עד שהעיגול מתמלא.</span></div>' +
    '<div class="calib"><div class="ring" id="ring" style="--p:0"><span id="rv">🎤</span></div><p id="ct" class="center" style="font-weight:700;min-height:50px"></p>' +
    '<button class="btn big" id="go">מתחילים</button></div></div>', function () {
      bindTop();
      $('#go').onclick = function () {
        this.style.display = 'none';
        withMic(function () { run(); });
      };
    });
  function run() {
    var phase = 'quiet', t = 0, vt = 0, quiet = [], voiced = [], pitches = [], ring = $('#ring'), ct = $('#ct'), rv = $('#rv');
    ct.innerHTML = 'שקט… רק מקשיבים לחדר 🤫';
    cleanup = loop(function (dt) {
      var r = Mic.read();
      if (phase === 'quiet') {
        t += dt; quiet.push(r.db); ring.style.setProperty('--p', Math.min(100, t / 2.5 * 100)); rv.textContent = '🤫';
        if (t >= 2.5) { S.noise = Math.max(-80, median(quiet)); Mic.nf = S.noise; phase = 'wait'; t = 0; Snd.beep(true); ct.innerHTML = 'עכשיו אמרי <b>"אהההה"</b> בקול רגיל ונוח, כמו בשיחה רגילה 🙂'; rv.textContent = '🗣️'; }
      } else if (phase === 'wait' || phase === 'voice') {
        t += dt;
        if (r.db > S.noise + 10) {
          phase = 'voice'; vt += dt; voiced.push(minusNoise(r.db, S.noise)); if (r.f) pitches.push(r.f);
          ring.style.setProperty('--p', Math.min(100, vt / 3 * 100)); // 3 s of voice
          if (vt >= 3) finish();
        }
        if (phase === 'wait' && t > 10) { ct.innerHTML = 'לא שמעתי… אולי קרבי קצת את הטלפון ונסי שוב 🙂'; t = 0; }
      }
    });
    function finish() {
      cleanup(); cleanup = null; phase = 'done';
      var base = median(voiced), snr = base - S.noise;
      if (snr < 10) {
        Snd.soft();
        ct.innerHTML = 'החדר קצת רועש או שהטלפון רחוק. ננסה שוב במקום שקט יותר?';
        var b = $('#go'); b.style.display = ''; b.textContent = 'שוב'; return;
      }
      S.base = base; S.habit = pitches.length >= 10 ? median(pitches) : (S.habit || 250); S.calDay = today(); save();
      Snd.correct(); rv.textContent = '✅';
      ct.innerHTML = 'מצוין! זה הקול הנוח שלך. מעכשיו כל משחק יודע מה "רגיל" בשבילך.';
      var b2 = $('#go'); b2.style.display = ''; b2.textContent = 'יאללה ➜'; b2.onclick = function () { Mic.stop(); next(); };
    }
  }
}

/* ---------------- home ---------------- */
var LINES = [
  'כל יום קצת – וקול חזק יותר 💪', 'זוכרת? קול חזק בא מהנשימה, לא מהגרון 🌬️', 'זמזום "ממממ" הוא כמו מתיחות למיתרי הקול 🎵',
  'שתיית מים עוזרת למיתרי הקול להיות גמישים 💧', 'אם הקול עייף – מותר לנוח. גם זה חלק מהאימון 💜',
  'תדמייני שהקול שלך הוא כדור שעף קדימה, מהשפתיים החוצה ⚽', 'כתפיים רפויות, גב זקוף – והקול יוצא קל יותר 🧘‍♀️',
  'מרגישה דגדוג בשפתיים כשאת אומרת "ממ"? זה סימן שהקול במקום הנכון ✨', 'לא צריך לצעוק – צריך להגיע רחוק 🎯'
];
function home() {
  Mic.stop(); if (S.music && Snd.ctx) Music.start();
  if (!S.buddy) return intro();
  if (!S.base) return calibrate(home);
  var d = S.days[today()] || {};
  var hi = S.name ? 'היי ' + esc(S.name) + '! ' : 'היי! ';
  var h = topbar('הקול שלי') + '<div class="wrap"><div class="hero"><img class="bob" src="' + mon(S.buddy) + '" alt=""><div class="bubble">' + hi + P(LINES) + '</div></div>' +
    '<button class="daily' + (d.done ? ' done' : '') + '" id="goDaily"><span class="ic">' + (d.done ? '✅' : '⭐') + '</span><span><b>' + (d.done ? 'האימון של היום הושלם!' : 'האימון היומי') + '</b>' +
    (d.done ? 'כל הכבוד! אפשר לשחק חופשי, או לנוח 🙂' : 'זמזום · קול צלול · נשימה ארוכה · קול עד קצה הכיתה · כ־12 דקות') + '</span></button>' +
    '<div class="stats"><div class="stat"><b>🔥 ' + S.streak + '</b><span>ימים ברצף</span></div><div class="stat"><b>' + (S.mptBest ? S.mptBest.toFixed(1) : '–') + '</b><span>שיא נשימה (שניות)</span></div><div class="stat"><b>' + (S.ladderMax ? LEVELS[S.ladderMax - 1].icon : '–') + '</b><span>' + (S.ladderMax ? LEVELS[S.ladderMax - 1].n : 'רמת קול') + '</span></div></div>' +
    statusCard() +
    '<div class="grid">' +
    tile('balloon', '🎈', 'בלון הזמזום', 'חימום רך עם "ממממ"', '#7FD0EE') +
    tile('mpt', '🌬️', 'הנשימה הארוכה', 'כמה זמן תחזיקי "אהההה"?', '#4CBF5F') +
    tile('ladder', '📣', 'עד קצה הכיתה', 'שכולם ישמעו אותך!', '#FF9F1C') +
    tile('clar', '💎', 'קול צלול', 'פחות אוויר, יותר קול', '#3FB8C9') +
    tile('check', '🩺', 'בדיקת מצב', 'מה מצב הקול שלי?', '#2FA0EA') +
    tile('field', '🏫', 'בדיקה בשטח', 'שומעים אותי בכיתה? בחוג?', '#4E5E80') +
    tile('meter', '📊', 'מד הקול', 'רואים את הקול בזמן אמת', '#7B5CF0') +
    tile('progress', '📈', 'ההתקדמות שלי', 'גרפים ושיאים', '#EC5B78') +
    tile('shop', '🐾', 'החברים שלי', 'אספי חברים חדשים', '#C98E0A') +
    '</div><p class="foot"><a href="#" id="set">⚙️ הגדרות ולהורים</a></p></div>';
  show(h, function () {
    bindTop();
    $('#goDaily').onclick = function () { Snd.tap(); daily(); };
    var sc = $('#stCard'); if (sc) sc.onclick = function () { Snd.tap(); if (S.checks.length) report(S.checks.length - 1); else begin('check', checkup); };
    $('#set').onclick = function (e) { e.preventDefault(); Snd.tap(); settings(); };
    $$('.tile').forEach(function (b) {
      b.onclick = function () {
        Snd.tap(); var k = b.dataset.k, solo = { next: home };
        if (k === 'balloon') begin('balloon', function () { withMic(function () { balloonEx(solo); }); });
        if (k === 'mpt') begin('mpt', function () { withMic(function () { mptEx(solo); }); });
        if (k === 'ladder') begin('ladder', function () { ladderEx(solo); });
        if (k === 'clar') begin('clar', function () { withMic(function () { clarEx(solo); }); });
        if (k === 'check') begin('check', checkup);
        if (k === 'field') begin('field', field);
        if (k === 'meter') withMic(meter);
        if (k === 'progress') progress();
        if (k === 'shop') shop();
      };
    });
  });
}
function tile(k, ic, t, sub, c) { return '<button class="tile" data-k="' + k + '" style="--c:' + c + '"><span class="ic">' + ic + '</span><b>' + t + '</b><span>' + sub + '</span></button>'; }

/* ---------------- daily session ---------------- */
function daily() {
  fatigue('before', function (v) {
    day().fatB = v; save();
    if (v >= 3) {
      show(topbar('האימון היומי', true) + '<div class="wrap center"><img class="bob" src="' + mon(S.buddy) + '" style="height:120px"><h2>הקול קצת עייף היום 💜</h2>' +
        '<p>אז היום נעשה רק <b>חימום עדין</b> עם זמזום. מיתרי קול מתחזקים גם כשנותנים להם לנוח.</p><button class="btn big leaf" id="ok">בסדר ➜</button></div>', function () {
          bindTop(); $('#ok').onclick = function () { chain([['balloon', balloonEx]], 0); };
        });
    } else chain([['balloon', balloonEx], ['clar', clarEx], ['mpt', mptEx], ['ladder', ladderEx]], 0);
  });
}
function chain(steps, i) {
  if (i >= steps.length) { Mic.stop(); return fatigue('after', function (v) { day().fatA = v; save(); summary(); }); }
  var o = { daily: true, step: i + 1, of: steps.length, next: function () { chain(steps, i + 1); } };
  begin(steps[i][0], function () { withMic(function () { steps[i][1](o); }); });
}
var FACES = [['😀', 'מעולה'], ['🙂', 'טוב'], ['😐', 'בסדר'], ['😕', 'קצת עייף'], ['😣', 'עייף / כואב']];
function fatigue(when, cb) {
  var q = when === 'before' ? 'איך הקול שלך מרגיש היום?' : 'ואיך הקול מרגיש עכשיו, אחרי האימון?';
  show(topbar('רגע לפני', true) + '<div class="wrap center"><img class="bob" src="' + mon(S.buddy) + '" style="height:110px"><h2>' + q + '</h2>' +
    '<div class="faces">' + FACES.map(function (f, i) { return '<button class="face" data-i="' + i + '" title="' + f[1] + '">' + f[0] + '</button>'; }).join('') + '</div>' +
    '<p class="muted">אין תשובה נכונה – זה עוזר לנו לשמור על הקול 💜</p></div>', function () {
      bindTop();
      $$('.face').forEach(function (b) { b.onclick = function () { Snd.tap(); cb(+b.dataset.i); }; });
    });
}
function summary() {
  var d = day(), first = !d.done, t = today();
  if (first) {
    d.done = true;
    var y = new Date(); y.setDate(y.getDate() - 1);
    S.streak = S.lastDay === today(y) ? S.streak + 1 : (S.lastDay === t ? S.streak : 1);
    S.lastDay = t; save();
  }
  var bonus = first ? 15 + Math.min(S.streak, 10) * 2 : 0;
  var tired = d.fatA != null && d.fatB != null && d.fatA - d.fatB >= 2;
  show(topbar('סיימת! 🎉') + '<div class="wrap center"><div class="chest">🎁</div><h2>האימון של היום הושלם!</h2>' +
    '<div class="card"><div style="font:400 30px var(--disp)">🔥 ' + S.streak + ' ' + (S.streak === 1 ? 'יום' : 'ימים') + ' ברצף</div>' +
    (bonus ? '<p>בונוס תיבת אוצר: <b>+' + bonus + '</b> <img src="' + IMG.coin + '" style="width:20px;vertical-align:middle"></p>' : '') +
    '<p class="muted">' + streakMsg(S.streak) + '</p></div>' +
    (tired ? '<div class="card note">נראה שהקול התעייף באימון. היום – מנוחה, הרבה מים, ולא לצעוק. אם זה חוזר, כדאי לספר לקלינאית 💜</div>' : '') +
    '<button class="btn big leaf" id="hm">לבית ➜</button></div>', function () {
      bindTop(); if (bonus) addCoins(bonus);
      Snd.win(); confetti();
      $('#hm').onclick = function () { Snd.tap(); home(); };
    });
}
function streakMsg(n) {
  if (n >= 30) return 'חודש שלם! את אלופה אמיתית 👑';
  if (n >= 14) return 'שבועיים ברצף – זה כבר הרגל של אלופות 🏆';
  if (n >= 7) return 'שבוע שלם! הקול מרגיש את זה 💪';
  if (n >= 3) return 'רצף יפה! ממשיכים מחר?';
  return 'כל יום קטן מצטבר לקול גדול ✨';
}
function restScreen(go) {
  show(topbar('מנוחה לקול', true) + '<div class="wrap center"><div style="font-size:80px">😴</div><h2>הקול עבד מספיק היום!</h2>' +
    '<p>התאמנת היום כ־' + Math.round((S.micDay[today()] || 0) / 60) + ' דקות. מיתרי קול מתחזקים גם במנוחה – נתראה מחר 💜</p>' +
    '<button class="btn big" id="hm">לבית</button><p class="foot"><a href="#" id="ov">הורה: להמשיך בכל זאת היום</a></p></div>', function () {
      bindTop(); $('#hm').onclick = home;
      $('#ov').onclick = function (e) { e.preventDefault(); S.override = today(); save(); withMic(go); };
    });
}
function results(opt, title, body, coins, pb) {
  var label = opt.daily ? (opt.step < opt.of ? 'לתרגיל הבא ➜' : 'סיום האימון ➜') : 'סיום';
  show(topbar(title, true) + '<div class="wrap center"><img class="bob" src="' + mon(S.buddy) + '" style="height:120px"><h2>' + (pb ? '🏆 שיא חדש!' : P(['כל הכבוד!', 'יפה מאוד!', 'עבודה מצוינת!'])) + '</h2>' +
    '<div class="card">' + body + '</div><p><span class="pill"><img src="' + IMG.coin + '" alt="">+' + coins + '</span></p>' +
    '<div class="row">' + (opt.daily ? '' : '<button class="btn ghost" id="again">עוד פעם</button>') + '<button class="btn big leaf" id="nx">' + label + '</button></div></div>', function () {
      bindTop(); addCoins(coins);
      if (pb) { Snd.win(); confetti(); } else Snd.correct();
      $('#nx').onclick = function () { Snd.tap(); opt.next(); };
      var a = $('#again'); if (a) a.onclick = function () { Snd.tap(); opt.again(); };
    });
}
function stepTag(opt) { return opt.daily ? ' <span class="muted">(' + opt.step + '/' + opt.of + ')</span>' : ''; }

/* =========================================================
   1) בלון הזמזום – gentle SOVT warm-up (hum / straw phonation)
   steady comfortable humming flies the balloon; pushing slows it
   ========================================================= */
function balloonEx(opt) {
  opt.again = function () { balloonEx(opt); };
  var reps = opt.daily ? 3 : 5, rep = 0, coins = 0, times = [];
  var goal = Math.max(4, Math.min(20, Math.round((S.balloonBest || 0) * 0.8)));
  show(topbar('🎈 בלון הזמזום' + stepTag(opt), true, 1) + '<div class="wrap"><div class="instr">זמזמי <b>"ממממ"</b> בשפתיים סגורות – רך ונעים. כל עוד את מזמזמת, הבלון טס ואוסף מטבעות!' +
    '<span class="tip">🥤 אפשר גם לזמזם דרך קשית (או לתוך כוס מים עם קשית) – זה תרגיל מעולה למיתרי הקול. לא צריך חזק!</span></div>' +
    '<div class="hud"><span id="rp"></span>' + CHIP + '</div><div class="hud"><div class="goalbar"><i id="gb"></i></div><span id="tm" style="min-width:52px;text-align:left">0.0״</span></div>' +
    '<div class="stage"><div class="say hide" id="say"></div><canvas class="scene" id="cv"></canvas></div><p class="center muted">יעד לכל זמזום: ' + goal + ' שניות 🎯</p></div>', function () {
      bindTop(function () { howto('balloon', function () { withMic(function () { balloonEx(opt); }); }); });
      var C = canvas($('#cv')), g = C.g, w = C.w, h = C.h;
      var bx = w * 0.7, y = h * 0.58, speed = 0, world = 0, spawn = 0, hitGoal = false, gentleT = 0, v = new Voice(350);
      var clouds = []; for (var i = 0; i < 5; i++) clouds.push({ x: Math.random() * w, y: 20 + Math.random() * h * 0.35, s: 50 + Math.random() * 50 });
      var cs = [], sparks = [];
      var bud = im(mon(S.buddy)), coinI = im(IMG.coin), puff = im(IMG.puff);
      function hud() { $('#rp').textContent = 'זמזום ' + Math.min(rep + 1, reps) + '/' + reps; }
      hud();
      say('כשאת מוכנה – זמזמי "ממממ" 🎵');
      cleanup = loop(function (dt, now) {
        var r = Mic.read(), ev = v.update(r, now), on = v.active, held = v.held(now);
        hearChip(r); var gentle = on && r.v - S.base > 10;
        if (gentle) gentleT += dt; else gentleT = Math.max(0, gentleT - dt);
        if (gentleT > .4) say('בעדינות 🙂 זמזום רך מספיק!', 1200);
        var target = on ? (gentleT > .4 ? 45 : 150) : 0;
        speed += (target - speed) * Math.min(1, dt * 3);
        y += ((on ? h * 0.36 : h * 0.6) - y) * Math.min(1, dt * 1.4);
        world += speed * dt;
        if (on) {
          spawn += dt; if (spawn > 0.9) { spawn = 0; cs.push({ x: -20, y: y + 10 + (Math.random() * 40 - 20) }); }
          $('#tm').textContent = held.toFixed(1) + '״';
          var gb = $('#gb'); gb.style.width = Math.min(100, held / goal * 100) + '%'; gb.classList.toggle('ok', held >= goal);
          if (held >= goal && !hitGoal) { hitGoal = true; Snd.star(1); say('יש! הגעת ליעד ⭐', 1500); for (var k = 0; k < 10; k++) sparks.push({ x: bx, y: y - 60, vx: Math.random() * 160 - 80, vy: -Math.random() * 120, t: 1 }); }
        }
        if (ev === 'start') { hitGoal = false; hideSay(); }
        if (ev === 'end') {
          if (v.dur >= 1) {
            times.push(v.dur); rep++;
            if (v.dur >= goal) coins += 3;
            if (rep >= reps) return finish();
            hud(); say(v.dur >= goal ? 'מעולה! נשימה, ועוד זמזום 🌬️' : v.dur.toFixed(1) + ' שניות – נשימה, ועוד אחד 🙂', 2500);
          }
          $('#gb').style.width = '0'; $('#gb').classList.remove('ok'); $('#tm').textContent = '0.0״';
        }
        // coins drift toward the balloon (RTL: we fly to the left, world moves right)
        for (var j = cs.length - 1; j >= 0; j--) {
          var c = cs[j]; c.x += speed * dt * 1.4;
          if (Math.abs(c.x - bx) < 26 && Math.abs(c.y - (y + 10)) < 45) { cs.splice(j, 1); coins++; Snd.coin(); sparks.push({ x: bx, y: y, vx: 0, vy: -60, t: 1, txt: '+1' }); }
          else if (c.x > w + 30) cs.splice(j, 1);
        }
        // draw
        var sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7FD0EE'); sky.addColorStop(1, '#E3F6FF'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
        g.fillStyle = '#FFE27A'; g.beginPath(); g.arc(50, 45, 26, 0, 7); g.fill();
        clouds.forEach(function (cl) { cl.x += speed * dt * 0.35; if (cl.x > w + cl.s) { cl.x = -cl.s; cl.y = 20 + Math.random() * h * 0.35; } if (puff.complete) { g.globalAlpha = .85; g.drawImage(puff, cl.x - cl.s / 2, cl.y, cl.s, cl.s * 0.6); g.globalAlpha = 1; } });
        hills(g, w, h, world * 0.4, h * 0.78, 22, '#8ED67E');
        hills(g, w, h, world, h * 0.88, 14, '#5BBF6A');
        cs.forEach(function (c) { if (coinI.complete) g.drawImage(coinI, c.x - 14, c.y - 14, 28, 28); });
        var bob = Math.sin(now / 400) * 4, by = y + bob, tilt = speed / 900;
        g.strokeStyle = '#555'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(bx, by - 26); g.quadraticCurveTo(bx + 6, by - 50, bx + tilt * 60, by - 72); g.stroke();
        g.save(); g.translate(bx + tilt * 60, by - 98); g.rotate(-tilt);
        g.fillStyle = '#EC5B78'; g.beginPath(); g.ellipse(0, 0, 24, 29, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-8, -10, 6, 9, -.4, 0, 7); g.fill();
        g.fillStyle = '#B83555'; g.beginPath(); g.moveTo(-4, 28); g.lineTo(4, 28); g.lineTo(0, 34); g.fill(); g.restore();
        if (bud.complete) g.drawImage(bud, bx - 34, by - 30, 68, 68);
        for (var s = sparks.length - 1; s >= 0; s--) {
          var p = sparks[s]; p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t <= 0) { sparks.splice(s, 1); continue; }
          g.globalAlpha = p.t; if (p.txt) { g.fillStyle = '#C98E0A'; g.font = '800 18px Rubik'; g.fillText(p.txt, p.x - 10, p.y - 30); } else { g.fillStyle = '#FFC940'; g.beginPath(); g.arc(p.x, p.y, 4, 0, 7); g.fill(); } g.globalAlpha = 1;
        }
      });
      function finish() {
        cleanup(); cleanup = null;
        var best = Math.max.apply(null, times), pb = best > (S.balloonBest || 0) && S.balloonBest > 0;
        S.balloonBest = Math.max(S.balloonBest || 0, best); var d = day(); d.balloon = Math.max(d.balloon || 0, best); save();
        results(opt, '🎈 בלון הזמזום', times.map(function (t, i) { return 'זמזום ' + (i + 1) + ': <b>' + t.toFixed(1) + '</b> שניות ' + (t >= goal ? '⭐' : ''); }).join('<br>'), coins, pb);
      }
    });
}
function hills(g, w, h, off, base, amp, col) {
  g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
  for (var x = 0; x <= w; x += 8) g.lineTo(x, base + Math.sin((x - off) / 70) * amp + Math.sin((x - off) / 31) * amp * .3);
  g.lineTo(w, h); g.fill();
}

/* =========================================================
   2) הנשימה הארוכה – Maximum Phonation Time (MPT)
   sustained comfortable "aaah"; the buddy runs along a track
   ========================================================= */
function mptEx(opt) {
  opt.again = function () { mptEx(opt); };
  var tries = 3, done = [], coins = 0, state = 'ready', cnt = 0, waitT = 0, oldBest = S.mptBest || 0;
  show(topbar('🌬️ הנשימה הארוכה' + stepTag(opt), true, 1) + '<div class="wrap"><div class="instr">קחי נשימה עמוקה מהבטן, ואמרי <b>"אהההה"</b> בקול נוח – כמה שיותר זמן. לא צריך חזק!' +
    '<span class="tip">שבי זקוף, כתפיים רפויות. כשנגמר האוויר – פשוט עוצרים, בלי ללחוץ.</span></div>' +
    '<div class="hud"><span id="tr"></span>' + CHIP + '<span>🏁 השיא: <b>' + (oldBest ? oldBest.toFixed(1) + '״' : '–') + '</b></span></div>' +
    '<div class="stage"><div class="say hide" id="say"></div><canvas class="scene" id="cv" style="height:220px"></canvas></div>' +
    '<div class="bigtime" id="bt" style="margin-top:12px">0.0</div><div class="row" style="margin-top:12px"><button class="btn big" id="go">מוכנה! 🌬️</button></div></div>', function () {
      bindTop(function () { howto('mpt', function () { withMic(function () { mptEx(opt); }); }); });
      var C = canvas($('#cv')), g = C.g, w = C.w, h = C.h, v = new Voice(500), t = 0, dust = [];
      var span = Math.max(20, Math.ceil((oldBest + 5) / 5) * 5);
      var bud = im(mon(S.buddy)), tree = im(IMG.tree);
      function hud() { $('#tr').textContent = 'ניסיון ' + Math.min(done.length + 1, tries) + '/' + tries; }
      hud();
      $('#go').onclick = function () {
        this.disabled = true; state = 'count'; cnt = 3; t = 0; tick();
        function tick() {
          if (state !== 'count') return;
          if (cnt > 0) { Snd.beep(false); say(cnt === 3 ? 'שאיפה עמוקה… 3' : String(cnt)); cnt--; setTimeout(tick, 900); }
          else { Snd.beep(true); state = 'wait'; waitT = -0.35; say('עכשיו! אהההה… 🗣️'); }
        }
      };
      cleanup = loop(function (dt, now) {
        var r = Mic.read(); hearChip(r);
        if (state === 'wait') {
          waitT += dt;
          if (waitT > 0 && v.update(r, now) === 'start') { state = 'run'; hideSay(); }
          if (waitT > 8) { state = 'ready'; v = new Voice(500); say('לא שמעתי… ננסה שוב? 🙂', 2000); $('#go').disabled = false; }
        } else if (state === 'run') {
          var ev = v.update(r, now); t = v.active ? v.held(now) : v.dur;
          $('#bt').textContent = t.toFixed(1);
          if (Math.random() < .3) dust.push({ x: 0, y: 0, t: .6 });
          if (oldBest && t > oldBest && !v.pbSaid) { v.pbSaid = true; Snd.sparkle(0, 6, .4); say('עקפת את השיא! 🔥'); }
          if (ev === 'end') endTry(v.dur);
        }
        draw(now);
      });
      function endTry(d) {
        state = 'ready'; v = new Voice(500);
        if (d < 1) { say('היה קצר מדי – ננסה שוב 🙂', 2000); $('#go').disabled = false; return; }
        done.push(d); coins += Math.floor(d); Snd.correct();
        if (d > (S.mptBest || 0)) { S.mptBest = d; save(); }
        if (done.length >= tries) return setTimeout(finish, 900);
        hud(); say(d.toFixed(1) + ' שניות! נחי רגע, ונשימה עמוקה 🌬️', 2600);
        $('#go').disabled = false;
      }
      function draw(now) {
        var sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#BFE8F7'); sky.addColorStop(1, '#EAF8FF'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
        var x0 = w - 40, x1 = 40, ty = h * 0.72; // RTL track: start on the right
        for (var k = 0; k < 4; k++) if (tree.complete) g.drawImage(tree, 30 + k * (w / 4), ty - 90, 50, 70);
        g.fillStyle = '#E58F5A'; g.fillRect(0, ty, w, 36); g.fillStyle = '#5BBF6A'; g.fillRect(0, ty + 36, w, h);
        g.strokeStyle = '#fff'; g.setLineDash([10, 10]); g.lineWidth = 2; g.beginPath(); g.moveTo(0, ty + 18); g.lineTo(w, ty + 18); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#2A2350'; g.font = '700 13px Rubik'; g.textAlign = 'center';
        for (var s = 0; s <= span; s += 5) { var mx = x0 + (x1 - x0) * s / span; g.fillRect(mx - 1, ty - 8, 2, 8); g.fillText(s + '״', mx, ty - 12); }
        if (oldBest) { var fx = x0 + (x1 - x0) * Math.min(1, oldBest / span); g.fillStyle = '#B83555'; g.fillRect(fx - 1, ty - 60, 3, 52); g.fillStyle = '#EC5B78'; g.beginPath(); g.moveTo(fx + 2, ty - 60); g.lineTo(fx + 28, ty - 52); g.lineTo(fx + 2, ty - 44); g.fill(); g.fillStyle = '#B83555'; g.fillText('שיא', fx + 14, ty - 64); }
        var cur = state === 'run' ? t : 0, bxp = x0 + (x1 - x0) * Math.min(1, cur / span), hop = state === 'run' && v.active ? Math.abs(Math.sin(now / 110)) * 8 : 0;
        dust.forEach(function (p) { p.t -= 1 / 60; p.x += 1.2; p.y -= .3; g.globalAlpha = Math.max(0, p.t); g.fillStyle = '#C9A27A'; g.beginPath(); g.arc(bxp + 22 + p.x * 10, ty + 4 + p.y * 10, 5, 0, 7); g.fill(); });
        g.globalAlpha = 1; dust = dust.filter(function (p) { return p.t > 0; });
        if (bud.complete) g.drawImage(bud, bxp - 28, ty - 52 - hop, 56, 56);
        g.textAlign = 'start';
      }
      function finish() {
        var best = Math.max.apply(null, done), pb = best > oldBest && oldBest > 0, d = day();
        d.mpt = Math.max(d.mpt || 0, best); save();
        results(opt, '🌬️ הנשימה הארוכה', done.map(function (x, i) { return 'ניסיון ' + (i + 1) + ': <b>' + x.toFixed(1) + '</b> שניות'; }).join('<br>') +
          '<br><br>הכי טוב היום: <b>' + best.toFixed(1) + '</b> שניות' + (oldBest && !pb ? '<br><span class="muted">השיא שלך: ' + oldBest.toFixed(1) + '</span>' : ''), coins, pb);
      }
    });
}

/* =========================================================
   3) עד קצה הכיתה – graded loudness with a strain guard
   level k = baseline + k·step dB; too loud / pitch jump = "push"
   ========================================================= */
var LEVELS = [
  { n: 'חברה ליד', icon: '🧒' }, { n: 'מעבר לשולחן', icon: '🪑' }, { n: 'אמצע הכיתה', icon: '🏫' }, { n: 'קצה הכיתה', icon: '📣' }
];
var PHRASES = [
  ['מומו', 'מים', 'אמא', 'נמנום', 'מני', 'ממתק', 'מנגו', 'לימון', 'מנורה', 'ננה'],
  ['מה נשמע?', 'נעים מאוד', 'אני מוכנה', 'מי מגיע?', 'מה המצב?', 'בוקר טוב', 'אני יודעת', 'מגניב ממש', 'נמאס לי', 'מה מומו מנגן?'],
  ['אפשר לשאול שאלה?', 'אני רוצה לענות!', 'בוקר טוב לכולם', 'תעבירו לי את הכדור', 'מה שיעורי הבית?', 'אני כאן, ליד החלון', 'מי רוצה לשחק איתי?', 'אפשר לחזור על זה?'],
  ['שלום לכולם, אני רוצה לספר משהו', 'המורה, אני יודעת את התשובה!', 'בואו נלך יחד להפסקה', 'אמא, אני בחדר שלי!', 'הנה הכדור, תתפסי!', 'מישהו ראה את המחברת שלי?']
];
function ladderEx(opt) {
  opt.again = function () { ladderEx(opt); };
  // noise scene: chosen on the standalone screen, automatic in the daily session once she reached level 2
  if (opt.scene === undefined) {
    if (opt.daily) { opt.scene = (S.ladderMax || 0) >= 2 ? P(['none', 'cls', 'chug', 'scouts']) : 'none'; opt.nlvl = 1; }
    else return sceneSelect(opt);
  }
  var rounds = opt.daily ? 6 : 10, k = 0, lvl = S.ladderLevel || 1, okRun = 0, badRun = 0, coins = 0, maxL = 0, okN = 0, state = 'noise', live = -100;
  var st = S.step, hardCeil = 4 * st + 8, lo = -6, hi = hardCeil + 4, sc = SCENES[opt.scene], noisy = opt.scene !== 'none';
  var others = Object.keys(MONS).filter(function (x) { return x !== S.buddy; }).slice(0, 4);
  var POS = [{ r: 18, b: 16, s: 88 }, { r: 38, b: 46, s: 68 }, { r: 58, b: 66, s: 54 }, { r: 76, b: 80, s: 42 }];
  show(topbar('📣 עד קצה הכיתה' + stepTag(opt), true, 1) + '<div class="wrap">' +
    (noisy ? '<div class="instr">' + sc.icon + ' <b>אימון ברעש: ' + sc.n + '</b> – מדברים מעל הרעש, כמו במציאות. <span class="tip">🎧 עדיף עם אוזניות. בלי אוזניות – הגבירי את הטלפון.</span></div>' : '') +
    '<div class="stage room" id="room"><div class="board"></div><div class="win"></div><div class="say hide" id="say"></div>' +
    POS.map(function (p, i) { return '<div class="lis" id="l' + i + '" style="right:' + p.r + '%;bottom:' + p.b + 'px"><span class="q"></span><img src="' + mon(others[i]) + '" style="height:' + p.s + 'px" alt=""></div>'; }).join('') +
    '<div class="vmeter" style="right:auto;left:14px"><div class="band" id="band"></div><div class="lvl" id="lv"></div></div></div>' +
    '<div class="hud"><span id="rd"></span>' + CHIP + '<span id="ln"></span></div><div class="lvlrow" id="lr"></div>' +
    '<div class="turn" id="turn">⏳ רגע…</div><div class="phrase" id="ph"></div></div>', function () {
      bindTop(function () { howto('ladder', function () { withMic(function () { ladderEx(opt); }); }); });
      var v = new Voice(450), nz = [], nt = 0;
      function pct(rel) { return Math.max(0, Math.min(100, (rel - lo) / (hi - lo) * 100)); }
      function turn(t, cls) { var el = $('#turn'); el.innerHTML = t; el.className = 'turn ' + (cls || ''); }
      function setLevel() {
        var T = lvl * st;
        $('#band').style.bottom = pct(T - 1) + '%'; $('#band').style.height = (pct(T + 8) - pct(T - 1)) + '%';
        $('#ln').textContent = LEVELS[lvl - 1].icon + ' ' + LEVELS[lvl - 1].n;
        $('#lr').innerHTML = LEVELS.map(function (_, i) { return '<i class="' + (i < lvl ? 'on' : '') + '"></i>'; }).join('');
        $$('.lis').forEach(function (el, i) { el.classList.toggle('cur', i === lvl - 1); el.classList.toggle('dim', i > lvl - 1); el.classList.toggle('target', i === lvl - 1); el.querySelector('.q').textContent = i === lvl - 1 ? '🎯' : ''; });
      }
      function yourTurn() { turn('🗣️ תורך! אמרי בקול ל' + LEVELS[lvl - 1].n + ':', 'go'); }
      function next() {
        if (k >= rounds) return finish();
        $$('.lis').forEach(function (el) { el.classList.remove('heard', 'what'); });
        $('#rd').textContent = 'סבב ' + (k + 1) + '/' + rounds;
        var ph = $('#ph'); ph.classList.remove('ok'); ph.textContent = P(PHRASES[Math.min(lvl, 4) - 1]);
        setLevel(); state = 'listen'; v = new Voice(450); hideSay(); yourTurn();
      }
      if (noisy) { Amb.play(opt.scene, opt.nlvl || 1); turn('🤫 שקט רגע… מקשיבים לרעש'); }
      setLevel();
      cleanup = loop(function (dt, now) {
        var r = Mic.read();
        if (state === 'noise') {   // measure the background before the first round
          nt += dt; nz.push(r.db);
          if (nt > (noisy ? 2.2 : 0.3)) { if (noisy) Mic.nf = pctl(nz, 0.8); next(); }
          return;
        }
        hearChip(r, noisy);
        live += ((r.voiced ? r.v - S.base : lo) - live) * Math.min(1, dt * 12);
        $('#lv').style.height = pct(live) + '%';
        if (state !== 'listen') return;
        var ev = v.update(r, now);
        if (ev === 'start') turn('👂 מקשיבה…', 'listen');
        if (ev === 'end') { if (v.dur >= 0.35) judge(); else yourTurn(); }
      });
      function judge() {
        state = 'show'; k++; turn('⏳ רגע…');
        var rel = v.level() - S.base, T = lvl * st, f = v.pitch(), strain = f && S.habit && semis(f, S.habit) > 5;
        var reached = 0; for (var i = 1; i <= 4; i++) if (rel >= i * st - 1) reached = i;
        $$('.lis .q').forEach(function (q) { q.textContent = ''; });
        if (rel > hardCeil || (rel > T + 8) || (rel >= T - 1 && strain)) {
          Snd.soft(); badRun = 0; okRun = 0;
          say(rel > hardCeil || rel > T + 8 ? 'וואו, זה כבר צעקה 🙉 נסי שוב בקול מלא אבל נוח' : 'נשמע שהגרון התאמץ 🙂 נסי שוב עם "ממ" קדימה, בלי לדחוף', 2600);
          $('#room').classList.add('shake'); setTimeout(function () { $('#room').classList.remove('shake'); }, 400);
        } else if (rel >= T - 1) {
          okN++; okRun++; badRun = 0; maxL = Math.max(maxL, lvl); coins += 1 + lvl + (noisy ? 1 : 0);
          markHeard(lvl); $('#ph').classList.add('ok'); Snd.correct(); Snd.coin();
          say(P(['שמעתי! 👂', 'ברור לגמרי! ✨', 'מעולה, הגיע עד אליי! 🎯', 'איזה קול! 💪']), 1500);
          if (okRun >= 2 && lvl < 4) { lvl++; okRun = 0; setTimeout(function () { Snd.levelUp(); toast('⬆️ עלית רמה! עכשיו: ' + LEVELS[lvl - 1].n); }, 700); }
        } else {
          okRun = 0; badRun++;
          markHeard(reached); var el = $('#l' + (lvl - 1)); el.classList.add('what'); el.querySelector('.q').textContent = '🤔';
          Snd.soft(); say(reached ? LEVELS[reached - 1].n + ' שמע/ה אותך! עוד קצת קול ל' + LEVELS[lvl - 1].n + ' 🙂' : 'מה? לא שמעתי… עוד קצת קול 🙂', 2200);
          if (badRun >= 2 && lvl > 1) { lvl--; badRun = 0; }
        }
        setTimeout(next, 2300);
      }
      function markHeard(n) { for (var i = 0; i < n; i++) { var el = $('#l' + i); el.classList.add('heard'); el.querySelector('.q').textContent = '👂'; } }
      function finish() {
        cleanup(); cleanup = null; Amb.stop();
        var pb = maxL > (S.ladderMax || 0) && S.ladderMax > 0;
        S.ladderLevel = lvl; S.ladderMax = Math.max(S.ladderMax || 0, maxL);
        var d = day(); d.ladder = Math.max(d.ladder || 0, maxL); d.ladOk = (d.ladOk || 0) + okN; d.ladTry = (d.ladTry || 0) + rounds;
        if (noisy) { d.noisyOk = (d.noisyOk || 0) + okN; d.noisyTry = (d.noisyTry || 0) + rounds; }
        save();
        results(opt, '📣 עד קצה הכיתה', (noisy ? sc.icon + ' ברעש של ' + sc.n + '<br>' : '') + 'הצלחות: <b>' + okN + '/' + rounds + '</b><br>הרמה הכי גבוהה היום: <b>' + (maxL ? LEVELS[maxL - 1].icon + ' ' + LEVELS[maxL - 1].n : '–') + '</b>' +
          '<br><span class="muted">בפעם הבאה נתחיל ברמה: ' + LEVELS[lvl - 1].n + '</span>', coins, pb);
      }
    });
}
/* standalone: pick where to practise */
function sceneSelect(opt) {
  show(topbar('📣 איפה מתאמנים היום?', true) + '<div class="wrap"><p class="center">בחרי מקום. ברעש צריך קול מלא יותר – בדיוק כמו בחיים 🙂</p><div class="grid">' +
    Object.keys(SCENES).map(function (k) { return '<button class="tile" data-k="' + k + '" style="--c:' + (k === 'none' ? '#7B5CF0' : '#FF9F1C') + '"><span class="ic">' + SCENES[k].icon + '</span><b>' + SCENES[k].n + '</b><span>' + (k === 'none' ? 'חדר שקט' : 'עם רעש רקע') + '</span></button>'; }).join('') +
    '</div><div class="set" style="margin-top:12px"><span>עוצמת הרעש</span><select id="nl"><option value="1">חלש</option><option value="2">בינוני</option><option value="3">חזק</option></select></div>' +
    '<p class="muted center">🎧 עם רעש – עדיף אוזניות, ואז המדידה מדויקת יותר.</p></div>', function () {
      bindTop();
      $$('.tile').forEach(function (b) {
        b.onclick = function () { Snd.tap(); opt.scene = b.dataset.k; opt.nlvl = +$('#nl').value; withMic(function () { ladderEx(opt); }); };
      });
    });
}

/* =========================================================
   💎 קול צלול – less breathiness WITHOUT pressing.
   Live clarity (HNR) meter; credit only when the voice is clear AND
   comfortable (not louder than base+8 dB, pitch near habitual).
   Target adapts to her own level, so it's always reachable.
   ========================================================= */
var CLAR_MAX = 25; // HNR dB shown as a full meter
var CLAR_TIPS = ['הרגישי את הזמזום בשפתיים ובאף – שם הקול "צלול" 🐝', 'התחילי ב"ממממ" ורק אז פתחי לאט ל"אאאא"', 'קצת פחות אוויר – כאילו את מספרת סוד ברור, לא לוחשת', 'דמייני שהקול יוצא קדימה, לא נשאר בגרון'];
function clarEx(opt) {
  opt.again = function () { clarEx(opt); };
  var reps = opt.daily ? 3 : 5, rep = 0, coins = 0, out = [], first = !S.clarT;
  var target = S.clarT || 12;
  function pct(x) { return Math.max(0, Math.min(100, x / CLAR_MAX * 100)); }
  show(topbar('💎 קול צלול' + stepTag(opt), true, 1) + '<div class="wrap"><div class="instr">זמזמי <b>"ממממ"</b> ופתחי לאט ל<b>"מממאאאא"</b> – בקול הרגיל והנוח שלך. המחוג מראה כמה הקול <b>צלול</b>: 💨 = הרבה אוויר, 💎 = צלול.' +
    '<span class="tip">לא מגבירים ולא לוחצים בגרון! קול צלול בא מזמזום קדימה – בשפתיים ובאף.</span></div>' +
    '<div class="hud"><span id="rp"></span>' + CHIP + '</div>' +
    '<div class="gauge" id="gg"><i id="gi"></i><div class="mk" id="tg"><span>🎯</span></div><div class="mk" style="right:2%;background:none"><span>💨</span></div><div class="mk" style="right:96%;background:none"><span>💎</span></div></div>' +
    '<div class="stage"><div class="say hide" id="say"></div><canvas class="scene" id="cv" style="height:220px"></canvas></div>' +
    '<div class="bigtime" id="bt" style="margin-top:12px">0.0</div><p class="center muted">שניות של קול צלול בזמזום הזה</p></div>', function () {
      bindTop(function () { howto('clar', function () { withMic(function () { clarEx(opt); }); }); });
      var C = canvas($('#cv')), g = C.g, w = C.w, h = C.h, v = new Voice(400);
      var hs = 0, clearT = 0, voicedT = 0, frames = [], badT = 0, tipI = 0, coinT = 0, glow = 0, puffs = [], sparks = [];
      var bud = im(mon(S.buddy)), puffI = im(IMG.puff);
      function hud() { $('#rp').textContent = 'זמזום ' + Math.min(rep + 1, reps) + '/' + reps; $('#tg').style.right = pct(target) + '%'; }
      hud(); say('כשאת מוכנה – "ממממ…אאאא" 🎵');
      cleanup = loop(function (dt, now) {
        var r = Mic.read(), ev = v.update(r, now), on = v.active;
        hearChip(r);
        var loud = on && r.v - S.base > 8, high = on && r.f && S.habit && semis(r.f, S.habit) > 5;
        if (on && r.h != null) { hs += (r.h - hs) * Math.min(1, dt * 4); frames.push(r.h); voicedT += dt; }
        else if (!on) hs += (0 - hs) * Math.min(1, dt * 3);
        var good = on && r.h != null && hs >= target && !loud && !high;
        $('#gi').style.width = pct(hs) + '%';
        $('#gi').style.background = good ? 'linear-gradient(270deg,#B8F0C0,#4CBF5F)' : '';
        if (good) {
          clearT += dt; coinT += dt; glow = Math.min(1, glow + dt * 2);
          if (coinT >= 1) { coinT = 0; coins++; Snd.coin(); sparks.push({ x: w / 2, y: h * 0.4, vx: 0, vy: -60, t: 1, txt: '+1' }); }
        } else glow = Math.max(0, glow - dt * 1.5);
        if (on && !good && hs < target) { if (Math.random() < dt * 3) puffs.push({ x: w / 2 - 40, y: h * 0.55, vx: -40 - Math.random() * 50, vy: -10 - Math.random() * 20, t: 1.4 }); }
        if (on) {
          $('#bt').textContent = clearT.toFixed(1);
          if (loud) say('בעדינות 🙂 לא צריך חזק – רק צלול', 1400);
          else if (high) say('בצליל הרגיל שלך, לא גבוה 🎵', 1400);
          else if (!good) { badT += dt; if (badT > 2.5) { badT = 0; say(CLAR_TIPS[tipI++ % CLAR_TIPS.length], 2600); } }
          else badT = 0;
        }
        if (ev === 'start') { hideSay(); clearT = 0; voicedT = 0; frames = []; badT = 0; }
        if (ev === 'end') {
          if (v.dur >= 1.5 && frames.length > 10) {
            var m = median(frames), share = voicedT ? clearT / voicedT : 0;
            out.push({ m: m, share: share, clear: clearT }); rep++;
            if (first && rep === 1) { target = Math.max(6, Math.min(22, m)); hud(); say('מצאתי את נקודת הפתיחה שלך 🎯 עכשיו נסי שהמחוג יעבור אותה', 3000); }
            else if (share >= 0.6) { Snd.star(1); coins += 2; say('צלול! ⭐ נשימה, ועוד זמזום', 2200); }
            else say('יפה! נשימה, ועוד אחד – ' + CLAR_TIPS[tipI++ % CLAR_TIPS.length], 3000);
            if (rep >= reps) return finish();
            hud();
          } else if (v.dur > 0.3) say('קצת יותר ארוך – לפחות 2 שניות 🙂', 2000);
          $('#bt').textContent = '0.0';
        }
        // draw: a gem that lights up with clear voice; air puffs escape when breathy
        var bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2A2350'); bg.addColorStop(1, '#4E5E80'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
        var cx = w / 2, cy = h * 0.42, R = 38 + glow * 10 + (on ? Math.sin(now / 120) * 2 : 0);
        if (glow > 0) { var rg = g.createRadialGradient(cx, cy, 5, cx, cy, R * 2.6); rg.addColorStop(0, 'rgba(127,208,238,' + (0.7 * glow) + ')'); rg.addColorStop(1, 'rgba(127,208,238,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); }
        g.fillStyle = glow > 0.1 ? '#7FD0EE' : '#8C89A8'; g.beginPath(); g.moveTo(cx, cy - R); g.lineTo(cx + R * 0.8, cy - R * 0.3); g.lineTo(cx, cy + R); g.lineTo(cx - R * 0.8, cy - R * 0.3); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,' + (0.25 + glow * 0.5) + ')'; g.beginPath(); g.moveTo(cx, cy - R); g.lineTo(cx + R * 0.8, cy - R * 0.3); g.lineTo(cx, cy - R * 0.1); g.lineTo(cx - R * 0.8, cy - R * 0.3); g.closePath(); g.fill();
        if (bud.complete) g.drawImage(bud, cx - 30, h - 72, 60, 60);
        for (var j = puffs.length - 1; j >= 0; j--) { var p = puffs[j]; p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t <= 0) { puffs.splice(j, 1); continue; } if (puffI.complete) { g.globalAlpha = p.t / 1.4 * 0.8; g.drawImage(puffI, p.x - 15, p.y - 10, 30, 20); g.globalAlpha = 1; } }
        for (var s = sparks.length - 1; s >= 0; s--) { var q = sparks[s]; q.t -= dt; q.y += q.vy * dt; if (q.t <= 0) { sparks.splice(s, 1); continue; } g.globalAlpha = q.t; g.fillStyle = '#FFC940'; g.font = '800 18px Rubik'; g.fillText(q.txt, q.x - 10, q.y - 50); g.globalAlpha = 1; }
      });
      function finish() {
        cleanup(); cleanup = null;
        var scored = first ? out.slice(1) : out, avg = scored.length ? scored.reduce(function (a, o) { return a + o.share; }, 0) / scored.length : 0;
        var old = S.clarT;
        if (!first) target += avg >= 0.6 ? 0.5 : avg < 0.25 ? -0.5 : 0;   // slow, gentle adaptation
        S.clarT = Math.max(6, Math.min(22, Math.round(target * 10) / 10));
        var d = day(); d.clar = Math.max(d.clar || 0, Math.round(median(out.map(function (o) { return o.m; })) * 10) / 10); save();
        var body = out.map(function (o, i) { return 'זמזום ' + (i + 1) + ': ' + (first && i === 0 ? 'נקודת פתיחה 🎯' : '<b>' + Math.round(o.share * 100) + '%</b> צלול (' + o.clear.toFixed(1) + ' שניות)' + (o.share >= 0.6 ? ' ⭐' : '')); }).join('<br>') +
          (old && S.clarT > old ? '<br><br>🎯 היעד עלה קצת – הקול שלך נעשה צלול יותר!' : '');
        results(opt, '💎 קול צלול', body, coins, false);
      }
    });
}

/* =========================================================
   4) מד הקול – live loudness + pitch view (also for the clinician)
   ========================================================= */
function meter() {
  var st = S.step;
  show(topbar('📊 מד הקול', true) + '<div class="wrap"><div class="instr">דברי, זמזמי או שירי – ותראי את הקול שלך. הקו הכחול = עוצמה, הסגול = גובה הצליל.</div>' +
    '<div class="gauge" id="gg"><i id="gi"></i>' + [0, 1, 2, 3, 4].map(function (i) { var rel = i * st, p = (rel + 6) / (4 * st + 18) * 100; return '<div class="mk" style="right:' + p + '%"><span>' + (i ? LEVELS[i - 1].icon : 'נוח') + '</span></div>'; }).join('') + '</div>' +
    '<div class="hud"><span id="ml" style="font:400 22px var(--disp)">–</span><span id="mp" class="muted"></span></div>' +
    '<div class="stage"><canvas class="scene" id="cv" style="height:240px"></canvas></div><p class="muted center">טווח הצליל הרגיל שלך: בערך ' + Math.round(S.habit) + ' הרץ</p></div>', function () {
      bindTop();
      var C = canvas($('#cv')), g = C.g, w = C.w, h = C.h, hist = [], N = 300, sm = -100;
      cleanup = loop(function (dt) {
        var r = Mic.read(), rel = r.voiced ? r.v - S.base : -6 - 1;
        sm += (rel - sm) * Math.min(1, dt * 12);
        $('#gi').style.width = Math.max(0, Math.min(100, (sm + 6) / (4 * st + 18) * 100)) + '%';
        var L = 0; for (var i = 1; i <= 4; i++) if (sm >= i * st - 1) L = i;
        $('#ml').textContent = !r.voiced ? '🤫 שקט' : sm > 4 * st + 8 ? '🙉 זה כבר צעקה' : L ? LEVELS[L - 1].icon + ' ' + LEVELS[L - 1].n : '🙂 קול נוח';
        $('#mp').textContent = r.f ? Math.round(r.f) + ' הרץ' : '';
        hist.push({ l: r.voiced ? rel : null, f: r.f || null }); if (hist.length > N) hist.shift();
        g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#EEE8FF'; g.lineWidth = 1; g.fillStyle = '#9A93BF'; g.font = '11px Rubik';
        for (var q = 0; q <= 4; q++) { var yy = h - 20 - (q * st + 6) / (4 * st + 18) * (h - 30); g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke(); g.fillText(q ? LEVELS[q - 1].icon : 'נוח', 4, yy - 3); }
        trace(function (p) { return p.l == null ? null : h - 20 - (p.l + 6) / (4 * st + 18) * (h - 30); }, '#2FA0EA', 3);
        trace(function (p) { return p.f == null ? null : h - 20 - Math.max(0, Math.min(1, (semis(p.f, S.habit) + 12) / 24)) * (h - 30); }, '#7B5CF0', 2);
        function trace(fy, col, lw) {
          g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); var pen = false;
          for (var j = 0; j < hist.length; j++) { var x = w - (hist.length - j) * (w / N), yv = fy(hist[j]); if (yv == null) { pen = false; continue; } if (!pen) { g.moveTo(x, yv); pen = true; } else g.lineTo(x, yv); }
          g.stroke();
        }
      });
    });
}

/* =========================================================
   5) בדיקה בשטח – real-world noise: how far does her voice carry?
   Voice and noise are measured by the same mic, so their difference
   (signal-to-noise ratio) is meaningful even without calibration.
   Distance: voice drops ~6 dB per doubling of distance from 30 cm.
   ========================================================= */
var PLACES = [['cls', '🏫', 'כיתה'], ['chug', '🎨', 'חוג'], ['scouts', '🏕️', 'צופים'], ['break', '🛝', 'הפסקה'], ['home', '🏠', 'בבית'], ['other', '📍', 'מקום אחר']];
var FIELD_PHRASES = ['היי, מה נשמע? מה עשית היום?', 'אפשר לשאול שאלה על השיעור?', 'בואו נשחק ביחד בהפסקה', 'אני רוצה לספר לכם משהו מצחיק', 'מי מגיע איתי לפעולה מחר?'];
var CLEAR_SNR = 6, HEAR_SNR = 0; // dB needed at the listener: clear / just audible
function dist(snr, need) { return Math.max(0, Math.min(10, 0.3 * Math.pow(10, (snr - need) / 20))); }
function fmtD(d) { return d < 0.5 ? 'פחות מחצי מטר' : d >= 8 ? 'יותר מ־8 מטר' : 'בערך ' + d.toFixed(1) + ' מטר'; }
function noiseName(rel) { return rel < -25 ? 'שקט מאוד 🤫' : rel < -15 ? 'שקט 🙂' : rel < -8 ? 'רעש בינוני 🗣️' : rel < -2 ? 'רועש 🔊' : 'רועש מאוד 📢'; }
function placeOf(k) { for (var i = 0; i < PLACES.length; i++) if (PLACES[i][0] === k) return PLACES[i]; return PLACES[5]; }

function field() {
  show(topbar('🏫 בדיקה בשטח', true, 1) + '<div class="wrap"><h2 class="center">איפה את עכשיו?</h2><div class="grid">' +
    PLACES.map(function (p) { return '<button class="tile" data-k="' + p[0] + '" style="--c:#4E5E80"><span class="ic">' + p[1] + '</span><b>' + p[2] + '</b></button>'; }).join('') +
    '</div><p class="muted center">📱 הטלפון כ־30 ס״מ מהפה – כמו בכיול.</p></div>', function () {
      bindTop(function () { howto('field', field); });
      $$('.tile').forEach(function (b) { b.onclick = function () { Snd.tap(); var k = b.dataset.k; withMic(function () { fieldRun(k); }); }; });
    });
}
function fieldRun(place) {
  var P3 = P(FIELD_PHRASES), ph = 'noise', t = 0, nz = [], N = 0, N80 = 0, vt = 0, frames = [], pitches = [], res = {}, idle = 0;
  show(topbar('🏫 בדיקה בשטח', true) + '<div class="wrap"><div class="dots" id="dots"></div><h2 class="center" id="stt"></h2>' +
    '<div class="instr center" id="sti"></div><div class="phrase" id="ph" style="display:none"></div>' +
    '<div class="calib"><div class="ring" id="ring" style="--p:0"><span id="rv">🤫</span></div>' + CHIP + '<p class="muted center" id="sub"></p></div></div>', function () {
      bindTop();
      stage(0);
      cleanup = loop(function (dt) {
        var r = Mic.read();
        if (ph === 'noise') {
          t += dt; nz.push(r.db); ring(t / 4);
          var le = 10 * Math.log10(nz.reduce(function (a, x) { return a + Math.pow(10, x / 10); }, 0) / nz.length);
          $('#sub').textContent = 'הרעש מסביב: ' + noiseName(le - S.base);
          if (t >= 4) {
            N = le; N80 = pctl(nz, 0.8); Mic.nf = N80; Mic.freeze = true;
            if (N - S.base > 2) { $('#sub').textContent = 'רועש מאוד כאן – ננסה בכל זאת 💪'; }
            stage(1);
          }
          return;
        }
        if (ph === 'v1' || ph === 'v2') {
          hearChip(r, true);
          if (r.db > N80 + 4) { vt += dt; idle = 0; frames.push(minusNoise(r.db, N)); if (r.f) pitches.push(r.f); ring(vt / 3); }
          else { idle += dt; }
          if (vt >= 3 || (vt >= 1.5 && idle > 1)) { done(); return; }
          if (vt < 0.3 && idle > 12) { idle = 0; $('#sub').innerHTML = 'לא הצלחתי לשמוע אותך מעל הרעש. קרבי את הטלפון ל־30 ס״מ ונסי שוב 🙂'; }
        }
      });
      function ring(p) { $('#ring').style.setProperty('--p', Math.min(100, p * 100)); }
      function stage(i) {
        $('#dots').innerHTML = [0, 1, 2].map(function (j) { return '<i class="' + (j < i ? 'done' : j === i ? 'cur' : '') + '"></i>'; }).join('');
        ring(0); vt = 0; idle = 0; frames = []; pitches = [];
        if (i === 0) { ph = 'noise'; $('#stt').textContent = 'שלב 1: שקט 🤫'; $('#sti').innerHTML = '<b>אל תדברי</b> – 4 שניות. מודדים את הרעש מסביב.'; $('#rv').textContent = '🤫'; }
        if (i === 1) { ph = 'v1'; Snd.beep(true); $('#stt').textContent = 'שלב 2: קול רגיל 🙂'; $('#sti').innerHTML = 'קראי את המשפט בקול <b>הרגיל</b> שלך – כמו כשאת מדברת עם חברה כאן:'; $('#rv').textContent = '🗣️'; $('#ph').style.display = ''; $('#ph').textContent = P3; $('#sub').textContent = ''; }
        if (i === 2) { ph = 'v2'; Snd.beep(true); $('#stt').textContent = 'שלב 3: קול של כיתה 📣'; $('#sti').innerHTML = 'עכשיו שוב – בקול <b>חזק יותר, אבל נוח</b>. כאילו עונים למורה מול כל הכיתה. בלי לצעוק!'; $('#rv').textContent = '📣'; $('#sub').textContent = ''; }
      }
      function done() {
        var lvl = median(frames.slice().sort(function (a, b) { return a - b; }).slice(Math.floor(frames.length / 2)));
        if (ph === 'v1') { res.v1 = lvl; res.p1 = median(pitches); Snd.correct(); stage(2); }
        else { res.v2 = lvl; res.p2 = median(pitches); ph = 'done'; Snd.correct(); finish(); }
      }
      function finish() {
        cleanup(); cleanup = null; Mic.freeze = false;
        var snr1 = res.v1 - N, snr2 = res.v2 - N;
        var f = { date: today(), place: place, n: +(N - S.base).toFixed(1), v1: +(res.v1 - S.base).toFixed(1), v2: +(res.v2 - S.base).toFixed(1), snr1: +snr1.toFixed(1), snr2: +snr2.toFixed(1),
          d1: +dist(snr1, CLEAR_SNR).toFixed(2), d2: +dist(snr2, CLEAR_SNR).toFixed(2), h2: +dist(snr2, HEAR_SNR).toFixed(2),
          strain: !!(res.p2 && S.habit && semis(res.p2, S.habit) > 5) };
        S.fields.push(f); save(); addCoins(10);
        fieldReport(S.fields.length - 1);
      }
    });
}
function fieldReport(i) {
  var f = S.fields[i], pl = placeOf(f.place), max = 6;
  function mk(d, cls, lab) { return '<div class="dmark ' + cls + '" style="right:' + Math.min(100, d / max * 100) + '%"><span>' + lab + '</span></div>'; }
  var tips = [];
  if (f.d2 < 1) tips.push('ברעש כזה כדאי לעמוד קרוב (עד מטר), לפנות את הפנים אל מי שמדבר איתך, ולהשתמש ב"קול של כיתה".');
  else if (f.d2 < 2) tips.push('בקול של כיתה שומעים אותך בבירור מקרוב. כדי להגיע לכל הקבוצה – ממשיכים להתאמן ב"עד קצה הכיתה" עם רעש.');
  else tips.push('מצוין! בקול של כיתה הקול שלך מגיע רחוק גם ברעש הזה 🎉');
  if (f.v2 - f.v1 < 2) tips.push('הקול של כיתה יצא כמעט כמו הקול הרגיל – נסי לקחת יותר אוויר ולפתוח יותר את הפה.');
  if (f.strain) tips.push('בקול החזק הצליל עלה גבוה – סימן למאמץ בגרון. עדיף קול מלא מהבטן, לא דחיפה מהגרון.');
  if (f.v1 > 3) tips.push('שמת לב? ברעש הזה הקול הרגיל שלך כבר עלה מעצמו – זה טבעי וטוב.');
  show(topbar('🏫 תוצאות הבדיקה', true) + '<div class="wrap"><div class="card center"><div style="font-size:40px">' + pl[1] + '</div><b>' + pl[2] + '</b> · ' + f.date + '<br>הרעש מסביב: <b>' + noiseName(f.n) + '</b></div>' +
    '<div class="card"><h3 style="margin:0 0 8px">עד איפה שומעים אותך בבירור?</h3>' +
    '<div class="drow"><span>🙂 קול רגיל</span><b>' + fmtD(f.d1) + '</b></div><div class="drow"><span>📣 קול של כיתה</span><b>' + fmtD(f.d2) + '</b></div>' +
    '<div class="ruler">' + [0, 1, 2, 3, 4, 5, 6].map(function (m) { return '<i style="right:' + (m / max * 100) + '%"><span>' + m + 'מ׳</span></i>'; }).join('') +
    mk(f.d1, 'm1', '🙂') + mk(f.d2, 'm2', '📣') + '<img src="' + mon(S.buddy) + '" class="me" alt=""></div>' +
    '<p class="muted">זו הערכה: בחדר סגור ההדים עוזרים, אז בפועל שומעים אותך קצת יותר רחוק. מטרה טובה: לפחות 2 מטר בקול של כיתה.</p></div>' +
    '<div class="card">' + tips.map(function (t) { return '<p style="margin:6px 0">💡 ' + t + '</p>'; }).join('') + '</div>' +
    '<div class="row"><button class="btn ghost" id="again">בדיקה נוספת</button><button class="btn big leaf" id="hm">לבית</button></div></div>', function () {
      bindTop(); Snd.win();
      $('#hm').onclick = function () { Snd.tap(); home(); };
      $('#again').onclick = function () { Snd.tap(); field(); };
    });
}

/* =========================================================
   6) בדיקת מצב – guided voice check-up -> plain-language report
   ========================================================= */
var CHECK_STEPS = [
  { k: 'noise', t: 'שקט בחדר 🤫', i: '<b>אל תדברי</b> – בודקים כמה שקט בחדר.' },
  { k: 'aa', t: '"אהההה" רגיל', i: 'אמרי <b>"אהההה"</b> בקול רגיל ונוח, עד שהעיגול מתמלא (4 שניות).' },
  { k: 'mpt', t: '"אהההה" ארוך 🌬️', i: 'לחצי "מוכנה". בזמן הספירה – נשימה עמוקה. ב"עכשיו!" – <b>"אהההה"</b> רגוע, כמה שיותר זמן.', tries: 2 },
  { k: 's', t: '"סססס" ארוך 🐍', i: 'כמו נחש: לחצי "מוכנה", נשימה עמוקה, וב"עכשיו!" – <b>"סססס"</b> ארוך ושקט, כמה שיותר זמן.', tries: 1 },
  { k: 'z', t: '"זזזז" ארוך 🐝', i: 'כמו דבורה: אותו דבר עם <b>"זזזז"</b> – כמה שיותר זמן.', tries: 1 },
  { k: 'call', t: 'קריאה "היי!" 📣', i: 'לחצי "מוכנה" וקראי <b>"היי!"</b> כאילו קוראת לחברה בצד השני של החצר – חזק, אבל <b>בלי לצעוק</b>. פעמיים.', tries: 2 }
];
function checkup() {
  withMic(function () {
    var R = { tries: {} }, si = 0, ph = 'auto', t = 0, nz = [], aa = { vt: 0, v: [], f: [], c: [], h: [], n: 0 }, v = null, cnt = 0, waitT = 0, calls = [];
    show(topbar('🩺 בדיקת מצב', true, 1) + '<div class="wrap"><div class="dots" id="dots"></div><h2 class="center" id="stt"></h2><div class="instr center" id="sti"></div>' +
      '<div class="calib"><div class="ring" id="ring" style="--p:0"><span id="rv"></span></div>' + CHIP + '<div class="say hide" id="say" style="position:static;transform:none"></div>' +
      '<button class="btn big" id="go" style="display:none">מוכנה! 🌬️</button></div></div>', function () {
        bindTop(function () { howto('check', checkup); });
        stage(0);
        $('#go').onclick = function () {
          Snd.tap(); this.style.display = 'none';
          if (CHECK_STEPS[si].k === 'call') { ph = 'wait'; waitT = 0; v = new Voice(300); say('קראי "היי!" 📣'); return; }
          ph = 'count'; cnt = 3; tick();
        };
        function tick() {
          if (ph !== 'count') return;
          if (cnt > 0) { Snd.beep(false); say(cnt === 3 ? 'שאיפה עמוקה… 3' : String(cnt)); $('#rv').textContent = cnt; cnt--; setTimeout(tick, 900); }
          else { Snd.beep(true); ph = 'wait'; waitT = -0.35; v = new Voice(450); say('עכשיו! 🗣️'); $('#rv').textContent = '0.0'; }
        }
        cleanup = loop(function (dt, now) {
          var r = Mic.read(), st = CHECK_STEPS[si]; hearChip(r);
          if (st.k === 'noise') {
            t += dt; nz.push(r.db); ring(t / 2.5);
            if (t >= 2.5) { R.noise = median(nz); Mic.nf = Math.max(pctl(nz, 0.8), S.noise); Mic.freeze = true; R.noisy = R.noise - S.noise > 10; if (R.noisy) toast('החדר רועש מהרגיל – התוצאות יהיו פחות מדויקות'); next(); }
            return;
          }
          if (st.k === 'aa') {
            if (r.voiced) {
              aa.vt += dt; aa.n++; ring(aa.vt / 4);
              if (aa.vt > 0.4) { aa.v.push(r.v); if (r.h != null) aa.h.push(r.h); if (r.f) aa.f.push(r.f); if (r.f && aa.n % 3 === 0) aa.c.push(Mic.cpp()); }
              if (aa.vt >= 4) {
                var pm = median(aa.f);
                R.aaLvl = median(aa.v) - S.base; R.pitch = pm; R.pitchSd = pm ? sd(aa.f.map(function (x) { return semis(x, pm); })) : null; R.cpp = aa.c.length ? median(aa.c) : null; R.hnr = aa.h.length ? median(aa.h) : null;
                Snd.correct(); next();
              }
            }
            return;
          }
          if (ph === 'wait' || ph === 'run') {
            var on = st.k === 's' ? r.db > Mic.nf + 7 : r.voiced;
            if (st.k === 'call') {
              waitT += dt;
              var ev = v.update(r, now);
              if (ev === 'end' && v.dur >= 0.2) {
                var f0 = v.pitch(); calls.push({ l: v.level() - S.base, s: f0 && S.habit ? semis(f0, S.habit) : 0 });
                Snd.correct(); ring(calls.length / 2);
                if (calls.length >= 2) { R.call = Math.max.apply(null, calls.map(function (c) { return c.l; })); R.callSemis = Math.max.apply(null, calls.map(function (c) { return c.s; })); next(); }
                else say('יפה! עוד פעם "היי!" 📣');
              }
              return;
            }
            if (ph === 'wait') {
              waitT += dt;
              if (waitT > 0 && v.update(r, now, on) === 'start') { ph = 'run'; }
              if (waitT > 8) { ph = 'idle'; say('לא שמעתי… ננסה שוב? 🙂', 2000); $('#go').style.display = ''; }
              return;
            }
            var e2 = v.update(r, now, on), held = v.active ? v.held(now) : v.dur;
            $('#rv').textContent = held.toFixed(1);
            if (e2 === 'end') {
              ph = 'idle';
              if (v.dur < 1) { say('היה קצר מדי – ננסה שוב 🙂', 2000); $('#go').style.display = ''; return; }
              (R.tries[st.k] = R.tries[st.k] || []).push(v.dur); Snd.correct();
              if (R.tries[st.k].length >= st.tries) { R[st.k] = Math.max.apply(null, R.tries[st.k]); setTimeout(next, 900); }
              else { say(v.dur.toFixed(1) + ' שניות! נחי רגע, ועוד ניסיון 🌬️', 2500); $('#go').style.display = ''; }
            }
          }
        });
        function ring(p) { $('#ring').style.setProperty('--p', Math.min(100, p * 100)); }
        function next() { si++; if (si >= CHECK_STEPS.length) return finish(); stage(si); }
        function stage(i) {
          var st = CHECK_STEPS[i]; ring(0); hideSay();
          $('#dots').innerHTML = CHECK_STEPS.map(function (_, j) { return '<i class="' + (j < i ? 'done' : j === i ? 'cur' : '') + '"></i>'; }).join('');
          $('#stt').textContent = 'שלב ' + (i + 1) + ' מתוך ' + CHECK_STEPS.length + ': ' + st.t; $('#sti').innerHTML = st.i;
          $('#rv').textContent = st.k === 'noise' ? '🤫' : st.k === 'aa' ? '🗣️' : '▶';
          if (st.k === 'noise') { ph = 'auto'; t = 0; }
          else if (st.k === 'aa') { ph = 'auto'; Snd.beep(true); }
          else { ph = 'idle'; $('#go').style.display = ''; $('#go').textContent = st.k === 'call' ? 'מוכנה! 📣' : 'מוכנה! 🌬️'; }
        }
        function finish() {
          cleanup(); cleanup = null; Mic.freeze = false; Mic.stop();
          var c = { date: today(), noisy: !!R.noisy, aaLvl: rnd(R.aaLvl), pitch: R.pitch ? Math.round(R.pitch) : null, pitchSd: rnd(R.pitchSd, 2), cpp: rnd(R.cpp), hnr: rnd(R.hnr),
            mpt: rnd(R.mpt), s: rnd(R.s), z: rnd(R.z), sz: R.s && R.z ? rnd(R.s / R.z, 2) : null, call: rnd(R.call), callSemis: rnd(R.callSemis) };
          if (c.mpt > (S.mptBest || 0)) S.mptBest = c.mpt;
          S.checks.push(c); save(); addCoins(20);
          report(S.checks.length - 1, true);
        }
      });
  });
}
function rnd(x, d) { return x == null || !isFinite(x) ? null : +x.toFixed(d == null ? 1 : d); }

/* turn the numbers into traffic lights + plain words */
function assess(i) {
  var c = S.checks[i], prev = i > 0 ? S.checks[i - 1] : null, first = S.checks[0], items = [];
  function tr(k) { if (!prev || prev[k] == null || c[k] == null) return ''; var d = c[k] - prev[k]; return Math.abs(d) < 0.05 * Math.abs(prev[k] || 1) ? ' <span class="tr">＝</span>' : d > 0 ? ' <span class="tr up">▲</span>' : ' <span class="tr dn">▼</span>'; }
  if (c.mpt != null) items.push({ k: 'mpt', ic: '🌬️', t: 'אורך נשימה', val: c.mpt + ' שניות' + tr('mpt'), lvl: c.mpt >= 12 ? 'g' : c.mpt >= 8 ? 'y' : 'o',
    msg: c.mpt >= 12 ? 'מצוין! יש לך מספיק אוויר למשפטים ארוכים.' : c.mpt >= 8 ? 'סביר. עם תרגול הנשימה תוכלי להחזיק יותר זמן.' : 'קצר יחסית – הקול "נגמר" מהר. תרגול נשימה ארוכה יעזור.' });
  if (c.sz != null) items.push({ k: 'sz', ic: '🐍', t: 'סגירת מיתרי הקול (ס/ז)', val: c.sz + tr('sz'), lvl: c.sz <= 1.2 ? 'g' : c.sz <= 1.5 ? 'y' : 'o',
    msg: c.sz <= 1.2 ? 'המיתרים נסגרים יפה כשאת מדברת.' : c.sz <= 1.5 ? 'גבולי – קצת אוויר בורח בזמן הקול. זמזום וקשית עוזרים.' : 'נראה שאוויר בורח בין המיתרים בזמן קול (זה מתאים לצלקת). זמזום וקשית הם התרגיל הכי טוב לזה.' });
  if (c.hnr != null) {
    var lowSz = c.sz != null && c.sz > 1.5;
    items.push({ k: 'air', ic: '💨', t: 'אוויר בקול', val: (c.hnr >= 15 ? 'מעט אוויר' : c.hnr >= 10 ? 'קצת אוויר' : 'הרבה אוויר') + tr('hnr'), lvl: c.hnr >= 15 ? 'g' : c.hnr >= 10 ? 'y' : 'o',
      msg: (c.hnr >= 15 ? 'רוב הקול הוא צליל נקי – מעט אוויר בורח.' : c.hnr >= 10 ? 'יש קצת "אוויר" ברקע של הקול. תרגול "קול צלול" יעזור.' : 'הרבה אוויר נשמע בקול – כנראה המיתרים לא נסגרים עד הסוף.' + (lowSz ? ' גם בדיקת ס/ז מראה את זה.' : '') + ' "קול צלול" וזמזום הם התרגילים לזה – בלי ללחוץ בגרון.') });
  }
  if (c.cpp != null) {
    var dC = first && first !== c && first.cpp != null ? c.cpp - first.cpp : null;
    items.push({ k: 'cpp', ic: '✨', t: 'בהירות הקול', val: c.cpp + tr('cpp'), lvl: dC == null ? 'n' : dC >= 1 ? 'g' : dC <= -1.5 ? 'o' : 'n',
      msg: dC == null ? 'נקודת התחלה. מהבדיקה הבאה נראה אם הקול נעשה פחות צרוד.' : dC >= 1 ? 'הקול בהיר יותר מאשר בבדיקה הראשונה – פחות צרידות ✨' : dC <= -1.5 ? 'פחות בהיר מבבדיקה הראשונה. אולי הקול עייף היום? מנוחה ומים.' : 'דומה לבדיקה הראשונה.' });
  }
  if (c.pitchSd != null) items.push({ k: 'sd', ic: '🎵', t: 'יציבות הצליל', val: c.pitchSd < 0.6 ? 'יציב' : c.pitchSd < 1.2 ? 'קצת רועד' : 'לא יציב', lvl: c.pitchSd < 0.6 ? 'g' : c.pitchSd < 1.2 ? 'y' : 'o',
    msg: c.pitchSd < 0.6 ? 'הצליל נשאר יציב לאורך "אהההה".' : 'הצליל קצת "רועד". זמזום רך וארוך עוזר לייצב.' });
  if (c.call != null) items.push({ k: 'call', ic: '📣', t: 'רזרבת עוצמה', val: '+' + Math.max(0, c.call).toFixed(0) + ' dB' + tr('call'), lvl: c.call >= 10 ? 'g' : c.call >= 5 ? 'y' : 'o',
    msg: (c.call >= 10 ? 'כשצריך, את יודעת להגביר הרבה מעל הקול הרגיל.' : c.call >= 5 ? 'את מגבירה קצת – יש עוד מקום לגדול.' : 'הקול החזק כמעט כמו הקול הרגיל. "עד קצה הכיתה" נועד בדיוק לזה.') +
      (c.callSemis > 6 ? ' ⚠️ בקריאה הצליל קפץ גבוה – סימן למאמץ בגרון.' : '') });
  var lastF = S.fields.length ? S.fields[S.fields.length - 1] : null;
  items.push(lastF ? { k: 'noise', ic: '🏫', t: 'ברעש (' + placeOf(lastF.place)[2] + ')', val: fmtD(lastF.d2), lvl: lastF.d2 >= 2 ? 'g' : lastF.d2 >= 1 ? 'y' : 'o',
    msg: 'בבדיקה בשטח האחרונה, בקול של כיתה שמעו אותך בבירור ' + fmtD(lastF.d2) + '.' } : { k: 'noise', ic: '🏫', t: 'ברעש', val: '–', lvl: 'n', msg: 'עוד לא עשית בדיקה בשטח. נסי בכיתה או בחוג!' });
  var bad = items.filter(function (x) { return x.lvl === 'o'; }).length, mid = items.filter(function (x) { return x.lvl === 'y'; }).length;
  var head = bad === 0 && mid <= 1 ? ['😀', 'הקול שלך במצב טוב!'] : bad <= 2 ? ['🙂', 'יש הרבה דברים טובים – ויש על מה לעבוד'] : ['💪', 'יש לנו תוכנית אימון בשבילך'];
  var REC = { mpt: '🌬️ הנשימה הארוכה', air: '💎 קול צלול', sz: '🎈 בלון הזמזום (עם קשית)', sd: '🎈 בלון הזמזום', call: '📣 עד קצה הכיתה', noise: '📣 עד קצה הכיתה – עם רעש', cpp: '💧 מנוחה, מים וחימום עדין' };
  var focus = []; items.forEach(function (x) { if ((x.lvl === 'o' || x.lvl === 'y') && REC[x.k] && focus.indexOf(REC[x.k]) < 0) focus.push(REC[x.k]); });
  var warn = prev && c.mpt != null && prev.mpt && c.mpt < prev.mpt * 0.75 && c.cpp != null && prev.cpp != null && c.cpp < prev.cpp - 1.5;
  return { c: c, items: items, head: head, focus: focus, warn: warn };
}
function report(i, fresh) {
  var A = assess(i), c = A.c, LV = { g: 'טוב', y: 'בדרך', o: 'לחזק', n: '' };
  show(topbar('🩺 מצב הקול שלי', true) + '<div class="wrap">' +
    '<div class="hero"><img class="bob" src="' + mon(S.buddy) + '" alt=""><div class="bubble"><div style="font-size:30px">' + A.head[0] + '</div><b>' + A.head[1] + '</b><br><span class="muted">בדיקה מתאריך ' + c.date + (c.noisy ? ' · ⚠️ היה רעש בחדר' : '') + '</span></div></div>' +
    A.items.map(function (x) { return '<div class="mcard ' + x.lvl + '"><span class="mic">' + x.ic + '</span><div><b>' + x.t + '</b> ' + (LV[x.lvl] ? '<span class="lv">' + LV[x.lvl] + '</span>' : '') + '<div class="mval">' + x.val + '</div><div class="mmsg">' + x.msg + '</div></div></div>'; }).join('') +
    (A.focus.length ? '<div class="card"><b>🎯 על מה כדאי להתאמן השבוע:</b><ul style="margin:8px 0 0;padding-inline-start:20px">' + A.focus.map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul></div>' : '') +
    '<details class="card note"><summary><b>להורים ולקלינאית</b></summary>' +
    (A.warn ? '<p>⚠️ <b>ירידה ניכרת</b> באורך הנשימה ובבהירות הקול מאז הבדיקה הקודמת. אם זה חוזר בבדיקה נוספת – כדאי לפנות לקלינאית / רופא אא"ג.</p>' : '') +
    '<table class="raw">' + [['MPT (שניות)', c.mpt], ['/s/ (שניות)', c.s], ['/z/ (שניות)', c.z], ['יחס s/z', c.sz], ['CPP (יחידות האפליקציה)', c.cpp], ['HNR (dB, יחידות האפליקציה)', c.hnr], ['גובה צליל (Hz)', c.pitch], ['סטיית צליל (טונים)', c.pitchSd], ['קריאה מעל הנוח (dB)', c.call], ['קפיצת צליל בקריאה (טונים)', c.callSemis]]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + (r[1] == null ? '–' : r[1]) + '</td></tr>'; }).join('') + '</table>' +
    '<p class="muted">הערכה של אפליקציה עם מיקרופון טלפון – לא אבחון. CPP ו־HNR מחושבים בשיטה שונה מתוכנות קליניות, ולכן חשובה המגמה לאורך זמן ולא הערך הבודד. ספי ה"רמזור" מבוססים על נורמות כלליות לילדים ומבוגרים.</p></details>' +
    '<div class="row">' + (fresh ? '' : '<button class="btn ghost" id="nw">🩺 בדיקה חדשה</button>') + '<button class="btn big leaf" id="hm">' + (fresh ? 'יופי! לבית ➜' : 'לבית') + '</button></div></div>', function () {
      bindTop(); if (fresh) { Snd.win(); confetti(); }
      var nw = $('#nw'); if (nw) nw.onclick = function () { Snd.tap(); begin('check', checkup); };
      $('#hm').onclick = function () { Snd.tap(); home(); };
    });
}
/* home card: latest status, nudges a new check after a week */
function statusCard() {
  if (!S.checks.length) return '<button class="stcard" id="stCard"><span class="ic">🩺</span><span><b>מה מצב הקול שלי?</b>עשי בדיקת מצב ראשונה (3 דקות) וקבלי דוח 📋</span></button>';
  var i = S.checks.length - 1, A = assess(i), days = Math.round((new Date(today()) - new Date(A.c.date)) / 864e5);
  return '<button class="stcard" id="stCard"><span class="ic">' + A.head[0] + '</span><span><b>' + A.head[1] + '</b>' +
    (days >= 7 ? '⏰ עברו ' + days + ' ימים – הגיע הזמן לבדיקת מצב חדשה!' : 'הבדיקה האחרונה: ' + (days === 0 ? 'היום' : 'לפני ' + days + ' ימים') + ' · לחצי לדוח') + '</span></button>';
}

/* ---------------- progress ---------------- */
function progress() {
  var keys = Object.keys(S.days).sort(), last = keys.slice(-21);
  var mpt = last.filter(function (k) { return S.days[k].mpt; }).map(function (k) { return { x: k, y: S.days[k].mpt }; });
  var lad = last.filter(function (k) { return S.days[k].ladder; }).map(function (k) { return { x: k, y: S.days[k].ladder }; });
  var cal = '', now = new Date();
  for (var i = 27; i >= 0; i--) { var d = new Date(now); d.setDate(now.getDate() - i); var t = today(d), on = S.days[t] && S.days[t].done; cal += '<i class="' + (on ? 'on' : '') + '" title="' + t + '">' + d.getDate() + '</i>'; }
  var trained = keys.filter(function (k) { return S.days[k].done; }).length;
  show(topbar('📈 ההתקדמות שלי', true) + '<div class="wrap">' +
    '<div class="stats"><div class="stat"><b>' + trained + '</b><span>ימי אימון</span></div><div class="stat"><b>' + (S.mptBest ? S.mptBest.toFixed(1) : '–') + '</b><span>שיא נשימה</span></div><div class="stat"><b>' + (S.ladderMax ? LEVELS[S.ladderMax - 1].icon : '–') + '</b><span>רמת קול שיא</span></div></div>' +
    '<div class="chart"><h3>🌬️ הנשימה הארוכה (שניות)</h3>' + lineChart(mpt, '#4CBF5F', false) + '</div>' +
    '<div class="chart"><h3>📣 רמת הקול שהגעת אליה</h3>' + lineChart(lad, '#FF9F1C', true) + '</div>' +
    '<div class="chart"><h3>💎 קול צלול (HNR, יותר = פחות אוויר)</h3>' + lineChart(last.filter(function (k) { return S.days[k].clar; }).map(function (k) { return { x: k, y: S.days[k].clar }; }), '#3FB8C9', false) + '</div>' +
    '<div class="chart"><h3>✨ בהירות הקול (בדיקות מצב)</h3>' + lineChart(S.checks.filter(function (c) { return c.cpp != null; }).map(function (c) { return { x: c.date, y: c.cpp }; }), '#2FA0EA', false) +
    (S.checks.length ? '<div class="row" style="margin-top:6px">' + S.checks.slice(-6).map(function (c, j, arr) { var idx = S.checks.length - arr.length + j; return '<button class="btn ghost sm" data-rep="' + idx + '">🩺 ' + c.date.slice(8) + '/' + c.date.slice(5, 7) + '</button>'; }).join('') + '</div>' : '') + '</div>' +
    '<div class="chart"><h3>🏫 בדיקות בשטח – שומעים אותי בבירור עד…</h3>' + (S.fields.length ? S.fields.slice(-6).reverse().map(function (f, j) { var pl = placeOf(f.place); return '<button class="frow" data-f="' + (S.fields.length - 1 - j) + '"><span>' + pl[1] + ' ' + pl[2] + ' · ' + f.date.slice(8) + '/' + f.date.slice(5, 7) + '</span><b>📣 ' + fmtD(f.d2) + '</b></button>'; }).join('') : '<p class="muted">עוד אין בדיקות בשטח. נסי בכיתה או בחוג 🙂</p>') + '</div>' +
    '<div class="chart"><h3>📅 28 הימים האחרונים</h3><div class="cal">' + cal + '</div></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn ghost sm" id="csv">⬇️ ייצוא נתונים לקלינאית (CSV)</button></div></div>', function () {
      bindTop(); $('#csv').onclick = exportCSV;
      $$('[data-rep]').forEach(function (b) { b.onclick = function () { Snd.tap(); report(+b.dataset.rep); }; });
      $$('[data-f]').forEach(function (b) { b.onclick = function () { Snd.tap(); fieldReport(+b.dataset.f); }; });
    });
}
function lineChart(pts, col, isLevel) {
  if (pts.length < 2) return '<p class="muted">אחרי שני ימי אימון יופיע כאן גרף 🙂</p>';
  var W = 600, H = 190, pl = 34, pr = 12, pt = 14, pb = 28;
  var maxY = isLevel ? 4 : Math.max(5, Math.ceil(Math.max.apply(null, pts.map(function (p) { return p.y; })) / 5) * 5);
  function X(i) { return pl + (W - pl - pr) * (pts.length === 1 ? .5 : i / (pts.length - 1)); }
  function Y(v) { return H - pb - (H - pt - pb) * v / maxY; }
  var s = '<svg viewBox="0 0 ' + W + ' ' + H + '">';
  var ticks = isLevel ? [1, 2, 3, 4] : [0, maxY / 2, maxY];
  ticks.forEach(function (tk) { s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(tk) + '" y2="' + Y(tk) + '" stroke="#EEE8FF"/><text x="' + (pl - 6) + '" y="' + (Y(tk) + 4) + '" font-size="12" text-anchor="end" fill="#625C85">' + (isLevel ? LEVELS[tk - 1].icon : tk) + '</text>'; });
  s += '<polyline fill="none" stroke="' + col + '" stroke-width="3" stroke-linejoin="round" points="' + pts.map(function (p, i) { return X(i) + ',' + Y(p.y); }).join(' ') + '"/>';
  pts.forEach(function (p, i) {
    s += '<circle cx="' + X(i) + '" cy="' + Y(p.y) + '" r="5" fill="' + col + '"/>';
    if (i === 0 || i === pts.length - 1 || pts.length <= 8) s += '<text x="' + X(i) + '" y="' + (H - 8) + '" font-size="11" text-anchor="middle" fill="#625C85">' + p.x.slice(8) + '/' + p.x.slice(5, 7) + '</text>';
  });
  return s + '</svg>';
}
function exportCSV() {
  var rows = [['date', 'mpt_best_sec', 'hum_best_sec', 'loudness_level_max', 'loudness_ok', 'loudness_tries', 'clarity_hnr_dB', 'fatigue_before_0to4', 'fatigue_after_0to4', 'mic_minutes', 'daily_done']];
  Object.keys(S.days).sort().forEach(function (k) {
    var d = S.days[k];
    rows.push([k, d.mpt ? d.mpt.toFixed(1) : '', d.balloon ? d.balloon.toFixed(1) : '', d.ladder || '', d.ladOk || '', d.ladTry || '', d.clar || '', d.fatB != null ? d.fatB : '', d.fatA != null ? d.fatA : '', S.micDay[k] ? (S.micDay[k] / 60).toFixed(1) : '', d.done ? 1 : 0]);
  });
  rows.push([]); rows.push(['# voice check-ups']); rows.push(['date', 'mpt_sec', 's_sec', 'z_sec', 's_z_ratio', 'cpp_app_units', 'hnr_app_dB', 'pitch_Hz', 'pitch_sd_semitones', 'call_above_comfort_dB', 'call_pitch_jump_semitones', 'room_noisy']);
  S.checks.forEach(function (c) { rows.push([c.date, c.mpt, c.s, c.z, c.sz, c.cpp, c.hnr, c.pitch, c.pitchSd, c.call, c.callSemis, c.noisy ? 1 : 0].map(function (x) { return x == null ? '' : x; })); });
  rows.push([]); rows.push(['# field checks (dB relative to comfortable voice; distance in m = estimate for SNR>=6dB)']); rows.push(['date', 'place', 'noise_rel_dB', 'normal_voice_rel_dB', 'class_voice_rel_dB', 'snr_normal_dB', 'snr_class_dB', 'clear_dist_normal_m', 'clear_dist_class_m', 'strain']);
  S.fields.forEach(function (f) { rows.push([f.date, f.place, f.n, f.v1, f.v2, f.snr1, f.snr2, f.d1, f.d2, f.strain ? 1 : 0]); });
  var meta = '# baseline_dBFS=' + (S.base || 0).toFixed(1) + ' noise_dBFS=' + S.noise.toFixed(1) + ' habitual_pitch_Hz=' + Math.round(S.habit) + ' level_step_dB=' + S.step + ' calibrated=' + S.calDay + '\n';
  var blob = new Blob(['﻿' + meta + rows.map(function (r) { return r.join(','); }).join('\n')], { type: 'text/csv' });
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'voice-progress-' + today() + '.csv'; a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
}

/* ---------------- buddies shop ---------------- */
function shop() {
  var h = topbar('🐾 החברים שלי', true) + '<div class="wrap"><p class="center">אספי מטבעות באימונים ופתחי חברים חדשים! לחצי על חבר כדי שיתאמן איתך.</p><div class="buddies">';
  Object.keys(MONS).forEach(function (k) {
    var own = S.owned.indexOf(k) >= 0, price = PRICES[k] || 100;
    h += '<button class="buddy' + (own ? '' : ' locked') + (S.buddy === k ? ' sel' : '') + '" data-k="' + k + '"><img class="m" src="' + mon(k) + '" alt=""><span>' + (own ? MONS[k].name : '???') + '</span>' +
      (own ? (S.buddy === k ? '<span class="muted">✓ איתך</span>' : '') : '<span class="price"><img src="' + IMG.coin + '" alt="">' + price + '</span>') + '</button>';
  });
  show(h + '</div></div>', function () {
    bindTop();
    $$('.buddy').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.k, price = PRICES[k] || 100;
        if (S.owned.indexOf(k) >= 0) { S.buddy = k; save(); Snd.correct(); return shop(); }
        if (S.coins < price) { Snd.soft(); b.classList.add('shake'); setTimeout(function () { b.classList.remove('shake'); }, 400); return toast('חסרים עוד ' + (price - S.coins) + ' מטבעות 🙂'); }
        S.coins -= price; S.owned.push(k); S.buddy = k; save(); Snd.win(); confetti(); toast('🎉 ' + MONS[k].name + ' הצטרף/ה אלייך!'); shop();
      };
    });
  });
}

/* ---------------- settings / parents ---------------- */
function settings() {
  show(topbar('⚙️ הגדרות', true) + '<div class="wrap"><div class="card">' +
    '<div class="set"><span>שם</span><input class="name" id="nm" style="max-width:180px;font-size:16px;padding:6px 10px" value="' + esc(S.name) + '"></div>' +
    '<div class="set"><span>כיול קול <span class="muted">(אחרון: ' + (S.calDay || '–') + ')</span></span><button class="btn sm" id="cal">כיול מחדש</button></div>' +
    '<div class="set"><span>קפיצה בין רמות עוצמה<br><span class="muted">כמה dB מעל הקול הנוח כל רמה</span></span><select id="st">' + [2, 3, 4].map(function (x) { return '<option' + (S.step === x ? ' selected' : '') + ' value="' + x + '">' + x + ' dB</option>'; }).join('') + '</select></div>' +
    '<div class="set"><span>מגבלת זמן מיקרופון ביום</span><select id="lm">' + [10, 15, 20, 30].map(function (x) { return '<option' + (S.limitMin === x ? ' selected' : '') + ' value="' + x + '">' + x + ' דקות</option>'; }).join('') + '</select></div>' +
    '<div class="set"><span>רמת פתיחה ב"עד קצה הכיתה"</span><select id="ll">' + LEVELS.map(function (L, i) { return '<option' + (S.ladderLevel === i + 1 ? ' selected' : '') + ' value="' + (i + 1) + '">' + L.n + '</option>'; }).join('') + '</select></div>' +
    '</div><div class="card note"><b>להורים ולקלינאית:</b><br>• העוצמה נמדדת <b>יחסית</b> לקול הנוח שנמדד בכיול (מיקרופון של טלפון אינו מכויל ל־dB SPL). חשוב לשמור על מרחק קבוע מהטלפון.<br>' +
    '• "עד קצה הכיתה" לא נותן ניקוד על קול חזק מדי (מעל הרמה העליונה) או כשגובה הצליל קופץ ביותר מ־5 טונים מעל הרגיל – סימן אפשרי למאמץ.<br>' +
    '• אם הילדה מדווחת על עייפות קול, האימון היומי מתקצר לחימום בלבד.<br>• הנתונים נשמרים רק במכשיר. ייצוא CSV נמצא במסך "ההתקדמות שלי".</div>' +
    '<p class="foot"><a href="#" id="rs">איפוס כל ההתקדמות</a></p></div>', function () {
      bindTop();
      $('#nm').onchange = function () { S.name = this.value.trim(); save(); };
      $('#st').onchange = function () { S.step = +this.value; save(); };
      $('#lm').onchange = function () { S.limitMin = +this.value; save(); };
      $('#ll').onchange = function () { S.ladderLevel = +this.value; save(); };
      $('#cal').onclick = function () { calibrate(settings); };
      $('#rs').onclick = function (e) { e.preventDefault(); if (confirm('למחוק את כל ההתקדמות, המטבעות והחברים? אי אפשר לבטל.')) { localStorage.removeItem(KEY); S = load(); intro(); } };
    });
}

/* ---------------- boot ---------------- */
root = document.getElementById('app');
home();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () { });
