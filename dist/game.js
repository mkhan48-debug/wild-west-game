const $ = (id) => document.getElementById(id);
const canvas = $('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

const ui = {
  shell: $('gameShell'),
  hud: $('hud'),
  hearts: $('hearts'),
  deadeyeFill: $('deadeyeFill'),
  chapterLabel: $('chapterLabel'),
  objectiveText: $('objectiveText'),
  objectiveProgress: $('objectiveProgress'),
  score: $('scoreText'),
  ammo: $('ammo'),
  bossHud: $('bossHud'),
  bossFill: $('bossFill'),
  toast: $('toast'),
  live: $('liveRegion'),
  title: $('titleScreen'),
  best: $('bestScoreTitle'),
  story: $('storyScreen'),
  storyNum: $('storyNumber'),
  storyOverline: $('storyOverline'),
  storyTitle: $('storyTitle'),
  storyBody: $('storyBody'),
  chapterCard: $('chapterCard'),
  chapterCardNum: $('chapterCardNum'),
  chapterCardTitle: $('chapterCardTitle'),
  chapterCardText: $('chapterCardText'),
  upgrade: $('upgradeScreen'),
  upgradeCards: $('upgradeCards'),
  pause: $('pauseScreen'),
  result: $('resultScreen'),
  resultKicker: $('resultKicker'),
  resultTitle: $('resultTitle'),
  resultBody: $('resultBody'),
  rank: $('rankText'),
  finalScore: $('finalScore'),
  finalKills: $('finalKills'),
  finalAccuracy: $('finalAccuracy'),
  finalCombo: $('finalCombo'),
  help: $('helpDialog'),
  touch: $('touchControls'),
  movePad: $('movePad'),
  moveKnob: $('moveKnob')
};

const SAVE_KEY = 'jane-calico:blood-moon:v1';
const TAU = Math.PI * 2;
const STEP = 1 / 60;
const coarsePointer = matchMedia('(pointer: coarse)');
let W = innerWidth;
let H = innerHeight;
let DPR = 1;
let raf = 0;
let lastTime = performance.now();
let accumulator = 0;
let storyIndex = 0;
let helpPausedGame = false;
let toastTimer = 0;

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const choose = (arr) => arr[(Math.random() * arr.length) | 0];
const dist2 = (a, b) => {
  const x = a.x - b.x;
  const y = a.y - b.y;
  return x * x + y * y;
};
const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const circleHit = (a, b) => {
  const r = a.r + b.r;
  return dist2(a, b) <= r * r;
};
const money = (n) => '$' + Math.max(0, Math.floor(n)).toString().padStart(4, '0');
const segmentCircle = (x1, y1, x2, y2, cx, cy, r) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = dx * dx + dy * dy || 1;
  const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / len, 0, 1);
  const px = x1 + t * dx - cx;
  const py = y1 + t * dy - cy;
  return px * px + py * py <= r * r;
};

function loadSave() {
  const fallback = {
    bestScore: 0,
    bestRank: 'DRIFTER',
    muted: false,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    completed: false
  };
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      bestScore: Number.isFinite(parsed.bestScore) ? Math.max(0, parsed.bestScore) : 0,
      bestRank: typeof parsed.bestRank === 'string' ? parsed.bestRank : 'DRIFTER',
      muted: Boolean(parsed.muted),
      reducedMotion: Boolean(parsed.reducedMotion ?? fallback.reducedMotion),
      completed: Boolean(parsed.completed)
    };
  } catch {
    return fallback;
  }
}

let save = loadSave();

function persist() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // The game remains fully playable when storage is unavailable.
  }
}

const input = {
  keys: new Set(),
  pressed: new Set(),
  pointer: { x: W * 0.65, y: H * 0.5, active: false, down: false },
  touchMove: { x: 0, y: 0 },
  touchFire: false,
  movePointer: null
};

const state = {
  mode: 'title',
  pausedFrom: null
};

const chapters = [
  {
    label: 'CHAPTER I',
    title: 'DUST AT SUNDOWN',
    card: 'Hold Perdition’s main street until the bell stops tolling.',
    objective: 'Hold the main street',
    target: 12,
    type: 'kills'
  },
  {
    label: 'CHAPTER II',
    title: 'THE HOLLOW CHAPEL',
    card: 'Break the three cursed coffins before the graveyard wakes.',
    objective: 'Destroy the cursed coffins',
    target: 3,
    type: 'coffins'
  },
  {
    label: 'CHAPTER III',
    title: 'THE MIDNIGHT TRAIN',
    card: 'Board Vale’s train. Leave no monster standing.',
    objective: 'Clear the midnight train',
    target: 16,
    type: 'kills'
  },
  {
    label: 'FINAL DUEL',
    title: 'THE RAIL BARON',
    card: 'Silas Vale has owned every soul in Perdition. Take yours back.',
    objective: 'Defeat Silas Vale',
    target: 1,
    type: 'boss'
  }
];

const stories = [
  {
    num: '01',
    over: 'PERDITION, NEW MEXICO · 1891',
    title: 'The sun went down.<br>The dead got up.',
    body: 'Rail baron Silas Vale bought the town’s water, its chapel, and every lawman but one. Tonight, his midnight train carries something hungry.',
    button: 'RIDE ON'
  },
  {
    num: '02',
    over: 'THE LAST SILVER STAR',
    title: 'Her name is<br>Jane Calico.',
    body: 'Marshal. Outlaw. The finest shot west of a bad decision. Six silver rounds stand between Perdition and a hunger that never dies.',
    button: 'DRAW'
  },
  {
    num: '03',
    over: 'ONE NIGHT · ONE BOUNTY',
    title: 'Make every<br>round count.',
    body: 'Break the coffins. Board the train. Put Silas Vale in the ground before the blood moon reaches high heaven.',
    button: 'BEGIN'
  }
];

const enemyStats = {
  thrall: { hp: 36, speed: 76, r: 19, value: 70, damage: 1 },
  runner: { hp: 24, speed: 142, r: 15, value: 95, damage: 1 },
  bat: { hp: 14, speed: 172, r: 12, value: 55, damage: 1 },
  shooter: { hp: 55, speed: 50, r: 20, value: 130, damage: 1 },
  gunslinger: { hp: 86, speed: 72, r: 22, value: 190, damage: 1 },
  boss: { hp: 680, speed: 64, r: 44, value: 2500, damage: 1 }
};

const upgrades = [
  { id: 'quickdraw', icon: '✦', mark: 'I', name: 'Quickdraw', text: 'Fire 18% faster. Silver travels before fear can blink.', cap: 3 },
  { id: 'silver', icon: '◆', mark: 'II', name: 'Silver Teeth', text: 'Every round deals 25% more damage.', cap: 3 },
  { id: 'heart', icon: '♥', mark: 'III', name: 'Hard to Kill', text: 'Gain one maximum heart and heal fully.', cap: 2 },
  { id: 'ricochet', icon: '⌁', mark: 'IV', name: 'Bank Shot', text: 'Rounds punch through one extra vampire.', cap: 2 },
  { id: 'lastRound', icon: '•', mark: 'V', name: 'Final Word', text: 'The last round explodes in holy silver.', cap: 1 },
  { id: 'deadeye', icon: '◉', mark: 'VI', name: 'Cold Focus', text: 'Deadeye lasts 35% longer and fills faster.', cap: 2 },
  { id: 'boots', icon: '↝', mark: 'VII', name: 'Gravewind Boots', text: 'Dodge recovers 25% faster.', cap: 2 },
  { id: 'holyTrail', icon: '✧', mark: 'VIII', name: 'Hallowed Dust', text: 'Dodge leaves a burning trail behind Jane.', cap: 1 }
];

const stars = Array.from({ length: 125 }, () => ({
  x: Math.random(),
  y: Math.random() * 0.64,
  s: rand(.4, 1.8),
  a: rand(.15, .65)
}));

const game = {
  runId: 0,
  player: null,
  stage: 0,
  progress: 0,
  stageKills: 0,
  score: 0,
  kills: 0,
  shots: 0,
  hits: 0,
  combo: 0,
  bestCombo: 0,
  comboTimer: 0,
  stageTime: 0,
  worldTime: 0,
  spawnTimer: 0,
  startDelay: 0,
  stageEnding: false,
  bossPhaseAnnounced: false,
  bullets: [],
  enemyBullets: [],
  enemies: [],
  particles: [],
  pickups: [],
  coffins: [],
  floaters: [],
  hazards: [],
  shake: 0,
  flash: 0,
  slowFlash: 0,
  upgrades: Object.create(null)
};

function createPlayer() {
  return {
    x: W * .5,
    y: H * .58,
    r: 17,
    angle: -Math.PI / 2,
    speed: Math.min(W, H) < 650 ? 245 : 285,
    health: 5,
    maxHealth: 5,
    ammo: 6,
    maxAmmo: 6,
    fireCooldown: 0,
    reload: 0,
    invuln: 0,
    dash: 0,
    dashCooldown: 0,
    dashAngle: 0,
    deadeye: 0,
    deadeyeActive: 0,
    trailTick: 0,
    hurtPulse: 0
  };
}

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicTimer = 0;
    this.step = 0;
  }

  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = save.muted ? 0 : .72;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      try { await this.ctx.resume(); } catch { /* ignored */ }
    }
  }

  setMuted(value) {
    save.muted = value;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(value ? 0 : .72, this.ctx.currentTime, .025);
    }
    persist();
  }

  tone(freq, duration, volume, type = 'sine', slide = 1, delay = 0) {
    if (!this.ctx || save.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), now + duration);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + .02);
  }

  noise(duration, volume, cutoff = 1400, delay = 0) {
    if (!this.ctx || save.muted) return;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime + delay;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    src.buffer = buffer;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
  }

  sfx(name) {
    if (name === 'shoot') {
      this.noise(.11, .15, 2600);
      this.tone(128, .1, .09, 'square', .42);
    } else if (name === 'hit') {
      this.tone(180, .06, .055, 'square', .55);
    } else if (name === 'kill') {
      this.tone(210, .11, .065, 'sawtooth', 1.75);
    } else if (name === 'reload') {
      this.tone(920, .035, .04, 'square', .7);
      this.tone(740, .045, .035, 'square', .82, .16);
    } else if (name === 'dash') {
      this.noise(.17, .07, 850);
      this.tone(120, .14, .045, 'sine', 1.8);
    } else if (name === 'hurt') {
      this.tone(92, .25, .12, 'sawtooth', .55);
      this.noise(.2, .05, 500);
    } else if (name === 'pickup') {
      this.tone(540, .08, .045, 'sine', 1.45);
      this.tone(780, .12, .035, 'sine', 1.2, .07);
    } else if (name === 'deadeye') {
      this.tone(74, .7, .12, 'sawtooth', .78);
      this.tone(420, .45, .035, 'sine', .65, .08);
    } else if (name === 'empty') {
      this.tone(310, .04, .025, 'square', .75);
    } else if (name === 'boss') {
      this.tone(48, 1.15, .14, 'sawtooth', .72);
      this.tone(73, .9, .08, 'sine', .8, .16);
    } else if (name === 'win') {
      [196, 247, 294, 392].forEach((n, i) => this.tone(n, .65, .055, 'triangle', 1.01, i * .16));
    }
  }

  update(dt) {
    if (!this.ctx || save.muted || state.mode !== 'playing' || game.startDelay > 0) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    const boss = game.stage === 3;
    const interval = boss ? .34 : .52;
    this.musicTimer = interval;
    const roots = boss ? [55, 55, 65, 49] : [73, 82, 65, 73, 55, 65];
    const root = roots[this.step % roots.length];
    this.tone(root, interval * .78, boss ? .035 : .025, 'triangle', .985);
    if (this.step % 2 === 0) {
      this.noise(.035, boss ? .018 : .011, 260);
    }
    if (this.step % 4 === 2) {
      this.tone(root * 2.5, .12, .012, 'sine', .72);
    }
    this.step++;
  }
}

const audio = new AudioEngine();

function resize() {
  W = Math.max(320, innerWidth);
  H = Math.max(320, innerHeight);
  DPR = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.floor(W * DPR);
  canvas.height = Math.floor(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (game.player) {
    game.player.x = clamp(game.player.x, 44, W - 44);
    game.player.y = clamp(game.player.y, 88, H - 44);
  }
}

function setMode(mode) {
  state.mode = mode;
  const playing = mode === 'playing';
  ui.hud.classList.toggle('is-hidden', !playing && mode !== 'paused');
  ui.touch.classList.toggle('is-hidden', !playing || !coarsePointer.matches);
}

function announce(text) {
  ui.live.textContent = '';
  requestAnimationFrame(() => { ui.live.textContent = text; });
}

function showToast(text, duration = 1.8) {
  ui.toast.textContent = text;
  ui.toast.classList.remove('is-hidden');
  toastTimer = duration;
}

function updateSettingsUI() {
  const sound = save.muted ? 'SOUND OFF' : 'SOUND ON';
  $('muteBtn').textContent = sound;
  $('pauseMuteBtn').textContent = sound;
  $('muteBtn').setAttribute('aria-pressed', String(save.muted));
  $('motionBtn').textContent = save.reducedMotion ? 'MOTION REDUCED' : 'MOTION FULL';
  $('motionBtn').setAttribute('aria-pressed', String(save.reducedMotion));
  document.body.classList.toggle('reduced-motion', save.reducedMotion);
  ui.best.textContent = 'BEST BOUNTY — ' + money(save.bestScore);
}

function showStory(index) {
  const s = stories[index];
  storyIndex = index;
  ui.storyNum.textContent = s.num;
  ui.storyOverline.textContent = s.over;
  ui.storyTitle.innerHTML = s.title;
  ui.storyBody.textContent = s.body;
  $('storyNextBtn').textContent = s.button;
}

async function beginStory() {
  await audio.unlock();
  ui.title.classList.add('is-hidden');
  ui.story.classList.remove('is-hidden');
  ui.shell.classList.add('cinematic');
  setMode('story');
  showStory(0);
}

function nextStory() {
  audio.sfx('pickup');
  if (storyIndex < stories.length - 1) {
    showStory(storyIndex + 1);
  } else {
    startRun();
  }
}

function resetGameData() {
  game.runId++;
  game.player = createPlayer();
  game.stage = 0;
  game.progress = 0;
  game.stageKills = 0;
  game.score = 0;
  game.kills = 0;
  game.shots = 0;
  game.hits = 0;
  game.combo = 0;
  game.bestCombo = 0;
  game.comboTimer = 0;
  game.stageTime = 0;
  game.worldTime = 0;
  game.spawnTimer = 0;
  game.startDelay = 0;
  game.stageEnding = false;
  game.bossPhaseAnnounced = false;
  game.bullets.length = 0;
  game.enemyBullets.length = 0;
  game.enemies.length = 0;
  game.particles.length = 0;
  game.pickups.length = 0;
  game.coffins.length = 0;
  game.floaters.length = 0;
  game.hazards.length = 0;
  game.shake = 0;
  game.flash = 0;
  game.slowFlash = 0;
  game.upgrades = Object.create(null);
  input.keys.clear();
  input.pressed.clear();
  input.pointer.down = false;
  input.touchFire = false;
  input.touchMove.x = 0;
  input.touchMove.y = 0;
}

function startRun() {
  ui.title.classList.add('is-hidden');
  ui.story.classList.add('is-hidden');
  ui.pause.classList.add('is-hidden');
  ui.result.classList.add('is-hidden');
  ui.upgrade.classList.add('is-hidden');
  ui.shell.classList.remove('cinematic');
  resetGameData();
  startStage(0);
  setMode('playing');
  canvas.focus({ preventScroll: true });
}

function showChapter(index) {
  const c = chapters[index];
  ui.chapterCardNum.textContent = c.label;
  ui.chapterCardTitle.textContent = c.title;
  ui.chapterCardText.textContent = c.card;
  ui.chapterCard.classList.remove('is-hidden');
  ui.chapterCard.style.animation = 'none';
  void ui.chapterCard.offsetWidth;
  ui.chapterCard.style.animation = '';
  setTimeout(() => ui.chapterCard.classList.add('is-hidden'), 3400);
  announce(c.label + ': ' + c.title + '. ' + c.card);
}

function startStage(index) {
  game.stage = index;
  game.progress = 0;
  game.stageKills = 0;
  game.stageTime = 0;
  game.spawnTimer = index === 3 ? 99 : .7;
  game.startDelay = 2.4;
  game.stageEnding = false;
  game.bossPhaseAnnounced = false;
  game.bullets.length = 0;
  game.enemyBullets.length = 0;
  game.enemies.length = 0;
  game.pickups.length = 0;
  game.coffins.length = 0;
  game.hazards.length = 0;
  const p = game.player;
  p.x = W * .5;
  p.y = H * .62;
  if (index > 0) p.health = p.maxHealth;
  p.ammo = p.maxAmmo;
  p.reload = 0;
  p.invuln = 1.2;
  p.deadeyeActive = 0;

  if (index === 1) {
    const marginX = clamp(W * .18, 120, 240);
    game.coffins.push(
      makeCoffin(marginX, H * .31, -0.18),
      makeCoffin(W - marginX, H * .36, 0.2),
      makeCoffin(W * .5, H * .23, 0.05)
    );
  }
  if (index === 3) {
    const boss = makeEnemy('boss', W * .5, Math.max(150, H * .23));
    boss.awake = false;
    boss.telegraph = 0;
    game.enemies.push(boss);
    ui.bossHud.classList.remove('is-hidden');
    audio.sfx('boss');
  } else {
    ui.bossHud.classList.add('is-hidden');
  }
  showChapter(index);
  updateHud();
}

function makeCoffin(x, y, angle) {
  return { x, y, angle, r: 31, hp: 120, maxHp: 120, pulse: rand(0, TAU), dead: false };
}

function makeEnemy(type, x, y) {
  const s = enemyStats[type];
  return {
    type,
    x,
    y,
    px: x,
    py: y,
    r: s.r,
    hp: s.hp,
    maxHp: s.hp,
    speed: s.speed,
    value: s.value,
    damage: s.damage,
    angle: 0,
    phase: rand(0, TAU),
    attack: rand(.7, 1.5),
    touchCd: 0,
    flash: 0,
    death: 0,
    dead: false,
    telegraph: 0,
    dash: 0,
    dashAngle: 0,
    summon: 4.5,
    awake: true
  };
}

function spawnPoint() {
  const side = (Math.random() * 4) | 0;
  const pad = 55;
  if (side === 0) return { x: rand(pad, W - pad), y: 86 };
  if (side === 1) return { x: W - pad, y: rand(110, H - pad) };
  if (side === 2) return { x: rand(pad, W - pad), y: H - pad };
  return { x: pad, y: rand(110, H - pad) };
}

function spawnEnemy(type) {
  let pos = spawnPoint();
  for (let i = 0; i < 6 && dist2(pos, game.player) < 220 * 220; i++) pos = spawnPoint();
  game.enemies.push(makeEnemy(type, pos.x, pos.y));
  burst(pos.x, pos.y, '#79222c', 7, 38, 2.5);
}

function chooseEnemyType() {
  const s = game.stage;
  const t = game.stageTime;
  const roll = Math.random();
  if (s === 0) {
    if (t > 18 && roll < .2) return 'runner';
    if (t > 8 && roll < .32) return 'bat';
    return 'thrall';
  }
  if (s === 1) {
    if (t > 12 && roll < .2) return 'shooter';
    if (roll < .35) return 'runner';
    if (roll < .53) return 'bat';
    return 'thrall';
  }
  if (s === 2) {
    if (t > 15 && roll < .22) return 'gunslinger';
    if (roll < .43) return 'shooter';
    if (roll < .64) return 'runner';
    if (roll < .77) return 'bat';
    return 'thrall';
  }
  return 'thrall';
}

function availableUpgrades() {
  const valid = upgrades.filter((u) => (game.upgrades[u.id] || 0) < u.cap);
  const pool = [...valid];
  const picks = [];
  while (pool.length && picks.length < 3) {
    picks.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
  }
  while (picks.length < 3) picks.push(choose(upgrades));
  return picks;
}

function showUpgrades() {
  setMode('upgrade');
  ui.upgrade.classList.remove('is-hidden');
  ui.upgradeCards.innerHTML = '';
  for (const upgrade of availableUpgrades()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'upgrade-card';
    button.dataset.mark = upgrade.mark;
    button.innerHTML =
      '<span class="upgrade-icon">' + upgrade.icon + '</span>' +
      '<strong>' + upgrade.name + '</strong>' +
      '<p>' + upgrade.text + '</p>' +
      '<small>Choose upgrade</small>';
    button.addEventListener('click', () => selectUpgrade(upgrade));
    ui.upgradeCards.appendChild(button);
  }
  ui.upgradeCards.querySelector('button')?.focus();
}

function selectUpgrade(upgrade) {
  audio.sfx('pickup');
  game.upgrades[upgrade.id] = (game.upgrades[upgrade.id] || 0) + 1;
  const p = game.player;
  if (upgrade.id === 'heart') {
    p.maxHealth++;
    p.health = p.maxHealth;
  }
  ui.upgrade.classList.add('is-hidden');
  setMode('playing');
  startStage(game.stage + 1);
  canvas.focus({ preventScroll: true });
}

function finishStage() {
  if (game.stageEnding) return;
  game.stageEnding = true;
  const finishedRun = game.runId;
  const finishedStage = game.stage;
  game.score += 300 + game.stage * 150;
  burst(game.player.x, game.player.y, '#e4bd70', 30, 160, 3);
  showToast('CHAPTER CLEARED · ' + money(300 + game.stage * 150), 2);
  const openCampfire = () => {
    if (game.runId !== finishedRun || game.stage !== finishedStage || !game.stageEnding) return;
    if (state.mode === 'paused') {
      setTimeout(openCampfire, 200);
      return;
    }
    if (state.mode === 'playing') showUpgrades();
  };
  setTimeout(openCampfire, 1350);
}

function activateDeadeye() {
  const p = game.player;
  if (p.deadeye < 100 || p.deadeyeActive > 0 || state.mode !== 'playing') return;
  p.deadeye = 0;
  p.deadeyeActive = 4.3 * (1 + .35 * (game.upgrades.deadeye || 0));
  game.slowFlash = 1;
  audio.sfx('deadeye');
  showToast('DEADEYE', 1.1);
  announce('Deadeye activated. Time slows around Jane.');
}

function startReload() {
  const p = game.player;
  if (!p || p.reload > 0 || p.ammo >= p.maxAmmo || p.deadeyeActive > 0) return;
  p.reload = 1.03;
  audio.sfx('reload');
}

function tryDash() {
  const p = game.player;
  if (!p || p.dashCooldown > 0 || p.dash > 0) return;
  let mx = Number(input.keys.has('KeyD') || input.keys.has('ArrowRight')) - Number(input.keys.has('KeyA') || input.keys.has('ArrowLeft'));
  let my = Number(input.keys.has('KeyS') || input.keys.has('ArrowDown')) - Number(input.keys.has('KeyW') || input.keys.has('ArrowUp'));
  mx += input.touchMove.x;
  my += input.touchMove.y;
  if (Math.hypot(mx, my) < .2) {
    mx = Math.cos(p.angle);
    my = Math.sin(p.angle);
  }
  p.dashAngle = Math.atan2(my, mx);
  p.dash = .22;
  p.invuln = Math.max(p.invuln, .3);
  p.dashCooldown = 1.45 * Math.pow(.75, game.upgrades.boots || 0);
  audio.sfx('dash');
  burst(p.x, p.y, '#c49a62', 10, 80, 2);
}

function nearestTarget() {
  let best = null;
  let bestD = Infinity;
  if (game.stage === 1) {
    for (const c of game.coffins) {
      if (c.dead) continue;
      const d = dist2(c, game.player);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best) return best;
  }
  for (const e of game.enemies) {
    if (e.dead || !e.awake) continue;
    const d = dist2(e, game.player);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (!best) {
    for (const c of game.coffins) {
      if (c.dead) continue;
      const d = dist2(c, game.player);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
  }
  return best;
}

function fire(autoAim = false) {
  const p = game.player;
  if (!p || p.fireCooldown > 0 || p.reload > 0 || game.startDelay > 0 || game.stageEnding) return;
  if (p.ammo <= 0 && p.deadeyeActive <= 0) {
    audio.sfx('empty');
    p.fireCooldown = .18;
    startReload();
    return;
  }
  if (autoAim || !input.pointer.active) {
    const target = nearestTarget();
    if (target) p.angle = angleTo(p, target);
  }
  const level = game.upgrades.quickdraw || 0;
  p.fireCooldown = .34 * Math.pow(.82, level);
  const lastRound = p.ammo === 1 && p.deadeyeActive <= 0;
  if (p.deadeyeActive <= 0) p.ammo--;
  game.shots++;
  const spread = p.deadeyeActive > 0 ? 0 : rand(-.016, .016);
  const a = p.angle + spread;
  const sx = p.x + Math.cos(a) * 25;
  const sy = p.y + Math.sin(a) * 25;
  const damage = 28 * (1 + .25 * (game.upgrades.silver || 0)) * (lastRound ? 1.55 : 1);
  game.bullets.push({
    x: sx,
    y: sy,
    px: sx,
    py: sy,
    vx: Math.cos(a) * 1030,
    vy: Math.sin(a) * 1030,
    r: 3,
    life: .95,
    damage,
    pierce: game.upgrades.ricochet || 0,
    lastRound,
    hit: new Set()
  });
  for (let i = 0; i < 5; i++) {
    addParticle(sx, sy, '#f6cf77', rand(45, 170), a + rand(-.42, .42), rand(.09, .2), rand(1, 2.6));
  }
  addParticle(sx, sy, '#fff1c6', 20, a, .07, 7);
  game.shake = Math.max(game.shake, save.reducedMotion ? 0 : 2.2);
  audio.sfx('shoot');
  if (p.ammo <= 0 && p.deadeyeActive <= 0) setTimeout(() => state.mode === 'playing' && startReload(), 120);
}

function shootEnemyBullet(e, angle, speed = 290, size = 6, kind = 'orb') {
  game.enemyBullets.push({
    x: e.x + Math.cos(angle) * (e.r + 8),
    y: e.y + Math.sin(angle) * (e.r + 8),
    px: e.x,
    py: e.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: size,
    life: 4.5,
    kind,
    phase: rand(0, TAU)
  });
}

function damagePlayer(amount, sourceX, sourceY) {
  const p = game.player;
  if (!p || p.invuln > 0 || p.dash > 0 || state.mode !== 'playing') return;
  p.health = Math.max(0, p.health - amount);
  p.invuln = 1.3;
  p.hurtPulse = 1;
  game.combo = 0;
  game.comboTimer = 0;
  game.flash = 1;
  game.shake = save.reducedMotion ? 0 : 12;
  const a = Math.atan2(p.y - sourceY, p.x - sourceX);
  p.x += Math.cos(a) * 24;
  p.y += Math.sin(a) * 24;
  burst(p.x, p.y, '#d8434d', 18, 150, 3);
  audio.sfx('hurt');
  showFloater(p.x, p.y - 30, '−1 HEART', '#ef6b70');
  updateHud();
  if (p.health <= 0) endRun(false);
}

function damageEnemy(e, damage, bullet) {
  if (e.dead || !e.awake) return;
  e.hp -= damage;
  e.flash = .12;
  game.hits++;
  game.player.deadeye = clamp(game.player.deadeye + 5.5 * (1 + .25 * (game.upgrades.deadeye || 0)), 0, 100);
  burst(bullet.x, bullet.y, e.type === 'boss' ? '#ef454f' : '#b52a36', e.type === 'boss' ? 7 : 5, 85, 2.5);
  audio.sfx('hit');
  if (bullet.lastRound && game.upgrades.lastRound) {
    silverExplosion(e.x, e.y, 78, damage * .72, e);
  }
  if (e.hp <= 0) killEnemy(e);
}

function silverExplosion(x, y, radius, damage, skip) {
  burst(x, y, '#f2d28d', 24, 190, 3.8);
  game.shake = Math.max(game.shake, save.reducedMotion ? 0 : 7);
  for (const e of game.enemies) {
    if (e !== skip && !e.dead && Math.hypot(e.x - x, e.y - y) < radius + e.r) {
      e.hp -= damage;
      e.flash = .15;
      if (e.hp <= 0) killEnemy(e);
    }
  }
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  e.death = .4;
  game.kills++;
  game.stageKills++;
  game.combo++;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.comboTimer = 2.7;
  const comboBonus = Math.min(4, 1 + game.combo * .08);
  const earned = Math.round(e.value * comboBonus);
  game.score += earned;
  game.player.deadeye = clamp(game.player.deadeye + 7, 0, 100);
  showFloater(e.x, e.y - e.r, '+' + money(earned), '#efcc82');
  if (game.combo >= 3) showFloater(e.x, e.y + 8, '×' + game.combo + ' COMBO', '#e45b62');
  burst(e.x, e.y, e.type === 'boss' ? '#ef4b54' : '#85232d', e.type === 'boss' ? 55 : 15, e.type === 'boss' ? 250 : 145, e.type === 'boss' ? 5 : 3);
  audio.sfx(e.type === 'boss' ? 'boss' : 'kill');
  if (e.type === 'boss') {
    setTimeout(() => endRun(true), 900);
    return;
  }
  const heartChance = game.player.health <= 2 ? .34 : .12;
  if (Math.random() < heartChance && game.player.health < game.player.maxHealth) {
    game.pickups.push({ x: e.x, y: e.y, r: 12, type: 'heart', life: 12, phase: rand(0, TAU) });
  } else if (Math.random() < .22) {
    game.pickups.push({ x: e.x, y: e.y, r: 10, type: 'bounty', life: 10, phase: rand(0, TAU) });
  }
  const c = chapters[game.stage];
  if (c.type === 'kills') {
    game.progress = Math.min(c.target, game.stageKills);
    if (game.progress >= c.target) finishStage();
  }
}

function hitCoffin(c, bullet) {
  if (c.dead) return;
  c.hp -= bullet.damage;
  burst(bullet.x, bullet.y, '#c28b55', 7, 100, 2);
  if (c.hp <= 0) {
    c.dead = true;
    game.progress++;
    game.score += 250;
    burst(c.x, c.y, '#dfb46b', 30, 210, 4);
    silverExplosion(c.x, c.y, 120, 44, null);
    showFloater(c.x, c.y - 35, 'COFFIN BROKEN', '#f0cd83');
    audio.sfx('kill');
    if (game.progress >= chapters[game.stage].target) finishStage();
  }
}

function endRun(won) {
  if (state.mode === 'result') return;
  setMode('result');
  ui.hud.classList.add('is-hidden');
  ui.bossHud.classList.add('is-hidden');
  ui.result.classList.remove('is-hidden');
  ui.shell.classList.add('cinematic');
  const accuracy = game.shots ? Math.min(100, Math.round((game.hits / game.shots) * 100)) : 0;
  let rank = 'DRIFTER';
  if (won && game.score >= 5600) rank = 'LEGEND';
  else if (won || game.score >= 3500) rank = 'GUNSLINGER';
  else if (game.score >= 1700) rank = 'DEPUTY';
  if (won) {
    ui.resultKicker.textContent = 'DAWN BREAKS OVER PERDITION';
    ui.resultTitle.textContent = 'The night is over.';
    ui.resultBody.textContent = 'Silas Vale turns to ash on the morning wind. Jane holsters the last silver round—and Perdition breathes again.';
    save.completed = true;
    audio.sfx('win');
    announce('Victory. Silas Vale is defeated and dawn breaks over Perdition.');
  } else {
    ui.resultKicker.textContent = 'THE BLOOD MOON RISES';
    ui.resultTitle.textContent = 'The night claims Perdition.';
    ui.resultBody.textContent = 'Jane’s silver star hits the dust. But frontier legends have a habit of getting back up.';
    announce('Game over. The night claims Perdition.');
  }
  if (game.score > save.bestScore) {
    save.bestScore = game.score;
    save.bestRank = rank;
  }
  persist();
  updateSettingsUI();
  ui.rank.textContent = rank;
  ui.finalScore.textContent = money(game.score);
  ui.finalKills.textContent = String(game.kills);
  ui.finalAccuracy.textContent = accuracy + '%';
  ui.finalCombo.textContent = '×' + game.bestCombo;
  $('playAgainBtn').focus();
}

function pauseGame(auto = false) {
  if (state.mode !== 'playing') return;
  state.pausedFrom = 'playing';
  setMode('paused');
  ui.pause.classList.remove('is-hidden');
  ui.touch.classList.add('is-hidden');
  input.pointer.down = false;
  input.touchFire = false;
  announce(auto ? 'Game paused because the window lost focus.' : 'Game paused.');
  $('resumeBtn').focus();
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  ui.pause.classList.add('is-hidden');
  setMode('playing');
  input.keys.clear();
  lastTime = performance.now();
  accumulator = 0;
  announce('Game resumed.');
  canvas.focus({ preventScroll: true });
}

function returnToTitle() {
  setMode('title');
  ui.pause.classList.add('is-hidden');
  ui.result.classList.add('is-hidden');
  ui.story.classList.add('is-hidden');
  ui.upgrade.classList.add('is-hidden');
  ui.hud.classList.add('is-hidden');
  ui.bossHud.classList.add('is-hidden');
  ui.title.classList.remove('is-hidden');
  ui.live.textContent = '';
  ui.shell.classList.remove('cinematic');
  resetGameData();
  updateSettingsUI();
  $('startBtn').focus();
}

function addParticle(x, y, color, speed, angle, life, size, drag = .92) {
  game.particles.push({
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life,
    maxLife: life,
    size,
    color,
    drag,
    rot: rand(0, TAU),
    spin: rand(-6, 6)
  });
  if (game.particles.length > 320) game.particles.splice(0, game.particles.length - 320);
}

function burst(x, y, color, count, speed, size) {
  const limit = save.reducedMotion ? Math.ceil(count * .35) : count;
  for (let i = 0; i < limit; i++) {
    addParticle(x, y, color, rand(speed * .2, speed), rand(0, TAU), rand(.18, .65), rand(1, size));
  }
}

function showFloater(x, y, text, color) {
  game.floaters.push({ x, y, text, color, life: 1, maxLife: 1 });
  if (game.floaters.length > 25) game.floaters.shift();
}

function addHolyTrail(x, y) {
  game.hazards.push({ x, y, r: 24, life: 1.6, tick: 0, kind: 'holy' });
}

function updatePlayer(dt) {
  const p = game.player;
  if (!p) return;
  p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurtPulse = Math.max(0, p.hurtPulse - dt * 2.2);

  if (p.reload > 0) {
    p.reload -= dt;
    if (p.reload <= 0) {
      p.ammo = p.maxAmmo;
      showToast('CYLINDER LOADED', .8);
    }
  }

  if (p.deadeyeActive > 0) {
    p.deadeyeActive -= dt;
    if (p.deadeyeActive <= 0) showToast('DEADEYE ENDED', .7);
  }

  let mx = Number(input.keys.has('KeyD') || input.keys.has('ArrowRight')) - Number(input.keys.has('KeyA') || input.keys.has('ArrowLeft'));
  let my = Number(input.keys.has('KeyS') || input.keys.has('ArrowDown')) - Number(input.keys.has('KeyW') || input.keys.has('ArrowUp'));
  mx += input.touchMove.x;
  my += input.touchMove.y;
  const mag = Math.hypot(mx, my);
  if (mag > 1) {
    mx /= mag;
    my /= mag;
  }

  if (input.pointer.active && !coarsePointer.matches) {
    p.angle = Math.atan2(input.pointer.y - p.y, input.pointer.x - p.x);
  } else if ((input.touchFire || input.keys.has('KeyF')) && nearestTarget()) {
    p.angle = angleTo(p, nearestTarget());
  }

  if (p.dash > 0) {
    p.dash -= dt;
    const speed = 760;
    p.x += Math.cos(p.dashAngle) * speed * dt;
    p.y += Math.sin(p.dashAngle) * speed * dt;
    p.trailTick -= dt;
    if (p.trailTick <= 0) {
      p.trailTick = .05;
      addParticle(p.x, p.y, '#c7a270', 12, rand(0, TAU), .25, rand(4, 9), .85);
      if (game.upgrades.holyTrail) addHolyTrail(p.x, p.y);
    }
  } else {
    p.x += mx * p.speed * dt;
    p.y += my * p.speed * dt;
  }

  p.x = clamp(p.x, 38, W - 38);
  p.y = clamp(p.y, 94, H - 38);

  if ((input.pointer.down && !coarsePointer.matches) || input.touchFire || input.keys.has('KeyF')) {
    fire(input.touchFire || input.keys.has('KeyF'));
  }
}

function updateBoss(e, dt) {
  const p = game.player;
  const phaseTwo = e.hp < e.maxHp * .5;
  if (!e.awake) {
    if (game.startDelay <= 0) {
      e.awake = true;
      e.telegraph = 1.2;
      announce('Silas Vale enters the duel.');
    }
    return;
  }
  if (phaseTwo && !game.bossPhaseAnnounced) {
    game.bossPhaseAnnounced = true;
    showToast('SILAS REVEALS HIS TRUE FORM', 2.1);
    announce('Silas Vale transforms. His attacks become faster.');
    game.shake = save.reducedMotion ? 0 : 15;
    burst(e.x, e.y, '#df3945', 48, 240, 5);
    audio.sfx('boss');
  }
  if (e.telegraph > 0) {
    e.telegraph -= dt;
    return;
  }
  e.attack -= dt;
  e.summon -= dt;
  e.phase += dt * (phaseTwo ? 1.3 : .8);
  const tx = W * .5 + Math.cos(e.phase) * W * .22;
  const ty = H * .3 + Math.sin(e.phase * .73) * H * .12;
  const a = Math.atan2(ty - e.y, tx - e.x);
  e.x += Math.cos(a) * e.speed * (phaseTwo ? 1.45 : 1) * dt;
  e.y += Math.sin(a) * e.speed * dt;
  e.angle = angleTo(e, p);

  if (e.attack <= 0) {
    const base = angleTo(e, p);
    if (phaseTwo && Math.random() < .55) {
      e.telegraph = .48;
      for (let i = 0; i < 12; i++) shootEnemyBullet(e, (i / 12) * TAU + e.phase, 265, 7, 'blood');
      e.attack = 1.35;
    } else {
      e.telegraph = .32;
      const count = phaseTwo ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * .12;
        shootEnemyBullet(e, base + spread, phaseTwo ? 370 : 320, 6, 'silver');
      }
      e.attack = phaseTwo ? .86 : 1.25;
    }
  }
  if (e.summon <= 0 && game.enemies.filter((x) => !x.dead && x.type !== 'boss').length < 5) {
    spawnEnemy(phaseTwo ? choose(['runner', 'bat', 'shooter']) : choose(['thrall', 'bat']));
    spawnEnemy(phaseTwo ? choose(['runner', 'bat']) : 'thrall');
    e.summon = phaseTwo ? 4.2 : 5.8;
  }
}

function updateEnemies(dt) {
  const p = game.player;
  const slow = p.deadeyeActive > 0 ? .38 : 1;
  const edt = dt * slow;
  for (const e of game.enemies) {
    if (e.dead) {
      e.death -= dt;
      continue;
    }
    e.px = e.x;
    e.py = e.y;
    e.flash = Math.max(0, e.flash - dt);
    e.touchCd = Math.max(0, e.touchCd - dt);
    if (e.type === 'boss') {
      updateBoss(e, edt);
      continue;
    }
    e.attack -= edt;
    e.phase += edt * 3;
    const d = Math.hypot(p.x - e.x, p.y - e.y) || 1;
    let dx = (p.x - e.x) / d;
    let dy = (p.y - e.y) / d;
    let speed = e.speed;

    if (e.type === 'runner') {
      const wobble = Math.sin(e.phase * 2.4) * .65;
      const ox = dx;
      dx = dx - dy * wobble;
      dy = dy + ox * wobble;
    } else if (e.type === 'bat') {
      speed *= .86 + Math.sin(e.phase * 2.2) * .15;
    } else if (e.type === 'shooter' || e.type === 'gunslinger') {
      const desired = e.type === 'gunslinger' ? 350 : 300;
      if (d < desired - 45) {
        dx *= -1;
        dy *= -1;
      } else if (d < desired + 45) {
        const strafe = Math.sin(e.phase) > 0 ? 1 : -1;
        const ox = dx;
        dx = -dy * strafe;
        dy = ox * strafe;
      }
      if (e.attack <= .38 && e.attack > 0) {
        e.telegraph = e.attack;
        speed *= .25;
      } else {
        e.telegraph = 0;
      }
      if (e.attack <= 0) {
        const base = angleTo(e, p);
        if (e.type === 'gunslinger') {
          [-.09, 0, .09].forEach((s, i) => shootEnemyBullet(e, base + s, 345, 5, 'silver'));
          e.attack = rand(1.7, 2.2);
        } else {
          shootEnemyBullet(e, base, 280, 7, 'blood');
          e.attack = rand(2, 2.5);
        }
        e.telegraph = 0;
      }
    }

    e.angle = Math.atan2(dy, dx);
    e.x += dx * speed * edt;
    e.y += dy * speed * edt;
    e.x = clamp(e.x, 26, W - 26);
    e.y = clamp(e.y, 85, H - 26);

    if (circleHit(e, p) && e.touchCd <= 0) {
      damagePlayer(e.damage, e.x, e.y);
      e.touchCd = 1.1;
      e.x -= dx * 25;
      e.y -= dy * 25;
    }
  }
  game.enemies = game.enemies.filter((e) => !e.dead || e.death > 0);
}

function updateBullets(dt) {
  for (const b of game.bullets) {
    b.px = b.x;
    b.py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    for (const e of game.enemies) {
      if (e.dead || !e.awake || b.hit.has(e)) continue;
      if (segmentCircle(b.px, b.py, b.x, b.y, e.x, e.y, e.r + b.r)) {
        b.hit.add(e);
        damageEnemy(e, b.damage, b);
        if (b.pierce > 0) {
          b.pierce--;
          b.damage *= .82;
        } else {
          b.life = 0;
          break;
        }
      }
    }
    if (b.life <= 0) continue;
    for (const c of game.coffins) {
      if (c.dead || b.hit.has(c)) continue;
      if (segmentCircle(b.px, b.py, b.x, b.y, c.x, c.y, c.r + b.r)) {
        b.hit.add(c);
        hitCoffin(c, b);
        if (b.pierce > 0) b.pierce--;
        else b.life = 0;
        break;
      }
    }
  }
  game.bullets = game.bullets.filter((b) => b.life > 0 && b.x > -80 && b.x < W + 80 && b.y > 20 && b.y < H + 80);

  const slow = game.player.deadeyeActive > 0 ? .38 : 1;
  for (const b of game.enemyBullets) {
    b.px = b.x;
    b.py = b.y;
    b.x += b.vx * dt * slow;
    b.y += b.vy * dt * slow;
    b.life -= dt * slow;
    b.phase += dt * 4;
    const p = game.player;
    if (p.invuln <= 0 && p.dash <= 0 && segmentCircle(b.px, b.py, b.x, b.y, p.x, p.y, p.r + b.r)) {
      damagePlayer(1, b.x, b.y);
      b.life = 0;
    }
  }
  game.enemyBullets = game.enemyBullets.filter((b) => b.life > 0 && b.x > -100 && b.x < W + 100 && b.y > 0 && b.y < H + 100);
}

function updatePickups(dt) {
  const p = game.player;
  for (const item of game.pickups) {
    item.life -= dt;
    item.phase += dt * 3;
    if (circleHit(item, p)) {
      if (item.type === 'heart') {
        p.health = Math.min(p.maxHealth, p.health + 1);
        showFloater(item.x, item.y, '+1 HEART', '#f06b72');
      } else {
        game.score += 100;
        showFloater(item.x, item.y, '+$0100', '#f1ca77');
      }
      audio.sfx('pickup');
      item.life = 0;
      burst(item.x, item.y, item.type === 'heart' ? '#ee5862' : '#e2b75f', 12, 105, 3);
    }
  }
  game.pickups = game.pickups.filter((x) => x.life > 0);
}

function updateHazards(dt) {
  for (const h of game.hazards) {
    h.life -= dt;
    h.tick -= dt;
    if (h.tick <= 0) {
      h.tick = .18;
      for (const e of game.enemies) {
        if (!e.dead && Math.hypot(e.x - h.x, e.y - h.y) < h.r + e.r) {
          e.hp -= 6;
          e.flash = .08;
          if (e.hp <= 0) killEnemy(e);
        }
      }
    }
  }
  game.hazards = game.hazards.filter((h) => h.life > 0);
}

function updateEffects(dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(p.drag, dt * 60);
    p.vy *= Math.pow(p.drag, dt * 60);
    p.rot += p.spin * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const f of game.floaters) {
    f.life -= dt;
    f.y -= 28 * dt;
  }
  game.floaters = game.floaters.filter((f) => f.life > 0);
  game.flash = Math.max(0, game.flash - dt * 2.8);
  game.slowFlash = Math.max(0, game.slowFlash - dt * 1.7);
  game.shake = Math.max(0, game.shake - dt * 28);
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) ui.toast.classList.add('is-hidden');
  }
}

function update(dt) {
  if (state.mode !== 'playing') {
    updateEffects(dt);
    return;
  }
  game.worldTime += dt;
  game.stageTime += dt;
  if (game.startDelay > 0) {
    game.startDelay -= dt;
    updateEffects(dt);
    audio.update(dt);
    updateHud();
    return;
  }

  if (!game.stageEnding && game.stage < 3) {
    game.spawnTimer -= dt;
    const live = game.enemies.filter((e) => !e.dead).length;
    const cap = game.stage === 0 ? 8 : game.stage === 1 ? 9 : 10;
    if (game.spawnTimer <= 0 && live < cap) {
      spawnEnemy(chooseEnemyType());
      const base = game.stage === 0 ? 1.18 : game.stage === 1 ? 1.02 : .92;
      game.spawnTimer = clamp(base - game.stageTime * .006, .46, base) * rand(.78, 1.25);
    }
  }

  game.comboTimer -= dt;
  if (game.comboTimer <= 0) game.combo = 0;
  updatePlayer(dt);
  updateEnemies(dt);
  updateBullets(dt);
  updatePickups(dt);
  updateHazards(dt);
  updateEffects(dt);
  audio.update(dt);
  updateHud();
  input.pressed.clear();
}

function updateHud() {
  const p = game.player;
  if (!p) return;
  ui.hearts.innerHTML = '';
  for (let i = 0; i < p.maxHealth; i++) {
    const heart = document.createElement('i');
    heart.className = 'heart' + (i >= p.health ? ' empty' : '');
    ui.hearts.appendChild(heart);
  }
  ui.hearts.setAttribute('aria-label', p.health + ' of ' + p.maxHealth + ' hearts');
  ui.deadeyeFill.style.width = (p.deadeyeActive > 0 ? 100 : p.deadeye) + '%';
  const c = chapters[game.stage] || chapters[0];
  ui.chapterLabel.textContent = c.label;
  ui.objectiveText.textContent = c.objective;
  if (c.type === 'boss') {
    const boss = game.enemies.find((e) => e.type === 'boss');
    ui.objectiveProgress.textContent = boss ? Math.max(0, Math.ceil((boss.hp / boss.maxHp) * 100)) + '%' : '—';
  } else {
    ui.objectiveProgress.textContent = Math.min(game.progress, c.target) + ' / ' + c.target;
  }
  ui.score.textContent = money(game.score);
  ui.ammo.innerHTML = '';
  for (let i = 0; i < p.maxAmmo; i++) {
    const round = document.createElement('i');
    round.className = 'round' + (i >= p.ammo && p.deadeyeActive <= 0 ? ' empty' : '');
    ui.ammo.appendChild(round);
  }
  ui.ammo.setAttribute('aria-label', p.reload > 0 ? 'Reloading' : p.ammo + ' of ' + p.maxAmmo + ' rounds');
  const boss = game.enemies.find((e) => e.type === 'boss');
  if (boss && !boss.dead) ui.bossFill.style.width = clamp((boss.hp / boss.maxHp) * 100, 0, 100) + '%';
}

function drawMoon(x, y, r, alpha = 1) {
  const grad = ctx.createRadialGradient(x - r * .25, y - r * .25, r * .1, x, y, r);
  grad.addColorStop(0, 'rgba(246,181,139,' + alpha + ')');
  grad.addColorStop(.66, 'rgba(181,53,57,' + alpha + ')');
  grad.addColorStop(1, 'rgba(77,9,20,' + alpha + ')');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(46,4,11,.14)';
  ctx.beginPath();
  ctx.arc(x + r * .24, y + r * .1, r * .19, 0, TAU);
  ctx.arc(x - r * .2, y + r * .3, r * .12, 0, TAU);
  ctx.fill();
}

function drawBackground() {
  const stage = game.stage;
  const top = stage === 1 ? '#0d1118' : stage === 2 ? '#101018' : stage === 3 ? '#15080e' : '#17111a';
  const bottom = stage === 1 ? '#27221f' : stage === 2 ? '#282021' : stage === 3 ? '#321316' : '#35251f';
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  for (const s of stars) {
    ctx.globalAlpha = s.a * (.75 + Math.sin(game.worldTime * .7 + s.x * 20) * .25);
    ctx.fillStyle = '#f4e4c5';
    ctx.fillRect(s.x * W, 50 + s.y * H * .42, s.s, s.s);
  }
  ctx.globalAlpha = 1;
  drawMoon(W * .78, H * .19, clamp(Math.min(W, H) * (stage === 3 ? .13 : .09), 54, 126), stage === 3 ? 1 : .62);

  ctx.fillStyle = 'rgba(8,7,10,.72)';
  ctx.beginPath();
  ctx.moveTo(0, H * .32);
  ctx.lineTo(W * .13, H * .25);
  ctx.lineTo(W * .22, H * .31);
  ctx.lineTo(W * .34, H * .23);
  ctx.lineTo(W * .44, H * .32);
  ctx.lineTo(W * .57, H * .26);
  ctx.lineTo(W * .7, H * .33);
  ctx.lineTo(W * .88, H * .24);
  ctx.lineTo(W, H * .3);
  ctx.lineTo(W, H * .44);
  ctx.lineTo(0, H * .44);
  ctx.closePath();
  ctx.fill();

  const ground = ctx.createLinearGradient(0, H * .33, 0, H);
  ground.addColorStop(0, stage === 1 ? '#292722' : stage === 2 ? '#342a27' : '#3b2a23');
  ground.addColorStop(1, stage === 1 ? '#18191a' : stage === 3 ? '#211014' : '#211719');
  ctx.fillStyle = ground;
  ctx.fillRect(0, H * .34, W, H * .66);

  ctx.strokeStyle = 'rgba(221,174,105,.055)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 11; i++) {
    const y = H * .38 + i * (H * .62 / 10);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y + Math.sin(i * 1.7) * 5);
    ctx.stroke();
  }

  if (stage === 0) drawTown();
  else if (stage === 1) drawGraveyard();
  else if (stage === 2) drawTrain();
  else drawBossArena();

  const fog = ctx.createLinearGradient(0, H * .3, 0, H);
  fog.addColorStop(0, 'rgba(163,105,76,.03)');
  fog.addColorStop(1, 'rgba(11,8,12,.18)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, W, H);
}

function drawTown() {
  const bw = clamp(W * .12, 90, 165);
  ctx.fillStyle = '#151013';
  for (let x = 0; x < W; x += bw * 1.35) {
    const h = 55 + ((x / bw) % 3) * 14;
    ctx.fillRect(x, H * .35 - h, bw, h);
    ctx.fillRect(x + bw * .38, H * .35 - h - 18, bw * .24, 18);
    ctx.fillStyle = 'rgba(220,145,62,.22)';
    ctx.fillRect(x + bw * .18, H * .35 - h * .55, 10, 15);
    ctx.fillStyle = '#151013';
  }
  ctx.fillStyle = 'rgba(91,60,41,.3)';
  ctx.fillRect(0, H * .78, W, 3);
  ctx.strokeStyle = 'rgba(146,100,61,.22)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 18]);
  ctx.beginPath();
  ctx.moveTo(W * .5, H * .4);
  ctx.lineTo(W * .5, H);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawGraveyard() {
  ctx.fillStyle = 'rgba(12,12,15,.72)';
  ctx.fillRect(0, H * .33, W, 25);
  ctx.strokeStyle = 'rgba(124,116,102,.24)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const x = (i / 13) * W;
    ctx.beginPath();
    ctx.moveTo(x, H * .34);
    ctx.lineTo(x, H * .39);
    ctx.stroke();
  }
  for (let i = 0; i < 18; i++) {
    const x = ((i * 97) % Math.max(1, W - 80)) + 40;
    const y = H * .45 + ((i * 71) % Math.max(1, H * .4));
    ctx.fillStyle = 'rgba(24,24,27,.7)';
    ctx.fillRect(x - 7, y - 15, 14, 25);
    ctx.beginPath();
    ctx.arc(x, y - 14, 7, Math.PI, 0);
    ctx.fill();
  }
}

function drawTrain() {
  const scroll = (game.worldTime * 180) % 90;
  ctx.strokeStyle = 'rgba(215,172,108,.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, H * .43);
  ctx.lineTo(W, H * .43);
  ctx.moveTo(0, H * .9);
  ctx.lineTo(W, H * .9);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(215,172,108,.11)';
  ctx.lineWidth = 5;
  for (let x = -90 + scroll; x < W + 90; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, H * .39);
    ctx.lineTo(x + 16, H * .94);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(9,8,11,.5)';
  ctx.fillRect(0, H * .34, W, 28);
  ctx.fillRect(0, H * .92, W, 30);
  for (let i = 0; i < 12; i++) {
    const y = H * .46 + ((i * 59 + game.worldTime * 120) % Math.max(1, H * .42));
    ctx.fillStyle = 'rgba(218,168,99,.025)';
    ctx.fillRect(0, y, W, 2);
  }
}

function drawBossArena() {
  ctx.save();
  ctx.translate(W * .5, H * .46);
  ctx.strokeStyle = 'rgba(165,37,47,.18)';
  ctx.lineWidth = 2;
  for (let r = 85; r < Math.min(W, H) * .55; r += 75) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.lineTo(Math.min(W, H) * .45, 0);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(112,19,28,.1)';
  ctx.fillRect(W * .1, H * .34, W * .8, 2);
}

function drawCoffin(c) {
  if (c.dead) return;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  const pulse = .5 + Math.sin(game.worldTime * 3 + c.pulse) * .5;
  ctx.shadowColor = 'rgba(184,28,39,' + (.2 + pulse * .2) + ')';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#291a17';
  ctx.strokeStyle = '#8f613d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, -32);
  ctx.lineTo(20, -32);
  ctx.lineTo(29, -16);
  ctx.lineTo(24, 31);
  ctx.lineTo(-24, 31);
  ctx.lineTo(-29, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(212,175,107,.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(0, 20);
  ctx.moveTo(-10, -5);
  ctx.lineTo(10, -5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(168,35,43,.55)';
  ctx.fillRect(-18, 38, 36 * (c.hp / c.maxHp), 3);
  ctx.restore();
}

function drawPlayer(p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  if (p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0) ctx.globalAlpha = .45;
  if (p.deadeyeActive > 0) {
    ctx.strokeStyle = 'rgba(239,196,112,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 27 + Math.sin(game.worldTime * 7) * 2, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.ellipse(-2, 13, 22, 10, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#151116';
  ctx.beginPath();
  ctx.moveTo(-18, -3);
  ctx.lineTo(-22, 27);
  ctx.lineTo(-2, 17);
  ctx.lineTo(5, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a2429';
  ctx.beginPath();
  ctx.ellipse(0, 2, 15, 20, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#9e2731';
  ctx.fillRect(-7, -12, 15, 6);
  ctx.fillStyle = '#d1a551';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 ? 3.3 : 6;
    ctx.lineTo(Math.cos(a) * r - 3, Math.sin(a) * r - 1);
  }
  ctx.fill();
  ctx.fillStyle = '#c89571';
  ctx.beginPath();
  ctx.arc(1, -17, 9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#d8c6a7';
  ctx.beginPath();
  ctx.ellipse(1, -22, 22, 7, -.04, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a9967d';
  ctx.fillRect(-10, -32, 23, 11);
  ctx.fillStyle = '#8f202a';
  ctx.fillRect(-10, -24, 23, 3);
  ctx.strokeStyle = '#d7b46f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(8, -3);
  ctx.lineTo(27, -1);
  ctx.stroke();
  ctx.fillStyle = '#e8d7b6';
  ctx.fillRect(23, -4, 18, 5);
  ctx.fillStyle = '#8d6b40';
  ctx.fillRect(19, 0, 7, 5);
  if (p.reload > 0) {
    ctx.strokeStyle = '#e8c773';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.reload / 1.03));
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(e) {
  if (e.dead) {
    ctx.save();
    ctx.globalAlpha = clamp(e.death / .4, 0, 1);
    ctx.translate(e.x, e.y);
    ctx.fillStyle = '#54151e';
    ctx.beginPath();
    ctx.ellipse(0, 0, e.r * (1 + (.4 - e.death) * 2), e.r * .35, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle);
  if (!e.awake) ctx.globalAlpha = .55;
  if (e.telegraph > 0) {
    ctx.strokeStyle = 'rgba(243,70,80,' + (.45 + Math.sin(game.worldTime * 18) * .25) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 10, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.ellipse(0, e.r * .65, e.r * 1.05, e.r * .45, 0, 0, TAU);
  ctx.fill();
  const flashed = e.flash > 0;
  if (e.type === 'boss') {
    if (e.hp < e.maxHp * .5) {
      ctx.fillStyle = flashed ? '#f5dfd7' : '#291019';
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-64, -30);
      ctx.lineTo(-45, 18);
      ctx.lineTo(-72, 38);
      ctx.lineTo(-16, 28);
      ctx.closePath();
      ctx.fill();
      ctx.scale(1, -1);
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-64, -30);
      ctx.lineTo(-45, 18);
      ctx.lineTo(-72, 38);
      ctx.lineTo(-16, 28);
      ctx.closePath();
      ctx.fill();
      ctx.scale(1, -1);
    }
    ctx.fillStyle = flashed ? '#fff0df' : '#160e15';
    ctx.beginPath();
    ctx.ellipse(0, 4, 31, 45, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3b1119';
    ctx.beginPath();
    ctx.moveTo(-25, 0);
    ctx.lineTo(-42, 44);
    ctx.lineTo(-3, 31);
    ctx.lineTo(0, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d6c5ad';
    ctx.beginPath();
    ctx.arc(4, -27, 14, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#eb3d48';
    ctx.fillRect(7, -30, 4, 2);
    ctx.fillRect(15, -29, 4, 2);
    ctx.strokeStyle = '#c99c54';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(47, -2);
    ctx.stroke();
  } else if (e.type === 'bat') {
    ctx.fillStyle = flashed ? '#f6e1d6' : '#21131e';
    const flap = Math.sin(game.worldTime * 20 + e.phase) * 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-e.r * 1.8, -8 - flap);
    ctx.lineTo(-e.r, 9);
    ctx.lineTo(0, 4);
    ctx.lineTo(e.r, 9);
    ctx.lineTo(e.r * 1.8, -8 - flap);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef3c48';
    ctx.fillRect(4, -2, 3, 2);
  } else {
    ctx.fillStyle = flashed ? '#f7dfd3' : e.type === 'runner' ? '#30151c' : '#1b1419';
    ctx.beginPath();
    ctx.ellipse(0, 2, e.r * .72, e.r, 0, 0, TAU);
    ctx.fill();
    if (e.type === 'runner') {
      ctx.fillStyle = '#46151d';
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.lineTo(-21, 22);
      ctx.lineTo(2, 13);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#c8b39b';
    ctx.beginPath();
    ctx.arc(2, -e.r * .75, e.r * .46, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ed3542';
    ctx.fillRect(4, -e.r * .83, 3, 2);
    ctx.fillRect(10, -e.r * .81, 3, 2);
    if (e.type === 'shooter' || e.type === 'gunslinger') {
      ctx.fillStyle = '#171015';
      ctx.beginPath();
      ctx.ellipse(1, -e.r * 1.15, e.r * .72, 5, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#a47845';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, -2);
      ctx.lineTo(e.r + 16, -3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawProjectiles() {
  ctx.lineCap = 'round';
  for (const b of game.bullets) {
    ctx.strokeStyle = b.lastRound ? '#fff0ba' : '#e3ba68';
    ctx.lineWidth = b.lastRound ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * .025, b.y - b.vy * .025);
    ctx.stroke();
  }
  for (const b of game.enemyBullets) {
    const glow = b.kind === 'silver' ? '#d9b47a' : '#ee3c4b';
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r + Math.sin(b.phase) * 1.2, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawPickups() {
  for (const p of game.pickups) {
    const bob = Math.sin(p.phase) * 4;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.shadowBlur = 14;
    ctx.shadowColor = p.type === 'heart' ? '#ec4650' : '#e0ad52';
    ctx.fillStyle = p.type === 'heart' ? '#db3c47' : '#d2a14c';
    if (p.type === 'heart') {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.beginPath();
      ctx.arc(0, -7, 7, 0, TAU);
      ctx.arc(-7, 0, 7, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#4a361e';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 1);
    }
    ctx.restore();
  }
}

function drawHazards() {
  for (const h of game.hazards) {
    ctx.globalAlpha = clamp(h.life / 1.6, 0, .7);
    ctx.fillStyle = '#e4bc68';
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r * (1 - h.life / 2.5), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEffects() {
  for (const p of game.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * .7);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 12px DM Sans, sans-serif';
  for (const f of game.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = f.color;
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 5;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawCrosshair() {
  if (!input.pointer.active || coarsePointer.matches || state.mode !== 'playing') return;
  const x = input.pointer.x;
  const y = input.pointer.y;
  ctx.strokeStyle = 'rgba(241,210,150,.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, TAU);
  ctx.moveTo(x - 13, y);
  ctx.lineTo(x - 5, y);
  ctx.moveTo(x + 5, y);
  ctx.lineTo(x + 13, y);
  ctx.moveTo(x, y - 13);
  ctx.lineTo(x, y - 5);
  ctx.moveTo(x, y + 5);
  ctx.lineTo(x, y + 13);
  ctx.stroke();
}

function drawOverlay() {
  const vignette = ctx.createRadialGradient(W * .5, H * .5, Math.min(W, H) * .2, W * .5, H * .5, Math.max(W, H) * .7);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, game.player?.deadeyeActive > 0 ? 'rgba(44,16,10,.47)' : 'rgba(2,2,4,.58)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(157,17,30,' + game.flash * .25 + ')';
    ctx.fillRect(0, 0, W, H);
  }
  if (game.slowFlash > 0) {
    ctx.strokeStyle = 'rgba(240,198,117,' + game.slowFlash * .38 + ')';
    ctx.lineWidth = 10 * game.slowFlash;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  }
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  drawBackground();
  if (!game.player) {
    drawOverlay();
    return;
  }
  const shake = game.shake > 0 && !save.reducedMotion ? game.shake : 0;
  ctx.save();
  ctx.translate(rand(-shake, shake), rand(-shake, shake));
  drawHazards();
  for (const c of game.coffins) drawCoffin(c);
  drawPickups();
  const sorted = [...game.enemies, game.player].sort((a, b) => a.y - b.y);
  for (const entity of sorted) {
    if (entity === game.player) drawPlayer(entity);
    else drawEnemy(entity);
  }
  drawProjectiles();
  drawEffects();
  ctx.restore();
  drawCrosshair();
  drawOverlay();
}

function loop(now) {
  const frame = Math.min(.1, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accumulator += frame;
  let guard = 0;
  while (accumulator >= STEP && guard++ < 7) {
    update(STEP);
    accumulator -= STEP;
  }
  draw();
  raf = requestAnimationFrame(loop);
}

function toggleMute() {
  audio.unlock();
  audio.setMuted(!save.muted);
  updateSettingsUI();
}

function toggleMotion() {
  save.reducedMotion = !save.reducedMotion;
  persist();
  updateSettingsUI();
}

function openHelp() {
  helpPausedGame = state.mode === 'playing';
  if (helpPausedGame) pauseGame();
  ui.help.showModal();
}

function resetInputs() {
  input.keys.clear();
  input.pressed.clear();
  input.pointer.down = false;
  input.touchFire = false;
  input.touchMove.x = 0;
  input.touchMove.y = 0;
  ui.moveKnob.style.transform = 'translate(0px, 0px)';
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && state.mode === 'playing') e.preventDefault();
  if (!input.keys.has(e.code)) input.pressed.add(e.code);
  input.keys.add(e.code);
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (ui.help.open) return;
    if (state.mode === 'playing') pauseGame();
    else if (state.mode === 'paused') resumeGame();
  }
  if (state.mode !== 'playing') return;
  if (e.code === 'KeyF') fire(true);
  if (e.code === 'KeyR') startReload();
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') tryDash();
  if (e.code === 'KeyQ') activateDeadeye();
});

window.addEventListener('keyup', (e) => input.keys.delete(e.code));
window.addEventListener('blur', () => {
  resetInputs();
  if (state.mode === 'playing') pauseGame(true);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'playing') pauseGame(true);
});

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  input.pointer.x = (e.clientX - rect.left) * (W / rect.width);
  input.pointer.y = (e.clientY - rect.top) * (H / rect.height);
  input.pointer.active = e.pointerType !== 'touch';
});
canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'playing') return;
  audio.unlock();
  if (e.pointerType !== 'touch') {
    input.pointer.down = true;
    input.pointer.active = true;
    fire(false);
  }
});
window.addEventListener('pointerup', () => { input.pointer.down = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function updateMovePad(e) {
  const rect = ui.movePad.getBoundingClientRect();
  let x = e.clientX - (rect.left + rect.width / 2);
  let y = e.clientY - (rect.top + rect.height / 2);
  const max = rect.width * .34;
  const d = Math.hypot(x, y);
  if (d > max) {
    x = x / d * max;
    y = y / d * max;
  }
  input.touchMove.x = x / max;
  input.touchMove.y = y / max;
  ui.moveKnob.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
}

ui.movePad.addEventListener('pointerdown', (e) => {
  input.movePointer = e.pointerId;
  ui.movePad.setPointerCapture(e.pointerId);
  updateMovePad(e);
});
ui.movePad.addEventListener('pointermove', (e) => {
  if (input.movePointer === e.pointerId) updateMovePad(e);
});
const releasePad = (e) => {
  if (input.movePointer !== e.pointerId) return;
  input.movePointer = null;
  input.touchMove.x = 0;
  input.touchMove.y = 0;
  ui.moveKnob.style.transform = 'translate(0px, 0px)';
};
ui.movePad.addEventListener('pointerup', releasePad);
ui.movePad.addEventListener('pointercancel', releasePad);

$('touchFire').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  input.touchFire = true;
  audio.unlock();
  fire(true);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((name) =>
  $('touchFire').addEventListener(name, () => { input.touchFire = false; })
);
$('touchDodge').addEventListener('pointerdown', (e) => { e.preventDefault(); tryDash(); });
$('touchReload').addEventListener('pointerdown', (e) => { e.preventDefault(); startReload(); });
$('touchDeadeye').addEventListener('pointerdown', (e) => { e.preventDefault(); activateDeadeye(); });

$('startBtn').addEventListener('click', beginStory);
$('storyNextBtn').addEventListener('click', nextStory);
$('storySkipBtn').addEventListener('click', startRun);
$('howBtn').addEventListener('click', openHelp);
$('controlsBtn').addEventListener('click', openHelp);
$('pauseBtn').addEventListener('click', () => pauseGame());
$('resumeBtn').addEventListener('click', resumeGame);
$('restartBtn').addEventListener('click', startRun);
$('titleBtn').addEventListener('click', returnToTitle);
$('resultTitleBtn').addEventListener('click', returnToTitle);
$('playAgainBtn').addEventListener('click', startRun);
$('muteBtn').addEventListener('click', toggleMute);
$('pauseMuteBtn').addEventListener('click', toggleMute);
$('motionBtn').addEventListener('click', toggleMotion);
ui.help.addEventListener('close', () => {
  if (helpPausedGame && state.mode === 'paused') resumeGame();
  helpPausedGame = false;
});
window.addEventListener('resize', resize, { passive: true });
coarsePointer.addEventListener?.('change', () => {
  ui.touch.classList.toggle('is-hidden', state.mode !== 'playing' || !coarsePointer.matches);
});

resize();
updateSettingsUI();
resetGameData();
game.stage = 0;
ui.title.classList.remove('is-hidden');
ui.hud.classList.add('is-hidden');
raf = requestAnimationFrame(loop);
