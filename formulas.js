// Formulas from the player notes; percentages are decimals (25% = 0.25)
const r4 = v => v; // ไม่ปัดค่าจริง
// สองตัวเลข: แบบที่เกมแสดง (ตัดทิ้งบนค่า IEEE 754) และแบบแก้ความคลาดเคลื่อน
const fmt = v => Math.floor(v*100)/100 + " (in game) | " + Math.floor(v*100 + 1e-7)/100 + " (fixed)";

function damageDealt(a) {
  const { base, reforge=0, weaponMult=1, baseMult=1, flat=0, dmgInc=0, scale=0, buff=0,
    critChance=0, critInc=0.25, critDec=0, sneak=false, defense, reduceDef=0, flatPierce=0,
    pierce=0, enemyTaken, pierceDR=0 } = a;
  if (![base, defense, enemyTaken].every(Number.isFinite)) return { error: "base, defense and enemyTaken are required" };
  const attack = (base * (1+reforge) * weaponMult * baseMult + flat) * (1 + dmgInc + scale/200 + buff);
  const Y = (defense*(1-reduceDef) - flatPierce) * (1 - Math.min(pierce, 1));
  const Z = 1 - (1-enemyTaken) * (1-pierceDR) * (1-reduceDef) * (1 - 0.375*Math.min(pierce, 8/3));
  const hit = X => { const d = (attack*X*(sneak ? 2 : 1) - Y) * Z; return d < Z ? Z : d; };
  const X = 1 + critInc*(1-critDec), c = Math.max(0, critChance);
  const normal = hit(1), crit = hit(X), superCrit = hit(X*1.3);
  const s = Math.min(Math.max(c-1, 0), 1);
  const average = c <= 1 ? c*crit + (1-c)*normal : s*superCrit + (1-s)*crit;
  return { normal: r4(normal), crit: r4(crit), superCrit: r4(superCrit), average: r4(average) };
}

const DR = { resilient1:.06, resilient2:.12, resilient3:.18, sunPower:.25, redWarcry:.2, bloodBuff:.1, scarf:.25,
  combustion:.25, wickedPull:.75, softResonance:.25, magicShield:.15, malachite:.3, eliteShield:.15,
  scrapShield:.2, eggShell:.2, gelShield:.15, juggernaut1:.1, juggernaut2:.2 };

function damageTaken(a) {
  const { incoming, bow=false, divine=false, strength=0, scared=0, enemyScared=0, weakness=0,
    defense=0, brokenArmor=false, sand=0, chilled=0, warm=0, shield=0, meal=false, dr=[], knightMobs=0,
    teamCleric, selfCleric=0, pierce=0, pierceType=1, doom=false, block=1, mitigation=[] } = a;
  if (!Number.isFinite(incoming)) return { error: "incoming is required" };
  const unknown = dr.filter(n => !(n in DR));
  if (unknown.length) return { error: "Unknown DR: " + unknown };
  const E = incoming * (bow ? 1.1 : 1) * (divine ? .5 : 1);
  const S = 1 + .2*strength + .1*scared - .1*Math.sqrt(Math.max(0, weakness)) - .1*enemyScared;
  let D = (brokenArmor ? Math.min(defense, 0) : defense) - .5*sand - .2*chilled*Math.exp(-.5*warm) + 10*shield + (meal ? 10 : 0);
  const team = Number.isFinite(teamCleric);
  const x = team ? Math.min(teamCleric, 5) : Math.min(selfCleric, 10);
  const flat = team ? 2*x : x;
  const list = [.002*D, ...dr.map(n => DR[n])];
  if (x) list.push((team ? .04 : .015) * x);
  if (knightMobs) list.push(Math.min(.2, .05*knightMobs));
  let P = 1, m = 1;
  for (const d of list.sort((p, q) => q-p)) { P *= 1 - m*d; m *= 1 - .4*d; }
  if (pierce > 0) {
    if (pierceType === 2) { if (D > 0) D = 0; P = 1 - (1-P)*.5; }
    else { if (D > 0) D *= Math.max(0, 1-pierce); P = 1 - (1-P)*(1-pierce); }
  }
  if (doom) { if (D > 0) D *= .5; P += (1-P)*.5; }
  const M = mitigation.reduce((p, q) => p*q, 1);
  const dmg = M * Math.max(1, (Math.max(1, E*S - flat) - .5*D) * P * block);
  return { damage: dmg };
}

// effect: [Baselvl, lvl, Basetime, time]
const F=(a,b,c=0,d=0)=>[a,b,c,d], I=(sick,fx)=>({sick,fx});
const ING = {
 "Anglerfish":I(3,{Glowing:F(.5,.5,15,10)}), "Apple":I(2,{Heal:F(.5,1)}), "Arch Energy":I(6,{MagicPower:F(.625,.375,5,4)}),
 "Blue Berry":I(1,{ManaHeal:F(.5,1)}), "Breakfast Teabag":I(15,{Regeneration:F(.3,.3,30,10),Swiftness:F(.3,.3,30,10),HealRatio:F(.25,.25)}),
 "Choccy Bean":I(4,{Heal:F(.5,.75),Swiftness:F(2,1,5,4)}), "Coconut":I(4,{Heal:F(.5,.5),Swiftness:F(1.5,.75,8,7)}),
 "Glacial Spine":I(8,{FrostEnchant:F(1,.5,12,8),SpinePiercing:F(.75,.25,10,8)}), "Gold Dust":I(3,{Midas:F(.75,.5,10,5)}),
 "Green Teabag":I(15,{ManaCost:F(.1,.1,30,10),ManaRegen:F(.2,.1,30,10)}),
 "Lemon":I(3,{Regeneration:F(.5,.5,0,10),HealRatio:F(.25,.25),Heal:F(.5,.5)}), "Lilicod":I(4,{Lure:F(1,.5,15,10)}),
 "Lime":I(4,{ManaHeal:F(.75,.5),ManaHealRatio:F(.75,.375)}), "Luan Reed":I(0,{Antidote:F(1,.8,30,20),Hunger:F(0,0,0,4)}),
 "Magma Scale":I(8,{Metallic:F(1,.5,12,8),FireEnchant:F(1,.5,10,8)}), "Muted Tulip":I(5,{Silenced:F(1,.35,8,4),ManaCost:F(1,.5,10,5)}),
 "Orange":I(4,{ManaCost:F(.5,.25,5,5)}), "Plum":I(10,{Regeneration:F(1,1.5,3,1),Swiftness:F(1,.5,2,5)}),
 "Polar Fur":I(3,{WarmAndFuzzy:F(.75,.5,20,15)}), "Purebloom":I(3,{Antidote:F(1,.5,30,20)}),
 "Rage Berry":I(3,{Strength:F(.5,.25,8,4)}), "Red Berry":I(2,{Heal:F(1,1)}),
 "Rockolio":I(4,{Metallic:F(1.5,.75,10,5),Slowness:F(.5,.5,10,6)}), "Salmon":I(8,{Regeneration:F(1,.6,7,3),HealRatio:F(1,.5)}),
 "Scrap Metal":I(4,{Metallic:F(.5,.5,8,7)}), "Sea Bass":I(4,{ManaRegen:F(.5,.2,0,7)}), "Secret Spore":I(5,{Invisible:F(1,0,15,10)}),
 "Sinister Fruit":I(4,{HealRatio:F(1,.5),Heal:F(1.5,.5)}), "Stoneflower":I(5,{Metallic:F(1,.5,12,8)}),
 "Sugar":I(4,{Swiftness:F(2.5,1.5,3,2)}), "Sulfur":I(1,{Explosive:F(.25,.75)}), "Sunbell":I(6,{MagicSize:F(1,.5,20,10)}),
 "Swamp Apple":I(3,{Heal:F(1,1.25),Swiftness:F(1,.5,2,5)}), "Yellow Jelly":I(5,{Lure:F(1,.5,10,8)})
};
const MOD = { "Green Slime":{L:.625}, "Shrimp":{L:1.25}, "Pink Slime":{P:.75}, "Magma Slime":{P:1,L:0},
  "Blue Slime":{P:.25,L:.5}, "Venom Gland":{P:.75,L:.375} };

const perms = a => a.length < 2 ? [a] : a.flatMap((v,i) => perms([...a.slice(0,i), ...a.slice(i+1)]).map(p => [v, ...p]));

// จับชื่อที่พิมพ์ผิดหรือไม่ครบ: คืนชื่อเดียวเมื่อชัดเจน ไม่งั้นคืนตัวเลือก
const norm = t => String(t).toLowerCase().replace(/[^a-z]/g, "");
function distance(a, b) {
  let row = [...Array(b.length+1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j-1]+1, row[j]+1, row[j-1] + (a[i-1] !== b[j-1]));
    row = next;
  }
  return row[b.length];
}
function resolve(input, names) {
  const q = norm(input);
  if (!q) return { options: [] };
  const exact = names.find(n => norm(n) === q);
  if (exact) return { name: exact };
  let hits = q.length >= 3 ? names.filter(n => norm(n).includes(q)) : [];
  if (!hits.length) {
    const scored = names.map(n => [distance(q, norm(n)), n]);
    const best = Math.min(...scored.map(x => x[0]));
    if (best <= Math.floor(q.length/4)) hits = scored.filter(x => x[0] === best).map(x => x[1]);
  }
  return hits.length === 1 ? { name: hits[0] } : { options: hits };
}

// ลำดับ modifier มาจาก modifier-order.js ส่วนวัตถุดิบหลักคิดตามลำดับที่หย่อนลงหม้อ
if (typeof require !== "undefined") globalThis.modifierOrder = require("./modifier-order.js").modifierOrder;

function brew({ ingredients = [], stoic = false }) {
  const names = [...Object.keys(ING), ...Object.keys(MOD)], read = {}, fixed = [];
  for (const raw of ingredients) {
    const r = resolve(raw, names);
    if (!r.name) return { error: r.options.length ? '"' + raw + '" could be: ' + r.options.join(", ") : "No recipe data for " + raw };
    if (r.name !== raw) read[raw] = r.name;
    fixed.push(r.name);
  }
  ingredients = fixed;
  const count = new Map();
  for (const n of ingredients) count.set(n, (count.get(n) || 0) + 1);
  const effects = {}, steps = [];
  let sickBase = 0, Sb = 1, modCopies = 0;
  for (const [n, x] of count) {
    if (MOD[n]) { modCopies += x; continue; }
    sickBase += ING[n].sick * x;
    if (ING[n].fx.Heal) Sb *= 1.5**x;
    for (const [name, [bl, l, bt, t]] of Object.entries(ING[n].fx)) (effects[name] ||= []).push({ x, bl, l, bt, t });
  }
  const order = modifierOrder(ingredients.filter(n => MOD[n]));
  for (const n of order) for (const k of ["L", "P"]) if (k in MOD[n]) steps.push([k, MOD[n][k] * count.get(n)]);
  if (!sickBase && !Object.keys(effects).length) return { error: "Add at least one base ingredient" };
  const out = {};
  const weak = (now, solo) => solo ? Math.min(now/solo, 1)*.75 + .25 : 1;
  for (const [name, parts] of Object.entries(effects)) {
    const [first, ...rest] = parts;
    let level = first.bl + first.l*first.x, time = first.bt + first.t*first.x;
    for (const p of rest) {
      const wl = weak(level, p.bl + p.l*p.x), wt = weak(time, p.bt + p.t*p.x);
      level += p.l*p.x*wl; time += p.t*p.x*wt;
    }
    const timed = time > 0;
    for (const [k, v] of steps) {
      if (k === "P") {
        level = timed ? (level+v)*(1+.08*v) : level*(1+.08*v);
        if (timed) time = Math.floor(time / 1.3**v);
      } else {
        level = timed ? level/(1+(1+v)*.5) : level*(1+v*.5);
        time *= 1+v;
      }
    }
    out[name] = [{ level: r4(level), seconds: timed ? r4(time+1) : 0 }];
  }
  let S = sickBase * (Math.sqrt(Sb + .75*modCopies)*.75 + .25);
  for (let i = 0; i < steps.length; i++) S = (S+1)*1.5;
  S = sickBase ? Math.floor(S*.75) + 1 : 0;
  return { readAs: read, effects: out, sickness: stoic ? r4(S*.7) : S };
}
// ลองทุกส่วนผสม จัดอันดับตามเลเวล
function effectName(effect) {
  const all = [...new Set(Object.values(ING).flatMap(i => Object.keys(i.fx)))];
  let name = resolve(effect, all).name;
  if (!name) {
    const scored = all.map(n => [distance(norm(effect), norm(n)), n]).sort((a, b) => a[0]-b[0]);
    if (scored[0][0] <= norm(effect).length/3 && scored[0][0] < scored[1][0]) name = scored[0][1];
  }
  if (!name) return { error: "Unknown effect. Choose from: " + all.join(", ") };
  return name ? { name } : { error: "Unknown effect. Choose from: " + all.join(", ") };
}

function allRecipes(name, slots) {
  const bases = Object.keys(ING).filter(n => ING[n].fx[name]);
  const pool = [...bases, ...Object.keys(MOD)], found = [];
  const add = (picked, from) => {
    const types = [...new Set(picked)], main = types.filter(n => bases.includes(n));
    if (main.length) {
      // ลำดับที่หย่อนมีผลทั้งวัตถุดิบหลักและ modifier จึงลองทุกแบบ
      const group = list => list.flatMap(n => picked.filter(x => x === n));
      for (const b of perms(main)) for (const m of perms(types.filter(n => MOD[n]))) {
        const ingredients = [...group(b), ...group(m)];
        const r = brew({ ingredients });
        if (r.error) continue;
        const o = r.effects[name][0];
        found.push({ ingredients, level: o.level, seconds: o.seconds, sickness: r.sickness });
      }
    }
    if (picked.length < slots) for (let i = from; i < pool.length; i++) add([...picked, pool[i]], i);
  };
  add([], 0);
  return found;
}

const clampSlots = n => Math.min(Math.max(Math.floor(n) || 5, 1), 5);

function bestPotion({ effect, slots = 5, level, healHp, minSeconds, maxSeconds }) {
  const { name, error } = effectName(effect);
  if (error) return { error };
  slots = clampSlots(slots);
  const found = allRecipes(name, slots);
  // level = เลขที่เห็นในเกม 2 ตำแหน่ง ตรงกับแบบใดแบบหนึ่งก็นับ
  const two = v => [Math.floor(v*100)/100, Math.floor(v*100 + 1e-7)/100];
  const hp = Number.isFinite(healHp);
  if (hp && name !== "Heal") return { error: "healHp only applies to Heal" };
  const target = hp ? healHp : level, value = f => hp ? f.level*15 : f.level;
  const inTime = found.filter(f =>
    (!Number.isFinite(minSeconds) || f.seconds >= minSeconds - 1e-7) &&
    (!Number.isFinite(maxSeconds) || Math.floor(f.seconds) <= maxSeconds));
  if (!inTime.length) return { error: "No " + name + " recipe has that duration" };
  let wanted = Number.isFinite(target) ? inTime.filter(f => two(value(f)).includes(target)) : inTime;
  const exact = wanted.length > 0;
  if (!exact) wanted = inTime;
  wanted.sort(Number.isFinite(target)
    ? (a, b) => (exact ? 0 : Math.abs(value(a)-target) - Math.abs(value(b)-target)) || a.ingredients.length-b.ingredients.length || a.sickness-b.sickness
    : (a, b) => b.level-a.level || b.seconds-a.seconds || a.sickness-b.sickness);
  const seen = new Set(), best = wanted.filter(f => {
    const k = f.level + "/" + f.seconds + "/" + [...f.ingredients].sort();
    return !seen.has(k) && seen.add(k);
  }).slice(0, 3);
  return { effect: name, slots, exact, best };
}

if (typeof module !== "undefined") module.exports = { damageDealt, damageTaken, brew, bestPotion, fmt, resolve, DR, ING, MOD };
