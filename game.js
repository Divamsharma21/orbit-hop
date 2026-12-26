const $ = id => document.getElementById(id);
const cv = $('game'), c = cv.getContext('2d');
const HUES = ['#ff6b9d','#ffd166','#5ef2c2','#6cc6ff','#c89bff'];
const SKINS = [['#ffffff',0],['#5ef2c2',50],['#ffd166',150],['#ff6b9d',400],['#c89bff',1000],['#ff8c42',1500],['#6cc6ff',2200],['#b8ff5e',3000],['#ff4d4d',4000],['rainbow',6000]];
const ICON = { shield: '🛡️', slow: '🐢', magnet: '🧲' };
const GOALS = [['score','Score 30 in one run',30],['combo','Reach a x4 combo',4],['power','Collect 2 power-ups in one run',2],['moving','Catch 4 moving planets in one run',4]];
const day = (o = 0) => new Date(Date.now() - o * 864e5).toDateString();
const goal = GOALS[Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) % 4];
let run, shield, slow, magnet, clock = 0, pick = 0, ranks = [], daily = {};
try { ranks = JSON.parse(localStorage.getItem('oh_ranks')) || []; daily = JSON.parse(localStorage.getItem('oh_daily')) || {}; pick = +localStorage.getItem('oh_skin') || 0; $('name').value = localStorage.getItem('oh_name') || ''; } catch (e) {}
const save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
let planets, me, trail, bits, score, combo, cam, tide, state = 'menu', audio, muted = false, last = 0, vw, vh, scale;
let best = 0, total = 0;
try { best = +localStorage.getItem('oh_best') || 0; total = +localStorage.getItem('oh_total') || 0; } catch (e) {}
const paint = s => s === 'rainbow' ? `hsl(${clock * 200 % 360},100%,65%)` : s;
const skin = () => duel ? ['#5ef2c2', '#ff9f5a'][duel.scores.length] : paint(SKINS[pick][0]);
const TITLES = [[120,'Cosmic Legend 👑'],[80,'Galaxy Master 🌌'],[50,'Orbit Ace 🚀'],[25,'Comet Rider ☄️'],[10,'Star Hopper ⭐'],[0,'Rookie 🌱']];
const title = s => TITLES.find(t => s >= t[0])[1];
const BOTS = [['Bot Nova',15],['Bot Zed',35],['Bot Orion',70],['Bot Titan',130]].map(([name, score]) => ({ name: '🤖 ' + name, score }));
let duel = null, rng = Math.random;
function unique(list) {
  const top = {};
  for (const r of list) if (!top[r.name] || r.score > top[r.name].score) top[r.name] = r;
  return Object.values(top).sort((a, b) => b.score - a.score).slice(0, 10);
}
function board(names, scores, turn) {
  const bar = $('board');
  bar.hidden = !names; $('score').hidden = !!names;
  if (!names) return;
  bar.innerHTML = '';
  names.forEach((n, i) => {
    const d = document.createElement('div');
    d.className = 'p' + i + (i === turn ? ' turn' : '');
    for (const [tag, text] of [['small', i === turn ? 'Your turn' : scores[i] === undefined ? 'Waiting' : 'Done'], ['span', n], ['b', scores[i] ?? '–']]) {
      const el = document.createElement(tag); el.textContent = text; d.append(el);
    }
    bar.append(d);
  });
}
const live = () => { if (duel) board(duel.names, [...duel.scores, score], duel.scores.length); };
function menu() {
  $('skins').innerHTML = '';
  SKINS.forEach((s, i) => {
    const b = document.createElement('button'), locked = total < s[1];
    b.style.background = s[0] === 'rainbow' ? 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' : s[0];
    b.className = i === pick ? 'on' : ''; b.disabled = locked; b.title = locked ? `Unlocks at ${s[1]} points` : 'Use this comet';
    b.onclick = () => { pick = i; save('oh_skin', i); menu(); };
    $('skins').append(b);
  });
  $('daily').textContent = `Today: ${goal[1]} ${daily.date === day() ? '✅' : '(+50)'} 🔥 ${daily.date === day() || daily.date === day(1) ? daily.streak : 0}`;
  $('ranks').innerHTML = '';
  const me_ = $('name').value.trim() || 'Player';
  for (const r of unique([...ranks, ...BOTS])) {
    const li = document.createElement('li');
    li.textContent = `${r.name}: ${r.score} · ${title(r.score)}`;
    if (r.name === me_) li.className = 'mine';
    $('ranks').append(li);
  }
}

function resize() {
  const d = devicePixelRatio || 1;
  cv.width = innerWidth * d; cv.height = innerHeight * d;
  scale = Math.min(innerWidth / 400, innerHeight / 640);
  vw = innerWidth / scale; vh = innerHeight / scale; scale *= d;
}
function beep(f, dur = .12) {
  if (muted || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = 'triangle'; o.frequency.value = f;
  g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(audio.destination); o.start(); o.stop(t + dur);
}
function addPlanet() {
  const p = planets[planets.length - 1];
  let x; do x = rng() * 280 - 140; while (Math.abs(x - p.x) < 60);
  planets.push({ x, y: p.y - 130 - rng() * 50, r: Math.max(12, 24 - score * .3), color: HUES[planets.length % 5],
    base: x, amp: score >= 8 && planets.length % 3 === 0 ? 45 : 0, power: rng() < .14 ? Object.keys(ICON)[rng() * 3 | 0] : null });
}
function reset() {
  planets = [{ x: 0, y: 0, r: 24, color: HUES[0] }]; score = 0; combo = 0;
  while (planets.length < 8) addPlanet();
  me = { on: planets[0], a: Math.PI / 2, dir: 1, x: 0, y: 44, vx: 0, vy: 0, t: 0 };
  run = { combo: 0, power: 0, moving: 0 }; shield = false; slow = magnet = 0; trail = []; bits = []; cam = -100; tide = 320; $('score').textContent = 0;
}
function start() {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  audio.resume(); save('oh_name', $('name').value.trim()); $('name').blur(); if (duel) { let s = duel.seed; rng = () => (s = s * 16807 % 2147483647) / 2147483647; } else rng = Math.random;
  reset(); board(null); live(); state = 'play'; $('screen').hidden = true;
}
function tap() {
  if (state !== 'play' || !me.on) return;
  me.vx = -Math.sin(me.a) * me.dir * 540; me.vy = Math.cos(me.a) * me.dir * 540;
  me.from = me.on; me.on = null; me.t = 0; beep(330);
}
function land(p) {
  const dx = p.x - me.x, dy = p.y - me.y, miss = Math.abs(dx * me.vy - dy * me.vx) / 540;
  me.on = p; me.a = Math.atan2(-dy, -dx); me.dir = -dx * me.vy + dy * me.vx > 0 ? 1 : -1;
  const steps = planets.indexOf(p) - planets.indexOf(me.from);
  combo = miss < 14 ? combo + 1 : 0;
  score += steps + Math.min(combo, 5); total += steps + Math.min(combo, 5);
  if (p.power) {
    run.power++; beep(1000, .3);
    if (p.power === 'shield') shield = true; else if (p.power === 'slow') slow = 8; else magnet = 8;
    p.power = null;
  }
  if (p.amp) run.moving++;
  run.combo = Math.max(run.combo, combo);
  const have = { score, ...run }[goal[0]];
  if (daily.date !== day() && have >= goal[2]) {
    daily = { date: day(), streak: daily.date === day(1) ? daily.streak + 1 : 1 };
    total += 50; save('oh_daily', JSON.stringify(daily)); save('oh_total', total); beep(1300, .5);
  }
  $('score').textContent = score; live(); beep(440 + combo * 90, .2);
  for (let i = 0; i < 24; i++) bits.push({ x: me.x, y: me.y, vx: Math.random() * 300 - 150, vy: Math.random() * 300 - 150, t: .6, color: p.color });
  while (planets.length - planets.indexOf(p) < 8) addPlanet();
}
function end() {
  if (shield) {
    shield = false; combo = 0; me.on = me.on || me.from; me.a = Math.PI / 2; tide = me.on.y + 280; beep(700, .4); return;
  }
  state = 'over'; beep(100, .5);
  const record = score > best; best = Math.max(best, score);
  try { localStorage.setItem('oh_best', best); localStorage.setItem('oh_total', total); } catch (e) {}
  $('title').textContent = record ? 'New best!' : 'So close';
  $('msg').textContent = `Score ${score}. Best ${best}.`;
  const next = SKINS.find(s => total < s[1]);
  $('goal').textContent = next ? `${next[1] - total} more points to unlock a new comet colour` : 'All comet colours unlocked';
  $('start').textContent = 'Play again';
  if (score > 0) {
    ranks = unique([...ranks, { name: duel ? duel.names[duel.scores.length] : $('name').value.trim() || 'Player', score }]);
    save('oh_ranks', JSON.stringify(ranks));
  }
  $('msg').textContent += ` You are a ${title(score)}`;
  if (duel) {
    duel.scores.push(score);
    board(duel.names, duel.scores, -1);
    const [p, q] = duel.names, [x, y] = duel.scores;
    if (duel.scores.length === 1) {
      $('title').textContent = `${q}, your turn`; $('msg').textContent = `${p} scored ${x}. Can you beat it?`; $('start').textContent = `Start ${q}'s turn`;
    } else {
      $('title').textContent = x === y ? 'It’s a tie!' : `${x > y ? p : q} wins!`; $('msg').textContent = `${p} ${x}, ${q} ${y}`;
      duel = null; $('start').textContent = 'Play solo';
    }
  }
  menu();
  setTimeout(() => $('screen').hidden = false, 350);
}
function update(dt) {
  clock += dt; slow -= dt; magnet -= dt;
  for (const p of planets) if (p.amp) p.x = p.base + Math.sin(clock * 1.5 + p.y) * p.amp;
  if (me.on) {
    me.a += me.dir * Math.min(3 + score * .04, 6) * dt;
    me.x = me.on.x + Math.cos(me.a) * 44; me.y = me.on.y + Math.sin(me.a) * 44;
  } else for (let i = 0; i < 4 && !me.on; i++) {
    me.x += me.vx * dt / 4; me.y += me.vy * dt / 4; me.t += dt / 4;
    const p = planets.find(p => p !== me.from && Math.hypot(p.x - me.x, p.y - me.y) < (magnet > 0 ? 72 : 48));
    if (p) land(p);
  }
  cam += (Math.min(cam, (me.on || me).y - 100) - cam) * Math.min(1, dt * 5);
  if (score > 0) tide -= Math.min(18 + score * 1.2, 75) * (slow > 0 ? .4 : 1) * dt;
  tide = Math.min(tide, cam + vh / 2 + 60);
  trail.push({ x: me.x, y: me.y }); if (trail.length > 20) trail.shift();
  if (me.y > tide || (!me.on && (me.t > 1.6 || Math.abs(me.x) > 240))) end();
}
function dot(x, y, r, color, alpha = 1) {
  c.globalAlpha = alpha; c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha = 1;
}
function draw(dt) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  c.setTransform(scale, 0, 0, scale, cv.width / 2, cv.height / 2 - cam * scale);
  for (let i = 0; i < 60; i++) dot((i * 137 % 100 / 100 - .5) * vw, cam - vh / 2 + ((i * 89 - cam * .3) % vh + vh) % vh, 1.2, '#fff', .4);
  for (const p of planets) {
    dot(p.x, p.y, p.r + 10, p.color, .18); dot(p.x, p.y, p.r, p.color);
    c.strokeStyle = '#ffffff33'; c.setLineDash([4, 8]); c.beginPath(); c.arc(p.x, p.y, 44, 0, 7); c.stroke(); c.setLineDash([]);
    if (p.power) { c.font = '18px system-ui'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(ICON[p.power], p.x, p.y + 6); }
  }
  if (me.on && score < 5) for (let i = 1; i < 6; i++) dot(me.x - Math.sin(me.a) * me.dir * i * 16, me.y + Math.cos(me.a) * me.dir * i * 16, 2, '#fff', 1 - i / 7);
  trail.forEach((t, i) => dot(t.x, t.y, i / 3, skin(), i / 25));
  dot(me.x, me.y, 8, skin());
  if (duel && state === 'play') {
    c.font = 'bold 14px system-ui'; c.textAlign = 'center'; c.fillStyle = skin();
    c.fillText(duel.names[duel.scores.length], me.x, me.y - 16);
  }
  for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; dot(b.x, b.y, 3, b.color, Math.max(0, b.t)); }
  bits = bits.filter(b => b.t > 0);
  c.globalAlpha = .45; c.fillStyle = '#ff3d6e'; c.fillRect(-vw / 2, tide, vw, vh); c.globalAlpha = 1;
  if (shield) dot(me.x, me.y, 15, '#6cc6ff', .35);
  c.font = '20px system-ui'; c.textAlign = 'center'; c.fillStyle = '#fff';
  c.fillText([shield && '🛡️', slow > 0 && `🐢 ${Math.ceil(slow)}`, magnet > 0 && `🧲 ${Math.ceil(magnet)}`].filter(Boolean).join('  '), 0, cam - vh / 2 + 158);
  if (combo > 1) { c.fillStyle = '#ffd166'; c.font = 'bold 20px system-ui'; c.textAlign = 'center'; c.fillText(`Combo x${Math.min(combo, 5)}`, 0, cam - vh / 2 + 130); }
}
function loop(t) {
  const dt = Math.min((t - last) / 1000, 1 / 30); last = t;
  if (state === 'play' && !document.hidden) update(dt);
  draw(dt); requestAnimationFrame(loop);
}
$('start').onclick = e => { e.target.blur(); start(); };
$('battle').onclick = e => {
  e.target.blur(); $('p1').value = $('name').value; $('setup').hidden = false; $('p1').focus();
};
$('back').onclick = () => $('setup').hidden = true;
$('go').onclick = e => {
  e.target.blur();
  const p = $('p1').value.trim(), q = $('p2').value.trim();
  if (!p || !q || p === q) { $('warn').textContent = 'Enter two different names.'; return; }
  $('warn').textContent = ''; $('setup').hidden = true;
  duel = { names: [p, q], scores: [], seed: 1 + Math.floor(Math.random() * 1e9) }; start();
};
cv.addEventListener('pointerdown', tap);
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat && e.target.tagName !== 'INPUT') { e.preventDefault(); tap(); } });
addEventListener('resize', resize);
resize(); reset(); menu(); requestAnimationFrame(loop);
