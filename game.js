const COLS = 10;
const ROWS = 20;
const BLOCK = 40;

const COLORS = {
  I: "#3c9ec2",
  O: "#d4a83b",
  T: "#8e63b8",
  S: "#4ca66b",
  Z: "#c95353",
  J: "#4b72b8",
  L: "#d6773c"
};

const SHAPES = {
  I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
  O: [[1,1],[1,1]],
  T: [[0,1,0],[1,1,1],[0,0,0]],
  S: [[0,1,1],[1,1,0],[0,0,0]],
  Z: [[1,1,0],[0,1,1],[0,0,0]],
  J: [[1,0,0],[1,1,1],[0,0,0]],
  L: [[0,0,1],[1,1,1],[0,0,0]]
};

const LINE_POINTS = [0, 10, 25, 45, 80];

const boardCanvas = document.getElementById("board");
const ctx = boardCanvas.getContext("2d");
const nextCanvas = document.getElementById("nextCanvas");
const nextCtx = nextCanvas.getContext("2d");
const holdCanvas = document.getElementById("holdCanvas");
const holdCtx = holdCanvas.getContext("2d");
const boardFrame = document.getElementById("boardFrame");
const floatingLayer = document.getElementById("floatingLayer");

const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("highScore");
const levelEl = document.getElementById("level");
const linesEl = document.getElementById("lines");
const timePlayedEl = document.getElementById("timePlayed");
const timeUnitEl = document.getElementById("timeUnit");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const pauseLabel = document.getElementById("pauseLabel");
const restartBtn = document.getElementById("restartBtn");

const vfxToggle = document.getElementById("vfxToggle");
const sfxToggle = document.getElementById("sfxToggle");
const themeToggle = document.getElementById("themeToggle");

const legalBtn = document.getElementById("legalBtn");
const legalModal = document.getElementById("legalModal");
const closeLegalBtn = document.getElementById("closeLegalBtn");

let board = createBoard();
let bag = [];
let nextQueue = [];
let holdType = null;
let canHold = true;
let current = null;

let score = 0;
let highScore = 0;
let level = 1;
let lines = 0;
let combo = 0;
let totalPlaySeconds = 0;
let timeUnit = "auto";
let playTimeSaveAcc = 0;

let gameState = "idle";
let lastTime = 0;
let dropCounter = 0;
let rafId = null;

let vfxEnabled = true;
let sfxEnabled = false;
let theme = "dark";

let particles = [];
let flashRows = [];
let lockPulse = null;
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioCtor();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

function playTone(freq, duration, type = "triangle", gainVal = 0.06, slideTo = null) {
  if (!sfxEnabled) return;
  ensureAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

const sfx = {
  move: () => playTone(210, 0.035, "sine", 0.035),
  rotate: () => playTone(320, 0.05, "triangle", 0.045, 410),
  lock: () => playTone(120, 0.06, "triangle", 0.05, 80),
  drop: () => playTone(160, 0.08, "square", 0.04, 65),
  hold: () => playTone(280, 0.06, "sine", 0.04, 340),
  clear: (count) => {
    const notes = count >= 4 ? [330, 440, 554, 659] : [294, 370, 440];
    notes.forEach((n, idx) => setTimeout(() => playTone(n, 0.11, "triangle", 0.055), idx * 45));
  },
  over: () => playTone(200, 0.35, "sawtooth", 0.04, 80)
};

const hasChromeStorage = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

function loadState() {
  const apply = (data) => {
    highScore = Number(
      (data.blocksfallData && data.blocksfallData.best) ||
      (data.blockfallData && data.blockfallData.best) ||
      data.blockfallBest ||
      0
    );
    totalPlaySeconds = Number(
      (data.blocksfallData && data.blocksfallData.playSeconds) ||
      data.blocksfallPlaySeconds ||
      0
    );
    if (["auto", "s", "m", "h", "d", "w"].includes(data.timeUnit)) {
      timeUnit = data.timeUnit;
    }
    if (typeof data.vfxEnabled === "boolean") vfxEnabled = data.vfxEnabled;
    if (typeof data.sfxEnabled === "boolean") sfxEnabled = data.sfxEnabled;
    if (data.theme === "light" || data.theme === "dark") theme = data.theme;
    highScoreEl.textContent = highScore;
    if (timeUnitEl) timeUnitEl.value = timeUnit;
    renderTimePlayed();
    syncSettingUI();
  };

  if (hasChromeStorage) {
    chrome.storage.local.get(["blocksfallData", "blockfallData", "blockfallBest", "blocksfallPlaySeconds", "timeUnit", "vfxEnabled", "sfxEnabled", "theme"], apply);
  } else {
    try {
      apply({
        blocksfallData: JSON.parse(localStorage.getItem("blocksfallData") || "{}"),
        timeUnit: localStorage.getItem("timeUnit") || "auto",
        vfxEnabled: localStorage.getItem("vfxEnabled") !== "false",
        sfxEnabled: localStorage.getItem("sfxEnabled") === "true",
        theme: localStorage.getItem("theme") || "dark"
      });
    } catch {
      syncSettingUI();
    }
  }
}

function saveGameData() {
  const payload = { version: 2, best: highScore, playSeconds: Math.floor(totalPlaySeconds) };
  if (hasChromeStorage) {
    chrome.storage.local.set({ blocksfallData: payload, blocksfallPlaySeconds: Math.floor(totalPlaySeconds) });
  } else {
    localStorage.setItem("blocksfallData", JSON.stringify(payload));
  }
}

function saveBestScore(val) {
  highScore = val;
  saveGameData();
}

function formatPlayTime(sec, unit) {
  const s = Math.max(0, sec);
  switch (unit) {
    case "s": return `${Math.floor(s).toLocaleString()}s`;
    case "m": return `${(s / 60).toFixed(2)}m`;
    case "h": return `${(s / 3600).toFixed(2)}h`;
    case "d": return `${(s / 86400).toFixed(3)}d`;
    case "w": return `${(s / 604800).toFixed(4)}w`;
    default: {
      const whole = Math.floor(s);
      const d = Math.floor(whole / 86400);
      const h = Math.floor((whole % 86400) / 3600);
      const m = Math.floor((whole % 3600) / 60);
      const rem = whole % 60;
      const parts = [];
      if (d > 0) parts.push(`${d}d`);
      if (h > 0 || d > 0) parts.push(`${h}h`);
      if (m > 0 || h > 0 || d > 0) parts.push(`${m}m`);
      parts.push(`${rem}s`);
      return parts.join(" ");
    }
  }
}

function renderTimePlayed() {
  if (!timePlayedEl) return;
  timePlayedEl.textContent = formatPlayTime(totalPlaySeconds, timeUnit);
}

function saveSetting(key, val) {
  if (hasChromeStorage) chrome.storage.local.set({ [key]: val });
  else localStorage.setItem(key, String(val));
}

function syncSettingUI() {
  document.documentElement.setAttribute("data-theme", theme);
  vfxToggle.classList.toggle("active", vfxEnabled);
  vfxToggle.setAttribute("aria-pressed", String(vfxEnabled));
  sfxToggle.classList.toggle("active", sfxEnabled);
  sfxToggle.setAttribute("aria-pressed", String(sfxEnabled));
}

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function shuffleBag() {
  const list = ["I", "O", "T", "S", "Z", "J", "L"];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function drawFromBag() {
  if (bag.length === 0) bag = shuffleBag();
  return bag.pop();
}

function fillQueue() {
  while (nextQueue.length < 3) nextQueue.push(drawFromBag());
}

function createPiece(type) {
  const matrix = SHAPES[type].map((row) => [...row]);
  return {
    type,
    matrix,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: type === "I" ? -1 : 0
  };
}

function rotateMatrix(matrix, dir = 1) {
  const n = matrix.length;
  const out = Array.from({ length: n }, () => Array(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (dir > 0) out[c][n - 1 - r] = matrix[r][c];
      else out[n - 1 - c][r] = matrix[r][c];
    }
  }
  return out;
}

function collides(piece, ox = 0, oy = 0, matrix = piece.matrix) {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const nx = piece.x + c + ox;
      const ny = piece.y + r + oy;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function spawnParticles(row, colors) {
  if (!vfxEnabled) return;
  for (let c = 0; c < COLS; c++) {
    const color = colors[c] || "#e06d3b";
    for (let i = 0; i < 3; i++) {
      particles.push({
        x: c * BLOCK + BLOCK / 2 + (Math.random() - 0.5) * 14,
        y: row * BLOCK + BLOCK / 2,
        vx: (Math.random() - 0.5) * 140,
        vy: -40 - Math.random() * 110,
        size: 3 + Math.random() * 3,
        color,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65
      });
    }
  }
}

function showFloatingText(text, row) {
  if (!vfxEnabled) return;
  const el = document.createElement("div");
  el.className = "float-text";
  el.textContent = text;
  el.style.top = `${Math.max(20, row * BLOCK)}px`;
  floatingLayer.appendChild(el);
  setTimeout(() => el.remove(), 720);
}

function triggerShake() {
  if (!vfxEnabled) return;
  boardFrame.classList.remove("shake");
  void boardFrame.offsetWidth;
  boardFrame.classList.add("shake");
}

function mergePiece() {
  const lockedCells = [];
  for (let r = 0; r < current.matrix.length; r++) {
    for (let c = 0; c < current.matrix[r].length; c++) {
      if (!current.matrix[r][c]) continue;
      const y = current.y + r;
      const x = current.x + c;
      if (y < 0) {
        triggerGameOver();
        return;
      }
      board[y][x] = current.type;
      lockedCells.push({ x, y });
    }
  }
  if (vfxEnabled && lockedCells.length > 0) {
    lockPulse = { cells: lockedCells, timer: 0.14 };
  }
}

function clearLines() {
  const fullRows = [];
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every((cell) => cell !== null)) fullRows.push(r);
  }
  if (fullRows.length === 0) {
    combo = 0;
    return;
  }

  combo++;
  const topRow = Math.min(...fullRows);

  fullRows.forEach((r) => {
    spawnParticles(r, board[r].map((t) => COLORS[t]));
    if (vfxEnabled) flashRows.push({ row: r, timer: 0.18 });
  });

  fullRows.sort((a, b) => a - b);
  for (const r of fullRows) {
    board.splice(r, 1);
    board.unshift(Array(COLS).fill(null));
  }

  const count = fullRows.length;
  const levelBonus = 1 + (level - 1) * 0.25;
  const comboBonus = combo > 1 ? Math.min(12, (combo - 1) * 3) : 0;
  const gained = Math.round(LINE_POINTS[count] * levelBonus) + comboBonus;

  lines += count;
  score += gained;
  level = Math.floor(lines / 10) + 1;
  updateHud();
  sfx.clear(count);

  const label = count === 4 ? `QUAD +${gained}` : `+${gained}`;
  showFloatingText(combo > 1 ? `${label} (x${combo})` : label, topRow);
  if (count >= 4) triggerShake();
}

function spawnNextPiece() {
  fillQueue();
  const nextType = nextQueue.shift();
  fillQueue();
  current = createPiece(nextType);
  canHold = true;
  if (collides(current)) triggerGameOver();
  drawPreviews();
}

function lockPiece(fromHardDrop = false) {
  mergePiece();
  if (gameState !== "playing") return;
  if (fromHardDrop) {
    sfx.drop();
    triggerShake();
  } else {
    sfx.lock();
  }
  clearLines();
  spawnNextPiece();
}

function move(dx) {
  if (!collides(current, dx, 0)) {
    current.x += dx;
    sfx.move();
  }
}

function softDrop() {
  if (!collides(current, 0, 1)) current.y += 1;
  else lockPiece(false);
  dropCounter = 0;
}

function hardDrop() {
  let dropped = 0;
  while (!collides(current, 0, 1)) {
    current.y += 1;
    dropped++;
  }
  if (dropped >= 6) score += 1;
  updateHud();
  lockPiece(true);
  dropCounter = 0;
}

function rotate(dir = 1) {
  const rotated = rotateMatrix(current.matrix, dir);
  const kicks = [0, -1, 1, -2, 2];
  for (const offset of kicks) {
    if (!collides(current, offset, 0, rotated)) {
      current.matrix = rotated;
      current.x += offset;
      sfx.rotate();
      return;
    }
  }
}

function holdPiece() {
  if (!canHold) return;
  const activeType = current.type;
  if (holdType === null) {
    holdType = activeType;
    spawnNextPiece();
  } else {
    const swap = holdType;
    holdType = activeType;
    current = createPiece(swap);
  }
  canHold = false;
  sfx.hold();
  drawPreviews();
}

function getGhostY() {
  let y = current.y;
  while (!collides({ ...current, y }, 0, 1)) y++;
  return y;
}

function getDropInterval() {
  return Math.max(95, 880 - (level - 1) * 70);
}

function updateHud() {
  scoreEl.textContent = score;
  levelEl.textContent = level;
  linesEl.textContent = lines;
  if (score > highScore) {
    highScore = score;
    highScoreEl.textContent = highScore;
    saveBestScore(highScore);
  }
}

function drawCell(context, x, y, color, size = BLOCK, alpha = 1) {
  context.save();
  context.globalAlpha = alpha;
  const px = x * size;
  const py = y * size;
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  context.fillStyle = "rgba(255,255,255,0.16)";
  context.fillRect(px + 1, py + 1, size - 2, Math.max(2, size * 0.12));
  context.restore();
}

function drawBoard(dt) {
  const styles = getComputedStyle(document.documentElement);
  const bg = styles.getPropertyValue("--board-bg").trim() || "#151513";
  const grid = styles.getPropertyValue("--grid").trim() || "#1e1e1b";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, boardCanvas.height);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(boardCanvas.width, r * BLOCK);
    ctx.stroke();
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c]) drawCell(ctx, c, r, COLORS[board[r][c]]);
    }
  }

  if (lockPulse && lockPulse.timer > 0) {
    const a = lockPulse.timer / 0.14;
    ctx.fillStyle = `rgba(255,255,255,${a * 0.28})`;
    for (const cell of lockPulse.cells) {
      ctx.fillRect(cell.x * BLOCK + 1, cell.y * BLOCK + 1, BLOCK - 2, BLOCK - 2);
    }
    lockPulse.timer -= dt;
  }

  if (current) {
    const ghostY = getGhostY();
    for (let r = 0; r < current.matrix.length; r++) {
      for (let c = 0; c < current.matrix[r].length; c++) {
        if (!current.matrix[r][c]) continue;
        if (ghostY + r >= 0) drawCell(ctx, current.x + c, ghostY + r, COLORS[current.type], BLOCK, 0.2);
        if (current.y + r >= 0) drawCell(ctx, current.x + c, current.y + r, COLORS[current.type], BLOCK, 1);
      }
    }
  }

  if (flashRows.length > 0) {
    for (let i = flashRows.length - 1; i >= 0; i--) {
      const f = flashRows[i];
      ctx.fillStyle = `rgba(255,255,255,${(f.timer / 0.18) * 0.45})`;
      ctx.fillRect(0, f.row * BLOCK, boardCanvas.width, BLOCK);
      f.timer -= dt;
      if (f.timer <= 0) flashRows.splice(i, 1);
    }
  }

  if (particles.length > 0) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
      ctx.restore();
    }
  }
}

function drawMiniPiece(context, type, cx, cy, size = 26) {
  if (!type) return;
  const matrix = SHAPES[type];
  const sx = cx - (matrix[0].length * size) / 2;
  const sy = cy - (matrix.length * size) / 2;
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const px = sx + c * size;
      const py = sy + r * size;
      context.fillStyle = COLORS[type];
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      context.fillStyle = "rgba(255,255,255,0.16)";
      context.fillRect(px + 1, py + 1, size - 2, 3);
    }
  }
}

function drawPreviews() {
  holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
  if (holdType) drawMiniPiece(holdCtx, holdType, holdCanvas.width / 2, holdCanvas.height / 2 + 6, 26);
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  nextQueue.forEach((type, i) => drawMiniPiece(nextCtx, type, nextCanvas.width / 2, 58 + i * 108, 26));
}

function startGame() {
  board = createBoard();
  bag = [];
  nextQueue = [];
  holdType = null;
  canHold = true;
  score = 0;
  level = 1;
  lines = 0;
  combo = 0;
  dropCounter = 0;
  particles = [];
  flashRows = [];
  lockPulse = null;
  gameState = "playing";
  updateHud();
  fillQueue();
  spawnNextPiece();
  overlay.classList.add("hidden");
  pauseLabel.textContent = "Pause";
  lastTime = performance.now();
  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(loop);
}

function togglePause() {
  if (gameState === "playing") {
    saveGameData();
    gameState = "paused";
    overlayTitle.textContent = "Paused";
    overlayText.textContent = "Press P or Resume to continue.";
    startBtn.textContent = "Resume";
    overlay.classList.remove("hidden");
    pauseLabel.textContent = "Resume";
  } else if (gameState === "paused") {
    gameState = "playing";
    overlay.classList.add("hidden");
    pauseLabel.textContent = "Pause";
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }
}

function triggerGameOver() {
  saveGameData();
  gameState = "gameover";
  sfx.over();
  overlayTitle.textContent = "Game Over";
  overlayText.textContent = `Score: ${score} · Best: ${highScore}`;
  startBtn.textContent = "Play Again";
  overlay.classList.remove("hidden");
}

function loop(time) {
  if (gameState !== "playing") return;
  const dt = Math.min(0.05, (time - lastTime) / 1000);
  lastTime = time;
  totalPlaySeconds += dt;
  playTimeSaveAcc += dt;
  renderTimePlayed();
  if (playTimeSaveAcc >= 2) {
    playTimeSaveAcc = 0;
    saveGameData();
  }
  dropCounter += dt * 1000;
  if (dropCounter >= getDropInterval()) {
    if (!collides(current, 0, 1)) current.y += 1;
    else lockPiece(false);
    dropCounter = 0;
  }
  drawBoard(dt);
  rafId = requestAnimationFrame(loop);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !legalModal.classList.contains("hidden")) {
    legalModal.classList.add("hidden");
    return;
  }
  if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", " "].includes(e.key)) {
    e.preventDefault();
  }
  if (e.key === "p" || e.key === "P") {
    if (gameState === "playing" || gameState === "paused") togglePause();
    return;
  }
  if (gameState !== "playing") return;

  switch (e.key) {
    case "ArrowLeft": move(-1); break;
    case "ArrowRight": move(1); break;
    case "ArrowDown": softDrop(); break;
    case "ArrowUp":
    case "x":
    case "X": rotate(1); break;
    case "z":
    case "Z": rotate(-1); break;
    case " ": hardDrop(); break;
    case "c":
    case "C": holdPiece(); break;
  }
});

startBtn.addEventListener("click", () => {
  if (gameState === "paused") togglePause();
  else startGame();
});
pauseBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", startGame);

vfxToggle.addEventListener("click", () => {
  vfxEnabled = !vfxEnabled;
  if (!vfxEnabled) {
    particles = [];
    flashRows = [];
    lockPulse = null;
  }
  saveSetting("vfxEnabled", vfxEnabled);
  syncSettingUI();
});

sfxToggle.addEventListener("click", () => {
  sfxEnabled = !sfxEnabled;
  saveSetting("sfxEnabled", sfxEnabled);
  syncSettingUI();
  if (sfxEnabled) sfx.rotate();
});

themeToggle.addEventListener("click", () => {
  theme = theme === "dark" ? "light" : "dark";
  saveSetting("theme", theme);
  syncSettingUI();
  drawBoard(0);
});

legalBtn.addEventListener("click", () => legalModal.classList.remove("hidden"));
closeLegalBtn.addEventListener("click", () => legalModal.classList.add("hidden"));
legalModal.addEventListener("click", (e) => {
  if (e.target === legalModal) legalModal.classList.add("hidden");
});

if (timeUnitEl) {
  timeUnitEl.addEventListener("change", () => {
    timeUnit = timeUnitEl.value;
    saveSetting("timeUnit", timeUnit);
    renderTimePlayed();
  });
}

window.addEventListener("beforeunload", () => {
  if (gameState === "playing") saveGameData();
});

loadState();
drawBoard(0);
drawPreviews();
