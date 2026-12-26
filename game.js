const $ = id => document.getElementById(id);
const cv = $('game'), c = cv.getContext('2d');
const HUES = ['#ff6b9d','#ffd166','#5ef2c2','#6cc6ff','#c89bff'];
const SKINS = [['#ffffff',0],['#5ef2c2',50],['#ffd166',150],['#ff6b9d',400],['#c89bff',1000]];
let planets, me, trail, bits, score, combo, cam, tide, state = 'menu', audio, muted = false, last = 0, vw, vh, scale;
let best = 0, total = 0;
try { best = +localStorage.getItem('oh_best') || 0; total = +localStorage.getItem('oh_total') || 0; } catch (e) {}
const skin = () => SKINS.filter(s => total >= s[1]).pop()[0];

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
  let x; do x = Math.random() * 280 - 140; while (Math.abs(x - p.x) < 60);
  planets.push({ x, y: p.y - 130 - Math.random() * 50, r: Math.max(12, 24 - score * .3), color: HUES[planets.length % 5] });
}
function reset() {
  planets = [{ x: 0, y: 0, r: 24, color: HUES[0] }]; score = 0; combo = 0;
  while (planets.length < 8) addPlanet();
  me = { on: planets[0], a: Math.PI / 2, dir: 1, x: 0, y: 44, vx: 0, vy: 0, t: 0 };
  trail = []; bits = []; cam = -100; tide = 320; $('score').textContent = 0;
}
function start() {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  audio.resume(); reset(); state = 'play'; $('screen').hidden = true;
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
  $('score').textContent = score; beep(440 + combo * 90, .2);
  for (let i = 0; i < 24; i++) bits.push({ x: me.x, y: me.y, vx: Math.random() * 300 - 150, vy: Math.random() * 300 - 150, t: .6, color: p.color });
  while (planets.length - planets.indexOf(p) < 8) addPlanet();
}
function end() {
  state = 'over'; beep(100, .5);
  const record = score > best; best = Math.max(best, score);
  try { localStorage.setItem('oh_best', best); localStorage.setItem('oh_total', total); } catch (e) {}
  $('title').textContent = record ? 'New best!' : 'So close';
  $('msg').textContent = `Score ${score}. Best ${best}.`;
  const next = SKINS.find(s => total < s[1]);
  $('goal').textContent = next ? `${next[1] - total} more points to unlock a new comet colour` : 'All comet colours unlocked';
  $('start').textContent = 'Play again';
  setTimeout(() => $('screen').hidden = false, 350);
}
function update(dt) {
  if (me.on) {
    me.a += me.dir * Math.min(3 + score * .04, 6) * dt;
    me.x = me.on.x + Math.cos(me.a) * 44; me.y = me.on.y + Math.sin(me.a) * 44;
  } else for (let i = 0; i < 4 && !me.on; i++) {
    me.x += me.vx * dt / 4; me.y += me.vy * dt / 4; me.t += dt / 4;
    const p = planets.find(p => p !== me.from && Math.hypot(p.x - me.x, p.y - me.y) < 48);
    if (p) land(p);
  }
  cam += (Math.min(cam, (me.on || me).y - 100) - cam) * Math.min(1, dt * 5);
  if (score > 0) tide -= Math.min(18 + score * 1.2, 75) * dt;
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
  }
  if (me.on && score < 5) for (let i = 1; i < 6; i++) dot(me.x - Math.sin(me.a) * me.dir * i * 16, me.y + Math.cos(me.a) * me.dir * i * 16, 2, '#fff', 1 - i / 7);
  trail.forEach((t, i) => dot(t.x, t.y, i / 3, skin(), i / 25));
  dot(me.x, me.y, 8, skin());
  for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; dot(b.x, b.y, 3, b.color, Math.max(0, b.t)); }
  bits = bits.filter(b => b.t > 0);
  c.globalAlpha = .45; c.fillStyle = '#ff3d6e'; c.fillRect(-vw / 2, tide, vw, vh); c.globalAlpha = 1;
  if (combo > 1) { c.fillStyle = '#ffd166'; c.font = 'bold 20px system-ui'; c.textAlign = 'center'; c.fillText(`Combo x${Math.min(combo, 5)}`, 0, cam - vh / 2 + 100); }
}
function loop(t) {
  const dt = Math.min((t - last) / 1000, 1 / 30); last = t;
  if (state === 'play' && !document.hidden) update(dt);
  draw(dt); requestAnimationFrame(loop);
}
$('start').onclick = e => { e.target.blur(); start(); };
$('mute').onclick = e => { muted = !muted; e.target.textContent = muted ? '🔇' : '🔊'; e.target.blur(); };
cv.addEventListener('pointerdown', tap);
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); tap(); } });
addEventListener('resize', resize);
resize(); reset(); requestAnimationFrame(loop);
