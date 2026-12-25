// エンディングの音。録音したファイルは使わず、ブラウザの中で音を作る（file:// で開いても鳴る。読みこみ待ちも無い）。楽譜は ending-score.js。
//
// 決まり:
//   - 音は、指で1回さわるまで鳴らせない（ブラウザの決まり）。iPad では、指を動かさないタップの、離した瞬間（touchend・click）でしか起こせない。
//     船をタップすると、地図の canvas はその場で捨てられ、touchend がここまで届かない。つなを引く指は動くので、タップに数えられない。
//     それで、タイトル画面や地図の、はじめのタップで音を起こしておき（unlock）、同じ AudioContext をエンディングで使い回す
//   - iPad の消音モードでは、ここで作る音は、そのままでは鳴らない（動画や音楽は鳴る）。エンディングのあいだだけ、動画や音楽と同じ扱いにする（session）
//   - 画面の時計に合わせて、少し先（AHEAD 秒）までの音だけを予約する。画面が止まれば、音も止まる
//   - 音が作れないブラウザでも、エンディングは止めない
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const score = Euclid.endingScore;
  const AHEAD = 0.14, LATE = 0.12; // 予約する先の長さと、おくれても鳴らす長さ（秒）
  const hz = function (n) { return 440 * Math.pow(2, (n - 69) / 12); };

  // ---- 音の部品。ac: AudioContext、dry: そのままの出口、wet: ひびきの入口 ----

  function makeVoices(ac, dry, wet) {
    const noise = (function () {
      const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
      let s = 12345;
      for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; }
      return b;
    })();

    // 出口。send: ひびきへ送る割合、pan: 左右
    function outlet(send, pan) {
      const g = ac.createGain();
      let o = g;
      if (pan && ac.createStereoPanner) { o = ac.createStereoPanner(); o.pan.value = pan; g.connect(o); }
      o.connect(dry);
      if (send) { const s = ac.createGain(); s.gain.value = send; o.connect(s); s.connect(wet); }
      return g;
    }
    // 音の大きさ: a 秒で上がり、h 秒のばして、r 秒で消える
    function shape(p, t, peak, a, h, r) {
      p.setValueAtTime(0.0001, t);
      p.linearRampToValueAtTime(peak, t + a);
      p.setValueAtTime(peak, t + a + h);
      p.exponentialRampToValueAtTime(0.0001, t + a + h + r);
      return t + a + h + r + 0.02;
    }
    function osc(type, f, t, end, to, cents) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (cents) o.detune.value = cents;
      o.connect(to);
      o.start(t);
      o.stop(end);
      return o;
    }
    function gain(to) { const g = ac.createGain(); g.connect(to); return g; }
    function filter(type, f, q, to) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
    function hiss(t, end, to) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(t, (t * 7.3) % 1.9); s.stop(end); }
    // だんだん消える、ひとつの音
    function ping(type, f, t, peak, r, to) { const g = gain(to), end = shape(g.gain, t, peak, 0.003, 0, r); return osc(type, f, t, end, g); }
    function puff(t, peak, a, r, type, f, q, to) { const g = gain(to), end = shape(g.gain, t, peak, a, 0, r), b = filter(type, f, q, g); hiss(t, end, b); return b; }

    const V = {
      bell: function (t, e) { const o = outlet(0.5, 0), f = hz(e.n); ping('sine', f, t, 0.3 * e.g, 0.9 + e.d * 0.5, o); ping('sine', f * 2.76, t, 0.1 * e.g, 0.35, o); ping('sine', f * 5.4, t, 0.045 * e.g, 0.14, o); },
      box: function (t, e) { const o = outlet(0.55, 0), f = hz(e.n); ping('sine', f, t, 0.3 * e.g, 0.8 + e.d * 0.4, o); ping('sine', f * 3.01, t, 0.07 * e.g, 0.3, o); ping('triangle', f * 6.1, t, 0.03 * e.g, 0.06, o); },
      marimba: function (t, e) { const o = outlet(0.22, -0.1), f = hz(e.n); ping('sine', f, t, 0.42 * e.g, 0.32, o); ping('sine', f * 3.93, t, 0.13 * e.g, 0.07, o); },
      harp: function (t, e) { const o = outlet(0.45, 0.15), b = filter('lowpass', Math.min(9000, hz(e.n) * 5), 0.5, o); ping('triangle', hz(e.n), t, 0.34 * e.g, 0.75, b); },
      flute: function (t, e) {
        const o = outlet(0.4, 0.2), g = gain(o), end = shape(g.gain, t, 0.28 * e.g, 0.045, Math.max(0.02, e.d - 0.1), 0.12), f = hz(e.n);
        const a = osc('sine', f, t, end, g), h = gain(g); h.gain.value = 0.22;
        const b = osc('triangle', f * 2, t, end, h), lfo = ac.createOscillator(), depth = ac.createGain();
        lfo.frequency.value = 5.4; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(14, t + 0.25);
        lfo.connect(depth); depth.connect(a.detune); depth.connect(b.detune); lfo.start(t); lfo.stop(end);
      },
      brass: function (t, e) {
        const o = outlet(0.35, 0.05), g = gain(o), end = shape(g.gain, t, 0.13 * e.g, 0.028, Math.max(0.03, e.d - 0.08), 0.16), b = filter('lowpass', 500, 0.8, g), f = hz(e.n);
        b.frequency.setValueAtTime(500, t); b.frequency.linearRampToValueAtTime(Math.min(5200, 1300 + f * 3.2), t + 0.05); b.frequency.exponentialRampToValueAtTime(1300 + f, t + 0.05 + e.d);
        osc('sawtooth', f, t, end, b, -7); osc('sawtooth', f, t, end, b, 7);
      },
      pad: function (t, e) {
        const o = outlet(0.5, 0), g = gain(o), end = shape(g.gain, t, 0.075 * e.g, 0.16, Math.max(0.05, e.d - 0.14), 0.5), b = filter('lowpass', 1500, 0.3, g), f = hz(e.n);
        osc('sawtooth', f, t, end, b, -9); osc('sawtooth', f, t, end, b, 8);
      },
      violin: function (t, e) {
        const o = outlet(0.55, -0.12), g = gain(o), end = shape(g.gain, t, 0.12 * e.g, 0.09, Math.max(0.05, e.d - 0.06), 0.28), b = filter('lowpass', 3000, 0.4, g), f = hz(e.n);
        osc('sawtooth', f, t, end, b, -6); osc('sawtooth', f, t, end, b, 6);
      },
      bass: function (t, e) { const o = outlet(0.05, 0), g = gain(o), end = shape(g.gain, t, 0.34 * e.g, 0.012, Math.max(0.02, e.d - 0.1), 0.14); osc('triangle', hz(e.n), t, end, g); const h = gain(g); h.gain.value = 0.4; osc('sine', hz(e.n) * 2, t, end, h); },
      kick: function (t, e) { const o = outlet(0.06, 0), q = ping('sine', 120, t, 0.55 * e.g, 0.2, o); q.frequency.exponentialRampToValueAtTime(46, t + 0.1); },
      taiko: function (t, e) { const o = outlet(0.35, 0.1), q = ping('sine', 150, t, 0.6 * e.g, 0.42, o); q.frequency.exponentialRampToValueAtTime(62, t + 0.13); puff(t, 0.22 * e.g, 0.002, 0.07, 'lowpass', 900, 0.7, o); },
      snare: function (t, e) { const o = outlet(0.25, -0.1); puff(t, 0.34 * e.g, 0.002, 0.11, 'highpass', 1700, 0.6, o); ping('triangle', 195, t, 0.16 * e.g, 0.07, o); },
      shaker: function (t, e) { puff(t, 0.2 * e.g, 0.012, 0.05, 'highpass', 6500, 0.7, outlet(0.1, 0.25)); },
      wood: function (t, e) { const o = outlet(0.2, -0.3); ping('sine', hz(e.n), t, 0.32 * e.g, 0.05, o); ping('sine', hz(e.n) * 2.6, t, 0.1 * e.g, 0.025, o); },
      crash: function (t, e) { const o = outlet(0.4, 0.1); puff(t, 0.2 * e.g, 0.003, e.d, 'highpass', 4200, 0.5, o); puff(t, 0.1 * e.g, 0.003, e.d * 0.5, 'bandpass', 2600, 0.8, o); },
      // 紙ふぶきの「ポン」
      pop: function (t, e) { const o = outlet(0.3, 0), q = ping('sine', 420, t, 0.4 * e.g, 0.12, o); q.frequency.exponentialRampToValueAtTime(110, t + 0.09); puff(t, 0.32 * e.g, 0.001, 0.09, 'bandpass', 1500, 0.7, o); },
      air: function (t, e) { const b = puff(t, 0.16 * e.g, 0.18, 0.4, 'bandpass', 900, 2, outlet(0.4, 0)); b.frequency.setValueAtTime(700, t); b.frequency.exponentialRampToValueAtTime(3200, t + 0.5); },
      splash: function (t, e) { const b = puff(t, 0.4 * e.g, 0.03, e.d, 'bandpass', 1400, 0.6, outlet(0.3, 0.1)); b.frequency.setValueAtTime(2200, t); b.frequency.exponentialRampToValueAtTime(600, t + e.d); },
      gull: function (t, e) { // クァー、クァー
        const o = outlet(0.5, 0.35);
        [0, 0.24].forEach(function (d, i) {
          const g = gain(o), end = shape(g.gain, t + d, 0.09 * e.g, 0.03, 0.06, 0.14), b = filter('bandpass', 2300, 1.6, g), q = osc('sawtooth', 900, t + d, end, b);
          q.frequency.linearRampToValueAtTime(1500 - i * 150, t + d + 0.07); q.frequency.linearRampToValueAtTime(850, t + d + 0.22);
        });
      },
      // 花火の「ヒュー」
      whistle: function (t, e) {
        const o = outlet(0.5, 0), g = gain(o);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13 * e.g, t + 0.12); g.gain.setValueAtTime(0.13 * e.g, t + e.d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + e.d * 0.97);
        const q = osc('sine', 760, t, t + e.d, g); q.frequency.exponentialRampToValueAtTime(2100, t + e.d * 0.95);
        const lfo = ac.createOscillator(), depth = ac.createGain(); lfo.frequency.value = 17; depth.gain.value = 26; lfo.connect(depth); depth.connect(q.detune); lfo.start(t); lfo.stop(t + e.d);
      },
      // 「ドーン」と、あとの「パラパラ」
      boom: function (t, e) { boom(t, e, 1); },
      boomBig: function (t, e) { boom(t, e, 1.6); },
      crackle: function (t, e) { crackle(t, e.d, 60, e.g); },
    };
    function boom(t, e, z) {
      const o = outlet(0.6, 0), q = ping('sine', 105, t, 0.62 * e.g, 0.42 * z, o);
      q.frequency.exponentialRampToValueAtTime(34, t + 0.36 * z);
      const b = puff(t, 0.6 * e.g, 0.003, 0.55 * z, 'lowpass', 1300, 0.5, o);
      b.frequency.setValueAtTime(1500, t); b.frequency.exponentialRampToValueAtTime(110, t + 0.5 * z);
      puff(t, 0.2 * e.g, 0.001, 0.05, 'highpass', 1800, 0.5, o);
      crackle(t + 0.22, 0.75 * z, Math.round(16 * z), e.g * 0.6);
    }
    function crackle(t, len, n, g) {
      const o = outlet(0.4, 0), b = filter('highpass', 3800, 0.6, o);
      let s = Math.round(t * 1000) % 233280;
      const rnd = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      const e = gain(b);
      e.gain.setValueAtTime(0, t);
      const at = Array.from({ length: n }, function () { return rnd() * len; }).sort(function (x, y) { return x - y; });
      at.forEach(function (d) { const p = 0.32 * g * (1 - (0.75 * d) / len) * (0.4 + 0.6 * rnd()); e.gain.setValueAtTime(p, t + d); e.gain.setTargetAtTime(0, t + d + 0.002, 0.006); });
      hiss(t, t + len + 0.1, e);
    }
    return V;
  }

  // ひびき（広い所で鳴っているように聞こえる）
  function impulse(ac, sec) {
    const n = Math.round(ac.sampleRate * sec), b = ac.createBuffer(2, n, ac.sampleRate);
    let s = 777;
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; low += (s / 0x3fffffff - 1 - low) * (0.75 - 0.55 * (i / n)); d[i] = low * Math.pow(1 - i / n, 2.6); }
    }
    return b;
  }

  // 出口までのつなぎ。voices と、全体の音量 master を返す
  function wire(ac) {
    const master = ac.createGain(), press = ac.createDynamicsCompressor(), mix = ac.createGain(), rev = ac.createConvolver(), wet = ac.createGain();
    press.threshold.value = -9; press.knee.value = 8; press.ratio.value = 5; press.attack.value = 0.004; press.release.value = 0.18;
    rev.buffer = impulse(ac, 2);
    wet.gain.value = 0.8;
    wet.connect(rev); rev.connect(mix); mix.connect(press); press.connect(master); master.connect(ac.destination);
    // 波の音（ずっと、うすく）
    const seaGain = ac.createGain(); seaGain.gain.value = 0; seaGain.connect(mix);
    return { master: master, voices: makeVoices(ac, mix, wet), sea: seaGain };
  }

  function startSea(ac, w) {
    const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0);
    let s = 99, low = 0;
    for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; low += (s / 0x3fffffff - 1 - low) * 0.09; d[i] = low * Math.min(1, i / 9000, (d.length - i) / 9000); }
    const src = ac.createBufferSource(), swell = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
    src.buffer = b; src.loop = true; swell.gain.value = 0.55; lfo.frequency.value = 0.19; depth.gain.value = 0.35;
    lfo.connect(depth); depth.connect(swell.gain); src.connect(swell); swell.connect(w.sea);
    src.start(); lfo.start();
    const end = function () { src.stop(); lfo.stop(); };
    w.sea.gain.setValueAtTime(0, ac.currentTime); w.sea.gain.linearRampToValueAtTime(0.2, ac.currentTime + 1);
    return end;
  }

  // ---- 音の出口は、ページに1つだけ。はじめのタップで起こして、エンディングまで休ませておく ----

  let shared = null, unlocked = false, using = null; // using: いま鳴らしているエンディング

  function context() {
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!shared && AC) { try { shared = new AC(); } catch (e) { shared = null; } }
    return shared;
  }
  function rest() { if (shared && !using) { shared.suspend().catch(function () {}); session('auto'); } }
  // iPad の消音モードでは、ブラウザの中で作る音は、ふつうは鳴らない。'playback'（動画や音楽と同じ扱い）にすると鳴る。エンディングのあいだだけ
  function session(type) { try { if (root.navigator.audioSession) root.navigator.audioSession.type = type; } catch (e) { /* 古いブラウザには無い */ } }
  function unlock() {
    if (unlocked || !context()) return;
    try {
      const s = shared.createBufferSource(); // 音の無い、ごく短い音。古い iPad は、鳴らさないと起きない
      s.buffer = shared.createBuffer(1, 1, 22050);
      s.connect(shared.destination);
      s.start(0);
      shared.resume().then(function () { unlocked = true; rest(); }).catch(function () { /* つぎのタップで、また試す */ });
    } catch (e) { /* 音が無くても遊べる */ }
  }
  ['touchend', 'click', 'keydown'].forEach(function (k) { root.addEventListener(k, unlock, true); });

  // options: muted: はじめから消しておく、size: [はば, 高さ]、gold: 金の船出か
  function create(options) {
    options = options || {};
    const me = {};
    let ac = context(), w = null, sea = null, tried = 0, muted = !!options.muted, dead = false;
    let scene = null, last = 0, next = 0, step = -1;
    const sheet = score.build(options.size ? options.size[0] : root.innerWidth, options.size ? options.size[1] : root.innerHeight, options.gold);
    using = me;
    session('playback');
    try { if (ac) { w = wire(ac); w.master.gain.value = muted ? 0 : 0.9; sea = startSea(ac, w); } } catch (e) { ac = null; }

    function wake() { if (ac && !dead && ac.state !== 'running' && !document.hidden) ac.resume().catch(function () { /* つぎに さわったときに、また試す */ }); }
    function onHidden() { if (!ac || dead) return; if (document.hidden) ac.suspend().catch(function () {}); else wake(); }
    const WAKE = ['pointerup', 'touchend', 'click', 'keydown'];
    WAKE.forEach(function (k) { document.addEventListener(k, wake, true); });
    document.addEventListener('visibilitychange', onHidden);
    wake();

    function play(v, t, e) { try { w.voices[v](t, e); } catch (err) { /* 1つの音が鳴らなくても、続ける */ } }

    return {
      // 毎コマ呼ぶ。name: 場面、t: その場面の秒
      tick: function (name, t) {
        if (!ac || dead) return;
        if (ac.state !== 'running' && unlocked && Date.now() - tried > 500) { tried = Date.now(); wake(); } // 休ませる途中で始まったときや、電話などで止まったとき
        const running = ac.state === 'running';
        if (name !== scene || t < last - 0.001) { scene = name; next = 0; step = name === 'port' ? -1 : step; }
        last = t;
        // 鳴らせないあいだと、おくれすぎた音は、とばす
        for (let e = score.event(sheet, name, next); e && e.t < (running ? t + AHEAD : t); e = score.event(sheet, name, ++next)) {
          if (running && e.t >= t - LATE) play(e.v, ac.currentTime + 0.01 + Math.max(0, e.t - t), e);
        }
      },
      // その場で鳴る音。'hoist': v は帆の高さ、'button': さいごのボタン、'tap': v は鳴らす音の列（ending-tap.js）
      cue: function (name, v) {
        if (!ac || dead || ac.state !== 'running') return;
        const t = ac.currentTime + 0.005;
        if (name === 'hoist') {
          const k = score.rung(v);
          for (let i = step + 1; i <= k; i++) { play('harp', t + (i - step - 1) * 0.03, { n: score.LADDER[i], d: 0.4, g: 0.75 }); play('wood', t + (i - step - 1) * 0.03, { n: 76, g: 0.3 }); }
          if (k > step) step = k;
        }
        if (name === 'tap') v.forEach(function (q) { play(q[0], t + q[1], q[2]); });
        if (name === 'button') { play('pop', t, { g: 0.7 }); play('bell', t, { n: 84, d: 0.6, g: 0.5 }); play('bell', t + 0.09, { n: 91, d: 0.8, g: 0.5 }); }
      },
      mute: function (on) {
        muted = on;
        if (!ac || dead) return;
        w.master.gain.cancelScheduledValues(ac.currentTime);
        w.master.gain.setTargetAtTime(on ? 0 : 0.9, ac.currentTime, 0.03);
        wake();
      },
      stop: function () { // ふっと小さくなって終わる
        if (dead) return;
        dead = true;
        WAKE.forEach(function (k) { document.removeEventListener(k, wake, true); });
        document.removeEventListener('visibilitychange', onHidden);
        if (using === me) using = null;
        if (!ac) return;
        w.master.gain.cancelScheduledValues(ac.currentTime);
        w.master.gain.setTargetAtTime(0, ac.currentTime, 0.12);
        root.setTimeout(function () { sea(); w.master.disconnect(); rest(); }, 700);
      },
      debug: { state: function () { return { on: !!ac, running: !!ac && ac.state === 'running', muted: muted, scene: scene, next: next, gain: w ? w.master.gain.value : null }; } },
    };
  }

  Euclid.endingSound = { create: create, wire: wire, ready: function () { return unlocked; } }; // ready: 動作確認用
})(typeof self !== 'undefined' ? self : this);
