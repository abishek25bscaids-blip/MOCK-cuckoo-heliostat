"use strict";

/**
 * Phase 1: Project Foundation
 * Sets up a DPR-aware HTML5 Canvas and a requestAnimationFrame loop
 * with clamped delta-time updates, pause/resume controls, and FPS tracking.
 */

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const fpsReadout = document.getElementById("fpsReadout");
const sizeReadout = document.getElementById("sizeReadout");
const statusDot = document.getElementById("statusDot");
const toggleLoopBtn = document.getElementById("toggleLoopBtn");

const state = {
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
  // Placeholder entity to visually confirm the update/render loop is active
  orb: {
    x: 0,
    y: 0,
    vx: 190,
    vy: 145,
    radius: 22,
  },
};

const MAX_DELTA_SECONDS = 0.05;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  state.width = Math.max(1, Math.floor(rect.width));
  state.height = Math.max(1, Math.floor(rect.height));
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);

  // Scale drawing operations so coordinates stay in CSS pixels
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

  // Center orb on first layout or clamp inside bounds after resize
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

function drawGrid(spacing = 48) {
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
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

function render() {
  // Clear canvas
  ctx.clearRect(0, 0, state.width, state.height);

  // Subtle background grid for spatial reference
  drawGrid();

  // Animated orb confirming continuous loop execution
  const { orb } = state;
  const pulse = 1 + Math.sin(state.elapsed * 4) * 0.08;
  const glowRadius = orb.radius * 2.4 * pulse;

  const glow = ctx.createRadialGradient(
    orb.x,
    orb.y,
    orb.radius * 0.2,
    orb.x,
    orb.y,
    glowRadius
  );
  glow.addColorStop(0, "rgba(56, 189, 248, 0.65)");
  glow.addColorStop(1, "rgba(56, 189, 248, 0)");

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
  ctx.fill();

  // Center readiness message
  ctx.save();
  ctx.fillStyle = "rgba(226, 232, 240, 0.7)";
  ctx.font = "500 14px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    state.running ? "Canvas loop running" : "Canvas loop paused",
    state.width / 2,
    state.height / 2
  );
  ctx.restore();
}

function frame(timestamp) {
  if (!state.running) return;

  if (state.lastTime === 0) {
    state.lastTime = timestamp;
  }

  const rawDt = (timestamp - state.lastTime) / 1000;
  const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_SECONDS);
  state.lastTime = timestamp;

  // FPS measurement (updates roughly every 0.5 seconds)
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
  if (state.running === shouldRun) return;
  state.running = shouldRun;

  toggleLoopBtn.textContent = shouldRun ? "Pause" : "Resume";
  statusDot.classList.toggle("paused", !shouldRun);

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
  setRunning(!state.running);
}

function init() {
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  toggleLoopBtn.addEventListener("click", toggleLoop);
  window.addEventListener("keydown", (event) => {
    if (event.code === "Space" && event.target === document.body) {
      event.preventDefault();
      toggleLoop();
    }
  });

  state.rafId = requestAnimationFrame(frame);
}

init();
