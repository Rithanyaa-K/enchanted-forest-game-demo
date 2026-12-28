const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const startOverlay = document.getElementById("startOverlay");
const completeOverlay = document.getElementById("completeOverlay");
const mapOverlay = document.getElementById("mapOverlay");
const sparkCountEl = document.getElementById("sparkCount");
const sparkTotalEl = document.getElementById("sparkTotal");
const completeStatsEl = document.getElementById("completeStats");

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

// World constants
const WORLD_WIDTH = 2800;
const GROUND_Y = 520;
const GRAVITY = 0.58;

// Game state
let gameStarted = false;
let phaseComplete = false;
let time = 0;

const player = {
  x: 120,
  y: GROUND_Y - 44,
  w: 28,
  h: 44,
  vx: 0,
  vy: 0,
  speed: 4.4,
  jumpForce: -12.2,
  onGround: false,
  facing: 1,
};

// Platforms in Phase 1: First Spark
const platforms = [
  { x: 0, y: GROUND_Y, w: 720, h: 200 },
  { x: 780, y: GROUND_Y - 35, w: 240, h: 235 },
  { x: 1080, y: GROUND_Y - 85, w: 220, h: 285 },
  { x: 1360, y: GROUND_Y - 35, w: 280, h: 235 },
  { x: 1700, y: GROUND_Y, w: 1100, h: 200 },
  // Gentle elevated mossy bough
  { x: 1920, y: GROUND_Y - 105, w: 200, h: 22 },
];

// Collectible Forest Sparks
let sparks = [];
function initSparks() {
  sparks = [
    { x: 420, y: GROUND_Y - 50, collected: false },
    { x: 900, y: GROUND_Y - 85, collected: false },
    { x: 1190, y: GROUND_Y - 135, collected: false },
    { x: 1500, y: GROUND_Y - 85, collected: false },
    { x: 2020, y: GROUND_Y - 155, collected: false },
  ];
  sparkTotalEl.textContent = sparks.length;
  sparkCountEl.textContent = "0";
}

// The First Spark (guiding magical light)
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

const wisp = {
  x: 240,
  y: GROUND_Y - 90,
  waypointIndex: 0,
  trail: [],
};

// Goal: Ancient Lantern at the end of Phase 1
const lantern = {
  x: 2520,
  y: GROUND_Y - 76,
  w: 44,
  h: 76,
};

// Ambient fireflies & background trees
const fireflies = Array.from({ length: 55 }, () => ({
  x: Math.random() * WORLD_WIDTH,
  y: 120 + Math.random() * 420,
  r: 1.5 + Math.random() * 2.5,
  phase: Math.random() * Math.PI * 2,
  speed: 0.2 + Math.random() * 0.4,
}));

const bgTrees = Array.from({ length: 28 }, (_, i) => ({
  x: i * 115 + Math.random() * 40,
  w: 28 + Math.random() * 36,
  h: 260 + Math.random() * 200,
  layer: i % 2,
}));

function resetPhase() {
  player.x = 120;
  player.y = GROUND_Y - 44;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  hasMoved = false;
  hasJumped = false;
  phaseComplete = false;

  wisp.x = 240;
  wisp.y = GROUND_Y - 90;
  wisp.waypointIndex = 0;
  wisp.trail = [];

  initSparks();
  completeOverlay.classList.remove("active");
}

// UI Buttons
document.getElementById("btnStart").addEventListener("click", () => {
  startOverlay.classList.remove("active");
  gameStarted = true;
});

document.getElementById("btnRestart").addEventListener("click", () => {
  resetPhase();
});

document.getElementById("btnReplay").addEventListener("click", () => {
  resetPhase();
});

document.getElementById("btnMap").addEventListener("click", () => {
  mapOverlay.classList.add("active");
});

document.getElementById("btnOpenMapFromComplete").addEventListener("click", () => {
  completeOverlay.classList.remove("active");
  mapOverlay.classList.add("active");
});

document.getElementById("btnCloseMap").addEventListener("click", () => {
  mapOverlay.classList.remove("active");
});

function update() {
  time += 0.016;
  if (!gameStarted || phaseComplete || mapOverlay.classList.contains("active")) return;

  // Horizontal movement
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

  // Physics
  player.vy += GRAVITY;
  player.x += player.vx;
  player.y += player.vy;

  // World bounds
  if (player.x < 10) player.x = 10;
  if (player.x + player.w > WORLD_WIDTH - 20) player.x = WORLD_WIDTH - 20 - player.w;

  // Platform collisions
  player.onGround = false;
  for (const p of platforms) {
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
    }
  }

  // Fall safety
  if (player.y > GROUND_Y + 220) {
    player.x = Math.max(120, player.x - 120);
    player.y = GROUND_Y - 120;
    player.vy = 0;
  }

  // Collect sparks
  let collectedCount = 0;
  for (const s of sparks) {
    if (!s.collected) {
      const dx = player.x + player.w / 2 - s.x;
      const dy = player.y + player.h / 2 - s.y;
      if (Math.hypot(dx, dy) < 34) {
        s.collected = true;
      }
    }
    if (s.collected) collectedCount++;
  }
  sparkCountEl.textContent = collectedCount;

  // Update First Spark (wisp) — advances when player approaches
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

  // Check Lantern (Phase 1 Goal)
  if (
    player.x + player.w > lantern.x - 10 &&
    player.x < lantern.x + lantern.w + 10 &&
    player.y + player.h > lantern.y
  ) {
    phaseComplete = true;
    completeStatsEl.textContent = `You followed the First Spark to the Ancient Lantern and gathered ${collectedCount} of ${sparks.length} Forest Sparks.`;
    completeOverlay.classList.add("active");
  }
}

function draw() {
  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, "#040b0e");
  skyGrad.addColorStop(0.6, "#0b1d22");
  skyGrad.addColorStop(1, "#102a2e");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Camera
  const camX = Math.max(0, Math.min(WORLD_WIDTH - width, player.x - width * 0.35));
  const camY = Math.max(0, GROUND_Y + 120 - height);

  ctx.save();
  ctx.translate(-camX, -camY);

  // Parallax background trees
  for (const tree of bgTrees) {
    const parallax = tree.layer === 0 ? 0.35 : 0.65;
    const tx = tree.x + camX * (1 - parallax);
    ctx.fillStyle = tree.layer === 0 ? "rgba(8, 22, 26, 0.7)" : "rgba(12, 32, 36, 0.85)";
    ctx.fillRect(tx, GROUND_Y - tree.h + 40, tree.w, tree.h);
  }

  // Platforms (mossy earth)
  for (const p of platforms) {
    ctx.fillStyle = "#0b1b1e";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = "#1f5a52";
    ctx.fillRect(p.x, p.y, p.w, 8);
  }

  // Ambient fireflies
  for (const f of fireflies) {
    const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + f.phase));
    ctx.fillStyle = `rgba(110, 243, 214, ${alpha})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y + Math.sin(time + f.phase) * 6, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Collectible Sparks
  for (const s of sparks) {
    if (s.collected) continue;
    const pulse = Math.sin(time * 4 + s.x) * 3;
    const glow = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 20 + pulse);
    glow.addColorStop(0, "rgba(255, 212, 121, 0.95)");
    glow.addColorStop(1, "rgba(255, 212, 121, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 20 + pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff4d2";
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ancient Lantern (Goal)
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

  ctx.fillStyle = "#18383d";
  ctx.fillRect(lantern.x + 14, lantern.y + 30, 16, 46);
  ctx.fillStyle = "#6ef3d6";
  ctx.fillRect(lantern.x + 8, lantern.y + 6, 28, 28);

  // First Spark (Wisp)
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

  // Player (Forest Spirit)
  const pGlow = ctx.createRadialGradient(
    player.x + player.w / 2,
    player.y + player.h / 2,
    4,
    player.x + player.w / 2,
    player.y + player.h / 2,
    55
  );
  pGlow.addColorStop(0, "rgba(110, 243, 214, 0.25)");
  pGlow.addColorStop(1, "rgba(110, 243, 214, 0)");
  ctx.fillStyle = pGlow;
  ctx.beginPath();
  ctx.arc(player.x + player.w / 2, player.y + player.h / 2, 55, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#d8f5ee";
  ctx.beginPath();
  ctx.roundRect(player.x, player.y, player.w, player.h, 10);
  ctx.fill();

  // Eyes
  ctx.fillStyle = "#061418";
  const eyeOffset = player.facing > 0 ? 16 : 6;
  ctx.fillRect(player.x + eyeOffset, player.y + 12, 4, 5);

  // In-world Tutorial Prompts
  ctx.font = "600 14px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  if (!hasMoved) {
    ctx.fillStyle = "rgba(232, 247, 243, 0.9)";
    ctx.fillText("Use A / D or ← / → to move", player.x + 14, player.y - 24);
  } else if (!hasJumped && player.x > 520) {
    ctx.fillStyle = "rgba(255, 212, 121, 0.95)";
    ctx.fillText("Press W, ↑, or Space to jump", player.x + 14, player.y - 24);
  }

  ctx.restore();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

initSparks();
loop();

