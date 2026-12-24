import * as THREE from '../vendor/three.module.min.js';
import { createHolidayTextures } from './textures.js';
import { HolidayAudio } from './audio.js';
import { HolidayPostFX } from './postfx.js';
import { HearthStage } from './hearth.js';

const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth <= 520;
const MAX_DPR = IS_MOBILE ? 1.35 : 1.75;

const MODES = {
  cozy:    { duration: 40, coalChance: 0.17, finaleThreshold: 9,  label: 'COZY' },
  festive: { duration: 40, coalChance: 0.25, finaleThreshold: 10, label: 'FESTIVE' },
  frenzy:  { duration: 40, coalChance: 0.34, finaleThreshold: 11, label: 'FRENZY' },
};

const RIBBON_WRAPS = ['tartan', 'snowflake', 'candy'];

// DOM References
const stageEl = document.getElementById('portrait-stage');
const canvas = document.getElementById('game-canvas');
const fxCanvas = document.getElementById('fx-canvas');
const fxCtx = fxCanvas.getContext('2d');

const hudScore = document.getElementById('hud-score');
const hudGifts = document.getElementById('hud-gifts');
const hudStreak = document.getElementById('hud-streak');
const hudTimer = document.getElementById('hud-timer');
const timerVal = document.getElementById('timer-val');
const timerBar = document.getElementById('timer-bar');
const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

const cueBanner = document.getElementById('cue-banner');
const cueTitle = document.getElementById('cue-title');
const cueSub = document.getElementById('cue-sub');
const cueProgressWrap = document.getElementById('cue-progress-wrap');
const cueProgressBar = document.getElementById('cue-progress-bar');
const cuePips = document.getElementById('cue-pips');
const pipEls = Array.from(cuePips.querySelectorAll('.pip'));

const toastLayer = document.getElementById('toast-layer');
const readyPanel = document.getElementById('ready-panel');
const btnStart = document.getElementById('btn-start');
const modeBtns = Array.from(document.querySelectorAll('.mode-btn'));

const thumbBar = document.getElementById('thumb-bar');
const padSwipe = document.getElementById('pad-swipe');
const padTap = document.getElementById('pad-tap');
const padTapIcon = document.getElementById('pad-tap-icon');
const padTapLbl = document.getElementById('pad-tap-lbl');
const padHold = document.getElementById('pad-hold');

const revealPanel = document.getElementById('reveal-panel');
const revealKicker = document.getElementById('reveal-kicker');
const revealHeadline = document.getElementById('reveal-headline');
const revealRank = document.getElementById('reveal-rank');
const revealQuip = document.getElementById('reveal-quip');
const statScore = document.getElementById('stat-score');
const statToys = document.getElementById('stat-toys');
const statStreak = document.getElementById('stat-streak');
const statCoal = document.getElementById('stat-coal');
const btnReplay = document.getElementById('btn-replay');

// ---- THREE.JS RENDERER & SCENE SETUP ----
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !IS_MOBILE,
  powerPreference: 'high-performance',
  alpha: false,
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping; // Handled in HolidayPostFX ACES pass!

const scene = new THREE.Scene();
scene.background = new THREE.Color('#160d0b');
scene.fog = new THREE.FogExp2('#160d0b', 0.055);

const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.1, 40);
camera.position.set(0, 3.25, 5.55);
camera.lookAt(0, 0.72, -0.35);

const textures = createHolidayTextures(renderer);
scene.environment = textures.envMap;

const audio = new HolidayAudio();
const hearth = new HearthStage(scene, textures);

// IMPORTANT: Declare adaptiveReduced BEFORE handleResize()!
let adaptiveReduced = false;
let postFX = null;
let stageW = 390;
let stageH = 844;

function handleResize() {
  const rect = stageEl.getBoundingClientRect();
  stageW = Math.max(240, Math.round(rect.width));
  stageH = Math.max(320, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, adaptiveReduced ? 1.1 : MAX_DPR);

  renderer.setPixelRatio(dpr);
  renderer.setSize(stageW, stageH, false);

  fxCanvas.width = Math.round(stageW * dpr);
  fxCanvas.height = Math.round(stageH * dpr);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const aspect = stageW / stageH;
  camera.aspect = aspect;
  // Calibrate vertical FOV so narrow 9:19.5 phones and taller 9:16 frames both show every prop cleanly
  camera.fov = aspect < 0.50 ? 54 : (aspect < 0.58 ? 50 : 46);
  camera.updateProjectionMatrix();

  const rtW = Math.max(2, Math.floor(stageW * dpr));
  const rtH = Math.max(2, Math.floor(stageH * dpr));
  if (!postFX) {
    postFX = new HolidayPostFX(renderer, rtW, rtH);
  } else {
    postFX.resize(rtW, rtH);
  }
}

handleResize();
window.addEventListener('resize', handleResize);

// ---- GAME STATE ----
const state = {
  phase: 'ready', // 'ready' | 'playing' | 'reveal'
  modeKey: 'festive',
  score: 0,
  giftsOpened: 0,
  streak: 0,
  bestStreak: 0,
  coalTossed: 0,
  coalHit: 0,
  timeLeft: 40,
  totalTime: 40,
  spawnIndex: 0,
  finaleSpawned: false,
  finaleWonPending: false,
  finaleCompleted: false,
  nextSpawnTimer: 0,
  sootVignette: 0,
  fever: 0,
  camKick: 0,
  revealAngle: 0,
  coalEnding: false,
  holdingWind: false,
  holdSource: null, // 'canvas' | 'pad' | 'key'
};

// 2D Golden Ribbon-Sparkle Gesture Trail on fx-canvas
const swipeTrail = [];
function pushTrailPoint(x, y, color = '#ffe285') {
  swipeTrail.push({ x, y, life: 1, color });
  if (swipeTrail.length > 26) swipeTrail.shift();
}

function renderFxCanvas(dt) {
  fxCtx.clearRect(0, 0, stageW, stageH);
  if (swipeTrail.length < 2) return;

  for (let i = swipeTrail.length - 1; i >= 0; i--) {
    swipeTrail[i].life -= dt * 3.8;
    if (swipeTrail[i].life <= 0) swipeTrail.splice(i, 1);
  }
  if (swipeTrail.length < 2) return;

  fxCtx.lineCap = 'round';
  fxCtx.lineJoin = 'round';
  for (let i = 1; i < swipeTrail.length; i++) {
    const a = swipeTrail[i - 1];
    const b = swipeTrail[i];
    const alpha = Math.max(0, b.life);
    fxCtx.strokeStyle = b.color === 'coal'
      ? `rgba(255, 118, 108, ${alpha * 0.9})`
      : `rgba(255, 228, 134, ${alpha * 0.92})`;
    fxCtx.lineWidth = 2 + alpha * 7;
    fxCtx.beginPath();
    fxCtx.moveTo(a.x, a.y);
    fxCtx.lineTo(b.x, b.y);
    fxCtx.stroke();
  }
}

function showToast(text, kind = 'good') {
  const el = document.createElement('div');
  el.className = `pop-toast ${kind}`;
  el.textContent = text;
  toastLayer.appendChild(el);
  setTimeout(() => el.remove(), 920);
}

function updateHud() {
  hudScore.textContent = state.score.toLocaleString();
  hudGifts.textContent = `GIFTS ${state.giftsOpened}`;

  if (state.streak >= 2) {
    hudStreak.classList.remove('hidden');
    hudStreak.textContent = `x${state.streak}${state.streak >= 5 ? ' FEVER!' : ''}`;
  } else {
    hudStreak.classList.add('hidden');
  }

  const secs = Math.max(0, Math.ceil(state.timeLeft));
  timerVal.textContent = `${secs}s`;
  const pct = Math.max(0, Math.min(100, (state.timeLeft / state.totalTime) * 100));
  timerBar.style.width = `${pct}%`;
  hudTimer.classList.toggle('urgent', secs <= 8 && state.phase === 'playing');
}

function updateCueAndPads() {
  const g = hearth.activeGift;
  if (state.phase !== 'playing' || !g) {
    cueBanner.classList.add('hidden');
    [padSwipe, padTap, padHold].forEach((p) => p.classList.remove('is-target', 'is-coal-toss'));
    return;
  }

  cueBanner.classList.remove('hidden', 'cue-ribbon', 'cue-chest', 'cue-musicbox', 'cue-coal', 'cue-finale');
  cueProgressWrap.classList.add('hidden');
  cuePips.classList.add('hidden');
  [padSwipe, padTap, padHold].forEach((p) => p.classList.remove('is-target', 'is-coal-toss'));

  const isFinale = g.kind === 'finale';
  padTapIcon.textContent = '●';
  padTapLbl.textContent = 'CRACK SEAL';

  if (g.stage === 'ribbon') {
    cueBanner.classList.add(isFinale ? 'cue-finale' : 'cue-ribbon');
    cueTitle.textContent = isFinale ? '★ GRAND FINALE · LAYER 1/3' : '⇄ SWIPE TO PULL RIBBON';
    cueSub.textContent = isFinale ? 'Swipe across the giant golden satin bow!' : 'Swipe left or right (or tap Pull Ribbon)';
    padSwipe.classList.add('is-target');
  } else if (g.stage === 'chest') {
    cueBanner.classList.add(isFinale ? 'cue-finale' : 'cue-chest');
    cueTitle.textContent = isFinale ? '★ GRAND FINALE · LAYER 2/3' : '● TAP ×3 · CRACK WAX SEAL';
    cueSub.textContent = 'Tap rapidly to shatter the crimson wax seal!';
    cuePips.classList.remove('hidden');
    pipEls.forEach((p, idx) => p.classList.toggle('lit', idx < g.tapsDone));
    padTap.classList.add('is-target');
  } else if (g.stage === 'musicbox') {
    cueBanner.classList.add(isFinale ? 'cue-finale' : 'cue-musicbox');
    cueTitle.textContent = isFinale ? '★ GRAND FINALE · LAYER 3/3' : '◉ HOLD · WIND BRASS KEY';
    cueSub.textContent = isFinale ? 'Hold to unveil the Grand Crystal Snowglobe!' : 'Press & hold anywhere (or Hold · Wind)';
    cueProgressWrap.classList.remove('hidden');
    cueProgressBar.style.width = `${Math.round(g.windProgress * 100)}%`;
    padHold.classList.add('is-target');
  } else if (g.stage === 'coal') {
    cueBanner.classList.add('cue-coal');
    cueTitle.textContent = '▲ FLICK UP · NAUGHTY COAL!';
    cueSub.textContent = 'Don’t open it! Swipe UP or tap Toss Coal!';
    padTapIcon.textContent = '▲';
    padTapLbl.textContent = 'TOSS COAL!';
    padTap.classList.add('is-coal-toss');
  }
}

function pickNextGiftKind() {
  const mode = MODES[state.modeKey];

  // Trigger showstopper 3-Stage Giant Nested Royal Finale!
  if (!state.finaleSpawned && (state.giftsOpened >= mode.finaleThreshold || state.timeLeft <= 8.5)) {
    state.finaleSpawned = true;
    // Guarantee generous 9s grace window so the player gets to finish unwrapping the Snowglobe!
    state.timeLeft = Math.max(state.timeLeft, 9.0);
    return { kind: 'finale', wrap: 'royal' };
  }

  // First 4 gifts onboard every single mechanic effortlessly through play!
  const idx = state.spawnIndex++;
  if (idx === 0) return { kind: 'ribbon', wrap: 'tartan' };
  if (idx === 1) return { kind: 'chest', wrap: 'cedar' };
  if (idx === 2) return { kind: 'musicbox', wrap: 'royal' };
  if (idx === 3) return { kind: 'coal', wrap: 'coal' };

  // Dynamic festive mix with Krampus coal pranks sprinkled in!
  if (Math.random() < mode.coalChance) {
    return { kind: 'coal', wrap: 'coal' };
  }
  const r = Math.random();
  if (r < 0.44) {
    return { kind: 'ribbon', wrap: RIBBON_WRAPS[idx % RIBBON_WRAPS.length] };
  }
  if (r < 0.74) {
    return { kind: 'chest', wrap: 'cedar' };
  }
  return { kind: 'musicbox', wrap: 'royal' };
}

function spawnNextGift() {
  const next = pickNextGiftKind();
  hearth.spawnGift(next.kind, next.wrap);
  audio.resetWindStep();
  updateCueAndPads();
  if (next.kind === 'finale') {
    showToast('★ GRAND ROYAL PRESENT! ★', 'good');
  }
}

function awardUnwrap(toyType, bonus = 0) {
  state.giftsOpened++;
  state.streak++;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  const mult = 1 + Math.min(1.5, (state.streak - 1) * 0.15);
  const pts = Math.round((250 + bonus) * mult);
  state.score += pts;
  state.camKick = 0.16;
  state.fever = Math.min(1, state.streak / 6);
  updateHud();
  showToast(`+${pts} · ${hearth.getToyLabel(toyType)}!`, 'good');
  state.nextSpawnTimer = 0.34;
  updateCueAndPads();
}

// ---- UNIFIED GAMEPLAY ACTIONS ----

function performSwipe(dir = 1) {
  if (state.phase === 'ready') {
    startRun(true, dir);
    return;
  }
  if (state.phase !== 'playing' || !hearth.activeGift) return;
  const g = hearth.activeGift;

  if (g.stage === 'ribbon') {
    const res = hearth.triggerRibbonSwipe(dir);
    if (!res) return;
    audio.playRibbonPop(state.streak + 1);
    if (res.finaleAdvance) {
      state.score += 350;
      state.camKick = 0.22;
      showToast('LAYER 1 OPEN! NOW TAP ×3!', 'good');
      updateHud();
      updateCueAndPads();
    } else if (res.opened) {
      awardUnwrap(res.toyType);
    }
  } else if (g.stage === 'coal') {
    // Prank trap triggered!
    triggerCoalOops();
  } else if (g.stage === 'chest') {
    g.shakeAmt = 0.12;
    showToast('TAP ×3 TO CRACK WAX SEAL!', 'hint');
  } else if (g.stage === 'musicbox') {
    g.shakeAmt = 0.12;
    showToast('HOLD TO WIND BRASS KEY!', 'hint');
  }
}

function performTap() {
  if (state.phase === 'ready') {
    startRun(false);
    return;
  }
  if (state.phase !== 'playing' || !hearth.activeGift) return;
  const g = hearth.activeGift;

  if (g.stage === 'chest') {
    const res = hearth.triggerChestTap();
    if (!res) return;
    audio.playChestCrack(g.tapsDone - 1, res.opened || res.finaleAdvance);
    state.camKick = 0.10;
    if (res.finaleAdvance) {
      state.score += 450;
      state.camKick = 0.24;
      showToast('LAYER 2 CRACKED! HOLD TO WIND!', 'good');
      updateHud();
      updateCueAndPads();
    } else if (res.opened) {
      awardUnwrap(res.toyType, 60);
    } else {
      updateCueAndPads();
    }
  } else if (g.stage === 'coal') {
    triggerCoalOops();
  } else if (g.stage === 'ribbon') {
    g.wobble = 0.55;
    showToast('SWIPE LEFT OR RIGHT!', 'hint');
  } else if (g.stage === 'musicbox') {
    g.wobble = 0.45;
    showToast('HOLD DOWN TO WIND KEY!', 'hint');
  }
}

function performCoalToss() {
  if (state.phase !== 'playing' || !hearth.activeGift) return;
  const g = hearth.activeGift;
  if (g.stage !== 'coal') return;

  if (hearth.triggerCoalToss()) {
    audio.playCoalToss();
    state.coalTossed++;
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const pts = 300;
    state.score += pts;
    state.camKick = 0.14;
    state.fever = Math.min(1, state.streak / 6);
    showToast('+300 NICE TRY, KRAMPUS!', 'good');
    updateHud();
    state.nextSpawnTimer = 0.28;
    updateCueAndPads();
  }
}

function triggerCoalOops() {
  if (!hearth.triggerCoalTrap()) return;
  audio.playCoalSoot();
  state.coalHit++;
  state.streak = 0;
  state.fever = 0;
  state.sootVignette = 1.0;
  state.camKick = 0.32;
  showToast('COAL PRANK! FLICK UP TO TOSS!', 'bad');
  updateHud();
  state.nextSpawnTimer = 0.48;
  updateCueAndPads();
}

function finishRun(completedSnowglobe = false) {
  if (state.phase === 'reveal') return;
  state.phase = 'reveal';
  state.holdingWind = false;
  state.holdSource = null;
  state.finaleCompleted = completedSnowglobe;
  audio.stopMusic();

  document.body.classList.remove('state-ready', 'state-playing');
  document.body.classList.add('state-reveal');
  cueBanner.classList.add('hidden');
  thumbBar.classList.add('hidden');
  revealPanel.classList.remove('hidden');

  // Decide Victory Snowglobe vs Hilarious Coal Collector Ending!
  const isCoalEnding = !completedSnowglobe && (state.coalHit >= 3 && state.giftsOpened < 4 || (state.giftsOpened === 0 && state.coalHit >= 1));
  state.coalEnding = isCoalEnding;

  if (isCoalEnding) {
    hearth.showCoalEnding();
    audio.playFinaleFanfare(true);
    revealKicker.textContent = 'KRAMPUS STRIKES AGAIN';
    revealHeadline.textContent = 'NAUGHTY LIST COLLECTOR!';
    revealRank.textContent = 'COAL';
    revealRank.classList.add('coal-rank');
    revealQuip.textContent = 'Flick Krampus coal parcels UP off the table next time!';
  } else {
    if (!hearth.grandSnowglobe) {
      hearth.clearActiveGift();
      hearth.spawnGrandSnowglobe();
    }
    audio.playFinaleFanfare(false);
    let rank = 'B';
    let quip = 'Cozy Christmas morning haul glowing by the fire!';
    if (completedSnowglobe && state.score >= 4200) {
      rank = 'S';
      quip = 'Master Unwrapper! Your hearthside table is a festive wonderland!';
    } else if (completedSnowglobe || state.score >= 2400) {
      rank = 'A';
      quip = 'Brilliant festive haul — the crystal snowglobe steals the show!';
    }
    revealKicker.textContent = completedSnowglobe ? 'GRAND SNOWGLOBE UNVEILED' : 'CHRISTMAS MORNING HAUL';
    revealHeadline.textContent = completedSnowglobe ? 'MERRY MASTERPIECE!' : 'FESTIVE MORNING HAUL!';
    revealRank.textContent = rank;
    revealRank.classList.remove('coal-rank');
    revealQuip.textContent = quip;
  }

  statScore.textContent = state.score.toLocaleString();
  statToys.textContent = `${state.giftsOpened}`;
  statStreak.textContent = `x${state.bestStreak}`;
  statCoal.textContent = `${state.coalTossed}`;
  state.revealAngle = 0;
}

function startRun(instantSwipe = false, swipeDir = 1) {
  audio.ensureContext();
  audio.startMusic();

  const mode = MODES[state.modeKey];
  state.phase = 'playing';
  state.score = 0;
  state.giftsOpened = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.coalTossed = 0;
  state.coalHit = 0;
  state.timeLeft = mode.duration;
  state.totalTime = mode.duration;
  state.spawnIndex = 1; // First gift is already on the table!
  state.finaleSpawned = false;
  state.finaleWonPending = false;
  state.finaleCompleted = false;
  state.nextSpawnTimer = 0;
  state.sootVignette = 0;
  state.fever = 0;
  state.coalEnding = false;
  state.holdingWind = false;
  state.holdSource = null;

  document.body.classList.remove('state-ready', 'state-reveal');
  document.body.classList.add('state-playing');
  readyPanel.classList.add('hidden');
  revealPanel.classList.add('hidden');
  thumbBar.classList.remove('hidden');

  if (!hearth.activeGift || hearth.activeGift.stage !== 'ribbon') {
    hearth.resetForNewRun();
    hearth.spawnGift('ribbon', 'tartan');
    hearth.activeGift.enterT = 1;
    hearth.activeGift.root.position.x = 0;
  }

  updateHud();
  updateCueAndPads();

  if (instantSwipe) {
    performSwipe(swipeDir);
  }
}

function resetToReady() {
  hearth.resetForNewRun();
  hearth.spawnGift('ribbon', 'tartan');
  hearth.activeGift.enterT = 1;
  hearth.activeGift.root.position.x = 0;
  state.phase = 'ready';
  document.body.classList.remove('state-playing', 'state-reveal');
  document.body.classList.add('state-ready');
  readyPanel.classList.remove('hidden');
  revealPanel.classList.add('hidden');
  thumbBar.classList.add('hidden');
  cueBanner.classList.add('hidden');
}

// ---- POINTER / TOUCH / GESTURE CONTROLS DIRECTLY ON 3D CANVAS ----
const gesture = {
  active: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  startTime: 0,
  consumed: false,
};

function getStageCoords(e) {
  const rect = stageEl.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

canvas.addEventListener('pointerdown', (e) => {
  if (state.phase === 'reveal') return;
  audio.ensureContext();
  const pt = getStageCoords(e);
  gesture.active = true;
  gesture.pointerId = e.pointerId;
  gesture.startX = gesture.lastX = pt.x;
  gesture.startY = gesture.lastY = pt.y;
  gesture.startTime = performance.now();
  gesture.consumed = false;
  canvas.setPointerCapture(e.pointerId);

  // Immediately begin winding if the active gift is a Music Box!
  if (state.phase === 'playing' && hearth.activeGift && hearth.activeGift.stage === 'musicbox') {
    state.holdingWind = true;
    state.holdSource = 'canvas';
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!gesture.active || e.pointerId !== gesture.pointerId) return;
  const pt = getStageCoords(e);
  const dx = pt.x - gesture.startX;
  const dy = pt.y - gesture.startY;
  const dist = Math.hypot(dx, dy);

  const isCoal = hearth.activeGift && hearth.activeGift.stage === 'coal';
  if (dist > 8) {
    pushTrailPoint(pt.x, pt.y, isCoal ? 'coal' : 'gold');
  }

  if (gesture.consumed) return;

  // Flick UP -> Toss Krampus Coal!
  if (dy < -42 && Math.abs(dy) > Math.abs(dx) * 1.15) {
    if (state.phase === 'playing' && isCoal) {
      gesture.consumed = true;
      performCoalToss();
      return;
    }
  }

  // Horizontal Swipe -> Pull Satin Ribbon!
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.05) {
    gesture.consumed = true;
    state.holdingWind = false;
    performSwipe(dx >= 0 ? 1 : -1);
  }
});

function endCanvasGesture(e) {
  if (!gesture.active || (e && e.pointerId !== gesture.pointerId)) return;
  const elapsed = performance.now() - gesture.startTime;
  const wasHold = state.holdSource === 'canvas' && state.holdingWind;
  if (state.holdSource === 'canvas') {
    state.holdingWind = false;
    state.holdSource = null;
  }

  if (!gesture.consumed && !wasHold && elapsed < 360) {
    performTap();
  }
  gesture.active = false;
  gesture.pointerId = null;
}

canvas.addEventListener('pointerup', endCanvasGesture);
canvas.addEventListener('pointercancel', endCanvasGesture);

// ---- BOTTOM THUMB PAD HANDLERS ----
padSwipe.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.ensureContext();
  padSwipe.classList.add('pressed');
  // Draw celebratory golden flash swipe line across gift
  for (let i = 0; i < 8; i++) {
    pushTrailPoint(stageW * (0.24 + i * 0.075), stageH * 0.54 + Math.sin(i) * 8, 'gold');
  }
  performSwipe(Math.random() > 0.5 ? 1 : -1);
});
padSwipe.addEventListener('pointerup', () => padSwipe.classList.remove('pressed'));
padSwipe.addEventListener('pointerleave', () => padSwipe.classList.remove('pressed'));

padTap.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.ensureContext();
  padTap.classList.add('pressed');
  if (hearth.activeGift && hearth.activeGift.stage === 'coal') {
    for (let i = 0; i < 8; i++) {
      pushTrailPoint(stageW * 0.5, stageH * (0.62 - i * 0.055), 'coal');
    }
    performCoalToss();
  } else {
    performTap();
  }
});
padTap.addEventListener('pointerup', () => padTap.classList.remove('pressed'));
padTap.addEventListener('pointerleave', () => padTap.classList.remove('pressed'));

padHold.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.ensureContext();
  padHold.classList.add('pressed');
  if (state.phase === 'playing' && hearth.activeGift) {
    if (hearth.activeGift.stage === 'musicbox') {
      state.holdingWind = true;
      state.holdSource = 'pad';
    } else if (hearth.activeGift.stage === 'coal') {
      triggerCoalOops();
    } else {
      showToast(hearth.activeGift.stage === 'ribbon' ? 'SWIPE TO PULL RIBBON!' : 'TAP ×3 TO CRACK SEAL!', 'hint');
    }
  }
});
function releasePadHold() {
  padHold.classList.remove('pressed');
  if (state.holdSource === 'pad') {
    state.holdingWind = false;
    state.holdSource = null;
  }
}
padHold.addEventListener('pointerup', releasePadHold);
padHold.addEventListener('pointercancel', releasePadHold);
padHold.addEventListener('pointerleave', releasePadHold);

// ---- UI BUTTONS & KEYBOARD SUPPORT ----
btnStart.addEventListener('click', () => startRun(false));
btnReplay.addEventListener('click', () => {
  hearth.resetForNewRun();
  startRun(false);
});

modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    modeBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.modeKey = btn.dataset.mode;
  });
});

btnSound.addEventListener('click', () => {
  audio.ensureContext();
  const muted = audio.toggleMute();
  iconSoundOn.classList.toggle('hidden', muted);
  iconSoundOff.classList.toggle('hidden', !muted);
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') performSwipe(-1);
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') performSwipe(1);
  else if (e.code === 'ArrowUp' || e.code === 'KeyW') performCoalToss();
  else if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (state.phase === 'reveal') {
      hearth.resetForNewRun();
      startRun(false);
    } else {
      performTap();
    }
  } else if (e.code === 'ShiftLeft' || e.code === 'KeyF' || e.code === 'ArrowDown') {
    if (state.phase === 'playing' && hearth.activeGift && hearth.activeGift.stage === 'musicbox') {
      state.holdingWind = true;
      state.holdSource = 'key';
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ShiftLeft' || e.code === 'KeyF' || e.code === 'ArrowDown') {
    if (state.holdSource === 'key') {
      state.holdingWind = false;
      state.holdSource = null;
    }
  }
});

// ---- INITIALIZE READY DIORAMA ----
resetToReady();

// ---- MAIN ANIMATION LOOP ----
let lastTs = performance.now();
let frameCount = 0;
let slowFrames = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  frameCount++;

  // Adaptive mobile GPU protection
  if (dt > 0.036) {
    slowFrames++;
    if (slowFrames > 45 && !adaptiveReduced) {
      adaptiveReduced = true;
      handleResize();
    }
  } else {
    slowFrames = Math.max(0, slowFrames - 1);
  }

  // Music & Gameplay Update
  if (state.phase === 'playing') {
    audio.update(state.fever);

    if (!state.finaleWonPending) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        updateHud();
        finishRun(false);
      } else {
        updateHud();
      }
    }

    if (state.nextSpawnTimer > 0) {
      state.nextSpawnTimer -= dt;
      if (state.nextSpawnTimer <= 0 && !hearth.activeGift) {
        spawnNextGift();
      }
    }

    // Wind-up Music Box continuous hold check
    if (hearth.activeGift && hearth.activeGift.stage === 'musicbox') {
      const res = hearth.updateMusicBoxWind(dt, state.holdingWind);
      if (res) {
        if (state.holdingWind && !res.opened && Number.isFinite(res.progress)) {
          audio.playWindProgress(res.progress);
        }
        cueProgressBar.style.width = `${Math.round((res.progress || 0) * 100)}%`;
        if (res.opened) {
          state.holdingWind = false;
          state.holdSource = null;
          audio.playMusicBoxPop();
          if (res.finaleComplete) {
            state.finaleWonPending = true;
            state.score += 1200;
            state.giftsOpened++;
            updateHud();
            showToast('★ GRAND CRYSTAL SNOWGLOBE! ★', 'good');
            setTimeout(() => finishRun(true), 1250);
          } else {
            awardUnwrap(res.toyType, 100);
          }
        }
      }
    }
  }

  // Decay visual juice
  state.sootVignette = Math.max(0, state.sootVignette - dt * 0.72);
  state.camKick = Math.max(0, state.camKick - dt * 1.4);

  // Camera choreography
  if (state.phase === 'reveal') {
    state.revealAngle += dt * 0.28;
    const orbitX = Math.sin(state.revealAngle) * 0.68;
    const orbitZ = 5.15 + Math.cos(state.revealAngle) * 0.35;
    camera.position.lerp(new THREE.Vector3(orbitX, 2.86, orbitZ), Math.min(1, dt * 3.0));
    camera.lookAt(0, 0.62, -0.22);
  } else {
    const swayX = Math.sin(now * 0.00055) * 0.10;
    const kickZ = -state.camKick * 0.42;
    const kickY = state.camKick * 0.16;
    const targetZ = state.phase === 'ready' ? 5.55 : 5.52;
    const targetY = state.phase === 'ready' ? 3.02 : 3.22;
    camera.position.lerp(new THREE.Vector3(swayX, targetY + kickY, targetZ + kickZ), Math.min(1, dt * 6));
    camera.lookAt(0, state.phase === 'ready' ? 0.56 : 0.72, -0.32);
  }

  hearth.update(dt, state.fever);
  renderFxCanvas(dt);

  // Update shadow map every 2nd frame for smooth mobile FPS
  if (frameCount % 2 === 0) {
    renderer.shadowMap.needsUpdate = true;
  }

  postFX.render(scene, camera, state.sootVignette, state.fever, adaptiveReduced);
}

requestAnimationFrame(animate);
