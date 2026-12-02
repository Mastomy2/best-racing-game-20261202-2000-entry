// Boot and game loop. ?seed=N fixes the scenery. ?shot=cover|race|battle|
// finish stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { VIEW } from './config.js';
import { createRace, startRace, stepRace, resolveBumps, PHASE } from './race.js';
import { createRenderer } from './render.js';
import { createInput, readDrive } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function announce(text) {
  if (status) status.textContent = text;
}

let race;
let renderer;

if (shot) {
  race = stageShot(shot, seed);
  renderer = createRenderer(race);
  renderer.draw(ctx);
  renderer.draw(ctx);
  announce(`Coral Coast Circuit screenshot scene ${shot}.`);
  window.__shotReady = true;
} else {
  race = createRace(seed);
  renderer = createRenderer(race);
  const input = createInput();
  input.attach();

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' && race.phase === PHASE.TITLE) startRace(race);
    if (event.code === 'KeyR' && (race.phase === PHASE.FINISHED || race.phase === PHASE.RACING)) {
      const fresh = createRace(seed);
      race.cars = fresh.cars;
      race.player = fresh.player;
      race.phase = PHASE.TITLE;
      race.time = 0;
      race.raceTime = 0;
      race.smoke = [];
      race.skids = [];
      race.message = '';
      race.bestLap = 0;
      race.positions = [0, 1, 2, 3];
    }
    if (event.code === 'KeyP' && race.phase === PHASE.RACING) {
      race.phase = PHASE.TITLE;
      race.message = '';
    }
  });

  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepRace(race, readDrive(input), STEP);
      resolveBumps(race);
    }
    renderer.draw(ctx);
    requestAnimationFrame(frame);
  }
  announce('Coral Coast Circuit. Press Enter to race.');
  requestAnimationFrame(frame);
}
