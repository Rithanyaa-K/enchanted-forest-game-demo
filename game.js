const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const W = 1000;
const H = 600;

// DOM
const levelBadgeEl = document.getElementById("levelBadge");
const phaseTitleEl = document.getElementById("phaseTitle");
const objectiveEl = document.getElementById("objectiveText");
const healthEl = document.getElementById("healthCount");
const scoreEl = document.getElementById("scoreCount");
const timerEl = document.getElementById("timerCount");
const progressEl = document.getElementById("progressCount");

const startOverlay = document.getElementById("startOverlay");
const completeOverlay = document.getElementById("completeOverlay");
const loseOverlay = document.getElementById("loseOverlay");
const mapOverlay = document.getElementById("mapOverlay");

const btnMute = document.getElementById("btnMute");
const btnPause = document.getElementById("btnPause");
const btnNextPhase = document.getElementById("btnNextPhase");

// Web Audio API Sound Effects
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
function playTone(freq, dur = 0.12, type = "sine", vol = 0.08) {
  if (saveData.muted) return;
  try {
    if (!audioCtx) audioCtx = new AudioCtx();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch (_) {}
}

// Save System
const SAVE_KEY = "enchanted_forest_3levels_v1";
let saveData = {
  highestUnlockedPhase: 1,
  completedPhases: [],
  bestScores: {},
  muted: false,
};

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === "object") {
        saveData.highestUnlockedPhase = Math.max(1, Math.min(20, Number(p.highestUnlockedPhase) || 1));
        saveData.completedPhases = Array.isArray(p.completedPhases) ? p.completedPhases : [];
        saveData.bestScores = p.bestScores && typeof p.bestScores === "object" ? p.bestScores : {};
        saveData.muted = Boolean(p.muted);
      }
    }
  } catch (_) {}
  btnMute.textContent = `Sound: ${saveData.muted ? "Off" : "On"}`;
}

function writeSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
  } catch (_) {}
}

// Input
const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

// 20 Phases across 3 Major Levels
const PHASES = [
  // LEVEL 1: FOREST AWAKENING (1-6)
  {
    id: 1, level: 1, levelName: "Level 1: Forest Awakening",
    title: "Phase 1 – First Light",
    objective: "Follow 3 glowing magical lights to the checkpoint.",
    itemType: "light",
    items: [{ x: 260, y: 300 }, { x: 500, y: 220 }, { x: 740, y: 320 }],
    exit: { x: 900, y: 300 },
  },
  {
    id: 2, level: 1, levelName: "Level 1: Forest Awakening",
    title: "Phase 2 – Magical Trail",
    objective: "Collect 5 magical lights along the winding trail. Avoid trees & rocks.",
    itemType: "light",
    items: [{ x: 220, y: 150 }, { x: 420, y: 440 }, { x: 580, y: 180 }, { x: 740, y: 430 }, { x: 850, y: 200 }],
    obstacles: [
      { x: 320, y: 260, r: 34, kind: "tree" }, { x: 480, y: 300, r: 28, kind: "rock" },
      { x: 650, y: 310, r: 36, kind: "tree" }, { x: 790, y: 310, r: 26, kind: "rock" },
    ],
    exit: { x: 920, y: 300 },
  },
  {
    id: 3, level: 1, levelName: "Level 1: Forest Awakening",
    title: "Phase 3 – Hidden Path",
    objective: "Approach tree canopies with your lantern to reveal 5 hidden lights.",
    itemType: "light", lanternReveal: true,
    items: [
      { x: 250, y: 140, hidden: true }, { x: 420, y: 470, hidden: true },
      { x: 560, y: 250, hidden: true }, { x: 720, y: 140, hidden: true }, { x: 820, y: 440, hidden: true },
    ],
    obstacles: [
      { x: 250, y: 140, r: 44, kind: "canopy" }, { x: 420, y: 470, r: 44, kind: "canopy" },
      { x: 560, y: 250, r: 44, kind: "canopy" }, { x: 720, y: 140, r: 44, kind: "canopy" },
      { x: 820, y: 440, r: 44, kind: "canopy" },
    ],
    exit: { x: 920, y: 300 },
  },
  {
    id: 4, level: 1, levelName: "Level 1: Forest Awakening",
    title: "Phase 4 – Moving Shadows",
    objective: "Collect 5 magical lights while avoiding patrolling shadow wisps.",
    itemType: "light",
    items: [{ x: 240, y: 160 }, { x: 420, y: 450 }, { x: 560, y: 170 }, { x: 720, y: 440 }, { x: 840, y: 200 }],
    enemies: [
      { x: 340, y: 160, vx: 0, vy: 2.3, minY: 100, maxY: 500, r: 16 },
      { x: 640, y: 460, vx: 0, vy: -2.6, minY: 100, maxY: 500, r: 16 },
    ],
    exit: { x: 920, y: 300 },
  },
  {
    id: 5, level: 1, levelName: "Level 1: Forest Awakening",
    title: "Phase 5 – Crystal Collection",
    objective: "Collect all 6 glowing cyan crystals to unlock the exit gate.",
    itemType: "crystal",
    items: [
      { x: 210, y: 140 }, { x: 230, y: 470 }, { x: 480, y: 130 },
      { x: 500, y: 480 }, { x: 750, y: 160 }, { x: 770, y: 440 },
    ],
    obstacles: [{ x: 360, y: 300, r: 34, kind: "tree" }, { x: 630, y: 300, r: 34, kind: "rock" }],
    exit: { x: 920, y: 300 },
  },
  {
    id: 6, level: 1, levelName: "Level 1: Forest Awakening",
    title: "Phase 6 – Crystal Maze",
    objective: "Follow the 5 true cyan crystals and avoid decoy lights in the maze.",
    itemType: "crystal",
    items: [{ x: 240, y: 130 }, { x: 440, y: 130 }, { x: 440, y: 450 }, { x: 700, y: 450 }, { x: 820, y: 200 }],
    decoys: [{ x: 240, y: 450 }, { x: 680, y: 140 }],
    obstacles: [
      { x: 340, y: 260, r: 42, kind: "rock" }, { x: 340, y: 350, r: 42, kind: "tree" },
      { x: 570, y: 210, r: 42, kind: "tree" }, { x: 570, y: 310, r: 42, kind: "rock" },
    ],
    exit: { x: 920, y: 300 },
  },

  // LEVEL 2: MYSTIC VALLEY & RIVER (7-13)
  {
    id: 7, level: 2, levelName: "Level 2: Mystic Valley & River",
    title: "Phase 7 – Firefly Chase",
    objective: "Follow the moving guide fireflies and collect 5 magical lights.",
    itemType: "light", guideFireflies: true,
    items: [{ x: 260, y: 180 }, { x: 450, y: 360 }, { x: 620, y: 160 }, { x: 780, y: 410 }, { x: 860, y: 240 }],
    exit: { x: 930, y: 300 },
  },
  {
    id: 8, level: 2, levelName: "Level 2: Mystic Valley & River",
    title: "Phase 8 – Light Timing",
    objective: "Collect 5 blinking lights while they are visible.",
    itemType: "light", blinking: true,
    items: [
      { x: 250, y: 180, phase: 0 }, { x: 430, y: 420, phase: 1.5 },
      { x: 580, y: 200, phase: 3 }, { x: 730, y: 420, phase: 0.8 }, { x: 840, y: 240, phase: 2.2 },
    ],
    exit: { x: 930, y: 300 },
  },
  {
    id: 9, level: 2, levelName: "Level 2: Mystic Valley & River",
    title: "Phase 9 – Ancient Runes",
    objective: "Activate the 5 ancient rune stones in order (1 → 5).",
    itemType: "rune", ordered: true,
    items: [
      { x: 220, y: 150, order: 1 }, { x: 480, y: 460, order: 2 },
      { x: 520, y: 140, order: 3 }, { x: 760, y: 440, order: 4 }, { x: 820, y: 180, order: 5 },
    ],
    exit: { x: 930, y: 300 },
  },
  {
    id: 10, level: 2, levelName: "Level 2: Mystic Valley & River",
    title: "Phase 10 – Forest Guardian",
    objective: "Activate all 8 magical lights while avoiding the patrolling Forest Guardian.",
    itemType: "light",
    items: [
      { x: 200, y: 120 }, { x: 200, y: 480 }, { x: 420, y: 120 }, { x: 420, y: 480 },
      { x: 640, y: 120 }, { x: 640, y: 480 }, { x: 820, y: 160 }, { x: 820, y: 440 },
    ],
    enemies: [{ x: 500, y: 300, vx: 2.8, vy: 1.9, minX: 180, maxX: 840, minY: 100, maxY: 500, r: 28, guardian: true }],
    exit: { x: 930, y: 300 },
  },
  {
    id: 11, level: 2, levelName: "Level 2: Mystic Valley & River",
    title: "Phase 11 – River Crossing",
    objective: "Cross the river using mossy stepping stones and collect 4 guiding lights.",
    itemType: "light",
    river: { x: 340, w: 320 },
    stones: [
      { x: 380, y: 300, r: 34 }, { x: 460, y: 230, r: 34 },
      { x: 540, y: 340, r: 34 }, { x: 620, y: 270, r: 34 },
    ],
    items: [{ x: 380, y: 300 }, { x: 460, y: 230 }, { x: 540, y: 340 }, { x: 620, y: 270 }],
    exit: { x: 910, y: 300 },
  },
  {
    id: 12, level: 2, levelName: "Level 2: Mystic Valley & River",
    title: "Phase 12 – Broken Bridge",
    objective: "Cross the Mystic River on moving bridge platforms & collect 4 signals.",
    itemType: "light",
    river: { x: 320, w: 360 },
    movingBridges: [
      { x: 380, y: 200, w: 90, h: 56, vy: 1.8, minY: 120, maxY: 420 },
      { x: 540, y: 380, w: 90, h: 56, vy: -2.0, minY: 120, maxY: 420 },
    ],
    items: [{ x: 240, y: 300 }, { x: 425, y: 260 }, { x: 585, y: 320 }, { x: 760, y: 300 }],
    exit: { x: 920, y: 300 },
  },
  {
    id: 13, level: 2, levelName: "Level 2: Mystic Valley & River",
    title: "Phase 13 – Dark Forest",
    objective: "Explore the dark forest with limited visibility and collect 5 route lights.",
    itemType: "light", darkness: true,
    items: [{ x: 240, y: 180 }, { x: 410, y: 420 }, { x: 560, y: 220 }, { x: 720, y: 440 }, { x: 840, y: 240 }],
    obstacles: [{ x: 340, y: 280, r: 32, kind: "tree" }, { x: 640, y: 320, r: 32, kind: "rock" }],
    exit: { x: 930, y: 300 },
  },

  // LEVEL 3: THE HIDDEN SHRINE (14-20)
  {
    id: 14, level: 3, levelName: "Level 3: The Hidden Shrine",
    title: "Phase 14 – Shadow Traps",
    objective: "Avoid hidden shadow traps and moving enemies while collecting 5 lights.",
    itemType: "light",
    items: [{ x: 230, y: 150 }, { x: 420, y: 460 }, { x: 580, y: 170 }, { x: 740, y: 440 }, { x: 840, y: 220 }],
    traps: [{ x: 340, y: 240, r: 24 }, { x: 500, y: 360, r: 24 }, { x: 680, y: 250, r: 24 }],
    enemies: [{ x: 460, y: 140, vx: 0, vy: 2.8, minY: 90, maxY: 510, r: 16 }],
    exit: { x: 930, y: 300 },
  },
  {
    id: 15, level: 3, levelName: "Level 3: The Hidden Shrine",
    title: "Phase 15 – Magic Maze",
    objective: "Navigate the multi-branch labyrinth, avoid decoys, and collect 5 crystals.",
    itemType: "crystal",
    items: [{ x: 220, y: 120 }, { x: 450, y: 120 }, { x: 450, y: 470 }, { x: 710, y: 470 }, { x: 820, y: 160 }],
    decoys: [{ x: 220, y: 470 }, { x: 710, y: 130 }],
    obstacles: [
      { x: 330, y: 220, r: 42, kind: "rock" }, { x: 330, y: 330, r: 42, kind: "rock" },
      { x: 580, y: 220, r: 42, kind: "tree" }, { x: 580, y: 330, r: 42, kind: "tree" },
    ],
    exit: { x: 930, y: 300 },
  },
  {
    id: 16, level: 3, levelName: "Level 3: The Hidden Shrine",
    title: "Phase 16 – False Lights",
    objective: "Activate the 6 real lights in order (1 → 6) and avoid fake flickering lights.",
    itemType: "light", ordered: true,
    items: [
      { x: 210, y: 160, order: 1 }, { x: 360, y: 440, order: 2 }, { x: 500, y: 160, order: 3 },
      { x: 640, y: 440, order: 4 }, { x: 760, y: 160, order: 5 }, { x: 850, y: 380, order: 6 },
    ],
    decoys: [{ x: 260, y: 420 }, { x: 580, y: 300 }, { x: 780, y: 460 }],
    exit: { x: 930, y: 300 },
  },
  {
    id: 17, level: 3, levelName: "Level 3: The Hidden Shrine",
    title: "Phase 17 – Final Trials",
    objective: "Timed trial! Complete the 5-crystal sequence before time runs out.",
    itemType: "crystal", ordered: true, timeLimit: 45,
    items: [
      { x: 220, y: 140, order: 1 }, { x: 400, y: 450, order: 2 },
      { x: 560, y: 150, order: 3 }, { x: 720, y: 450, order: 4 }, { x: 840, y: 200, order: 5 },
    ],
    traps: [{ x: 320, y: 300, r: 24 }, { x: 640, y: 300, r: 24 }],
    enemies: [{ x: 480, y: 200, vx: 0, vy: 2.9, minY: 100, maxY: 500, r: 17 }],
    exit: { x: 930, y: 300 },
  },
  {
    id: 18, level: 3, levelName: "Level 3: The Hidden Shrine",
    title: "Phase 18 – Guardian Challenge",
    objective: "Activate all 6 lights to weaken and banish the Shrine Guardian.",
    itemType: "light", weakenGuardian: true,
    items: [
      { x: 220, y: 130 }, { x: 220, y: 470 }, { x: 500, y: 130 },
      { x: 500, y: 470 }, { x: 780, y: 150 }, { x: 780, y: 450 },
    ],
    enemies: [{ x: 500, y: 300, vx: 3.1, vy: 2.2, minX: 160, maxX: 840, minY: 90, maxY: 510, r: 30, guardian: true }],
    exit: { x: 930, y: 300 },
  },
  {
    id: 19, level: 3, levelName: "Level 3: The Hidden Shrine",
    title: "Phase 19 – Sacred Path",
    objective: "Complete the 6-light ordered sequence while avoiding traps, wisps, and decoys.",
    itemType: "light", ordered: true,
    items: [
      { x: 200, y: 140, order: 1 }, { x: 340, y: 460, order: 2 }, { x: 480, y: 140, order: 3 },
      { x: 620, y: 460, order: 4 }, { x: 760, y: 160, order: 5 }, { x: 850, y: 400, order: 6 },
    ],
    decoys: [{ x: 280, y: 300 }, { x: 690, y: 280 }],
    traps: [{ x: 410, y: 300, r: 22 }, { x: 550, y: 300, r: 22 }],
    enemies: [{ x: 700, y: 150, vx: 0, vy: 2.8, minY: 100, maxY: 500, r: 16 }],
    exit: { x: 930, y: 300 },
  },
  {
    id: 20, level: 3, levelName: "Level 3: The Hidden Shrine",
    title: "Phase 20 – Shrine Awakening",
    objective: "Collect all 12 sacred lights before time expires to awaken the Ancient Shrine!",
    itemType: "light", timeLimit: 60, isFinal: true,
    items: [
      { x: 180, y: 120 }, { x: 180, y: 300 }, { x: 180, y: 480 },
      { x: 380, y: 120 }, { x: 380, y: 480 }, { x: 540, y: 180 },
      { x: 540, y: 420 }, { x: 700, y: 120 }, { x: 700, y: 480 },
      { x: 820, y: 180 }, { x: 820, y: 300 }, { x: 820, y: 420 },
    ],
    enemies: [
      { x: 300, y: 300, vx: 0, vy: 2.6, minY: 90, maxY: 510, r: 16 },
      { x: 620, y: 300, vx: 0, vy: -2.8, minY: 90, maxY: 510, r: 16 },
    ],
    exit: { x: 930, y: 300 },
  },
];

// Runtime state
let currentPhaseIdx = 0;
let gameStarted = false;
let isPaused = false;
let phaseWon = false;
let phaseLost = false;
let time = 0;
let timer = 0;
let score = 0;
let health = 3;
let invuln = 0;
let nextOrder = 1;

const player = { x: 70, y: 300, r: 16, speed: 3.8 };
let activeItems = [];
let activeEnemies = [];
let activeBridges = [];
let victoryParticles = [];

const ambientFireflies = Array.from({ length: 45 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  r: 1.5 + Math.random() * 2,
  p: Math.random() * Math.PI * 2,
}));

function renderPhasesMenu() {
  const groups = [
    { el: document.getElementById("level1List"), min: 1, max: 6 },
    { el: document.getElementById("level2List"), min: 7, max: 13 },
    { el: document.getElementById("level3List"), min: 14, max: 20 },
  ];
  for (const g of groups) {
    g.el.innerHTML = "";
    PHASES.filter((p) => p.id >= g.min && p.id <= g.max).forEach((p) => {
      const idx = p.id - 1;
      const unlocked = p.id <= saveData.highestUnlockedPhase;
      const completed = saveData.completedPhases.includes(p.id);
      const li = document.createElement("li");
      li.className = unlocked ? "unlocked" : "locked";
      if (completed) li.classList.add("completed");
      if (idx === currentPhaseIdx) li.classList.add("active");
      const name = p.title.replace(/^Phase \d+\s*[–-]\s*/, "");
      li.innerHTML = `${p.id}. ${name} <span>${completed ? "✓" : unlocked ? "Play" : "🔒"}</span>`;
      if (unlocked) {
        li.addEventListener("click", () => {
          loadPhase(idx);
          mapOverlay.classList.remove("active");
          startOverlay.classList.remove("active");
          gameStarted = true;
        });
      }
      g.el.appendChild(li);
    });
  }
}

function loadPhase(idx) {
  if (idx < 0 || idx >= PHASES.length) return;
  if (PHASES[idx].id > saveData.highestUnlockedPhase) return;
  currentPhaseIdx = idx;
  const p = PHASES[idx];

  isPaused = false;
  btnPause.textContent = "Pause";
  phaseWon = false;
  phaseLost = false;
  health = 3;
  invuln = 0;
  nextOrder = 1;
  timer = p.timeLimit ? p.timeLimit : 0;
  victoryParticles = [];

  player.x = 70;
  player.y = 300;
  activeItems = p.items.map((it) => ({ ...it, collected: false, revealed: !it.hidden }));
  activeEnemies = (p.enemies || []).map((e) => ({ ...e }));
  activeBridges = (p.movingBridges || []).map((b) => ({ ...b }));

  levelBadgeEl.textContent = `${p.levelName} · Phase ${p.id} / 20`;
  phaseTitleEl.textContent = p.title;
  objectiveEl.textContent = p.objective;
  healthEl.textContent = health;
  scoreEl.textContent = score;
  timerEl.textContent = `${Math.ceil(timer)}s`;
  progressEl.textContent = `0 / ${activeItems.length}`;

  completeOverlay.classList.remove("active");
  loseOverlay.classList.remove("active");
  renderPhasesMenu();
}

function hurtPlayer(reason) {
  if (invuln > 0 || phaseWon || phaseLost) return;
  health = Math.max(0, health - 1);
  healthEl.textContent = health;
  invuln = 1.2;
  playTone(180, 0.2, "sawtooth", 0.1);
  if (health <= 0) {
    phaseLost = true;
    document.getElementById("loseReason").textContent = reason;
    loseOverlay.classList.add("active");
  }
}

// Button handlers
document.getElementById("btnStart").addEventListener("click", () => {
  startOverlay.classList.remove("active");
  gameStarted = true;
  playTone(440, 0.15);
});
document.getElementById("btnRestart").addEventListener("click", () => loadPhase(currentPhaseIdx));
document.getElementById("btnReplay").addEventListener("click", () => loadPhase(currentPhaseIdx));
document.getElementById("btnRetry").addEventListener("click", () => loadPhase(currentPhaseIdx));
btnNextPhase.addEventListener("click", () => {
  if (currentPhaseIdx < PHASES.length - 1) loadPhase(currentPhaseIdx + 1);
});
btnPause.addEventListener("click", () => {
  if (!gameStarted || phaseWon || phaseLost) return;
  isPaused = !isPaused;
  btnPause.textContent = isPaused ? "Resume" : "Pause";
});
btnMute.addEventListener("click", () => {
  saveData.muted = !saveData.muted;
  btnMute.textContent = `Sound: ${saveData.muted ? "Off" : "On"}`;
  writeSave();
});
document.getElementById("btnPhases").addEventListener("click", () => {
  renderPhasesMenu();
  mapOverlay.classList.add("active");
});
document.getElementById("btnMapFromWin").addEventListener("click", () => {
  completeOverlay.classList.remove("active");
  renderPhasesMenu();
  mapOverlay.classList.add("active");
});
document.getElementById("btnMapFromLose").addEventListener("click", () => {
  loseOverlay.classList.remove("active");
  renderPhasesMenu();
  mapOverlay.classList.add("active");
});
document.getElementById("btnCloseMap").addEventListener("click", () => mapOverlay.classList.remove("active"));

function update() {
  time += 0.016;
  if (invuln > 0) invuln -= 0.016;
  for (const vp of victoryParticles) {
    vp.x += vp.vx;
    vp.y += vp.vy;
    vp.alpha *= 0.985;
  }

  if (!gameStarted || isPaused || phaseWon || phaseLost || mapOverlay.classList.contains("active")) return;

  const p = PHASES[currentPhaseIdx];
  if (p.timeLimit) {
    timer -= 0.016;
    timerEl.textContent = `${Math.max(0, Math.ceil(timer))}s`;
    if (timer <= 0) {
      phaseLost = true;
      document.getElementById("loseReason").textContent = "Time ran out!";
      loseOverlay.classList.add("active");
      return;
    }
  } else {
    timer += 0.016;
    timerEl.textContent = `${Math.floor(timer)}s`;
  }

  // Movement
  let dx = 0, dy = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) dy -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) dy += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) dx -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) dx += 1;
  if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }

  player.x = Math.max(player.r, Math.min(W - player.r, player.x + dx * player.speed));
  player.y = Math.max(player.r, Math.min(H - player.r, player.y + dy * player.speed));

  // Obstacle push-out
  for (const obs of p.obstacles || []) {
    if (obs.kind === "canopy") continue;
    const dist = Math.hypot(player.x - obs.x, player.y - obs.y);
    const minD = player.r + obs.r;
    if (dist < minD && dist > 0) {
      player.x = obs.x + ((player.x - obs.x) / dist) * minD;
      player.y = obs.y + ((player.y - obs.y) / dist) * minD;
    }
  }

  // Moving bridges
  for (const b of activeBridges) {
    b.y += b.vy;
    if (b.y < b.minY || b.y > b.maxY) b.vy *= -1;
  }

  // River hazard
  if (p.river && player.x > p.river.x && player.x < p.river.x + p.river.w) {
    const onStone = (p.stones || []).some((s) => Math.hypot(player.x - s.x, player.y - s.y) < s.r + 6);
    const onBridge = activeBridges.some((b) => player.x > b.x && player.x < b.x + b.w && player.y > b.y && player.y < b.y + b.h);
    if (!onStone && !onBridge) {
      player.x = p.river.x - 24;
      hurtPlayer("Fell into the Mystic River!");
    }
  }

  // Traps & Decoys
  for (const t of p.traps || []) {
    if (Math.hypot(player.x - t.x, player.y - t.y) < player.r + t.r - 4) {
      hurtPlayer("Stepped on a hidden shadow trap!");
    }
  }
  for (const d of p.decoys || []) {
    if (Math.hypot(player.x - d.x, player.y - d.y) < player.r + 14) {
      hurtPlayer("Deceived by a false light!");
    }
  }

  // Enemies
  const collectedCount = activeItems.filter((i) => i.collected).length;
  const speedScale = p.weakenGuardian ? Math.max(0.2, 1 - collectedCount / activeItems.length) : 1;
  if (!(p.weakenGuardian && collectedCount === activeItems.length)) {
    for (const e of activeEnemies) {
      e.x += (e.vx || 0) * speedScale;
      e.y += (e.vy || 0) * speedScale;
      if (e.minX !== undefined && (e.x < e.minX || e.x > e.maxX)) e.vx *= -1;
      if (e.minY !== undefined && (e.y < e.minY || e.y > e.maxY)) e.vy *= -1;
      if (Math.hypot(player.x - e.x, player.y - e.y) < player.r + e.r - 2) {
        hurtPlayer(e.guardian ? "Caught by the Forest Guardian!" : "Struck by a Shadow Wisp!");
      }
    }
  }

  // Items
  for (const it of activeItems) {
    if (it.collected) continue;
    if (p.lanternReveal && !it.revealed && Math.hypot(player.x - it.x, player.y - it.y) < 110) {
      it.revealed = true;
    }
    const visible = !p.blinking || Math.sin(time * 3 + (it.phase || 0)) > -0.2;
    if (visible && Math.hypot(player.x - it.x, player.y - it.y) < player.r + 16) {
      if (p.ordered) {
        if (it.order === nextOrder) {
          it.collected = true;
          nextOrder++;
          score += 100;
          playTone(520 + nextOrder * 40, 0.12);
        }
      } else {
        it.collected = true;
        score += 100;
        playTone(580, 0.12);
      }
    }
  }

  const doneCount = activeItems.filter((i) => i.collected).length;
  scoreEl.textContent = score;
  progressEl.textContent = `${doneCount} / ${activeItems.length}`;

  // Exit check
  if (doneCount === activeItems.length && Math.hypot(player.x - p.exit.x, player.y - p.exit.y) < 34) {
    phaseWon = true;
    score += 250;
    scoreEl.textContent = score;
    playTone(760, 0.25, "triangle", 0.12);

    if (!saveData.completedPhases.includes(p.id)) saveData.completedPhases.push(p.id);
    if (p.id < 20 && saveData.highestUnlockedPhase < p.id + 1) saveData.highestUnlockedPhase = p.id + 1;
    saveData.bestScores[p.id] = Math.max(saveData.bestScores[p.id] || 0, score);
    writeSave();
    renderPhasesMenu();

    if (p.isFinal) {
      for (let i = 0; i < 100; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 1.5 + Math.random() * 5.5;
        victoryParticles.push({ x: p.exit.x, y: p.exit.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, alpha: 1 });
      }
    }

    document.getElementById("completeEyebrow").textContent = p.isFinal ? "Final Victory!" : `Phase ${p.id} Complete`;
    document.getElementById("completeTitle").textContent = p.isFinal ? "Ancient Shrine Awakened!" : p.title;
    document.getElementById("completeStats").textContent = `Score: ${score} · Time: ${Math.floor(timer)}s`;
    btnNextPhase.style.display = p.id < 20 ? "inline-block" : "none";
    completeOverlay.classList.add("active");
  }
}

function draw() {
  const p = PHASES[currentPhaseIdx];
  ctx.fillStyle = p.level === 1 ? "#071619" : p.level === 2 ? "#07121b" : "#0b0916";
  ctx.fillRect(0, 0, W, H);

  // River
  if (p.river) {
    ctx.fillStyle = "#0e3b4e";
    ctx.fillRect(p.river.x, 0, p.river.w, H);
    for (const s of p.stones || []) {
      ctx.fillStyle = "#2d6a5d";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const b of activeBridges) {
      ctx.fillStyle = "#5c3d2e";
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
  }

  // Ambient fireflies
  for (const f of ambientFireflies) {
    const a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time * 2 + f.p));
    ctx.fillStyle = `rgba(110, 243, 214, ${a})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y + Math.sin(time + f.p) * 5, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Obstacles
  for (const obs of p.obstacles || []) {
    ctx.fillStyle = obs.kind === "rock" ? "#3b4c52" : obs.kind === "canopy" ? "rgba(22, 68, 56, 0.78)" : "#144236";
    ctx.beginPath();
    ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Traps & Decoys
  for (const t of p.traps || []) {
    ctx.strokeStyle = "rgba(255, 90, 120, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const d of p.decoys || []) {
    ctx.fillStyle = "rgba(255, 95, 130, 0.85)";
    ctx.beginPath();
    ctx.arc(d.x, d.y, 8 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Items
  for (const it of activeItems) {
    if (it.collected || !it.revealed) continue;
    if (p.blinking && Math.sin(time * 3 + (it.phase || 0)) <= -0.2) continue;
    ctx.fillStyle = p.itemType === "crystal" ? "#6ef3d6" : p.itemType === "rune" ? "#c792ea" : "#ffd479";
    ctx.beginPath();
    ctx.arc(it.x, it.y, 10, 0, Math.PI * 2);
    ctx.fill();
    if (it.order) {
      ctx.fillStyle = "#041418";
      ctx.font = "bold 12px Segoe UI";
      ctx.textAlign = "center";
      ctx.fillText(it.order, it.x, it.y + 4);
    }
  }

  // Enemies
  const collectedCount = activeItems.filter((i) => i.collected).length;
  if (!(p.weakenGuardian && collectedCount === activeItems.length)) {
    for (const e of activeEnemies) {
      ctx.fillStyle = e.guardian ? "#3a0e2e" : "#1c1226";
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff4d6d";
      ctx.beginPath();
      ctx.arc(e.x - 5, e.y - 3, 3, 0, Math.PI * 2);
      ctx.arc(e.x + 5, e.y - 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Exit Gate / Shrine
  const unlocked = collectedCount === activeItems.length;
  ctx.fillStyle = unlocked ? "#6ef3d6" : "#3a5559";
  ctx.beginPath();
  ctx.arc(p.exit.x, p.exit.y, 20, 0, Math.PI * 2);
  ctx.fill();

  // Player
  ctx.fillStyle = invuln > 0 && Math.floor(time * 15) % 2 === 0 ? "#ff9b9b" : "#e8f7f3";
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
  ctx.fill();

  // Darkness overlay (Phase 13)
  if (p.darkness) {
    const g = ctx.createRadialGradient(player.x, player.y, 50, player.x, player.y, 175);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(3, 7, 10, 0.94)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // Victory particles (Phase 20)
  for (const vp of victoryParticles) {
    ctx.fillStyle = `rgba(255, 212, 121, ${vp.alpha})`;
    ctx.beginPath();
    ctx.arc(vp.x, vp.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

loadSave();
loadPhase(0);
loop();
