// Screenshot scenes. Each one runs the real race forward from a fresh start
// with a simple autopilot driving the player car, so every frame is what a
// short game really looks like — and the same seed always gives the same frame.
import { createRace, startRace, stepRace, resolveBumps, PHASE } from './race.js';
import { rivalInput } from './rivals.js';

const STEP = 1 / 60;

// The autopilot drives the player exactly like a rival, but with the
// player's own car, so the staged race is a fair four-car fight.
function autopilotDrive(race) {
  return rivalInput(race.player, race.track, race.cars);
}

function simulate(race, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepRace(race, autopilotDrive(race), STEP);
    resolveBumps(race);
    if (race.phase === PHASE.FINISHED) break;
  }
  return race;
}

// Stage one named scene and return the race in that exact state.
export function stageShot(name, seed) {
  const race = createRace(seed);
  if (name === 'cover') {
    // Title screen: the whole track, the four cars on the grid, no driving yet.
    return race;
  }
  startRace(race);
  // Run through the countdown so the cars are actually racing.
  for (let i = 0; i < Math.ceil(3.2 / STEP); i += 1) stepRace(race, autopilotDrive(race), STEP);
  if (name === 'race') return simulate(race, 14);
  if (name === 'battle') return simulate(race, 26);
  if (name === 'finish') {
    // Drive until the player crosses the line, or stop at the cap.
    for (let i = 0; i < Math.floor(220 / STEP); i += 1) {
      stepRace(race, autopilotDrive(race), STEP);
      resolveBumps(race);
      if (race.phase === PHASE.FINISHED) break;
    }
    return race;
  }
  return race;
}
