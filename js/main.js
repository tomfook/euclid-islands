// 起動と、画面の切りかえ。何も付けずに開くとタイトル画面が出て、はじめるボタンで「島の地図」へ。場所をタップするとゲームが始まる。
// ゲームの左上の「ちず」ボタンで地図へ戻る（タイトル画面へは戻らない。ゲームの途中でも戻れる。戻ると、そのゲームの星は消える）。
// ?game= を付けると、タイトル画面と地図を通らずにそのゲームだけを開く（動作確認用。「ちず」ボタンは出ない）。
//   ?game=treasure  宝の地図
//   ?game=triangle  流木の三角
//   ?game=laser     ひかりの洞窟
//   ?game=tile      宝石の神殿。&face=3 で、面2のつづきの「ゆかを つくろう」から始まる
//   ?game=fold      まつりの切り紙
//   ?game=water     水かがみの入り江
//   ?game=shadow    夕日のトーテム
//   ?game=pizza     カニのなわばり。&face=4 で、おまけから始まる
//   ?game=pythagoras 大きな帆（形の島のボス）
//   ?game=shoot     ふたつの灯台（円の島のボス）
//   ?game=rail      合わせ鏡と 三つ子の竜（鏡の島のボス）
//   ?game=ending    エンディング「はたの船出」。&face=2 で見送りから、&face=3 で花火から始まる。&gold=1 で、金の船出になる（11本とも特別なはたのとき）
// ?lang=en / ?lang=ja で、そのことばで開く（保存しない。動作確認用と、英語の人にアドレスをわたすとき用）
//
// ことば（js/lang.js）: タイトル画面のボタンで切りかえる。選んだことばは残る。遊んでいる途中には変えられない
//
// 攻略の記録（js/progress.js）:
//   - ゲームは、さいごの面のさいごの問題が解けた瞬間に options.onClear を呼ぶ。地図から入ったときだけ、記録に残す（?game= では残さない）
//   - 通しで全部の星を取っていれば、onClear(true) で知らせる（星の数え方は star-run.js）。地図のはたが、特別なはたになる。
//     1回取れば、次に星を落としても、記録を消すまで特別なまま
//   - 解けた瞬間に書く。地図へ戻るときでは遅い（書いた直後にブラウザごと止められると、数秒前までの分は消えることがある）
//   - 記録を消すボタンは、地図で、攻略が1つでもあるときだけ出す。確かめる画面を通してから消す
//   - ボスのとびらが開く動きは、開いているのに、まだ見せていないボスだけ、地図を開いたときに1回見せる（見せたことも記録に残す。
//     記録を消すと、これも消える）
//   - 11本を全部攻略すると、地図にエンディングの船が来る。来る動きを見せたこと（'ship'）・夜明けまで見たこと（'sail'）・金の船出を見始めたこと（'gold'。数えるためだけ）も記録に残す
//   - 11本とも特別なはたになると、見おわったあとの船とエンディングが金になる（ending-data.js の golden）
//
// 遊ばれた回数（js/tally.js）: ゲームは、地図から入ったときだけ数える。攻略は、記録に書く前に、はじめてかを見る
//
// 切りかえの決まり:
//   - 切りかえるたびに canvas を作り直す（前の画面がつかんだ指や、描画の設定を残さない）
//   - 「ちず」ボタンは canvas の上の別の要素にする（canvas に描くと、その指がゲームにも届く）
//   - タイトル画面とエンディングから地図へ移るあいだだけ、canvas が2つになる（下に地図 #stage、上に消えていく画面 #leaving）
(function (root) {
  'use strict';

  // ?seed=数字 を付けると、島の向きが毎回同じになる（動作確認用）
  function seededRandom(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const params = new URLSearchParams(root.location.search);
  const seed = params.get('seed');
  const options = seed !== null && seed !== '' && !isNaN(Number(seed)) ? { random: seededRandom(Number(seed)) } : {};
  // ?face=2 などを付けると、その面から始まる（宝の地図・宝石の神殿・まつりの切り紙・水かがみの入り江・夕日のトーテム・カニのなわばり・大きな帆・ふたつの灯台・合わせ鏡と 三つ子の竜の動作確認用。水かがみの入り江とふたつの灯台は、1 でれんしゅうを飛ばす。エンディングでは場面）
  // カニのなわばりだけは、4 で おまけ（3びきを好きに動かす場面）から始まる。ほかのゲームには4が無いので渡さない
  const face = params.get('face') || '';
  if (/^[123]$/.test(face) || (face === '4' && params.get('game') === 'pizza')) options.face = Number(face);
  const GAMES = {
    treasure: { mod: root.Euclid.games.treasureMap, title: '宝の地図' },
    triangle: { mod: root.Euclid.games.triangle, title: '流木の三角' },
    laser: { mod: root.Euclid.games.laser, title: 'ひかりの洞窟' },
    tile: { mod: root.Euclid.games.tile, title: '宝石の神殿' },
    fold: { mod: root.Euclid.games.fold, title: 'まつりの切り紙' },
    water: { mod: root.Euclid.games.water, title: '水かがみの入り江' },
    shadow: { mod: root.Euclid.games.shadow, title: '夕日のトーテム' },
    pizza: { mod: root.Euclid.games.pizza, title: 'カニのなわばり' },
    pythagoras: { mod: root.Euclid.games.pythagoras, title: '大きな帆' },
    shoot: { mod: root.Euclid.games.shoot, title: 'ふたつの灯台' },
    rail: { mod: root.Euclid.games.rail, title: '合わせ鏡と 三つ子の竜' },
  };
  const progress = root.Euclid.progress;
  const lang = root.Euclid.lang;
  const tally = root.Euclid.tally.open(root);
  const backButton = document.getElementById('toMap');
  const muteButton = document.getElementById('mute'); // エンディングのあいだだけ出る
  const wipeButton = document.getElementById('wipe');
  const langButton = document.getElementById('lang'); // タイトル画面のあいだだけ出る
  const parentsButton = document.getElementById('toParents'); // タイトル画面のあいだだけ出る
  const parents = document.getElementById('parents');
  const ask = document.getElementById('ask');

  // HTML の文字を、いまのことばにする。data-say が、日本語の文（ふりがなの付いた元の形は、とっておく）
  const labels = Array.from(document.querySelectorAll('[data-say]')).map(function (el) { return { el: el, ja: el.innerHTML }; });
  function drawWords() {
    const en = lang.now() === 'en';
    document.documentElement.lang = lang.now();
    labels.forEach(function (l) { if (en) l.el.textContent = lang.say(l.el.dataset.say); else l.el.innerHTML = l.ja; });
    langButton.setAttribute('aria-pressed', String(en));
    drawMute();
  }

  function freshCanvas() {
    const old = document.getElementById('stage');
    const canvas = document.createElement('canvas');
    canvas.id = 'stage';
    old.replaceWith(canvas);
    return canvas;
  }

  // 消えていく途中の、タイトル画面かエンディング（無ければ null）
  let leaving = null;

  function dropLeaving() {
    if (!leaving) return;
    leaving.screen.destroy();
    leaving.canvas.remove();
    leaving = null;
    updateWipe();
  }

  // 前の画面が消えきるまでは出さない（地図より先に、ボタンだけが見えてしまう）
  function updateWipe() {
    wipeButton.hidden = root.Euclid.screen !== 'map' || !!leaving || progress.list().length === 0;
  }

  // いまの画面を上に残したまま、下に地図を作る。上の画面は、自分で消えていき、消えきると dropLeaving を呼ぶ
  function leaveToMap() {
    const canvas = document.getElementById('stage');
    leaving = { screen: root.Euclid.current, canvas: canvas };
    canvas.id = 'leaving';
    const under = document.createElement('canvas');
    under.id = 'stage';
    canvas.before(under);
    root.Euclid.current = null;
    show('map', false);
  }

  function showTitle() {
    const stage = document.getElementById('stage');
    const size = stage.getBoundingClientRect();
    // 地図の絵を、先に描いておく（地図へ変わるときに描くと、遅い端末で動きが止まる）
    root.Euclid.islandLand.sheet(root.Euclid.islandMapData.layout(size.width, size.height), size.width, size.height, root.devicePixelRatio || 1);
    root.Euclid.screen = 'title';
    document.title = root.Euclid.workName;
    langButton.hidden = false;
    parentsButton.hidden = false;
    root.Euclid.current = root.Euclid.games.titleScreen.create(stage, { onGo: function () { langButton.hidden = true; parentsButton.hidden = true; tally.count('go/' + lang.now()); }, onArrive: leaveToMap, onGone: dropLeaving });
  }

  let sound = null; // いまのエンディングの音

  function drawMute() {
    muteButton.setAttribute('aria-pressed', String(progress.muted()));
    muteButton.setAttribute('aria-label', lang.say(progress.muted() ? 'おとを だす' : 'おとを けす'));
  }

  // エンディング。fromMap: 地図の船から入ったか（?game=ending なら false。記録には残さず、くり返す）
  function showEnding(fromMap) {
    const ending = root.Euclid.games.ending;
    const fresh = fromMap && progress.endingSeen().indexOf('sail') < 0; // まだ夜明けまで見ていない
    if (fresh) tally.count('ending/start');
    if (fromMap && root.Euclid.endingData.golden(progress.perfects()) && progress.endingSeen().indexOf('gold') < 0) { progress.seeEnding('gold'); tally.count('ending/gold'); }
    const opts = fromMap
      ? { still: root.Euclid.current.still(), perfect: progress.perfects(), again: !fresh, onSeen: function () {
        if (progress.endingSeen().indexOf('sail') < 0) tally.count('ending/sail');
        progress.seeEnding('sail');
      }, onArrive: leaveToMap, onGone: dropLeaving }
      : { face: options.face, perfect: params.get('gold') === '1' ? root.Euclid.endingData.KEYS.slice() : [] };
    if (root.Euclid.current) root.Euclid.current.destroy();
    // 船をタップした指の処理の中で作る（あとから作ると、音を鳴らせないブラウザがある）
    sound = opts.sound = root.Euclid.endingSound.create({ muted: progress.muted(), size: [root.innerWidth, root.innerHeight], gold: root.Euclid.endingData.golden(opts.perfect) });
    root.Euclid.endingLastSound = sound; // 動作確認用
    const canvas = freshCanvas();
    root.Euclid.screen = 'ending';
    drawMute();
    muteButton.hidden = false;
    updateWipe();
    backButton.hidden = !fromMap;
    root.Euclid.current = ending.create(canvas, opts);
  }

  // 地図に出す、エンディングの船。全部攻略するまでは出さない
  function shipState(cleared) {
    if (!root.Euclid.islandMapData.builtKeys().every(function (k) { return cleared.indexOf(k) >= 0; })) return null;
    const seen = progress.endingSeen();
    if (seen.indexOf('sail') >= 0) return 'home';
    return seen.indexOf('ship') >= 0 ? 'waiting' : 'coming';
  }

  // key: 'map' か、GAMES の名前。fromMap: 地図から入ったか（「ちず」ボタンを出すか）
  function show(key, fromMap) {
    if (root.Euclid.current) root.Euclid.current.destroy();
    const canvas = freshCanvas();
    root.Euclid.screen = key;
    muteButton.hidden = true;
    updateWipe();
    if (key === 'map') {
      backButton.hidden = true;
      document.title = root.Euclid.workName;
      const cleared = progress.list();
      const seen = progress.doorsSeen();
      const opening = root.Euclid.islandMapData.openBosses(cleared).filter(function (k) { return seen.indexOf(k) < 0; });
      opening.forEach(progress.seeDoor);
      const ship = shipState(cleared);
      if (ship === 'coming') { progress.seeEnding('ship'); tally.count('ending/ship'); }
      root.Euclid.current = root.Euclid.games.islandMap.create(canvas, {
        cleared: cleared, perfect: progress.perfects(), opening: opening, onPick: function (k) { if (GAMES[k]) show(k, true); },
        ship: ship, onShip: function () { showEnding(true); },
      });
      return;
    }
    const game = GAMES[key];
    if (fromMap) tally.count((progress.list().indexOf(key) < 0 ? 'start/' : 'replay/') + key);
    backButton.hidden = !fromMap;
    document.title = root.Euclid.workName + ' — ' + lang.say(game.title);
    root.Euclid.lastClear = null; // 動作確認用。攻略したゲームの key
    root.Euclid.lastPerfect = null; // 動作確認用。その攻略が、完璧だったか
    root.Euclid.current = game.mod.create(canvas, Object.assign({}, options, {
      onClear: function (perfect) {
        root.Euclid.lastClear = key;
        root.Euclid.lastPerfect = perfect === true;
        if (!fromMap) return;
        if (progress.list().indexOf(key) < 0) tally.count('clear/' + key);
        if (perfect === true && progress.perfects().indexOf(key) < 0) tally.count('perfect/' + key);
        progress.add(key);
        if (perfect === true) progress.addPerfect(key);
      },
    }));
  }

  backButton.addEventListener('click', function () { show('map', false); });
  muteButton.addEventListener('click', function () {
    progress.setMuted(!progress.muted());
    if (sound) sound.mute(progress.muted());
    drawMute();
  });
  // ことばを切りかえて、タイトル画面を出し直す（題名の字が、新しいことばで はずんで出る）
  langButton.addEventListener('click', function () {
    if (root.Euclid.screen !== 'title') return;
    lang.set(lang.now() === 'en' ? 'ja' : 'en');
    progress.setLang(lang.now());
    drawWords();
    root.Euclid.current.destroy();
    freshCanvas();
    showTitle();
  });
  parentsButton.addEventListener('click', function () { parents.hidden = false; });
  document.getElementById('parentsClose').addEventListener('click', function () { parents.hidden = true; });
  wipeButton.addEventListener('click', function () { ask.hidden = false; });
  document.getElementById('askNo').addEventListener('click', function () { ask.hidden = true; });
  document.getElementById('askYes').addEventListener('click', function () {
    ask.hidden = true;
    progress.clear();
    tally.count('wipe');
    show('map', false);
  });

  lang.set(params.get('lang') || progress.lang());
  drawWords();
  const asked = params.get('game');
  if (GAMES[asked]) show(asked, false);
  else if (asked === 'ending') showEnding(false);
  else { tally.count('opening'); showTitle(); }
})(typeof self !== 'undefined' ? self : this);
