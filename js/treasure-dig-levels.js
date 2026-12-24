// 「宝の地図」の面3「海ぞくと きょうそう」の決まりと計算。
// DOM に触れないので Node でも検証できる。
//
// 1回掘ると、掘った場所 p と、そこから宝までの遠さ r が分かる（{ p, r }）。画面では、p から広がった輪が r で止まる。
// 宝は、どの輪の上にもある。輪が2本あれば、宝の場所は、まじわる所（2つまで）にしぼれる。
//
// 考えて掘るほど勝てて、でたらめでは勝てないことを、test/treasure-dig-levels.test.js が数で確かめる。
(function (root, factory) {
  'use strict';
  const geo = typeof module === 'object' && module.exports ? require('./geometry.js') : root.Euclid.geo;
  const api = factory(geo);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid.treasureDigLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function (geo) {
  'use strict';

  const TAU = Math.PI * 2;
  const RADIUS = 6.2; // 島の大きさ（歩）
  const HIT = 0.6; // 宝のこれより近くを掘れば、掘り当てる（歩）。指の太さのぶんのゆとり
  const SHORE = 0.9; // 宝は、岸からこれだけ内側にうまっている
  const TRY_DIGS = 2; // はじめの、宝が見える島で、ためしに掘る回数
  const TRY_CLEAR = 1.5; // 見えている宝の、これより近くは掘らせない（歩）。輪が宝に届くところを見せるため
  const TRY_APART = 1.5; // 2回めは、1回めの穴のこれより近くを掘らせない（歩）
  const TRY_DIFFER = 0.5; // 2回めは、輪の大きさが1回めとこれより近くなる所も掘らせない（歩）。輪の大きさは掘る所でかわる、と見せるため
  const WINS = 2; // 先にこの数の宝を取ったほうが勝ち
  const SKILL = 0.4; // 海ぞくが、輪のまじわる場所を選ぶ割合。のこりは、どれか1本の輪の上を掘る

  function polar(o, a, r) { return { x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r }; }

  // 岸までの遠さ。中心から見た向き a ごとに少しゆらぐ
  function shoreRadius(a, phase) {
    return RADIUS * (1 + 0.035 * Math.sin(3 * a + phase) + 0.025 * Math.sin(5 * a + phase * 2));
  }

  // 島を1つ作る。land(p): 掘れる場所か（岸から少し内側まで）
  function build(random) {
    const phase = random() * TAU;
    const inside = function (p, margin) { return Math.hypot(p.x, p.y) <= shoreRadius(Math.atan2(p.y, p.x), phase) - margin; };
    const land = function (p) { return inside(p, 0.25); };
    let treasure;
    do { treasure = randomSpot(land, random); } while (!inside(treasure, SHORE));
    return { phase: phase, land: land, treasure: treasure };
  }

  // はじめの、宝が見える島。宝は、まんなかでも岸ぎわでもない所に置く（まわりのどこを掘っても、輪が宝まで広がるのが見える）
  function buildTry(random) {
    for (;;) {
      const island = build(random);
      const away = Math.hypot(island.treasure.x, island.treasure.y);
      if (away > 1.7 && away < 3.5) return island;
    }
  }

  // 宝が見える島で、p を掘らせないわけ。'chest': 宝箱に近すぎる / 'hole': 前の穴に近いか、輪が前と同じくらいの大きさになる / null: 掘ってよい
  function tryRefusal(digs, treasure, p) {
    const r = geo.dist(p, treasure);
    if (r < TRY_CLEAR) return 'chest';
    const same = digs.some(function (d) { return geo.dist(d.p, p) < TRY_APART || Math.abs(d.r - r) < TRY_DIFFER; });
    return same ? 'hole' : null;
  }

  function randomSpot(land, random) {
    for (;;) {
      const p = { x: (random() * 2 - 1) * RADIUS, y: (random() * 2 - 1) * RADIUS };
      if (land(p)) return p;
    }
  }

  function pick(list, random) { return list[Math.floor(random() * list.length)]; }

  // もう掘った穴のそば（そこに宝が無いことは分かっている）
  function dug(digs, p) { return digs.some(function (d) { return geo.dist(d.p, p) < HIT; }); }

  // どの輪の上にもある、まだ掘っていない陸の場所。輪が1本だけなら決まらないので空
  function spotsLeft(digs, land) {
    let pair = null;
    let wide = 0;
    for (let i = 0; i < digs.length; i++) {
      for (let j = i + 1; j < digs.length; j++) {
        const d = geo.dist(digs[i].p, digs[j].p);
        if (d > wide) {
          wide = d;
          pair = [digs[i], digs[j]]; // いちばんはなれた2つの穴で、まじわりを出す（誤差が小さい）
        }
      }
    }
    if (!pair) return [];
    return geo.circleIntersections(pair[0].p, pair[0].r, pair[1].p, pair[1].r).filter(function (c) {
      return land(c) && !dug(digs, c) && digs.every(function (d) { return Math.abs(geo.dist(d.p, c) - d.r) < 0.25; });
    });
  }

  // 1本の輪の上の、まだ掘っていない陸の場所を1つ。無ければ null
  function onRing(dig, digs, land, random) {
    const ok = [];
    for (let k = 0; k < 180; k++) {
      const p = polar(dig.p, (k / 180) * TAU, dig.r);
      if (land(p) && !dug(digs, p)) ok.push(p);
    }
    return ok.length ? pick(ok, random) : null;
  }

  // 海ぞくが次に掘る場所。宝の場所は受けとらない（子どもと同じ、輪だけを手がかりにする）
  function pirateSpot(digs, land, random, skill) {
    if (!digs.length) return randomSpot(land, random);
    const left = spotsLeft(digs, land);
    if (left.length && random() < (skill === undefined ? SKILL : skill)) return pick(left, random);
    return onRing(pick(digs, random), digs, land, random) || randomSpot(land, random);
  }

  return { RADIUS, HIT, SHORE, TRY_DIGS, TRY_CLEAR, TRY_APART, TRY_DIFFER, WINS, SKILL, polar, shoreRadius, build, buildTry, tryRefusal, randomSpot, spotsLeft, onRing, pirateSpot };
});
