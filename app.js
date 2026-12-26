import {
  COORDS,
  applyMove,
  createEmptyBoard,
  evaluateBoard,
  pickRandomLegalMove,
} from "./engine.js";

const STORAGE_KEY = "oxo_tictactoe_scores_v1";

const state = {
  mode: "1p", // "1p" | "2p"
  humanSide: "X", // "X" | "O" (used in 1p mode)
  board: createEmptyBoard(),
  turn: "X",
  result: { status: "playing", winner: null, line: null },
  history: [],
  isBotThinking: false,
  botTimerId: null,
  soundEnabled: true,
  scores: loadScores(),
};

// DOM references
const boardEl = document.getElementById("board");
const statusBannerEl = document.getElementById("status-banner");
const statusTextEl = document.getElementById("status-text");
const winLineEl = document.getElementById("win-line");
const mode1pBtn = document.getElementById("mode-1p");
const mode2pBtn = document.getElementById("mode-2p");
const sidePickerEl = document.getElementById("side-picker");
const sideXBtn = document.getElementById("side-x");
const sideOBtn = document.getElementById("side-o");
const newRoundBtn = document.getElementById("new-round-btn");
const resetScoresBtn = document.getElementById("reset-scores-btn");
const soundToggleBtn = document.getElementById("sound-toggle");
const soundLabelEl = document.getElementById("sound-label");
const scoreXEl = document.getElementById("score-x");
const scoreDrawEl = document.getElementById("score-draw");
const scoreOEl = document.getElementById("score-o");
const labelXEl = document.getElementById("label-x");
const labelOEl = document.getElementById("label-o");
const streakBadgeEl = document.getElementById("streak-badge");
const moveLogEl = document.getElementById("move-log");
const moveCountEl = document.getElementById("move-count");
const confettiCanvas = document.getElementById("confetti-canvas");
const confettiCtx = confettiCanvas.getContext("2d");

let audioCtx = null;
let confettiParticles = [];
let confettiAnimId = null;

function loadScores() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        X: Number(parsed.X) || 0,
        O: Number(parsed.O) || 0,
        draw: Number(parsed.draw) || 0,
        streakWinner: parsed.streakWinner || null,
        streakCount: Number(parsed.streakCount) || 0,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { X: 0, O: 0, draw: 0, streakWinner: null, streakCount: 0 };
}

function saveScores() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.scores));
  } catch {
    // Ignore storage errors
  }
}

function getBotSide() {
  return state.humanSide === "X" ? "O" : "X";
}

function isBotTurn() {
  return (
    state.mode === "1p" &&
    state.result.status === "playing" &&
    state.turn === getBotSide()
  );
}

/* Web Audio API Sound Effects */
function ensureAudio() {
  if (!state.soundEnabled) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, type = "sine", gainPeak = 0.12, delay = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playMoveSound(mark) {
  if (mark === "X") {
    playTone(520, 0.09, "triangle", 0.11);
    playTone(740, 0.07, "sine", 0.06, 0.02);
  } else {
    playTone(390, 0.11, "sine", 0.12);
    playTone(585, 0.08, "triangle", 0.05, 0.02);
  }
}

function playWinSound() {
  playTone(523.25, 0.16, "triangle", 0.11, 0);
  playTone(659.25, 0.16, "triangle", 0.11, 0.08);
  playTone(783.99, 0.28, "triangle", 0.12, 0.16);
  playTone(1046.5, 0.36, "sine", 0.09, 0.24);
}

function playDrawSound() {
  playTone(310, 0.16, "sine", 0.09, 0);
  playTone(260, 0.22, "sine", 0.09, 0.12);
}

/* Confetti Particle Burst */
function resizeCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}

function triggerConfetti(winner) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  resizeCanvas();
  const colors =
    winner === "X"
      ? ["#ff5a36", "#ff8b6b", "#ffd166", "#ffffff"]
      : ["#2dd4bf", "#5eead4", "#38bdf8", "#ffffff"];

  const originX = window.innerWidth / 2;
  const originY = Math.min(window.innerHeight * 0.42, 360);

  for (let i = 0; i < 65; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 3 + Math.random() * 8;
    confettiParticles.push({
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 3.5,
      size: 4 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.25,
    });
  }

  if (!confettiAnimId) {
    confettiAnimId = requestAnimationFrame(stepConfetti);
  }
}

function stepConfetti() {
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  confettiParticles = confettiParticles.filter((p) => p.alpha > 0.02);

  for (const p of confettiParticles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.22;
    p.vx *= 0.99;
    p.rot += p.vrot;
    p.alpha -= 0.014;

    confettiCtx.save();
    confettiCtx.globalAlpha = Math.max(0, p.alpha);
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate(p.rot);
    confettiCtx.fillStyle = p.color;
    confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
    confettiCtx.restore();
  }

  if (confettiParticles.length > 0) {
    confettiAnimId = requestAnimationFrame(stepConfetti);
  } else {
    confettiAnimId = null;
  }
}

/* SVG Mark Builder */
function createMarkSvg(mark) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("class", "mark-svg");
  svg.setAttribute("aria-hidden", "true");

  if (mark === "X") {
    const l1 = document.createElementNS(ns, "line");
    l1.setAttribute("x1", "20");
    l1.setAttribute("y1", "20");
    l1.setAttribute("x2", "80");
    l1.setAttribute("y2", "80");
    l1.setAttribute("class", "stroke-x line-1");

    const l2 = document.createElementNS(ns, "line");
    l2.setAttribute("x1", "80");
    l2.setAttribute("y1", "20");
    l2.setAttribute("x2", "20");
    l2.setAttribute("y2", "80");
    l2.setAttribute("class", "stroke-x line-2");

    svg.append(l1, l2);
  } else {
    const circle = document.createElementNS(ns, "circle");
    circle.setAttribute("cx", "50");
    circle.setAttribute("cy", "50");
    circle.setAttribute("r", "31");
    circle.setAttribute("class", "stroke-o");
    svg.append(circle);
  }
  return svg;
}

/* Win Strike Line Geometry (300x300 viewBox matching 3x3 grid centers) */
function cellCenter(index) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return {
    x: col * 100 + 50,
    y: row * 100 + 50,
  };
}

function updateWinLine() {
  if (state.result.status !== "win" || !state.result.line) {
    winLineEl.classList.remove("visible", "win-x", "win-o");
    return;
  }
  const [startIdx, , endIdx] = state.result.line;
  const start = cellCenter(startIdx);
  const end = cellCenter(endIdx);
  const length = Math.hypot(end.x - start.x, end.y - start.y);

  winLineEl.setAttribute("x1", String(start.x));
  winLineEl.setAttribute("y1", String(start.y));
  winLineEl.setAttribute("x2", String(end.x));
  winLineEl.setAttribute("y2", String(end.y));
  winLineEl.style.strokeDasharray = String(Math.ceil(length) + 10);
  winLineEl.classList.remove("win-x", "win-o");
  winLineEl.classList.add("visible", state.result.winner === "X" ? "win-x" : "win-o");
}

/* Rendering */
function buildBoardDom() {
  boardEl.innerHTML = "";
  for (let i = 0; i < 9; i += 1) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cell";
    btn.dataset.index = String(i);
    btn.setAttribute("role", "gridcell");
    btn.setAttribute("aria-label", `Tile ${COORDS[i]}, empty`);

    const coord = document.createElement("span");
    coord.className = "cell-coord";
    coord.textContent = COORDS[i];

    const key = document.createElement("span");
    key.className = "cell-key";
    key.textContent = String(i + 1);

    btn.append(coord, key);
    btn.addEventListener("click", () => handleCellSelect(i));
    boardEl.append(btn);
  }
}

function renderBoard() {
  const cells = boardEl.querySelectorAll(".cell");
  const isOver = state.result.status !== "playing";
  const winSet = new Set(state.result.line || []);

  cells.forEach((cell, i) => {
    const value = state.board[i];
    const hasSvg = cell.querySelector(".mark-svg");

    if (value && !hasSvg) {
      cell.append(createMarkSvg(value));
    } else if (!value && hasSvg) {
      hasSvg.remove();
    }

    cell.classList.toggle("filled", Boolean(value));
    cell.classList.toggle("mark-x-cell", value === "X");
    cell.classList.toggle("mark-o-cell", value === "O");
    cell.classList.toggle("win-cell", winSet.has(i));
    cell.classList.toggle("dimmed", state.result.status === "win" && !winSet.has(i));

    cell.disabled = Boolean(value) || isOver || state.isBotThinking;
    cell.dataset.ghost = !value && !isOver && !state.isBotThinking ? state.turn : "";
    cell.setAttribute(
      "aria-label",
      value ? `Tile ${COORDS[i]}, marked ${value}` : `Tile ${COORDS[i]}, empty`
    );
  });

  updateWinLine();
}

function renderStatus() {
  document.body.dataset.turn =
    state.result.status === "win" ? state.result.winner : state.turn;

  statusBannerEl.classList.remove("thinking", "win-x", "win-o", "draw");

  if (state.result.status === "win") {
    const w = state.result.winner;
    statusBannerEl.classList.add(w === "X" ? "win-x" : "win-o");
    if (state.mode === "1p") {
      statusTextEl.textContent =
        w === state.humanSide
          ? `Victory! You (${w}) win the round.`
          : `Random Bot (${w}) wins the round.`;
    } else {
      statusTextEl.textContent = `Player ${w} wins the round!`;
    }
    return;
  }

  if (state.result.status === "draw") {
    statusBannerEl.classList.add("draw");
    statusTextEl.textContent = "Stalemate — round ends in a draw.";
    return;
  }

  if (state.isBotThinking) {
    statusBannerEl.classList.add("thinking");
    statusTextEl.textContent = `Random Bot (${getBotSide()}) is choosing a move...`;
    return;
  }

  if (state.mode === "1p") {
    statusTextEl.textContent = `Your turn — place ${state.humanSide}`;
  } else {
    statusTextEl.textContent = `Player ${state.turn}'s turn`;
  }
}

function renderScores() {
  if (state.mode === "1p") {
    labelXEl.textContent = state.humanSide === "X" ? "X (You)" : "X (Bot)";
    labelOEl.textContent = state.humanSide === "O" ? "O (You)" : "O (Bot)";
  } else {
    labelXEl.textContent = "Player X";
    labelOEl.textContent = "Player O";
  }

  scoreXEl.textContent = String(state.scores.X);
  scoreDrawEl.textContent = String(state.scores.draw);
  scoreOEl.textContent = String(state.scores.O);

  if (state.scores.streakCount >= 2 && state.scores.streakWinner) {
    streakBadgeEl.hidden = false;
    streakBadgeEl.textContent = `${state.scores.streakWinner} Streak ×${state.scores.streakCount}`;
  } else {
    streakBadgeEl.hidden = true;
  }
}

function renderMoveLog() {
  moveCountEl.textContent = `${state.history.length} / 9`;
  moveLogEl.innerHTML = "";

  if (state.history.length === 0) {
    const empty = document.createElement("li");
    empty.className = "log-empty";
    empty.textContent = "No moves yet. Select any tile or press 1–9.";
    moveLogEl.append(empty);
    return;
  }

  state.history.forEach((entry, idx) => {
    const li = document.createElement("li");
    li.className = "log-item";

    const left = document.createElement("span");
    left.className = "log-left";

    const step = document.createElement("span");
    step.className = "log-step";
    step.textContent = `#${idx + 1}`;

    const mark = document.createElement("span");
    mark.className = `log-mark ${entry.player}`;
    mark.textContent = entry.player;

    const coord = document.createElement("span");
    coord.textContent = `→ ${COORDS[entry.index]}`;

    left.append(step, mark, coord);

    const tag = document.createElement("span");
    tag.className = "log-tag";
    tag.textContent = entry.actor;

    li.append(left, tag);
    moveLogEl.append(li);
  });

  moveLogEl.scrollTop = moveLogEl.scrollHeight;
}

function renderControls() {
  mode1pBtn.classList.toggle("active", state.mode === "1p");
  mode2pBtn.classList.toggle("active", state.mode === "2p");
  sidePickerEl.hidden = state.mode !== "1p";
  sideXBtn.classList.toggle("active", state.humanSide === "X");
  sideOBtn.classList.toggle("active", state.humanSide === "O");
}

function renderAll() {
  renderControls();
  renderBoard();
  renderStatus();
  renderScores();
  renderMoveLog();
}

/* Game Flow */
function cancelBotMove() {
  if (state.botTimerId !== null) {
    clearTimeout(state.botTimerId);
    state.botTimerId = null;
  }
  state.isBotThinking = false;
}

function commitMove(index, actor) {
  const nextBoard = applyMove(state.board, index, state.turn);
  if (!nextBoard) return false;

  const movedPlayer = state.turn;
  state.board = nextBoard;
  state.history.push({ index, player: movedPlayer, actor });
  playMoveSound(movedPlayer);

  const evaluation = evaluateBoard(state.board);
  state.result = evaluation;

  if (evaluation.status === "win") {
    state.scores[evaluation.winner] += 1;
    if (state.scores.streakWinner === evaluation.winner) {
      state.scores.streakCount += 1;
    } else {
      state.scores.streakWinner = evaluation.winner;
      state.scores.streakCount = 1;
    }
    saveScores();
    playWinSound();
    triggerConfetti(evaluation.winner);
  } else if (evaluation.status === "draw") {
    state.scores.draw += 1;
    state.scores.streakWinner = null;
    state.scores.streakCount = 0;
    saveScores();
    playDrawSound();
  } else {
    state.turn = movedPlayer === "X" ? "O" : "X";
  }

  renderAll();
  return true;
}

function scheduleBotMoveIfNeeded() {
  if (!isBotTurn()) return;

  state.isBotThinking = true;
  renderBoard();
  renderStatus();

  const delayMs = 300 + Math.floor(Math.random() * 180);
  state.botTimerId = setTimeout(() => {
    state.botTimerId = null;
    state.isBotThinking = false;
    if (!isBotTurn()) {
      renderAll();
      return;
    }
    const move = pickRandomLegalMove(state.board);
    if (move !== null) {
      commitMove(move, "Bot");
    }
  }, delayMs);
}

function handleCellSelect(index) {
  if (state.result.status !== "playing" || state.isBotThinking) return;
  if (isBotTurn()) return;

  const actor = state.mode === "1p" ? "You" : `P${state.turn === "X" ? "1" : "2"}`;
  const ok = commitMove(index, actor);
  if (ok) {
    scheduleBotMoveIfNeeded();
  }
}

function startNewRound() {
  cancelBotMove();
  state.board = createEmptyBoard();
  state.turn = "X";
  state.result = { status: "playing", winner: null, line: null };
  state.history = [];
  renderAll();
  scheduleBotMoveIfNeeded();
}

function setMode(nextMode) {
  if (state.mode === nextMode) return;
  state.mode = nextMode;
  startNewRound();
}

function setHumanSide(side) {
  if (state.humanSide === side) return;
  state.humanSide = side;
  startNewRound();
}

function resetScores() {
  state.scores = { X: 0, O: 0, draw: 0, streakWinner: null, streakCount: 0 };
  saveScores();
  renderScores();
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
  soundLabelEl.textContent = state.soundEnabled ? "SFX On" : "SFX Off";
  if (state.soundEnabled) {
    playTone(620, 0.06, "sine", 0.08);
  }
}

/* Event Wiring */
mode1pBtn.addEventListener("click", () => setMode("1p"));
mode2pBtn.addEventListener("click", () => setMode("2p"));
sideXBtn.addEventListener("click", () => setHumanSide("X"));
sideOBtn.addEventListener("click", () => setHumanSide("O"));
newRoundBtn.addEventListener("click", startNewRound);
resetScoresBtn.addEventListener("click", resetScores);
soundToggleBtn.addEventListener("click", toggleSound);

window.addEventListener("resize", resizeCanvas);

window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();

  if (key >= "1" && key <= "9") {
    event.preventDefault();
    handleCellSelect(Number(key) - 1);
  } else if (key === "r") {
    event.preventDefault();
    startNewRound();
  } else if (key === "m") {
    event.preventDefault();
    toggleSound();
  }
});

/* Bootstrap */
resizeCanvas();
buildBoardDom();
renderAll();
scheduleBotMoveIfNeeded();
