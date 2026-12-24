// 「宝の地図」の面1（FIRST。手がかりが1つ・2つの地図）と、面2（DEFS。手がかりが3つの地図3まい）のデータ。DOM に触れないので Node でも検証できる。
//
// 面2の決まり:
// 順序が大事: まず宝の場所が決まり、そこから各目印までの歩数を数えたものが手がかりになる。
// 3本の輪が1点でまじわるのは、3つの歩数がどれも同じ1点（宝）から数えたものだから。
// 好きな歩数で引いた3本の輪は、ふつう1点ではまじわらない。
//
// 基準の置き方: ヤシの木を原点、岩を (d, 0) に置く。
// 宝は「木から palm 歩・岩から rock 歩」の2点のうち y > 0 の側。
// 旗は、宝から flagAngleDeg の向きに flag 歩はなれた場所に置く（だから旗から宝までが flag 歩になる）。
//
// 手がかりは3つとも最初から見せる。子どもはどの2本の輪から引いてもよいので、
// 「2つの手がかりには合うが、残りの1つには合わない場所」（decoys）を3組すべて持っておく。
(function (root, factory) {
  'use strict';
  const geo = typeof module === 'object' && module.exports ? require('./geometry.js') : root.Euclid.geo;
  const api = factory(geo);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid.treasureLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function (geo) {
  'use strict';

  // unlocks は、輪の道具（助け舟）が使えるようになる「はずれの回数」。
  // [3, 5, 7] なら、3回はずれると1つめ、5回で2つめ、7回で3つめが使える。
  // 輪を引くと星がなくなるので、引くのは最後の手段。
  const DEFS = [
    { d: 5, palm: 3, rock: 4, flag: 2, flagAngleDeg: 93, unlocks: [3, 5, 7] },
    { d: 7, palm: 5, rock: 5, flag: 3, flagAngleDeg: -112, unlocks: [3, 5, 7] },
    { d: 7, palm: 4, rock: 5, flag: 4, flagAngleDeg: -79, unlocks: [3, 5, 7] },
  ];

  // placement.angle で全体を回し、placement.mirror で裏返す。
  // 遊ぶたびに向きを変えて、「前は上だった」という覚え方を効かなくする。
  function build(def, placement) {
    const angle = (placement && placement.angle) || 0;
    const mirror = !!(placement && placement.mirror);
    const a = { x: 0, y: 0 };
    const b = { x: def.d, y: 0 };
    const hits = geo.circleIntersections(a, def.palm, b, def.rock);
    if (hits.length !== 2) throw new Error('level needs two candidate spots');
    const treasure = hits[0].y > 0 ? hits[0] : hits[1];
    const rad = (def.flagAngleDeg * Math.PI) / 180;
    const c = { x: treasure.x + def.flag * Math.cos(rad), y: treasure.y + def.flag * Math.sin(rad) };
    const ids = ['palm', 'rock', 'flag'];
    const raw = { palm: a, rock: b, flag: c };
    const place = function (p) {
      return geo.rotate({ x: p.x, y: mirror ? -p.y : p.y }, angle);
    };
    // 2つの手がかりに合う、宝ではないほうの場所（宝を、2つの目印を結ぶ線で折り返した点）
    const decoys = [[0, 1, 2], [0, 2, 1], [1, 2, 0]].map(function (t) {
      return {
        pair: [ids[t[0]], ids[t[1]]],
        other: ids[t[2]],
        pos: place(geo.reflectAcrossLine(treasure, raw[ids[t[0]]], raw[ids[t[1]]])),
      };
    });
    return {
      landmarks: ids.map(function (id) {
        return { id: id, pos: place(raw[id]), steps: def[id] };
      }),
      treasure: place(treasure),
      decoys: decoys,
      unlocks: def.unlocks,
    };
  }

  // ---- 面1 ----

  const SHELLS = 5; // 地図1で見つける貝がらの数

  function polar(angle, r) { return { x: Math.cos(angle) * r, y: Math.sin(angle) * r }; }

  // 地図1: ヤシの木から3歩の所なら、どこでも貝がらが出る。
  // 木は島のまんなか（center）から少しずらす（輪が島の形のせいに見えないように）。輪は、どの向きでも全部が陸に入る
  function shell(random) {
    return {
      kind: 'shell', landmarks: [{ id: 'palm', pos: { x: 0, y: 0 }, steps: 3 }],
      goals: [], decoys: [], unlocks: [], center: polar(random() * Math.PI * 2, 0.75), radius: 4.9,
    };
  }

  // 地図2: 2歩と3歩（どちらが木かは、毎回変わる）。両方に合う所は2か所で、どちらにも宝がある。
  // 島の中心は、2つの輪を合わせた形のまんなかに置く（さいごに出る輪が、どの向きでも画面に収まるように）
  function pair(random) {
    const steps = random() < 0.5 ? [2, 3] : [3, 2];
    const a = { x: 0, y: 0 };
    const angle = random() * Math.PI * 2;
    const b = polar(angle, 4);
    return {
      kind: 'pair', landmarks: [{ id: 'palm', pos: a, steps: steps[0] }, { id: 'rock', pos: b, steps: steps[1] }],
      goals: geo.circleIntersections(a, steps[0], b, steps[1]), decoys: [], unlocks: [3, 5],
      center: polar(angle, (4 + steps[1] - steps[0]) / 2), radius: 4,
    };
  }

  // 星がもらえるか。misses: はずれの回数。1歩の長さは画面に出ないので、少しのはずれまでは星を残す（1回も外さないのは、ほとんど運になる）
  const STAR_AT = { shell: 2, rings: 5 }; // 星が残る、はずれの数
  function shellStar(misses) { return misses <= STAR_AT.shell; } // 地図1

  // 地図2と面2。rings: 引いた輪の数。輪を1本でも引くか、はずれが重なると、星はなくなる。
  // 輪の道具は、はずれ3回と5回で出る。そのときはまだ星が残っていて、使うかどうかを選べる
  function ringStar(rings, misses) { return rings === 0 && misses <= STAR_AT.rings; }

  // 歩数の読み。1・3・6・8 は「ぽ」（いっぽ・さんぽ・ろっぽ・はっぽ）
  function stepText(n) { return n + ([1, 3, 6, 8].indexOf(n) >= 0 ? 'ぽ' : 'ほ'); }

  // 島の上に出す問題文（2行）。landmarks: 目印、found: 見つけた宝の数。
  // 先に言わないこと: 貝がらが輪になること、地図2の宝が2つあること（1つ見つけるまで）
  function taskText(kind, landmarks, found) {
    const NAME = { palm: 'ヤシの木', rock: 'いわ', flag: 'はた' };
    const from = landmarks.map(function (m) { return NAME[m.id] + 'から ' + stepText(m.steps); });
    if (kind === 'shell') {
      return [NAME[landmarks[0].id] + 'から ちょうど ' + stepText(landmarks[0].steps) + 'の ところに かいがらが あるよ', SHELLS + 'こ みつけよう！'];
    }
    const all = kind === 'pair' ? 'どちらも' : '3つとも';
    return [from.join('、') + '。', all + ' ちょうどの ' + (found > 0 ? 'ところが もう 1つ あるよ！ どこかな？' : 'ところで たからを みつけよう！')];
  }

  return { DEFS, build, FIRST: [shell, pair], SHELLS, STAR_AT, shellStar, ringStar, stepText, taskText };
});
