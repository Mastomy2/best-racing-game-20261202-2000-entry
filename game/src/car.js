// One race car: position, heading, velocity, and the physics step that moves
// it. Steering, grip, drift and off-track slowdown all live here.
import { CAR_SIZE, FEEL } from './config.js';
import { nearestSample } from './track.js';

// Place a car on the grid behind the start line, facing along the track.
export function makeCar(spec, track, slot) {
  const start = track.points[0];
  const back = 26 + slot * 34;
  const lateral = slot % 2 === 0 ? -34 : 34;
  const h = track.heading[0];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  return {
    spec,
    x: start[0] - Math.cos(h) * back + nx * lateral,
    y: start[1] - Math.sin(h) * back + ny * lateral,
    angle: h,
    vx: 0,
    vy: 0,
    speed: 0,
    steer: 0,
    drifting: false,
    offTrack: false,
    sample: 0,
    progress: 0,
    // Distance actually driven along the track direction, starting negative:
    // the grid sits `back` pixels behind the start line, so lap 1 begins
    // when the car first covers that distance, not when its nearest sample
    // happens to wrap.
    along: -back,
    lap: 1,
    lapStart: 0,
    finished: false,
    finishTime: 0,
    lapStartTime: 0,
    smokeTimer: 0,
    bestLap: 0,
    lastLapTime: 0,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// Drive one car for dt seconds. Input: { throttle 0..1, brake 0..1,
// steer -1..1, drift true when the driver holds the handbrake }.
// Returns events the race layer cares about: smoke puffs and skid marks.
export function stepCar(car, track, input, dt, fx) {
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  const lateralX = -forwardY;
  const lateralY = forwardX;
  let lateralSpeed = car.vx * lateralX + car.vy * lateralY;

  // Engine and brakes work along the nose.
  let accel = 0;
  if (input.throttle > 0) accel += car.spec.accel * input.throttle;
  if (input.brake > 0) {
    accel -= forwardSpeed > 12 ? FEEL.brake * input.brake : car.spec.accel * 0.55 * input.brake;
  }
  // Top speed is a soft cap: the engine fades as it is approached.
  const top = car.spec.topSpeed * (car.offTrack ? 0.55 : 1);
  if (forwardSpeed > top) accel -= (forwardSpeed - top) * 2.2;
  car.vx += forwardX * accel * dt;
  car.vy += forwardY * accel * dt;

  // Steering bites harder the faster the car goes, up to a point.
  const steerAuthority = Math.min(1, Math.abs(forwardSpeed) / 200);
  const direction = forwardSpeed >= 0 ? 1 : -1;
  car.angle += input.steer * FEEL.steerRate * steerAuthority * direction * dt;
  car.steer += (input.steer - car.steer) * Math.min(1, dt * 10);

  // Grip kills sideways slide; a drifting car keeps sliding instead.
  const wantDrift = (input.drift || Math.abs(input.steer) > 0.92) && Math.abs(forwardSpeed) > FEEL.driftSpeed;
  car.drifting = wantDrift;
  const grip = car.spec.grip * (car.offTrack ? FEEL.offTrackGrip : 1) * (wantDrift ? FEEL.driftGrip : 1);
  lateralSpeed *= Math.exp(-grip * dt);
  const newForwardX = Math.cos(car.angle);
  const newForwardY = Math.sin(car.angle);
  const newForwardSpeed = car.vx * newForwardX + car.vy * newForwardY;
  car.vx = newForwardX * newForwardSpeed + -newForwardY * lateralSpeed;
  car.vy = newForwardY * newForwardSpeed + newForwardX * lateralSpeed;

  // Rolling drag, heavier on the grass.
  const drag = FEEL.drag + (car.offTrack ? FEEL.offTrackDrag : 0);
  car.vx *= Math.exp(-drag * dt);
  car.vy *= Math.exp(-drag * dt);

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Where am I on the track, and am I still on the asphalt?
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = near.distance > 64;
  car.progress = track.dist[near.index];

  // Drift feedback: smoke from the rear wheels and a skid mark on the road.
  if (car.drifting && fx) {
    car.smokeTimer -= dt;
    if (car.smokeTimer <= 0) {
      car.smokeTimer = FEEL.smokeRate;
      const rearX = car.x - newForwardX * CAR_SIZE.length * 0.42;
      const rearY = car.y - newForwardY * CAR_SIZE.length * 0.42;
      fx.smoke(rearX, rearY);
      fx.skid(rearX, rearY, car.angle);
    }
  }
  return { angleDelta: wrapAngle(car.angle) };
}
