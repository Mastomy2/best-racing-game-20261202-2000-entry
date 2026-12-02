// The race itself: countdown, laps, positions, timing, and the particle
// lists (smoke, skid marks) the renderer draws. Pure state, no drawing.
import { CARS, RACE, FEEL } from './config.js';
import { buildTrack } from './track.js';
import { makeCar, stepCar } from './car.js';
import { rivalInput, seedRivals } from './rivals.js';

export const PHASE = { TITLE: 'title', COUNTDOWN: 'countdown', RACING: 'racing', FINISHED: 'finished' };

export function createRace(seed) {
  const track = buildTrack();
  const cars = CARS.map((spec, i) => makeCar(spec, track, i));
  seedRivals(cars.slice(1));
  return {
    seed,
    track,
    cars,
    player: cars[0],
    phase: PHASE.TITLE,
    countdown: RACE.countdownSeconds,
    time: 0,
    raceTime: 0,
    lapStartTime: 0,
    smoke: [],
    skids: [],
    message: '',
    messageTimer: 0,
    bestLap: 0,
    positions: [0, 1, 2, 3],
  };
}

export function startRace(race) {
  race.phase = PHASE.COUNTDOWN;
  race.countdown = RACE.countdownSeconds;
  race.time = 0;
  race.raceTime = 0;
  race.lapStartTime = 0;
}

function totalProgress(race, car) {
  return car.along + (car.finished ? 1e9 : 0);
}

function updatePositions(race) {
  const order = race.cars.map((car, i) => ({ i, p: totalProgress(race, car) + (car.finished ? 1e9 : 0) }));
  order.sort((a, b) => b.p - a.p);
  race.positions = order.map((o) => o.i);
}

export function playerPosition(race) {
  return race.positions.indexOf(0) + 1;
}

// Advance a car's along-track distance from the movement it actually made
// this step, projected onto the track direction, then check for a lap
// completed or the finish. Cutting the infield still counts only the
// projection of the metres driven, never a jump in the nearest sample.
function checkProgress(race, car, prevX, prevY) {
  const track = race.track;
  const h = track.heading[car.sample];
  const moved = (car.x - prevX) * Math.cos(h) + (car.y - prevY) * Math.sin(h);
  car.along += moved;
  const lapNow = Math.min(RACE.laps, Math.max(1, Math.floor(car.along / track.length) + 1));
  if (lapNow > car.lap && !car.finished) {
    const lapTime = race.raceTime - car.lapStartTime;
    if (lapTime > 5) {
      car.lastLapTime = lapTime;
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      if (car === race.player) race.bestLap = car.bestLap;
    }
    car.lap = lapNow;
    car.lapStartTime = race.raceTime;
    if (car === race.player) {
      race.message = car.lap === RACE.laps ? 'FINAL LAP' : `LAP ${car.lap}`;
      race.messageTimer = 2.2;
    }
  }
  if (!car.finished && car.along >= track.length * RACE.laps) {
    car.finished = true;
    car.finishTime = race.raceTime;
    if (car === race.player) {
      race.phase = PHASE.FINISHED;
      race.message = `FINISH — ${ordinal(playerPosition(race))} PLACE`;
      race.messageTimer = 6;
    }
  }
}

export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

function fxFor(race) {
  return {
    smoke(x, y) {
      race.smoke.push({ x, y, life: 0.7, max: 0.7, size: 9 });
      if (race.smoke.length > 160) race.smoke.shift();
    },
    skid(x, y, angle) {
      race.skids.push({ x, y, angle, life: 5 });
      if (race.skids.length > FEEL.maxSkids) race.skids.shift();
    },
  };
}

// Advance the race one fixed step. `drive` is the player's input for this
// step; rivals drive themselves. During the countdown the cars hold still.
export function stepRace(race, drive, dt) {
  race.time += dt;
  if (race.phase === PHASE.COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = PHASE.RACING;
      race.message = 'GO!';
      race.messageTimer = 1.1;
    }
    return;
  }
  if (race.phase !== PHASE.RACING && race.phase !== PHASE.FINISHED) return;
  race.raceTime += dt;
  const fx = fxFor(race);
  const running = race.phase === PHASE.RACING;
  race.cars.forEach((car, i) => {
    const prevX = car.x;
    const prevY = car.y;
    const input = i === 0
      ? (running ? drive : { throttle: 0, brake: 0, steer: 0, drift: false })
      : rivalInput(car, race.track, race.cars);
    if (!car.finished || i !== 0) stepCar(car, race.track, input, dt, fx);
    checkProgress(race, car, prevX, prevY);
  });
  updatePositions(race);
  if (race.messageTimer > 0) race.messageTimer -= dt;
  for (const s of race.smoke) s.life -= dt;
  race.smoke = race.smoke.filter((s) => s.life > 0);
  for (const s of race.skids) s.life -= dt;
  race.skids = race.skids.filter((s) => s.life > 0);
}

// Car-to-car contact: a soft push apart, so rivals cannot drive through you.
export function resolveBumps(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 40) {
        const push = (40 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const tmpVx = a.vx; const tmpVy = a.vy;
        a.vx = b.vx * 0.92; a.vy = b.vy * 0.92;
        b.vx = tmpVx * 0.92; b.vy = tmpVy * 0.92;
      }
    }
  }
}
