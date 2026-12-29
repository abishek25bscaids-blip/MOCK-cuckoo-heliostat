"use strict";

/**
 * Cuckoo Heliostat — Phase 2: Main Menu
 * Preserves the DPR-aware HTML5 Canvas and requestAnimationFrame loop from Phase 1,
 * adding an animated celestial-heliostat menu backdrop and full screen navigation:
 * Main Menu, Instructions, Exit confirmation/fallback, and Play mode.
 */

const appEl = document.querySelector(".app");
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// HUD elements
const gameHud = document.getElementById("gameHud");
const gameHint = document.getElementById("gameHint");
const fpsReadout = document.getElementById("fpsReadout");
const sizeReadout = document.getElementById("sizeReadout");
const statusDot = document.getElementById("statusDot");
const toggleLoopBtn = document.getElementById("toggleLoopBtn");
const menuReturnBtn = document.getElementById("menuReturnBtn");

// Screen / modal overlays
const mainMenu = document.getElementById("mainMenu");
const instructionsPanel = document.getElementById("instructionsPanel");
const exitModal = document.getElementById("exitModal");
const exitScreen = document.getElementById("exitScreen");

// Menu buttons
const playBtn = document.getElementById("playBtn");
const instructionsBtn = document.getElementById("instructionsBtn");
const exitBtn = document.getElementById("exitBtn");
const closeInstructionsBtn = document.getElementById("closeInstructionsBtn");
const instructionsPlayBtn = document.getElementById("instructionsPlayBtn");
const instructionsBackBtn = document.getElementById("instructionsBackBtn");
const confirmExitBtn = document.getElementById("confirmExitBtn");
const cancelExitBtn = document.getElementById("cancelExitBtn");
const returnFromExitBtn = document.getElementById("returnFromExitBtn");

const MAX_DELTA_SECONDS = 0.05;
const STAR_COUNT = 64;

const state = {
  screen: "menu", // "menu" | "playing" | "exited"
  modal: null,    // null | "instructions" | "exit"
  width: 0,
  height: 0,
  dpr: 1,
  running: true,
  lastTime: 0,
  elapsed: 0,
  rafId: null,
  fps: 0,
  frameCount: 0,
  fpsTimer: 0,
  stars: [],
  orb: {
    x: 0,
    y: 0,
    vx: 190,
    vy: 145,
    radius: 22,
  },
};

function seedStars() {
  state.stars = Array.from({ length: STAR_COUNT }, (_, i) => {
    const angle = (i * 137.508 * Math.PI) / 180;
    const radiusFactor = Math.sqrt((i + 1) / STAR_COUNT);
    return {
      nx: 0.5 + Math.cos(angle) * radiusFactor * 0.49,
      ny: 0.5 + Math.sin(angle) * radiusFactor * 0.49,
      size: 0.9 + (i % 4) * 0.55,
      twinkleSpeed: 0.8 + (i % 5) * 0.45,
      phase: i * 0.7,
      hue: i % 3 === 0 ? "gold" : "cyan",
    };
  });
}

function syncUI() {
  appEl.dataset.screen = state.screen;

  const isMenu = state.screen === "menu";
  const isPlaying = state.screen === "playing";
  const isExited = state.screen === "exited";

  mainMenu.hidden = !isMenu || state.modal !== null;
  instructionsPanel.hidden = !(isMenu && state.modal === "instructions");
  exitModal.hidden = !(isMenu && state.modal === "exit");
  exitScreen.hidden = !isExited;

  gameHud.hidden = !isPlaying;
  gameHint.hidden = !isPlaying;

  toggleLoopBtn.textContent = state.running ? "Pause" : "Resume";
  statusDot.classList.toggle("paused", !state.running);
}

function showScreen(nextScreen) {
  state.screen = nextScreen;
  state.modal = null;

  if (nextScreen === "playing") {
    // Always start/resume the game loop fresh when entering Play mode
    state.lastTime = 0;
    state.frameCount = 0;
    state.fpsTimer = 0;
    setRunning(true);
  } else if (nextScreen === "menu") {
    // Keep live animated menu backdrop running
    if (!state.running) {
      setRunning(true);
    }
  } else if (nextScreen === "exited") {
    setRunning(false);
  }

  syncUI();
  render();
}

function openModal(modalName) {
  if (state.screen !== "menu") return;
  state.modal = modalName;
  syncUI();

  if (modalName === "instructions") {
    closeInstructionsBtn.focus();
  } else if (modalName === "exit") {
    cancelExitBtn.focus();
  }
}

function closeModal() {
  const prev = state.modal;
  state.modal = null;
  syncUI();

  if (prev === "instructions") {
    instructionsBtn.focus();
  } else if (prev === "exit") {
    exitBtn.focus();
  }
}

function handleExitConfirm() {
  // Attempt to close the tab; browsers usually block this unless script-opened
  window.close();
  // Always provide a clean fallback screen if the tab stays open
  showScreen("exited");
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  state.width = Math.max(1, Math.floor(rect.width));
  state.height = Math.max(1, Math.floor(rect.height));
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

  if (state.orb.x === 0 && state.orb.y === 0) {
    state.orb.x = state.width / 2;
    state.orb.y = state.height / 2;
  } else {
    state.orb.x = Math.min(
      Math.max(state.orb.radius, state.orb.x),
      Math.max(state.orb.radius, state.width - state.orb.radius)
    );
    state.orb.y = Math.min(
      Math.max(state.orb.radius, state.orb.y),
      Math.max(state.orb.radius, state.height - state.orb.radius)
    );
  }

  sizeReadout.textContent = `Canvas: ${state.width} x ${state.height}`;
  render();
}

function update(dt) {
  state.elapsed += dt;

  if (state.screen === "playing") {
    const { orb } = state;
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;

    if (orb.x - orb.radius <= 0) {
      orb.x = orb.radius;
      orb.vx = Math.abs(orb.vx);
    } else if (orb.x + orb.radius >= state.width) {
      orb.x = Math.max(orb.radius, state.width - orb.radius);
      orb.vx = -Math.abs(orb.vx);
    }

    if (orb.y - orb.radius <= 0) {
      orb.y = orb.radius;
      orb.vy = Math.abs(orb.vy);
    } else if (orb.y + orb.radius >= state.height) {
      orb.y = Math.max(orb.radius, state.height - orb.radius);
      orb.vy = -Math.abs(orb.vy);
    }
  }
}

function drawGrid(spacing = 56, alpha = 0.06) {
  ctx.save();
  ctx.strokeStyle = `rgba(148, 163, 184, ${alpha})`;
  ctx.lineWidth = 1;
  ctx.beginPath();

  for (let x = spacing; x < state.width; x += spacing) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, state.height);
  }

  for (let y = spacing; y < state.height; y += spacing) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(state.width, y + 0.5);
  }

  ctx.stroke();
  ctx.restore();
}

function drawStarfield() {
  for (const star of state.stars) {
    const x = star.nx * state.width;
    const y = star.ny * state.height;
    const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(state.elapsed * star.twinkleSpeed + star.phase));
    ctx.fillStyle =
      star.hue === "gold"
        ? `rgba(253, 230, 138, ${alpha.toFixed(3)})`
        : `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderMenuBackdrop() {
  const cx = state.width / 2;
  const cy = state.height / 2;
  const baseRadius = Math.min(state.width, state.height) * 0.42;

  drawGrid(64, 0.045);
  drawStarfield();

  // Warm solar corona behind the menu card
  const pulse = 1 + Math.sin(state.elapsed * 1.1) * 0.06;
  const corona = ctx.createRadialGradient(
    cx,
    cy,
    baseRadius * 0.12,
    cx,
    cy,
    baseRadius * 1.45 * pulse
  );
  corona.addColorStop(0, "rgba(251, 191, 36, 0.20)");
  corona.addColorStop(0.45, "rgba(56, 189, 248, 0.08)");
  corona.addColorStop(1, "rgba(7, 11, 23, 0)");

  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(cx, cy, baseRadius * 1.45 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Rotating heliostat clockwork rings
  ctx.save();
  ctx.translate(cx, cy);

  // Outer dashed celestial ring
  ctx.save();
  ctx.rotate(state.elapsed * 0.08);
  ctx.strokeStyle = "rgba(251, 191, 36, 0.20)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, baseRadius * 1.05, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle rotating solar light rays
  const rayCount = 8;
  for (let i = 0; i < rayCount; i++) {
    const angle = state.elapsed * 0.05 + (i * Math.PI * 2) / rayCount;
    const x1 = Math.cos(angle) * baseRadius * 0.55;
    const y1 = Math.sin(angle) * baseRadius * 0.55;
    const x2 = Math.cos(angle) * baseRadius * 1.18;
    const y2 = Math.sin(angle) * baseRadius * 1.18;

    const rayGrad = ctx.createLinearGradient(x1, y1, x2, y2);
    rayGrad.addColorStop(0, "rgba(253, 230, 138, 0.14)");
    rayGrad.addColorStop(1, "rgba(253, 230, 138, 0)");

    ctx.strokeStyle = rayGrad;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Orbiting heliostat mirror nodes
  ctx.save();
  ctx.rotate(-state.elapsed * 0.14);
  const innerRadius = baseRadius * 0.82;
  ctx.strokeStyle = "rgba(56, 189, 248, 0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, innerRadius, 0, Math.PI * 2);
  ctx.stroke();

  const nodeCount = 6;
  for (let i = 0; i < nodeCount; i++) {
    const angle = (i * Math.PI * 2) / nodeCount;
    const nx = Math.cos(angle) * innerRadius;
    const ny = Math.sin(angle) * innerRadius;
    ctx.fillStyle = i % 2 === 0 ? "rgba(251, 191, 36, 0.65)" : "rgba(56, 189, 248, 0.65)";
    ctx.beginPath();
    ctx.arc(nx, ny, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

function renderGameplay() {
  drawGrid(48, 0.08);
  drawStarfield();

  const { orb } = state;
  const pulse = 1 + Math.sin(state.elapsed * 4) * 0.08;
  const glowRadius = orb.radius * 2.5 * pulse;

  const glow = ctx.createRadialGradient(
    orb.x,
    orb.y,
    orb.radius * 0.2,
    orb.x,
    orb.y,
    glowRadius
  );
  glow.addColorStop(0, "rgba(251, 191, 36, 0.72)");
  glow.addColorStop(0.5, "rgba(56, 189, 248, 0.28)");
  glow.addColorStop(1, "rgba(56, 189, 248, 0)");

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
  ctx.font = "500 14px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    state.running
      ? "Game loop active — ready for Phase 3"
      : "Game paused",
    state.width / 2,
    state.height / 2
  );
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, state.width, state.height);

  if (state.screen === "playing") {
    renderGameplay();
  } else {
    renderMenuBackdrop();
  }
}

function frame(timestamp) {
  if (!state.running) return;

  if (state.lastTime === 0) {
    state.lastTime = timestamp;
  }

  const rawDt = (timestamp - state.lastTime) / 1000;
  const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_SECONDS);
  state.lastTime = timestamp;

  state.frameCount += 1;
  state.fpsTimer += rawDt;
  if (state.fpsTimer >= 0.5) {
    state.fps = Math.round(state.frameCount / state.fpsTimer);
    fpsReadout.textContent = `FPS: ${state.fps}`;
    state.frameCount = 0;
    state.fpsTimer = 0;
  }

  update(dt);
  render();

  state.rafId = requestAnimationFrame(frame);
}

function setRunning(shouldRun) {
  if (state.running === shouldRun) {
    syncUI();
    return;
  }
  state.running = shouldRun;
  syncUI();

  if (shouldRun) {
    state.lastTime = 0;
    state.frameCount = 0;
    state.fpsTimer = 0;
    state.rafId = requestAnimationFrame(frame);
  } else {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    fpsReadout.textContent = "FPS: 0";
    render();
  }
}

function toggleLoop() {
  if (state.screen !== "playing") return;
  setRunning(!state.running);
}

function bindEvents() {
  window.addEventListener("resize", resizeCanvas);

  // Main menu controls
  playBtn.addEventListener("click", () => showScreen("playing"));
  instructionsBtn.addEventListener("click", () => openModal("instructions"));
  exitBtn.addEventListener("click", () => openModal("exit"));

  // Instructions modal controls
  closeInstructionsBtn.addEventListener("click", closeModal);
  instructionsBackBtn.addEventListener("click", closeModal);
  instructionsPlayBtn.addEventListener("click", () => showScreen("playing"));
  instructionsPanel.addEventListener("click", (event) => {
    if (event.target === instructionsPanel) closeModal();
  });

  // Exit modal & fallback screen controls
  cancelExitBtn.addEventListener("click", closeModal);
  confirmExitBtn.addEventListener("click", handleExitConfirm);
  exitModal.addEventListener("click", (event) => {
    if (event.target === exitModal) closeModal();
  });
  returnFromExitBtn.addEventListener("click", () => showScreen("menu"));

  // In-game HUD controls
  toggleLoopBtn.addEventListener("click", toggleLoop);
  menuReturnBtn.addEventListener("click", () => showScreen("menu"));

  // Keyboard shortcuts
  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape") {
      if (state.screen === "menu" && state.modal !== null) {
        event.preventDefault();
        closeModal();
      } else if (state.screen === "playing") {
        event.preventDefault();
        showScreen("menu");
      }
      return;
    }

    if (event.code === "Space" && state.screen === "playing" && event.target === document.body) {
      event.preventDefault();
      toggleLoop();
    }
  });
}

function init() {
  seedStars();
  syncUI();
  resizeCanvas();
  bindEvents();
  state.rafId = requestAnimationFrame(frame);
}

init();
