// Game loop and wiring: canvas setup, the ?shot= deterministic scenes, the
// live loop (input -> world -> render), and the title / pause / restart keys.
import { VIEW } from './config.js';
import { Input } from './input.js';
import { PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE, createWorld, resetMatch, stepWorld } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, drawGame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const world = createWorld(shotName ? seed : (Date.now() % 2147483647));
window.__world = world; // debug/testing handle: lets a play-test read the match state
const input = new Input(canvas);
const status = document.getElementById('status');

let screen = SCREEN_TITLE;
let paused = false;
let lastTime = performance.now();

function setStatus(text) {
  if (status) status.textContent = text;
}

function startMatch() {
  resetMatch(world);
  world.phase = PHASE_PLAY;
  screen = SCREEN_PLAY;
  paused = false;
  world.sound.ensure();
  world.sound.playWhistle();
  setStatus('Match started. Crimson Falcons versus Azure Sharks.');
}

// Deterministic screenshot mode: stage the scene once and draw the frozen
// frame; the clock and confetti never advance, so the render reproduces.
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  drawGame(ctx, world, screen, false);
  setStatus(`Stadium Strikers screenshot scene: ${shotName}.`);
} else {
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' && (world.phase === PHASE_TITLE || screen === SCREEN_TITLE)) {
      startMatch();
    } else if (event.code === 'KeyP' && world.phase === PHASE_PLAY) {
      paused = !paused;
    } else if (event.code === 'KeyR' && world.phase === PHASE_FULLTIME) {
      startMatch();
    }
  });
  canvas.addEventListener('mousedown', () => world.sound.ensure());
  // Offscreen pause (M-08): a hidden tab never burns CPU on the match loop.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.phase === PHASE_PLAY && !paused) {
      paused = true;
      setStatus('Match paused — tab hidden. Press P to resume.');
    }
  });

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!paused) {
      if (world.phase === PHASE_PLAY || world.phase === 'goal') stepWorld(world, input, dt);
      if (world.phase === PHASE_PLAY) screen = SCREEN_PLAY;
      else if (world.phase === 'goal') screen = SCREEN_GOAL;
      else if (world.phase === PHASE_FULLTIME) screen = SCREEN_OVER;
      else if (world.phase === PHASE_TITLE) screen = SCREEN_TITLE;
    }
    drawGame(ctx, world, screen, paused);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  drawGame(ctx, world, SCREEN_TITLE, false);
  requestAnimationFrame(frame);
}
