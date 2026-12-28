const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const startOverlay = document.getElementById("startOverlay");
const completeOverlay = document.getElementById("completeOverlay");
const loseOverlay = document.getElementById("loseOverlay");
const mapOverlay = document.getElementById("mapOverlay");
const healthCountEl = document.getElementById("healthCount");
const scoreCountEl = document.getElementById("scoreCount");
const timerCountEl = document.getElementById("timerCount");
const sparkCountEl = document.getElementById("sparkCount");
const sparkTotalEl = document.getElementById("sparkTotal");
const levelBadgeEl = document.getElementById("levelBadge");
const phaseTitleEl = document.getElementById("phaseTitle");
const btnSound = document.getElementById("btnSound");
const btnPause = document.getElementById("btnPause");
const completeEyebrowEl = completeOverlay.querySelector(".eyebrow");
const completeHeadingEl = completeOverlay.querySelector("h2");
const completeStatsEl = document.getElementById("completeStats");
const loseReasonEl = document.getElementById("loseReason");
const btnNextPhase = document.getElementById("btnNextPhase");

let width = (canvas.width = window.innerWidth);
let height = (canvas.height = window.innerHeight);

window.addEventListener("resize", () => {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
});

// Input state
const keys = {};
let hasMoved = false;
let hasJumped = false;

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

// Save System (safely handles old save data)
const SAVE_KEY = "enchanted_forest_save_v2";
let saveData = {
  highestUnlockedPhase: 1,
  completedPhases: [],
  bestScores: {},
  soundEnabled: true,
};

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        saveData.highestUnlockedPhase = Math.max(1, Math.min(20, Number(parsed.highestUnlockedPhase) || 1));
        saveData.completedPhases = Array.isArray(parsed.completedPhases) ? parsed.completedPhases : [];
        saveData.bestScores = parsed.bestScores && typeof parsed.bestScores === "object" ? parsed.bestScores : {};
        if (typeof parsed.soundEnabled === "boolean") saveData.soundEnabled = parsed.soundEnabled;
      }
    }
  } catch (_) {}
  btnSound.textContent = `Sound: ${saveData.soundEnabled ? "On" : "Off"}`;
}

function writeSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
  } catch (_) {}
}

let isPaused = false;
loadSave();

// World constants
const WORLD_WIDTH = 2800;
const GROUND_Y = 520;
const GRAVITY = 0.58;

// Game state
let currentPhaseIndex = 0;
let gameStarted = false;
let phaseComplete = false;
let phaseFailed = false;
let time = 0;
let phaseTimer = 0;
let score = 0;
let health = 3;
let invulnTimer = 0;
let hurtFlash = 0;
let victoryParticles = [];

const player = {
  x: 120,
  y: GROUND_Y - 44,
  w: 28,
  h: 44,
  vx: 0,
  vy: 0,
  speed: 4.5,
  jumpForce: -12.4,
  onGround: false,
  facing: 1,
  safeX: 120,
  safeY: GROUND_Y - 44,
};

// Phase Definitions (Level 1: Whispering Woods, Phases 1-3)
const PHASES = [
  {
    id: 1,
    title: "Phase 1: First Spark",
    completeTitle: "First Spark Awakened",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 720, h: 200 },
      { x: 780, y: GROUND_Y - 35, w: 240, h: 235 },
      { x: 1080, y: GROUND_Y - 85, w: 220, h: 285 },
      { x: 1360, y: GROUND_Y - 35, w: 280, h: 235 },
      { x: 1700, y: GROUND_Y, w: 1100, h: 200 },
      { x: 1920, y: GROUND_Y - 105, w: 200, h: 22 },
    ],
    items: [
      { x: 420, y: GROUND_Y - 50 },
      { x: 900, y: GROUND_Y - 85 },
      { x: 1190, y: GROUND_Y - 135 },
      { x: 1500, y: GROUND_Y - 85 },
      { x: 2020, y: GROUND_Y - 155 },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "wisp",
  },
  {
    id: 2,
    title: "Phase 2: Firefly Trail",
    completeTitle: "Hidden Route Discovered",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 520, h: 200 },
      // Hidden elevated firefly route
      { x: 580, y: GROUND_Y - 70, w: 150, h: 20, hiddenRoute: true },
      { x: 800, y: GROUND_Y - 135, w: 160, h: 20, hiddenRoute: true },
      { x: 1040, y: GROUND_Y - 190, w: 170, h: 20, hiddenRoute: true },
      { x: 1300, y: GROUND_Y - 140, w: 170, h: 20, hiddenRoute: true },
      { x: 1560, y: GROUND_Y - 205, w: 180, h: 20, hiddenRoute: true },
      { x: 1830, y: GROUND_Y - 135, w: 180, h: 20, hiddenRoute: true },
      { x: 2100, y: GROUND_Y - 65, w: 180, h: 20, hiddenRoute: true },
      { x: 2340, y: GROUND_Y, w: 460, h: 200 },
    ],
    items: [
      { x: 655, y: GROUND_Y - 115 },
      { x: 880, y: GROUND_Y - 180 },
      { x: 1125, y: GROUND_Y - 235 },
      { x: 1650, y: GROUND_Y - 250 },
      { x: 2190, y: GROUND_Y - 110 },
    ],
    obstacles: [],
    lantern: { x: 2560, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "fireflyTrail",
  },
  {
    id: 3,
    title: "Phase 3: Crystal Collection",
    completeTitle: "Five Crystals Gathered",
    itemLabel: "Magical Crystals",
    itemType: "crystal",
    requireAllItems: true,
    platforms: [
      { x: 0, y: GROUND_Y, w: 920, h: 200 },
      { x: 340, y: GROUND_Y - 95, w: 160, h: 20 },
      { x: 990, y: GROUND_Y - 55, w: 280, h: 255 },
      { x: 1340, y: GROUND_Y - 115, w: 200, h: 20 },
      { x: 1610, y: GROUND_Y, w: 1190, h: 200 },
      { x: 1780, y: GROUND_Y - 105, w: 180, h: 20 },
      { x: 2060, y: GROUND_Y - 175, w: 180, h: 20 },
    ],
    items: [
      { x: 420, y: GROUND_Y - 140 },
      { x: 1130, y: GROUND_Y - 100 },
      { x: 1440, y: GROUND_Y - 160 },
      { x: 1870, y: GROUND_Y - 150 },
      { x: 2150, y: GROUND_Y - 220 },
    ],
    obstacles: [
      { x: 520, y: GROUND_Y - 22, w: 56, h: 22 },
      { x: 760, y: GROUND_Y - 22, w: 64, h: 22 },
      { x: 1110, y: GROUND_Y - 77, w: 52, h: 22 },
      { x: 1720, y: GROUND_Y - 22, w: 64, h: 22 },
      { x: 2020, y: GROUND_Y - 22, w: 70, h: 22 },
      { x: 2300, y: GROUND_Y - 22, w: 60, h: 22 },
    ],
    lantern: { x: 2540, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 4,
    title: "Phase 4: Whispering Stones",
    completeTitle: "Mysterious Pathway Unlocked",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 1280, h: 200 },
      { x: 380, y: GROUND_Y - 90, w: 180, h: 20 },
      { x: 820, y: GROUND_Y - 110, w: 180, h: 20 },
      // Mysterious pathway unlocked by Whispering Stones
      { x: 1360, y: GROUND_Y - 30, w: 150, h: 20, unlockedByStones: true },
      { x: 1590, y: GROUND_Y - 75, w: 150, h: 20, unlockedByStones: true },
      { x: 1820, y: GROUND_Y - 30, w: 150, h: 20, unlockedByStones: true },
      { x: 2050, y: GROUND_Y, w: 750, h: 200 },
    ],
    items: [
      { x: 470, y: GROUND_Y - 135 },
      { x: 910, y: GROUND_Y - 155 },
      { x: 1665, y: GROUND_Y - 120 },
    ],
    stones: [
      { x: 260, y: GROUND_Y - 46, order: 1 },
      { x: 900, y: GROUND_Y - 156, order: 2 },
      { x: 640, y: GROUND_Y - 46, order: 3 },
    ],
    obstacles: [],
    lantern: { x: 2480, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 5,
    title: "Phase 5: Vine Escape",
    completeTitle: "Escaped the Shifting Vines",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2800, h: 200 },
      // Forest barriers (solid wooden/root blocks to jump over)
      { x: 640, y: GROUND_Y - 58, w: 44, h: 58, barrier: true },
      { x: 1220, y: GROUND_Y - 72, w: 44, h: 72, barrier: true },
      { x: 1860, y: GROUND_Y - 64, w: 44, h: 64, barrier: true },
    ],
    items: [
      { x: 662, y: GROUND_Y - 105 },
      { x: 1242, y: GROUND_Y - 120 },
      { x: 1882, y: GROUND_Y - 110 },
      { x: 2220, y: GROUND_Y - 65 },
    ],
    movingVines: [
      { x: 460, baseY: GROUND_Y - 120, range: 65, speed: 2.2, phase: 0 },
      { x: 880, baseY: GROUND_Y - 130, range: 75, speed: 2.6, phase: 1.5 },
      { x: 1050, baseY: GROUND_Y - 115, range: 65, speed: 2.4, phase: 3.1 },
      { x: 1520, baseY: GROUND_Y - 130, range: 75, speed: 2.8, phase: 0.8 },
      { x: 1690, baseY: GROUND_Y - 120, range: 70, speed: 2.5, phase: 2.4 },
      { x: 2120, baseY: GROUND_Y - 130, range: 75, speed: 3.0, phase: 1.1 },
    ],
    obstacles: [],
    lantern: { x: 2540, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "wisp",
  },
  {
    id: 6,
    levelName: "Level 1 · Whispering Woods",
    title: "Phase 6: Forest Gate",
    completeTitle: "Ancient Forest Gate Opened",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 960, h: 200 },
      { x: 320, y: GROUND_Y - 95, w: 180, h: 20 },
      { x: 1030, y: GROUND_Y - 60, w: 260, h: 260 },
      { x: 1360, y: GROUND_Y - 130, w: 200, h: 20 },
      { x: 1640, y: GROUND_Y, w: 1160, h: 200 },
      { x: 1960, y: GROUND_Y - 110, w: 180, h: 20 },
    ],
    items: [
      { x: 410, y: GROUND_Y - 140 },
      { x: 1460, y: GROUND_Y - 175 },
      { x: 2050, y: GROUND_Y - 155 },
    ],
    symbols: [
      { x: 410, y: GROUND_Y - 125, glyph: "✦" },
      { x: 1460, y: GROUND_Y - 160, glyph: "◈" },
      { x: 2050, y: GROUND_Y - 140, glyph: "☽" },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 96, w: 54, h: 96, isGate: true },
    guideMode: "none",
  },
  {
    id: 7,
    levelName: "Level 2 · Shadowwood Maze",
    title: "Phase 7: Shadow Arrival",
    completeTitle: "Survived the Shadow Arrival",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 860, h: 200 },
      { x: 930, y: GROUND_Y - 50, w: 340, h: 250 },
      { x: 1340, y: GROUND_Y - 110, w: 240, h: 310 },
      { x: 1650, y: GROUND_Y, w: 1150, h: 200 },
      { x: 1950, y: GROUND_Y - 95, w: 200, h: 20 },
    ],
    items: [
      { x: 600, y: GROUND_Y - 55 },
      { x: 1100, y: GROUND_Y - 105 },
      { x: 1460, y: GROUND_Y - 165 },
      { x: 2050, y: GROUND_Y - 145 },
    ],
    shadows: [
      { x: 520, y: GROUND_Y - 38, minX: 380, maxX: 780, speed: 2.1, dir: 1 },
      { x: 1080, y: GROUND_Y - 88, minX: 950, maxX: 1230, speed: 2.4, dir: -1 },
      { x: 1850, y: GROUND_Y - 38, minX: 1700, maxX: 2280, speed: 2.8, dir: 1 },
    ],
    obstacles: [],
    lantern: { x: 2540, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "wisp",
  },
  {
    id: 8,
    levelName: "Level 2 · Shadowwood Maze",
    title: "Phase 8: Lost Light",
    completeTitle: "Lost Light Found",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    darkness: true,
    lightSource: { x: 760, y: GROUND_Y - 125 },
    platforms: [
      { x: 0, y: GROUND_Y, w: 960, h: 200 },
      { x: 660, y: GROUND_Y - 85, w: 200, h: 20 },
      // Correct path revealed by the hidden light source
      { x: 1020, y: GROUND_Y - 60, w: 200, h: 20, revealedByLight: true },
      { x: 1300, y: GROUND_Y - 120, w: 200, h: 20, revealedByLight: true },
      { x: 1580, y: GROUND_Y - 70, w: 200, h: 20, revealedByLight: true },
      { x: 1860, y: GROUND_Y, w: 940, h: 200 },
    ],
    items: [
      { x: 1120, y: GROUND_Y - 105 },
      { x: 1400, y: GROUND_Y - 165 },
      { x: 1680, y: GROUND_Y - 115 },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 9,
    levelName: "Level 2 · Shadowwood Maze",
    title: "Phase 9: Twisted Roots",
    completeTitle: "Navigated the Twisted Roots",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2800, h: 200 },
      { x: 520, y: GROUND_Y - 90, w: 180, h: 20 },
      { x: 1160, y: GROUND_Y - 110, w: 200, h: 20 },
      { x: 1820, y: GROUND_Y - 95, w: 200, h: 20 },
    ],
    items: [
      { x: 610, y: GROUND_Y - 135 },
      { x: 1260, y: GROUND_Y - 155 },
      { x: 1920, y: GROUND_Y - 140 },
    ],
    rotatingRoots: [
      { x: 610, y: GROUND_Y - 150, len: 75, speed: 1.8, phase: 0 },
      { x: 1260, y: GROUND_Y - 170, len: 80, speed: -2.1, phase: 1.2 },
      { x: 1920, y: GROUND_Y - 155, len: 78, speed: 2.3, phase: 2.4 },
    ],
    obstacles: [
      { x: 880, y: GROUND_Y - 22, w: 60, h: 22 },
      { x: 1540, y: GROUND_Y - 22, w: 64, h: 22 },
    ],
    lantern: { x: 2540, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 10,
    levelName: "Level 2 · Shadowwood Maze",
    title: "Phase 10: Mirror Reflection",
    completeTitle: "Hidden Crystal Activated",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2800, h: 200 },
      { x: 560, y: GROUND_Y - 110, w: 200, h: 20 },
      { x: 1220, y: GROUND_Y - 140, w: 200, h: 20 },
    ],
    items: [
      { x: 660, y: GROUND_Y - 155 },
      { x: 1320, y: GROUND_Y - 185 },
      { x: 1960, y: GROUND_Y - 60 },
    ],
    emitter: { x: 220, y: GROUND_Y - 155 },
    mirrors: [
      { x: 660, y: GROUND_Y - 155, angleIndex: 0, targetAngle: 1 },
      { x: 1320, y: GROUND_Y - 185, angleIndex: 2, targetAngle: 1 },
    ],
    targetCrystal: { x: 1760, y: GROUND_Y - 55 },
    obstacles: [],
    lantern: { x: 2540, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 11,
    levelName: "Level 2 · Shadowwood Maze",
    title: "Phase 11: Moonstone Puzzle",
    completeTitle: "Magical Passage Unlocked",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 1220, h: 200 },
      { x: 360, y: GROUND_Y - 95, w: 180, h: 20 },
      { x: 820, y: GROUND_Y - 125, w: 180, h: 20 },
      // Mysterious magical passage unlocked by Moonstones
      { x: 1300, y: GROUND_Y - 40, w: 160, h: 20, unlockedByStones: true },
      { x: 1540, y: GROUND_Y - 90, w: 160, h: 20, unlockedByStones: true },
      { x: 1780, y: GROUND_Y - 40, w: 160, h: 20, unlockedByStones: true },
      { x: 2020, y: GROUND_Y, w: 780, h: 200 },
    ],
    items: [
      { x: 450, y: GROUND_Y - 140 },
      { x: 910, y: GROUND_Y - 170 },
      { x: 1620, y: GROUND_Y - 135 },
    ],
    stones: [
      { x: 220, y: GROUND_Y - 46, order: 1 },
      { x: 910, y: GROUND_Y - 171, order: 2 },
      { x: 450, y: GROUND_Y - 141, order: 3 },
      { x: 1080, y: GROUND_Y - 46, order: 4 },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 12,
    levelName: "Level 2 · Shadowwood Maze",
    title: "Phase 12: Phantom Chase",
    completeTitle: "Escaped the Phantom",
    itemLabel: "Magical Energy",
    itemType: "spark",
    requireAllItems: false,
    phantom: { startX: -120, speed: 3.15 },
    platforms: [
      { x: 0, y: GROUND_Y, w: 920, h: 200 },
      { x: 990, y: GROUND_Y - 45, w: 260, h: 245 },
      { x: 1320, y: GROUND_Y - 90, w: 240, h: 290 },
      { x: 1630, y: GROUND_Y, w: 1170, h: 200 },
    ],
    items: [
      { x: 520, y: GROUND_Y - 50 },
      { x: 1120, y: GROUND_Y - 95 },
      { x: 1440, y: GROUND_Y - 140 },
      { x: 2020, y: GROUND_Y - 50 },
    ],
    obstacles: [],
    lantern: { x: 2540, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 13,
    levelName: "Level 2 · Shadowwood Maze",
    title: "Phase 13: Ancient Bridge",
    completeTitle: "Ancient Bridge Revealed",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 1180, h: 200 },
      { x: 340, y: GROUND_Y - 95, w: 180, h: 20 },
      { x: 780, y: GROUND_Y - 125, w: 180, h: 20 },
      { x: 1260, y: GROUND_Y - 25, w: 180, h: 20, unlockedByStones: true },
      { x: 1510, y: GROUND_Y - 25, w: 180, h: 20, unlockedByStones: true },
      { x: 1760, y: GROUND_Y - 25, w: 180, h: 20, unlockedByStones: true },
      { x: 2010, y: GROUND_Y, w: 790, h: 200 },
    ],
    items: [
      { x: 430, y: GROUND_Y - 140 },
      { x: 870, y: GROUND_Y - 170 },
      { x: 1600, y: GROUND_Y - 70 },
    ],
    stones: [
      { x: 200, y: GROUND_Y - 46, order: 1 },
      { x: 430, y: GROUND_Y - 141, order: 2 },
      { x: 870, y: GROUND_Y - 171, order: 3 },
      { x: 1080, y: GROUND_Y - 46, order: 4 },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 14,
    levelName: "Level 3 · Sacred Shrine",
    title: "Phase 14: Sacred Entrance",
    completeTitle: "Sacred Shrine Discovered",
    itemLabel: "Golden Lights",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 740, h: 200 },
      { x: 810, y: GROUND_Y - 55, w: 220, h: 255 },
      { x: 1100, y: GROUND_Y - 115, w: 220, h: 315 },
      { x: 1390, y: GROUND_Y - 55, w: 260, h: 255 },
      { x: 1720, y: GROUND_Y, w: 1080, h: 200 },
    ],
    items: [
      { x: 920, y: GROUND_Y - 100 },
      { x: 1210, y: GROUND_Y - 160 },
      { x: 1520, y: GROUND_Y - 100 },
      { x: 2080, y: GROUND_Y - 50 },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "wisp",
  },
  {
    id: 15,
    levelName: "Level 3 · Sacred Shrine",
    title: "Phase 15: Crystal Guardians",
    completeTitle: "Guardians Outmaneuvered",
    itemLabel: "Sacred Crystals",
    itemType: "crystal",
    requireAllItems: true,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2800, h: 200 },
      { x: 460, y: GROUND_Y - 95, w: 220, h: 20 },
      { x: 1080, y: GROUND_Y - 120, w: 240, h: 20 },
      { x: 1740, y: GROUND_Y - 95, w: 220, h: 20 },
    ],
    items: [
      { x: 570, y: GROUND_Y - 140 },
      { x: 860, y: GROUND_Y - 55 },
      { x: 1200, y: GROUND_Y - 165 },
      { x: 1560, y: GROUND_Y - 55 },
      { x: 1850, y: GROUND_Y - 140 },
    ],
    shadows: [
      { x: 540, y: GROUND_Y - 38, minX: 400, maxX: 940, speed: 2.3, dir: 1 },
      { x: 1200, y: GROUND_Y - 38, minX: 1020, maxX: 1620, speed: 2.6, dir: -1 },
      { x: 1880, y: GROUND_Y - 38, minX: 1700, maxX: 2240, speed: 2.8, dir: 1 },
    ],
    obstacles: [],
    lantern: { x: 2540, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 16,
    levelName: "Level 3 · Sacred Shrine",
    title: "Phase 16: Elemental Lights",
    completeTitle: "Elements Harmonized",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2800, h: 200 },
      { x: 420, y: GROUND_Y - 95, w: 180, h: 20 },
      { x: 1040, y: GROUND_Y - 125, w: 180, h: 20 },
      { x: 1660, y: GROUND_Y - 95, w: 180, h: 20 },
    ],
    items: [
      { x: 510, y: GROUND_Y - 140 },
      { x: 1130, y: GROUND_Y - 170 },
      { x: 1750, y: GROUND_Y - 140 },
    ],
    symbols: [
      { x: 260, y: GROUND_Y - 46, glyph: "🔥" },
      { x: 510, y: GROUND_Y - 140, glyph: "💧" },
      { x: 1130, y: GROUND_Y - 170, glyph: "🌿" },
      { x: 1750, y: GROUND_Y - 140, glyph: "💨" },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 17,
    levelName: "Level 3 · Sacred Shrine",
    title: "Phase 17: Celestial Path",
    completeTitle: "Celestial Path Crossed",
    itemLabel: "Celestial Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 520, h: 200 },
      { x: 600, y: GROUND_Y - 60, w: 150, h: 20, celestialIndex: 0 },
      { x: 840, y: GROUND_Y - 115, w: 150, h: 20, celestialIndex: 1 },
      { x: 1080, y: GROUND_Y - 165, w: 150, h: 20, celestialIndex: 2 },
      { x: 1320, y: GROUND_Y - 115, w: 150, h: 20, celestialIndex: 3 },
      { x: 1560, y: GROUND_Y - 60, w: 150, h: 20, celestialIndex: 4 },
      { x: 1800, y: GROUND_Y, w: 1000, h: 200 },
    ],
    items: [
      { x: 675, y: GROUND_Y - 105 },
      { x: 1155, y: GROUND_Y - 210 },
      { x: 1635, y: GROUND_Y - 105 },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 18,
    levelName: "Level 3 · Sacred Shrine",
    title: "Phase 18: Guardian's Trial",
    completeTitle: "Trial Completed in Time",
    itemLabel: "Magical Energy",
    itemType: "spark",
    requireAllItems: true,
    timeLimit: 45,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2800, h: 200 },
      { x: 560, y: GROUND_Y - 95, w: 180, h: 20 },
      { x: 1220, y: GROUND_Y - 115, w: 180, h: 20 },
      { x: 1880, y: GROUND_Y - 95, w: 180, h: 20 },
    ],
    items: [
      { x: 650, y: GROUND_Y - 140 },
      { x: 1310, y: GROUND_Y - 160 },
      { x: 1970, y: GROUND_Y - 140 },
    ],
    movingVines: [
      { x: 440, baseY: GROUND_Y - 125, range: 65, speed: 2.6, phase: 0 },
      { x: 1040, baseY: GROUND_Y - 130, range: 70, speed: 2.8, phase: 1.4 },
      { x: 1680, baseY: GROUND_Y - 125, range: 65, speed: 3.0, phase: 2.2 },
    ],
    shadows: [
      { x: 820, y: GROUND_Y - 38, minX: 680, maxX: 980, speed: 2.5, dir: 1 },
      { x: 1480, y: GROUND_Y - 38, minX: 1340, maxX: 1640, speed: 2.7, dir: -1 },
    ],
    obstacles: [],
    lantern: { x: 2540, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 19,
    levelName: "Level 3 · Sacred Shrine",
    title: "Phase 19: Sacred Alignment",
    completeTitle: "Shrine Mechanism Activated",
    itemLabel: "Forest Sparks",
    itemType: "spark",
    requireAllItems: false,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2800, h: 200 },
      { x: 420, y: GROUND_Y - 95, w: 180, h: 20 },
      { x: 1080, y: GROUND_Y - 125, w: 180, h: 20 },
      { x: 1740, y: GROUND_Y - 95, w: 180, h: 20 },
    ],
    items: [
      { x: 510, y: GROUND_Y - 140 },
      { x: 1170, y: GROUND_Y - 170 },
      { x: 1830, y: GROUND_Y - 140 },
    ],
    stones: [
      { x: 240, y: GROUND_Y - 46, order: 1 },
      { x: 510, y: GROUND_Y - 141, order: 2 },
      { x: 860, y: GROUND_Y - 46, order: 3 },
      { x: 1170, y: GROUND_Y - 171, order: 4 },
      { x: 1830, y: GROUND_Y - 141, order: 5 },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 76, w: 44, h: 76 },
    guideMode: "none",
  },
  {
    id: 20,
    levelName: "Level 3 · Sacred Shrine",
    title: "Phase 20: Shrine Awakening",
    completeTitle: "The Ancient Shrine Awakens!",
    itemLabel: "Sacred Crystals",
    itemType: "crystal",
    requireAllItems: true,
    isFinalShrine: true,
    platforms: [
      { x: 0, y: GROUND_Y, w: 2800, h: 200 },
      { x: 480, y: GROUND_Y - 95, w: 180, h: 20 },
      { x: 1120, y: GROUND_Y - 135, w: 200, h: 20 },
      { x: 1760, y: GROUND_Y - 95, w: 180, h: 20 },
    ],
    items: [
      { x: 570, y: GROUND_Y - 140 },
      { x: 880, y: GROUND_Y - 55 },
      { x: 1220, y: GROUND_Y - 180 },
      { x: 1540, y: GROUND_Y - 55 },
      { x: 1850, y: GROUND_Y - 140 },
    ],
    shadows: [
      { x: 820, y: GROUND_Y - 38, minX: 680, maxX: 1020, speed: 2.6, dir: 1 },
      { x: 1520, y: GROUND_Y - 38, minX: 1360, maxX: 1680, speed: 2.8, dir: -1 },
    ],
    obstacles: [],
    lantern: { x: 2520, y: GROUND_Y - 96, w: 54, h: 96, isGate: true },
    guideMode: "wisp",
  },
];

// Active phase runtime data
let activeItems = [];
let activeStones = [];
let activeSymbols = [];
let activeShadows = [];
let activeMirrors = [];
let activePhantom = null;
let crystalActivated = false;
let nextStoneOrder = 1;
let stonesSolved = false;
let stoneErrorFlash = 0;
let lightFound = false;
let eKeyWasDown = false;
let wisp = { x: 240, y: GROUND_Y - 90, waypointIndex: 0, trail: [] };
const wispWaypoints = [
  { x: 260, y: GROUND_Y - 90 },
  { x: 560, y: GROUND_Y - 100 },
  { x: 900, y: GROUND_Y - 130 },
  { x: 1190, y: GROUND_Y - 175 },
  { x: 1500, y: GROUND_Y - 130 },
  { x: 1850, y: GROUND_Y - 110 },
  { x: 2250, y: GROUND_Y - 100 },
  { x: 2520, y: GROUND_Y - 110 },
];

// Phase 2 Firefly Trail points
const trailPoints = [
  { x: 320, y: GROUND_Y - 60 },
  { x: 655, y: GROUND_Y - 105 },
  { x: 880, y: GROUND_Y - 170 },
  { x: 1125, y: GROUND_Y - 225 },
  { x: 1385, y: GROUND_Y - 175 },
  { x: 1650, y: GROUND_Y - 240 },
  { x: 1920, y: GROUND_Y - 170 },
  { x: 2190, y: GROUND_Y - 100 },
  { x: 2540, y: GROUND_Y - 90 },
];
const trailFireflies = Array.from({ length: 14 }, (_, i) => ({
  t: i / 14,
  speed: 0.045,
  offset: Math.random() * Math.PI * 2,
}));

// Ambient fireflies & background trees
const fireflies = Array.from({ length: 55 }, () => ({
  x: Math.random() * WORLD_WIDTH,
  y: 120 + Math.random() * 420,
  r: 1.5 + Math.random() * 2.5,
  phase: Math.random() * Math.PI * 2,
}));

const bgTrees = Array.from({ length: 28 }, (_, i) => ({
  x: i * 115 + Math.random() * 40,
  w: 28 + Math.random() * 36,
  h: 260 + Math.random() * 200,
  layer: i % 2,
}));

function renderPhasesMenu() {
  const lists = [
    { el: document.getElementById("level1List"), min: 1, max: 7 },
    { el: document.getElementById("level2List"), min: 8, max: 14 },
    { el: document.getElementById("level3List"), min: 15, max: 20 },
  ];
  for (const group of lists) {
    if (!group.el) continue;
    group.el.innerHTML = "";
    PHASES.filter((p) => p.id >= group.min && p.id <= group.max).forEach((p) => {
      const idx = p.id - 1;
      const unlocked = p.id <= saveData.highestUnlockedPhase;
      const completed = saveData.completedPhases.includes(p.id);
      const li = document.createElement("li");
      li.className = unlocked ? "unlocked" : "locked";
      if (completed) li.classList.add("completed");
      if (idx === currentPhaseIndex) li.classList.add("active");
      const shortTitle = p.title.replace(/^Phase \d+[:–-]\s*/, "");
      const statusText = completed ? "Completed" : unlocked ? "Unlocked" : "Locked";
      li.innerHTML = `${p.id}. ${shortTitle} <span>${statusText}</span>`;
      if (unlocked) {
        li.addEventListener("click", () => {
          loadPhase(idx);
          mapOverlay.classList.remove("active");
          startOverlay.classList.remove("active");
          gameStarted = true;
        });
      }
      group.el.appendChild(li);
    });
  }
}

function loadPhase(index) {
  if (index < 0 || index >= PHASES.length) return;
  if (PHASES[index].id > saveData.highestUnlockedPhase) return;
  currentPhaseIndex = index;
  isPaused = false;
  btnPause.textContent = "Pause";
  const phase = PHASES[currentPhaseIndex];
  levelBadgeEl.textContent = `${phase.levelName || "Level 1 – The Whispering Forest"} · Phase ${phase.id} / 20`;
  phaseTitleEl.textContent = phase.title;

  player.x = 120;
  player.y = GROUND_Y - 44;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.safeX = 120;
  player.safeY = GROUND_Y - 44;
  hasMoved = false;
  hasJumped = false;
  phaseComplete = false;
  phaseFailed = false;
  invulnTimer = 0;
  hurtFlash = 0;
  health = 3;
  healthCountEl.textContent = health;
  scoreCountEl.textContent = score;
  phaseTimer = phase.timeLimit ? phase.timeLimit : 0;
  timerCountEl.textContent = `${Math.ceil(phaseTimer)}s`;
  victoryParticles = [];

  wisp = { x: 240, y: GROUND_Y - 90, waypointIndex: 0, trail: [] };

  activeItems = phase.items.map((item) => ({ ...item, collected: false }));
  activeStones = (phase.stones || []).map((s) => ({ ...s, activated: false }));
  activeSymbols = (phase.symbols || []).map((s) => ({ ...s, activated: false }));
  activeShadows = (phase.shadows || []).map((s) => ({ ...s }));
  activeMirrors = (phase.mirrors || []).map((m) => ({ ...m }));
  activePhantom = phase.phantom ? { x: phase.phantom.startX, y: GROUND_Y - 56, speed: phase.phantom.speed } : null;
  crystalActivated = !phase.targetCrystal;
  nextStoneOrder = 1;
  stonesSolved = activeStones.length === 0;
  stoneErrorFlash = 0;
  lightFound = !phase.lightSource;

  sparkTotalEl.textContent = activeItems.length;
  sparkCountEl.textContent = "0";

  // Update Phases modal
  renderPhasesMenu();

  completeOverlay.classList.remove("active");
  loseOverlay.classList.remove("active");
}

function damagePlayer(reason) {
  if (invulnTimer > 0 || phaseComplete || phaseFailed) return;
  health = Math.max(0, health - 1);
  healthCountEl.textContent = health;
  invulnTimer = 1.1;
  hurtFlash = 1;
  player.vy = -7;
  if (health <= 0) {
    phaseFailed = true;
    loseReasonEl.textContent = reason || "You ran out of health. Gather your strength and try again.";
    loseOverlay.classList.add("active");
  }
}

// UI Buttons
document.getElementById("btnStart").addEventListener("click", () => {
  startOverlay.classList.remove("active");
  gameStarted = true;
});

document.getElementById("btnRestart").addEventListener("click", () => {
  loadPhase(currentPhaseIndex);
});

document.getElementById("btnReplay").addEventListener("click", () => {
  loadPhase(currentPhaseIndex);
});

document.getElementById("btnRetryLose").addEventListener("click", () => {
  loadPhase(currentPhaseIndex);
});

document.getElementById("btnOpenMapFromLose").addEventListener("click", () => {
  loseOverlay.classList.remove("active");
  mapOverlay.classList.add("active");
});

btnNextPhase.addEventListener("click", () => {
  if (currentPhaseIndex < PHASES.length - 1) {
    loadPhase(currentPhaseIndex + 1);
  }
});

btnSound.addEventListener("click", () => {
  saveData.soundEnabled = !saveData.soundEnabled;
  btnSound.textContent = `Sound: ${saveData.soundEnabled ? "On" : "Off"}`;
  writeSave();
});

btnPause.addEventListener("click", () => {
  if (!gameStarted || phaseComplete || phaseFailed) return;
  isPaused = !isPaused;
  btnPause.textContent = isPaused ? "Resume" : "Pause";
});

document.getElementById("btnMap").addEventListener("click", () => {
  renderPhasesMenu();
  mapOverlay.classList.add("active");
});

document.getElementById("btnOpenMapFromComplete").addEventListener("click", () => {
  completeOverlay.classList.remove("active");
  mapOverlay.classList.add("active");
});

document.getElementById("btnCloseMap").addEventListener("click", () => {
  mapOverlay.classList.remove("active");
});

document.querySelectorAll(".level-col li[data-phase]").forEach((li) => {
  li.addEventListener("click", () => {
    const idx = Number(li.dataset.phase);
    loadPhase(idx);
    mapOverlay.classList.remove("active");
    startOverlay.classList.remove("active");
    gameStarted = true;
  });
});

function sampleTrail(t) {
  const scaled = t * (trailPoints.length - 1);
  const idx = Math.min(trailPoints.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const a = trailPoints[idx];
  const b = trailPoints[idx + 1];
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
  };
}

function update() {
  time += 0.016;
  if (hurtFlash > 0) hurtFlash -= 0.05;
  if (stoneErrorFlash > 0) stoneErrorFlash -= 0.05;
  if (invulnTimer > 0) invulnTimer -= 0.016;

  for (const vp of victoryParticles) {
    vp.x += vp.vx;
    vp.y += vp.vy;
    vp.vy += 0.08;
    vp.alpha *= 0.98;
  }

  if (!gameStarted || isPaused || phaseComplete || phaseFailed || mapOverlay.classList.contains("active")) return;

  const phase = PHASES[currentPhaseIndex];
  if (phase.timeLimit) {
    phaseTimer -= 0.016;
    timerCountEl.textContent = `${Math.max(0, Math.ceil(phaseTimer))}s`;
    if (phaseTimer <= 0) {
      phaseFailed = true;
      loseReasonEl.textContent = "Time ran out before reaching the Ancient Lantern!";
      loseOverlay.classList.add("active");
      return;
    }
  } else {
    phaseTimer += 0.016;
    timerCountEl.textContent = `${Math.floor(phaseTimer)}s`;
  }

  const moveLeft = keys["ArrowLeft"] || keys["KeyA"];
  const moveRight = keys["ArrowRight"] || keys["KeyD"];
  const jumpPressed = keys["ArrowUp"] || keys["KeyW"] || keys["Space"];

  if (moveLeft) {
    player.vx = -player.speed;
    player.facing = -1;
    hasMoved = true;
  } else if (moveRight) {
    player.vx = player.speed;
    player.facing = 1;
    hasMoved = true;
  } else {
    player.vx *= 0.78;
  }

  if (jumpPressed && player.onGround) {
    player.vy = player.jumpForce;
    player.onGround = false;
    hasJumped = true;
  }

  player.vy += GRAVITY;
  player.x += player.vx;
  player.y += player.vy;

  if (player.x < 10) player.x = 10;
  if (player.x + player.w > WORLD_WIDTH - 20) player.x = WORLD_WIDTH - 20 - player.w;

  // Platform collisions
  player.onGround = false;
  for (const p of phase.platforms) {
    if (p.unlockedByStones && !stonesSolved) continue;
    if (p.revealedByLight && !lightFound) continue;
    if (
      player.x + player.w > p.x &&
      player.x < p.x + p.w &&
      player.vy >= 0 &&
      player.y + player.h >= p.y &&
      player.y + player.h <= p.y + 22 + player.vy
    ) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
      player.safeX = player.x;
      player.safeY = player.y;
    }
  }

  // Fall safety
  if (player.y > GROUND_Y + 220) {
    player.x = Math.max(120, player.safeX - 60);
    player.y = player.safeY - 40;
    player.vy = 0;
  }

  // Obstacle collisions (Phase 3 brambles)
  for (const obs of phase.obstacles) {
    if (
      player.x + player.w - 4 > obs.x &&
      player.x + 4 < obs.x + obs.w &&
      player.y + player.h > obs.y &&
      player.y < obs.y + obs.h
    ) {
      hurtFlash = 1;
      player.x = Math.max(80, player.x - 90);
      player.vy = -7;
    }
  }

  // Moving Vines collisions (Phase 5)
  for (const v of phase.movingVines || []) {
    const vy = v.baseY + Math.sin(time * v.speed + v.phase) * v.range;
    if (
      player.x + player.w - 4 > v.x - 8 &&
      player.x + 4 < v.x + 8 &&
      player.y + player.h > vy &&
      player.y < vy + 70
    ) {
      hurtFlash = 1;
      player.x = Math.max(80, player.x - 95);
      player.vy = -6;
    }
  }

  // Whispering Stones & Magical Symbols interaction (Phases 4 & 6)
  const eDown = keys["KeyE"] || keys["Enter"];
  if (eDown && !eKeyWasDown) {
    if (activeStones.length > 0 && !stonesSolved) {
      for (const s of activeStones) {
        const dist = Math.hypot(player.x + player.w / 2 - s.x, player.y + player.h / 2 - s.y);
        if (dist < 56 && !s.activated) {
          if (s.order === nextStoneOrder) {
            s.activated = true;
            nextStoneOrder++;
            if (nextStoneOrder > activeStones.length) {
              stonesSolved = true;
            }
          } else {
            stoneErrorFlash = 1;
            nextStoneOrder = 1;
            activeStones.forEach((st) => (st.activated = false));
          }
          break;
        }
      }
    }
    for (const sym of activeSymbols) {
      const dist = Math.hypot(player.x + player.w / 2 - sym.x, player.y + player.h / 2 - sym.y);
      if (dist < 56 && !sym.activated) {
        sym.activated = true;
        break;
      }
    }
    for (const m of activeMirrors) {
      const dist = Math.hypot(player.x + player.w / 2 - m.x, player.y + player.h / 2 - m.y);
      if (dist < 56) {
        m.angleIndex = (m.angleIndex + 1) % 4;
        break;
      }
    }
  }
  eKeyWasDown = eDown;

  // Check Mirror Reflection beam alignment (Phase 10)
  if (phase.targetCrystal && activeMirrors.length > 0) {
    crystalActivated = activeMirrors.every((m) => m.angleIndex === m.targetAngle);
  }

  // Hidden Light Source discovery (Phase 8)
  if (phase.lightSource && !lightFound) {
    const dist = Math.hypot(
      player.x + player.w / 2 - phase.lightSource.x,
      player.y + player.h / 2 - phase.lightSource.y
    );
    if (dist < 40) {
      lightFound = true;
    }
  }

  // Rotating Tree Roots collision (Phase 9)
  for (const r of phase.rotatingRoots || []) {
    const angle = time * r.speed + r.phase;
    const tipX = r.x + Math.cos(angle) * r.len;
    const tipY = r.y + Math.sin(angle) * r.len;
    const distToTip = Math.hypot(player.x + player.w / 2 - tipX, player.y + player.h / 2 - tipY);
    if (distToTip < 28) {
      hurtFlash = 1;
      player.x = Math.max(80, player.x - 95);
      player.vy = -7;
    }
  }

  // Shadow Creatures patrol & collision (Phase 7)
  for (const sh of activeShadows) {
    sh.x += sh.speed * sh.dir;
    if (sh.x <= sh.minX || sh.x >= sh.maxX) sh.dir *= -1;
    if (
      player.x + player.w - 4 > sh.x - 16 &&
      player.x + 4 < sh.x + 16 &&
      player.y + player.h > sh.y &&
      player.y < sh.y + 38
    ) {
      hurtFlash = 1;
      player.x = Math.max(80, player.x - 100);
      player.vy = -7;
    }
  }

  // Collectibles
  let collectedCount = 0;
  for (const item of activeItems) {
    if (!item.collected) {
      const dx = player.x + player.w / 2 - item.x;
      const dy = player.y + player.h / 2 - item.y;
      if (Math.hypot(dx, dy) < 34) {
        item.collected = true;
        score += 100;
        scoreCountEl.textContent = score;
      }
    }
    if (item.collected) collectedCount++;
  }
  sparkCountEl.textContent = collectedCount;

  // Guide updates
  if (phase.guideMode === "wisp") {
    const target = wispWaypoints[wisp.waypointIndex];
    const distToPlayer = Math.hypot(player.x - wisp.x, player.y - wisp.y);
    if (distToPlayer < 210 && wisp.waypointIndex < wispWaypoints.length - 1) {
      wisp.waypointIndex++;
    }
    const bobY = Math.sin(time * 3) * 8;
    wisp.x += (target.x - wisp.x) * 0.04;
    wisp.y += (target.y + bobY - wisp.y) * 0.04;
    wisp.trail.push({ x: wisp.x, y: wisp.y, alpha: 1 });
    if (wisp.trail.length > 18) wisp.trail.shift();
    for (const t of wisp.trail) t.alpha *= 0.9;
  } else if (phase.guideMode === "fireflyTrail") {
    for (const f of trailFireflies) {
      f.t = (f.t + f.speed * 0.016) % 1;
    }
  }

  // Lantern goal
  const lantern = phase.lantern;
  const symbolsUnlocked = activeSymbols.length === 0 || activeSymbols.every((s) => s.activated);
  const lanternUnlocked =
    (!phase.requireAllItems || collectedCount === activeItems.length) &&
    symbolsUnlocked &&
    crystalActivated;
  if (
    lanternUnlocked &&
    player.x + player.w > lantern.x - 10 &&
    player.x < lantern.x + lantern.w + 10 &&
    player.y + player.h > lantern.y
  ) {
    phaseComplete = true;
    score += 250;
    scoreCountEl.textContent = score;
    if (!saveData.completedPhases.includes(phase.id)) {
      saveData.completedPhases.push(phase.id);
    }
    if (phase.id < 20 && saveData.highestUnlockedPhase < phase.id + 1) {
      saveData.highestUnlockedPhase = phase.id + 1;
    }
    saveData.bestScores[phase.id] = Math.max(saveData.bestScores[phase.id] || 0, score);
    writeSave();
    renderPhasesMenu();
    if (phase.isFinalShrine) {
      for (let i = 0; i < 80; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2 + Math.random() * 6;
        victoryParticles.push({
          x: lantern.x + lantern.w / 2,
          y: lantern.y + 30,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 2,
          alpha: 1,
        });
      }
    }
    completeEyebrowEl.textContent = `Phase ${phase.id} Complete`;
    completeHeadingEl.textContent = phase.completeTitle;
    completeStatsEl.textContent = `You gathered ${collectedCount} of ${activeItems.length} ${phase.itemLabel} · Score: ${score}`;
    btnNextPhase.style.display = currentPhaseIndex < PHASES.length - 1 ? "inline-block" : "none";
    completeOverlay.classList.add("active");
  }
}

function draw() {
  const phase = PHASES[currentPhaseIndex];

  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, "#040b0e");
  skyGrad.addColorStop(0.6, "#0b1d22");
  skyGrad.addColorStop(1, "#102a2e");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  const camX = Math.max(0, Math.min(WORLD_WIDTH - width, player.x - width * 0.35));
  const camY = Math.max(0, GROUND_Y + 120 - height);

  ctx.save();
  ctx.translate(-camX, -camY);

  // Parallax trees
  for (const tree of bgTrees) {
    const parallax = tree.layer === 0 ? 0.35 : 0.65;
    const tx = tree.x + camX * (1 - parallax);
    ctx.fillStyle = tree.layer === 0 ? "rgba(8, 22, 26, 0.7)" : "rgba(12, 32, 36, 0.85)";
    ctx.fillRect(tx, GROUND_Y - tree.h + 40, tree.w, tree.h);
  }

  // Platforms
  for (const p of phase.platforms) {
    if ((p.unlockedByStones && !stonesSolved) || (p.revealedByLight && !lightFound)) {
      ctx.strokeStyle = "rgba(110, 243, 214, 0.15)";
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.setLineDash([]);
      continue;
    }
    if (p.barrier) {
      ctx.fillStyle = "#2b1d19";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#4d352d";
      ctx.fillRect(p.x, p.y, p.w, 6);
      continue;
    }
    if (p.celestialIndex !== undefined) {
      const activeIdx = Math.floor(time * 1.4) % 5;
      const isLit = p.celestialIndex === activeIdx;
      ctx.fillStyle = isLit ? "rgba(110, 243, 214, 0.9)" : "rgba(15, 42, 46, 0.35)";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      continue;
    }
    ctx.fillStyle = p.hiddenRoute || p.unlockedByStones || p.revealedByLight ? "rgba(15, 42, 46, 0.85)" : "#0b1b1e";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = p.hiddenRoute || p.unlockedByStones || p.revealedByLight ? "#35b89e" : "#1f5a52";
    ctx.fillRect(p.x, p.y, p.w, 8);
  }

  // Hidden Light Source (Phase 8)
  if (phase.lightSource && !lightFound) {
    const ls = phase.lightSource;
    const pulse = Math.sin(time * 4) * 5;
    const lsGlow = ctx.createRadialGradient(ls.x, ls.y, 4, ls.x, ls.y, 40 + pulse);
    lsGlow.addColorStop(0, "rgba(255, 245, 190, 0.95)");
    lsGlow.addColorStop(1, "rgba(255, 212, 121, 0)");
    ctx.fillStyle = lsGlow;
    ctx.beginPath();
    ctx.arc(ls.x, ls.y, 40 + pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rotating Tree Roots (Phase 9)
  for (const r of phase.rotatingRoots || []) {
    const angle = time * r.speed + r.phase;
    const tipX = r.x + Math.cos(angle) * r.len;
    const tipY = r.y + Math.sin(angle) * r.len;
    ctx.strokeStyle = "#3b261d";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = "#ff6b6b";
    ctx.beginPath();
    ctx.arc(tipX, tipY, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Whispering Stones (Phase 4)
  for (const s of activeStones) {
    const glowColor = stoneErrorFlash > 0.2
      ? "rgba(255, 107, 107, 0.7)"
      : s.activated
      ? "rgba(110, 243, 214, 0.85)"
      : "rgba(255, 212, 121, 0.45)";
    const sGlow = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 36);
    sGlow.addColorStop(0, glowColor);
    sGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sGlow;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = s.activated ? "#6ef3d6" : "#263f44";
    ctx.beginPath();
    ctx.roundRect(s.x - 16, s.y - 22, 32, 44, 8);
    ctx.fill();

    ctx.fillStyle = s.activated ? "#041418" : "#ffd479";
    ctx.font = "700 15px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(s.order), s.x, s.y + 5);

    const dist = Math.hypot(player.x + player.w / 2 - s.x, player.y + player.h / 2 - s.y);
    if (dist < 56 && !s.activated) {
      ctx.fillStyle = "#e8f7f3";
      ctx.font = "600 12px Segoe UI, sans-serif";
      ctx.fillText("Press E to activate", s.x, s.y - 32);
    }
  }

  // Moving Magical Vines (Phase 5)
  for (const v of phase.movingVines || []) {
    const vy = v.baseY + Math.sin(time * v.speed + v.phase) * v.range;
    ctx.strokeStyle = "#2d7a5e";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(v.x, 0);
    ctx.lineTo(v.x, vy + 70);
    ctx.stroke();

    ctx.fillStyle = "#ff7a90";
    ctx.beginPath();
    ctx.arc(v.x, vy + 70, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Obstacles (Thorny Brambles)
  for (const obs of phase.obstacles) {
    ctx.fillStyle = "#5a1e2e";
    ctx.beginPath();
    const spikes = Math.floor(obs.w / 14);
    for (let i = 0; i < spikes; i++) {
      const sx = obs.x + i * 14;
      ctx.moveTo(sx, obs.y + obs.h);
      ctx.lineTo(sx + 7, obs.y);
      ctx.lineTo(sx + 14, obs.y + obs.h);
    }
    ctx.fill();
  }

  // Ambient fireflies
  for (const f of fireflies) {
    const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + f.phase));
    ctx.fillStyle = `rgba(110, 243, 214, ${alpha})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y + Math.sin(time + f.phase) * 6, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Collectibles (Sparks or Crystals)
  for (const item of activeItems) {
    if (item.collected) continue;
    const pulse = Math.sin(time * 4 + item.x) * 3;
    if (phase.itemType === "crystal") {
      const glow = ctx.createRadialGradient(item.x, item.y, 2, item.x, item.y, 24 + pulse);
      glow.addColorStop(0, "rgba(130, 220, 255, 0.9)");
      glow.addColorStop(1, "rgba(130, 220, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(item.x, item.y, 24 + pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#9ef5ff";
      ctx.beginPath();
      ctx.moveTo(item.x, item.y - 11);
      ctx.lineTo(item.x + 8, item.y);
      ctx.lineTo(item.x, item.y + 11);
      ctx.lineTo(item.x - 8, item.y);
      ctx.closePath();
      ctx.fill();
    } else {
      const glow = ctx.createRadialGradient(item.x, item.y, 2, item.x, item.y, 20 + pulse);
      glow.addColorStop(0, "rgba(255, 212, 121, 0.95)");
      glow.addColorStop(1, "rgba(255, 212, 121, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(item.x, item.y, 20 + pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff4d2";
      ctx.beginPath();
      ctx.arc(item.x, item.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Magical Symbols (Phase 6)
  for (const sym of activeSymbols) {
    const sGlow = ctx.createRadialGradient(sym.x, sym.y, 4, sym.x, sym.y, 34);
    sGlow.addColorStop(0, sym.activated ? "rgba(110, 243, 214, 0.85)" : "rgba(255, 212, 121, 0.5)");
    sGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sGlow;
    ctx.beginPath();
    ctx.arc(sym.x, sym.y, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = sym.activated ? "#6ef3d6" : "#ffd479";
    ctx.font = "700 24px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(sym.glyph, sym.x, sym.y + 8);

    const dist = Math.hypot(player.x + player.w / 2 - sym.x, player.y + player.h / 2 - sym.y);
    if (dist < 56 && !sym.activated) {
      ctx.fillStyle = "#e8f7f3";
      ctx.font = "600 12px Segoe UI, sans-serif";
      ctx.fillText("Press E to activate", sym.x, sym.y - 24);
    }
  }

  // Shadow Creatures (Phase 7)
  for (const sh of activeShadows) {
    ctx.fillStyle = "#08060c";
    ctx.beginPath();
    ctx.roundRect(sh.x - 16, sh.y, 32, 38, 12);
    ctx.fill();

    ctx.fillStyle = "#ff4d6d";
    const eyeX = sh.dir > 0 ? sh.x + 4 : sh.x - 10;
    ctx.fillRect(eyeX, sh.y + 12, 5, 5);
  }

  // Pursuing Phantom (Phase 12)
  if (activePhantom) {
    const pGlow = ctx.createRadialGradient(activePhantom.x, activePhantom.y + 24, 4, activePhantom.x, activePhantom.y + 24, 42);
    pGlow.addColorStop(0, "rgba(190, 80, 255, 0.6)");
    pGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = pGlow;
    ctx.beginPath();
    ctx.arc(activePhantom.x, activePhantom.y + 24, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1c0b2b";
    ctx.beginPath();
    ctx.roundRect(activePhantom.x - 18, activePhantom.y, 36, 54, 14);
    ctx.fill();
    ctx.fillStyle = "#ff9ef5";
    ctx.fillRect(activePhantom.x + 4, activePhantom.y + 14, 6, 6);
  }

  // Golden Victory Explosion Particles (Phase 20)
  for (const vp of victoryParticles) {
    ctx.fillStyle = `rgba(255, 212, 121, ${vp.alpha})`;
    ctx.beginPath();
    ctx.arc(vp.x, vp.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mirror Reflection (Phase 10)
  if (phase.emitter && activeMirrors.length > 0) {
    const em = phase.emitter;
    const m0 = activeMirrors[0];
    const m1 = activeMirrors[1];

    ctx.strokeStyle = "rgba(158, 245, 255, 0.75)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(em.x, em.y);
    ctx.lineTo(m0.x, m0.y);
    if (m0.angleIndex === m0.targetAngle) {
      ctx.lineTo(m1.x, m1.y);
      if (m1.angleIndex === m1.targetAngle && phase.targetCrystal) {
        ctx.lineTo(phase.targetCrystal.x, phase.targetCrystal.y);
      }
    }
    ctx.stroke();

    // Emitter orb
    ctx.fillStyle = "#9ef5ff";
    ctx.beginPath();
    ctx.arc(em.x, em.y, 10, 0, Math.PI * 2);
    ctx.fill();

    // Mirrors
    for (const m of activeMirrors) {
      const ang = (m.angleIndex * Math.PI) / 4;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(ang);
      ctx.fillStyle = m.angleIndex === m.targetAngle ? "#6ef3d6" : "#ffd479";
      ctx.fillRect(-18, -4, 36, 8);
      ctx.restore();

      const dist = Math.hypot(player.x + player.w / 2 - m.x, player.y + player.h / 2 - m.y);
      if (dist < 56) {
        ctx.fillStyle = "#e8f7f3";
        ctx.font = "600 12px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Press E to rotate", m.x, m.y - 26);
      }
    }

    // Target Hidden Crystal
    if (phase.targetCrystal) {
      const tc = phase.targetCrystal;
      ctx.fillStyle = crystalActivated ? "#6ef3d6" : "#3a5559";
      ctx.beginPath();
      ctx.moveTo(tc.x, tc.y - 16);
      ctx.lineTo(tc.x + 12, tc.y);
      ctx.lineTo(tc.x, tc.y + 16);
      ctx.lineTo(tc.x - 12, tc.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Ancient Lantern / Forest Gate
  const lantern = phase.lantern;
  const collectedCount = activeItems.filter((i) => i.collected).length;
  const symbolsUnlocked = activeSymbols.length === 0 || activeSymbols.every((s) => s.activated);
  const lanternUnlocked =
    (!phase.requireAllItems || collectedCount === activeItems.length) &&
    symbolsUnlocked &&
    crystalActivated;

  if (lanternUnlocked) {
    const lGlow = ctx.createRadialGradient(
      lantern.x + lantern.w / 2,
      lantern.y + 24,
      6,
      lantern.x + lantern.w / 2,
      lantern.y + 24,
      80
    );
    lGlow.addColorStop(0, "rgba(110, 243, 214, 0.5)");
    lGlow.addColorStop(1, "rgba(110, 243, 214, 0)");
    ctx.fillStyle = lGlow;
    ctx.beginPath();
    ctx.arc(lantern.x + lantern.w / 2, lantern.y + 24, 80, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#18383d";
  ctx.fillRect(lantern.x + 14, lantern.y + 30, 16, 46);
  ctx.fillStyle = lanternUnlocked ? "#6ef3d6" : "#3a5559";
  ctx.fillRect(lantern.x + 8, lantern.y + 6, 28, 28);

  if (!lanternUnlocked) {
    ctx.font = "600 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255, 212, 121, 0.9)";
    if (!symbolsUnlocked) {
      const rem = activeSymbols.filter((s) => !s.activated).length;
      ctx.fillText(`Activate ${rem} more symbol(s)`, lantern.x + 22, lantern.y - 12);
    } else if (!crystalActivated) {
      ctx.fillText("Align mirrors to activate crystal", lantern.x + 22, lantern.y - 12);
    } else {
      ctx.fillText(`Collect ${activeItems.length - collectedCount} more crystal(s)`, lantern.x + 22, lantern.y - 12);
    }
  }

  // Phase 1 Wisp or Phase 2 Firefly Trail
  if (phase.guideMode === "wisp") {
    for (const t of wisp.trail) {
      ctx.fillStyle = `rgba(110, 243, 214, ${t.alpha * 0.35})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 6 * t.alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    const wispGlow = ctx.createRadialGradient(wisp.x, wisp.y, 2, wisp.x, wisp.y, 38);
    wispGlow.addColorStop(0, "rgba(255, 248, 210, 0.95)");
    wispGlow.addColorStop(0.4, "rgba(110, 243, 214, 0.55)");
    wispGlow.addColorStop(1, "rgba(110, 243, 214, 0)");
    ctx.fillStyle = wispGlow;
    ctx.beginPath();
    ctx.arc(wisp.x, wisp.y, 38, 0, Math.PI * 2);
    ctx.fill();
  } else if (phase.guideMode === "fireflyTrail") {
    for (const f of trailFireflies) {
      const pos = sampleTrail(f.t);
      const fy = pos.y + Math.sin(time * 4 + f.offset) * 8;
      const glow = ctx.createRadialGradient(pos.x, fy, 1, pos.x, fy, 18);
      glow.addColorStop(0, "rgba(255, 238, 150, 0.95)");
      glow.addColorStop(1, "rgba(110, 243, 214, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(pos.x, fy, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Player
  ctx.fillStyle = hurtFlash > 0.2 ? "#ff9b9b" : "#d8f5ee";
  ctx.beginPath();
  ctx.roundRect(player.x, player.y, player.w, player.h, 10);
  ctx.fill();

  ctx.fillStyle = "#061418";
  const eyeOffset = player.facing > 0 ? 16 : 6;
  ctx.fillRect(player.x + eyeOffset, player.y + 12, 4, 5);

  // Tutorial Prompts (Phase 1)
  if (phase.id === 1) {
    ctx.font = "600 14px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    if (!hasMoved) {
      ctx.fillStyle = "rgba(232, 247, 243, 0.9)";
      ctx.fillText("Use A / D or ← / → to move", player.x + 14, player.y - 24);
    } else if (!hasJumped && player.x > 520) {
      ctx.fillStyle = "rgba(255, 212, 121, 0.95)";
      ctx.fillText("Press W, ↑, or Space to jump", player.x + 14, player.y - 24);
    }
  }

  ctx.restore();

  // Darkness overlay (Phase 8 before finding the hidden light source)
  if (phase.darkness && !lightFound) {
    const px = player.x + player.w / 2 - camX;
    const py = player.y + player.h / 2 - camY;
    const darkGrad = ctx.createRadialGradient(px, py, 60, px, py, 210);
    darkGrad.addColorStop(0, "rgba(4, 8, 12, 0)");
    darkGrad.addColorStop(1, "rgba(4, 8, 12, 0.94)");
    ctx.fillStyle = darkGrad;
    ctx.fillRect(0, 0, width, height);
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

loadPhase(0);
loop();
